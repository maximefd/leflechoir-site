"""Brouillons sans compte (ADR 0038) : la grille vit dans le navigateur, l'API calcule sans rien garder.

On vérifie surtout la **parité** : la même suite de modifications, appliquée à une grille conservée et à un brouillon,
donne la même grille. Puis l'import, qui range le brouillon dans « Mes grilles » une fois le compte créé.
"""

import pytest

from models import SavedGrid, UsageEvent, WordSuggestion
from tests.helpers import auth_headers, send
from tests.paths import FIXTURE_LAYOUTS_DIR


@pytest.fixture
def grid_app(test_app, small_trie, monkeypatch):
    monkeypatch.setattr(test_app, "dela_trie", small_trie)
    monkeypatch.setitem(test_app.config, "LAYOUTS_DIR", FIXTURE_LAYOUTS_DIR)
    return test_app


# La même grille, modifiée pas à pas : une case définition, deux mots, un mot mystère, une lettre effacée
EDITS = [
    {"blocks": [{"x": 0, "y": 0, "is_black": True}]},
    {"cells": [{"x": 1, "y": 0, "char": "A"}, {"x": 2, "y": 0, "char": "S"}]},
    {"cells": [{"x": 0, "y": 1, "char": "S"}, {"x": 1, "y": 1, "char": "E"}, {"x": 2, "y": 1, "char": "L"}]},
    {"mystery_word": "sel"},
    {"cells": [{"x": 2, "y": 1, "char": ""}]},
    {"blocks": [{"x": 3, "y": 3, "is_black": True}], "cells": [{"x": 2, "y": 1, "char": "L"}]},
]


def draft_of(grid: dict) -> dict:
    """Ce que le navigateur garde et renvoie : les cases, la taille, le layout, le mot mystère."""
    mystery = grid.get("mystery")
    return {"width": grid["width"], "height": grid["height"], "layout": grid["layout"],
            "cells": [{key: cell[key] for key in ("x", "y", "char", "is_black")} for cell in grid["cells"]],
            "mystery": {key: mystery[key] for key in ("word", "seed", "cells")} if mystery else None}


def new_draft(client, body=None) -> dict:
    response = send(client, "post", "/api/drafts/blank", body or {"width": 4, "height": 4})
    assert response.status_code == 200, response.get_json()
    return response.get_json()["grid"]


def edit_draft(client, grid: dict, edit: dict):
    return send(client, "post", "/api/drafts/edit", {"grid": draft_of(grid), **edit})


def written_rows():
    return SavedGrid.query.count(), UsageEvent.query.count(), WordSuggestion.query.count()


# --- Créer ---

def test_a_blank_draft_is_the_blank_grid_without_saving_anything(grid_app, client):
    before = written_rows()

    response = send(client, "post", "/api/drafts/blank", {"width": 4, "height": 5})

    assert response.status_code == 200, response.get_json()
    body = response.get_json()
    grid = body["grid"]
    assert (grid["width"], grid["height"], grid["layout"], grid["seed"]) == (4, 5, "manuel", None)
    assert len(grid["cells"]) == 20 and not any(c["is_black"] or c["char"] for c in grid["cells"])
    assert {(w["direction"], w["length"]) for w in grid["words"]} == {("across", 4), ("down", 5)}
    assert grid["mystery"] is None and grid["unknown_words"] == [] and "clues" in grid
    assert body["name"].startswith("4×5 à la main du ")
    assert written_rows() == before


def test_a_blank_draft_is_the_same_grid_as_a_saved_blank_grid(grid_app, client):
    headers = auth_headers(client)
    saved_id = send(client, "post", "/api/grids/blank", {"layout": "5x5-001"}, headers).get_json()["id"]
    saved = client.get(f"/api/grids/{saved_id}", headers=headers).get_json()["grid"]

    assert new_draft(client, {"layout": "5x5-001"}) == saved


@pytest.mark.parametrize("body", [{"width": 3, "height": 6}, {"width": 21, "height": 6}, {},
                                  {"layout": "5x5-001", "width": 5, "height": 5}, {"layout": "../etc"}])
