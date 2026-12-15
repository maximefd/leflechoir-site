"""La définition du mot mystère dans le fichier de grille public et dans son dessin (SVG)."""
import grid_file
import pytest
from grid_render import MYSTERY_CLUE_MAX_LINES, mystery_clue_lines, render_svg

ROWS = ["#AS..", "SEL..", "#....", "#....", "#...."]
WORDS = [{"answer": "AS", "x": 1, "y": 0, "direction": "across"},
         {"answer": "SEL", "x": 0, "y": 1, "direction": "across"}]
CELLS = [{"x": 2, "y": 0}, {"x": 1, "y": 1}, {"x": 2, "y": 1}]


def file_with(clue):
    mystery = {"word": "SEL", "cells": CELLS}
    if clue is not None:
        mystery["clue"] = clue
    return {"format": "flechoir.grid", "version": 1, "lang": "fr", "rows": ROWS, "words": WORDS, "mystery": mystery}


def read(clue):
    data = grid_file.GridFileIn.model_validate(file_with(clue))
    grid, problems = grid_file.read(data)
    assert grid is not None, problems
    return grid


def test_the_grid_file_reads_and_writes_the_mystery_clue():
    assert read("  Il assaisonne ")["mystery"]["clue"] == "Il assaisonne"
    assert "clue" not in read(None)["mystery"]


def test_the_grid_file_refuses_an_empty_or_too_long_mystery_clue():
    for clue in ("", "   ", "x" * 121):
        try:
            grid_file.GridFileIn.model_validate(file_with(clue))
        except ValueError:
            continue
        raise AssertionError(f"définition acceptée à tort : {clue!r}")


def svg(grid):
    return render_svg(grid, None, solution=False, lang="fr", embed_font=False)


def test_the_svg_writes_the_clue_in_italics_under_the_mystery_title():
    with_clue = svg(read("Il assaisonne"))
    assert 'font-style="italic"' in with_clue and ">Il assaisonne</text>" in with_clue
    # Le texte est échappé (le fichier public refuse « < », mais le dessin ne s'y fie pas)
    grid = read("Il assaisonne")
    grid["mystery"]["clue"] = "Il <assaisonne> & pique"
    assert "Il &lt;assaisonne&gt; &amp; pique" in svg(grid)
    assert "font-style" not in svg(read(None))


def test_the_clue_pushes_the_grid_down_by_its_height():
    height = lambda text: float(text.split('viewBox="')[1].split('"')[0].split()[3])  # noqa: E731
    assert height(svg(read("Il assaisonne"))) - height(svg(read(None))) == pytest.approx(22 * 1.3)


def test_the_clue_is_cut_into_at_most_three_lines_ending_with_an_ellipsis():
    width = 5 * 100  # une grille de 5 cases
    assert mystery_clue_lines("", width) == []
    assert mystery_clue_lines("Il assaisonne", width) == ["Il assaisonne"]
    lines = mystery_clue_lines("mot " * 60, width)
    assert len(lines) == MYSTERY_CLUE_MAX_LINES and lines[-1].endswith("…")
    assert all(len(line) <= width // 11 for line in lines)
    assert [len(line) for line in mystery_clue_lines("x" * 30, 11 * 10)] == [10, 10, 10]
