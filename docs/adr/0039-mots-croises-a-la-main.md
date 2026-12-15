# 0039 — Les mots croisés à la main : un `type` dans la grille, le même éditeur

- Statut : proposée
- Date : 2026-12-01
- Complète l'[ADR 0012](0012-grille-modifiable.md)

## Contexte

Les retours d'un utilisateur régulier (01/12/2026) demandent aussi des **mots croisés**, et la page « créer des mots
croisés » doit mener quelque part. Le site ne connaît que les mots fléchés : une case noire y est une case définition,
avec ses flèches, et les avertissements de l'éditeur (`layout_warnings`) supposent ces flèches.

Une grille de mots croisés a la même matière (des cases, des lettres, des mots de deux lettres ou plus, une définition
par mot) et une autre présentation : des cases noires **simples**, des définitions **hors de la grille**, numérotées.
La génération automatique de mots croisés n'est pas demandée ici.

## Décision

- **Un champ `type` dans le contenu de la grille** (`SavedGrid.payload`) : `arrowword` ou `crossword`, le vocabulaire du
  format de fichier de l'API (ADR 0032). Absent, il vaut `arrowword` : les grilles existantes ne changent pas. Pas de
  colonne ni de migration : le type ne sert ni à trier ni à filtrer en base, et le contenu est déjà stocké tel quel.
- **Le même éditeur, la même API.** Les mots se déduisent toujours des lettres (ADR 0012), les définitions gardent leur
  clé de position (`x-y-direction`). Seuls changent le dessin, la liste des définitions et les vérifications.
- **Numérotation à la française** : lignes en chiffres romains (« Horizontalement I, II… »), colonnes en chiffres
  (« Verticalement 1, 2… ») ; les définitions d'une même ligne s'enchaînent, séparées par un tiret. Rien n'est écrit
  dans les cases.
- **Vérifier, pas refuser** (`backend/crossword.py`, module pur hors du moteur) : une lettre qui n'appartient à aucun
  mot, une grille coupée en morceaux ; le front ajoute les mots sans définition.
- **Création** depuis `/grids/new?type=croises` (bascule « Mots fléchés / Mots croisés ») et une entrée « Mots croisés »
  dans la rubrique « Créer ». En croisés, on part d'une taille libre : le catalogue de layouts est fait pour les fléchés.
- **Pas de mot mystère en croisés** pour l'instant (refusé par l'API, `reason: crossword_no_mystery`).
- Le format de fichier de l'API ouverte reste `arrowword` seul : y ouvrir les croisés viendra avec leur génération.

## Conséquences

- Le PDF d'une grille croisée porte la grille numérotée, puis ses définitions, et la solution en page suivante.
- Le style de l'éditeur croisés reste minimal : les maquettes de la refonte (B7) le fixeront.
- Une génération automatique de croisés pourra réutiliser le même `type` et le même éditeur.
