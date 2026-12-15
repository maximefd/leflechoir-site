"""Mots croisés à la main : ce qui les distingue des mots fléchés (contrat « croisés », éditeur de grilles).

Une grille conservée porte un `type` dans son contenu : `"arrowword"` (mots fléchés, le défaut, et le
type de toutes les grilles d'avant) ou `"crossword"` (mots croisés). En croisés, une case noire est une
case noire simple : ni définition, ni flèche. Les mots restent des suites d'au moins deux cases non noires
(`engine.grid_edit.slots_of`, inchangé), et les définitions restent rangées par case de départ du mot.

Module pur : ni Flask, ni base. Le moteur (`engine/`) n'en sait rien.
"""

from engine.grid_edit import cells_of_slot, slots_of

ARROWWORD = "arrowword"
CROSSWORD = "crossword"
GRID_TYPES = (ARROWWORD, CROSSWORD)


def grid_type(payload) -> str:
    """Le type d'une grille conservée : les mots fléchés quand il manque (toutes les grilles d'avant)."""
    kind = payload.get("type") if isinstance(payload, dict) else None
    return kind if kind in GRID_TYPES else ARROWWORD


def crossword_warnings(cells: list[dict]) -> list[dict]:
    """Ce qui cloche dans une grille de mots croisés, signalé et jamais refusé (même forme que `layout_warnings`).

    - `lettre_isolee` : une case blanche qui n'appartient à aucun mot, ni horizontal ni vertical ;
    - `grille_coupee` : les cases blanches forment plusieurs morceaux non reliés. Un seul avertissement,
      qui désigne les cases des morceaux autres que le plus grand.
    """
    white = {(cell["x"], cell["y"]) for cell in cells if not cell.get("is_black")}
    covered = {pos for slot in slots_of(cells) for pos in cells_of_slot(slot)}
    warnings = []

    alone = sorted(white - covered, key=lambda pos: (pos[1], pos[0]))
    for x, y in alone:
        warnings.append({"kind": "lettre_isolee",
                         "message": "Cette case blanche n'appartient à aucun mot : elle n'a pas de voisine blanche.",
                         "cells": [[x, y]]})

    pieces = _pieces(white)
    if len(pieces) > 1:
        # Le plus grand morceau est celui qui fait foi ; à égalité, le premier dans l'ordre de lecture
        main = max(pieces, key=len)  # `_pieces` les rend dans l'ordre de lecture : max garde le premier
        others = sorted((pos for piece in pieces if piece is not main for pos in piece), key=lambda pos: (pos[1], pos[0]))
        warnings.append({"kind": "grille_coupee",
                         "message": "Les cases blanches forment plusieurs morceaux séparés : la grille est coupée.",
                         "cells": [[x, y] for x, y in others]})
    return warnings


def _pieces(white: set[tuple[int, int]]) -> list[set[tuple[int, int]]]:
    """Les morceaux d'une forme : cases blanches reliées par un côté (4-connexité)."""
    left = set(white)
    pieces = []
    while left:
        start = min(left, key=lambda pos: (pos[1], pos[0]))
        piece, stack = set(), [start]
        while stack:
            x, y = stack.pop()
            if (x, y) in piece:
                continue
            piece.add((x, y))
            stack.extend(n for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)) if n in left and n not in piece)
        left -= piece
        pieces.append(piece)
    return pieces
