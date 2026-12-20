import os
import logging
import tempfile
from flask import Flask, Request
from flask_cors import CORS
from datetime import timedelta
from werkzeug.middleware.proxy_fix import ProxyFix
from werkzeug.routing import IntegerConverter

from models import db
from auth import bcrypt, auth_bp
from oidc import oidc_bp
from routes import MAX_QUALITY_BUDGET_S, main_bp
from drafts import drafts_bp
from extensions import jwt, migrate
from security import init_rate_limiting, register_error_handlers, register_jwt_callbacks, register_security_headers
from lexicon_loader import LexiconManager
from engine.langues import langue
from normalization import definir_langue
from logging_setup import LOG_FORMATS, configure_logging, register_request_id
from mailer import MAIL_BACKENDS
from monitoring import init_sentry
from usage import init_usage
from stats import init_stats_cli
from admin import admin_bp, init_admin_cli
from alerts import init_system_cli
from seo import init_seo_cli
from suggestions import init_suggestions
from reussites import reussites_bp
from sens import sens_bp
from audience import audience_bp
from contact import contact_bp
from articles import articles_bp
from article_texte import texte_bp
from api_keys import api_keys_bp, init_api_keys_cli
from api_v1 import api_v1_bp

DEV_SECRET = 'default-secret-for-dev'
# Nom public du site (ADR 0017) : Terminator est le nom du moteur, jamais montré aux visiteurs
DEFAULT_SITE_NAME = 'Le Fléchoir'
DEFAULT_MAIL_FROM = f'{DEFAULT_SITE_NAME} <no-reply@localhost>'
MIN_SECRET_BYTES = 32
# Première migration : le schéma tel qu'il existait avant l'arrivée d'Alembic
BASELINE_REVISION = '0001_schema_initial'
DEFAULT_CORS_ORIGINS = 'http://localhost:3000'

