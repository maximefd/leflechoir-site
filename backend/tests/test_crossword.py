"""Mots croisés à la main : avertissements propres aux croisés (`crossword.py`)."""

from crossword import ARROWWORD, CROSSWORD, crossword_warnings, grid_type


def cells_from(rows: list[str]) -> list[dict]:
    """Une grille depuis des lignes : « x » est une case noire, tout le reste une case blanche."""
    return [{"x": x, "y": y, "char": "", "is_black": char == "x"}
            for y, row in enumerate(rows) for x, char in enumerate(row)]


def kinds(rows: list[str]) -> list[str]:
    return [w["kind"] for w in crossword_warnings(cells_from(rows))]


def test_a_full_grid_has_no_warning():
    assert crossword_warnings(cells_from(["---", "---", "---"])) == []


def test_a_grid_with_black_squares_still_connected_has_no_warning():
    assert crossword_warnings(cells_from(["--x", "---", "x--"])) == []


def test_a_letter_in_no_word_is_flagged():
    # (0,0) n'a de voisine blanche ni à droite ni dessous
    warnings = crossword_warnings(cells_from(["-x-", "xx-", "---"]))
    isolated = [w for w in warnings if w["kind"] == "lettre_isolee"]
    assert [w["cells"] for w in isolated] == [[[0, 0]]]
    assert "grille_coupee" in {w["kind"] for w in warnings}


def test_a_grid_in_two_pieces_is_flagged_once_with_the_smaller_piece():
    warnings = crossword_warnings(cells_from(["--x--", "--x--", "xxx--"]))
    assert [w["kind"] for w in warnings] == ["grille_coupee"]
    # Le plus grand morceau (6 cases) fait foi : ce sont les 4 cases de gauche qui sont désignées
    assert warnings[0]["cells"] == [[0, 0], [1, 0], [0, 1], [1, 1]]


def test_warnings_have_the_layout_warning_shape():
    for warning in crossword_warnings(cells_from(["-x-", "xxx", "-x-"])):
        assert set(warning) == {"kind", "message", "cells"} and warning["message"]


def test_grid_type_defaults_to_arrowword():
    assert grid_type({}) == ARROWWORD
    assert grid_type({"type": "nimporte quoi"}) == ARROWWORD
    assert grid_type(None) == ARROWWORD
    assert grid_type({"type": CROSSWORD}) == CROSSWORD
