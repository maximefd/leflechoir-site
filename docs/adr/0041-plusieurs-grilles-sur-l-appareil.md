# 0041 — Plusieurs grilles sur l'appareil, sans compte

- Statut : acceptée (choix de l'auteur du 10/12/2026 : « sans compte → suivre la maquette », plan de la grande mise à jour, lot 4)
- Date : 2026-12-10
- Modifie : [ADR 0038](0038-creer-sans-compte.md) (un seul brouillon à la fois)

## Contexte

- L'ADR 0038 gardait un seul brouillon dans le navigateur : en créer un deuxième remplaçait le premier, après une fenêtre d'avertissement. Les maquettes B7 validées montrent au contraire plusieurs grilles « sur cet appareil », et le PDF sans compte.
- Le brouillon ne vit que dans le navigateur (`localStorage`) ; l'API reste sans état pour lui (`/api/drafts/*`).

## Décision

1. **Une liste de brouillons** sous la clé `terminator:brouillons`, chacun avec un identifiant et une date de modification ; l'ancienne clé `terminator:brouillon` est versée dans la liste à la première lecture.
2. **L'éditeur s'ouvre sur `/grids/edit?brouillon=<id>`** ; sans identifiant connu, sur le plus récent.
3. **Au plus 20 brouillons** (le stockage du navigateur tient environ 5 Mo) : au-delà, un message demande d'en supprimer ou de les ranger dans un compte.
4. **« Mes grilles » sans compte** liste les grilles de l'appareil (ouvrir, supprimer). Connecté, celles qui restent sur l'appareil se rangent d'un geste dans le compte (`POST /api/drafts/import`, une par une). À l'inscription depuis l'éditeur, seule la grille ouverte est rangée.
5. **Le PDF sans compte** : au premier clic, une fois par grille, la fenêtre « Garde ta grille partout » dit ce qu’ajoute un compte gratuit ; « Continuer sans compte » imprime quand même, et les clics suivants impriment tout droit.
6. **La déconnexion oublie tous les brouillons**, comme avant.

## Conséquences

- Plus de fenêtre « Une grille t'attend déjà » ni de bouton « Remplacer par une grille vide ».
- Aucun changement d'API ni de base ; rien de nouveau n'est mesuré.
