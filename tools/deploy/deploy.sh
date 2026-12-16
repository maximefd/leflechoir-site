#!/bin/sh
# Déploie le commit en cours (HEAD), depuis le Mac ([ADR 0019](../../docs/adr/0019-deploiement.md)).
#
# Usage : tools/deploy/deploy.sh [all|api|front]     (make deploy, make deploy-api, make deploy-front)
#         tools/deploy/deploy.sh lexicon             (make deploy-lexicon : le lexique curé de ce Mac part en service)
#         tools/deploy/deploy.sh rollback            (make rollback : l'API revient à la version précédente)
#         tools/deploy/deploy.sh suggestions-pull    (make suggestions-pull : les suggestions de mots, pour le curateur)
#         tools/deploy/deploy.sh maintenance         (make maintenance-serveur : l'état du serveur, en lecture seule)
#
# - api   : le code du commit part par SSH sur le serveur, qui construit l'image, la démarre, la vérifie et
#           revient à la version précédente si elle échoue (tools/deploy/server.sh) ;
# - front : le site est construit à partir du même commit, dans un dossier temporaire, puis envoyé à
#           Cloudflare Pages.
# « all » fait l'API puis le site : un site ne part jamais avant l'API qu'il appelle.
#
# Un site par langue (ADR 0017, ADR 0033) : SITE (défaut : fr) choisit son profil, deploy/sites/$SITE.env (versionné,
# sans secret) : NEXT_PUBLIC_SITE, PROJET (le projet Compose et le dossier /opt/$PROJET du serveur), DEPLOY_SITE_URL,
# DEPLOY_API_URL, PAGES_PROJECT, LEXIQUE_DIR (le lexique curé de la langue, sur ce Mac), et DEPLOY_MCP_URL, facultatif. Une variable d'environnement passe avant le profil.
#
# Variables lues dans .env, communes aux sites :
#   DEPLOY_HOST              la connexion SSH au serveur (ex. ubuntu@203.0.113.10)
#   NEXT_PUBLIC_SENTRY_DSN   suivi des erreurs du site (facultatif)
set -eu

cd "$(dirname "$0")/../.."
SITE="${SITE:-fr}"
PROFILE="deploy/sites/$SITE.env"
[ -f "$PROFILE" ] || { printf 'ERREUR : site inconnu « %s » : %s introuvable (ADR 0033)\n' "$SITE" "$PROFILE" >&2; exit 1; }
from_file() { grep -E "^$2=" "$1" 2>/dev/null | tail -n 1 | cut -d= -f2- || true; }
for var in NEXT_PUBLIC_SITE PROJET DEPLOY_SITE_URL DEPLOY_API_URL PAGES_PROJECT LEXIQUE_DIR; do
    eval "[ -n \"\${$var:-}\" ] || $var=\"\$(from_file \"$PROFILE\" $var)\""
    eval "[ -n \"\${$var}\" ]" || { printf 'ERREUR : %s manque dans %s\n' "$var" "$PROFILE" >&2; exit 1; }
done
# Facultatif : l'adresse publique du connecteur MCP, vérifiée après le déploiement
[ -n "${DEPLOY_MCP_URL:-}" ] || DEPLOY_MCP_URL="$(from_file "$PROFILE" DEPLOY_MCP_URL)"
for var in DEPLOY_HOST NEXT_PUBLIC_SENTRY_DSN; do
    eval "[ -n \"\${$var:-}\" ] || $var=\"\$(from_file .env $var)\""
done
REMOTE_BASE="/opt/$PROJET"
# Ce que server.sh doit savoir du site, sur le serveur
REMOTE_ENV="LEFLECHOIR_BASE=$REMOTE_BASE PROJET=$PROJET"
# Version figée : l'outil de Cloudflare n'est pas une dépendance du projet (il pèserait sur chaque CI).
# pnpm (depuis la 11) refuse les dépendances dont le script d'installation n'est pas autorisé
# (ERR_PNPM_IGNORED_BUILDS) : esbuild et workerd, les binaires natifs de wrangler, le sont ici.
WRANGLER=wrangler@4.140.0
wrangler() { pnpm dlx --allow-build=esbuild --allow-build=workerd "$WRANGLER" "$@"; }

say() { printf '%s\n' "$*"; }
die() { printf 'ERREUR : %s\n' "$*" >&2; exit 1; }

ssh_server() {
    : "${DEPLOY_HOST:?DEPLOY_HOST manquant : ajouter DEPLOY_HOST=ubuntu@ADRESSE dans .env}"
    ssh -o BatchMode=yes "$DEPLOY_HOST" "$@"
}