def test_a_blank_draft_request_is_validated(grid_app, client, body):
    assert send(client, "post", "/api/drafts/blank", body).status_code == 400


def test_an_unknown_layout_is_not_found_for_a_draft_either(grid_app, client):
    response = send(client, "post", "/api/drafts/blank", {"layout": "5x5-999"})
    assert (response.status_code, response.get_json()["reason"]) == (404, "layout_not_found")


# --- Modifier : la parité avec la grille conservée ---

def test_a_draft_behaves_exactly_like_a_saved_grid(grid_app, client):
    headers = auth_headers(client)
    saved_id = send(client, "post", "/api/grids/blank", {"width": 4, "height": 4}, headers).get_json()["id"]
    draft = new_draft(client)

    for edit in EDITS:
        saved = send(client, "patch", f"/api/grids/{saved_id}", edit, headers)
        drafted = edit_draft(client, draft, edit)
        assert (drafted.status_code, saved.status_code) == (200, 200), (edit, drafted.get_json())
        draft = drafted.get_json()["grid"]
        assert draft == saved.get_json()["grid"], edit

    # Le mot mystère est bien là, et a suivi la lettre effacée puis remise
    assert draft["mystery"]["word"] == "SEL" and draft["mystery"]["broken"] == []
    assert 0 < draft["fill_ratio"] < 1


def test_refusals_are_the_same_as_for_a_saved_grid(grid_app, client):
    headers = auth_headers(client)
    saved_id = send(client, "post", "/api/grids/blank", {"width": 4, "height": 4}, headers).get_json()["id"]
    draft = new_draft(client)
    for edit in EDITS[:3]:
        send(client, "patch", f"/api/grids/{saved_id}", edit, headers)
        draft = edit_draft(client, draft, edit).get_json()["grid"]

    for edit in ({"cells": [{"x": 0, "y": 0, "char": "A"}]},  # une lettre sur une case définition
                 {"mystery_word": "xyz"},  # des lettres absentes de la grille
                 {"mystery_word": "ab"}):  # trop court
        saved = send(client, "patch", f"/api/grids/{saved_id}", edit, headers)
        drafted = edit_draft(client, draft, edit)
        assert drafted.status_code == saved.status_code and drafted.status_code >= 400, edit
        assert drafted.get_json() == saved.get_json(), edit


def test_a_preview_answers_the_warnings_only(grid_app, client):
    draft = new_draft(client)
    draft = edit_draft(client, draft, EDITS[0]).get_json()["grid"]

    response = edit_draft(client, draft, {"blocks": [{"x": 0, "y": 0, "is_black": False}], "preview": True})

    assert response.status_code == 200
    assert set(response.get_json()) == {"layout_warnings"}


def test_editing_a_draft_writes_nothing(grid_app, client):
    before = written_rows()
    draft = new_draft(client)
    for edit in EDITS:
        draft = edit_draft(client, draft, edit).get_json()["grid"]
    send(client, "post", "/api/drafts/suggestions", {"grid": draft_of(draft), "x": 0, "y": 1, "direction": "across"})

    assert written_rows() == before


# --- Ce que le navigateur envoie est vérifié ---

def blank_cells(width, height):
    return [{"x": x, "y": y, "char": "", "is_black": False} for y in range(height) for x in range(width)]


