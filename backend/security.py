# DANS backend/security.py
"""
Mesures de sécurité transverses de l'API :
- gestionnaires d'erreurs JSON (jamais de stack trace ni de détail interne) ;
- en-têtes de sécurité HTTP ;
- callbacks JWT (messages en français, utilisateur supprimé => 401) ;
- limitation de débit (rate limiting) des endpoints sensibles.

Voir docs/SECURITY.md pour le modèle de menace et les limites connues.
"""

import hmac
import ipaddress
import logging
from datetime import timezone

from flask import Flask, current_app, json, jsonify, request
from flask_jwt_extended import JWTManager
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from werkzeug.exceptions import HTTPException

from models import RevokedToken, User, db
from monitoring import report_exception
from schemas import RequestValidationError

HTTP_ERROR_MESSAGES = {
    400: "Requête invalide.",
    401: "Authentification requise.",
    403: "Accès refusé.",
    404: "Ressource introuvable.",
    405: "Méthode non autorisée.",
    413: "Requête trop volumineuse.",
    415: "Type de contenu non supporté.",
    429: "Trop de requêtes. Réessaie dans quelques instants.",
    500: "Erreur interne du serveur.",
}

# Le code stable de chaque erreur HTTP générique : les clients (le site, l'API publique, les assistants IA) lisent
# `reason`, jamais le message, qui changera de langue avec le site (ADR 0031)
HTTP_ERROR_REASONS = {
    400: "bad_request",
    401: "auth_required",
    403: "forbidden",
    404: "not_found",
    405: "method_not_allowed",
    413: "payload_too_large",
    415: "unsupported_media_type",
    429: "rate_limited",
    500: "internal_error",
}

# L'API ne sert que du JSON : politique la plus stricte possible
API_SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    "Cache-Control": "no-store",
}

# Endpoint Flask -> clé de configuration contenant sa limite (ex: "10 per minute")
RATE_LIMITED_ENDPOINTS = {
    "auth.login": "RATELIMIT_LOGIN",
    # Vérifie un mot de passe, comme la connexion : même plafond contre la force brute
    "main.delete_self": "RATELIMIT_LOGIN",
    # Chaque appel envoie un e-mail : un plafond bas, sinon l'API sert à arroser une boîte
    "auth.forgot_password": "RATELIMIT_EMAIL_SEND",
    "auth.resend_verification": "RATELIMIT_EMAIL_SEND",
    "auth.reset_password": "RATELIMIT_LOGIN",
    "auth.verify_email": "RATELIMIT_LOGIN",
    "auth.register": "RATELIMIT_REGISTER",
    "auth.refresh": "RATELIMIT_REFRESH",
    # Les connexions Google et Microsoft (ADR 0034) : chaque retour appelle le fournisseur ; le plafond de la connexion
    "oidc.start": "RATELIMIT_LOGIN",
    "oidc.callback": "RATELIMIT_LOGIN",
    "oidc.ticket": "RATELIMIT_LOGIN",
    "main.search_words": "RATELIMIT_SEARCH",
    # Le sens des mots (ADR 0028) : public, une demande par grille affichée
    "sens.senses": "RATELIMIT_SENS",
    "suggestions.suggest": "RATELIMIT_SUGGEST",
    "audience.beacon": "RATELIMIT_AUDIENCE",
    "contact.send_message": "RATELIMIT_CONTACT",
    # Un signalement envoie un accusé de réception : le même plafond que le contact
    "contact.send_report": "RATELIMIT_CONTACT",
    "articles.rate_force": "RATELIMIT_FORCE",
    "main.grid_difficulty": "RATELIMIT_DIFFICULTY",
    "main.generate_grid": "RATELIMIT_GENERATE",
    # Les brouillons sans compte (ADR 0038) et la géométrie tirée au hasard, ouverte aux brouillons : sans base, mais
    # du calcul à chaque lettre posée
    "drafts.blank": "RATELIMIT_DRAFTS",
    "drafts.edit": "RATELIMIT_DRAFTS",
    # Les suggestions calculent bien plus qu'une lettre posée (jusqu'à 70 ms) : un plafond plus bas
    "drafts.suggestions": "RATELIMIT_DRAFT_SUGGESTIONS",
    "main.draw_geometry": "RATELIMIT_DRAFTS",
    # L'API ouverte (ADR 0032) : ses quotas sont en base ; ces plafonds-ci n'arrêtent que les rafales
    "api_keys.create_key": "RATELIMIT_API_KEYS",
    "api_v1.create_grid": "RATELIMIT_API_CREATE",
    "api_v1.get_job": "RATELIMIT_API_READ",
    "api_v1.notice": "RATELIMIT_API_READ",
    "api_v1.limits": "RATELIMIT_API_READ",
    # Sans file ni base, mais du calcul (dessin, relecture) : un plafond par adresse
    "api_v1.check_clues": "RATELIMIT_API_RENDER",
    "api_v1.render": "RATELIMIT_API_RENDER",
}