# On déploie un commit, jamais un dossier de travail : ce qui tourne doit se retrouver dans l'historique.
# Seule exception : decisions.csv, que le curateur modifie sans cesse sur ce Mac. Ce sont des données, pas du
# code, et elles n'entrent dans l'application que par make deploy-lexicon.
check_commit() {
    [ -z "$(git status --porcelain --untracked-files=no -- . ':(exclude)data/lexicon/decisions.csv')" ] \
        || die "des modifications ne sont pas commitées : commiter (ou mettre de côté) avant de déployer"
    git fetch -q origin main
    if ! git merge-base --is-ancestor HEAD origin/main; then
        [ "${DEPLOY_ANY_COMMIT:-}" = 1 ] \
            || die "HEAD n'est pas dans origin/main (fusionner la PR d'abord, ou DEPLOY_ANY_COMMIT=1 pour un essai)"
    fi
    VERSION="$(git rev-parse --short=12 HEAD)"
    MESSAGE="$(git log -1 --format=%s HEAD)"
    say "Version : $VERSION — $MESSAGE"
}

deploy_api() {
    say "API : envoi du code sur ${DEPLOY_HOST}…"
    git archive --format=tar HEAD \
        | ssh_server "mkdir -p $REMOTE_BASE/releases/$VERSION && tar -x -C $REMOTE_BASE/releases/$VERSION"
    ssh_server "$REMOTE_ENV sh $REMOTE_BASE/releases/$VERSION/tools/deploy/server.sh deploy $VERSION"
    say "API : vérification de l'extérieur, par le tunnel ($DEPLOY_API_URL)…"
    # Le tunnel se reconnecte quand son conteneur redémarre (nouvelle image de cloudflared) : quelques secondes de 530
    # chez Cloudflare juste après le déploiement (27/10/2026). On laisse deux minutes avant de conclure.
    tries=0
    until curl -fsS --max-time 20 "$DEPLOY_API_URL/api/status" >/dev/null 2>&1; do
        tries=$((tries + 1))
        [ "$tries" -le 12 ] || die "l'API tourne sur le serveur mais ne répond pas par $DEPLOY_API_URL depuis deux minutes : voir le tunnel (docs/PRODUCTION.md)"
        sleep 10
    done
    say "API : $VERSION en service."
    # Le connecteur MCP (ADR 0032), s'il est annoncé pour ce site : une alerte seulement, sa route dans le tunnel
    # est un geste de l'auteur (docs/PRODUCTION.md, « Le connecteur MCP »)
    if [ -n "${DEPLOY_MCP_URL:-}" ]; then
        if curl -fsS --max-time 20 "$DEPLOY_MCP_URL/health" >/dev/null 2>&1; then
            say "Connecteur : en service ($DEPLOY_MCP_URL/mcp)."
        else
            say "ATTENTION : le connecteur ne répond pas par $DEPLOY_MCP_URL (route du tunnel, MCP_ALLOWED_HOSTS ?)."
        fi
    fi
}

deploy_front() {
    command -v pnpm >/dev/null || die "pnpm introuvable"
    work="$(mktemp -d)"
    trap 'rm -rf "$work"' EXIT
    say "Site : construction de $VERSION dans un dossier temporaire…"
    # Le frontend du commit, pas celui du dossier de travail ; et jamais dans frontend/, où tourne peut-être
    # le serveur de développement (CLAUDE.md)
    git archive --format=tar HEAD frontend | tar -x -C "$work"
    # Les dates des pages pour le sitemap (<lastmod>) : l'archive n'a pas l'historique git, on les écrit d'ici
    (cd frontend && node scripts/dates-des-pages.mjs "$work/frontend/src/content/dates-des-pages.json")
    (
        cd "$work/frontend"
        pnpm install --frozen-lockfile --silent
        NEXT_PUBLIC_SITE="$NEXT_PUBLIC_SITE" \
            NEXT_PUBLIC_API_BASE_URL="$DEPLOY_API_URL" \
            NEXT_PUBLIC_SENTRY_DSN="${NEXT_PUBLIC_SENTRY_DSN:-}" \
            pnpm build
        say "Site : envoi à Cloudflare Pages (projet $PAGES_PROJECT)…"
        wrangler pages deploy out --project-name "$PAGES_PROJECT" --branch main \
            --commit-hash "$VERSION" --commit-message "$MESSAGE"
        # Le sitemap tel qu'il vient d'être construit : IndexNow attendra que le site en ligne serve le même
        cp out/sitemap.xml "$SITEMAP_DU_BUILD"
    )
    say "Site : $VERSION en ligne."
}

sha256() { if command -v sha256sum >/dev/null; then sha256sum "$1"; else shasum -a 256 "$1"; fi | cut -d' ' -f1; }

