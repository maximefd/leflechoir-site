"""Réglages avancés de génération : l'auteur (compte administrateur) partout, tout le monde en local seulement."""
import json
from datetime import datetime, timezone

import pytest

import routes
from models import User, db
from tests.helpers import auth_headers, register
from tests.paths import FIXTURE_LAYOUTS_DIR

FORMAT = {"width": 5, "height": 5}


@pytest.fixture
def grid_app(test_app, small_trie, monkeypatch, tmp_path):
    monkeypatch.setattr(test_app, "dela_trie", small_trie)
    monkeypatch.setitem(test_app.config, "LAYOUTS_DIR", FIXTURE_LAYOUTS_DIR)
    monkeypatch.setitem(test_app.config, "GENERATION_LOCK_DIR", str(tmp_path))
    monkeypatch.setitem(test_app.config, "GENERATION_ADVANCED", False)
    monkeypatch.setitem(test_app.config, "GENERATION_ADVANCED_MAX_S", 2.0)
    return test_app


@pytest.fixture
def admin(grid_app, client):
    email, tokens = register(client)
    user = User.query.filter_by(email=email).one()
    user.email_verified_at = datetime.now(timezone.utc).replace(tzinfo=None)
    user.is_admin = True
    db.session.commit()
    return {"Authorization": f"Bearer {tokens['access_token']}"}


@pytest.fixture
def budgets(monkeypatch):
    """Les budgets de temps donnés au moteur."""
    seen = []
    real = routes.GridGenerator

    def recording(*args, **kwargs):
        seen.append(kwargs["time_budget_s"])
        return real(*args, **kwargs)

    monkeypatch.setattr(routes, "GridGenerator", recording)
    return seen


def generate(client, body, headers=None):
    return client.post("/api/grids/generate", data=json.dumps({"size": FORMAT, "seed": 1, **body}),
                       content_type="application/json", headers=headers or {})


def test_a_visitor_has_no_advanced_settings(grid_app, client):
    assert client.get("/api/grids/reglages-avances").get_json() == {"advanced": False, "max_budget_s": None}
    response = generate(client, {"advanced": {"time_budget_s": 30}})
    assert response.status_code == 403 and response.get_json()["reason"] == "advanced_disabled"
    response = generate(client, {"must_words": ["MOT"] * 51})
    assert response.status_code == 400 and response.get_json()["reason"] == "too_many_words"


def test_an_ordinary_account_has_no_advanced_settings(grid_app, client):
    headers = auth_headers(client)
    assert client.get("/api/grids/reglages-avances", headers=headers).get_json()["advanced"] is False
    assert generate(client, {"advanced": {"time_budget_s": 30}}, headers).status_code == 403


def test_the_author_has_them_within_the_time_limit(grid_app, client, admin, budgets):
    assert client.get("/api/grids/reglages-avances", headers=admin).get_json() == {
        "advanced": True, "max_budget_s": 2.0}
    response = generate(client, {"advanced": {"time_budget_s": 600, "patience_s": 0}}, admin)
    assert response.status_code in (200, 422), response.get_json()
    # Au plus GENERATION_ADVANCED_MAX_S : en production, gunicorn couperait la génération au-delà
    assert budgets == [2.0]


def test_the_author_has_no_word_limit(grid_app, client, admin):
    response = generate(client, {"must_words": ["MOT"] * 60, "advanced": {"time_budget_s": 1}}, admin)
    assert response.get_json().get("reason") != "too_many_words"


def test_everyone_has_them_locally(grid_app, client, monkeypatch, budgets):
    monkeypatch.setitem(grid_app.config, "GENERATION_ADVANCED", True)
    assert client.get("/api/grids/reglages-avances").get_json()["advanced"] is True
    assert generate(client, {"advanced": {"time_budget_s": 1}}).status_code in (200, 422)
    assert budgets == [1.0]


def fill(client, headers, monkeypatch, grid_app):
    """Un dictionnaire de trois mots et trois dictionnaires, avec des plafonds à deux : les codes de chaque refus."""
    monkeypatch.setitem(grid_app.config, "MAX_WORDS_PER_DICTIONARY", 2)
    monkeypatch.setitem(grid_app.config, "MAX_DICTIONARIES_PER_USER", 2)
    dictionary = client.get("/api/dictionaries", headers=headers).get_json()[0]["id"]
    words = [client.post(f"/api/dictionaries/{dictionary}/words", json={"mot": mot}, headers=headers).status_code
             for mot in ("PORTE", "RADIO", "SALON")]
    created = [client.post("/api/dictionaries", json={"name": f"Thème {index}"}, headers=headers).status_code
               for index in range(2)]
    return words, created


def test_an_ordinary_account_keeps_the_dictionary_limits(grid_app, client, monkeypatch):
    words, created = fill(client, auth_headers(client), monkeypatch, grid_app)
    assert words[-1] == 400 and created[-1] == 400
    response = generate(client, {"wish_dictionary_ids": list(range(1, 12))}, auth_headers(client))
    assert response.status_code == 400 and response.get_json()["reason"] == "too_many_dictionaries"


def test_the_author_has_no_dictionary_limit(grid_app, client, admin, monkeypatch):
    words, created = fill(client, admin, monkeypatch, grid_app)
    assert words == [201, 201, 201] and created == [201, 201]


def test_the_author_excludes_words_from_the_next_grids(grid_app, client, admin):
    first = generate(client, {"advanced": {"time_budget_s": 1}}, admin)
    assert first.status_code == 200, first.get_json()
    placed = sorted({word["text"] for word in first.get_json()["grid"]["words"]})
    excluded = [placed[0].lower(), placed[-1]]
    second = generate(client, {"advanced": {"time_budget_s": 1, "excluded_words": excluded}}, admin)
    if second.status_code == 200:
        assert not {placed[0], placed[-1]} & {word["text"] for word in second.get_json()["grid"]["words"]}


def test_a_visitor_cannot_exclude_words(grid_app, client):
    response = generate(client, {"advanced": {"excluded_words": ["MOT"]}})
    assert response.status_code == 403 and response.get_json()["reason"] == "advanced_disabled"