@pytest.mark.parametrize("grid", [
    {"width": 4, "height": 4, "layout": "manuel", "cells": blank_cells(4, 3)},  # une rangée manque
    {"width": 4, "height": 4, "layout": "manuel", "cells": blank_cells(4, 3) + blank_cells(4, 1)},  # doublons
    {"width": 3, "height": 3, "layout": "manuel", "cells": blank_cells(3, 2) + [
        {"x": 0, "y": 5, "char": "", "is_black": False}] + blank_cells(2, 1)},  # une case hors de la grille
    {"width": 21, "height": 20, "layout": "manuel", "cells": []},
    {"width": 20, "height": 20, "layout": "manuel", "cells": blank_cells(20, 21)},  # plus de 400 cases
    {"width": 2, "height": 2, "layout": "manuel", "cells": [
        {"x": 0, "y": 0, "char": "AB", "is_black": False}] + blank_cells(2, 2)[1:]},
    {"width": 2, "height": 2, "layout": "manuel", "cells": [
        {"x": 0, "y": 0, "char": "É", "is_black": False}] + blank_cells(2, 2)[1:]},
    {"width": 2, "height": 2, "layout": "manuel", "cells": [
        {"x": 0, "y": 0, "char": "a", "is_black": False}] + blank_cells(2, 2)[1:]},  # le navigateur envoie des capitales
    {"width": 2, "height": 2, "layout": "manuel", "cells": [
        {"x": 0, "y": 0, "char": "A", "is_black": True}] + blank_cells(2, 2)[1:]},  # une lettre sur une définition
    {"width": 2, "height": 2, "layout": "../../etc", "cells": blank_cells(2, 2)},
    {"width": 2, "height": 2, "layout": "manuel", "cells": blank_cells(2, 2),
     "mystery": {"word": "AB", "seed": 1, "cells": [{"x": 0, "y": 0}, {"x": 1, "y": 0}]}},
])
def test_a_malformed_draft_is_refused(grid_app, client, grid):
    for url, extra in (("/api/drafts/edit", {"cells": []}),
                       ("/api/drafts/suggestions", {"x": 0, "y": 0, "direction": "across"})):
        response = send(client, "post", url, {"grid": grid, **extra})
        assert response.status_code == 400, (url, response.get_json())
        assert response.get_json()["reason"] == "invalid_request"


def test_a_full_size_draft_fits_in_a_request(grid_app, client):
    """20 × 20, toutes les cases remplies : le corps reste sous la limite de 64 Ko de l'API."""
    cells = [{"x": x, "y": y, "char": "A", "is_black": False} for y in range(20) for x in range(20)]
    grid = {"width": 20, "height": 20, "layout": "manuel", "cells": cells}

    response = send(client, "post", "/api/drafts/edit", {"grid": grid, "cells": [{"x": 0, "y": 0, "char": "B"}]})

    assert response.status_code == 200, response.get_json()


def test_a_draft_drawn_by_the_engine_is_accepted(grid_app, client):
    """Une grille sur mesure (« sur-mesure »), ouverte depuis Générer, se modifie comme les autres (recette du 15/12)."""
    grid = {"width": 4, "height": 4, "layout": "sur-mesure", "cells": blank_cells(4, 4)}

    response = send(client, "post", "/api/drafts/edit", {"grid": grid, "cells": [{"x": 1, "y": 1, "char": "B"}]})

    assert response.status_code == 200, response.get_json()


# --- Suggestions ---

@pytest.mark.parametrize("slot", [
    {"x": 0, "y": 1, "direction": "across"},
    {"x": 0, "y": 1, "direction": "across", "keep_letters": False},
    {"x": 1, "y": 0, "direction": "down"},
    {"x": 0, "y": 2, "direction": "across", "shorter": True},
    # Le sens des mots (ADR 0038) : ajouté au même endroit pour les deux, il ne peut pas différer
    {"x": 0, "y": 1, "direction": "across", "with_sens": True},
    {"x": 0, "y": 2, "direction": "across", "shorter": True, "with_sens": True},
])
def test_draft_suggestions_are_those_of_the_saved_grid(grid_app, client, slot):
    headers = auth_headers(client)
    saved_id = send(client, "post", "/api/grids/blank", {"width": 4, "height": 4}, headers).get_json()["id"]
    draft = new_draft(client)
    for edit in EDITS[:3]:
        send(client, "patch", f"/api/grids/{saved_id}", edit, headers)
        draft = edit_draft(client, draft, edit).get_json()["grid"]

    saved = send(client, "post", f"/api/grids/{saved_id}/suggestions", slot, headers)
    drafted = send(client, "post", "/api/drafts/suggestions", {"grid": draft_of(draft), **slot})

    assert drafted.status_code == saved.status_code == 200
    assert drafted.get_json() == saved.get_json()
    assert drafted.get_json()["words"]


