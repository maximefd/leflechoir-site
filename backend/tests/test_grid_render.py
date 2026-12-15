"""Le dessin d'une grille de l'API (grid_render.py) : les séparateurs des mots d'une expression."""

import re

from grid_render import CELL, SEPARATOR, render_svg, separator_lines


def _grid(words):
    rows = ["POMMEDETERRE", "O###########"]
    return {"width": 12, "height": 2, "rows": rows, "words": words}


def _lines(svg):
    return re.findall(r'<line data-separator="" x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)"', svg)


def test_expression_horizontale_deux_separateurs():
    words = [{"answer": "POMMEDETERRE", "x": 0, "y": 0, "direction": "across", "breaks": [5, 7]}]
    svg = render_svg(_grid(words), None, solution=True, lang="fr", embed_font=False)
    lines = _lines(svg)
    assert [(float(a), float(b), float(c), float(d)) for a, b, c, d in lines] == [
        (5 * CELL, SEPARATOR["inset"], 5 * CELL, CELL - SEPARATOR["inset"]),
        (7 * CELL, SEPARATOR["inset"], 7 * CELL, CELL - SEPARATOR["inset"]),
    ]
    assert f'stroke-dasharray="{SEPARATOR["dash"]}"' in svg


def test_expression_verticale_et_vue_vierge():
    rows = ["A", "B", "C", "D"]
    words = [{"answer": "ABCD", "x": 0, "y": 0, "direction": "down", "breaks": [2]}]
    grid = {"width": 1, "height": 4, "rows": rows, "words": words}
    svg = render_svg(grid, None, solution=False, lang="fr", embed_font=False)
    assert [tuple(map(float, line)) for line in _lines(svg)] == [
        (SEPARATOR["inset"], 2 * CELL, CELL - SEPARATOR["inset"], 2 * CELL)]


def test_sans_breaks_ou_hors_cases_lettres():
    words = [{"answer": "POMMEDETERRE", "x": 0, "y": 0, "direction": "across"},
             {"answer": "XX", "x": 0, "y": 1, "direction": "across", "breaks": [1]},  # la case suivante est noire
             {"answer": "ZZ", "x": 11, "y": 0, "direction": "across", "breaks": [1]}]  # hors de la grille
    svg = render_svg(_grid(words), None, solution=True, lang="fr", embed_font=False)
    assert _lines(svg) == []
    assert separator_lines([], ["AB"]) == []