# Ce que coûte une recherche dans le volume du jour : les mots qu'elle demande (`limit`, 200 par défaut, 500 au plus)
SEARCH_DEFAULT_LIMIT, SEARCH_MAX_LIMIT = 200, 500


def _search_cost() -> int:
    body = request.get_json(silent=True)
    wanted = body.get("limit") if isinstance(body, dict) else None
    if isinstance(wanted, bool) or not isinstance(wanted, int):
        return SEARCH_DEFAULT_LIMIT
    return max(1, min(wanted, SEARCH_MAX_LIMIT))


def _search_volume_reached(_limit):
    """Le plafond du jour, et non une rafale : « réessaie dans quelques instants » serait faux."""
    response = jsonify({"error": "Tu as fait beaucoup de recherches aujourd'hui : reviens demain.",
                        "reason": "search_daily_limit"})
    response.status_code = 429
    return response


def register_error_handlers(app: Flask) -> None:
    @app.errorhandler(RequestValidationError)
    def handle_validation_error(error: RequestValidationError):
        return jsonify({"error": error.message, "reason": "invalid_request", "details": error.details}), 400

    @app.errorhandler(HTTPException)
    def handle_http_exception(error: HTTPException):
        # Une réponse déjà préparée en JSON (le plafond du jour de la recherche, `_search_volume_reached`) reste telle quelle
        if error.response is not None and error.response.is_json:
            return error.response
        # On garde la réponse d'origine (en-têtes Allow, Retry-After...) avec un corps JSON en français
        response = error.get_response()
        code = error.code or 500
        response.set_data(json.dumps({"error": HTTP_ERROR_MESSAGES.get(code, error.name),
                                       "reason": HTTP_ERROR_REASONS.get(code, "http_error")}))
        response.content_type = "application/json"
        return response

    @app.errorhandler(Exception)
    def handle_unexpected_error(error: Exception):
        # Le détail part dans les logs serveur (et à Sentry s'il est actif), jamais dans la réponse
        logging.exception("Erreur non gérée sur %s %s", request.method, request.path)
        report_exception(error)
        return jsonify({"error": HTTP_ERROR_MESSAGES[500], "reason": "internal_error"}), 500


def register_security_headers(app: Flask) -> None:
    @app.after_request
    def set_security_headers(response):
        for name, value in API_SECURITY_HEADERS.items():
            response.headers.setdefault(name, value)
        # La langue des réponses, celle du site (ADR 0031)
        response.headers.setdefault("Content-Language", app.config.get("SITE_LANG", "fr"))
        if app.config.get("APP_ENV") == "production":
            response.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
        return response


def register_jwt_callbacks(jwt: JWTManager) -> None:
    @jwt.user_lookup_loader
    def load_user(_jwt_header, jwt_data):
        try:
            user_id = int(jwt_data["sub"])
        except (KeyError, TypeError, ValueError):
            return None
        return db.session.get(User, user_id)

    @jwt.user_lookup_error_loader
    def user_not_found(_jwt_header, _jwt_data):
        return jsonify({"error": "Compte introuvable. Reconnecte-toi.", "reason": "account_not_found"}), 401

    @jwt.unauthorized_loader
    def missing_token(_reason):
        return jsonify({"error": HTTP_ERROR_MESSAGES[401], "reason": "auth_required"}), 401

    @jwt.invalid_token_loader
    def invalid_token(_reason):
        return jsonify({"error": "Jeton d'authentification invalide.", "reason": "invalid_token"}), 401

    @jwt.expired_token_loader
    def expired_token(_jwt_header, _jwt_data):
        return jsonify({"error": "Session expirée. Reconnecte-toi.", "reason": "token_expired", "code": "token_expired"}), 401

    @jwt.token_in_blocklist_loader
    def is_revoked(_jwt_header, jwt_data) -> bool:
        """Jeton révoqué à la déconnexion, ou émis avant un changement de mot de passe (ADR 0015)."""
        if db.session.get(RevokedToken, jwt_data["jti"]) is not None:
            return True
        try:
            user = db.session.get(User, int(jwt_data["sub"]))
        except (KeyError, TypeError, ValueError):
            return False  # le chargement de l'utilisateur le refusera
        revoked_at = user.sessions_revoked_at if user else None
        # Seconde entière : un jeton émis dans la seconde même du changement reste valable
        return revoked_at is not None and jwt_data["iat"] < int(revoked_at.replace(tzinfo=timezone.utc).timestamp())

    @jwt.revoked_token_loader
    def revoked_token(_jwt_header, _jwt_data):
        return jsonify({"error": "Session fermée. Reconnecte-toi.", "reason": "session_closed"}), 401


