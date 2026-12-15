# Architecture Decision Records (ADR)

Chaque décision structurante du projet est consignée dans un court document : contexte, décision, conséquences. On ne modifie pas une ADR acceptée : on en écrit une nouvelle qui la remplace.

| # | Décision | Statut |
|---|----------|--------|
| [0001](0001-consigner-les-decisions.md) | Consigner les décisions d'architecture dans des ADR | Acceptée |
| [0002](0002-moteur-pur-et-deterministe.md) | Moteur de génération pur, déterministe et borné dans le temps | Acceptée |
| [0003](0003-jwt-en-en-tete.md) | Authentification par JWT dans l'en-tête `Authorization` | Remplacée par 0015 |
| [0004](0004-pas-de-deploiement-en-ligne.md) | Pas de déploiement en ligne avant un serveur de production | Remplacée par 0013 |
| [0005](0005-pipeline-du-lexique-et-decisions.md) | Pipeline du lexique et fichier de décisions versionné | Acceptée |
| [0006](0006-format-des-layouts.md) | Format (`x` / `-`) et emplacement des fichiers de layout | Acceptée |
| [0007](0007-contrat-de-generation.md) | Contrat de génération : mots obligatoires, souhaités et thématiques | Acceptée |
| [0008](0008-regles-automatiques-et-revision.md) | Règles automatiques, filtre positif et révision des décisions | Acceptée |
| [0009](0009-annoncer-la-difficulte.md) | Annoncer la difficulté d'une demande plutôt que de la subir | Acceptée |
| [0010](0010-migrations-de-schema.md) | Le schéma de la base évolue par migrations Alembic | Acceptée |
| [0011](0011-dictionnaires-choisis.md) | Les dictionnaires versés à une grille se choisissent, aucun n'est implicite | Acceptée |
| [0012](0012-grille-modifiable.md) | Une grille conservée est un document que l'auteur modifie | Acceptée |
| [0013](0013-cible-hebergement-production.md) | Cible d'hébergement de production : un VPS derrière Cloudflare | Acceptée |
| [0014](0014-emails-du-compte.md) | E-mails du compte : liens signés, SMTP, confirmation non bloquante | Acceptée |
| [0015](0015-session-en-cookies.md) | Session en cookies httpOnly, protection CSRF et révocation | Acceptée |
| [0016](0016-mesure-d-usage-sans-cookie.md) | Mesure d'usage côté serveur, sans cookie ni script tiers | Acceptée |
| [0017](0017-un-site-par-langue.md) | Un site par langue, un seul moteur | Acceptée |
| [0018](0018-nom-du-site-francais.md) | Nom et domaine du site français : Le Fléchoir | Acceptée |
| [0019](0019-deploiement.md) | Déploiement : un commit envoyé par SSH et construit sur le serveur, le site envoyé à Pages | Acceptée |
| [0020](0020-suggestions-et-ajouts-au-lexique.md) | Suggestions des utilisateurs et mots ajoutés au lexique | Acceptée |
| [0021](0021-moteur-prive-site-public.md) | Le moteur en privé, le site et l'API en open source | Acceptée |
| [0022](0022-echantillons-systeme-et-alertes.md) | Échantillons système et alertes : un minuteur du serveur, des envois plafonnés | Proposée |
| [0023](0023-cap-sur-la-premiere-place.md) | Cap sur la première place (document privé) | Acceptée |
| [0024](0024-source-des-definitions.md) | Source des définitions proposées automatiquement | Proposée |
| [0025](0025-moteur-v2.md) | Moteur v2 : la meilleure de plusieurs grilles, et des grilles « Sur mesure » à côté du catalogue (document privé) | Acceptée |
| [0028](0028-sens-des-mots-wiktionnaire.md) | Le sens des mots, tiré du Wiktionnaire, à côté des grilles (jamais dans les cases) | Acceptée |
| [0029](0029-tableau-de-bord-et-donnees-seo.md) | Le tableau de bord du poste de pilotage, et les chiffres de Google et Bing relevés par leurs API | Acceptée |
| [0030](0030-ci-locale.md) | La CI sur le Mac (`make verifier`), affichée sur la PR ; GitHub Actions en secours seulement | Proposée |
| [0031](0031-reprise-de-l-international.md) | Reprise de l'international : le socle d'abord, puis l'allemand (document privé) | Proposée |
| [0032](0032-api-ouverte.md) | Une API ouverte aux assistants IA : génération de grilles, clés, priorité au site, sécurité | Proposée |
| [0033](0033-un-site-de-plus.md) | Un site de plus : profils de déploiement, un projet Compose par site, le nom écrit une seule fois | Proposée |
| [0034](0034-connexions-google-et-microsoft.md) | Se connecter avec Google ou Microsoft : OpenID Connect côté API, sans SDK, rattachement par adresse certifiée seulement | Proposée |
| [0035](0035-cadre-de-maintenance.md) | Le cadre de maintenance : Claude la fait ; six critères pour en sortir ; rituels et journal dans le dépôt ; un message le lundi, un bilan par mois | Proposée |
| [0036](0036-pages-de-mots-hors-des-moteurs.md) | Les pages de mots en `noindex, follow` (un interrupteur, `MOTS_INDEXES`) ; un `<lastmod>` par page du sitemap, tiré de git | Acceptée |
| [0037](0037-pas-de-cadeaux-sur-le-vps.md) | « Pas de cadeaux ! » sur le VPS sous un compte `pdc` sans droits : Podman rootless, son propre tunnel, plafonds de RAM, de CPU, de disque et de réseau ; sous-domaine sous conditions | Acceptée |
| [0038](0038-creer-sans-compte.md) | Créer sans compte : un brouillon dans le navigateur, calculé par des routes sans état, rangé dans le compte à l'inscription ; l'invitation au bon moment ; revenir sur la page d'origine après la connexion | Proposée |
| [0039](0039-mots-croises-a-la-main.md) | Les mots croisés à la main : un `type` dans la grille (`arrowword` / `crossword`), le même éditeur, numérotation à la française, définitions hors de la grille | Proposée |
| [0040](0040-separations-des-expressions.md) | Séparations en pointillés entre les mots d'une expression : colonne `coupures` du lexique, `breaks` calculé à la lecture, intersection des graphies, l'apostrophe ne coupe pas | Acceptée |
| [0041](0041-plusieurs-grilles-sur-l-appareil.md) | Plusieurs grilles sur l'appareil sans compte : liste de brouillons, `?brouillon=<id>`, 20 au plus, « Mes grilles » sans compte, PDF sans compte | Acceptée |
| [0042](0042-un-mot-a-l-auteur-et-quoi-de-neuf.md) | Un mot à l'auteur (languette, message de contact au motif `mot`) et page « Quoi de neuf ? » | Acceptée |

## Modèle

```markdown
# NNNN — Titre

- Statut : proposée | acceptée | remplacée par NNNN
- Date : AAAA-MM-JJ

## Contexte
## Décision
## Conséquences
```
