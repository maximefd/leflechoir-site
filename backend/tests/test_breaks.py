"""Les coupures des expressions dans les grilles rendues : calculées à la lecture, jamais stockées ni crues du client."""

import pytest

from breaks import annotate_breaks
from extensions import db
from models import PersonalWord, SavedGrid
from tests.helpers import auth_headers, default_dictionary_id, send
from tests.paths import FIXTURE_LAYOUTS_DIR
from tests.test_saved_grids import grid_payload, save


@pytest.fixture
def grid_app(test_app, small_trie, monkeypatch):
    monkeypatch.setattr(test_app, "dela_trie", small_trie)
    monkeypatch.setitem(test_app.config, "LAYOUTS_DIR", FIXTURE_LAYOUTS_DIR)
    return test_app


class FakeTrie:
    breaks = {"ILE": (1,)}


def test_annotate_sets_and_removes_breaks():
    words = [{"text": "ILE", "breaks": [9]}, {"text": "AS", "breaks": [1]}, {"text": "OU"}]
    annotate_breaks(words, FakeTrie())
    assert words == [{"text": "ILE", "breaks": [1]}, {"text": "AS"}, {"text": "OU"}]


def test_personal_forms_win_and_intersect():
    words = [{"text": "ILE"}]
    annotate_breaks(words, FakeTrie(), {"ILE": ["il e", "ile"]})
    assert words == [{"text": "ILE"}]
    annotate_breaks(words, FakeTrie(), {"ILE": ["i le", "i-le"]})
    assert words == [{"text": "ILE", "breaks": [1]}]


def test_annotate_works_without_a_lexicon_and_on_answer_key():
    words = [{"answer": "ILE", "breaks": [1]}]
    annotate_breaks(words, None, key="answer")
    assert words == [{"answer": "ILE"}]


def test_saved_grid_words_get_lexicon_breaks_and_never_store_client_ones(grid_app, client, monkeypatch):
    monkeypatch.setattr(grid_app.dela_trie, "breaks", {"ILE": (1,)}, raising=False)
    headers = auth_headers(client)
    payload = grid_payload()
    payload["words"][0]["breaks"] = [1]  # AS : le client en invente une
    grid_id = send(client, "post", "/api/grids", {"grid": payload}, headers).get_json()["id"]

    assert all("breaks" not in word for word in db.session.get(SavedGrid, grid_id).payload["words"])
    words = client.get(f"/api/grids/{grid_id}", headers=headers).get_json()["grid"]["words"]
    assert {w["text"]: w.get("breaks") for w in words} == {"AS": None, "ILE": [1]}


def test_a_personal_word_overrides_the_lexicon(grid_app, client, monkeypatch):
    monkeypatch.setattr(grid_app.dela_trie, "breaks", {"ILE": (1,)}, raising=False)
    headers = auth_headers(client)
    dict_id = default_dictionary_id(client, headers)
    db.session.add(PersonalWord(mot="ILE", mot_affiche="ile", dictionary_id=dict_id))
    db.session.commit()
    grid_id = save(client, headers).get_json()["id"]

    words = client.get(f"/api/grids/{grid_id}", headers=headers).get_json()["grid"]["words"]
    assert all("breaks" not in word for word in words)


def test_another_account_does_not_see_the_personal_forms(grid_app, client, monkeypatch):
    monkeypatch.setattr(grid_app.dela_trie, "breaks", {}, raising=False)
    owner = auth_headers(client)
    dict_id = default_dictionary_id(client, owner)
    db.session.add(PersonalWord(mot="ILE", mot_affiche="i-le", dictionary_id=dict_id))
    db.session.commit()
    other = auth_headers(client)
    grid_id = save(client, other).get_json()["id"]
    words = client.get(f"/api/grids/{grid_id}", headers=other).get_json()["grid"]["words"]
    assert all("breaks" not in word for word in words)
    # et le propriétaire de la grille d'un autre ne la lit toujours pas
    assert client.get(f"/api/grids/{grid_id}", headers=owner).status_code == 404


@pytest.mark.parametrize("breaks, valid", [([1], True), ([1, 2], True), ([0], False), ([3], False),
                                           ([2, 1], False), ([1, 1], False), (["a"], False)])
def test_grid_file_validates_breaks(breaks, valid):
    import grid_file
    from pydantic import ValidationError
    word = {"answer": "ILE", "x": 0, "y": 1, "direction": "across", "breaks": breaks}
    if valid:
        assert grid_file.WordIn.model_validate(word).breaks == breaks
    else:
        with pytest.raises(ValidationError):
            grid_file.WordIn.model_validate(word)


def test_grid_file_complete_passes_breaks_through():
    import grid_file
    out = grid_file.complete(["#ILE", "#.#."], [{"answer": "ILE", "x": 1, "y": 0, "direction": "across",
                                                "breaks": [1]}])
    assert out[0]["breaks"] == [1]