# Valeurs par défaut communes (application normale et tests), surchargeables
DEFAULT_SETTINGS = dict(
    MAX_CONTENT_LENGTH=64 * 1024,  # Corps de requête : 64 Ko maximum
    MAX_DICTIONARIES_PER_USER=20,
    MAX_WORDS_PER_DICTIONARY=5000,
    # Garde-fou, pas quota d'usage : l'auteur ne doit jamais s'y heurter. Il existe pour le jour où
    # d'autres comptes écriront dans la même base.
    MAX_GRIDS_PER_USER=1000,
    # Mots proposés pour un emplacement : au-delà, la liste ne s'examine plus
    MAX_SUGGESTIONS=40,
    # Générations calculées en même temps, tous workers confondus : une par cœur (ADR 0013).
    # Au-delà, et pour un visiteur qui en a déjà une en cours, l'API répond 429.
    GENERATION_MAX_CONCURRENT=2,
    # Moteur v2 (#209, #219) : « best » (la meilleure de plusieurs essais, défaut) ou « first » (la première grille).
    # Avec « best », la grille est rendue dès que tous les mots sont placés ou qu'elle n'a pas changé depuis 1,5 s,
    # au plus tard au bout du budget
    GENERATION_QUALITY='best',
    GENERATION_QUALITY_BUDGET_S=5.0,
    # Moteur v2 (#210, #219) : géométrie d'une génération qui ne la précise pas. « sur_mesure » (défaut : le seul mode
    # du site) ou « catalogue » (les layouts relevés dans des magazines, gardés dans le code)
    GENERATION_GEOMETRY='sur_mesure',
    # L'API ouverte (ADR 0032). Fermée tant que l'auteur ne l'a pas ouverte (API_ENABLED=1) : ses routes répondent
    # 503 `api_disabled`. Les générations y passent par une file et un processus à part (generation_runner.py)
    API_ENABLED=False,
    # Le processus de génération sans ouvrir les routes : pour le test de charge sur le serveur (`flask api charge`,
    # docs/PRODUCTION.md), avant l'ouverture
    API_RUNNER=False,
    API_DATABASE_URL=None,
    API_HOME=True,
    # Faux : le processus de génération n'est pas lancé (tests, commandes) ; la file attend
    API_RUNNER_ENABLED=True,
    # Vrai : sans battement récent du processus de génération, une demande est refusée au lieu d'attendre en vain
    API_RUNNER_REQUIRED=True,
    API_MAX_BODY_BYTES=16 * 1024,
    # Budget fixe d'une génération de l'API : la meilleure grille trouvée en 5 s
    API_TIME_BUDGET_S=5.0,
    # Places laissées au site quand l'API en prend une : jamais la dernière
    API_KEEP_FREE_PLACES=1,
    # File bornée : au-delà, 429 `busy` (≈ 60 s d'attente avec le budget de 5 s) ; une demande qui attend plus de
    # deux minutes sans être prise échoue (`queue_timeout`)
    API_QUEUE_MAX=12,
    API_QUEUE_TIMEOUT_S=120,
    # Quotas par clé, et sans clé (par empreinte du jour), comptés en base : partagés entre workers
    API_KEY_PER_MINUTE=6,
    API_KEY_PER_DAY=300,
    API_KEY_WORDS_PER_DAY=12000,
    # 4 et non 2 (08/12/2026) : qui découvre l'API essaie deux ou trois réglages de suite ; le jour borne le volume
    API_ANON_PER_MINUTE=4,
    API_ANON_PER_DAY=20,
    API_ANON_WORDS_PER_DAY=800,
    # Plafonds de tout le service par 24 heures, qui bornent le coût total
    API_DAILY_CAP=3000,
    API_ANON_DAILY_CAP=500,
    # Contre l'aspiration : une même demande à la graine près, au plus tant de fois par 24 heures
    API_SAME_SETTINGS_PER_DAY=40,
    # Disjoncteur : autant de refus « occupé » du site en dix minutes, et l'API se coupe
    API_BREAKER_SITE_REFUSALS=3,
    API_MAX_KEYS_PER_USER=5,
    # Le connecteur MCP (ADR 0032) appelle l'API au nom des assistants : une clé de relais partagée avec lui seul
    # (vide : pas de relais). Les quotas d'un assistant (tous ses utilisateurs arrivent de quelques adresses) sont
    # comptés pour lui, par minute et par 24 heures
    API_RELAY_SECRET='',
    # La version des conditions de l'API (/terms#api) : annoncée par la notice, enregistrée à la création d'une clé.
    # La même que frontend/src/lib/conditions-api.ts (un test y veille)
    API_TERMS_VERSION='2026-11-09',
    API_MCP_PER_MINUTE=30,
    API_MCP_PER_DAY=2000,
    API_MCP_WORDS_PER_DAY=80000,
    RATELIMIT_API_KEYS='10 per hour',
    # Devant les quotas en base : un plafond par adresse, en mémoire, contre les rafales
    RATELIMIT_API_CREATE='30 per minute',
    RATELIMIT_API_READ='240 per minute',
    RATELIMIT_API_RENDER='60 per minute',
    # Le même, pour un assistant reconnu (Claude, ChatGPT), tous ses utilisateurs ensemble
    RATELIMIT_API_RENDER_RELAY='120 per minute',
    # Dossier des verrous de ces places ; il doit être commun à tous les workers d'une même machine
    GENERATION_LOCK_DIR=os.path.join(tempfile.gettempdir(), 'terminator-generations'),
    CORS_ORIGINS=DEFAULT_CORS_ORIGINS,
    TRUST_PROXY_HOPS=0,  # Nombre de proxys de confiance devant l'API qui ajoutent X-Forwarded-For
    # En-tête portant l'adresse du visiteur, posé par un proxy de confiance (Cloudflare : CF-Connecting-IP).
    # Vide : l'adresse de la connexion. Voir security.client_ip et l'ADR 0013.
    CLIENT_IP_HEADER='',
    RATELIMIT_ENABLED=True,
    RATELIMIT_STORAGE_URI='memory://',
    RATELIMIT_HEADERS_ENABLED=True,
    RATELIMIT_LOGIN='10 per minute',
    # Mot de passe oublié et confirmation d'adresse redemandée : chaque appel envoie un e-mail
    RATELIMIT_EMAIL_SEND='5 per hour',
    RATELIMIT_REGISTER='5 per hour',
    RATELIMIT_REFRESH='30 per minute',
    RATELIMIT_SEARCH='120 per minute',
    # Le volume du jour, en mots demandés (avis juridique du 09/11/2026) : une recherche à la frappe en demande 200, soit
    # 500 recherches par jour et par adresse ; la liste entière (environ 480 000 mots) ne s'énumère plus en une journée
    RATELIMIT_SEARCH_WORDS='100000 per day',
    # Suggestions de mots : aucune limite pour un humain, un plafond anti-robot (roadmap 1e)
    RATELIMIT_SUGGEST='60 per minute',
    # La balise d'audience : une par page quittée, donc bien moins que le rythme d'un lecteur (#130)
    RATELIMIT_AUDIENCE='120 per minute',
    # Le formulaire de contact : cinq messages par heure et par adresse (#131)
    RATELIMIT_CONTACT='5 per hour',
    # La force d'une grille d'article : un lecteur note une fois ; plafond anti-robot seulement
    RATELIMIT_FORCE='30 per minute',
    RATELIMIT_GENERATE='10 per minute',
    # Appelé à chaque frappe de l'auteur, et sans génération : plafond de la recherche, pas de la génération
    RATELIMIT_DIFFICULTY='120 per minute',
    # Les brouillons sans compte (ADR 0038) : un appel par lettre posée, sans base ; un plafond anti-robot seulement
    RATELIMIT_DRAFTS='300 per minute',
    # Les suggestions d'un brouillon, ouvertes à tous, coûtent jusqu'à 70 ms de calcul (audit sécurité du 15/12/2026) :
    # un plafond à part, plus bas que celui d'une lettre posée. On les demande au clic, pas à chaque frappe
    RATELIMIT_DRAFT_SUGGESTIONS='60 per minute',
    LEXICON_PATH=None,  # Lexique curé ; à défaut, le DELA complet (backend/dela_clean.csv)
    SENS_PATH=None,  # Le sens des mots (ADR 0028) ; à défaut, sens.sqlite à côté de LEXICON_PATH
    RATELIMIT_SENS='120 per minute',
    # Vérification des changements du lexique (0 : pas de rechargement à chaud). Jamais en production :
    # le lexique y est un fichier livré avec l'application (ADR 0013).
    LEXICON_RELOAD_INTERVAL_S=30,
    # Faux pour une commande qui n'en a pas besoin (flask stats) : le lexique coûte des centaines de Mo
    LEXICON_LOAD=True,
    # Session en cookies httpOnly ([ADR 0015](../docs/adr/0015-session-en-cookies.md)). L'en-tête Authorization
    # reste accepté, en premier : les tests et un client autre que le navigateur s'en servent. Le navigateur,
    # lui, n'a jamais de jeton en main : il n'en reçoit que des cookies illisibles par JavaScript.
    JWT_TOKEN_LOCATION=['headers', 'cookies'],
    JWT_COOKIE_SECURE=False,  # True en production (HTTPS) ; le développement tourne en HTTP
    JWT_COOKIE_SAMESITE='Lax',
    JWT_COOKIE_DOMAIN=None,  # En production, le domaine commun au frontend et à l'API (COOKIE_DOMAIN)
    JWT_SESSION_COOKIE=False,  # Des cookies qui durent autant que leur jeton, pas le temps d'un onglet
    JWT_ACCESS_COOKIE_PATH='/api/',
    JWT_REFRESH_COOKIE_PATH='/api/auth/',  # Le refresh token ne part que vers /refresh et /logout
    # Double soumission : un cookie lisible par le frontend, à recopier dans l'en-tête X-CSRF-TOKEN
    JWT_COOKIE_CSRF_PROTECT=True,
    JWT_CSRF_IN_COOKIES=True,
    # Suivi des erreurs (monitoring.py) : vide, Sentry reste inactif
    SENTRY_DSN='',
    RELEASE='',  # Version déployée (ex. le commit), pour situer une erreur dans l'historique
    # Signe aussi les liens envoyés par e-mail (account_links.py). En production, _load_config_from_env
    # impose une vraie clé.
    SECRET_KEY=DEV_SECRET,
    # E-mails du compte (mailer.py, ADR 0014) : « console » écrit le message dans le journal au lieu de l'envoyer
    MAIL_BACKEND='console',
    SITE_NAME=DEFAULT_SITE_NAME,  # Objet et texte des e-mails
    # Connexions Google et Microsoft (oidc.py, ADR 0034) : un fournisseur sans identifiant ni clé n'a pas de bouton.
    # OIDC_REDIRECT_BASE : l'adresse publique de l'API (https://api.leflechoir.fr), où revient le fournisseur ; à
    # défaut, celle de la requête (le développement).
    OIDC_GOOGLE_CLIENT_ID='',
    OIDC_GOOGLE_CLIENT_SECRET='',
    OIDC_MICROSOFT_CLIENT_ID='',
    OIDC_MICROSOFT_CLIENT_SECRET='',
    OIDC_REDIRECT_BASE='',
    # L'adresse publique de l'API (https://api.leflechoir.fr), donnée dans la notice de /v1 et la spécification OpenAPI :
    # derrière le tunnel, l'API se voit en http. À défaut, OIDC_REDIRECT_BASE (la même adresse), puis celle de la requête
    API_PUBLIC_URL='',
    # Le site que sert cette API et sa langue (ADR 0017) : chaque événement d'usage les porte (usage.py)
    SITE='fr',
    SITE_LANG='fr',
    # Mesure d'usage côté serveur (ADR 0016)
    USAGE_ENABLED=True,
    # Échantillons système et alertes (ADR 0022). Destinataire des alertes et du bilan : vide, rien ne part
    ALERT_EMAIL='',
    # Envois par 24 heures, tous types confondus : le quota de Brevo est partagé avec les e-mails du compte
    ALERT_DAILY_CAP=10,
    # Adresse où l'échantillon vérifie que l'API répond ; vide : non vérifié
    MONITOR_API_URL='',
    # Les chiffres de Google et Bing pour le poste de pilotage (seo.py, ADR 0029) : vides, rien n'est relevé.
    # GSC_CREDENTIALS_FILE : le fichier JSON du compte de service, lecteur de la propriété Search Console ;
    # GSC_PROPERTY : « sc-domain:leflechoir.fr » (propriété de domaine) ou l'adresse du site.
    GSC_CREDENTIALS_FILE='',
    GSC_PROPERTY='',
    BING_WEBMASTER_API_KEY='',
    BING_SITE_URL='',
    MAIL_FROM=DEFAULT_MAIL_FROM,
    SMTP_HOST='localhost',
    SMTP_PORT=25,
    SMTP_USER='',
    SMTP_PASSWORD='',
    SMTP_STARTTLS=False,
    # Adresse du frontend, pour les liens des e-mails ; à défaut, la première origine de CORS_ORIGINS
    FRONTEND_URL=DEFAULT_CORS_ORIGINS,
    # Journaux (logging_setup.py) : texte en développement, JSON en production
    LOG_FORMAT='text',
    # Applique les migrations en attente au démarrage, en production comme en local : sous gunicorn, l'application
    # est créée une fois dans le maître avant les workers (preload_app), elles ne se jouent donc qu'une fois.
    # Une étape de déploiement dédiée a été écartée (docs/ROADMAP.md, Phase 6) ; à revoir avec plusieurs serveurs.
    AUTO_MIGRATE=True,
)