# Le lexique curé que le curateur exporte sur ce Mac (tous les 500 mots triés) : deux fichiers, jamais fondus en un
# (avis juridique du 09/11/2026), la liste de mots tirée du DELA (`MOT;forme affichée[;coupures]`) et les fréquences tirées de
# Lexique (`frequences.csv`). Un ancien export à quatre colonnes est refusé : il mêle les deux couches, et les
# définitions du Wiktionnaire. Le sens des mots (ADR 0028) part à côté, dans son propre fichier, affiché avec sa
# licence (CC BY-SA). Le serveur vérifie les empreintes, redémarre l'API, et reprend le précédent si elle échoue.
deploy_lexicon() {
    source_file="$LEXIQUE_DIR/lexique_cure.csv"
    frequencies_file="$LEXIQUE_DIR/frequences.csv"
    [ -s "$source_file" ] || die "$source_file absent : le curateur l'écrit tous les 500 mots triés (ou make lexicon-export)"
    # Deux colonnes (`MOT;forme`), ou trois depuis les pointillés (ADR 0040 : `MOT;forme;coupures`)
    columns="$(head -1 "$source_file" | awk -F';' '{ print NF }')"
    [ -s "$frequencies_file" ] && { [ "$columns" = 2 ] || [ "$columns" = 3 ]; } \
        || die "$source_file est un export d'avant la séparation des couches (09/11/2026) : make lexicon-export, ou redémarrer le curateur"
    ssh_server "grep -q frequences $REMOTE_BASE/current/tools/deploy/server.sh" \
        || die "la version en service ne sait pas recevoir les fréquences à part : make deploy d'abord"
    lines="$(wc -l < "$source_file" | tr -d ' ')"
    say "Lexique : $lines mots et $(wc -l < "$frequencies_file" | tr -d ' ') fréquences, exportés le $(date -r "$source_file" '+%d/%m/%Y à %H:%M'). Envoi sur ${DEPLOY_HOST}…"
    ssh_server "mkdir -p $REMOTE_BASE/lexicon && cat > $REMOTE_BASE/lexicon/lexique_cure.csv.nouveau" < "$source_file"
    ssh_server "cat > $REMOTE_BASE/lexicon/frequences.csv.nouveau" < "$frequencies_file"
    # Le sens des mots (ADR 0028) : envoyé seulement s'il a changé (environ 40 Mo). Il vient lui aussi du
    # Wiktionnaire, mais le site l'affiche avec sa licence ; make lexicon-sens le reconstruit.
    sens_file="$LEXIQUE_DIR/sens.sqlite"
    sens_sha=""
    if [ -s "$sens_file" ]; then
        local_sha="$(sha256 "$sens_file")"
        remote_sha="$(ssh_server "sha256sum $REMOTE_BASE/lexicon/sens.sqlite 2>/dev/null | cut -d' ' -f1" || true)"
        if [ "$local_sha" != "$remote_sha" ]; then
            say "Sens des mots : envoi de $sens_file ($(du -h "$sens_file" | cut -f1 | tr -d ' '))…"
            ssh_server "cat > $REMOTE_BASE/lexicon/sens.sqlite.nouveau" < "$sens_file"
            sens_sha="$local_sha"
        fi
    else
        say "Sens des mots : $sens_file absent (make lexicon-sens) ; le site s'en passe."
    fi
    ssh_server "$REMOTE_ENV sh $REMOTE_BASE/current/tools/deploy/server.sh lexicon $(sha256 "$source_file") $(sha256 "$frequencies_file") $sens_sha"
    curl -fsS --max-time 20 "$DEPLOY_API_URL/api/status" >/dev/null \
        || die "l'API ne répond pas par $DEPLOY_API_URL : voir docs/PRODUCTION.md"
    say "Lexique en service."
    push_suggestion_decisions
}

# Les suggestions de mots (roadmap 1e, ADR 0020) : les décisions prises dans le curateur repartent vers le serveur,
# qui montre aux contributeurs ce qu'elles sont devenues. Seulement une fois le lexique en service.
SUGGESTIONS_FILE="data/lexicon/suggestions.json"
SUGGESTION_DECISIONS="data/lexicon/suggestion-decisions.csv"

push_suggestion_decisions() {
    [ -s "$SUGGESTION_DECISIONS" ] || return 0
    python3 -c 'import csv, json, sys
latest = {}
with open(sys.argv[1], encoding="utf-8", newline="") as f:
    for row in csv.DictReader(f, delimiter=";"):
        latest[(row["type"], row["mot"])] = row["decision"]
json.dump({"decisions": [{"kind": kind, "word": word, "decision": decision}
                         for (kind, word), decision in latest.items()]}, sys.stdout)' "$SUGGESTION_DECISIONS" \
        | ssh_server "$REMOTE_ENV sh $REMOTE_BASE/current/tools/deploy/server.sh suggestions-apply"
}