def test_a_draft_slot_that_does_not_exist_is_not_found(grid_app, client):
    draft = edit_draft(client, new_draft(client), EDITS[0]).get_json()["grid"]

    response = send(client, "post", "/api/drafts/suggestions", {"grid": draft_of(draft), "x": 0, "y": 0,
                                                                 "direction": "across"})

    assert (response.status_code, response.get_json()["reason"]) == (404, "no_slot")


def test_draft_suggestions_without_the_lexicon_say_so(test_app, client, monkeypatch):
    monkeypatch.setattr(test_app, "dela_trie", None)
    grid = {"width": 4, "height": 4, "layout": "manuel", "cells": blank_cells(4, 4)}

    response = send(client, "post", "/api/drafts/suggestions", {"grid": grid, "x": 0, "y": 0, "direction": "across"})

    assert (response.status_code, response.get_json()["reason"]) == (503, "lexicon_unavailable")


# --- Ranger le brouillon dans « Mes grilles » ---

def filled_draft(client) -> dict:
    draft = new_draft(client)
    for edit in EDITS:
        draft = edit_draft(client, draft, edit).get_json()["grid"]
    return draft


def test_importing_needs_an_account(grid_app, client):
    before = written_rows()
    response = send(client, "post", "/api/drafts/import", {"grid": draft_of(filled_draft(client))})

    assert response.status_code == 401
    assert SavedGrid.query.count() == before[0]


def test_a_draft_is_imported_with_its_definitions_notes_and_mystery_word(grid_app, client):
    headers = auth_headers(client)
    draft = filled_draft(client)
    body = {"grid": draft_of(draft), "name": "Ma première", "notes": "Thème : la mer",
            "definitions": {"1-0-across": "Carte maîtresse", "0-1-across": "Sur la table", "2-0-down": ""}}

    response = send(client, "post", "/api/drafts/import", body, headers)

    assert response.status_code == 201, response.get_json()
    summary = response.get_json()
    assert (summary["name"], summary["layout"], summary["width"], summary["height"]) == ("Ma première", "manuel", 4, 4)
    saved = client.get(f"/api/grids/{summary['id']}", headers=headers).get_json()
    # La grille rangée est celle que le brouillon montrait, mots recalculés compris
    assert saved["grid"] == draft
    assert saved["definitions"] == {"1-0-across": "Carte maîtresse", "0-1-across": "Sur la table"}
    assert saved["notes"] == "Thème : la mer"
    event = UsageEvent.query.order_by(UsageEvent.id.desc()).first()
    assert (event.kind, event.outcome, event.data) == ("grid", "saved", {"format": "4x4"})


def test_an_imported_draft_without_a_name_gets_one(grid_app, client):
    headers = auth_headers(client)
    response = send(client, "post", "/api/drafts/import", {"grid": draft_of(new_draft(client))}, headers)

    assert response.status_code == 201
    assert response.get_json()["name"].startswith("4×4 à la main du ")


def test_an_imported_draft_belongs_to_its_account_only(grid_app, client):
    owner = auth_headers(client)
    intruder = auth_headers(client)
    grid_id = send(client, "post", "/api/drafts/import", {"grid": draft_of(new_draft(client))}, owner).get_json()["id"]

    assert client.get(f"/api/grids/{grid_id}", headers=intruder).status_code == 404
    assert [grid["id"] for grid in client.get("/api/grids", headers=intruder).get_json()] == []
    assert client.get(f"/api/grids/{grid_id}", headers=owner).status_code == 200


def test_importing_respects_the_grid_limit(grid_app, client, monkeypatch):
    headers = auth_headers(client)
    monkeypatch.setitem(grid_app.config, "MAX_GRIDS_PER_USER", 1)
    draft = draft_of(new_draft(client))
    assert send(client, "post", "/api/drafts/import", {"grid": draft}, headers).status_code == 201

    response = send(client, "post", "/api/drafts/import", {"grid": draft}, headers)

    assert (response.status_code, response.get_json()["reason"]) == (400, "grid_limit")


