# Changelog

Toutes les évolutions notables du projet. Format inspiré de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/), versions selon [SemVer](https://semver.org/lang/fr/).

## [Non publié]

### Ajouté
- **Mots écartés, accès VIP** (demande de l'auteur, 20/12/2026, en attendant la fonction pour tous) : sous une grille
  générée, une croix à côté d'un mot l'écarte des prochaines générations, sans le retirer du dictionnaire ni le
  signaler. La liste « Mots écartés » suit les réglages avancés, avec une croix pour réautoriser chaque mot ; elle
  reste dans le navigateur jusqu'à ce qu'on la vide. Côté API, `advanced.excluded_words` (refusé sans réglages
  avancés) ; côté moteur, un mot écarté n'est ni posé ni accepté aux croisements, sauf s'il est aussi souhaité ou
  obligatoire.

### Modifié
- **Plus de mot isolé dans les grilles** (demande de l'auteur, 20/12/2026) : un mot dont aucune lettre n'est croisée
  par un autre mot (un « QI » entouré de cases définitions) n'existe dans aucun des 39 layouts recopiés des magazines,
  mais le générateur en dessinait dans environ 3 % de ses géométries. C'est désormais une règle de forme
  (`mot_isole` dans `geometry_issues`) : une géométrie qui la casse est redessinée, et les cases définitions
  ajoutées ou retirées pendant le remplissage la respectent (`cut_keeps_editor_rules`, même verdict, vérifié sur
  47 149 coupes). Dans l'éditeur de mots fléchés à la main, c'est un avertissement, jamais un refus ; en mots
  croisés, l'avertissement « grille coupée » le signalait déjà.

### Corrigé
- Parcours de bout en bout : le test de la grande grille attend son tour quand l'API répond « occupé » (une génération
  à la fois par visiteur, et tous les parcours partagent la même adresse) ; il enregistrait une grille vide (400) une
  fois sur quelques passes.
- **Vérification de la recette du 19/12/2026** (fiche `docs/maintenance/retours/2026-12-19-verification.md`,
  corrections choisies par l'auteur) :
  - la grille partagée (`/grille`) prend sur ordinateur la largeur de la grille du jour : elle ne faisait que 260 px ;
  - dans l'éditeur, sur grand écran, le tutoriel passe en tête du panneau au lieu d'écraser la grille ;
  - l'invitation au compte attend le travail du visiteur : elle s'ouvrait dès l'arrivée d'une grille de Générer ;
  - une définition trop longue est signalée avant l'export du PDF, qui la coupait en silence ;
  - un corps JSON trop imbriqué répond 400 `invalid_request` au lieu de 500 (qui déclenchait l'alerte) ;
  - dictionnaires : un mot refusé dit ce qui est permis, un mot de plus de 20 lettres est signalé (aucune grille ne
    le prend) ;
  - « Mes grilles » : textes à jour (« Enregistrer la grille »), et le lien de l'éditeur s'ouvre sans compte ;
  - Générer : format A3 / A4 / A5 dans « Imprimer ta grille », mot mystère coché sans mot signalé, message de taille
    sans redite ;
  - Générer : une longue liste collée d'un coup range ses mots en une fois (avertissement « Maximum update depth ») ;
  - éditeur : compteur du nom près de 100 caractères, aide de l'étape 1 selon l'avancement (« Continue ta grille ») ;
  - suggestions d'un emplacement vide : les mots les plus courants d'abord, et non AA, AABAM, ABACA… ;
  - Jouer : une grille qui défile de côté (écran de 320 px) le dit ; les jours sans grille du calendrier sont lisibles.
- **Grille du 20/12/2026** : « Coups durs pour la peau » définissait BLEUS, pas BLEUES ; BLEUES devient « Tricolores en
  crampons » (retour de l'auteur).

### Ajouté
- **Réglages avancés de génération, pour l'auteur** (demande de l'auteur du 19/12/2026) : connecté à un compte
  administrateur (`flask admin grant`), l'écran Générer ouvre « Réglages avancés » : temps maximal, patience, qualité,
  géométrie, fréquence, seed, cases ajoutables, part des montées, candidats par emplacement, seulement ses mots ; et plus
  de plafond de mots (20 à l'écran, 50 obligatoires et 500 souhaités dans l'API), ni pour ses dictionnaires (5 000 mots
  par dictionnaire, 20 dictionnaires, 10 cochés par grille). Le temps est borné par
  `GENERATION_ADVANCED_MAX_S` (en production, `GUNICORN_TIMEOUT` moins 10 s : 50 s par défaut). En local,
  `GENERATION_ADVANCED=1` les ouvre à tous (jamais en production). `GET /api/grids/reglages-avances` dit à l'écran s'il
  peut les proposer ; tout autre visiteur reçoit 403 (`advanced_disabled`) ou 400 (`too_many_words`, `too_many_dictionaries`).
  Un champ du panneau qui n'est pas un nombre est signalé et bloque la génération (il partait vide, sans un mot).
- PDF des grilles : six teintes (Citron, Corail, Ciel, Lavande, Menthe, Bonbon) pour les styles « En couleurs » et
  « Affiche », choisies à côté du style et gardées sur l'appareil. À l'étape « Mise en page et export », l'aperçu
  montre la page entière telle qu'elle sortira (style, teinte, format) ; la fenêtre « Imprimer » de Générer en montre
  une vignette (choix de l'auteur, 20/12/2026) ; une ligne l'annonce dans « Quoi de neuf ? » (accueil et page).
- Grilles du jour en avant-première pour l'administrateur : il joue une grille à venir sous un bandeau qui le lui
  rappelle, et le poste de pilotage liste les grilles à paraître. Les visiteurs voient toujours « Cette grille
  paraîtra le … » (`GET /api/admin/moi`, ADR 0026 révisée).
- `make maintenance-serveur` montre aussi les messages des visiteurs des 8 derniers jours (bulle « un mot à
  l'auteur », contact, signalements), lus en lecture seule, sans l'adresse de réponse : la séance du mardi les met
  dans son récap.

### Corrigé
- PDF d'une grille à mot mystère : l'ombre de la grille couvrait aussi la rangée du mot mystère (en « Affiche », un
  bloc noir coupait le titre et cachait la définition). Elle reste sous la grille seule. Au-dessus de la rangée, le
  titre « MOT MYSTÈRE » disparaît quand le mot a une définition ; sans définition, « Mot mystère » s'écrit comme une
  définition. La définition n'est plus dans une serif de secours dans le PDF : inclinée comme les autres.
- Le « ? » de « Comment ça marche ? » (accueil) ne passe plus seul à la ligne : espace insécable avant « ? » et « ! »
  dans les titres et liens qui en avaient, et titre équilibré sur deux lignes.
- Connecteur MCP : `hono` 4.13.16+, `@hono/node-server` 2.1.6+ et `cross-spawn` 7.1.1+ forcés (six failles moyennes et
  une basse côté requêtes ; trois failles Windows sans effet sous Linux). `make verifier` audite désormais ses
  dépendances à chaque PR, pas seulement quand `mcp/` change.
- Grille du jour du 15/12 : ROTEES (de « roter ») était défini « Passées au four », la définition de RÔTIES ;
  il devient « Sorties par le haut » (choix de l'auteur, 16/12/2026). La grille ne change pas.
- Site : `semver` forcé en 7.8.6 ou plus (GHSA-rfgr-cjwv-66j6, ReDoS, tiré par next > sharp), qui faisait échouer
  `pnpm audit` et donc la CI de toutes les PR.
- Accueil, sur téléphone : le titre « Et sur papier » et son texte passent avant l'exemple de grille imprimée, qui
  venait d'abord. Rien ne change sur ordinateur.
- `make deploy-lexicon` accepte l'export à trois colonnes (`MOT;forme;coupures`) qui porte les pointillés : il
  refusait tout export à plus de deux colonnes.

## [0.2.0] — 2026-12-15 : la grande mise à jour, en ligne

Tout ce qui suit est en production depuis la mise en ligne du 15/12/2026 (charte B7, Générer, éditeur, Jouer,
Mes dictionnaires refaits, création sans compte, nouveau PDF), et avant elle depuis le 25/09/2026.

### Ajouté
- **PDF des grilles : deux styles au choix à l'impression** (choix de l'auteur du 15/12/2026, parmi six maquettes) :
  « En couleurs » par défaut (bandeau et pied vert sauge, logo, sous-titre en pastille, cases définitions sauge, ombre
  sauge sous la grille) et « Affiche » (page entière en jaune, très grand titre, ombre noire franche). Le choix se fait
  dans la fenêtre « Imprimer ta grille » de Générer et dans la mise en page de l'éditeur ; il est gardé sur
  l'appareil. La solution est réduite aux trois cinquièmes de la page.
- **Définitions mieux calées dans leurs cases**, à l'écran comme sur le papier : largeurs mesurées sur la police
  (fini les mots à M qui débordaient du PDF, et les définitions rapetissées par précaution), un mot trop long coupé à
  la syllabe avec un trait d'union quand le texte deviendrait petit sinon, une taille commune à toutes les définitions
  de la grille (les plus longues seules descendent), un peu plus de place pour le texte.

### Corrigé
- **Tests de la recette du 15/12/2026 (scénarios, attaques, tests au hasard)**, corrections choisies par l'auteur :
  une page d'erreur du site, en français, à la place de l'écran anglais « Application error » ; après une mise en
  ligne, un onglet resté ouvert sur l'ancienne version se recharge tout seul au lieu de planter ; un lien de grille
  partagée mal formé (mot oublié, mot mystère sur une case qui n'a pas sa lettre) dit qu'il est abîmé au lieu de
  laisser un écran blanc ; les liens partagés s'ouvrent et se créent aussi sur les navigateurs d'avant 2023 (iPhone
  avant iOS 16.4, Firefox avant 113 ; décompression par fflate), sinon la page dit que le navigateur est trop ancien ;
  « Serveur occupé » dans Générer : trois nouveaux essais automatiques avant l'erreur ; un identifiant démesuré dans
  une adresse de l'API répond 404 au lieu d'une erreur 500 (qui déclenchait l'alerte) ; la déconnexion demandée par
  un autre site est refusée ; les PDF s'appellent « 7x9-du-15-12-2026.pdf » (et non plus « 79-du-15122026.pdf ») ;
  Générer ne propose plus le « Dictionnaire par défaut » vide d'un compte neuf.
- Recette du 15/12 : une grille dessinée par le moteur (« sur mesure »), ouverte dans l'éditeur sans compte, refusait
  toute modification (« « mise en page » contient des caractères non autorisés »), mot mystère compris ; la languette
  ne sort plus à l'arrivée sur l'accueil, seulement après un geste (grille générée ou réussie, article lu) ; les
  réglettes de taille de Générer ne s'ouvrent que pour « Sur mesure ».
- **Accessibilité et téléphone** (contrôles avant mise en ligne du 15/12/2026, choix de l'auteur) : dans l'éditeur,
  « hors lexique » et « à définir » passent à un contraste d'au moins 4,5 ; les pages de connexion, d'inscription et
  des liens par e-mail ont un titre principal pour les lecteurs d'écran ; la case où l'on tape sur l'accueil porte un
  cadre noir au clavier ; le crayon « Renommer » et les boutons Recommencer, Imprimer, Partager de Jouer réagissent sur
  44 px ; sur écran tactile, Jouer et l'éditeur disent le geste du doigt au lieu des touches Tab, Entrée, Retour arrière.
- **Une seule promesse du compte** (check de cohérence du 15/12/2026) : l'inscription, la fenêtre « Imprimer ta
  grille », l'encart de Chercher un mot et la fenêtre « Garde ta grille partout » reprennent la même liste
  (`content/compte.ts`) : grilles sur tous les appareils, partage pour jouer en ligne, listes de mots. Le site ne dit
  plus qu'il faut un compte pour modifier sa grille ou écrire ses définitions, ce qui se fait sans compte depuis les
  brouillons.
- Page confidentialité : les dictionnaires ne sont plus « dans Outils » mais dans le menu du compte.
- Charte B7 sur les écrans restés à l'ancien style : connexion, inscription, mot de passe oublié et e-mails, Mon
  compte, l'encart du compte, les Listes de mots (titres, cartes, pastille jaune de la page où l'on est, cases de
  lettres carrées) et les messages d'erreur de l'éditeur.
- Lettres de la solution (et du mot mystère, et des mots croisés) recentrées dans le PDF : elles remontaient vers le
  haut de leur case, le convertisseur ignorant `dominant-baseline`.
- Titre du PDF qui sortait de la page dans le style « Affiche » : sa taille descend avec sa longueur, et un titre
  très long finit par « … » (même règle pour « En couleurs », à côté du logo).

### Ajouté
- **Nouvelle charte « B7 »** (maquettes validées par l'auteur le 10/12/2026), lot 1 de la grande mise à jour :
  - couleurs (fond blanc, encre #17150f, jaunes #ffe14a et #ffc929, sauge #e6eee2, cases de définition #ecebe6),
    police Archivo pour le site, Archivo Narrow pour les lettres de la solution, Patrick Hand en gris #4d4d4d pour
    l'écriture du joueur (remplace Architects Daughter) ; boutons en pilule, cartes sauge, focus jaune vif ;
  - nouveau logo (flèche coudée tremblée sur l'aplat jaune), favicon, icône Apple et image de partage ;
  - en-tête : Accueil, Créer, Jouer, Articles, « Créer une grille » et un menu « Compte » en carte douce (Mes grilles,
    dont celles gardées sur l'appareil, connexion, inscription ; une fois connecté : Mon compte, Mes grilles, Mes
    dictionnaires, Se déconnecter) ; la rubrique Outils est fondue dans Créer (`/outils` redirige vers `/creer`) ;
  - pied de page sauge, en deux colonnes de liens.
- **Accueil, Créer et Mots croisés** (lot 2) :
  - accueil : « Des mots fléchés pour ceux que tu aimes », un champ pour son mot (PIANO), les quatre étapes, une
    définition de la grille du jour à essayer, la feuille imprimée, et une FAQ en volets (cinq questions, les autres
    sous « Plus de questions ») ;
  - `/creer` : le mot saisi suit (« Ton mot t'attend dans les deux cas »), deux cartes Générer / À la main, l'entrée
    Mots croisés et les aides (chercher un mot, listes de mots, guide) ; `/grid?mot=` met le mot en obligatoire ;
  - nouvelle page publique `/creer-des-mots-croises` (exemple, mode d'emploi, FAQ ; la génération est annoncée
    « bientôt »), dans le sitemap.
- **Retouches de l'audit SEO et acquisition** (15/12/2026) : un encart « Nouveau : les mots croisés » sur l'accueil,
  vers `/creer-des-mots-croises` ; la description de l'accueil cite la main et les mots croisés ; l'aperçu d'une
  grille partagée (`/grille`) ne dit plus « préparée avec l'API » ; le lien « Mots croisés » du pied de page mène à
  `/creer-des-mots-croises` ; l'éditeur reste hors des moteurs, mais ses liens se suivent.
- **Générer, refait** (lot 3, maquettes B7) :
  - « Tes mots (facultatif) » : chaque mot est Obligatoire (jaune) ou Souhaité d'un clic, avec ses chances en mots
    (« très probable »), jamais en pourcentage ; la réussite estimée de la grille s'écrit sous le bouton ;
  - la taille : Petite, Moyenne, Grande ou Sur mesure, deux réglettes de 5 à 20 qui se règlent aussi au clavier ;
  - le mot mystère et sa définition (facultative), pas plus long que la plus grande dimension de la grille ; un lien
    préparé dont le mot mystère est trop long lance la grille sans lui, et le dit ;
  - l'attente « Des mots qui cherchent » (au moins 2,4 s ; étapes placer, vérifier, cacher le mot mystère) remplace
    la barre de progression ;
  - sous la grille : Solution / Grille à jouer (au premier passage, la fenêtre « Il manque les définitions »),
    « Relire et écrire les définitions » (sans compte : l'éditeur, en brouillon sur l'appareil), « Enregistrer la
    grille », « Imprimer en PDF », « Générer une autre grille » ; les mots de la grille triés (obligatoires,
    souhaités, puis le sens des autres) ; la bascule Mots croisés est grisée « bientôt ».
- **Mes dictionnaires, refait** (lot 7, maquette S-Dictionnaires) : page vide pédagogique (un exemple, trois étapes,
  trois idées de sujets créées d'un clic, « Ton premier dictionnaire »), puis des cartes (nombre de mots, trois derniers
  mots) et une page par dictionnaire (`/dictionaries?id=…`) : ajouter un mot, la liste triée (récents, A à Z, longueur),
  « Générer une grille avec ces mots » qui ouvre Générer avec ce dictionnaire coché (`/grid?dictionnaire=…`). Le
  dictionnaire « actif » n'est plus montré, ni ici ni dans Chercher un mot. L'API donne `word_count` et `apercu` dans la
  liste des dictionnaires.
- **Finitions** (lot 7) : les titres des pages non maquettées au style de la charte ; sans compte, l'invitation au
  PDF de l'éditeur devient « Garde ta grille partout » (maquette S-Compte), une seule fois par grille, avec
  « Créer mon compte », « Continuer sans compte » et « Se connecter ».
- **Un site plus humain** (lot 6, maquettes B7, ADR 0042) :
  - « Un mot à l'auteur » : une languette au bord droit, sur l'accueil, Générer (grille prête), Jouer (après une
    réussite) et les articles, avec un texte par écran ; le mot arrive comme un message de contact (motif « Un mot à
    l'auteur ») ; merci signé du prénom de l'auteur ; « Ne plus afficher » ;
  - page « Quoi de neuf ? » (`/quoi-de-neuf`), les trois dernières nouvelles en bas de l'accueil, et un point jaune
    près du lien du pied de page pendant la semaine qui suit une nouvelle ;
  - « Signaler un mot » : drapeau en bout de ligne avec son infobulle, et une légende sous la liste des mots de Générer.
  - l'auteur signe de son prénom : « Par Maxime du Fléchoir » sur les articles (et leurs données structurées), et
    sur la page « Qui fait le site » (prénom tiré de la configuration) ;
  - la liste des articles refaite (maquette S-Articles) : le dernier article à la une sur une carte sauge avec sa
    petite grille en vignette, les autres en liste.
- **Jouer, refait** (lot 5, maquettes B7) :
  - sur ordinateur, la grille à gauche et, à droite, la bande du mot en cours (sa ligne sortie de la grille, en
    grand, noir et blanc ; un mot vertical y est couché), « N lettres sur M », le temps, Joker et Voir la solution ;
  - la fin de partie est un choix, pas un appel : « Encore une grille ? » (la veille, les grilles parues), « La grille
    t'a plu ? » (copier le lien, e-mail, SMS), « Et si tu essayais de créer ta propre grille ? », et en petit
    « Effacer et refaire celle-ci » ;
  - partager une grille de l'éditeur pour la faire jouer en ligne (étape 3, compte obligatoire) : la grille voyage
    dans le lien `/grille#mode=jouer&g=…` (ADR 0032), rien n'est gardé, personne ne suit les joueurs ;
  - le PDF de l'éditeur en A3, A4 ou A5.
- **L'éditeur, refait** (lot 4, maquettes B7) :
  - en-tête « Créer des mots fléchés » avec le nom de la grille, bandeau sauge « gardée sur cet appareil » sans
    compte (« Créer un compte », « Plus tard ») ; étapes en pilules (Remplir la grille, Définitions, Mise en page et
    export) ; sous la grille, « Grille remplie à N % », les cases vides et une barre jaune vif ; raccourcis en touches ;
  - le panneau des suggestions : le mot en cases, un coin jaune vif sur les lettres que partage un mot de l'autre
    sens, puis trois listes ensemble (« N mots gardent toutes tes lettres », « N autres mots si tu changes … », « Un
    mot plus court ») à la place des trois boutons ; « Passer aux définitions » ;
  - l'étape 3 : « Ta grille est prête » (PDF avec ou sans la solution, fichier de travail), « Mise en page »
    (définitions en gras, en italique ; leur taille reste automatique), « Mot mystère » fermé derrière « Ajouter un
    mot mystère », avec « Le mot », « Sa définition », « D'où viennent ses lettres » et « Tirer d'autres cases » ;
  - choisir soi-même la case d'un numéro du mot mystère : un clic sur le numéro dans l'aperçu (jaune vif), puis sur
    une case surlignée en jaune pâle qui porte la même lettre ; au clavier, Tab, ← →, Entrée, Échap. Nouveau champ
    `mystery_move` (`{number, x, y}`) de `PATCH /api/grids/<id>` et `POST /api/drafts/edit`, refus
    `mystery_move_refused` / `mystery_move_unknown` ;
  - « Brouillon · notes personnelles », gardé avec la grille, rien que pour toi.
  - étape 1 (retours de recette du 11/12) : « Ta grille te plaît ? » toujours en vue avec « Oui, écrire les
    définitions » ; « En faire une case définition » passe dans ce bloc, en jaune, et efface d'abord la lettre ; le
    sens des mots (Wiktionnaire) sous chaque mot de la liste et sous le mot choisi ; Échap lâche le mot ;
  - sans compte, plusieurs grilles sur l'appareil ([ADR 0041](docs/adr/0041-plusieurs-grilles-sur-l-appareil.md)) :
    chaque grille a son adresse (`/grids/edit?brouillon=<id>`), 20 au plus ; « Mes grilles » les liste (ouvrir,
    supprimer) et, une fois connecté, les range d'un geste ; le PDF se fait sans compte, après une fenêtre qui dit ce
    qu'ajoute un compte gratuit.
- **Créer une grille à la main sans compte** (#216, [ADR 0038](docs/adr/0038-creer-sans-compte.md)) :
  - `/grids/new` crée sans compte un brouillon gardé dans le navigateur (un seul à la fois), que l'éditeur ouvre sur
    `/grids/edit?brouillon=1` : lettres, cases définitions, suggestions, mot mystère, définitions et notes ;
  - nouvelles routes sans état `POST /api/drafts/blank`, `/api/drafts/edit`, `/api/drafts/suggestions` (ni base ni
    mesure, plafond `RATELIMIT_DRAFTS`), qui partagent leur code avec les grilles conservées ; `POST /api/grids/geometry`
    s'ouvre aux invités ;
  - à l'inscription ou à la connexion, le brouillon passe dans « Mes grilles » (`POST /api/drafts/import`) ;
  - l'invitation au compte vient au geste qui en demande un (PDF, fichier de travail, Mes grilles, deuxième grille)
    ou une fois après un vrai travail (moitié remplie, première définition), jamais à l'ouverture ;
  - l'accueil, la FAQ, « ce que le compte apporte » et `llms.txt` le disent.
- **Séparations en pointillés entre les mots d'une expression** (« pomme de terre », « arc-en-ciel ») :
  - le lexique curé gagne une colonne `coupures` (`POMMEDETERRE;pomme de terre;5,7`), calculée à l'export d'après
    les graphies du mot (intersection quand il en a plusieurs : « à bout » et « about » ne coupent pas) ; l'espace et
    le tiret coupent, l'apostrophe non ; `frequences.csv` ne change pas ;
  - l'API ajoute à chaque mot placé une clé facultative `breaks` (indices triés), recalculée à chaque lecture
    (lexique, puis forme écrite du dictionnaire personnel de l'auteur), jamais stockée ni reprise d'un client ;
  - le fichier de grille de l'API ouverte l'accepte, validée, et la rend dans le SVG, le PNG et le PDF (additif, la
    version du format reste 1) ;
  - la grille les dessine en pointillés entre les cases.
- **La définition du mot mystère** (demande de l'auteur du 01/12/2026) : l'auteur donne au mot mystère un indice
  (120 caractères au plus), écrit en italique sous le titre « MOT MYSTÈRE », au-dessus de la rangée de cases :
  dans l'éditeur, à l'impression et au PDF (grille et solution), et en jouant.
  - API : `mystery_clue` dans `PATCH /api/grids/<id>` (la chaîne vide la retire ; sans mot mystère, refus
    `mystery_clue_without_word`) ; `clue` facultatif dans le mot mystère d'une grille conservée et dans le format de
    fichier `flechoir.grid` (même version : les anciens lecteurs l'ignorent).
  - Elle suit le mot mystère : gardée quand ses cases bougent ou que le mot change, retirée avec lui.
  - Interface minimale, en attendant les maquettes B7 ; pas encore dans l'API publique v1 ni en mots croisés.

### Corrigé
- Recette du 14/12, second passage : une case passée en noire (mots croisés) ou en définition se voit aussitôt, avec un
  contour jaune tant qu'elle est sélectionnée ; les miniatures de Mes grilles montrent les cases noires des mots
  croisés ; la grille de Jouer tient en entier dans la hauteur de la fenêtre ; la languette « un mot à l'auteur »
  glisse en s'ouvrant et en se refermant (sans animation si l'on en demande moins), et sort à chaque visite de
  « Quoi de neuf ? » et de « Qui fait le site ».
- Accueil et pied de page revus avec l'auteur (14/12) : « Comment ça marche ? » devient une liste de quatre étapes
  rédigées, sous « Et sur papier » ; le pied de page a trois colonnes titrées sur ordinateur (Créer, Jouer et lire, Le
  site), deux colonnes de quatre liens sur téléphone, et le message « Tes mots. Tes définitions. Ta grille. ».
- Le PDF prend l'habillage des maquettes B7 (S-Editeur-Etape3) : filet jaune en haut, titre en gras et sous-titre
  « Mots fléchés · 6 × 7 cases », grille centrée, pied avec le logo, le nom et l'adresse du site et le numéro de page ;
  la solution porte le sous-titre « Solution ».
- Recette du 14/12 (retours de l'auteur) : « Générer une grille avec ces mots » coche bien le dictionnaire, même avec
  une grille gardée sur l'appareil ; les vignettes de la liste des articles montrent l'illustration de l'article
  (aucune s'il n'en a pas), plus une grille au hasard ; dans Jouer, les cartes de fin ne recouvrent plus la liste des
  mots, et la bande du mot tient dans sa colonne ; dans l'éditeur, les mots qui changent aussi une lettre croisée ont
  leur propre groupe, et « Aucun mot ne garde toutes tes lettres » remplace « 0 mot garde… ».
- Le temps de lecture des articles (« 1 min » partout depuis que leurs textes sont en JSON) est de nouveau calculé.
- **Un mot refusé se voit dès la saisie** (le 07/12/2026, quatorze générations de suite refusées pour un texte trop
  long, sans dire lequel) :
  - sur `/grid`, un mot de plus de 30 caractères, d'une seule lettre ou avec des chiffres n'entre plus dans la liste :
    il reste dans le champ, avec la raison ;
  - une liste collée (virgules, points-virgules, tabulations, retours à la ligne) est découpée en mots ;
  - le lien préparé et la dernière demande gardée dans le navigateur suivent les mêmes règles ;
  - quand le temps manque avec plus de trois mots obligatoires, le message conseille d'en passer en souhaités.
- **Éditeur : une lettre ne disparaît plus un instant pendant la frappe** : chaque lettre relisait la grille, et une relecture en retard remettait à l'écran une grille dépassée (le tutoriel de la grille à la main pouvait aussi sauter une étape). La grille renvoyée par l'écriture entre dans le cache, définitions et notes comprises.
- **Après la connexion ou l'inscription, on revient sur la page d'origine**, requête comprise (`?id=`, `?motif=`…) :
  tous les liens vers `/login` et `/register` passent par `AuthLink` ou `withNext` (en-tête, menus, invitations,
  encadrés) ; la bascule connexion ↔ inscription, le détour par « mot de passe oublié » et un échec de connexion
  Google ou Microsoft gardent la destination. La recherche garde son motif dans l'adresse, et l'éditeur garde pour
  l'onglet les définitions et notes pas encore enregistrées quand la session expire.

### Modifié
- **L'API sans clé : 4 grilles par minute au lieu de 2** (le 04/12/2026, un appelant arrêté à sa troisième grille). Le
  plafond du jour ne change pas (20 grilles et 800 mots par adresse, 500 grilles pour tous).
- **Le titre de `/grid` vise « générateur de mots fléchés »** : « Générateur de mots fléchés gratuit en ligne » (il était « Générer une grille »), description réécrite (143 caractères) ; le titre visible de la page ne change pas.
- **Les retours détaillés ont leur fiche de tri** (`docs/maintenance/retours/`, MAINTENANCE.md §3) : corrections en
  cases à cocher, que `make maintenance` liste tant qu'elles sont ouvertes. Première fiche : les retours de Clément du
  01/12/2026 ; leurs décisions vont à « la grande mise à jour » de la roadmap (accueil B7 adaptée, Outils dans Créer,
  mots croisés à la main). La veille mensuelle relit aussi les promesses de l'accueil.
- **L'article « Pourquoi les IA ratent leurs mots fléchés »** ne laisse plus croire qu'aucune IA n'écrit de
  définitions : elles viennent de l'auteur de la grille, ou d'une IA à qui il les demande.
- **L'accueil mène au connecteur et à l'API** (23/11/2026 : les assistants ne trouvaient `/mots-fleches-ia` et
  `/developpeurs` que par le pied de page) :
  - une ligne discrète, dans le contenu de l'accueil, mène aux deux pages ;
  - la FAQ répond autrement à « Comment créer des mots fléchés avec l'IA ? » (elle disait « ce n'est pas
    nécessaire ») : une IA seule rate sa grille et écrit des définitions de mots croisés, d'après l'article « Pourquoi
    les IA ratent leurs mots fléchés », vers lequel elle mène ; le connecteur et l'API construisent la grille et
    guident l'assistant pour des définitions de mots fléchés ;
  - nouvelle question « Existe-t-il une API pour créer des mots fléchés ? », aussi en données structurées et dans
    `llms.txt` ;
  - le README du dépôt public présente le connecteur et l'API.
- **La description de `/articles`** pour les moteurs : les sujets des articles publiés (le guide, les grilles des IA,
  le jeu dans le monde), « mots fléchés » dès les premiers mots, 127 caractères ; l'ancienne annonçait des sujets
  encore en brouillon.
- **Les pages de mots hors des moteurs** (ADR 0036, demande du 20/11/2026) : `/mots` et toutes les listes passent en
  `noindex, follow` et sortent du sitemap ; elles restent en ligne, dans le menu et dans `llms.txt`. Un interrupteur,
  `MOTS_INDEXES` (`lib/seo.ts`), les remet.
- **Le sitemap date chaque page** : `<lastmod>` du dernier commit qui a touché la page (`scripts/dates-des-pages.mjs`,
  lancé avant `next dev` et `next build`, et par `make deploy` qui construit sans historique git) ; `/articles` et
  `/jouer` gardent aussi la date de leur contenu. `/mots-fleches-ia` rejoint les pages principales (priorité 0,8).

### Sécurité
- **Audit sécurité de la grande mise à jour** (15/12/2026) : les suggestions d'un brouillon sans compte ont leur propre
  plafond (`RATELIMIT_DRAFT_SUGGESTIONS`, 60 par minute au lieu de 300) ; la page confidentialité décrit les grilles
  créées sans compte ; une grille partagée depuis l'éditeur dit qu'elle a été écrite par la personne qui l'envoie, pas
  par nous ni par une IA.
- **DOMPurify 3.5** (tiré par jspdf, pour l'export PDF) : deux failles relevées par `pnpm audit` (GHSA-hrxw-jjj6-2g2j,
  haute, et GHSA-qm7q-q8h9-jg8q).
- **Next.js 15.5.29** (et `eslint-config-next`) : trois failles modérées de 15.5.28 (GHSA-pc58-hwjq-p385 et deux
  autres), relevées par `pnpm audit`.

### Ajouté
- **Le sens des mots dans les suggestions de l'éditeur** : `POST /api/grids/<id>/suggestions` accepte `with_sens: true`
  (aussi avec `shorter`) et joint le sens Wiktionnaire de chaque mot proposé, avec sa licence ; sans fichier des sens,
  les suggestions restent servies (`sens_available: false`). Réponse inchangée sans l'option.
- **Les mots croisés à la main** ([ADR 0039](docs/adr/0039-mots-croises-a-la-main.md)) : `/grids/new?type=croises` et une
  entrée « Mots croisés » dans « Créer » ouvrent l'éditeur en mode croisés : cases noires simples, définitions hors de
  la grille (Horizontalement en chiffres romains, Verticalement en chiffres), lettre isolée, grille coupée et mot sans
  définition signalés, PDF avec la grille numérotée, ses définitions et la solution. Le contenu d'une grille porte un
  `type` (`arrowword` par défaut, `crossword`). Style minimal en attendant les maquettes B7 ; pas de génération
  automatique de croisés.
  Choix de l'auteur du 08/12/2026 : le titre de la page de création suit la bascule (« Créer des mots croisés » /
  « Créer des mots fléchés ») ; « N mots sans définition » ne s'affiche qu'à partir de l'étape des définitions ; au
  PDF, la fenêtre d'avertissement nomme les mots à définir (« OIE (ligne II) »), « Exporter quand même » imprime « … ».
- **Un second projet sur le VPS, isolé** ([ADR 0037](docs/adr/0037-pas-de-cadeaux-sur-le-vps.md), procédure [PAS-DE-CADEAUX-VPS.md](docs/PAS-DE-CADEAUX-VPS.md)) : « Pas de cadeaux ! » tourne sous un compte `pdc` sans droits, avec Podman rootless et son propre tunnel, sans aucun port ouvert. Il est plafonné à 1 Go de RAM, 1 CPU et 8 Go de disque, et ne peut joindre ni les conteneurs de Le Fléchoir ni les services locaux. `/opt/leflechoir` passe en 750. Ces deux documents restent dans le dépôt privé.
- **`make maintenance-serveur`** (ADR 0035) : l'état du serveur pour la séance de maintenance, en lecture seule et en
  une connexion (version, sauvegarde, machine, minuteur, usage, totaux SEO, administrateurs, clés de l'API) ; le
  script part sur l'entrée standard, sans déploiement. La séance planifiée finit par une notification.
- **Le lien préparé part de `/grid`** (essai de découverte du 15/11/2026 : ChatGPT, qui avait trouvé le site, a
  donné le générateur et quatre étapes à faire à la main) :
  - `/grid?taille=moyenne&mots=eric,velo` lance la grille comme `/creer?…`, qui y mène toujours ; `llms.txt`,
    `/developpeurs`, `/mots-fleches-ia` et `/grid` donnent maintenant l'adresse de `/grid` ;
  - `/grid` montre un exemple à vue, sa description le cite, et l'accueil répond à « ChatGPT ou Claude peuvent-ils me
    préparer une grille ? » (aussi dans `llms.txt` et les données structurées) ;
  - la notice de `/v1` et la spécification OpenAPI donnent l'adresse publique en https (`API_PUBLIC_URL`, à défaut
    `OIDC_REDIRECT_BASE`) ; la notice nomme les tailles du site (petite 7 × 9, moyenne 10 × 13) et dit que la grande
    (13 × 16) dépasse la limite de l'API ; `llms.txt` donne cette limite de 15 cases.
- **Le cadre de maintenance** (ADR 0035, `docs/MAINTENANCE.md`, privé) : Claude fait la maintenance, l'auteur
  transmet les retours et essaie ; six critères pour reconnaître une évolution ; trois niveaux d'urgence ; un message
  le mardi soir et un bilan par mois ; sept rituels dans `docs/maintenance/rituels.csv`, leur journal en ajout seul, et
  `make maintenance` (ce qui est dû, stock de grilles du jour), `make maintenance-fait`, `make maintenance-bilan`.
- **Les grilles du jour du 13 au 26 décembre**, au format du téléphone (6 × 9, 6 × 10), sans force annoncée ; trois
  à mot mystère (HIVER pour le solstice, CADEAU, NOEL). Le stock court jusqu'au 26 décembre.
- **Les grilles du jour du 29 novembre au 12 décembre**, au format du téléphone (6 × 9, 6 × 10), sans force annoncée ;
  cinq à mot mystère (SAPIN, TELETHON, NICOLAS pour la Saint-Nicolas, LUMIERES pour la fête de Lyon, NEIGE). Le stock
  court jusqu'au 12 décembre.
- **Se connecter avec Google ou Microsoft** (cap du 26/10/2026, étape 3 ; ADR 0034) :
  - « Continuer avec Google / Microsoft » sur la connexion et l'inscription, par OpenID Connect côté API (PKCE,
    `state`, `nonce`, jeton vérifié), sans SDK ni script du fournisseur ;
  - table additive `identite` (fournisseur et identifiant seulement) ;
  - rattachement à un compte existant par une adresse que le fournisseur certifie, jamais autrement ;
  - « Mon compte » relie ou délie un fournisseur, et un compte sans mot de passe reconfirme chez son fournisseur
    avant sa suppression ;
  - page de confidentialité et registre RGPD (traitement 18), gestes de l'auteur dans PRODUCTION.md : sans clés,
    aucun bouton n'apparaît ;
  - l'écran propose d'abord « Continuer avec Google » ou « Continuer avec ton adresse e-mail », puis le formulaire ;
  - en ligne le 15/11/2026 avec **Google seulement** : Microsoft attend un annuaire Entra (abonnement Azure).
- **Article publié : « Pourquoi les IA ratent leurs mots fléchés »** (14/11/2026, titre validé par l'auteur) : l'essai
  du 14/11/2026, une même grille 7 × 7 demandée à ChatGPT, Gemini, Mistral Vibe, Claude et Copilot, mesurée case par
  case (une seule grille juste, aucune juste et serrée), puis au moteur par l'API ouverte (16 mots sur 16, 33
  croisements justes sur 33, en moins d'une seconde). L'article explique pourquoi elles ratent et comment une IA
  appelle le moteur (connecteur, lien préparé, API). Deux grilles ratées de l'essai l'illustrent (ChatGPT, Claude),
  dessinées avec leurs mots faux et leurs cases inutiles (`GrilleIllustree`, champ `illustrations` des articles). Sa
  petite grille (6 × 6, niveau facile) vient de l'API ouverte ; ses définitions sont écrites par une IA et acceptées
  par `POST /v1/clues/check`.
- **L'article sur les assistants IA, phase 1 : l'essai et sa mesure** (branche `feat/article-ia`, privé) : la consigne
  de test, identique pour tous les assistants (`python -m tools.articles consigne`), et le script qui lit une réponse
  brute et mesure la taille réelle de la grille, les suites de lettres qui sont des mots (lexique curé, puis base
  complète), les croisements justes et les définitions placées là où elles le disent
  (`python -m tools.articles mesurer`). Il lit aussi un fichier de grille de l'API, et une saisie à la main en secours.
  Réponses et résultats dans `data/essais-ia/`, hors du dépôt public.
- **L'API ouverte dans le poste de pilotage et le bilan du lundi** (ADR 0032, point 10 ; fin du lot 5) : une rubrique
  « API ouverte » dans `/admin` (`GET /api/admin/api`) :
  - les demandes de grille et leurs issues ;
  - les voies (connecteur ou API HTTP) et les assistants ;
  - les refus de quota ou d'API fermée ;
  - l'attente dans la file, les formats ;
  - les clés (des comptes seulement) ;
  - les arrivées par un lien d'assistant.

  Le bilan du lundi a son paragraphe « API ouverte ». Rien de neuf n'est mesuré. `make seed-demo` en tire des
  exemples fictifs.
- **L'API ouverte, lot 5 : les développeurs** (ADR 0032), après un retour du 13/11/2026 (« aucune page ne documente
  ton API ») :
  - la page `/developpeurs` : une grille en quatre appels curl, les routes, les réglages, la clé et les quotas, les
    erreurs et leurs codes `reason`, le fichier de grille ;
  - la spécification OpenAPI 3.1 à `/v1/openapi.json`, tirée des modèles des routes ; la notice (`GET /v1`) la cite ;
  - les clés d'API dans « Mon compte » : créer (conditions cochées à la main, clé montrée une fois), lister, révoquer ;
  - le lien préparé décrit à tous les endroits que lit un assistant (`llms.txt`, `/grid`, `/mots-fleches-ia`) ; il
    comprend `taille=petite`, `moyenne` ou `grande`, comme les boutons du générateur ; il ouvre le générateur et lance
    la grille sans clic (plus d'écran « voici ce que j'ai compris » : les réglages se lisent dans le formulaire) ;
  - le pied de page mène au connecteur (« Avec une IA ») et à l'API.
- **L'API ouverte, lot 4 : les annuaires** (ADR 0032 ; à soumettre après l'ouverture, `docs/ANNUAIRES.md`) :
  - le connecteur aux règles de Claude et de ChatGPT : annotations explicites sur chaque outil, aucun horodatage dans
    ce que lit le modèle, l'interface déclarée sans ressource extérieure, le jeton de domaine d'OpenAI servi à
    `/.well-known/openai-apps-challenge` ;
  - la page `/mots-fleches-ia` : l'adresse du connecteur et comment l'ajouter à Claude, ChatGPT et Le Chat (aussi
    dans `llms.txt`) ;
  - le paquet pour l'annuaire de ChatGPT (`tools/api/paquet-chatgpt.sh`) et la fiche du registre MCP
    (`mcp/server.json`, `tools/api/registre-mcp.sh`, preuve par le DNS).
- **Les suites de l'avis complémentaire du 09/11/2026** :
  - **le lexique en deux couches** : l'export écrit la liste de mots (`lexique_cure.csv`, `MOT;forme affichée`, du
    DELA) et les fréquences (`frequences.csv`, de Lexique) dans deux fichiers que l'API joint en mémoire ; plus de
    définitions dans le fichier du lexique ; la forme affichée est toujours une graphie du DELA. Mêmes mots, formes et
    fréquences pour le moteur (mesuré sur le lexique réel) ; `make deploy-lexicon` envoie les deux fichiers et refuse
    un ancien export ;
  - **chaque sens du Wiktionnaire porte sa page source, sa licence et la mention de ses modifications** dans les
    réponses de `/api/sens` et `/api/search` ;
  - **audit des scripts de la page** (note datée sur l'article 82) : la balise d'audience ne lit plus la langue du
    navigateur (l'API la prend dans `Accept-Language`) ; les liens de compte d'une grille partagée ne recopient plus
    le fragment dans `?next=`, qui l'aurait envoyé au serveur ;
  - **un plafond du jour sur la recherche** : 100 000 mots demandés par adresse (`RATELIMIT_SEARCH_WORDS`, refus
    `search_daily_limit`), contre l'énumération du lexique ;
  - `python -m tools.lexicon preuve` : le dossier de preuve du tri, recalculable ; tableau des licences champ par
    champ et dossier du tri dans `docs/juridique` ; `/sources` cite le titulaire du DELA et le fichier de Lexique.
- **La conformité avant l'ouverture de l'API** (avis juridique du 08/11/2026) :
  - l'**empreinte du jour s'efface** à la clôture de chaque journée : les visiteurs sont comptés dans `day_visitors`
    (jour, parcours, pays, sources), et le poste de pilotage additionne ces comptes ; les appels de l'API n'en portent
    plus ;
  - les **mots demandés** ne restent plus dans les événements : seuls les inconnus du lexique, d'un seul tenant, dans
    `missing_word`, sans rien qui relie à qui les a demandés (90 jours) ;
  - `/terms#api` et `/privacy` réécrits d'après l'avis, pour un éditeur particulier ; points de contact DSA dans les
    mentions légales ;
  - une **clé d'API exige l'acceptation des conditions** (version et instant gardés) ; la notice et chaque réponse
    annoncent leur version ; **réserve TDMRep** contre l'entraînement commercial d'IA sur l'API et le connecteur ;
  - **`/signaler`** et `POST /api/contact/signalement` (DSA, art. 16) : adresse du contenu, raisons, nom, e-mail,
    bonne foi, accusé de réception, dans la boîte de réception ;
  - `docs/RGPD.md` : registre à jour, test de mise en balance, procédure de violation, décision sur la conservation
    des données d'identification. Migration 0020, additive.
- **L'API ouverte, lot 3 : avant l'ouverture** (ADR 0032 ; l'API reste fermée en production) :
  - le **connecteur MCP en production** : un service `mcp` (profil « connecteur »), démarré par `server.sh` si
    `MCP_ALLOWED_HOSTS` est rempli, construit et vérifié à chaque déploiement, routé par le tunnel
    (`mcp.leflechoir.fr`) ; il refuse de démarrer sans nom d'hôte ni clé de relais ; `deploy.sh` vérifie son
    adresse publique (`DEPLOY_MCP_URL`) ; marche à suivre dans `docs/PRODUCTION.md`.
  - la **revue de sécurité** (`docs/REVUE-SECURITE-API.md`, privée) : un assistant ne se reconnaît plus au nom
    qu'il se donne mais à son adresse publiée (Anthropic, OpenAI : `make assistant-ranges`), les autres appelants du
    connecteur sont comptés à leur adresse ; un plafond de dessins par assistant ; la page `/grille` dit que le texte
    vient de son auteur, avec « Signaler un contenu » ; corps du connecteur bornés à 64 Ko.
  - le **test de charge** avant l'ouverture : `API_RUNNER=1` fait tourner la file routes fermées, `flask api charge`
    la remplit (sans compter comme un usage) et en rend compte, `tools/api/charge-site.py` mesure depuis le Mac ce
    que voient les visiteurs du site ; marche à suivre et critères dans `docs/PRODUCTION.md`.
  - les **conditions d'utilisation de l'API** (`/terms#api`, à relire par un avocat) et la confidentialité du
    connecteur (`/privacy#api` : l'adresse d'appel sert sans être gardée) ; la règle de débit Cloudflare, chemin exact
    dans `docs/PRODUCTION.md`.
- **L'API ouverte, lot 2 : les voies d'accès** (ADR 0032 ; l'API reste fermée en production) :
  - le **connecteur MCP** (`mcp/`, TypeScript) : créer une grille (il attend la fin), vérifier les définitions, la
    dessiner ; son interface dans la conversation (MCP App) montre la grille, la solution et les liens pour jouer ou
    imprimer ; vérifié dans l'hôte de démonstration officiel ; dans la pile de développement et la CI locale ;
  - après l'essai dans Claude du 28/10 : les définitions s'envoient en paires `{answer, clue}` (une définition ne
    glisse plus sur un autre mot), la vérification livre d'un coup la grille et sa solution dessinées (le bouton
    bascule sans appel d'outil, donc sans autorisation), et une interface plus ancienne se réduit à une ligne : une
    seule grille à jour dans la conversation ; le nom de l'auteur, facultatif, signe la grille ;
  - le **relais par assistant** : les quotas d'un appel venu du connecteur sont ceux de l'assistant (ChatGPT, Claude,
    Le Chat), pas d'une adresse ;
  - la page **`/grille`**, qui lit une grille dans son lien (rien n'est stocké) : la jouer, l'imprimer, l'enregistrer
    dans « Mes grilles » ;
  - le **lien préparé** sur `/creer` : ce qui a été compris, avec tolérance, puis le générateur prérempli ;
  - la mesure de `utm_source`, l'assistant qui a préparé le lien, déclarée dans la page de confidentialité.
- **L'API ouverte, lot 1 : le socle et le fichier de grille** (ADR 0032, refondue le 27/10/2026 ; fermée en production
  tant que l'auteur ne l'a pas ouverte) :
  - une adresse internationale, `/v1/`, la langue en paramètre de la génération ; une clé vaut pour toutes les
    langues, quel que soit le site du compte (espace « api » commun, `API_DATABASE_URL`) ;
  - `GET /v1` : la notice pour les modèles (règles du genre, rôle de l'appelant, guides de style par langue avec des
    exemples, niveaux, langues, limites, marche à suivre) ; messages selon `Accept-Language` (anglais, français,
    allemand), `reason` stable ;
  - `POST /v1/grids` (`type`, `lang`, taille, niveau facile, moyen ou difficile, mots, mot mystère, graine,
    `Idempotency-Key`) répond `202` ; `GET /v1/grids/{id}` rend le **fichier de grille** (format public versionné,
    gardé 24 heures seulement : il appartient au demandeur) ;
  - `POST /v1/clues/check` : les définitions d'un fichier, refusées si elles ne tiennent pas ou donnent la réponse,
    signalées si elles sonnent dictionnaire ; puis les liens pour jouer la grille ou l'ouvrir, qui la contiennent ;
  - `POST /v1/render` : toute grille valide en SVG, PNG ou PDF, signée, sans dépendance système (resvg, Pillow) ;
  - les générations en tâche de fond : une file prise par le processus de génération de chaque langue, né du maître
    gunicorn, qui ne prend jamais la dernière place libre du site ; quotas en base, plafonds, file bornée,
    disjoncteur par langue, garde contre l'aspiration, entrées strictes, ni CORS ni cookie ;
  - les clés (`flk_…`), gardées hachées, gérées dans le compte et en ligne de commande ;
  - la mesure (`client=api`), déclarée dans la page de confidentialité et le registre RGPD (avec les grilles du jour
    réussies, qui y manquaient).
- **Les grilles du jour du 15 au 28 novembre**, au format du téléphone (6 × 9, 6 × 10), sans force annoncée ; cinq à
  mot mystère (BRUME, PRIMEUR pour le beaujolais nouveau, VIOLON pour la Sainte-Cécile, CHAPEAU pour la
  Sainte-Catherine, AVENT). Le stock court jusqu'au 28 novembre.
- **Le socle « moteur et API » de l'international** (cap du 26/10/2026, étape 1 ; ADR 0031) :
  - un code `reason` stable sur **toutes** les erreurs de l'API (validation, erreurs HTTP, jetons, routes), gardé par
    un test qui lit le code ;
  - la langue dans le moteur (`engine/langues.py` : alphabet, valeur des lettres, lettres rares, tables de difficulté
    mesurées ou non), passée au générateur, au solveur, aux géométries autour des mots, à l'éditeur et à l'estimation
    de difficulté ; le français garde ses valeurs (benchmark sur 20 seeds) ;
  - la normalisation par langue (`normalization.py`, recopiée dans les outils du lexique) : en allemand Ä → AE,
    Ö → OE, Ü → UE, ß → SS ; la capitale ẞ devient SS partout ;
  - la langue et le site dans les réponses (`lang`, `site`, en-tête `Content-Language`) ; une langue inconnue arrête
    le démarrage de l'API.
- **Un site de plus, sans réécrire le code** (demande de l'auteur du 27/10/2026 ; ADR 0033, `docs/NOUVEAU-SITE.md`) :
  un profil de déploiement par site (`deploy/sites/<site>.env`), un projet Compose par site sur le serveur, `SITE` en
  paramètre de `make deploy`, `make livrer` et `make deploy-config` (français par défaut) ; le nom public du site
  n'est plus écrit en dur dans le code du site ni dans le relevé SEO, et un test y veille.

### Corrigé
- **Alertes de nuit** : le processus de génération de l'API ne prévient plus Sentry quand la base est injoignable
  moins de deux minutes (le redémarrage de nuit du serveur, à 04:30, en levait deux par redémarrage) ; au-delà, une
  alerte par panne. Les autres erreurs partent toujours tout de suite.
- **Grille du jour** : le panneau « Bravo » vient à l'écran même quand la page ajoute au-dessus la réussite et la
  série ; il restait 64 px sous l'écran sur la grille du 3 novembre (le défilement attend deux images).

### Sécurité
- **Dépendances de l'API** (Dependabot, #256) : SQLAlchemy 2.1.6, sentry-sdk 2.73.0, pydantic 2.14.1, et le pilote
  PostgreSQL passe de psycopg2 à **psycopg 3** (3.3.6). SQLAlchemy 2.1 le prend par défaut pour `postgresql://` :
  monté seul, il empêchait l'API de démarrer (attrapé par la CI locale le 27/10/2026).

### Modifié
- **La CI sur le Mac** (alerte GitHub des 90 % de minutes, 26/10/2026 ; ADR 0030) : `make verifier PR=N` passe les
  contrôles de GitHub (gitleaks, Python, site, parcours sur l'export) sur le commit de la PR fusionné avec main, dans
  une copie propre et une pile Docker jetable, et affiche le résultat sur la PR (contrôle « ci-locale »). `make
  livrer` la lance d'office si besoin. GitHub Actions ne sert plus qu'en secours, à la main ; Dependabot passe au
  mois, groupé.

### Ajouté
- **Cap du 26/10/2026** (décisions de l'auteur ; documentation seule) : une section de la roadmap, l'[ADR 0031](docs/adr/0031-reprise-de-l-international.md)
  (reprise de l'international : socle « moteur et API », puis texte du site, puis allemand ; deuxième langue à choisir ;
  multilingue prévu partout ; comptes séparés par site ; amende l'ADR 0023) et l'[ADR 0032](docs/adr/0032-api-ouverte.md)
  (API ouverte aux assistants IA : génération de grilles seulement, clés, le site d'abord sans attente dans les workers,
  sécurité, licence permissive). Connexions Google et Microsoft, C3 « Premier contact », C4
  « Partager pour jouer en ligne » et la fin de la curation sont prioritaires ; ChatGPT, C2, C5, C6, C8 et le moteur en
  Rust sont gardés en réserve.
- **Les listes de mots de 9 et 10 lettres** (demande de l'auteur du 25/10/2026), au même format que de 2 à 8 : l'outil,
  puis une page par initiale et par terminaison avec la liste complète (13 536 et 12 891 mots validés). À ces
  longueurs, les mots validés sont surtout des formes conjuguées : terminaisons de 7 et 8 lettres, plus IEZ, IONS,
  AIENT, ERAIT, ERONT et EMENT, chacune avec son conseil. Les boutons qui remplissaient les cases à 9 et 10 lettres
  laissent la place à ces pages. Les cases du mot restent sur une seule rangée, comme dans la grille (avant, au-delà de 8
  lettres, elles passaient sur deux et le mot semblait coupé en deux) ; seuls les mots de plus de 10 lettres passent
  sur deux rangées, et sur téléphone seulement.
- **`make livrer PR=N`** (demande de l'auteur du 25/10/2026) : une PR validée se livre d'une seule commande, qui
  attend sa CI, la fusionne, déploie `main` depuis une copie propre et vérifie le site et l'API. Lancée en tâche de
  fond par Claude dès le « validé » de l'auteur, elle le réveille en finissant : plus besoin de le relancer.
- **Les pages Jouer dans les résultats de recherche** (demande de l'auteur du 26/10/2026) : « gratuits » et « en ligne »
  au titre, le mot que l'on tape ; la description d'une grille datée s'ouvre sur l'une de ses définitions et la
  longueur de sa réponse (« Place du pilote », en 9 lettres ?), puis ce qui fait jouer, en 155 caractères au plus ; la
  date de parution dans les données structurées.
- **L'onglet Jouer en calendrier, avec la progression du joueur** (demandes de l'auteur des 25 et 26/10/2026, J3 : « la
  liste des réussites ») : sous chaque grille, et sur `/jouer`, un calendrier centré des grilles parues, mois par mois,
  ouvert sur le mois de la grille. Les grilles réussies y sont cochées, et la série en cours se lit au-dessus et en fin
  de partie. La veille et le lendemain paru se rejoignent dès le haut de la page. Une grille est réussie si elle est
  finie juste sans avoir dévoilé la solution (le joker et le coup d'œil restent des aides). Sans compte, les réussites
  restent dans le navigateur, et le site invite à en créer un ; avec un compte, elles sont gardées avec lui
  (`/api/reussites`, table `grid_success`, migration 0018) et suivent la personne d'un appareil à l'autre. La page
  confidentialité le décrit.

### Corrigé
- **`make livrer`** lit le profil du site dans la copie déployée : il le cherchait dans le dossier de travail, resté
  sur une branche d'avant les profils, et s'arrêtait à la vérification finale après un déploiement pourtant réussi.
- **Déploiement de l'API** : la vérification de l'extérieur réessaie pendant deux minutes. Le 27/10/2026, elle a conclu
  à l'échec quelques secondes trop tôt, pendant que le tunnel se reconnectait (nouvelle image de cloudflared), alors que
  la nouvelle version était en service. Le message de `make livrer` ne laisse plus croire à un retour en arrière.
- **IndexNow après un déploiement** : le signalement attend que Cloudflare serve le nouveau sitemap (cinq minutes au
  plus), puis envoie celui du build. Parti trop tôt, il signalait l'ancien : 304 adresses au lieu de 418 le 26/10/2026.
- **Documentation qui contredisait le code** : le schéma d'[ARCHITECTURE](docs/ARCHITECTURE.md) montrait
  encore un jeton `Bearer` entre le frontend et l'API, alors que la session voyage en cookies depuis
  l'[ADR 0015](docs/adr/0015-session-en-cookies.md) ; ARCHITECTURE et le README du frontend donnaient
  `http://localhost:5001` comme repli de `getApiBaseUrl()`, qui renvoie une chaîne vide (même origine, que
  `next dev` relaie vers l'API) ; [SECURITY](docs/SECURITY.md) disait CORS « sans credentials ». Enfin, le
  commentaire d'`AUTO_MIGRATE` (`backend/app.py`) prévoyait encore des migrations jouées au déploiement,
  écartées par la [roadmap](docs/ROADMAP.md) (Phase 6). Aucun changement de comportement.
- **Relevé SEO** (ADR 0029) : Cloudflare refusait le sitemap au serveur (403 sur la signature « Python-urllib ») ; le
  relevé dit maintenant qui il est. Un échec sur le sitemap n'annule plus les chiffres de Google déjà relevés.

### Sécurité
- **Dépendances du site** (alertes publiées le 25/10/2026) : Next.js 15.5.28 (GHSA-2464-fhr4-w9xw, critique, et
  GHSA-p3m5-59mp-jv5r ; sans effet sur un export statique, mais l'audit de la CI les arrête), DOMPurify 3.4.17 tiré par
  jspdf (GHSA-cg2g-xh64-v4q7, GHSA-mrv2-3pqr-j5jr), Zod 4.6.6 (GHSA-mrhx-c7xc-m3w5).

### Ajouté
- **Les grilles du jour du 1er au 14 novembre**, au format du téléphone (6 × 9, 6 × 10), sans force annoncée ; quatre à
  mot mystère. Les titres écrivent « 1er » pour le premier du mois.

### Ajouté
- **Le tableau de bord du poste de pilotage** (demande de l'auteur du 21/10/2026, ADR 0029), en tête de `/admin` :
  cartes d'audience (visiteurs, pages vues, venus des moteurs, venus des assistants IA) avec l'écart à la période
  d'avant (7, 30 ou 90 jours) et leur courbe ; d'où viennent les visites ; l'usage (grilles générées, parties jouées,
  PDF, comptes) ; le SEO de Google et Bing (impressions, clics, position moyenne, pages indexées) ; les requêtes qui
  montent ; les recherches clés (« générateur de mots fléchés », « créer une grille de mots fléchés »…) ; les
  questions posées dans les moteurs ; les questions de la FAQ. Le détail d'avant est replié dessous.
  - `backend/seo.py` : relevé quotidien par le minuteur (Search Analytics, inspection d'URL, API Bing), gardé en
    base (`seo_daily`, `seo_query_daily`, `seo_url_check`, migration 0017) ; `flask seo sync` et `flask seo status` ;
    dépendance `cryptography` (signature du compte de service) ;
  - accès à poser une fois par l'auteur : docs/PRODUCTION.md, « Les chiffres de Google et Bing » ; sans eux, le
    tableau de bord dit que le SEO n'est pas branché. `make seed-demo` remplit des chiffres SEO fictifs ;
  - la page confidentialité dit ce que sont ces statistiques (des totaux, rien de personnel).

### Modifié
- **Les grilles du jour au format du téléphone** (choix de l'auteur du 21/10/2026, ADR 0026) : à partir de novembre,
  6 × 9 ou 6 × 10, sans force annoncée (`--force` devient facultatif dans `tools.grilles.produire`, la force ne
  s'affiche plus quand une grille n'en a pas) ; tri des mots strict jusqu'à 81 cases (un 6 × 10 sortait sinon des mots
  rares) ; cases à 56 px au moins pour 6 colonnes, qui tiennent sans défiler sur téléphone. Les textes ne promettent
  plus de force.

### Corrigé
- **Déploiement du sens des mots** (ADR 0028) : `server.sh lexicon` ne transmettait que l'empreinte du lexique ; celle
  du sens des mots se perdait, et `sens.sqlite` restait en `.nouveau` sans être mis en service.

### Ajouté
- **La grille du jour quand le calendrier ne suit pas le stock** (choix de l'auteur du 21/10/2026, ADR 0026 révisée) :
  - le stock épuisé, `/jouer` le dit (« La grille du jour arrive bientôt ») et propose de rejouer les grilles parues,
    au lieu de garder l'ancienne sous le titre du jour ;
  - une grille à venir ne se voit plus avant son jour : sa page n'écrit pas la grille au build et annonce sa date,
    puis la charge le jour venu, sans redéployer (`components/jouer/page-grille.tsx`) ; le sitemap ne porte que
    les grilles parues au build ; l'outil `tools.grilles.produire` écrit les pages sous cette forme ;
  - `/jouer` écrit au build, sous la grille, une présentation de la rubrique et les quatorze grilles parues, chacune
    vers sa page datée : ce que lit un moteur avant d'exécuter la page ; le navigateur y ajoute les grilles parues
    depuis le build, et le repli s'appuie sur cette liste ;
  - parcours `tests/jouer.spec.ts` (horloge du navigateur fixée).
- **Jouer et écrire au doigt, sans accroc** (demande de l'auteur du 21/10/2026), dans la grille du jour, la grille
  des articles et l'éditeur (mode lettres), par un même champ de saisie (`components/grid/saisie-grille.tsx`) :
  - le champ invisible qui ouvre le clavier se pose sur la case touchée : le téléphone défile jusqu'à elle, et non
    plus jusqu'au haut de la grille (une case du bas finissait sous le clavier) ;
  - la case du curseur reste à l'écran : de côté dans une grille plus large que l'écran, en hauteur au-dessus du
    clavier (`visualViewport`) et sous ce qui colle en haut ;
  - le Retour arrière marche avec les claviers qui ne nomment pas la touche (Gboard sur Android), grâce à un
    caractère témoin gardé dans le champ ; une suggestion du clavier qui insère plusieurs lettres les écrit toutes ;
  - plus de zoom au double toucher sur une grille (`touch-action: manipulation`) : toucher deux fois une case
    change de sens ;
  - la définition en cours colle en haut de l'écran (sous l'en-tête à partir de la tablette) ; sur téléphone,
    l'en-tête ne colle plus, pour laisser la place à la grille une fois le clavier ouvert ;
  - Android : le clavier rétrécit la page au lieu de la recouvrir (`interactive-widget=resizes-content`) ;
  - éditeur : les trois choix « Combler les trous / Remplacer le mot / Plus court » passent à la ligne au lieu de
    faire déborder la page sur téléphone ;
  - parcours `tests/tactile.spec.ts` (téléphone 390 px, tablette 820 px, clavier ouvert simulé).
- **La navigation en rubriques des maquettes du 07/10/2026** (`docs/maquettes/navigation-2026-10/`, choix de l'auteur
  du 21/10/2026), sans le nouveau style, qui attend son accord :
  - ordinateur : le logo, le compte et « Créer une grille », puis la ligne Accueil, Créer, Jouer, Articles, Outils,
    avec « Mes grilles » à droite ;
  - téléphone : le logo et « Menu », puis quatre pastilles (Créer, Jouer, Articles, Outils) qui se partagent la
    largeur ; le menu regroupe tous les liens et le compte ;
  - la rubrique de la page est marquée (`aria-current`) ; deux pages de navigation, `/creer` et `/outils`, hors des
    moteurs (`noindex, follow`) ;
  - « À toi de jouer » devient « Jouer » dans la barre et « La grille du jour » sur la page (il se lisait aussi
    « fais ta grille ») ; les articles gardent leur « À toi de jouer » ;
  - le pied de page et les fils d'Ariane des listes de mots ne changent pas ; ancres et hauteur de l'éditeur
    suivent le nouvel en-tête.
  - textes accordés à la navigation : les invitations des listes de mots mènent à la grille du jour (`/jouer`), sans
    promettre qu'elle est plus facile ; la FAQ des listes ne dit plus « ta grille du jour » pour la grille du
    lecteur ; la page confidentialité situe les dictionnaires dans Outils.
  - un seul nom par outil (choix de l'auteur du 21/10/2026) : « Chercher un mot » pour la recherche par motif
    (titres, boutons, liens ; le titre pour les moteurs reste « Recherche de mots ») et « Mes dictionnaires »
    partout, comme « Mes grilles ».
- **Être cité par les assistants IA** (demande de l'auteur du 20/10/2026, #134) : une FAQ de onze questions sous
  l'accueil, en clair et en données `FAQPage` (`content/faq-accueil.ts`) ; une page `/a-propos`, « Qui fait Le
  Fléchoir », en données `AboutPage`, reliée au pied de page et au sitemap ; `/llms.txt`, écrit au build depuis la
  configuration du site (outils, guide, articles publiés, listes, FAQ). `robots.txt` ne change pas. Ce qui reste à
  l'auteur (Bing Webmaster Tools, se faire citer ailleurs, relevé mensuel) : `docs/VISIBILITE-IA.md`, privé.
- **Listes de mots de 2 à 8 lettres, toutes au même format** (demande de l'auteur du 20/10/2026) : pour chaque
  longueur, l'outil puis une page par initiale et par terminaison avec la liste complète (2, 3, 4, 7 et 8 lettres
  rejoignent 5 et 6). Terminaisons : une lettre pour 2 et 3 lettres ; celles de 5 lettres pour 4 ; à 7 et 8 lettres,
  celles de 6 plus ERA, AIT, ABLE, ANCE, ETTE, EUSE, ISME. Listes refaites d'après la curation terminée : 86, 426,
  1 528, 4 211, 7 226, 11 001 et 15 128 mots. Les pages « Mots de 2 / 3 lettres » gardent leur adresse et leur titre
  pour les moteurs ; « Et aussi » mène à la même combinaison une lettre de moins et une de plus.
- **Pages de mots protégées contre la copie en bloc** (15/10/2026) : les listes rangées dans `frontend/src/content/mots/listes/`, qui ne part plus dans le dépôt public ; `robots.txt` ferme `/mots/` aux robots d'entraînement d'IA (pas à Google) ; mentions légales : section « Les listes de mots » (protection de la base de données, art. L341-1 CPI).
- **Les pages de mots, porte d'entrée depuis Google : une page par initiale et par terminaison, la liste complète dans
  le HTML** (demande de l'auteur du 08/10/2026 ; face à listesdemots.net, motsavec.fr… : listes propres, sans publicité,
  outil en tête, maillage serré) :
  - **84 pages** : `/mots/cinq-lettres/commencant-par-a` à `…-z` (25 pages : pas de X, qui n'a aucun mot) et
    `/mots/cinq-lettres/finissant-par-ez` (13 terminaisons : E, S, R, T, ER, RE, TE, ES, ON, NT, EE, IE, EZ),
    `/mots/six-lettres/…` (25 initiales et 21 terminaisons, avec AGE, EUR, ION, ENT, ANT, ISE, ONS, IER). Une
    combinaison sans mot n'a pas de page (404), jamais une page vide. H1 « Mots de 5 lettres commençant par A », titre
    de 60 caractères au plus, description unique avec le nombre de mots et trois exemples, canonique, `BreadcrumbList`
    à quatre niveaux ;
  - **liste complète dans le HTML** (statique, indexable), groupée par deuxième lettre (« commençant par ») ou par
    initiale (« finissant par »), **en caractères normaux** (ni gras ni chasse fixe), aérée, en colonnes aussi larges
    que le mot est long ; court texte d'accroche varié par page (six tournures par type, conseil propre à la lettre ou
    à la terminaison, nombre de mots et trois exemples de la liste), **à relire par l'auteur** (`content/mots/intros.ts`) ;
  - données : `tools/lexicon/listes.py` étendu (`ListSpec.terminaisons`, `cinq-lettres.json`, `six-lettres.json`, et
    `catalogue.json` : effectifs par initiale et par terminaison, date de génération qui ne bouge que si la liste
    change) ; les lots gardés par l'IA (`-ia.`) comptent désormais comme validés ; tests dans `tools/lexicon/tests/` ;
  - maillage : page d'avant et d'après (A ↔ B), toutes les initiales et terminaisons de la longueur, la même page pour
    l'autre longueur (5 ↔ 6), l'outil, l'index ; l'index `/mots` présente les longueurs et les combinaisons ;
  - sitemap : toutes les pages, **`lastModified` = date de génération des listes**.
- **Recherche qui se met à jour toute seule** (même API que `/search`, anti-rebond de 300 ms) dans les cases des pages
  de mots ; « Chercher » et Entrée restent immédiats ; sur une page de combinaison, la liste statique laisse la place
  aux résultats dès qu'on touche aux cases (« Remettre la liste » la rend). Le motif reste dans l'adresse (`?motif=`),
  de 2 à 15 lettres : la rangée s'adapte à sa longueur.
- **Sélecteur de longueur (2 à 15 lettres)** au-dessus des cases : un lien vers la page de la longueur quand elle
  existe (2 et 3 : les listes ; 4 à 10 : les outils), sinon la rangée change de taille sur place et la recherche s'y
  fait. Les cases se répartissent sur deux rangées égales au-delà de 8.
- **Pages « Mot de 4, 6, 7, 8, 9 et 10 lettres »** (outil, FAQ, texte court, **à relire par l'auteur**). Le hub de 5 et de
  6 lettres est vide tant qu'on ne cherche pas (l'outil, les liens vers toutes les pages « commençant par » et
  « finissant par », le texte, la FAQ) ; la liste ne s'affiche d'emblée que sur une page de combinaison ou avec `?motif=` ;
  4 à 10 gardent leurs raccourcis en boutons.
- **Signaler un mot** depuis les listes : un mode « Signaler un mot » (discret, sous la liste) fait apparaître un
  drapeau par mot (`SuggestWord`, `POST /api/suggestions`) avec la nouvelle origine **`mots`** (schéma, test, poste de
  pilotage et curateur) ; lien « Il manque un mot ? Écris-moi » vers le contact.
- **Invitation après les résultats**, en second temps : « Cette grille te donne du fil à retordre ? Joue une grille
  plus facile » (constante `ADRESSE_JOUER` : l'article `/articles/mots-fleches-dans-le-monde` en attendant `/jouer`) et
  « Et si tu fabriquais la tienne ? C'est guidé pas à pas » (`/grid`).
- **FAQ à six questions** : « Tu te sers de cet outil pour combler les trous d'une grille que tu crées ? » (compte
  gratuit, dictionnaires personnels en premier ; liens vers `/search` et `/register`), `FAQPage` sur tous les hubs.
- **Style ocre** (maquettes du 07/10/2026) sur les pages de mots : cases, pastilles de raccourcis, en-têtes de section,
  titres en Georgia sur ordinateur, peu de gras sur téléphone ; contrastes calculés (WCAG AA).
- **« Mot de 5 lettres » : les mots s'affichent sur la page même, avec une FAQ** (`/mots/cinq-lettres`, porte d'entrée
  depuis « mot de 5 lettres commençant par a ») :
  - « Chercher » (et Entrée) appelle l'API de recherche (`apiFetch`, `POST /api/search`, 500 mots au plus) et affiche
    les mots en gros caractères, en colonnes, sous les raccourcis, avec leur nombre ; message clair sans résultat, et
    en cas d'erreur de l'API avec un bouton « Réessayer » ; lien discret « Ouvrir dans la recherche complète » ;
  - les raccourcis « commençant par » et « finissant par » deviennent des **boutons** qui remplissent les cases et
    lancent la recherche sur place ; la page reste statique (aucun mot dans le HTML) ;
  - le motif est écrit dans l'adresse (`?motif=A????`) et relu au chargement (lettres et `?`, accents retirés, de la
    longueur de la page, au moins une lettre, sinon ignoré) ;
  - zone de résultats annoncée (`aria-live="polite"`) ; sous-titres « Mots de 5 lettres commençant par… » et
    « finissant par… » ;
  - **FAQ** de 5 questions (`content/mots/faq-longueur.ts`, paramétrées par la longueur, **à relire par l'auteur**) et
    données structurées `FAQPage` à côté de la `BreadcrumbList` ;
  - `RangeeDeLettres` devient contrôlée (état dans le nouveau `OutilLongueur`) ; tests e2e mis à jour, axe avec
    résultats ajouté à `accessibility.spec.ts`.
- **« Mot de 5 lettres »** (`/mots/cinq-lettres`, réorientation des pages de mots du 08/10/2026 : la demande est « mot de 5 lettres commençant par… », de gens bloqués dans une grille) :
  - **en haut, l'outil** : une rangée de 5 cases comme une ligne de grille ; on tape les lettres connues, on laisse
    vides les autres, « Chercher » ouvre la recherche par motif (`/search?motif=P???E`, cases vides = `?`). Passage
    automatique à la case suivante, Retour arrière qui revient en arrière, flèches, Entrée, collage d'un mot entier,
    accents retirés ; cases de 48 px au moins, une étiquette par case, gros caractères ; aucun appel d'API (page
    statique) ;
  - raccourcis « Commençant par » (A à Z) et « Finissant par » (E, S, R, T, ER, RE, TE, ES, ON, NT, EE, IE) vers la
    recherche ; pas de liste de mots (le lexique reste privé) ; un court texte, **à relire par l'auteur**
    (commentaire en tête de la page) ;
  - **gabarit pour 4 à 10 lettres** : `PageLongueur` et `RangeeDeLettres` prennent la longueur en paramètre ; une
    nouvelle longueur demande une entrée dans `content/mots/longueurs.ts` et un dossier `app/mots/<slug>/page.tsx`
    avec son texte ; seule la page de 5 lettres est publiée ;
  - titre, description, canonique, aperçu, fil d'Ariane, sitemap ; dans l'index `/mots`, **en tête**, avant les listes
    de 2 et 3 lettres (qu'on garde, sans les mettre en avant) ; tests dans `tests/mots-longueur.spec.ts`.
- **Listes de mots** (décision de l'auteur du 06/10/2026, [docs/ACQUISITION.md](docs/ACQUISITION.md) §3 angle 3 et §5 « S2 ») :
  - les pages `/mots` (index), `/mots/deux-lettres` et `/mots/trois-lettres` : les mots validés par l'auteur, groupés
    par initiale en gros caractères (colonnes qui se resserrent sur téléphone), un lien « A?? dans la recherche » par
    initiale, un texte éditorial (à quoi servent ces mots, les pièges, une astuce de verbicruciste), liens vers le
    générateur et le guide ; titre, description, canonique, aperçu, fil d'Ariane en données structurées, sitemap, lien
    « Listes de mots » dans le pied de page. **Texte à relire par l'auteur** (commentaire en tête de chaque page) ;
  - la **recherche par motif lit `?motif=`** (lettres et `?` seulement) : les pages de listes y mènent avec le motif
    rempli ;
  - `make listes` (`python -m tools.lexicon listes`) écrit `frontend/src/content/mots/<slug>.json` depuis les
    décisions de l'auteur (lots `-ia.` exclus) et les mots gardés d'office, dans le lexique curé ; ni fréquence ni
    définition ([ADR 0021](docs/adr/0021-moteur-prive-site-public.md)) ; tests dans `tools/lexicon/tests/test_listes.py` ;
    `docs/LEXICON.md`.
- **Le sens des mots** ([ADR 0028](docs/adr/0028-sens-des-mots-wiktionnaire.md)) : deux acceptions du Wiktionnaire sous chaque mot de la grille générée, dans l'éditeur (encadré « Sens du mot », sans bouton « Utiliser »), dans la recherche par motif et sous la grille du jour une fois finie ; affiché d'office, une case le masque ; une mention de licence par écran ; `make lexicon-sens` construit le fichier, `make deploy-lexicon` l'envoie s'il a changé. Jamais dans les cases ni le PDF.
- **ADR 0028** : « Le sens des mots », tiré du Wiktionnaire (CC BY-SA), affiché à côté des grilles (Générer, éditeur, recherche, grille du jour une fois finie), jamais dans les cases ni le PDF ; cadrage du lot dans l'ADR.
- **Premier article publié** : « Les mots fléchés dans le monde » (/articles/mots-fleches-dans-le-monde), relu par l'auteur le 07/10/2026, avec sa petite grille à jouer. Les deux autres restent en brouillon. Aucun article ne donne plus les mots de sa grille dans le texte : c'étaient les solutions.
- **Articles** (ligne éditoriale du 06/10/2026 ; « Articles » est un nom provisoire, à choisir par l'auteur) :
  - `/articles` et une page statique par article : chapeau, signature à la première personne, date, temps de
    lecture, sommaire, liens vers le générateur, la recherche par motif et le mot mystère ; données structurées
    `Article` et `BreadcrumbList`, canonique, aperçu « article », sitemap avec `lastmod` ; lien dans le pied de page ;
  - un brouillon (`draft: true`) reste en `noindex`, hors du sitemap et de la liste publique ; en production, sa
    page n'affiche que « en préparation » ;
  - chaque article a sa **petite grille à jouer**, produite par notre générateur avec les mots-clés de l'article
    (requête, seed et réponse gardées) et définie à la main : au toucher ou au clavier (flèches, Tab, Entrée,
    Retour arrière), « Vérifier », « Voir la solution » ; le remplissage s'écrit au crayon (Architects Daughter) ;
  - le lecteur note la **force** de la grille de 1 à 6 (`POST /api/articles/<slug>/force`, migration 0016
    additive) ; la moyenne s'affiche (« Force moyenne : 3,4 sur 6, 27 avis »). Une note par personne et par jour,
    rattachée à l'empreinte du jour puis anonyme ; déclarée dans la page confidentialité et le registre (traitement 14) ;
  - trois brouillons à relire : écrire une définition, le retour des mots fléchés, le jeu dans le monde.
- **Reprise du texte des articles dans la page** (demande de l'auteur du 07/10,
  [ADR 0027](docs/adr/0027-texte-des-articles-editable.md)) : le texte d'un article vit dans
  `textes/<slug>.json` (titre, description, chapeau, sections ; balisage léger `**gras**` et
  `[lien](/adresse)`), assemblé par la coquille TSX qui garde dates, brouillon, liens et grille — le rendu ne
  change pas. En développement, un **crayon sur la page de l'article** (sans compte : le développement suffit)
  rend le texte **écrivable dans la page même, dans sa typographie** — pas de plein écran ni de formulaire
  (retour de l'auteur du soir) : zones sans cadre qui grandissent, gestes du paragraphe touché (« Une phrase
  dessous », suppression), barre d'enregistrement fixe au pouce. `GET`/`PUT /api/articles/<slug>/texte`
  réécrit le fichier **du dépôt** (dossier monté en dev seulement, `TEXTES_DIR`) ; le git reste la vérité,
  l'auteur relit le diff. Des **notes de relecture** jaunes s'accrochent aux sections (ancre stable, donc pas
  de dérive quand un paragraphe bouge) plus une pour l'article entier ; elles se gardent seules au flou
  (`GET`/`PUT /api/articles/<slug>/notes`, dossier `data/annotations/` monté en dev seulement, `NOTES_DIR`)
  et ne partent jamais ni dans le site ni dans le dépôt public (`tools/public/prive.txt`). Sans dossier monté
  — la production — les adresses répondent 404. Aucune création d'article, aucune traversée de chemin,
  écriture atomique, corps validé (ancres uniques, longueurs).
- **La grille du jour** ([ADR 0026](docs/adr/0026-la-grille-du-jour.md), axe joueurs J2) : `/jouer` publie une
  grille nouvelle chaque jour, dessinée par notre moteur, et `/jouer/<date>` garde chaque grille passée (une
  grille, une page, au sitemap) — le build casse s'il reste moins de sept jours de grilles devant lui
  (`tools/grilles/produire.py` écrit la donnée et la page du jour, requête et réponse gardées). Le jeu : dans
  les cases, au toucher ou au clavier (flèches, **Tab** pour le sens, Entrée pour le mot suivant), définitions
  en clair sous la grille, chrono discret qui part à la première lettre, mot mystère qui se remplit au fil des
  lettres, et le remplissage **au crayon** (Architects Daughter, capitales à la main, OFL — crédit dans les
  mentions légales). **Joker** vérifie les cases déjà complétées et compte ses tours (la première fois, un
  dialogue s'explique avant d'agir) ; **Voir la solution** demande d'abord — un coup d'œil de trois secondes
  ou l'abandon définitif ; **Imprimer** sort la grille seule, jamais la solution ; **Partager** envoie le lien
  de la page (feuille de partage du téléphone, presse-papiers sinon) — le lien seul, pas une partie. La mesure
  ajoute la **partie jouée** (la première lettre écrite, la même balise que les pages vues, sans cookie) :
  déclarée dans la page de confidentialité et le registre (traitement 12), elle remplit « Parties jouées »
  dans les indicateurs de la course.
- **Indicateurs de la course** ([#201](https://github.com/maximefd/terminator-app/issues/201), lot C0,
  [ADR 0023](docs/adr/0023-cap-sur-la-premiere-place.md)) : un bloc « La course » dans `/admin` (sous les seuils),
  en tête du bilan du lundi et dans `make stats`, par semaine ISO (du lundi au dimanche, UTC) :
  - les **quatre dernières semaines complètes**, et la semaine en cours à part, hors de la tendance (le bilan
    l'omet : il part en début de semaine) ;
  - **visiteurs** (la somme, jour après jour, des empreintes qui ont appelé l'API, comme « Usage »), **générations
    réussies**, **grilles terminées** (les exports PDF vus par la balise et les grilles conservées, avec leurs deux
    parts) et **comptes créés** ;
  - la **tendance** de la dernière semaine complète face à la précédente : en hausse, en baisse, ou stable sous
    5 % d'écart ;
  - **parties jouées, grilles publiées et avis reçus** : « à venir », jamais un zéro. Un lot qui livre sa fonction
    déclare son événement dans `RACE_COUNTED` (`backend/stats.py`) : sa ligne se remplit alors partout ;
  - rien de neuf n'est mesuré : ce sont les événements d'usage déjà collectés, relus. La page confidentialité et le
    registre RGPD ne changent pas.
- **Écran de génération v2** ([#220](https://github.com/maximefd/terminator-app/issues/220), décisions de l'auteur) :
  une **barre de progression** remplace les grilles qui défilent (plus de « Garder celle-ci » ni d'« Essai n° ») ;
  l'événement `progress` porte `expected_s`, la fin attendue (le budget, ou la dernière amélioration plus la
  patience). **Plus de choix « Du catalogue » / « Sur mesure »** : toutes les grilles sont dessinées par le moteur,
  cinq tailles d'un clic (7×9, 10×10, 10×13, 13×16, 15×15) et une taille libre de 5 à 20. **Taille conseillée** pour
  les mots imposés (`best_size`), à prendre d'un clic. La rangée du **mot mystère passe au-dessus de la grille**, à
  l'écran et dans le PDF.
- **Grille à la main : trois départs** ([#221](https://github.com/maximefd/terminator-app/issues/221)) : le tutoriel
  propose la première ligne et la première colonne, une **grille de magazine tirée au hasard** (`POST
  /api/grids/geometry`, `engine/geometry.py`, posée comme une modification annulable), ou une grille vierge.
  `/grids/new` ne montre plus la galerie des mises en page du catalogue (les 39 fichiers restent, profils du moteur).
- **« Sur mesure » devient le mode par défaut, la grille arrive au plus vite** ([#219](https://github.com/maximefd/terminator-app/issues/219),
  décisions de l'auteur, [ADR 0025](docs/adr/0025-moteur-v2.md)) : `GENERATION_GEOMETRY=sur_mesure`,
  `GENERATION_QUALITY=best`, `GENERATION_QUALITY_BUDGET_S=5` par défaut ; sur mesure, les réglages de #219 sont pris
  (`SUR_MESURE_SETTINGS`) et la grille est rendue dès que tous les mots sont placés ou qu'elle n'a pas changé depuis
  1,5 s (pour 100 cases, proportionnel au-delà) ; une grille réparée a au plus 23 % de cases définitions jusqu'à 130
  cases, 21 % au-delà. Le site choisit « Sur mesure » par défaut. `POST /api/grids/difficulty` sur mesure rend un taux
  mesuré et `best_size`, la plus petite grille qui a la meilleure probabilité de recevoir les mots imposés (table
  `SUR_MESURE_SUCCESS`, `benchmarks/difficulty_sur_mesure.py`). Le catalogue reste dans le code, inchangé.
  Mesuré à 5 s : 10×10 8 à 9 mots de la liste en médiane (grille rendue en 2,1 s), 15×15 12, 10×13 10.
- **Moteur v2, sur mesure : réparer la géométrie pendant le remplissage** ([#219](https://github.com/maximefd/terminator-app/issues/219),
  lot C1, étape 8, [ADR 0025](docs/adr/0025-moteur-v2.md) toujours proposée) — réglages du moteur, **tous coupés par
  défaut** (rien ne change pour le site) : réparation de la géométrie (`repair`, `repair_move`, `repair_merge`,
  `repair_max_density`), mots souhaités en réserve (`soft_pool`), montée depuis la meilleure grille (`climb_share`,
  `climb_swap`, `climb_elite`), essai arrêté s'il ne peut plus battre la meilleure grille (`fail_fast`), géométrie
  assortie aux mots (`match_geometry`, `match_lengths`, `geometry_profile`). `v2_bench.py --generator-option`.
  Mesuré (32 mots, `best`, 80 générations par format) : 10×10 de 6 à 8 mots en médiane, 15×15 de 9 à 13, dans la
  bande de densité ; porte tenue (9 et 13 à 10 s, 9 et 12 à 4 s) si une grille réparée peut monter à 23 % de cases
  définitions. Réglages coupés : les 780 trajectoires de `baseline.json` identiques.
- **Mot mystère** ([#218](https://github.com/maximefd/terminator-app/issues/218), lot C3b) : des cases lettres
  portent un petit numéro, et leurs lettres, remises dans l'ordre, forment un mot à deviner (un prénom, « MERCI »,
  « JOYEUX NOEL »). Champ replié « Mot mystère (facultatif) » à la génération, panneau dans l'étape « Mise en page
  et export » de l'éditeur (placer, changer, autres cases, retirer). Numéro dans le coin bas droit des cases, là
  où n'entre aucune flèche, et rangée de cases numérotées sous la grille, dans le même dessin à l'écran et dans
  le PDF, remplie sur la page solution. Cases choisies par un module pur du moteur (`engine/mystery.py`, seedé) :
  une par lettre, loin des mots imposés et souhaités, un numéro par mot autant que possible, réparties sur la
  grille. Une lettre absente : la grille revient quand même, avec `mystery_error` (`reason`
  `mystery_letters_missing`, lettres manquantes) et « Relancer la génération ». Gardé avec la grille conservée
  (colonne `mystery`, migration additive 0015) ; une lettre numérotée corrigée déplace seulement son numéro, ou
  le signale s'il n'a plus de case. La génération elle-même ne change pas, et le mot n'est jamais mesuré. Avec le moteur v2 : dans le JSON comme
  dans le flux (`done`, et chaque `best`, donc aussi une grille gardée en cours de route par « Garder celle-ci »),
  en `first` comme en `best`, du catalogue comme sur mesure.
- **Moteur v2 intégré : « Du catalogue » ou « Sur mesure »** ([#210](https://github.com/maximefd/terminator-app/issues/210),
  lot C1, étape 9, [ADR 0025](docs/adr/0025-moteur-v2.md) proposée) — branche `feat/moteur-v2`, qui réunit #205, #206,
  #207, #209 et #211 :
  - API : champ `geometry` de `POST /api/grids/generate`, `catalogue` (défaut, réglage `GENERATION_GEOMETRY`) ou
    `sur_mesure` : l'orchestrateur tire une géométrie générée à chaque essai (`quality=best` : la meilleure ;
    `first` : la première remplie). Sur mesure, toute taille de 5 à 20 cases de côté (`size_out_of_range` sinon) ;
    5×11 et 11×5 refusés (`geometry_unavailable`) ; mots de 9 lettres au plus (`must_words` avant de chercher). La
    grille dit sa `geometry` ; mise en page « sur-mesure ». `POST /api/grids/difficulty` : sur mesure, aucun taux
    (`success_rate` et `level` à `null`). Nouveau champ mesuré `geometry`, déclaré dans la page confidentialité.
  - Site : sous le choix du format, « Du catalogue » (« Une mise en page relevée dans un magazine, à
    l'identique. ») ou « Sur mesure » (« Le moteur dessine lui-même la grille : il y place davantage de tes
    mots. ») ; sur mesure, une vignette « Taille libre » (largeur et hauteur de 5 à 20). Badge du mode sous la
    grille ; estimation « pas encore mesuré » sur mesure.
  - Moteur : la variante `fill_determined` est **prise par défaut**, au catalogue aussi. Mesuré sur les 39 layouts
    × 20 seeds : même réussite (lexique curé : 779 → 780/780), p95 de 2,96 à 0,63 s (lexique curé) et de 1,88 à
    0,74 s (DELA) ; avec 3 mots obligatoires, 119 → 160 grilles sur 220 (lexique curé, 10 s). Les taux de
    `difficulty.py`, mesurés avant, deviennent pessimistes (à remesurer). Nouvelle référence `baseline.json` (39 layouts) ; l'ancienne devient `baseline-v1.json`, que
    `--no-fill-determined` reproduit trajectoire pour trajectoire (420/420).
  - Bancs : `test_harness.py --fill-determined / --no-fill-determined` ; bras `sur_mesure` et
    `sur_mesure_premiere` de `v2_bench.py` (le chemin de l'API).
- **Vraie progression de la génération** ([#209](https://github.com/maximefd/terminator-app/issues/209), lot C1) :
  - API : réglage `quality` (`first`, la première grille ; `best`, la meilleure de plusieurs essais de
    l'orchestrateur dans `GENERATION_QUALITY_BUDGET_S`, 10 s par défaut, plafonné à 45 s). Sans valeur, le
    réglage du serveur `GENERATION_QUALITY`, **`first` par défaut** tant que l'auteur n'a pas tranché.
  - Flux SSE sur la même route (`Accept: text/event-stream`) : `progress` toutes les 0,5 s, `best` à chaque
    amélioration (au plus une fois par seconde), puis `done` (le corps du mode JSON) ou `error` (mêmes `reason`).
    La place de génération est tenue jusqu'à la fin du flux ; l'usage est enregistré en fin de flux. Mode JSON
    inchangé. Nouveau champ mesuré `quality`, déclaré dans la page confidentialité.
  - Site : `apiStream` (`api-client.ts`) ; pendant la recherche, la meilleure grille du moment remplace la grille
    fantôme, avec « Essai n° 14 · record : 7 de tes 12 mots » et un bouton « Garder celle-ci » (nom provisoire)
    qui l'arrête et la garde.
- **Moteur v2 : géométrie autour des mots** ([#207](https://github.com/maximefd/terminator-app/issues/207), lot C1,
  étape 4) : `engine/skeleton.py` pose les mots de l'auteur avant de dessiner le reste ; seule retouche du solveur,
  `pinned={mot: emplacement}`, plus une variante désactivée par défaut, `fill_determined` (un croisement à un seul
  candidat n'est plus refusé). Bras `genere` et `squelette` dans `v2_bench.py`.
  - **Porte A non tenue** : 32 mots souhaités, 5 placés (médiane) en 10×10 à 1,6 s (porte : 9), 7 en 15×15 à 4 s
    (porte : 12) ; tenue pour 5 mots obligatoires faciles (98 à 100 %, contre 62 % au catalogue en 13×16) ;
  - à budget égal, la géométrie générée porte 2 à 3 fois plus de mots de la liste que le catalogue avec
    l'orchestrateur (10×13 : 6 contre 2 ; 13×16 : 7 contre 3). Pas encore branché sur l'API.
- **Moteur v2 : géométrie générée puis remplie** ([#206](https://github.com/maximefd/terminator-app/issues/206), lot C1,
  étape 3) : `engine/geometry.py` dessine une géométrie de 5 à 25 cases de côté aux codes des 39 layouts du
  catalogue (bords en `x-x-…`, 17 à 21 % de cases définitions, au plus 16 % de mots de 2 lettres, aucune case
  définition collée à une autre, aucune lettre isolée ni case vide, mots de 9 lettres au plus), garde la plus
  facile à remplir de quatre (`fill_risk`), et le solveur actuel la remplit via `GridTemplate.from_rows`.
  - **Porte A, partie 1 tenue** : 20/20 grilles remplies à 20 s en 10×13, 13×16, 10×10 et 15×15 ; p50 de 0,05 s
    en 10×13 (catalogue 0,36 s) et de 0,50 s en 13×16 (catalogue 0,49 s), lexique curé ;
  - `benchmarks/catalog_profile.py` (profil du catalogue par format) et `benchmarks/geometry_bench.py` (banc de
    remplissage, sans passer par `grid_generator.py`) ;
  - `grid_edit.geometry_issues(rows)` : les règles de mise en page de l'éditeur, lisibles sur une forme seule et
    partagées par l'éditeur, les tests et le générateur ; `layout_warnings` garde exactement son comportement ;
  - tests : 1 000 géométries par taille, du 5×5 au 25×25 et dix formats non carrés, sans une violation ; même seed,
    même géométrie. Pas encore branché sur l'API.
- **Moteur v2 : l'orchestrateur « plusieurs grilles, garder la meilleure »** ([#205](https://github.com/maximefd/terminator-app/issues/205),
  lot C1, **désactivé par défaut**) : `backend/engine/orchestrator.py` (pur) enchaîne des essais courts, chacun avec
  une seed dérivée de (seed, k), sur tous les layouts du format, et garde la meilleure grille : mots obligatoires,
  souhaités, `unknown_share`, part de lettres, mots de 2 lettres. Arrêt au budget, à N essais ou quand tous les mots
  souhaités sont placés ; rappel `on_progress` ; géométries en liste ou par une fabrique (étape 3 à venir).
  - Branché dans `GridGenerator` derrière `orchestrate=False` : réglage coupé, les 420 trajectoires de
    `baseline.json` sont identiques. Pas encore exposé par l'API.
  - Mesuré par `backend/benchmarks/v2_bench.py` (quatre listes de 32 mots à nous, 20 seeds, cinq formats, budgets
    égaux) : 1,73 → 3,32 mots souhaités par grille à 10 s, 1,99 → 3,87 à 20 s (médiane 2 → 4) ; grilles 365 → 390
    et 392 → 400 sur 400 ; `unknown_share` 25 → 20-21 % ; 3 mots imposés : 72 → 87 % de réussite. Profil, pistes
    réfutées et chiffres : [benchmarks](backend/benchmarks/README.md).
- **IndexNow** : après chaque mise en ligne du site (`make deploy`, `make deploy-front`), toutes les adresses du
  sitemap sont signalées aux moteurs qui partagent IndexNow (Bing, donc Copilot). La clé, publique par nature, est
  servie à la racine du site ; `make indexnow` relance l'envoi à la demande. Un échec n'arrête pas le déploiement.
- **Définitions des dictionnaires dans l'éditeur** (#91) : quand un mot de la grille a une définition dans un
  dictionnaire de l'auteur, l'étape Définitions la propose sous le champ du mot (« Dans ton dictionnaire
  « Cuisine » : … », bouton « Utiliser », enregistré aussitôt). Rien n'est recopié d'office ; une même définition
  rangée dans deux dictionnaires n'est proposée qu'une fois (`dictionary_definitions` dans la grille).
- **Formulaire de contact, « Signaler ce problème » et boîte de réception** ([#131](https://github.com/maximefd/terminator-app/issues/131),
  Phase 8, lot 3b) :
  - `POST /api/contact` (motif, message de 10 à 2 000 caractères, adresse de réponse facultative) : cinq messages
    par heure, pot de miel, pas de captcha tiers ; connecté, le message est lié au compte et disparaît avec lui ;
    ni adresse IP ni empreinte ; gardé 12 mois (migration 0014, additive) ;
  - « Signaler ce problème » après un refus de génération : la page Contact s'ouvre sur « problème » avec
    l'identifiant de la requête (`X-Request-ID`, désormais exposé par CORS) ;
  - la boîte de réception de `/admin` : lire, marquer comme lu, supprimer ; seule exception aux « agrégats, en lecture
    seule » (ADR 0016, point 6, mis à jour) ; les tests d'autorisation énumèrent les routes d'écriture ;
  - l'e-mail de notification ne recopie jamais le message : une notification par message jusqu'à cinq par 24 heures,
    puis une seule pour les suivants, sous le plafond quotidien d'alertes ; « messages reçus » dans le bilan
    hebdomadaire ;
  - page confidentialité et registre RGPD (traitement 9) mis à jour.
- **Proposer sa mise en page au catalogue** (roadmap, point 5C) : une grille faite à la main, finie et sans
  avertissement de mise en page, dont la forme n'est pas déjà au catalogue, peut être proposée depuis l'étape
  « Mise en page et export » de l'éditeur, ou au moment d'imprimer : une fenêtre propose, une seule fois par forme,
  « Proposer et imprimer » ou « Imprimer sans proposer » (`POST /api/grids/<id>/propose-layout`, raisons `grid_not_full`,
  `layout_warnings`, `layout_invalid`, `layout_in_catalog`). Seule la forme est gardée, une fois par forme
  (table `layout_proposal`, migration additive) ; elle part avec le compte. `make layouts-pull` la rapatrie dans
  la page Layouts du curateur : → l'ajoute au catalogue, ← la refuse. La grille dit désormais si sa forme est
  au catalogue (`catalog_layout`, formes du catalogue gardées en mémoire et relues dès qu'un fichier change) et si
  elle est déjà proposée (`layout_proposed`).
  Déclaré dans la page confidentialité.
- **Créer une grille à la main** (roadmap, point 5B, `/grids/new`) : depuis une mise en page du catalogue,
  choisie dans une galerie, ou depuis une grille vide de 4 à 20 cases de côté où l'on place soi-même les cases
  définitions. La grille s'ouvre dans l'éditeur ; un emplacement que rien ne contraint encore invite à se lancer
  (« Lance-toi, écris ton premier mot ! »), les autres proposent les mots qui gardent les croisements valides.
  Sans compte, on parcourt les mises en page, avec une invitation à créer un compte. Outil à part entière :
  « Créer à la main » dans le menu du haut. Un tutoriel en étapes courtes, au-dessus de la grille (jamais
  par-dessus), à chaque grille encore vide : placer d'un clic les cases définitions habituelles (une sur deux sur
  la première ligne et la première colonne), écrire un premier mot, puis un mot qui le croise, remplir la grille ;
  grille remplie, il propose de passer aux définitions et accompagne la première. Les étapes se valident d'elles-
  mêmes (ou par « Suivant ») ; il se passe d'un clic, atténue le reste de l'écran pour guider l'œil, et l'encart
  « Besoin d'aide ? » permet à tout moment de le revoir ou d'ouvrir le guide dans un nouvel onglet. Le
  préremplissage reste proposé tant que la première ligne et la première colonne sont vides, et aucun
  avertissement de convention ne s'affiche tant qu'aucune lettre n'est écrite. **« Plus court »** propose des mots
  qui n'occupent que le début d'un emplacement : les poser met une case définition derrière eux, en un geste.
  **L'accueil** présente la création à la main comme la troisième fonctionnalité majeure, avec la génération et
  la recherche : titre, bouton d'entrée et section « Ou construis-la toi-même ». Sur une grille générée,
  « Revoir le tutoriel » n'apparaît pas (le tutoriel est celui de la grille faite à la main).
- **Mesure d'audience sans cookie : pages vues, temps passé, exports PDF** ([#130](https://github.com/maximefd/terminator-app/issues/130),
  [ADR 0016](docs/adr/0016-mesure-d-usage-sans-cookie.md), Phase 8, lot 3a) :
  - le navigateur signale la page qu'il quitte à `POST /api/audience` (chemin sans paramètres, nom d'hôte seul du
    référent, langue principale du navigateur, temps visible), en `fetch` JSON avec `keepalive`, **sans cookie ni
    identifiant** et jamais rattachée à un compte ; l'export d'une grille en PDF est compté de même ;
  - **opposition** : un lien dans le pied de page et sur la page confidentialité (le refus est la seule chose notée
    dans le navigateur, `localStorage`), et Global Privacy Control, honoré aussi par le serveur ; elle ne coupe que
    cette balise. Les robots et les navigateurs pilotés sont écartés ;
  - la rubrique « Audience » du poste de pilotage : pages vues et visiteurs, temps visible médian, pages les plus
    vues, sources (accès direct, moteurs de recherche, **moteurs de réponse IA**), langues des navigateurs, exports PDF ;
    `flask stats` en donne un résumé ; les chiffres de l'API ne changent pas ;
  - page confidentialité, registre RGPD (traitement 12) et ADR 0016 mis à jour ; jeu de données fictives complété.
- **Éditeur : déplacer les cases définitions** (roadmap, point 5A) : une case vidée peut devenir une case
  définition, une case définition peut redevenir une case lettre ; les mots et les flèches se recalculent, et
  l'annulation suit. Un changement qui sort des conventions (case qui n'annoncera aucune définition, lettre
  isolée, mot sans case définition, case qui annonce trop de mots) demande d'abord confirmation (« Transformer
  quand même »), puis reste signalé dans un encadré « Pas conventionnel ». Les raccourcis clavier, Tab en tête,
  sont affichés en permanence sous la grille.
- **Poste de pilotage : système, alertes et bilan hebdomadaire** ([#129](https://github.com/maximefd/terminator-app/issues/129),
  [#132](https://github.com/maximefd/terminator-app/issues/132), Phase 8, lot 2,
  [ADR 0022](docs/adr/0022-echantillons-systeme-et-alertes.md), proposée) :
  - **échantillons système** : chaque minute, `flask system tick` note la mémoire du serveur et celle de l'API,
    le CPU, les places de génération prises, la taille de la base, la dernière sauvegarde copiée hors du serveur
    et si l'API répond. Gardés 30 jours, puis résumés par jour et gardés 13 mois (migration additive `0011`,
    trois tables). Tout se lit dans `/proc`, sans dépendance de plus ;
  - **rubrique « Système »** de `/admin` (`GET /api/admin/system`) : mémoire et sauvegarde en indicateurs,
    24 heures et 30 jours en graphiques, et le journal des envois. Elle dit aussi quand le minuteur manque ou
    s'est arrêté ;
  - **alertes par e-mail** : mémoire au-delà de 75 %, refus « occupé » et p95 au-delà des seuils de l'ADR 0013,
    pic d'erreurs 500, sauvegarde manquante, API qui ne répond plus ; **bilan de la semaine** le lundi matin ;
  - **envois plafonnés** : une alerte par type et par 24 heures, dix envois par 24 heures tous types confondus,
    chaque envoi inscrit au journal avant de partir ; objets fixes ; rien ne part sans `ALERT_EMAIL` ;
  - **le déclencheur** : un minuteur du serveur (`tools/monitor/tick.sh`, par cron), **à installer par
    l'auteur** ([PRODUCTION.md](docs/PRODUCTION.md)). En local : `make system-tick`, `make test-alert`,
    `make weekly-report` ; `make seed-demo` remplit aussi le serveur fictif.
- **Poste de pilotage : usage, générations, erreurs** ([#129](https://github.com/maximefd/terminator-app/issues/129),
  Phase 8, lot 1). `/admin` répond aux questions des rubriques « Usage », « Générations » et « Erreurs », à partir
  des seuls événements déjà collectés (ni table, ni champ, ni migration) :
  - l'évolution par jour sur 30 jours : visiteurs, recherches, générations et grilles obtenues, comptes créés,
    grilles conservées, durée p95, refus « occupé », erreurs dont 5xx ;
  - le parcours, en visiteurs d'un jour : visite → recherche ou génération → grille obtenue → compte créé →
    grille conservée, sur 7 et 30 jours ;
  - les générations par format et par issue (grille, délai dépassé, mots qui n'entrent pas, mots non placés,
    sans solution), avec médiane et p95, puis selon le nombre de mots imposés et la **longueur** du plus long,
    et leur croisement (de quoi nourrir [#73](https://github.com/maximefd/terminator-app/issues/73)) ;
  - les refus « occupé » séparés (serveur, visiteur), les pays comptés en visiteurs ;
  - les seuils de l'ADR 0013 en trois états : vert, orange dès 80 % du seuil, rouge au-delà, sur 30 et 7 jours.

  Les graphiques sont des SVG dessinés par un petit composant, sans bibliothèque ; chaque valeur se lit aussi
  dans un tableau, et un contrôle axe couvre l'écran. Sources, langues des navigateurs et temps passé attendent
  la balise ([#130](https://github.com/maximefd/terminator-app/issues/130)).
- **Données fictives pour le poste de pilotage** (Phase 8, prérequis de
  [#129](https://github.com/maximefd/terminator-app/issues/129)) : `make seed-demo` (`flask usage seed-demo`)
  remplit la mesure d'usage d'une base locale de six semaines d'événements vraisemblables — générations de toutes
  issues, recherches, comptes, grilles conservées, erreurs, pays, mots imposés absents du lexique, un jour
  d'incident. Refusée en production, relançable sans doublon, sans toucher aux vrais événements
  ([CONTRIBUTING.md](CONTRIBUTING.md)).
- **Le format qui donne le plus de chances, en un clic** ([#73](https://github.com/maximefd/terminator-app/issues/73)) :
  quand un autre format ferait mieux d'au moins 15 points avec les mots imposés, l'estimation le nomme et propose
  « Passer en 10 × 13 » ; à chances égales, le plus petit format. Les formats qui accueillent un mot trop long
  sont eux aussi cliquables.
- **Étude de faisabilité des grilles à thème par IA** ([docs/ETUDE-GRILLES-THEME-IA.md](docs/ETUDE-GRILLES-THEME-IA.md),
  [#140](https://github.com/maximefd/terminator-app/issues/140), [#141](https://github.com/maximefd/terminator-app/issues/141),
  [#142](https://github.com/maximefd/terminator-app/issues/142)) : mots de thème mesurés sur le moteur (souhaités,
  obligatoires, imposition incrémentale), place d'une définition dans sa case, coût de l'IA, concurrence, paiement
  et TVA, AI Act et RGPD, trois scénarios économiques, plan par jalons et ADR à écrire. Aucune décision prise.
  - mesures refaites le 01/10/2026 avant et après #182 (mots souhaités posés en tête) : 60 mots de thème en
    mots souhaités donnent 2,3 à 2,8 mots placés par grille au lieu de 0,2 à 0,4 ; mots obligatoires et
    imposition incrémentale inchangés ; la recommandation ne change pas ;
  - scripts de mesure versionnés : `backend/benchmarks/theme_study.py` (`wish`, `must`, `incremental`, option
    `--backend` pour mesurer un autre commit), `theme_lists.py` et `clue_fit.py`.
- **Guide « Comment créer des mots fléchés »** (`/creer-des-mots-fleches`, Phase 9 recadrée le 29/09/2026) :
  la première page de contenu, pour les passionnés. Une introduction au sujet, puis la méthode de l'auteur, à la
  première personne, sur une grille 7 × 9 construite à la main (layout 7x9-001, vingt mots courants), impasse
  comprise ; six étapes dessinées par le composant des grilles (flèches calculées par le moteur), des données
  structurées `Article` et un lien « Guide » dans le pied de page. Les pages outils ne changent pas.
- **Suggestions de mots des utilisateurs** ([#144](https://github.com/maximefd/terminator-app/issues/144),
  [#145](https://github.com/maximefd/terminator-app/issues/145), [ADR 0020](docs/adr/0020-suggestions-et-ajouts-au-lexique.md)) :
  - sur le site, en un clic, avec ou sans compte : un drapeau « Signaler ce mot » (recherche, grille générée,
    éditeur) et « Ce mot manque ? Propose-le » (recherche sans résultat, mot hors lexique de l'éditeur) ;
  - « Mes suggestions de mots » dans Mon compte : en attente, retenue, écartée ;
  - signaux implicites : mots imposés inconnus, mots rangés par au moins deux personnes dans leurs dictionnaires,
    mots du lexique remplacés à la main ;
  - pour l'auteur : la rubrique du poste de pilotage, `make suggestions-pull`, l'onglet « Suggestions » du
    curateur (→ garder ou ajouter, ← retirer ou ignorer), `additions.csv` pour les mots absents du DELA, et
    `make deploy-lexicon` qui réexporte le lexique puis renvoie les réponses au serveur ;
  - confidentialité et registre RGPD (traitement 11), purge à 13 mois, suppression avec le compte.
- **CI sur l'export statique** ([#121](https://github.com/maximefd/terminator-app/issues/121)) : le job de bout en
  bout tourne deux fois, sur `next dev` et sur le site tel qu'il est publié, l'export (`out/` et `out/_headers`)
  servi comme par Cloudflare Pages (`wrangler pages dev`, même version que le déploiement). `csp.spec.ts`, sauté
  sur le serveur de dev, y vérifie la CSP de chaque page. En local : `PLAYWRIGHT_STATIC=1` (CONTRIBUTING.md).
- **Mise en ligne de Le Fléchoir** (25/09/2026) : le site sur `leflechoir.fr` (Cloudflare Pages), l'API sur le
  VPS derrière Cloudflare Tunnel, le lexique curé, les sauvegardes de la nuit sur R2 (juridiction UE). Premier
  déploiement, retour arrière joué deux fois et sauvegarde restaurée depuis R2 sur le vrai serveur ; checklist de
  mise en production à 13/14 ([PRODUCTION.md](docs/PRODUCTION.md), « Mis en ligne le 25/09/2026 »). L'ADR 0004 est
  remplacée par l'ADR 0013. La bêta privée derrière Cloudflare Access est abandonnée : le site est ouvert et
  indexable dès sa mise en ligne.
- **Mesures sur le VPS** ([#124](https://github.com/maximefd/terminator-app/issues/124),
  [ADR 0013](docs/adr/0013-cible-hebergement-production.md)) : `load_profile.py` sur le serveur de production. Le
  VPS est 2 à 2,5 fois plus lent que le Mac ; la RAM reste loin du seuil (35 %), le p95 global est à 14,96 s, et
  les grands formats comme les mots imposés touchent le budget de 20 s. Proposition : rester sur le VPS-1.
- **`make deploy-lexicon`** ([#118](https://github.com/maximefd/terminator-app/issues/118)) : le lexique curé
  exporté sur le Mac part sur le serveur sans sa colonne de définitions (Wiktionnaire, non servies), avec une
  empreinte vérifiée ; l'API redémarre, et le lexique précédent reprend sa place si elle ne charge pas le
  nouveau (lexique curé, 50 000 mots au moins). `make deploy-status` en donne la date. Lexique de lancement :
  l'export du curateur tel qu'utilisé chaque jour (filtre « aucun »). `make deploy` accepte désormais un
  `decisions.csv` modifié (le curateur l'écrit sans cesse ; il n'entre dans l'application que par le lexique),
  et `docs/PRODUCTION.md` donne l'ordre de la première mise en ligne.
- **Espace d'administration et poste de pilotage** ([#128](https://github.com/maximefd/terminator-app/issues/128),
  [ADR 0016](docs/adr/0016-mesure-d-usage-sans-cookie.md)) :
  - `user.is_admin` (migration 0008, additive), posé par `flask admin grant ADRESSE` sur une adresse confirmée,
    jamais par l'API ; `revoke` et `list` ;
  - `/api/admin/*` répond à tout autre compte, et à tout visiteur (jeton absent, expiré ou forgé), le même 404
    qu'une adresse inconnue ; contrôle unique pour tout le blueprint ; chaque accès journalisé ;
  - `GET /api/admin/stats` : les chiffres de `flask stats` en JSON, agrégats seulement ;
  - page `/admin`, liée nulle part, en `noindex` (balise et `X-Robots-Tag`), qui montre la page 404 à tout autre
    visiteur : seuils de l'ADR 0013, chiffres du jour, de 7 et 30 jours, formats, mots imposés, mots absents du
    lexique, pays, erreurs par route, dernières générations ;
  - tests d'autorisation qui énumèrent toutes les routes d'administration, et parcours e2e.
- **Sauvegardes de la nuit copiées hors du serveur** ([#120](https://github.com/maximefd/terminator-app/issues/120)) :
  `tools/db/backup-offsite.sh` fait un dump chiffré pour la clé publique `age` (il refuse sans elle), le copie
  sur Cloudflare R2 (seau en juridiction UE, rotation à 30 jours par le seau), vérifie la taille de la copie,
  rattrape les sauvegardes de la semaine qui manqueraient là-bas, note la dernière réussite (affichée par
  `make deploy-status`) et peut prévenir un service de surveillance. Les scripts de sauvegarde lisent
  `ENV_FILE`. Essayé avec un stockage compatible S3 : copie, rattrapage, restauration depuis la copie distante.
- **Déploiement** ([#119](https://github.com/maximefd/terminator-app/issues/119),
  [ADR 0019](docs/adr/0019-deploiement.md), [PRODUCTION.md](docs/PRODUCTION.md)) :
  - `make deploy` : le commit (jamais un dossier de travail) part par SSH ; le serveur sauvegarde la base,
    construit l'image, attend qu'elle soit « healthy », vérifie `/api/status`, et revient seul à la version
    précédente en cas d'échec ; puis le site, construit à partir du même commit, part sur Cloudflare Pages ;
  - `make rollback`, `make deploy-status` ; quatre versions gardées, avec leurs images ;
  - `/api/status` vérifie aussi la base de données (503 et `reason: database_unavailable` si elle est
    injoignable) ;
  - `docs/PRODUCTION.md` devient le runbook : préparer le serveur (SSH par clé, pare-feu, mises à jour
    automatiques, journald), Cloudflare, déployer, revenir en arrière, restaurer, changer un secret, surveiller ;
  - essayé sur un serveur simulé : premier et deuxième déploiement, version cassée, retour arrière, ménage.
- **Compose de production** ([#117](https://github.com/maximefd/terminator-app/issues/117),
  [PRODUCTION.md](docs/PRODUCTION.md)) : `docker-compose.prod.yml` (PostgreSQL, API sous gunicorn, cloudflared),
  sans aucun port publié ; réglages un par un depuis `.env.production` (modèle versionné), le jeton du tunnel
  n'entrant pas dans l'environnement de l'API ; healthcheck de l'API ; journaux dans journald, effacés à
  14 jours. Essayé de bout en bout sur une machine de test. Dependabot suit les images Docker.
- **Mesure d'usage côté serveur** ([#116](https://github.com/maximefd/terminator-app/issues/116),
  [ADR 0016](docs/adr/0016-mesure-d-usage-sans-cookie.md)), sans cookie ni script tiers :
  - un événement par génération (format, layout, mots imposés en nombre, longueur et présence dans le lexique,
    issue — grille, raison du `422`, refus « occupé » ou rate limiting —, durée, temps CPU, tentatives), par
    recherche (forme du motif, pas son texte), par étape de compte, par grille conservée, et par erreur sur une
    route connue ;
  - chaque événement porte le site, la langue, le pays et une empreinte du jour : un hachage de l'IP et du
    navigateur avec un sel quotidien détruit le lendemain. L'adresse IP n'est jamais enregistrée ;
  - conservation : texte des mots imposés 90 jours, événements 13 mois, suppression avec le compte ; purge
    faite chaque jour par la première requête mesurée (`flask usage purge` à la main) ;
  - `flask stats` : chiffres du jour, de 7 et de 30 jours, seuils de l'ADR 0013, formats, réussite selon le
    nombre de mots imposés, mots imposés absents du lexique, pays, erreurs par route, dernières générations ;
  - `created_at` et `last_login_at` sur les comptes (migration 0007) ; une session renouvelée compte comme
    une connexion, une fois par jour au plus ;
  - la page de confidentialité et le registre décrivent cette mesure ; les erreurs de génération qui n'en
    avaient pas reçoivent un code `reason` (`no_words`, `unknown_format`).
- **Pages légales pour l'ouverture** ([#114](https://github.com/maximefd/terminator-app/issues/114)) :
  - **mentions légales** réécrites : éditeur particulier non nommé (LCEN, art. 6, III, 2), hébergeurs (OVH,
    Cloudflare), contact, crédits affichés sur le site (DELA, Lexique, Archivo Narrow, Inter) ;
  - **confidentialité** réécrite pour le site en ligne : responsable, données et bases légales, journaux
    (14 jours), rapports d'erreur, messages de contact, durées (dont les comptes inactifs depuis 3 ans),
    sous-traitants et lieux de traitement, droits et CNIL ;
  - **conditions d'utilisation** (`/terms`) : âge minimum, ce qui appartient à l'utilisateur (dictionnaires,
    grilles, libres d'usage), suggestions de mots données au site, abus, absence de garantie ; citées à
    l'inscription et dans le pied de page ;
  - **registre des traitements** ([docs/RGPD.md](docs/RGPD.md)) ;
  - plus aucun lien vers GitHub sur les pages publiques (test Playwright).
- **Page contact et `security.txt`** ([#115](https://github.com/maximefd/terminator-app/issues/115)) : `/contact`
  donne `contact@leflechoir.fr` (suggestions, problèmes, demandes sur ses données) et `securite@leflechoir.fr`
  (failles), avec un lien dans le pied de page ; `/.well-known/security.txt` (RFC 9116) est écrit au build, avec
  une expiration à 360 jours. Les adresses viennent de la configuration du site. Le formulaire viendra en Phase 8.
- **Référencement technique** ([#113](https://github.com/maximefd/terminator-app/issues/113)), écrit au build de
  l'export statique :
  - `robots.txt` ouvert à tous les robots, moteurs de réponse IA compris, et `sitemap.xml` des cinq pages
    publiques (accueil, recherche, génération, mentions légales, confidentialité) ;
  - sur ces pages : description, adresse canonique, aperçu de partage (Open Graph, image `og.png`) ;
    sur l'accueil, des données structurées `WebApplication` ;
  - les pages privées (compte, grilles, dictionnaires, connexion, liens reçus par e-mail) en `noindex`, sans
    `Disallow` : un robot doit pouvoir lire la page pour voir son `noindex` ;
  - un manifeste, et une page 404 en français ;
  - un test Playwright des titres et des balises.
- **Roadmap jusqu'au lancement public et au-delà** ([roadmap](docs/ROADMAP.md), PRD mis à jour) :
  - La **Phase 6 devient « Durcissement et lancement public »**, de 6b à 6g :
    - nom et domaine ;
    - site configurable et référencement technique ;
    - pages légales et contact ;
    - mesure côté serveur ;
    - serveur et déploiement ;
    - bêta privée, puis ouverture.
  - **Quatre nouvelles phases** : 8 (poste de pilotage), 9 (acquisition), 10 (international) et 11 (grilles à thème par IA, offre payante).
  - Un **critère mesurable de fin de la curation française**, préalable à l'international.
  - Les **suggestions de mots des utilisateurs** (1e) : signaler un mot à retirer, proposer un mot à ajouter ; l'auteur tranche dans le curateur.
  - **Trois ADR** :
    - [ADR 0016](docs/adr/0016-mesure-d-usage-sans-cookie.md) : mesure d'usage côté serveur, sans cookie ni script tiers ;
    - [ADR 0017](docs/adr/0017-un-site-par-langue.md) : un site et un nom par langue, un seul moteur ;
    - [ADR 0018](docs/adr/0018-nom-du-site-francais.md) : le site français s'appelle **Le Fléchoir** (`leflechoir.fr`).
- Miniature de chaque grille dans « Mes grilles » : l'API envoie la **forme** avec le résumé
  (`x` case définition, `-` case lettre), et la liste la dessine. Avec cent grilles, c'est la
  silhouette qu'on reconnaît — ni lettres ni mots ne transitent pour l'afficher. Vignette de 44 px,
  cadre épais, sans quadrillage : à cette taille les traits d'un 13×18 ne feraient qu'un gris sale.
- Page d'accueil reprise : elle montre désormais **une grille finie produite par le moteur** —
  définitions, flèches, et une bascule vers la solution — rendue par le composant de l'application,
  si bien qu'un visiteur voit exactement ce que le logiciel fabrique. Le parcours y est numéroté
  parce qu'il l'est vraiment : générer, conserver, retoucher, définir puis imprimer. La recherche par
  motif et les dictionnaires, qui ne sont pas dans cette séquence, gardent leur propre bloc.
- **Suivi des erreurs avec Sentry**, API et navigateur, **inactif sans DSN** (`SENTRY_DSN`,
  `NEXT_PUBLIC_SENTRY_DSN`) : rien ne part en développement. Seules les erreurs sont envoyées, sans cookies,
  en-têtes d'authentification, corps de requête, variables locales ni adresse IP, et le jeton des liens reçus
  par e-mail est retiré des adresses. Le gestionnaire d'erreurs de l'API interceptant tout, il transmet
  lui-même l'exception à Sentry. Vérifié par un vrai rapport dans les tests (backend) et dans un navigateur.
- **Journaux structurés** : JSON en production (`LOG_FORMAT`, texte en développement), une ligne par
  événement avec la méthode, le chemin et l'identifiant de la requête. Cet identifiant reprend `CF-Ray`
  (Cloudflare) et revient dans l'en-tête `X-Request-ID`. gunicorn suit le même format, journal d'accès compris
  (adresse du visiteur, chemin **sans query string** : un jeton n'y figure jamais). Vérifié sur l'image en
  configuration de production : toutes les lignes sont du JSON, aucune n'est en double.
- **Mot de passe oublié et confirmation de l'adresse** ([ADR 0014](docs/adr/0014-emails-du-compte.md)) : un
  lien par e-mail pour choisir un nouveau mot de passe (une heure, une seule fois, sans révéler si le compte
  existe), et un lien de confirmation envoyé à l'inscription, redemandable depuis « Mon compte ». Liens signés,
  sans table ; migration `0005` (`email_verified_at`). En développement, les e-mails arrivent dans **Mailpit**
  (http://localhost:8025) et ne partent jamais ; en production, par le relais SMTP du prestataire.
- **Revue des licences** ([docs/LICENCES.md](docs/LICENCES.md)) : sources linguistiques, polices, dépendances
  et dépôt public, avec ce que chaque licence demande. Le DELA versionné est sous LGPLLR, qui impose de
  joindre sa licence : c'est fait (`backend/DELA-NOTICE.md`, `backend/LGPLLR.txt`), comme la licence OFL de
  la police des grilles (`frontend/public/fonts/OFL.txt`). Aucune dépendance sous GPL ou AGPL. Restent à
  trancher : la provenance des layouts recopiés de livres, et le dépôt public ou privé.
- **Page « Mon compte »** (#79) : l'adresse e-mail, ce que le compte contient, et sa suppression — mot
  de passe redemandé, confirmation qui dit ce qui disparaît, déconnexion et retour à l'accueil. Nouvel
  endpoint `GET /api/users/me`.
- `make bench-load` (`backend/benchmarks/load_profile.py`) : profil de charge de l'API — RAM après
  chargement, CPU et durées par génération, générations simultanées en threads et en processus — dans un
  conteneur de 2 CPU et 2 Go. Ce sont les mesures de l'[ADR 0013](docs/adr/0013-cible-hebergement-production.md),
  à refaire sur le VPS la première semaine.
- **Sauvegardes de la base** : `make db-backup` (dump PostgreSQL compressé dans `backups/`, chiffré par
  `age` si `BACKUP_AGE_RECIPIENT` est défini, rotation à 30 jours) et `make db-restore-check FILE=…`,
  qui restaure la sauvegarde dans une base jetable, compte les lignes des tables puis la supprime — la
  base en service n'est jamais touchée. Le serveur n'aura que la clé publique : il chiffrera ses
  sauvegardes sans pouvoir les relire ([ADR 0013](docs/adr/0013-cible-hebergement-production.md)).
- [ADR 0013](docs/adr/0013-cible-hebergement-production.md) — **cible d'hébergement de production** : un VPS
  OVH derrière Cloudflare (tunnel, frontend statique sur Pages), environ 65 € par an, choisi sur mesures
  (RAM, CPU par génération, concurrence, PyPy). L'hébergement mutualisé est écarté : il aurait partagé ses
  ressources et son utilisateur système avec un site en activité.
- **gunicorn** pour la production (`backend/gunicorn.conf.py`, commande par défaut de l'image) : 3 workers
  synchrones, application chargée une fois avant de les créer. Le développement reste sur `python run.py`,
  qui recharge le lexique du curateur.
- **Places de génération** : au plus 2 générations à la fois (une par cœur) et une seule par visiteur,
  429 au-delà (« Le générateur est occupé »). Les verrous sont des fichiers, communs à tous les workers et
  rendus si l'un d'eux meurt. Le rate limiting comptait les requêtes par minute, pas leur recouvrement :
  quatre générations sur deux cœurs doublaient la durée médiane.
- `make preview-remote` : tunnel Cloudflare **temporaire** pour faire tester l'app à quelqu'un à
  distance sans qu'il clone le repo, sans rien déployer (cohérent avec
  [ADR 0004](docs/adr/0004-pas-de-deploiement-en-ligne.md)) — l'URL n'existe que tant que la commande
  tourne. Corrige au passage `allowedDevOrigins` (mal placé sous `experimental`, ignoré depuis
  Next 15.5) pour que l'accès distant au serveur de dev fonctionne à nouveau.
- Effacer des lettres dans l'éditeur ([ADR 0012](docs/adr/0012-grille-modifiable.md)) :
  `Retour arrière` efface en remontant — maintenu, il vide le mot — et `Suppr` efface sur place. Les
  trous sont un **état de travail** : le mot garde sa longueur (`P?RTE`, jamais `PRTE`), il est dit
  **inachevé** plutôt qu'inconnu, et les propositions **comblent les trous** en gardant les lettres
  laissées en place. Un bouton bascule vers « remplacer le mot » quand on veut repartir de zéro, un
  autre efface le mot entier.
- **Annuler et rétablir** dans l'éditeur de lettres (boutons et `Ctrl+Z` / `Ctrl+Y`), sur les
  cinquante dernières modifications de la session.
- Retouche d'une grille conservée ([ADR 0012](docs/adr/0012-grille-modifiable.md)) : l'auteur change une
  lettre à la main — le `O` de PORTE devient un `E` — et **les mots se recalculent** à partir de la grille.
  Une lettre appartenant toujours à deux mots, la correction en touche deux ; les emplacements, eux, ne
  bougent jamais. Le résultat est **vérifié sans être censuré** : un mot absent du lexique est souligné
  dans la grille, listé dans le panneau, et posé quand même — avec un bouton pour le ranger dans le
  dictionnaire de son choix. `POST /api/grids/<id>/suggestions` propose les mots qui entrent à un
  emplacement **sans casser ses croisements** : c'est la cohérence d'arc du solveur ramenée à une case.
- Bloc-notes par grille : les idées viennent avant les définitions, et rarement en une fois. Enregistré au
  fil de la frappe, comme les définitions.
- Grilles conservées à l'échelle : recherche par nom, filtres (format, définitions complètes ou non,
  archivées), tri, et **archivage** — une grille rangée sort de la liste de travail sans quitter la base.
  L'affichage passe en cartes, chacune montrant l'avancement de ses définitions.
- Définitions composées comme dans les magazines (#27) : **capitales accentuées**, centrées, en gras —
  le gras se coupe d'un bouton, et le réglage vaut pour l'écran comme pour le PDF. La coupe des lignes
  suit la mesure : une capitale d'Archivo Narrow fait **0,64 em** contre 0,42 en bas de casse, et une
  définition trop longue fait **rétrécir sa police** plutôt que gagner une ligne — c'est ce qui évite
  « IL DONNE / LA / CADENCE » au profit de « IL DONNE / LA CADENCE ». La saisie, elle, reste telle que
  l'auteur l'a tapée.
- Échecs répétés expliqués (#73) : après deux tentatives infructueuses, l'écran calcule ce que cela veut
  dire — « à 66 % par tentative, trois échecs de suite n'arrivent qu'une fois sur 26 : l'estimation ne
  colle pas à vos mots » — et propose les trois sorties qui changent vraiment quelque chose. L'estimation
  dit désormais qu'elle vaut **par tentative**, sur quoi elle a été mesurée, et **quels mots imposés sont
  absents du lexique** : ceux-là se placent, mais tous leurs croisements devront venir du lexique.
- Les mots s'ajoutent à la chaîne : **Tab** valide le mot saisi et laisse le curseur en place, comme Entrée.
- Saisie des définitions et export (Phase 5, #27) : sur une grille conservée, un écran **Définitions**.
  On écrit **sur la grille remplie** — définir un mot qu'on ne voit pas n'a pas de sens — en cliquant une
  case ou un mot de la liste ; **Tab** et **Entrée** passent au suivant, dans l'ordre de lecture de la
  grille, si bien qu'une grille entière se définit sans lâcher le clavier. Enregistrement au fil de la
  frappe (`PATCH /api/grids/<id>`, 200 définitions au plus, 120 caractères chacune ; une grille d'autrui
  répond 404). Trois sorties : **PDF vectoriel**, **PDF + solution** (seconde page du même document) et
  **fichier de travail JSON**. La page de solution ne porte ni flèche ni définition : elle sert à vérifier
  des lettres. Le PDF est dessiné à partir du SVG de l'écran, avec la **police du dessin embarquée** —
  une étroite de labeur versionnée dans le dépôt, la même à l'écran et sur le papier. Deux garde-fous :
  une définition **trop longue pour sa case** est signalée pendant qu'on l'écrit (elle serait rognée à
  l'impression, et le découvrir sur le papier serait pire), et la grille se **renomme** depuis son titre. Une bascule **Édition / Aperçu imprimé** montre à tout moment ce qui sortira sur le papier, sans passer par l'export.
- Flèches et cases définitions (Phase 5, #26) : la grille se dessine désormais en **SVG**, avec les cases
  définitions, leurs flèches, et une bascule **Solution / Grille vierge**. Les flèches ne sont pas encodées
  dans les layouts ([ADR 0006](docs/adr/0006-format-des-layouts.md)) : le moteur les déduit de la géométrie
  (`backend/engine/arrows.py`) — définition à gauche pour un mot horizontal, au-dessus pour un mot vertical,
  et flèche coudée le long des bords. Mesuré sur les 21 layouts et 821 mots du catalogue : **aucun mot sans
  case où se définir**, **jamais plus de deux définitions par case**, et dans une case qui en porte deux,
  l'une sort toujours par la droite et l'autre par le bas — c'est ce qui permet de la couper en deux moitiés
  sans arbitrage. Les tests le vérifient layout par layout, pour que l'ajout d'une mise en page bancale se
  voie tout de suite. Une grille conservée avant cette version reçoit ses flèches à la relecture : elles se
  recalculent au lieu d'être stockées.
- Parcours end-to-end et accessibilité en CI (Phase 4, #25) : un travail `e2e-ci` démarre PostgreSQL et
  l'API, puis joue les parcours Playwright (inscription, dictionnaires, génération et conservation d'une
  grille) et **axe** sur chaque écran (WCAG A et AA). Premier verdict d'axe : les pages de connexion et
  d'inscription n'avaient **aucun titre de document** — composants clients, elles ne pouvaient pas en
  déclarer ; elles sont désormais une page serveur qui porte ses métadonnées.
- Grilles conservées (Phase 4, #24) : une grille générée se garde, se retrouve et se supprime —
  `POST /api/grids`, `GET /api/grids`, `GET /api/grids/<id>`, `DELETE /api/grids/<id>`, page **Mes grilles**.
  La grille est stockée **telle qu'elle a été produite**, et non rejouée à partir de sa seed : le lexique est
  curé au fil des semaines et le catalogue de layouts s'enrichit, si bien que la même seed ne redonnerait pas
  la même grille plus tard. 200 grilles par compte au plus ; une grille d'autrui répond 404.
- Migrations de schéma Alembic ([ADR 0010](docs/adr/0010-migrations-de-schema.md), #24) : `db.create_all()`
  ne savait que créer les tables manquantes — ni ajouter une colonne, ni signaler que le modèle et la base
  avaient divergé. Deux révisions : le schéma d'avant Alembic, puis les grilles conservées. Une base de
  développement existante est **marquée** à la première révision au lieu d'être recréée, puis mise à niveau.
- Audit UX des écrans existants ([docs/AUDIT-UX.md](docs/AUDIT-UX.md), #21) et ses corrections : la
  recherche explique sa syntaxe et propose trois motifs cliquables au lieu d'un champ muet ; les états vides
  disent quoi faire ; les dictionnaires personnels gagnent une page, un bouton de suppression (l'API le
  permettait, l'interface non), des définitions visibles dans la liste, et des intitulés là où il n'y avait
  que des icônes ; connexion et inscription montrent leur attente. Deux frictions restent, avec leur issue :
  les pages légales décrivent un produit qui n'existe pas (#78) et on ne peut pas supprimer son compte (#79).
- Parcours Playwright des dictionnaires (`frontend/tests/dictionaries.spec.ts`) : créer, ajouter un mot avec
  sa définition, supprimer le mot puis le dictionnaire, et vérifier qu'un dictionnaire reste actif.
- Page d'accueil (Phase 4, #22) : `/` explique ce qu'est Terminator au lieu d'ouvrir directement sur la
  recherche. Trois blocs — trouver le mot manquant, remplir une grille, vos dictionnaires — chacun avec un
  exemple **vrai** : le motif `P??LE` avec cinq des dix mots qu'il renvoie réellement, et une grille 6×7
  réellement produite par le moteur (seed 99, PIANO imposé). Le mode invité est dit explicitement : recherche
  et génération marchent sans compte, le compte ne sert qu'à garder les dictionnaires.
- Page `/dictionaries` (Phase 4, #22) : les dictionnaires personnels ont enfin une adresse à eux. Ils
  n'existaient que dans la colonne de droite de la recherche, et seulement une fois connecté.
- Écran de génération (Phase 4, #23) : tout ce que la Phase 3 avait construit devient manipulable.
  - **liste de mots ordonnée** (glisser-déposer, plus des boutons ↑/↓ pour le clavier) : les mots du haut sont
    les plus importants, et chaque mot se bascule entre **obligatoire** (la grille échoue sans lui) et
    **souhaité** (placé s'il rentre, jamais bloquant) ;
  - **difficulté annoncée pendant la saisie** ([ADR 0009](docs/adr/0009-annoncer-la-difficulte.md)) : taux de
    réussite estimé, mot qui pèse le plus et raison, mise à jour après chaque frappe ;
  - **choix des dictionnaires thématiques** quand on est connecté, les mêmes que dans la recherche par motif ;
    le dictionnaire actif est signalé comme toujours inclus, puisque l'API l'ajoute d'office ;
  - **refus expliqués** : un mot trop long pour toute mise en page, un mot que le solveur n'a pas su croiser et
    un dépassement de budget ne disent pas la même chose et ne s'affichent plus pareil ;
  - **provenance des mots** dans la grille produite : cases colorées par pool et trois listes (obligatoires,
    souhaités, lexique), avec le ratio de mots voulus atteint.
  Reste hors périmètre : le **choix du layout dans un format** et le **rejeu d'un seed**, qui demandent
  `layout_id` dans le contrat d'API ([ADR 0007](docs/adr/0007-contrat-de-generation.md)).
- `POST /api/grids/difficulty` ([ADR 0009](docs/adr/0009-annoncer-la-difficulte.md), #73) : ce que coûtent des mots imposés, **sans générer**. Pour chaque mot, son niveau et pourquoi il est coûteux (longueur, lettres rares) ; pour la demande, un taux de réussite estimé, le mot qui pèse le plus, et l'issue proposée — le passer en mot **souhaité**, où il sera placé s'il rentre sans faire échouer la grille. Les taux sortent d'une table de 4 700 générations mesurées, pas d'une intuition ; au-delà de trois mots, rien n'ayant été mesuré, le taux à trois sert de borne haute et l'est signalé (`measured: false`). Plafonné comme la recherche (120/min) : il est appelé à chaque frappe. L'estimation tient compte de la **taille de grille** choisie (champ `size`), dont l'effet mesuré **s'inverse selon la demande** : pour des mots courts la petite grille gagne (100 % contre 77 %), pour des mots longs la grande (31 % contre 13 %).
- Benchmark : `--must-max-length` (plafonne la longueur des mots imposés) et `--layout-order`. Le plafond corrige un **biais de mesure** : sans lui, les grands formats recevaient des mots plus longs, donc plus durs, et la comparaison entre tailles était faussée. À demande égale, trois mots imposés de 6 lettres au plus réussissent 67 % du temps contre 39 % sans plafond — **c'est la longueur des mots qui domine**, pas leur nombre ni la taille de la grille ([mesures](backend/benchmarks/README.md), #73).
- Benchmark avec mots obligatoires (`--must-words N`) : N mots courants par grille, de longueurs distinctes présentes dans le layout, tirés selon la seed et reproductibles. Comble le trou que l'[ADR 0007](docs/adr/0007-contrat-de-generation.md) signalait — le moteur des mots imposés n'avait jamais été mesuré. **Résultat : 1 mot imposé fait tomber le succès de 99,5 % à 96 %, 3 mots le font tomber à 40 %**, tous les layouts sous le critère ([mesures](backend/benchmarks/README.md)). Les échecs sont majoritairement des mots non placés, pas des dépassements de budget.
- Dictionnaires thématiques dans la génération (Phase 3, [ADR 0007](docs/adr/0007-contrat-de-generation.md)) : `wish_dictionary_ids` verse les mots des dictionnaires choisis au pool « souhaité », en plus du dictionnaire actif. Dix au plus, et **uniquement ceux de l'utilisateur connecté** : tout autre dictionnaire répond 404, sans révéler son existence.
- Fréquence des mots dans le moteur (Phase 3) : le lexique curé porte une colonne zipf que le chargeur jetait. Elle est désormais lue, et `frequency_mode` (requête d'API, `--frequency-mode` au benchmark) choisit la place de la fréquence dans le tri des candidats. **Désactivé par défaut** : mesuré, le tri par fréquence ramène les mots absents des corpus de 33 % à 17 % des mots placés, mais fait tomber sept layouts sous 20/20 — sous le critère de la Phase 3. Le benchmark rapporte maintenant la qualité (`mean_zipf`, `unknown_share`), sans quoi rien ne mesurerait l'effet recherché ([mesures](backend/benchmarks/README.md)).
- Pipeline du lexique (`tools/lexicon/`, Phase 1a) :
  - téléchargement de Lexique 3.83 et du Wiktionnaire avec empreintes consignées ;
  - base locale (fréquence, lemme, définition, suggestion) ;
  - décisions de curation versionnées avec annulation par lot ;
  - export du lexique curé ; statistiques d'avancement ;
  - ADR 0005.
- Mini-app de curation du lexique (`tools/curator/`, `make curator`, Phase 1b) :
  - une carte par mot : définition, fréquence, lemme, suggestion ;
  - une touche par décision (← supprimer, → garder, ↓ annuler, ↑ passer, Maj + ← toute la famille) ;
  - glisser sur téléphone ;
  - accès par code PIN ; statistiques du jour et série.
- Curateur :
  - motivation : objectif du jour, série, niveaux, 14 badges, combos, fenêtre de progression avec les 7 derniers jours ;
  - `make curator-bg`, `curator-stop` et `curator-logs` pour le lancer en arrière-plan ;
  - accès hors du Wi-Fi documenté avec Tailscale.
- Lexique curé dans Terminator (Phase 1c) :
  - l'API charge le lexique curé s'il existe et le recharge à chaud quand il change ;
  - le curateur l'exporte tous les 500 mots triés et propose de tester les grilles ;
  - `GET /api/status` indique le lexique chargé.
- Format de layout v1 (Phase 2, #12, ADR 0006) :
  - `x` = case définition, `-` = case lettre ; l'ancien format `#` / `.` reste lu ;
  - caractère inconnu, lignes de longueurs différentes ou taille différente du dossier : erreur qui indique la ligne et la colonne ;
  - `convert_layouts.py` convertit les anciens fichiers ;
  - identifiant déduit du chemin (`11x6-001`).
- Validateur de layouts (Phase 2, #13) :
  - `make layouts-check` et étape de CI ;
  - erreurs : case lettre isolée, taille ou nom de fichier non conformes, grille sans mot ;
  - avertissements : grilles en double, proportion inhabituelle de cases définitions ;
  - statistiques : nombre de mots et mots par longueur.
- `GET /api/layouts` : catalogue des layouts valides avec leurs grilles et statistiques.
- Index des candidats par (position, lettre) en ensembles de bits (Phase 3, #20) : remplace le parcours du Trie et le cache par motif du solveur ; mêmes candidats dans le même ordre, donc mêmes grilles pour un même seed, calculées 2 à 6 fois plus vite. Benchmark : 11x6-001 de 11/20 à 20/20 (p50 3,1 s), 6x7-001 p95 0,29 s.
- Redémarrages du solveur (Phase 3, #19) : essais successifs de `300 × luby(i)` appels récursifs dans le budget temps, trajectoires dérivées du seed (même seed ⇒ même grille) ; benchmark `--restart-unit` et nombre d'essais par seed ([mesures](backend/benchmarks/README.md)).
- Pools de mots dans le moteur (Phase 3, #17, [ADR 0007](docs/adr/0007-contrat-de-generation.md)) : mots obligatoires, souhaités (dictionnaire personnel actif) et communs (lexique curé) ; chaque mot placé indique sa provenance (`source`) et la grille renvoie la part de mots de l'auteur (`wish_ratio`).
- Mots obligatoires et souhaités (Phase 3, #18, [ADR 0007](docs/adr/0007-contrat-de-generation.md)) : champs `must_words` et `wish_words` de `POST /api/grids/generate` ; les mots imposés sont placés avant tous les autres, en commençant par le plus contraint, avec retour arrière. Un mot qui n'entre pas dans le layout est refusé **avant toute résolution** (`reason: "must_words"`, problème mot par mot et layouts de repli) ; un mot que la recherche n'a pas su placer donne `reason: "must_words_unplaced"` et la liste des mots restants.
- Éditeur de layouts dans le curateur (Phase 2, #14, onglet « Layouts ») :
  - dessin au toucher ou au clavier (`x`, `-`, flèches, Entrée, Retour arrière) ;
  - remise à blanc de toute la grille, ou de son seul intérieur (première ligne et première colonne conservées) ;
  - vérification en direct par le serveur, cases fautives en rouge, statistiques ;
  - enregistrement dans `backend/layouts/` sous le prochain numéro, sans écrasement ni doublon ;
  - catalogue avec aperçus, copie d'un layout existant, brouillon conservé sur l'appareil ;
  - le curateur démarre sans la base du lexique (éditeur seul).
- Captures d'écran dans le README (#8) : recherche par motif et grille générée, régénérables par `frontend/tests/screenshots.spec.ts` (Playwright utilise le Chrome installé).
- Curateur : bulle « Chercher ce mot » avec les résultats Google (Serper) ou, sans clé, Wikipédia et Wiktionnaire.
- Documentation de relecture :
  - README réécrit ;
  - `docs/ARCHITECTURE.md`, `docs/ENGINE.md`, `docs/LAYOUTS.md`, `docs/LEXICON.md` ;
  - ADR 0001 à 0004 ;
  - PRD mis à jour ;
  - `CONTRIBUTING.md`, `CLAUDE.md`.
- `Makefile` (setup, dev, tests, benchmark).
- Modèles de PR et d'issues GitHub.
- Dependabot.
- CI frontend : ESLint et vérification TypeScript.
- Règles automatiques, filtre positif et révision des décisions ([ADR 0008](docs/adr/0008-regles-automatiques-et-revision.md)) :
  - `python -m tools.lexicon autorules` : aperçu (sans rien écrire), activation et désactivation des règles décrivant les classes de mots jamais gardées au tri — `formes-composees` (119 triées, 119 supprimées), `inconnues-sans-definition` (94,6 % de suppressions) et `flexions-rares-longues` (sur demande) ; activées dans `data/lexicon/auto_rules.json`, jamais écrites dans `decisions.csv`, et toujours battues par une décision « garder » ;
  - `python -m tools.lexicon export --filtre moyen` : ne garde que les mots connus de Lexique, définis pour eux-mêmes ou formés sur un lemme de fréquence zipf ≥ 2 (191 709 mots de 11 lettres ou moins, contre 393 720) ;
  - `python -m tools.lexicon revision` : décisions douteuses (famille jugée à l'opposé, mot courant supprimé, rafale de décisions dans la même seconde) ; confirmer ou corriger écrit un lot marqué `revision`, et le mot ne revient plus ;
  - `stats` compte à part les mots traités par les règles (`handled_by_rules`).
- Curateur : deux nouveaux onglets ([ADR 0008](docs/adr/0008-regles-automatiques-et-revision.md)) :
  - **Familles** (`/familles`) : une carte par lemme (définition, fréquence, toutes ses formes), une décision pour toute la famille (`←` supprimer, `→` garder, `↑` passer, `↓` annuler) ; les formes déjà décidées et les mots très courants ne sont jamais touchés ; une famille doit compter au moins trois formes à trier, et toucher une forme montre sa définition pour la trier seule (les familles qui mélangent deux mots, comme l'adverbe « hier » et le verbe « hier ») ;
  - **Révision** (`/revision`) : les décisions douteuses reproposées une par une, avec les touches du tri (`←` supprimer, `→` garder, `↑` passer, `↓` annuler) ; redonner la même réponse suffit à sortir le mot de la liste ;
  - filtre par suggestion dans **Familles** (probablement rare / à examiner / probablement courant) et tranche « 12 lettres et plus », comme dans « Trier les mots » : les deux files offrent désormais les mêmes tranches, sans quoi des mots n'auraient été visibles nulle part.
  - les mots visés par une règle automatique disparaissent de la file de tri et du reste à trier.

### Modifié
- **Grille à la main, la grille de magazine d'abord** : dans le tutoriel comme dans le panneau de l'éditeur, le premier bouton, celui mis en avant, tire une grille de magazine au hasard ; « Première ligne et première colonne » (anciennement « Préremplir » dans le panneau) passe en second. Il reste le premier quand la grille est trop petite pour un tirage.
- **Définitions plus grandes dans les cases** (retour de l'auteur du 07/10/2026) : la flèche ne mord plus que 8 unités de la case définition (20 à 22 avant), le texte récupère la largeur et grossit (16 au lieu de 11,5 en case pleine, 14 au lieu de 10,5 en demi-case). Une définition longue rétrécit jusqu'au plancher d'avant : rien de ce qui tenait ne déborde. Écran et PDF identiques ; `benchmarks/clue_fit.py` suit.
- **Taille conseillée mesurée aussi en hauteur** (retour de l'auteur du 07/10/2026 : un conseil toujours carré) : la table de difficulté du sur mesure n'avait que des carrés. Les formats 7×9 à 16×20 sont mesurés (2 160 générations) et le conseil choisit parmi carrés et formats en hauteur la plus petite surface qui a le meilleur taux : TULIPE, JARDIN, PIVOINE en 7×9, ORNITHORYNQUE en 10×13 au lieu de 13×13. `difficulty_sur_mesure.py` accepte `--sizes 8x10`.
- **Signature des PDF** : « Grille créée sur leflechoir.fr » en bas de chaque page (corps 9, gris foncé), au lieu de l'adresse seule, en gris clair, qui disparaissait à la photocopie. Accord de l'auteur du 08/10/2026 ([ACQUISITION](docs/ACQUISITION.md) §8.1, B1).
- **Pages de mots, second retour du 08/10/2026** : le choix de la longueur est replié (« Mot de 5 lettres · Changer de longueur ») ; « Resserrer la liste » propose, d'après les mots affichés, la lettre suivante (« EN 15 », « ET 22 »…) et resserre d'un clic ; plus de lien vers la recherche complète (outil des créateurs, autre public) ni de pastilles d'ancres dans la liste.
- **Pages de mots, retours de l'auteur du 08/10/2026** : style du site actuel (plus de Georgia ni d'aplats crème ; une seule touche d'ocre sur la longueur choisie et les cases remplies), courtes animations (apparition des résultats, survols, case active) ; « Effacer » vide tout, « Remettre la liste » disparaît ; 60 premiers mots puis « Afficher les N autres », pour que la FAQ reste à portée ; une seule FAQ, réécrite pour le joueur bloqué sur sa grille (sept questions, dont « Ce n'est pas un peu tricher ? ») ; une page de combinaison de moins de 5 mots existe toujours (l'outil y répond) mais reste hors des moteurs (`noindex`, hors sitemap).
- **Moteur 1,5 à 1,8 fois plus rapide, aux mêmes grilles** ([#211](https://github.com/maximefd/terminator-app/issues/211),
  lot C1) : MRV incrémental (motifs et nombres de candidats des slots gardés d'un appel à l'autre, corrigés quand un
  mot est pris ou rendu), validation croisée par le motif du slot croisé, slots croisés précalculés. Appels par
  seconde (lexique curé) : 13×18 ×1,75 à ×1,81, 13×16 ×1,67 à ×1,73, 10×13 ×1,51 à ×1,56, l'orchestrateur autant ;
  trajectoires identiques (420/420 de `baseline.json`, et l'orchestrateur à l'identique). Nouvelle mesure
  `v2_bench.py speed` ([benchmarks](backend/benchmarks/README.md)).
- **Roadmap réorganisée et rendue privée** ([ADR 0023](docs/adr/0023-cap-sur-la-premiere-place.md)) :
  - un nouvel ordre de marche en lots ;
  - l'international mis en pause ;
  - le moteur gardé côté serveur pour le passage à l'échelle ;
  - le PRD recentré : des grilles pro, dans un outil facile à prendre en main.

  La roadmap, l'ADR 0023, l'analyse de la concurrence et l'acquisition rejoignent `tools/public/prive.txt`, et l'avertissement du dépôt public le signale.
- **Le moteur et le lexique passent en privé** ([ADR 0021](docs/adr/0021-moteur-prive-site-public.md), #122) : ce
  dépôt devient privé ; le site et l'API sont publiés en open source dans `maximefd/leflechoir-site`, sans historique
  et sans moteur ni lexique, à chaque `make deploy` (`make publish-public` à la demande). CI allégée pour tenir dans
  les minutes d'un dépôt privé.
- **Les mots souhaités apparaissent enfin** ([#73](https://github.com/maximefd/terminator-app/issues/73)) : le
  moteur pose d'abord quelques mots souhaités, sans jamais faire échouer la grille. Avec 5 mots souhaités, la part
  des grilles qui n'en contiennent aucun passe de 99 à 28 % ; avec 200, de 69 à 6 %. Réussite des grilles
  inchangée ; une génération avec mots souhaités prend un peu plus de temps.
- **Estimation des mots imposés remesurée** ([#73](https://github.com/maximefd/terminator-app/issues/73)) : taux
  tirés de 2 640 générations avec le moteur actuel, de 1 à 5 mots (au lieu de 3) ; un conseil quand une grande
  grille ferait nettement mieux ; un mot qui ne tient dans aucune mise en page du format choisi est signalé dès
  la saisie, qu'il soit obligatoire ou souhaité, avec les formats qui l'accueillent.
- **Moteur 1,45 fois plus rapide, mêmes grilles** ([#73](https://github.com/maximefd/terminator-app/issues/73)) :
  motifs et croisements des emplacements calculés une fois, messages de débogage formatés seulement s'ils
  s'affichent, extraction des candidats plus rapide. Mesuré à 20 seeds : génération libre 96 → 99 %, 3 mots
  courts 77 → 86 %, 5 mots courts 32 → 37 %.
- **Mots imposés : chaque essai varie leurs emplacements** ([#73](https://github.com/maximefd/terminator-app/issues/73)).
  Les redémarrages du moteur reposaient les mots imposés aux mêmes endroits et rejouaient la même impasse.
  Mesuré à 20 seeds sur les 11 formats : 3 mots courts de 65 à 77 % de réussite, 5 mots courts de 15 à 32 %.
  La génération sans mot imposé est inchangée.
- **Accueil réécrit et tutoiement du site** : la page d'accueil explique enfin ce que Le Fléchoir fait — générer
  automatiquement une grille, puis la modifier et choisir ses propres définitions — et met en avant l'aide sur
  les parties moins automatisées (recherche par motif, dictionnaires personnels, définitions, impression) ;
  « Remplir une grille » devient « Générer une grille ». Le site entier tutoie désormais : messages du frontend
  (pages, formulaires, erreurs), messages d'erreur de l'API et e-mails du compte.
- **Sécurité en CI** ([#122](https://github.com/maximefd/terminator-app/issues/122)) : `pnpm audit --prod` à côté
  de `pip-audit`, et gitleaks sur les commits de chaque PR, avec pour seules exceptions les clés factices des tests
  et les modèles d'environnement (`.gitleaks.toml`). L'historique complet (205 commits) n'a aucun vrai secret.
  CodeQL, annoncé par la roadmap, n'est pas retenu.
- **Le site s'appelle Le Fléchoir** ([#112](https://github.com/maximefd/terminator-app/issues/112),
  [ADR 0017](docs/adr/0017-un-site-par-langue.md)) : le nom public vient de la configuration du site
  (`frontend/src/config/site.ts`, choisi par `NEXT_PUBLIC_SITE`) et, pour les e-mails, de `SITE_NAME`.
  Plus aucun « Terminator » visible : titres des pages (« Mes grilles | Le Fléchoir »), en-tête, pied de page,
  pages légales, objet et texte des e-mails. La mise en page racine passe côté serveur pour porter ces
  métadonnées. Le message d'erreur réseau ne cite plus `make dev-api`.
- **Écran de génération simplifié** : la taille se choisit en vignettes (petites, moyennes, grandes),
  la grille apparaît à côté du formulaire, et les mots imposés deviennent une option repliée. Un mot
  ajouté arrive **souhaité** — il ne fait jamais échouer la grille — et « Obligatoire » se coche. Les
  mots souhaités restés sans place sont nommés sous la grille ; mise en page et seed passent au survol.
- **La dernière grille générée survit à la connexion** : générée sans compte, elle attend dans le
  navigateur pendant qu'on se connecte ou s'inscrit, et la connexion ramène à la page d'origine
  (`/login?next=/grid`, chemins internes seulement). Oubliée à la déconnexion.
- **Après « Conserver »**, un bouton « Relire et écrire les définitions » mène à la grille, au lieu d'un
  simple lien vers la liste.
- **Éditeur de grille en trois étapes numérotées** : relire les mots, définitions, mise en page et
  export. Une grille neuve s'ouvre sur la relecture — la liste de ses mots, ceux à regarder de près en
  tête, avec des remplaçants qui gardent les croisements —, une grille entamée sur les définitions.
  L'avancement des définitions s'affiche en pourcentage, l'export PDF prévient quand des définitions ou
  des lettres manquent, la grille s'archive sans quitter l'écran, et le style des définitions (gras,
  **italique**, nouveau) se règle dans l'aperçu, là où l'on en voit l'effet.
- L'éditeur devient un **plan de travail** : sur grand écran il occupe la fenêtre, et la grille se
  voit **en entier quelle que soit sa taille** — un 13×18 n'oblige plus à faire défiler entre deux
  lettres. Un test le vérifie à deux tailles de fenêtre plutôt que de s'en remettre à une marge fixe.
- Un dictionnaire coché pour une grille s'allume en **vert** : le gris du réglage par défaut ne se
  distinguait pas d'un bouton inactif.
- Page d'accueil allégée : le texte disait trois fois ce que la grille montre déjà.
- **Le frontend se construit en site statique** (`pnpm build` → `out/`), prêt pour Cloudflare Pages
  ([ADR 0013](docs/adr/0013-cible-hebergement-production.md)) : pas de serveur Node en production. Les en-têtes de
  sécurité (CSP, HSTS…) sont écrits dans `out/_headers`, depuis la même définition que ceux de `next dev`.
  L'éditeur d'une grille passe de `/grids/12` à **`/grids/edit?id=12`** : un export statique ne génère pas une
  page par grille. `next start` disparaît.
- **Une génération ne recopie plus le lexique** : l'API désigne « tout le lexique jusqu'à N lettres »
  (`WholeLexicon`) au lieu de trier puis répartir 700 000 mots à chaque requête. La préparation passe de
  0,09 à 0,76 s à environ 1 ms. Le CPU moyen d'une génération libre baisse de 30 % (1,78 → 1,25 s), et les
  workers partagent désormais le lexique au lieu d'en porter chacun une copie (4 processus : 2 037 → 782 Mo).
  Les grilles produites sont identiques : le benchmark donne les mêmes trajectoires sur ses 420 générations,
  et 36 grilles du vrai lexique ont été comparées une à une.
- Les index du lexique sont construits **au chargement** au lieu de la première génération de chaque longueur.
- En production, le lexique **n'est plus rechargé à chaud** : il est livré avec l'application, et sous
  gunicorn le rechargement ne profiterait qu'au processus maître.
- La clé d'une définition est désormais la **position** de son emplacement (`1-2-across`) et non le texte
  du mot (`PORTE-1-2-across`) : corriger une lettre renomme le mot, et une clé fondée sur le texte aurait
  laissé la définition orpheline. Migration `0004` : les clés existantes sont réécrites.
- **Plus aucun dictionnaire personnel n'entre de lui-même dans une grille** ([ADR 0011](docs/adr/0011-dictionnaires-choisis.md)) :
  le dictionnaire *actif* y était versé en silence, si bien qu'une grille sur la musique héritait des mots
  de cuisine. Tous se cochent maintenant, l'actif compris — il ne sert plus qu'à la recherche par motif.
- Les garde-fous d'usage cessent de gêner l'auteur : 1 000 grilles conservées par compte au lieu de 200,
  et la génération n'est plus plafonnée à 10 par minute sur la pile de développement. Les valeurs du code
  restent celles de la production, où elles protègent d'un abus ; `MAX_GRIDS_PER_USER` et
  `RATELIMIT_GENERATE` se règlent par variable d'environnement partout ailleurs.
- Rendu des grilles repris pour ressembler à une grille de magazine (#26, #27) : police étroite
  (Archivo Narrow, embarquée), cadre extérieur plus fort que les traits intérieurs, flèches plus fines et
  plus petites. Le rendu connaît trois états — **édition** (lettres, flèches et définitions, cases
  cliquables), **vierge** (celle qu'on imprime) et **solution** (les lettres seules).
- `RATELIMIT_REGISTER` se règle par variable d'environnement **hors production**, où le quota reste celui du code : les parcours end-to-end créent un compte par exécution, et le quota de production les ferait échouer dès le deuxième (#25).
- Supprimer le dictionnaire **actif** n'en laissait aucun d'actif : la recherche et les grilles perdaient les mots personnels alors que le sélecteur en montrait toujours un. Un dictionnaire restant est réactivé aussitôt (#21).
- La recherche par motif passe de `/` à `/search` : `/` accueille désormais la page d'accueil (#22).
- Génération avec mots imposés : quand la requête nomme un **format**, le moteur passe au layout suivant une fois la recherche épuisée sur le courant, au lieu de s'entêter sur un unique tirage au sort. Mesuré (#73) : 6×7 à trois mots imposés de 6/20 à 11/20, et les formats à layout unique ne bougent pas d'une grille. **Sans mot imposé, les 420 trajectoires de la baseline sont identiques.** La vérification préalable porte désormais sur tous les layouts du format : un mot n'est refusé que s'il n'entre dans aucun, au lieu d'être jugé sur le layout tiré ([mesures](backend/benchmarks/README.md)).
- Benchmark : `--by-format` (le moteur choisit son layout, comme l'API) et `--max-layouts N`. Sans eux, un correctif agissant au niveau du format est invisible au harness, qui pilote layout par layout.
- Plafond de candidats du solveur porté de 100 à **300** : mesuré sur les 21 layouts, 420/420 dans les deux cas, mais médiane de 0,91 s à 0,71 s et p95 du 13×18 de 14,57 s à 8,72 s. Gain sec, sans contrepartie.
- Curateur : les mots d'une famille ne sont plus proposés dans « Trier les mots ». Ils s'y triaient en double, et décider une forme d'un côté périmait la carte affichée de l'autre. Les formes en plusieurs mots et les groupes de moins de trois formes y restent : ce sont les seuls endroits où on peut les voir.
- Curateur : les formes d'une famille s'affichent en **nuage de puces** au lieu d'une liste, et le détail d'une forme s'ouvre sous le nuage. Une famille de trente conjugaisons tient à l'écran, boutons de décision compris, sans faire défiler la page.
- Regroupement par famille : toutes les graphies d'un mot sont examinées, plus seulement la première. 774 mots comme `cava` (« ça va »), `aras` (« à ras ») ou `etal` (« et al. ») pouvaient former des familles. La règle de suppression, elle, continue de ne regarder que la graphie affichée : l'élargir viserait « avoir » (« à voir »), « savoir » (« s'avoir ») ou « avec » (« av. è. c. »).
- Anciens documents de cadrage (`READMESDD.md`, `amelioration-generate.md`) archivés dans `docs/archive/`.
- Layouts déplacés de `backend/templates/<L>x<H>/template_01.txt` vers `backend/layouts/<L>x<H>/001.txt` ; le champ `layout` de la grille générée et les clés du benchmark deviennent `6x7-001`. Variable de configuration `TEMPLATES_DIR` renommée `LAYOUTS_DIR`.
- Modèle d'issue « Nouveau layout » : grille au format v1, sans champ source.
- Dépendances Python figées (`backend/requirements.txt`, `tools/curator/requirements.txt`), suivies par Dependabot et auditées par `pip-audit` en CI (#6).
- Lint Python avec ruff (`make lint-backend`, `ruff.toml`, règles tolérantes pour commencer) et couverture des tests en CI : 80 % minimum sur le moteur, 70 % sur les outils (#5).

### Retiré
- **Proposer sa mise en page au catalogue** (5C, [#221](https://github.com/maximefd/terminator-app/issues/221)) :
  plus de bouton ni de question avant l'impression dans l'éditeur, plus de `POST /api/grids/<id>/propose-layout`,
  de `flask layouts export`, de `make layouts-pull` ni de page des propositions dans le curateur. La table
  `layout_proposal` et les formes reçues restent (aucune migration), et partent avec le compte ; page
  confidentialité et `docs/RGPD.md` à jour.

### Corrigé
- **Éditeur sur téléphone** : toucher une case de la grille ouvre le clavier, en mode lettres (grille faite à la main comme grille générée). La grille écoutait le clavier sans champ de saisie, et un téléphone n'ouvre son clavier que pour un champ.
- **Next.js 15.5.27** : deux failles modérées de 15.5.25 (GHSA-4jqv-mc3x-m676, GHSA-mcj8-r9mp-w47p, cache des rendus SSG/ISR). Le site, en export statique, n'y était pas exposé, mais `pnpm audit` bloquait la CI.
- **`make deploy` s'arrêtait selon la langue du terminal** : quatre messages collaient une variable à des points de suspension (`$DEPLOY_HOST…`) ; avec le bash 3.2 de macOS dans un terminal en UTF-8 (le cas normal), le shell lisait « … » comme une partie du nom (« unbound variable »). Variables entre accolades dans `deploy.sh` et `server.sh`.
- **Accroche et vocabulaire** :
  - nouvelle accroche du site : « Le Fléchoir — créer des mots fléchés de pro, simplement » (titre de l'accueil,
    partages, manifeste) ;
  - le nom du site se contracte après « de » et « à » : « Écrire au Fléchoir », « Les règles d'utilisation du
    Fléchoir », et non plus « à Le Fléchoir » (`nameAfterDe`, `nameAfterA` dans la configuration du site) ;
  - l'écran de difficulté dit « relancer donne une autre grille ».
- **Un mot obligatoire de plus de 9 lettres n'est plus refusé sur mesure** (retour de l'auteur du 06/10/2026) :
  ORNITHORYNQUE (13 lettres) était refusé même en 20 × 20, les géométries générées plafonnant les mots à 9 lettres
  (#206). Chaque essai réserve désormais un emplacement à la longueur exacte de chaque mot long, à une place tirée au
  hasard (`engine/skeleton.py`, `long_words_factory`), puis complète la géométrie sans autre mot de plus de 9 lettres ;
  le solveur y pose le mot. Seul un mot plus long que le grand côté de la grille est refusé (« une grille de 12 × 12 a
  des mots de 12 lettres au plus. Agrandis-la. »). La taille conseillée en tient compte (bande « 10+ », 13 × 13 et
  20 × 20 proposables). Mesuré (20 seeds, budget 5 s) : 13 et 11 lettres en 13, 15 et 20 cases, 20 sur 20 partout
  (grille en 0,05 à 0,3 s en médiane) ; avec trois mots courts, 20 sur 20 en 10×13, 13×13, 13×16, 15×15 et 20×20 ;
  deux mots longs 20 sur 20 ; trois mots de 11 à 13 lettres, 15, 19 et 18 sur 20. Sans mot long, géométries et
  squelettes identiques à l'octet près (380 tirages comparés).
- **Écran de génération** (retour de l'auteur du 06/10/2026) : trois tailles d'un clic, « Petite » 7 × 9, « Moyenne »
  10 × 13 (par défaut) et « Grande » 13 × 16, plus la taille libre (10 × 10 et 15 × 15 retirées) ; la taille
  conseillée apparaît et se met à jour dès qu'un mot imposé est saisi ou changé ; le panneau suit l'ordre : imposer
  des mots, leurs chances par tentative, la taille (conseillée ou libre), le mot mystère, puis les dictionnaires.
- **Icône du site** : l'onglet montrait encore le logo de Vercel, venu du modèle de départ de Next.js. Il montre maintenant une flèche coudée de mots fléchés, noire sur fond blanc (`favicon.ico`, `icon.svg`, et `apple-icon.png` pour l'écran d'accueil des téléphones).
- **Mots obligatoires et mots souhaités ensemble** (suite de [#182](https://github.com/maximefd/terminator-app/pull/182)) :
  quand les mots obligatoires ne tiennent pas dans la mise en page tirée, le moteur en change tout de suite, au
  lieu d'y rejouer des milliers d'essais pendant le premier quart du budget. Une demande impossible est refusée
  en 0,1 s au lieu de 5 s. La durée d'une grille réussie ne baisse pas : ce temps sert désormais à poser des mots
  souhaités, ce qui reste à régler par format (`backend/benchmarks/README.md`). Sans mot obligatoire, rien ne
  change (780/780, baseline identique).
- **Une seule normalisation des mots** ([#127](https://github.com/maximefd/terminator-app/issues/127)) :
  « porte-monnaie », « Porte monnaie » et « PORTEMONNAIE » sont le même mot, comme « cœur » et « COEUR », partout
  (lexique, recherche, mots imposés et souhaités, dictionnaires). Les mots des dictionnaires personnels existants
  sont normalisés (migration 0009, doublons fusionnés). Aucune clé du lexique ne change (2,65 millions de formes
  comparées).
- **Taille de grille choisie** : elle se voyait à peine (un gris clair qu'on confondait avec le survol). Elle
  prend désormais la couleur du site, avec une coche.
- **Grilles invisibles sur téléphone** (Safari) : dans l'éditeur, la grille prenait « toute la hauteur » d'une
  colonne qui n'en a pas sur petit écran, et WebKit la réduisait à rien ; seul l'export PDF la montrait. Sur
  téléphone, la grille prend désormais la largeur (sur grand écran, elle tient toujours dans la hauteur). Même
  règle pour la génération et l'accueil, et la colonne de l'éditeur ne déborde plus de l'écran (7 px de trop).
- **Déploiement du site** : `wrangler` était lancé par un simple `pnpm dlx`, que pnpm 12 arrête
  (`ERR_PNPM_IGNORED_BUILDS` : scripts d'installation d'esbuild et de workerd non autorisés). `deploy.sh` les
  autorise explicitement. `docs/PRODUCTION.md` crée le projet Pages avec `--force` : sans lui, wrangler 4.140
  crée un projet Workers en détectant seul le dépôt, au lieu du projet Pages classique de l'ADR 0019.
- **API** : SQLAlchemy figé sur 2.0.54. Il n'était installé que comme dépendance de Flask-SQLAlchemy, donc
  en dernière version ; or SQLAlchemy 2.1 prend psycopg 3 par défaut pour `postgresql://`, et l'API ne
  démarrait plus (`No module named 'psycopg'`). Les parcours end-to-end et toute nouvelle image étaient touchés.
- **Sauvegardes sur R2** : chaque copie échouait d'abord en `501 NotImplemented`, puis réussissait au second
  essai de rclone. R2 renvoie un identifiant de version après l'envoi, et rclone 1.60 relisait l'objet avec
  `HEAD ?versionId=…`, que R2 n'implémente pas. `backup-offsite.sh` ne relit plus l'objet (`no_head`) :
  l'intégrité reste contrôlée par le `Content-MD5` vérifié par R2 et par la taille de la copie. Constaté sur le
  vrai seau lors de la première mise en ligne.
- **CI** : pnpm figé sur 12.5.1. La CI prenait « la dernière 12 », et pnpm 12.6.0 (sorti le 23/09/2026)
  laissait `pnpm dev`, lancé par Playwright, bloqué sans fin : les parcours end-to-end tournaient jusqu'à
  la limite de six heures. Le job a désormais une durée maximale de 20 minutes.
- **Mesure d'usage** ([ADR 0016](docs/adr/0016-mesure-d-usage-sans-cookie.md)) : la requête préliminaire
  CORS (`OPTIONS`), que le navigateur envoie avant chaque appel du site à l'API (deux origines en
  production), était comptée comme une recherche ou une génération, à 0 ou 1 ms. Les compteurs doublaient
  presque, et les durées médianes et le p95, qui décident d'un changement de serveur (ADR 0013), baissaient.
  Elle n'est plus mesurée. Constaté sur le serveur lors de la première mise en ligne.
- **Mentions légales et confidentialité** (#78) : elles décrivaient un produit qui n'existe pas (cookies,
  collecte d'adresse IP et de navigateur, transferts à des tiers). Elles disent désormais ce qui est vrai, ce
  qui changera à la mise en ligne, et créditent le DELA, Lexique et la police des grilles.
- **La police des grilles ne se chargeait pas dans le navigateur.** Un chunk CSS périmé du serveur de
  développement omettait la règle `@font-face` : l'écran affichait la police de secours depuis le
  début, alors que le PDF — qui embarque le fichier lui-même — était correct. Conséquence moins
  visible et plus gênante : les largeurs de caractères que j'avais « mesurées » portaient sur la
  mauvaise police. Remesurées sur Archivo Narrow (0,527 em en gras au lieu de 0,64), les définitions
  occupent enfin la place qui leur revient.
- Une définition trop large sortait de sa case quand elle tenait en un seul mot : la taille du texte
  est maintenant bornée par la largeur du **pire** caractère (0,78 em mesuré, contre 0,64 en moyenne)
  et non par la moyenne. Vérifié case par case dans le rendu : plus aucun débordement.
- Les migrations jouées au démarrage éteignaient tous les loggers déjà créés (`fileConfig` d'Alembic) :
  sous gunicorn, plus aucun journal d'accès ni de démarrage des workers.
- Les définitions et les notes en cours de frappe étaient écrasées par le rechargement que provoque
  chaque lettre posée : elles ne sont plus relues qu'à l'ouverture de la grille. Elles s'enregistrent
  aussi en quittant le champ, sans attendre la pause de 600 ms.
- Conserver une grille répondait **500** dès que la migration des définitions était passée mais que
  l'API tournait encore sur le code d'avant : la colonne était `NOT NULL` sans valeur par défaut côté
  base, si bien que l'ancien code ne pouvait plus insérer une ligne. La base porte désormais le défaut
  (`'{}'`), et l'[ADR 0010](docs/adr/0010-migrations-de-schema.md) en fait une règle : une migration doit
  laisser écrire le code d'avant.
- Curateur : « Aucun mot à trier dans cette famille » bloquait l'écran jusqu'au rechargement de la page. Une famille déjà triée ailleurs n'est plus une erreur — la carte affichée était simplement périmée : le curateur passe à la suivante en le disant. Un mot inconnu du lexique reste refusé.
- Les mots très courants (bande `keep`, zipf ≥ 3,5) sont désormais hors d'atteinte des règles automatiques. `aujourd'hui`, `quelqu'un`, `parce que`, `d'abord` et `à tâtons` étaient visés par `formes-composees` et auraient quitté le lexique.
- L'export automatique du curateur ignorait les règles automatiques : les mots retirés de la file de tri restaient dans le lexique chargé par l'API, donc invisibles à l'auteur mais toujours placés dans les grilles. L'export applique désormais les mêmes règles que le tri, et `CURATOR_EXPORT_FILTER` permet d'y ajouter le filtre positif.
- Le forward checking refusait tout placement laissant un emplacement croisé avec moins de **3** candidats. En fin de grande grille, presque tous les emplacements restants sont dans ce cas : la recherche atteignait 62 mots sur 64, se voyait interdire la clôture, et chaque redémarrage jetait ces 62 placements corrects pour repartir de zéro. Le seuil passe à **2**, le minimum autorisé par l'invariant du solveur : les **21 layouts du catalogue réussissent 20/20** (contre 411/420), sans aucun layout dégradé, et les temps baissent partout — le 13×18 de 81 mots passe de 12,7 s à 2,0 s de médiane, les petits formats de 0,167 s à 0,127 s (#61).
- Les mots des dictionnaires personnels n'étaient **jamais placés** : l'index des candidats ne contenait que les mots du lexique, et les mots personnels transmis au générateur étaient silencieusement ignorés, à l'indexation comme aux croisements. Ils forment désormais le pool « souhaité » : ajoutés à l'index de leur longueur, essayés avant le lexique commun et acceptés comme mots croisés (#17).
- Le solveur exigeait qu'un mot perpendiculaire **en cours d'écriture** existe déjà au dictionnaire : deux rangées voisines traversant un emplacement de 5 cases y laissent « AB », que le solveur refusait faute d'être un mot. Sur les grilles de plus d'une trentaine de mots, il rejetait ainsi des placements valides en continu et n'aboutissait jamais. Seuls les mots **terminés** sont désormais vérifiés (#57). Les **16 layouts du catalogue réussissent maintenant 20/20**, du 6×7 (0,05 s) au 13×16 de 61 mots (1,9 s) ; les formats de plus de 30 mots n'aboutissaient jamais auparavant.

### Sécurité
- **Redirection après la connexion** : `?next=` acceptait `/⇥/exemple.com` (une tabulation ou un retour à la
  ligne entre les deux `/`). Le navigateur retire ces caractères d'une adresse : le lien menait, juste après la
  connexion ou l'inscription, vers un autre site (redirection ouverte, ASVS V5.1.5). La destination est désormais
  jugée une fois l'adresse analysée, et seule une page du site est suivie. Tests de bout en bout sur cinq
  variantes. Trouvé lors du contrôle ASVS de l'adresse publique.
- **L'image de l'API tourne sans droits** (uid 10001) et ne peut pas modifier son code ; `.dockerignore` écarte
  tests, benchmarks, caches et fichiers `.env`.
- **Contrôle ASVS de l'adresse publique** (25/09/2026, [AUDIT-SECURITE.md](docs/AUDIT-SECURITE.md)) : jetons
  forgés, méthodes, tailles, en-têtes, ports, fichiers exposés, limite de débit derrière le tunnel. Une
  redirection ouverte trouvée et corrigée ; l'API accepte encore HTTP et TLS 1.0/1.1, deux réglages de zone.
- **CSP stricte sur le site statique** (#99) : chaque page n'exécute plus que ses propres scripts inline,
  autorisés par leur empreinte `sha256` dans une CSP posée en `<meta>` au build (`scripts/write-headers.mjs`).
  Un script injecté par une faille XSS ne s'exécute plus. `'unsafe-inline'` ne subsiste que pour `next dev`
  et pour les styles. Vérifié dans un navigateur sur les 13 pages et la 404 (`tests/csp.spec.ts`).
- **Audit ASVS** ([docs/AUDIT-SECURITE.md](docs/AUDIT-SECURITE.md)) : revue du code et essais sur l'image en
  configuration de production (jetons forgés, CSRF, contournement du rate limiting, méthodes, corps). Deux
  défauts corrigés : un mot de passe de plus de **72 octets** (100 caractères, ou 64 lettres accentuées)
  provoquait une **erreur 500** à l'inscription, bcrypt 5 refusant ce qu'il tronquait autrefois ; et des
  **clés secrètes courtes** étaient acceptées en production. Elles doivent maintenant faire 32 octets au moins,
  et être distinctes.
- **La session passe en cookies `httpOnly`** ([ADR 0015](docs/adr/0015-session-en-cookies.md), #28, remplace
  l'ADR 0003) : les jetons ne sont plus dans le `localStorage`, donc plus à portée d'une faille XSS, et
  l'API ne les met plus jamais dans ses réponses. Protection CSRF par double soumission (`X-CSRF-TOKEN`).
  La déconnexion **révoque** les jetons (`POST /api/auth/logout`, table `revoked_token`), et un changement de
  mot de passe ferme toutes les sessions ouvertes (migration `0006`). En développement, `next dev` relaie
  `/api` vers l'API : même origine, et `make preview-remote` n'ouvre plus qu'un tunnel. Il faut se
  reconnecter une fois.
- Supprimer son compte demande désormais le **mot de passe** (`DELETE /api/users/me`, 403 s'il est faux,
  même limite de débit que la connexion) : le jeton vit dans le navigateur, et volé, il suffisait à tout effacer.
- Plus de repli vers l'ancienne API Render : sans `NEXT_PUBLIC_API_BASE_URL`, un build de production visait
  `motsfleches-terminator-backend.onrender.com`, autorisé aussi par la CSP. Le service est supprimé, et son
  sous-domaine peut être réservé par n'importe qui, qui recevrait alors e-mails et mots de passe. Le build de
  production **échoue** désormais sans adresse d'API ; Render et Vercel sont retirés du code et de la
  documentation, ainsi que les images de démarrage de Next.js inutilisées.
- Rate limiting derrière Cloudflare Tunnel : toutes les requêtes arrivent de cloudflared, et le limiteur
  aurait bloqué tous les visiteurs ensemble. L'adresse vient désormais de `CF-Connecting-IP`, lue seulement
  si `CLIENT_IP_HEADER` le demande : sans tunnel, un client pourrait l'inventer pour échapper aux limites.
- Frontend : versions corrigées de postcss, nanoid et sharp imposées par des overrides pnpm (9 vulnérabilités transitives de next 15.5.25, #7).

## [0.1.0] — 2026-09-14

Première version stabilisée (Phase 0a et 0b de la [roadmap](docs/ROADMAP.md)).

### Ajouté
- Roadmap du projet (`docs/ROADMAP.md`).
- `GET /api/grids/formats` ; le frontend ne propose que les formats disposant d'un layout.
- Budget temps du solveur : erreurs `422` explicites (`timeout`, `no_solution`).
- Benchmark reproductible du générateur et baseline (`backend/benchmarks/`).
- Tests : moteur, endpoints de grille, configuration, validation, autorisation, sécurité (123 tests).
- Validation de toutes les entrées de l'API (pydantic), messages d'erreur en français.
- Rate limiting (connexion, inscription, refresh, recherche, génération).
- Plafonds de taille : corps de requête, nombre de dictionnaires et de mots.
- Endpoint `POST /api/auth/refresh` et renouvellement automatique de session côté frontend.
- En-têtes de sécurité (API et frontend), CORS strict.
- `docs/SECURITY.md`.
- `.env.example` ; identifiants docker compose sortis du code.

### Corrigé
- La génération de grille plantait à chaque appel (Trie pré-construit non transmis).
- La génération échouait presque toujours : les mots étaient tirés d'un échantillon de 30 000 mots (~4 % du dictionnaire).
- Un même seed ne donnait pas la même grille (état aléatoire global partagé).
- Les messages d'erreur de l'API n'étaient jamais affichés dans l'interface.
- La suppression de compte laissait les mots personnels en base.
- La connexion d'un ancien compte anonymisé provoquait une erreur 500.
- Le secret JWT était lu depuis la mauvaise variable d'environnement.

### Sécurité
- Next.js 15.5.4 → 15.5.25 (advisories critiques d'exécution de code à distance).
- Débogueur Werkzeug activé uniquement avec `FLASK_DEBUG=1`.
- Refus de démarrer en production avec des secrets par défaut, sans base de données ou avec CORS `*`.
- Jokers SQL échappés dans la recherche de mots personnels.

[Non publié]: https://github.com/maximefd/terminator-app/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/maximefd/terminator-app/releases/tag/v0.1.0
