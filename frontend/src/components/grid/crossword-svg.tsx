"use client";

import { BORDER, CAP_MIDDLE, CELL, GRID_FONT, LINE, PAPER, type GridVariant } from "@/components/grid/grid-svg";
import type { GridData } from "@/components/grid/grid-display";
import { columnLabel, rowLabel } from "@/lib/crossword";

/**
 * La grille de mots croisés en SVG (ADR 0039) : cases noires pleines, lettres, et la numérotation des journaux,
 * chiffres romains à gauche pour les lignes, chiffres arabes en haut pour les colonnes.
 *
 * Séparée de `GridSvg`, qui est tout entière bâtie autour des cases définitions et de leurs flèches. Elle en garde
 * les dimensions, les couleurs de papier et la police : l'écran et le PDF se ressemblent d'un genre à l'autre. Les
 * cases restent à `x * CELL`, `y * CELL` (la marge des étiquettes est une translation) : les tests et le champ de
 * saisie les retrouvent comme dans la grille fléchée.
 */

/** La place des étiquettes, à gauche et en haut de la grille. */
const LABEL = 64;
const LABEL_SIZE = CELL * 0.34;

const BLACK = "#17150f";

type CrosswordSvgProps = {
  grid: Pick<GridData, "width" | "height" | "cells" | "words">;
  /** `edition` et `lettres` : lettres et cases cliquables ; `solution` : les lettres ; `vierge` : rien d'écrit. */
  variant?: GridVariant;
  /** La case du curseur, et les cases du mot en cours. */
  selectedCell?: { x: number; y: number } | null;
  litCells?: string[];
  /** Mots absents du lexique : soulignés, comme dans la grille fléchée. */
  unknownCells?: string[];
  onSelectCell?: (cell: { x: number; y: number }) => void;
  /** Faux : sans la numérotation des lignes et des colonnes (vignette). */
  labels?: boolean;
  className?: string;
};

export function CrosswordSvg({
  grid,
  variant = "solution",
  selectedCell,
  litCells,
  unknownCells,
  onSelectCell,
  labels = true,
  className = "h-auto w-full",
}: CrosswordSvgProps) {
  const showLetters = variant !== "vierge";
  const lit = new Set(litCells ?? []);
  const unknown = new Set(unknownCells ?? []);
  const margin = labels ? LABEL : 0;
  const width = grid.width * CELL;
  const height = grid.height * CELL;

  const fillOf = (cell: { x: number; y: number; is_black: boolean }) => {
    // Une case noire reste noire, même sélectionnée (un contour jaune la signale) : on la voit devenir noire
    if (cell.is_black) return BLACK;
    if (selectedCell && selectedCell.x === cell.x && selectedCell.y === cell.y) return PAPER.selected;
    if (lit.has(`${cell.x}-${cell.y}`)) return PAPER.highlight;
    return PAPER.cell;
  };

  return (
    <svg
      viewBox={`${-margin - BORDER / 2} ${-margin - BORDER / 2} ${width + margin + BORDER} ${height + margin + BORDER}`}
      className={className}
      style={onSelectCell ? { touchAction: "manipulation" } : undefined}
      role="img"
      aria-label={`Grille de mots croisés ${grid.width} sur ${grid.height}, ${grid.words.length} mots`}
      data-crossword=""
    >
      {labels && (
        <g data-crossword-labels="" fontFamily={GRID_FONT} fontWeight="700" fontSize={LABEL_SIZE} fill={PAPER.letter}>
          {Array.from({ length: grid.width }, (_, x) => (
            <text
              key={`colonne-${x}`}
              data-column-label={columnLabel(x)}
              x={x * CELL + CELL / 2}
              y={-LABEL / 2 + LABEL_SIZE * CAP_MIDDLE}
              textAnchor="middle"
            >
              {columnLabel(x)}
            </text>
          ))}
          {Array.from({ length: grid.height }, (_, y) => (
            <text
              key={`ligne-${y}`}
              data-row-label={rowLabel(y)}
              x={-LABEL / 2}
              // Un « XVIII » tient dans la marge : la police se resserre au-delà de trois signes
              y={y * CELL + CELL / 2 + LABEL_SIZE * Math.min(1, 3 / rowLabel(y).length) * CAP_MIDDLE}
              textAnchor="middle"
              fontSize={rowLabel(y).length > 3 ? LABEL_SIZE * (3 / rowLabel(y).length) : undefined}
            >
              {rowLabel(y)}
            </text>
          ))}
        </g>
      )}

      {grid.cells.map((cell) => (
        <rect
          key={`case-${cell.x}-${cell.y}`}
          x={cell.x * CELL}
          y={cell.y * CELL}
          width={CELL}
          height={CELL}
          fill={fillOf(cell)}
          stroke={PAPER.line}
          strokeWidth={LINE}
          data-black={cell.is_black ? "" : undefined}
        />
      ))}
      {/* La case noire sélectionnée : un contour jaune vif, pour la retrouver et la remettre en blanche */}
      {selectedCell && grid.cells.some((c) => c.is_black && c.x === selectedCell.x && c.y === selectedCell.y) && (
        <rect
          x={selectedCell.x * CELL + 5}
          y={selectedCell.y * CELL + 5}
          width={CELL - 10}
          height={CELL - 10}
          fill="none"
          stroke={PAPER.selected}
          strokeWidth={8}
          data-selection-noire=""
        />
      )}

      {unknown.size > 0 &&
        grid.cells
          .filter((cell) => !cell.is_black && unknown.has(`${cell.x}-${cell.y}`))
          .map((cell) => (
            <line
              key={`inconnu-${cell.x}-${cell.y}`}
              x1={cell.x * CELL + 8}
              y1={cell.y * CELL + CELL - 7}
              x2={cell.x * CELL + CELL - 8}
              y2={cell.y * CELL + CELL - 7}
              stroke={PAPER.unknown}
              strokeWidth={LINE * 1.6}
            />
          ))}

      {showLetters &&
        grid.cells
          .filter((cell) => !cell.is_black && cell.char)
          .map((cell) => (
            <text
              key={`lettre-${cell.x}-${cell.y}`}
              x={cell.x * CELL + CELL / 2}
              y={cell.y * CELL + CELL / 2 + CELL * 0.56 * CAP_MIDDLE}
              textAnchor="middle"
              fontSize={CELL * 0.56}
              fontWeight="700"
              fontFamily={GRID_FONT}
              fill={PAPER.letter}
            >
              {cell.char}
            </text>
          ))}

      {onSelectCell &&
        grid.cells.map((cell) => (
          <rect
            key={`clic-${cell.x}-${cell.y}`}
            x={cell.x * CELL}
            y={cell.y * CELL}
            width={CELL}
            height={CELL}
            fill="transparent"
            className={cell.is_black ? "cursor-pointer" : "cursor-text"}
            // Repère de la case : le champ de saisie s'y pose (saisie-grille.tsx)
            data-cell={`${cell.x}-${cell.y}`}
            onClick={() => onSelectCell({ x: cell.x, y: cell.y })}
          />
        ))}

      <rect x={0} y={0} width={width} height={height} fill="none" stroke={PAPER.line} strokeWidth={BORDER} />
    </svg>
  );
}