@pytest.mark.parametrize("cells", [
    [{"x": 1, "y": 0}, {"x": 2, "y": 0}],  # deux cases pour trois lettres
    [{"x": 0, "y": 0}, {"x": 2, "y": 0}, {"x": 1, "y": 1}],  # une case définition
    [{"x": 2, "y": 0}, {"x": 2, "y": 0}, {"x": 1, "y": 1}],  # deux fois la même case
])
def test_an_inconsistent_mystery_word_is_refused_at_import(grid_app, client, cells):
    headers = auth_headers(client)
    draft = draft_of(filled_draft(client))
    draft["mystery"] = {"word": "SEL", "seed": None, "cells": cells}

    response = send(client, "post", "/api/drafts/import", {"grid": draft}, headers)

    assert response.status_code == 400
    assert response.get_json()["reason"] in ("mystery_mismatch", "invalid_request")


def test_a_malformed_definition_is_refused_at_import(grid_app, client):
    headers = auth_headers(client)
    body = {"grid": draft_of(new_draft(client)), "definitions": {"pas-une-cle": "x"}}

    assert send(client, "post", "/api/drafts/import", body, headers).status_code == 400


# --- Ce que les autres chantiers de la grande mise à jour apportent au brouillon ---
# Les mots croisés (ADR 0039) et la définition du mot mystère valent aussi sans compte.

def crossword_draft_of(grid: dict) -> dict:
    return {**draft_of(grid), "mystery": None, "type": grid["type"]}


def test_a_crossword_draft_keeps_its_type_through_edits_and_import(grid_app, client):
    grid = new_draft(client, {"width": 4, "height": 4, "type": "crossword"})
    assert grid["type"] == "crossword"

    response = send(client, "post", "/api/drafts/edit",
                    {"grid": crossword_draft_of(grid), "blocks": [{"x": 0, "y": 0, "is_black": True}]})
    assert response.status_code == 200, response.get_json()
    edited = response.get_json()["grid"]
    assert edited["type"] == "crossword"

    headers = auth_headers(client)
    response = send(client, "post", "/api/drafts/import", {"grid": crossword_draft_of(edited)}, headers)
    assert response.status_code == 201, response.get_json()
    assert "mots croisés" in response.get_json()["name"]
    saved = client.get(f"/api/grids/{response.get_json()['id']}", headers=headers).get_json()
    assert saved["grid"]["type"] == "crossword"


def test_a_crossword_draft_has_no_mystery_word(grid_app, client):
    grid = new_draft(client, {"width": 4, "height": 4, "type": "crossword"})

    response = send(client, "post", "/api/drafts/edit", {"grid": crossword_draft_of(grid), "mystery_word": "sel"})

    assert response.status_code == 400
    assert response.get_json()["reason"] == "crossword_no_mystery"


def test_a_draft_mystery_word_gets_a_clue_that_survives_the_import(grid_app, client):
    draft = filled_draft(client)
    with_clue = {**draft_of(draft), "mystery": {**draft_of(draft)["mystery"]}}

    response = send(client, "post", "/api/drafts/edit", {"grid": with_clue, "mystery_clue": "Sur la table"})
    assert response.status_code == 200, response.get_json()
    mystery = response.get_json()["grid"]["mystery"]
    assert mystery["clue"] == "Sur la table"

    headers = auth_headers(client)
    grid = {**draft_of(draft), "mystery": {key: mystery[key] for key in ("word", "seed", "cells", "clue")}}
    response = send(client, "post", "/api/drafts/import", {"grid": grid}, headers)
    assert response.status_code == 201, response.get_json()
    saved = client.get(f"/api/grids/{response.get_json()['id']}", headers=headers).get_json()
    assert saved["grid"]["mystery"]["clue"] == "Sur la table"


def test_a_draft_clue_needs_a_mystery_word(grid_app, client):
    response = send(client, "post", "/api/drafts/edit", {"grid": draft_of(new_draft(client)), "mystery_clue": "Rien"})

    assert response.status_code == 400
    assert response.get_json()["reason"] == "mystery_clue_without_word"
