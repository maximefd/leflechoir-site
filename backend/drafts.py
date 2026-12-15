# DANS backend/drafts.py
"""Les brouillons : créer une grille à la main sans compte ([ADR 0038](../docs/adr/0038-creer-sans-compte.md)).

Le brouillon vit dans le navigateur du visiteur. Ces routes ne gardent rien : le navigateur envoie la grille telle
qu'il la garde, l'API lui applique la modification demandée avec **les mêmes fonctions** que pour une grille conservée
(`routes.blank_grid`, `routes.edit_grid`, `routes.slot_suggestions`, `routes.annotate_grid`) et la lui renvoie. Ni
lecture ni écriture en base, ni événement d'usage : rien de nouveau n'est mesuré (ADR 0016), au-delà du compteur
d'erreurs commun à toutes les routes.

Seul `POST /api/drafts/import`, une fois le compte créé, écrit : il range le brouillon dans « Mes grilles ».
"""

from flask import Blueprint, jsonify
from flask_jwt_extended import get_current_user, jwt_required

import usage
from crossword import CROSSWORD
from engine.arrows import clues_from_grid_data
from engine.grid_edit import fill_ratio, words_from_cells
from engine.mystery import MAX_LETTERS, MIN_LETTERS, letters_in
from models import SavedGrid, db
from routes import (annotate_grid, blank_grid, edit_grid, grid_limit_refusal, hand_made_name, mystery_json,
                    slot_suggestions)
from schemas import (BlankGridRequest, DraftEditRequest, DraftGrid, DraftImportRequest, DraftSuggestionsRequest,
                     parse_body)

drafts_bp = Blueprint('drafts', __name__, url_prefix='/api/drafts')


def content_of(grid: DraftGrid) -> tuple[dict, dict | None]:
    """Le contenu d'une grille conservée, refait depuis les seules cases du brouillon, et son mot mystère.

    Les mots et le taux de remplissage se recalculent : ceux du navigateur ne sont pas crus. Un brouillon est fait à
    la main, ses mots sont donc tous « manuels », comme ceux d'une grille vide conservée.
    """
    cells = [cell.model_dump() for cell in grid.cells]
    content = {"width": grid.width, "height": grid.height, "layout": grid.layout, "seed": None, "cells": cells,
               "words": words_from_cells(cells), "fill_ratio": fill_ratio(cells), "wish_ratio": 0.0,
               "must_words": []}
    if grid.type == CROSSWORD:
        content["type"] = CROSSWORD
    mystery = None
    if grid.mystery is not None:
        mystery = mystery_json(grid.mystery.word, grid.mystery.seed, [(c.x, c.y) for c in grid.mystery.cells],
                               grid.mystery.clue)
    return content, mystery


def draft_view(content: dict, mystery: dict | None) -> dict:
    """La grille telle que l'éditeur la lit pour une grille conservée (`grid` de `GET /api/grids/<id>`), sans compte."""
    grid = dict(content)
    grid["clues"] = clues_from_grid_data(grid["cells"], grid["words"])
    return annotate_grid(None, grid, mystery)


@drafts_bp.route('/blank', methods=['POST'])
def blank():
    """Un brouillon tout neuf : comme `POST /api/grids/blank`, sans rien enregistrer. Le nom n'est qu'une proposition."""
    payload = parse_body(BlankGridRequest)
    grid, refusal = blank_grid(payload)
    if refusal:
        return refusal
    return jsonify({"name": hand_made_name(grid, payload.name), "grid": draft_view(grid, None)}), 200


@drafts_bp.route('/edit', methods=['POST'])
def edit():
    """Applique à un brouillon ce que `PATCH /api/grids/<id>` applique à une grille conservée : lettres, cases
    définitions, aperçu des avertissements (`preview`), mot mystère. Renvoie `{"grid": …}`, comme la grille conservée."""
    payload = parse_body(DraftEditRequest)
    content, mystery = content_of(payload.grid)
    content, mystery, response = edit_grid(content, mystery, payload, None)
    if response:
        return response
    return jsonify({"grid": draft_view(content, mystery)}), 200


@drafts_bp.route('/suggestions', methods=['POST'])
def suggestions():
    """Les mots qui entrent dans un emplacement du brouillon sans casser ses croisements, comme pour une grille
    conservée (`keep_letters`, `shorter`)."""
    payload = parse_body(DraftSuggestionsRequest)
    body, status = slot_suggestions([cell.model_dump() for cell in payload.grid.cells], payload)
    return jsonify(body), status


@drafts_bp.route('/import', methods=['POST'])
@jwt_required()
def import_draft():
    """Range le brouillon dans « Mes grilles », une fois le compte créé ou la session ouverte.

    Une route à part plutôt que `POST /api/grids` : celle-ci garde une grille **générée** telle que le moteur l'a
    produite (mots et provenances compris), alors qu'un brouillon n'apporte que ses cases, dont tout le reste se
    recalcule ici. Mêmes règles : le plafond de grilles par compte, un mot mystère cohérent avec la grille.
    """
    user = get_current_user()
    payload = parse_body(DraftImportRequest)
    refusal = grid_limit_refusal(user)
    if refusal:
        return refusal

    content, mystery = content_of(payload.grid)
    # Le mot mystère est gardé tel que l'auteur l'a laissé, même avec un numéro sans sa lettre (l'éditeur le signale,
    # comme pour une grille conservée) ; mais une case par lettre, sur une case lettre de la grille
    if mystery is not None:
        letters = letters_in(mystery["word"])
        lettres = {(cell["x"], cell["y"]) for cell in content["cells"] if not cell["is_black"]}
        positions = [(cell["x"], cell["y"]) for cell in mystery["cells"]]
        if (len(positions) != len(letters) or not MIN_LETTERS <= len(letters) <= MAX_LETTERS
                or len(set(positions)) != len(positions) or not set(positions) <= lettres):
            return jsonify({"error": "Le mot mystère ne correspond pas aux cases de la grille.",
                            "reason": "mystery_mismatch"}), 400

    saved = SavedGrid(
        name=hand_made_name(content, payload.name),
        layout_id=content["layout"],
        width=content["width"],
        height=content["height"],
        seed=None,
        payload=content,
        # Une définition vide n'est pas gardée, comme dans l'éditeur
        definitions={key: text for key, text in payload.definitions.items() if text},
        notes=payload.notes,
        mystery=mystery,
        user_id=user.id,
    )
    db.session.add(saved)
    db.session.commit()
    # Le même événement qu'une grille conservée, mêmes champs : rien de nouveau n'est mesuré (ADR 0016)
    usage.describe("grid", "saved", user=user, data={"format": f"{content['width']}x{content['height']}"})
    return jsonify(saved.summary()), 201