def parse_cors_origins(value: str) -> list[str]:
    return [origin.strip() for origin in value.split(',') if origin.strip()]



class BoundedIntConverter(IntegerConverter):
    """`<int:…>` borné aux entiers de PostgreSQL (2^31 - 1) : un identifiant plus grand n'existe pas."""

    def __init__(self, map, *args, **kwargs):
        kwargs.setdefault('max', 2**31 - 1)
        super().__init__(map, *args, **kwargs)


class JsonBorneRequest(Request):
    """Un corps JSON trop imbriqué (un millier de crochets) est un corps illisible, pas une erreur du serveur.

    Le décodeur lève alors `RecursionError`, que Flask ne range pas avec les JSON mal formés (`ValueError`) : sans
    ce garde-fou, toute route qui lit un corps répondait 500, et déclenchait l'alerte (vérification du 19/12/2026).
    """

    def get_json(self, force=False, silent=False, cache=True):
        try:
            return super().get_json(force=force, silent=silent, cache=cache)
        except RecursionError:
            if silent:
                return None
            return self.on_json_loading_failed(ValueError("JSON trop imbriqué"))


def _load_config_from_env() -> dict:
    """Construit la configuration depuis l'environnement.

    En production (APP_ENV=production), refuse de démarrer avec des secrets par défaut
    ou sans base de données persistante.
    """
    app_env = os.environ.get('APP_ENV', 'development')
    secret_key = os.environ.get('SECRET_KEY', DEV_SECRET)
    # JWT_SECRET_KEY dédié ; repli sur SECRET_KEY pour compatibilité avec les déploiements existants
    jwt_secret_key = os.environ.get('JWT_SECRET_KEY') or secret_key
    database_url = os.environ.get('DATABASE_URL')
    cors_origins = os.environ.get('CORS_ORIGINS', DEFAULT_CORS_ORIGINS)

    mail_backend = os.environ.get('MAIL_BACKEND', 'console').strip()
    if mail_backend not in MAIL_BACKENDS:
        raise RuntimeError(f"MAIL_BACKEND inconnu : {mail_backend} (attendu : {', '.join(MAIL_BACKENDS)})")

    log_format = os.environ.get('LOG_FORMAT', '').strip() or ('json' if app_env == 'production' else 'text')
    if log_format not in LOG_FORMATS:
        raise RuntimeError(f"LOG_FORMAT inconnu : {log_format} (attendu : {', '.join(LOG_FORMATS)})")

    if app_env == 'production':
        problems = []
        # Ces clés signent les sessions (JWT) et les liens envoyés par e-mail : 32 octets au moins, comme le
        # recommande la RFC 7518 pour HS256, et deux clés distinctes
        if secret_key == DEV_SECRET or len(secret_key.encode()) < MIN_SECRET_BYTES:
            problems.append('SECRET_KEY')
        if jwt_secret_key == DEV_SECRET or len(jwt_secret_key.encode()) < MIN_SECRET_BYTES:
            problems.append('JWT_SECRET_KEY')
        elif jwt_secret_key == secret_key:
            problems.append('JWT_SECRET_KEY (identique à SECRET_KEY)')
        if not database_url:
            problems.append('DATABASE_URL')
        if '*' in parse_cors_origins(cors_origins):
            problems.append('CORS_ORIGINS')
        if problems:
            raise RuntimeError(f"Configuration de production invalide (variables manquantes, par défaut ou trop courtes) : {', '.join(problems)}")

    return dict(
        APP_ENV=app_env,
        SECRET_KEY=secret_key,
        JWT_SECRET_KEY=jwt_secret_key,
        SQLALCHEMY_DATABASE_URI=database_url or 'sqlite:///:memory:',
        SQLALCHEMY_TRACK_MODIFICATIONS=False,
        JWT_ACCESS_TOKEN_EXPIRES=timedelta(minutes=15),
        JWT_REFRESH_TOKEN_EXPIRES=timedelta(days=7),
        JWT_COOKIE_SECURE=app_env == 'production',
        JWT_COOKIE_DOMAIN=os.environ.get('COOKIE_DOMAIN') or None,
        JSON_AS_ASCII=False,
        GENERATION_TIME_BUDGET_S=float(os.environ.get('GENERATION_TIME_BUDGET_S', 20)),
        # Moteur v2 (#209) : « best » garde la meilleure de plusieurs grilles (orchestrateur), « first » rend la
        # première (comportement d'origine). « best » par défaut depuis #219 ; une requête peut demander
        # l'autre (`quality`). Budget de l'orchestrateur plafonné à 45 s : gunicorn coupe un worker à
        # 60 s, Cloudflare une requête à 100 s.
        GENERATION_QUALITY=('first' if os.environ.get('GENERATION_QUALITY', '').strip() == 'first' else 'best'),
        GENERATION_QUALITY_BUDGET_S=min(MAX_QUALITY_BUDGET_S, max(1.0, float(
            os.environ.get('GENERATION_QUALITY_BUDGET_S') or 5))),
        # Moteur v2 (#210, #219) : « sur_mesure » (défaut) dessine la géométrie de toute génération qui ne choisit
        # pas ; GENERATION_GEOMETRY=catalogue rend les layouts du catalogue
        GENERATION_GEOMETRY=('catalogue' if os.environ.get('GENERATION_GEOMETRY', '').strip() == 'catalogue'
                             else 'sur_mesure'),
        GENERATION_MAX_CONCURRENT=max(1, int(
            os.environ.get('GENERATION_MAX_CONCURRENT') or DEFAULT_SETTINGS['GENERATION_MAX_CONCURRENT'])),
        GENERATION_LOCK_DIR=os.environ.get('GENERATION_LOCK_DIR') or DEFAULT_SETTINGS['GENERATION_LOCK_DIR'],
        # Réglages avancés de génération (champ `advanced`) : pour tous en local avec GENERATION_ADVANCED=1 (jamais en
        # production) ; en ligne, pour les comptes administrateurs seulement (`flask admin grant`)
        GENERATION_ADVANCED=(app_env != 'production'
                             and os.environ.get('GENERATION_ADVANCED', '').strip().lower() in ('1', 'true', 'oui')),
        # Temps maximal d'une génération avancée. En production, gunicorn coupe un worker à GUNICORN_TIMEOUT (60 s par
        # défaut) : 10 s de marge en dessous, sauf valeur donnée
        GENERATION_ADVANCED_MAX_S=float(os.environ.get('GENERATION_ADVANCED_MAX_S') or (
            int(os.environ.get('GUNICORN_TIMEOUT') or 60) - 10 if app_env == 'production' else 3600)),
        API_ENABLED=os.environ.get('API_ENABLED', '').strip().lower() in ('1', 'true', 'oui'),
        # Local avec réglages avancés : des milliers de mots par demande ne tiennent pas dans 64 Ko
        **({'MAX_CONTENT_LENGTH': 4 * 1024 * 1024} if app_env != 'production' and os.environ.get(
            'GENERATION_ADVANCED', '').strip().lower() in ('1', 'true', 'oui') else {}),
        API_RUNNER=os.environ.get('API_RUNNER', '').strip().lower() in ('1', 'true', 'oui'),
        # L'espace « api » commun aux sites (clés, file) : vide, la base de ce site (ADR 0032)
        API_DATABASE_URL=os.environ.get('API_DATABASE_URL', '').strip() or None,
        API_RELAY_SECRET=os.environ.get('API_RELAY_SECRET', '').strip(),
        # Ce site reçoit-il les appels de l'API (l'adresse internationale) ? Les autres ne font que calculer leur langue
        API_HOME=os.environ.get('API_HOME', '1').strip().lower() not in ('0', 'false', 'non'),
        API_RUNNER_ENABLED=os.environ.get('API_RUNNER_ENABLED', '1').strip().lower() not in ('0', 'false', 'non'),
        CORS_ORIGINS=cors_origins,
        TRUST_PROXY_HOPS=int(os.environ.get('TRUST_PROXY_HOPS', 0)),
        CLIENT_IP_HEADER=os.environ.get('CLIENT_IP_HEADER', '').strip(),
        SENTRY_DSN=os.environ.get('SENTRY_DSN', '').strip(),
        RELEASE=os.environ.get('RELEASE', '').strip(),
        LOG_FORMAT=log_format,
        MAIL_BACKEND=mail_backend,
        SITE_NAME=os.environ.get('SITE_NAME', '').strip() or DEFAULT_SITE_NAME,
        OIDC_GOOGLE_CLIENT_ID=os.environ.get('OIDC_GOOGLE_CLIENT_ID', '').strip(),
        OIDC_GOOGLE_CLIENT_SECRET=os.environ.get('OIDC_GOOGLE_CLIENT_SECRET', '').strip(),
        OIDC_MICROSOFT_CLIENT_ID=os.environ.get('OIDC_MICROSOFT_CLIENT_ID', '').strip(),
        OIDC_MICROSOFT_CLIENT_SECRET=os.environ.get('OIDC_MICROSOFT_CLIENT_SECRET', '').strip(),
        OIDC_REDIRECT_BASE=os.environ.get('OIDC_REDIRECT_BASE', '').strip(),
        API_PUBLIC_URL=(os.environ.get('API_PUBLIC_URL', '').strip()
                        or os.environ.get('OIDC_REDIRECT_BASE', '').strip()),
        SITE=os.environ.get('SITE', '').strip() or DEFAULT_SETTINGS['SITE'],
        SITE_LANG=os.environ.get('SITE_LANG', '').strip() or DEFAULT_SETTINGS['SITE_LANG'],
        MAIL_FROM=os.environ.get('MAIL_FROM') or DEFAULT_MAIL_FROM,
        SMTP_HOST=os.environ.get('SMTP_HOST', 'localhost'),
        SMTP_PORT=int(os.environ.get('SMTP_PORT') or 25),
        SMTP_USER=os.environ.get('SMTP_USER', ''),
        SMTP_PASSWORD=os.environ.get('SMTP_PASSWORD', ''),
        SMTP_STARTTLS=os.environ.get('SMTP_STARTTLS', '').lower() in ('1', 'true', 'oui'),
        FRONTEND_URL=os.environ.get('FRONTEND_URL') or (parse_cors_origins(cors_origins) or [DEFAULT_CORS_ORIGINS])[0],
        RATELIMIT_STORAGE_URI=os.environ.get('RATELIMIT_STORAGE_URI', 'memory://'),
        # Desserrable pour les parcours end-to-end, qui créent un compte par exécution.
        # Jamais en production : le quota y protège de la création de comptes en masse.
        RATELIMIT_REGISTER=(
            os.environ.get('RATELIMIT_REGISTER') if app_env != 'production' else None
        ) or DEFAULT_SETTINGS['RATELIMIT_REGISTER'],
        # Même logique pour la génération : en local, l'auteur enchaîne les tentatives sur une
        # demande difficile, et un plafond conçu contre l'abus n'a rien à y faire.
        RATELIMIT_GENERATE=(
            os.environ.get('RATELIMIT_GENERATE') if app_env != 'production' else None
        ) or DEFAULT_SETTINGS['RATELIMIT_GENERATE'],
        MAX_GRIDS_PER_USER=int(os.environ.get('MAX_GRIDS_PER_USER') or DEFAULT_SETTINGS['MAX_GRIDS_PER_USER']),
        LEXICON_PATH=os.environ.get('LEXICON_PATH') or None,
        # « Le sens des mots » (ADR 0028) : à défaut, sens.sqlite à côté du lexique curé
        SENS_PATH=os.environ.get('SENS_PATH') or None,
        # Édition des textes d'articles en place (ADR 0027) : dossier monté par le conteneur de
        # développement uniquement — absent, l'adresse répond 404, l'édition est fermée.
        TEXTES_DIR=os.environ.get('TEXTES_DIR') or None,
        NOTES_DIR=os.environ.get('NOTES_DIR') or None,
        # En production, le lexique est livré avec l'application et change avec elle, au redémarrage.
        # Sous gunicorn, le surveillant ne tournerait d'ailleurs que dans le processus maître : il
        # chargerait un second lexique que les workers ne verraient jamais (ADR 0013).
        LEXICON_RELOAD_INTERVAL_S=float(
            os.environ.get('LEXICON_RELOAD_INTERVAL_S', DEFAULT_SETTINGS['LEXICON_RELOAD_INTERVAL_S'])
        ) if app_env != 'production' else 0,
        LEXICON_LOAD=os.environ.get('LEXICON_LOAD', '1').lower() not in ('0', 'false', 'non'),
        ALERT_EMAIL=os.environ.get('ALERT_EMAIL', '').strip(),
        ALERT_DAILY_CAP=max(1, int(os.environ.get('ALERT_DAILY_CAP') or DEFAULT_SETTINGS['ALERT_DAILY_CAP'])),
        # Par défaut, l'API de ce conteneur : `flask system tick` y est lancé à côté d'elle
        MONITOR_API_URL=os.environ.get(
            'MONITOR_API_URL', f"http://localhost:{os.environ.get('PORT', '5000')}/api/status").strip(),
        GSC_CREDENTIALS_FILE=os.environ.get('GSC_CREDENTIALS_FILE', '').strip(),
        GSC_PROPERTY=os.environ.get('GSC_PROPERTY', '').strip(),
        BING_WEBMASTER_API_KEY=os.environ.get('BING_WEBMASTER_API_KEY', '').strip(),
        BING_SITE_URL=os.environ.get('BING_SITE_URL', '').strip(),
    )