def relay_authenticated() -> bool:
    """L'appel vient du connecteur MCP (ADR 0032) : lui seul connaît la clé de relais (`API_RELAY_SECRET`)."""
    secret = current_app.config.get("API_RELAY_SECRET") or ""
    given = request.headers.get("X-Relay-Key") or ""
    return bool(secret) and hmac.compare_digest(secret.encode(), given.encode())


def relay_origin() -> str | None:
    """L'adresse de l'appelant du connecteur (son `CF-Connecting-IP`), qu'il transmet en `X-Relay-Origin` ; None si
    l'appel n'est pas relayé ou si l'en-tête est malformé. Jamais gardée : elle sert au limiteur et aux empreintes."""
    if not relay_authenticated():
        return None
    try:
        return str(ipaddress.ip_address(request.headers.get("X-Relay-Origin", "").strip()))
    except ValueError:
        return None


def client_ip() -> str:
    """Adresse du visiteur : clé du rate limiting et de la limite de générations simultanées.

    Un appel relayé par le connecteur MCP vient de l'adresse du connecteur : c'est celle de son appelant qui compte
    (revue de sécurité de l'API ouverte, 02/11/2026 : sinon tous ses appelants partageraient un seul compteur).

    Derrière Cloudflare Tunnel, toutes les requêtes arrivent de cloudflared, donc de la même adresse :
    le limiteur bloquerait tous les visiteurs ensemble ([ADR 0013](../docs/adr/0013-cible-hebergement-production.md)).
    Cloudflare transmet la vraie adresse dans `CF-Connecting-IP`. L'en-tête n'est lu que si
    `CLIENT_IP_HEADER` le désigne : sans tunnel devant l'API, n'importe quel client pourrait
    l'inventer et changer d'adresse à chaque requête pour échapper aux limites.
    """
    origin = relay_origin()
    if origin:
        return origin
    header = current_app.config.get("CLIENT_IP_HEADER")
    if header:
        try:
            return str(ipaddress.ip_address(request.headers.get(header, "").strip()))
        except ValueError:
            pass  # En-tête absent ou malformé : l'adresse de la connexion, faute de mieux
    return get_remote_address()


RELAY_LIMITED_ENDPOINTS = ("api_v1.check_clues", "api_v1.render")


def _relay_key() -> str:
    from api_v1 import relayed_assistant  # import tardif : api_v1 importe ce module

    return f"relais:{relayed_assistant()}"


def _relayed() -> bool:
    """Un appel relayé pour un assistant reconnu à son adresse : il a ses quotas en base (api_v1.quota_refusal).

    Les autres appels relayés passent par le limiteur, à l'adresse de leur appelant (client_ip)."""
    from api_v1 import relayed_assistant  # import tardif : api_v1 importe ce module

    return relayed_assistant() is not None


def init_rate_limiting(app: Flask) -> Limiter:
    """Applique les limites de débit aux endpoints sensibles.

    À appeler après l'enregistrement des blueprints. Un limiteur par application
    (configuration et stockage isolés, utile pour les tests).
    """
    limiter = Limiter(client_ip, app=app)
    for endpoint, config_key in RATE_LIMITED_ENDPOINTS.items():
        view = app.view_functions[endpoint]
        # Un assistant reconnu (Claude, ChatGPT) sert des milliers de personnes depuis quelques adresses : le plafond par
        # adresse les bloquerait ensemble. Il a ses quotas, par assistant et en base (api_v1.quota_refusal)
        exempt = _relayed if endpoint.startswith("api_v1.") else None
        view = limiter.limit(app.config[config_key], exempt_when=exempt)(view)
        if endpoint in RELAY_LIMITED_ENDPOINTS:
            # Le dessin et la relecture n'ont pas de quota en base : un plafond par assistant, contre la boucle d'un
            # assistant ou d'un de ses utilisateurs qui prendrait le calcul du site
            view = limiter.limit(app.config["RATELIMIT_API_RENDER_RELAY"], key_func=_relay_key,
                                 exempt_when=lambda: not _relayed())(view)
        if endpoint == "main.search_words":
            view = limiter.limit(app.config["RATELIMIT_SEARCH_WORDS"], cost=_search_cost,
                                 on_breach=_search_volume_reached)(view)
        app.view_functions[endpoint] = view

    if app.config.get("APP_ENV") == "production" and app.config.get("RATELIMIT_STORAGE_URI", "").startswith("memory://"):
        logging.warning("Rate limiting en mémoire : compteurs non partagés entre processus (utiliser Redis en production multi-instance).")
    app.extensions["terminator_limiter"] = limiter
    return limiter
