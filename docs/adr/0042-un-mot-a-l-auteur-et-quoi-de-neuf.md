# 0042 — Un mot à l'auteur et « Quoi de neuf ? »

- Statut : acceptée (maquettes B7 validées par l'auteur le 10/12/2026 : languette (B), page « Quoi de neuf ? » ; plan de la grande mise à jour, lot 6)
- Date : 2026-12-14

## Contexte

- L'auteur veut un site « plus humain » : qu'on sache qu'une personne le fait, qu'on puisse lui dire un mot sans chercher la page Contact, et qu'on voie ce qui change.
- Le formulaire de contact existe déjà (`POST /api/contact`, messages gardés 12 mois, sans adresse IP, lus dans l'espace réservé).

## Décision

1. **La languette « Un mot à l'auteur »** : un petit onglet au bord droit, qui sort au bon moment sur quatre écrans (accueil après quelques secondes, Générer quand la grille est prête, Jouer après une réussite, articles), avec un texte propre à chaque écran. Jamais dans l'éditeur (Créer). Elle envoie un message de contact ordinaire, au motif `mot` (« Un mot à l'auteur ») : aucune nouvelle table, aucune nouvelle donnée, même durée de conservation.
2. **Le merci** est signé du prénom de l'auteur et du nom du site, tous deux tirés de la configuration (`authorFirstName`, `nameAfterDe`).
3. **Elle se laisse oublier** : « Ne plus afficher » est retenu dans le navigateur (`localStorage`), un mot envoyé la cache pour la visite (`sessionStorage`). Ni cookie ni mesure.
4. **« Quoi de neuf ? »** : une page `/quoi-de-neuf` qui liste les nouvelles (étiquettes Nouveau, Article, Corrigé), écrites par l'auteur à la première personne dans `frontend/src/content/nouveautes.ts` ; les trois dernières en bas de l'accueil ; un point jaune près du lien du pied de page pendant les 7 jours qui suivent une nouvelle (date lue dans le navigateur, le site étant un export statique).

## Conséquences

- Ajouter une nouvelle = une entrée en tête de `nouveautes.ts` à chaque livraison qui change quelque chose pour les visiteurs.
- La languette est masquée pour les navigateurs pilotés (tests e2e), sauf avec `?languette` dans l'adresse.
- La page confidentialité mentionne le mot à l'auteur parmi les messages du formulaire.