def prepare_database(app: Flask) -> None:
    """Met le schéma à niveau au démarrage.

    Les tests tournent sur une base SQLite en mémoire, recréée à chaque session : y jouer les
    migrations coûterait du temps sans rien vérifier de plus, `db.create_all()` suffit.

    En développement, la base existait avant les migrations (créée par `db.create_all()`).
    Rejouer la première révision échouerait sur des tables déjà là : on la marque comme
    appliquée (`stamp`), puis on déroule les suivantes.
    """
    from sqlalchemy import inspect

    if app.config['TESTING']:
        db.create_all()
        return
    if not app.config['AUTO_MIGRATE']:
        return
    if not os.path.isdir(os.path.join(app.root_path, 'migrations')):
        logging.warning("Dossier migrations/ absent : schéma laissé en l'état.")
        return

    from flask_migrate import stamp, upgrade

    tables = set(inspect(db.engine).get_table_names())
    if tables and 'alembic_version' not in tables:
        logging.info("Base antérieure aux migrations : marquage de la révision initiale.")
        stamp(revision=BASELINE_REVISION)
    upgrade()
    logging.info("Schéma de la BDD à jour.")


def create_app(test_config=None):
    app = Flask(__name__)
    app.request_class = JsonBorneRequest
    app.config.from_mapping(DEFAULT_SETTINGS)

    if test_config is None:
        app.config.from_mapping(_load_config_from_env())
    else:
        app.config.from_mapping(test_config)

    configure_logging(app.config['LOG_FORMAT'])
    register_request_id(app)
    # Un site = une langue = une API (ADR 0031) : une langue inconnue arrête le démarrage, et la normalisation des
    # mots suit celle du site (Ä → AE en allemand)
    langue(app.config['SITE_LANG'])
    definir_langue(app.config['SITE_LANG'])

    if init_sentry(app):
        logging.info("Suivi des erreurs actif (Sentry, environnement %s).", app.config.get('APP_ENV'))

    # Un lien de mot de passe écrit dans un journal permet à qui le lit de prendre le compte
    if app.config.get('APP_ENV') == 'production' and app.config['MAIL_BACKEND'] == 'console':
        logging.warning("MAIL_BACKEND=console en production : les e-mails du compte ne partent pas, "
                        "et leurs liens sont écrits dans le journal. Configurer SMTP (ADR 0014).")

    # Derrière un reverse proxy classique, l'IP réelle du client est dans X-Forwarded-For :
    # indispensable pour que le rate limiting ne compte pas tout le monde comme une seule IP.
    if app.config['TRUST_PROXY_HOPS']:
        hops = app.config['TRUST_PROXY_HOPS']
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=hops, x_proto=hops)

    # La session voyage en cookies (ADR 0015) : credentials CORS, réservés aux origines exactes de CORS_ORIGINS.
    # Sauf l'API ouverte (ADR 0032) : des appels de serveur à serveur, sans CORS ni cookie
    CORS(
        app,
        resources={r"/api/(?!v1(/|$)).*": {"origins": parse_cors_origins(app.config['CORS_ORIGINS'])}},
        methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization", "X-CSRF-TOKEN"],
        # Le site, sur une autre origine, lit l'identifiant de requête pour « Signaler ce problème » (#131)
        expose_headers=["X-Request-ID"],
        supports_credentials=True,
        max_age=600,
    )

    # L'espace « api » (ADR 0032) : clés et file, communs à tous les sites ; à défaut, la base de ce site
    app.config['SQLALCHEMY_BINDS'] = {**app.config.get('SQLALCHEMY_BINDS', {}),
                                      'api': app.config['API_DATABASE_URL'] or app.config['SQLALCHEMY_DATABASE_URI']}
    db.init_app(app)
    migrate.init_app(app, db)
    bcrypt.init_app(app)
    jwt.init_app(app)
    register_jwt_callbacks(jwt)
    register_error_handlers(app)
    register_security_headers(app)
    # Un identifiant d'adresse (`<int:grid_id>`) au-delà de ce que PostgreSQL range dans un entier : introuvable (404),
    # plutôt qu'une erreur 500 qui déclencherait l'alerte (tests de la recette, 15/12/2026). Avant les blueprints :
    # leurs règles lisent le convertisseur en s'enregistrant
    app.url_map.converters['int'] = BoundedIntConverter

    app.register_blueprint(auth_bp)
    app.register_blueprint(oidc_bp)
    app.register_blueprint(main_bp)
    app.register_blueprint(drafts_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(audience_bp)
    app.register_blueprint(contact_bp)
    app.register_blueprint(articles_bp)
    app.register_blueprint(texte_bp)
    app.register_blueprint(sens_bp)
    app.register_blueprint(reussites_bp)
    app.register_blueprint(api_keys_bp)
    app.register_blueprint(api_v1_bp)
    init_suggestions(app)
    init_rate_limiting(app)
    init_usage(app)
    init_stats_cli(app)
    init_admin_cli(app)
    init_system_cli(app)
    init_seo_cli(app)
    init_api_keys_cli(app)

    # Le lexique n'est pas chargé en mode test (les tests fournissent un petit Trie)
    app.dela_trie = None
    app.lexicon = None
    if not app.config.get("TESTING", False) and app.config['LEXICON_LOAD']:
        manager = LexiconManager(app.config['LEXICON_PATH'])
        try:
            manager.check()
        except Exception as e:
            logging.critical(f"Erreur critique lors du chargement du lexique : {e}", exc_info=True)
        app.dela_trie = manager.trie
        app.lexicon = manager
        # Rechargement à chaud : le curateur réexporte le lexique tous les 500 mots triés
        if app.config['LEXICON_RELOAD_INTERVAL_S'] > 0:
            manager.start_watching(
                app.config['LEXICON_RELOAD_INTERVAL_S'],
                on_reload=lambda m: setattr(app, 'dela_trie', m.trie),
            )

    with app.app_context():
        try:
            prepare_database(app)
        # SystemExit : la CLI d'Alembic quitte le processus quand une migration échoue.
        # L'API démarre quand même, pour que l'erreur se lise dans le journal et non dans un conteneur mort.
        except (Exception, SystemExit) as e:
            logging.critical(f"Échec de la préparation de la BDD: {e}")

    return app