pull_suggestions() {
    ssh_server "$REMOTE_ENV sh $REMOTE_BASE/current/tools/deploy/server.sh suggestions-export" > "$SUGGESTIONS_FILE.tmp" \
        || { rm -f "$SUGGESTIONS_FILE.tmp"; die "les suggestions n'ont pas pu être récupérées"; }
    mv "$SUGGESTIONS_FILE.tmp" "$SUGGESTIONS_FILE"
    count="$(python3 -c 'import json, sys; print(len(json.load(open(sys.argv[1]))["suggestions"]))' "$SUGGESTIONS_FILE")"
    say "Suggestions : $count mot(s) en attente, dans l'onglet « Suggestions » du curateur."
}

# IndexNow : après chaque mise en ligne du site, toutes les adresses du sitemap sont signalées aux moteurs qui
# partagent IndexNow (Bing, donc Copilot, Yandex, Seznam…). La clé est publique par nature : elle est servie à la
# racine du site (frontend/public/6be994b4f3e1887c18c53b2a6c0a4ddb.txt). Un échec n'arrête pas le déploiement ; `make indexnow` le relance.
INDEXNOW_KEY="6be994b4f3e1887c18c53b2a6c0a4ddb"
# Après un déploiement, Cloudflare met une à deux minutes à servir la nouvelle version partout : signalé trop tôt,
# le sitemap lu en ligne est encore l'ancien, et les pages nouvelles ne partent pas (304 adresses au lieu de 418 le
# 26/10/2026). On attend donc que le site serve le sitemap du build (cinq minutes au plus), puis on signale celui-ci.
SITEMAP_DU_BUILD="$(mktemp)"
ping_indexnow() {
    site="$DEPLOY_SITE_URL"
    if [ -s "$SITEMAP_DU_BUILD" ]; then
        tries=0
        until curl -fsS "$site/sitemap.xml?v=$(date +%s)" 2>/dev/null | cmp -s - "$SITEMAP_DU_BUILD"; do
            tries=$((tries + 1))
            [ "$tries" -le 30 ] || { say "IndexNow : la nouvelle version tarde à paraître, on signale quand même celle du build."; break; }
            sleep 10
        done
        sitemap="$(cat "$SITEMAP_DU_BUILD")"
        rm -f "$SITEMAP_DU_BUILD"
    else
        sitemap="$(curl -fsS "$site/sitemap.xml")" || { say "IndexNow : sitemap illisible, rien n'est envoyé."; return 0; }
    fi
    payload="$(printf '%s' "$sitemap" | python3 -c '
import json, re, sys
from urllib.parse import urlparse
site, key = sys.argv[1], sys.argv[2]
urls = re.findall(r"<loc>([^<]+)</loc>", sys.stdin.read())
print(json.dumps({"host": urlparse(site).netloc, "key": key, "keyLocation": f"{site}/{key}.txt", "urlList": urls}))
' "$site" "$INDEXNOW_KEY")"
    count="$(printf '%s' "$payload" | python3 -c 'import json, sys; print(len(json.load(sys.stdin)["urlList"]))')"
    code="$(curl -sS -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json; charset=utf-8' \
        --data "$payload" https://api.indexnow.org/indexnow)" || code="000"
    case "$code" in
        200|202) say "IndexNow : $count adresses signalées." ;;
        *) say "IndexNow : réponse $code, rien n'est perdu ; relancer par make indexnow." ;;
    esac
}

case "${1:-all}" in
    all) check_commit; deploy_api; deploy_front; ping_indexnow ;;
    api) check_commit; deploy_api ;;
    front) check_commit; deploy_front; ping_indexnow ;;
    indexnow) ping_indexnow ;;
    lexicon) deploy_lexicon ;;
    rollback) ssh_server "$REMOTE_ENV sh $REMOTE_BASE/current/tools/deploy/server.sh rollback" ;;
    suggestions-pull) pull_suggestions ;;
    # Lecture seule (ADR 0035) : le script part sur l'entrée standard, sans être déployé
    maintenance) ssh_server "$REMOTE_ENV sh -s" < "$(dirname "$0")/maintenance-lecture.sh" ;;
    status) ssh_server "$REMOTE_ENV sh $REMOTE_BASE/current/tools/deploy/server.sh status" ;;
    config)
        say "Site $SITE ($PROFILE) : build NEXT_PUBLIC_SITE=$NEXT_PUBLIC_SITE, projet Pages $PAGES_PROJECT"
        say "  site $DEPLOY_SITE_URL, API $DEPLOY_API_URL"
        say "  serveur ${DEPLOY_HOST:-(DEPLOY_HOST manquant)} : projet Compose $PROJET, dossier $REMOTE_BASE"
        say "  lexique curé : $LEXIQUE_DIR" ;;
    *) die "Usage : deploy.sh [all|api|front|lexicon|rollback|status|config|indexnow|suggestions-pull|maintenance]" ;;
esac
