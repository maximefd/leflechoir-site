# ADR 0038 — Créer sans compte : brouillon dans le navigateur

- Modifiée par : [ADR 0041](0041-plusieurs-grilles-sur-l-appareil.md) (plusieurs brouillons, PDF sans compte)
- **Statut** : proposée (01/12/2026, #216, cadrage approuvé par l'auteur)

## Contexte

- La roadmap (« la course », C3 et principe « Comptes ») veut qu'on **commence sans compte, avec un rappel** :
  ce qui se garde d'une session à l'autre demande un compte, exigé dès qu'une tâche devient longue.
- Générer marchait déjà sans compte (`POST /api/grids/generate`, JWT facultatif ; la dernière grille reste dans le
  navigateur, `last-grid.ts`, et se conserve après l'inscription). **Créer une grille à la main**, non : `/grids/new`
  et l'éditeur montraient d'abord « il faut un compte gratuit ». Le premier geste d'un visiteur qui veut fabriquer sa
  grille était donc une inscription.
- L'éditeur parle à une grille **conservée en base** : chaque lettre est un `PATCH /api/grids/<id>`, les mots, les
  flèches, les avertissements de mise en page et le mot mystère se recalculent sur le serveur (ADR 0012).
- Retour de l'auteur (01/12/2026) : après la connexion ou l'inscription, on ne revenait pas toujours sur la page
  d'origine, et ce qu'on y faisait se perdait.

## Décision

1. **Un brouillon, dans le navigateur.** Sans compte, `/grids/new` crée un brouillon et ouvre l'éditeur sur
   `/grids/edit?brouillon=1`. Un seul brouillon par navigateur (`frontend/src/lib/draft-grid.ts`, `localStorage`),
   oublié à la déconnexion comme la dernière grille générée. Navigation privée ou stockage refusé : le brouillon vit
   le temps de la page.
2. **Des routes sans état, `/api/drafts/*`.** Le navigateur envoie la grille telle qu'il la garde (ses cases, sa
   taille, son layout, son mot mystère : `DraftGrid`, 20 × 20 au plus, une case par position, une lettre A–Z ou rien,
   jamais de lettre sur une case définition) ; l'API la recalcule et la renvoie :
   - `POST /api/drafts/blank` (`BlankGridRequest`) → `{name, grid}` ;
   - `POST /api/drafts/edit` (`grid` + les champs de modification de `PATCH /api/grids/<id>` : `cells`, `blocks`,
     `preview`, `mystery_word`, `mystery_seed`) → `{grid}`, ou `{layout_warnings}` en aperçu ;
   - `POST /api/drafts/suggestions` (`grid` + `SlotRef`) → la réponse de `/api/grids/<id>/suggestions`.

   Ni base, ni compte, ni événement d'usage : un plafond par adresse (`RATELIMIT_DRAFTS`, 300 par minute), comme les
   autres routes publiques ; les suggestions, plus coûteuses (jusqu'à 70 ms), ont le leur
   (`RATELIMIT_DRAFT_SUGGESTIONS`, 60 par minute ; audit sécurité du 15/12/2026). `POST /api/grids/geometry` (le départ « grille de magazine ») s'ouvre aux invités, avec le
   même plafond. **Les mêmes fonctions servent les deux modes** (`blank_grid`, `edit_grid`, `slot_suggestions`,
   `annotate_grid` dans `routes.py`) ; les tests vérifient la parité, réponse par réponse.
3. **L'éditeur ne change pas de forme.** Il parle à une `GridSource` (`frontend/src/lib/grid-source.ts`) : la grille
   conservée (`PATCH`, suggestions de la grille) ou le brouillon (routes ci-dessus, puis le navigateur). Le nom, les
   définitions et les notes d'un brouillon restent dans le navigateur.
4. **Le rangement dans le compte.** Après l'inscription ou la connexion, l'éditeur revient sur le brouillon (`next`)
   et l'envoie à `POST /api/drafts/import` (compte exigé) : cases, nom, définitions, notes, mot mystère. Mots et taux
   de remplissage se recalculent (on ne croit pas ceux du navigateur) ; le plafond `MAX_GRIDS_PER_USER` s'applique ; le
   mot mystère doit avoir une case lettre distincte par lettre. Une route à part plutôt que `POST /api/grids` : celle-ci
   garde une grille **générée** telle que le moteur l'a produite, mots et provenances compris, que le brouillon n'a
   pas. Réussi, le brouillon est oublié et l'éditeur s'ouvre sur `?id=` ; refusé (plafond, nom invalide…), il reste
   dans le navigateur et l'écran dit pourquoi.

### Le « bon moment » (`frontend/src/lib/bon-moment.ts`)

- **Au geste qui demande un compte** : le PDF, le fichier de travail, « Mes grilles », une deuxième grille alors que
  la première a du contenu. Le geste ne se fait pas ; une ligne dit pourquoi, avec « Créer un compte gratuit » et « Se
  connecter ». Elle revient à chaque geste de ce genre : c'est le visiteur qui la demande.
- **Une fois, après un vrai travail** : la grille remplie à moitié (`fill_ratio` ≥ 0,5) ou une première définition
  écrite. Fermée (ou fermée après un geste), elle ne revient plus pour ce brouillon (`promptDismissed`).
- **Jamais à l'ouverture** d'une grille vide.
- *Révision du 20/12/2026* (vérification de la recette, choix de l'auteur) : depuis l'ADR 0041 (PDF sans compte,
  plusieurs grilles sur l'appareil, « Mes grilles » qui les liste), seul le fichier de travail reste un geste qui
  demande un compte. Le « vrai travail » se mesure depuis la création du brouillon (`startFill`) : une grille venue
  de Générer arrive pleine, et n'ouvre plus l'invitation dès l'arrivée.

### Ce qui reste réservé aux comptes, et pourquoi

- **PDF et fichier de travail d'une grille faite à la main** : c'est le résultat d'une tâche longue, que l'on veut
  pouvoir reprendre ; c'est aussi le moment où le compte rend service. (Le PDF d'une grille **générée** reste
  imprimable sans compte, précédé d'une fenêtre qui présente le compte, comme avant.)
- **Plusieurs grilles, « Mes grilles », l'archive** : garder d'une session à l'autre, c'est le rôle du compte.
- **Ranger un mot hors lexique dans un dictionnaire, les définitions de ses dictionnaires** : les dictionnaires
  appartiennent à un compte. La suggestion d'un mot au lexique commun reste ouverte à tous.

### Revenir là où l'on était

- Toute entrée vers `/login` et `/register` passe par un seul chemin : `AuthLink` (la page courante au moment du
  clic, requête et ancre comprises) ou `withNext`. `nextPath` suit un chemin interne seulement, jamais une page du
  compte (pas de boucle) ; la bascule connexion ↔ inscription, le détour par « mot de passe oublié » et un échec de
  connexion Google ou Microsoft gardent la destination.
- Ce qui n'est pas dans l'adresse se garde ailleurs : la dernière grille générée (`last-grid.ts`), le brouillon,
  le motif de la recherche (désormais dans l'adresse, `?motif=`), et pour l'onglet (`sessionStorage`,
  `saisie-en-cours.ts`) les définitions et notes pas encore enregistrées d'une grille conservée, que l'expiration de
  la session faisait perdre.

### Vie privée

Rien n'est gardé sur le serveur tant que le visiteur n'a pas de compte : les routes du brouillon ne lisent ni
n'écrivent en base et n'émettent aucun événement d'usage. Rien de nouveau n'est mesuré (ADR 0016) : l'import émet
l'événement existant d'une grille conservée (`grid` / `saved`, champ `format`), comme `/api/grids/blank`. Le
brouillon ne quitte le navigateur que pour être calculé ou rangé. La page confidentialité et `docs/RGPD.md` ne
changent pas.

## Conséquences

- Un visiteur commence sa grille à la main sans compte ; l'inscription arrive quand elle lui sert, et sa grille le
  suit dans « Mes grilles », définitions et notes comprises.
- Chaque lettre posée sans compte envoie toute la grille (au plus ~20 Ko pour 20 × 20, sous la limite de 64 Ko) :
  c'est le prix de n'avoir rien en base. Le plafond par adresse garde le calcul raisonnable.
- Ce qui s'ajoute aux suggestions (par exemple le sens des mots) s'ajoute dans `slot_suggestions`, une seule fois,
  pour les deux modes.
- Les écrans définitifs viendront des maquettes « B7 » : cette décision fixe la logique et l'état, l'interface de
  l'invitation est minimale.
- Le lien du courriel de confirmation ou de réinitialisation ne porte pas la page d'origine (il s'ouvre dans un autre
  onglet) : à reprendre si le besoin se confirme.
