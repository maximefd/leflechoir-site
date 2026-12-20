"use client";

import type { GridData } from "@/components/grid/grid-display";
import type { KeyboardEvent } from "react";

/**
 * La grille en SVG : cases définitions, flèches, lettres.
 *
 * Vectoriel et non composé de `<div>` : les flèches coudées se dessinent en traits, le rendu ne
 * dépend pas du navigateur, et c'est ce même dessin qui part au PDF.
 *
 * Les flèches viennent du moteur (`clues`), qui les déduit de la géométrie du layout : un mot
 * horizontal se définit depuis la case à sa gauche, un mot vertical depuis celle du dessus, et le
 * long des bords la flèche se coude. Voir `backend/engine/arrows.py`.
 */
export type Clue = {
  text: string;
  x: number;
  y: number;
  direction: "across" | "down";
  length: number | null;
  cell_x: number | null;
  cell_y: number | null;
  arrow: string | null;
  exit: "right" | "bottom" | null;
};

/**
 * Ce que la grille montre :
 * - `edition` : lettres, flèches et définitions, cases cliquables — on définit un mot qu'on voit ;
 * - `vierge` : la grille telle qu'on la résout, définitions et flèches, sans les lettres ;
 * - `solution` : les lettres seules. Ni flèche ni définition : une page de solutions sert à
 *   vérifier des lettres, le reste l'encombre.
 */
export type GridVariant = "edition" | "lettres" | "vierge" | "solution";

export const CELL = 100;
/** Trait fin à l'intérieur, trait fort autour : c'est ce qui donne l'allure imprimée. */
export const LINE = 2.2;
export const BORDER = 5;

/**
 * Couleurs fixes, et non des variables CSS : une grille de mots fléchés est un objet imprimé.
 * Elle doit avoir l'air du papier dans les deux thèmes, et le convertisseur PDF ne saurait de
 * toute façon pas résoudre un `var()`.
 */
export const PAPER = {
  cell: "#ffffff",
  /** Charte B7 (10/12/2026) : case définition grisée, traits et lettres à l'encre */
  definition: "#ecebe6",
  line: "#17150f",
  letter: "#17150f",
  /** L'écriture du joueur : un gris uni, sans grain (Patrick Hand) */
  hand: "#4d4d4d",
  arrow: "#17150f",
  /** La case en cours : le jaune vif */
  selected: "#ffc929",
  /** Le mot placé ou sélectionné : un seul jaune, partout */
  highlight: "#ffe14a",
  unknown: "#d4403a",
  /** Dans Générer : mot obligatoire en jaune, souhaité en sauge */
  must: "#ffe14a",
  wish: "#e6eee2",
};

/**
 * Le séparateur entre les mots d'une expression (« POMME|DE|TERRE ») : un trait pointillé sur le bord commun
 * des deux cases, à la place du trait plein (effacé d'abord, couleur du papier). Un seul endroit à restyler (les mêmes
 * valeurs sont reprises dans backend/grid_render.py).
 */
const SEPARATOR = {
  color: "#17150f",
  width: LINE * 1.6,
  dash: "7 7",
  inset: 4,
  gap: "#ffffff",
  gapWidth: LINE + 1,
};

/** Police des grilles : une étroite de labeur, embarquée avec l'application et dans le PDF. */
// Nom d'un seul tenant : le convertisseur PDF ne retrouvait pas une famille en deux mots,
// et retombait sur une serif large — visible seulement sur le papier.
export const GRID_FONT = "ArchivoNarrow";
/**
 * Du centre d'une case à la ligne de base d'une capitale centrée, en em : la moitié de la hauteur des capitales
 * d'Archivo Narrow (0,686). Plutôt que `dominant-baseline="central"`, que le convertisseur PDF ignore : les lettres
 * de la solution y remontaient vers le haut de leur case.
 */
export const CAP_MIDDLE = 0.343;

/** L'écriture du joueur dans les grilles à jouer : des capitales à la main, comme au crayon (ADR 0026). */
export const HAND_FONT = "PatrickHand";

/** La couleur et la graisse d'une lettre selon sa police : l'écriture du joueur est grise et d'une seule graisse. */
function inkOf(font: string | undefined): { fill: string; fontWeight: string } {
  return font === HAND_FONT ? { fill: PAPER.hand, fontWeight: "400" } : { fill: PAPER.letter, fontWeight: "700" };
}

const SOURCE_TINT: Record<string, string> = {
  must: PAPER.must,
  wish: PAPER.wish,
};

/** Profondeur de la flèche dans la case voisine, longueur et demi-largeur de sa pointe. */
const IN = 13;
const TIP = 11;
const HALF_TIP = 6;
/** Les flèches coudées longent le bord de la case suivante pour ne pas barrer sa lettre. */
const CORNER = 16;
/**
 * Ce que la flèche mord de la case définition : un court départ, pas plus. Elle en prenait 20 à 22 unités, et le
 * texte se serrait d'autant (retour de l'auteur du 07/10/2026 : des définitions écrasées sur un côté).
 */
const STEM = 8;

/** Trait et pointe d'une flèche, en coordonnées locales à la case définition. */
function arrowShape(arrow: string, halfOffset: number) {
  const edge = CELL;
  switch (arrow) {
    // La définition est à gauche du mot : on sort par la droite, tout droit
    case "droite":
      return {
        d: `M ${edge - STEM} ${halfOffset} H ${edge + IN}`,
        head: `${edge + IN + TIP},${halfOffset} ${edge + IN},${halfOffset - HALF_TIP} ${edge + IN},${halfOffset + HALF_TIP}`,
      };
    // La définition est au-dessus du mot : on sort par le bas, tout droit
    case "bas":
      return {
        d: `M ${halfOffset} ${edge - STEM} V ${edge + IN}`,
        head: `${halfOffset},${edge + IN + TIP} ${halfOffset - HALF_TIP},${edge + IN} ${halfOffset + HALF_TIP},${edge + IN}`,
      };
    // Mot collé au bord gauche : on descend le long de sa première lettre, puis on part à droite
    case "coudee_bas_droite":
      return {
        d: `M ${CORNER} ${edge - STEM} V ${edge + CORNER} H ${CORNER + 10}`,
        head: `${CORNER + 10 + TIP},${edge + CORNER} ${CORNER + 10},${edge + CORNER - HALF_TIP} ${CORNER + 10},${edge + CORNER + HALF_TIP}`,
      };
    // Mot collé au bord haut : on entre dans sa première lettre par la gauche, puis on descend
    case "coudee_droite_bas":
      return {
        d: `M ${edge - STEM} ${halfOffset} H ${edge + CORNER} V ${halfOffset + 10}`,
        head: `${edge + CORNER},${halfOffset + 10 + TIP} ${edge + CORNER - HALF_TIP},${halfOffset + 10} ${edge + CORNER + HALF_TIP},${halfOffset + 10}`,
      };
    default:
      return null;
  }
}

/**
 * Clé d'une définition : la **position** du mot et son sens, jamais son texte. Une lettre corrigée
 * à la main renomme le mot ; une clé fondée sur le texte laisserait sa définition orpheline
 * ([ADR 0012](docs/adr/0012-grille-modifiable.md)).
 */
export const clueKey = (clue: Pick<Clue, "x" | "y" | "direction">) =>
  `${clue.x}-${clue.y}-${clue.direction}`;

/**
 * Le mot mystère (#218) : un petit numéro dans les cases choisies, et une rangée de cases numérotées sous
 * la grille, que le joueur remplit. Dans le même dessin que la grille : l'écran et le PDF sont identiques.
 *
 * Le numéro va dans le coin **bas droit** : les flèches entrent dans une case par sa gauche ou par son haut,
 * jamais par là, et la lettre, centrée, n'y descend pas.
 */
const NUMBER_SIZE = CELL * 0.24;
const MYSTERY_GAP = 36;
/** Ce qui coiffe la rangée quand le mot mystère n'a pas de définition */
const MYSTERY_LABEL = "Mot mystère";
/** La définition du mot mystère, inclinée au-dessus de la rangée, trois lignes au plus (le rendu de l'API, `grid_render.py`, garde l'ancien titre). */
const MYSTERY_CLUE_SIZE = 22;
const MYSTERY_CLUE_LINE = 1.3;
const MYSTERY_CLUE_LINES = 3;
const MYSTERY_BOX = { max: 78, min: 46 };
/** Blanc entre deux mots d'un message, en largeur de case ; entre deux lignes de la rangée, en hauteur. */
const MYSTERY_WORD_GAP = 0.5;
const MYSTERY_LINE_GAP = 0.3;

/**
 * Les lignes de la définition du mot mystère pour une grille de `width` unités : découpe par mots, un mot
 * trop long est coupé net, et au-delà de trois lignes la troisième se termine par « … ».
 */
export function mysteryClueLines(clue: string, width: number): string[] {
  const maxChars = Math.max(1, Math.floor(width / (MYSTERY_CLUE_SIZE * 0.5)));
  const lines: string[] = [];
  let current = "";
  for (const word of clue.split(/\s+/).filter(Boolean)) {
    let rest = word;
    while (rest.length > maxChars) {
      if (current) {
        lines.push(current);
        current = "";
      }
      lines.push(rest.slice(0, maxChars));
      rest = rest.slice(maxChars);
    }
    if (!rest) continue;
    if (!current) current = rest;
    else if (current.length + 1 + rest.length <= maxChars) current += ` ${rest}`;
    else {
      lines.push(current);
      current = rest;
    }
  }
  if (current) lines.push(current);
  if (lines.length <= MYSTERY_CLUE_LINES) return lines;
  const kept = lines.slice(0, MYSTERY_CLUE_LINES);
  kept[MYSTERY_CLUE_LINES - 1] = `${kept[MYSTERY_CLUE_LINES - 1].slice(0, Math.max(0, maxChars - 1)).trimEnd()}…`;
  return kept;
}

type MysteryBox = { number: number; letter: string; x: number; y: number };

/**
 * La rangée du mot mystère : une case par lettre, numérotées dans l'ordre, centrée au-dessus de la grille (#220).
 * Les cases rétrécissent pour tenir sur une ligne ; en deçà d'une taille lisible, la rangée passe à la ligne,
 * de préférence entre deux mots. Coordonnées relatives au haut de la rangée.
 */
export function mysteryLayout(word: string, width: number) {
  const groups = word.split(" ").filter(Boolean);
  const total = groups.join("").length;
  const units = total + MYSTERY_WORD_GAP * Math.max(0, groups.length - 1);
  const size = Math.max(
    MYSTERY_BOX.min,
    Math.min(MYSTERY_BOX.max, width / Math.max(1, units)),
  );
  const perLine = Math.max(1, Math.floor(width / size));

  // Des lignes de lettres, chaque lettre suivie ou non d'un blanc de mot
  const lines: { letter: string; number: number; gapAfter: boolean }[][] = [[]];
  let used = 0;
  let number = 0;
  for (const group of groups) {
    const needed = (used > 0 ? MYSTERY_WORD_GAP : 0) + group.length;
    if (used > 0 && used + needed > perLine + 1e-9) {
      lines.push([]);
      used = 0;
    }
    [...group].forEach((letter, index) => {
      let line = lines[lines.length - 1];
      if (used > 0 && used + 1 > perLine + 1e-9) {
        line = [];
        lines.push(line);
        used = 0;
      }
      if (index === 0 && line.length > 0) {
        line[line.length - 1].gapAfter = true;
        used += MYSTERY_WORD_GAP;
      }
      number += 1;
      line.push({ letter, number, gapAfter: false });
      used += 1;
    });
  }

  const boxes: MysteryBox[] = [];
  lines.forEach((line, row) => {
    const lineUnits = line.reduce(
      (sum, box) => sum + 1 + (box.gapAfter ? MYSTERY_WORD_GAP : 0),
      0,
    );
    let x = (width - lineUnits * size) / 2;
    for (const box of line) {
      boxes.push({
        number: box.number,
        letter: box.letter,
        x,
        y: row * size * (1 + MYSTERY_LINE_GAP),
      });
      x += size * (1 + (box.gapAfter ? MYSTERY_WORD_GAP : 0));
    }
  });
  const rows = lines.filter((line) => line.length > 0).length;
  return {
    boxes,
    size,
    height: rows * size + Math.max(0, rows - 1) * size * MYSTERY_LINE_GAP,
  };
}

/** Les cases qu'occupe un mot : de quoi éclairer, pendant l'édition, celui que l'on définit. */
function cellsOf(clue: Clue) {
  const length = clue.length ?? clue.text.length;
  return Array.from({ length }, (_, i) => ({
    x: clue.x + (clue.direction === "across" ? i : 0),
    y: clue.y + (clue.direction === "down" ? i : 0),
  }));
}

/**
 * Les traits de séparation : `breaks` d'un mot dit entre quelles lettres passe un séparateur (indice k : entre la
 * lettre k-1 et la lettre k). On ignore, par prudence, ce qui ne tombe pas entre deux cases lettres.
 */
export function separatorLines(
  words: GridData["words"],
  letterCells: Set<string>,
) {
  const lines: { x1: number; y1: number; x2: number; y2: number }[] = [];
  const pad = SEPARATOR.inset;
  for (const word of words) {
    for (const k of word.breaks ?? []) {
      const across = word.direction === "across";
      const before = across
        ? { x: word.x + k - 1, y: word.y }
        : { x: word.x, y: word.y + k - 1 };
      const after = across
        ? { x: word.x + k, y: word.y }
        : { x: word.x, y: word.y + k };
      if (
        !letterCells.has(`${before.x}-${before.y}`) ||
        !letterCells.has(`${after.x}-${after.y}`)
      )
        continue;
      lines.push(
        across
          ? {
              x1: after.x * CELL,
              y1: after.y * CELL + pad,
              x2: after.x * CELL,
              y2: after.y * CELL + CELL - pad,
            }
          : {
              x1: after.x * CELL + pad,
              y1: after.y * CELL,
              x2: after.x * CELL + CELL - pad,
              y2: after.y * CELL,
            },
      );
    }
  }
  return lines;
}

type GridSvgProps = {
  grid: GridData & { clues?: Clue[] };
  variant?: GridVariant;
  /** Texte des définitions, par mot placé (clé « MOT-x-y-direction »). */
  definitions?: Record<string, string>;
  selectedKey?: string | null;
  onSelect?: (key: string) => void;
  /** Provenance de chaque case lettre (« must », « wish »), pour teinter la grille produite. */
  cellSources?: Record<string, string>;
  /** Définitions en gras, comme dans la plupart des magazines. */
  boldDefinitions?: boolean;
  /** Définitions en italique : une inclinaison du dessin, qui passe telle quelle dans le PDF. */
  italicDefinitions?: boolean;
  /** Mode lettres : la case en cours de correction, et le mot qu'elle traverse. */
  selectedCell?: { x: number; y: number } | null;
  onSelectCell?: (cell: { x: number; y: number }) => void;
  litCells?: string[];
  /** Classe du `<svg>` : c'est par elle qu'un écran borne la taille de la grille. */
  className?: string;
  /** Mots absents du lexique : soulignés dans la grille, pour qu'on les voie sans lire la liste. */
  unknownCells?: string[];
  /**
   * La police des lettres que la main du joueur écrit (`HAND_FONT` dans les grilles à jouer) : le
   * remplissage au crayon, quand c'est un humain qui joue. Sans elle, la police de l'imprimé.
   * La rangée du mot mystère suit : les lettres du joueur au crayon, la solution à l'imprimé.
   */
  letterFont?: string;
  /**
   * Les lettres du mot mystère écrites par le joueur, par numéro de case. Une grille à jouer donne cet objet
   * (vide au départ) : la rangée suit alors la grille remplie, jamais la solution — sinon le mot s'y lirait.
   */
  mysteryLetters?: Record<number, string>;
  /** Faux : pas de cadre extérieur, pour une grille dont on n'a pas encore tracé le contour (guide). */
  frame?: boolean;
  /** Choisir la case d'un numéro du mot mystère (éditeur, étape 3) : un clic sur le numéro, puis sur une case. */
  mysteryPick?: MysteryPick;
  /** Le fond des cases définitions, quand le style du PDF en change (gris de l'imprimé par défaut) */
  definitionFill?: string;
};

export type MysteryPick = {
  /** Le numéro en cours de déplacement, ou `null`. */
  number: number | null;
  /** Les cases qui peuvent le recevoir : même lettre, aucun autre numéro (« x-y »). */
  candidates: string[];
  onNumber: (number: number) => void;
  onCell: (cell: { x: number; y: number }) => void;
  onCancel: () => void;
};

/** Le jaune pâle des cases où un numéro peut aller */
const CANDIDATE = "#fff1a8";

/** ← → passent d'une case proposée à l'autre, dans l'ordre du document */
function moveFocus(event: KeyboardEvent<SVGElement>, selector: string) {
  const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : -1;
  const items = [...(event.currentTarget.ownerSVGElement?.querySelectorAll<SVGElement>(selector) ?? [])];
  const index = items.indexOf(event.currentTarget);
  items[(index + step + items.length) % items.length]?.focus();
  event.preventDefault();
}

export function GridSvg({
  grid,
  variant = "solution",
  definitions,
  selectedKey,
  onSelect,
  cellSources,
  boldDefinitions = true,
  italicDefinitions = false,
  selectedCell,
  onSelectCell,
  litCells,
  unknownCells,
  letterFont,
  mysteryLetters,
  className = "h-auto w-full",
  frame = true,
  mysteryPick,
  definitionFill = PAPER.definition,
}: GridSvgProps) {
  const clues = grid.clues ?? [];
  const showLetters = variant !== "vierge";
  const showClues = variant !== "solution";
  const letterMode = variant === "lettres";
  const letters = new Map(
    grid.cells
      .filter((cell) => !cell.is_black)
      .map((cell) => [`${cell.x}-${cell.y}`, cell.char]),
  );

  // Une case définition porte au plus deux définitions, et jamais deux du même côté : celle qui sort
  // par la droite occupe la moitié haute, celle qui sort par le bas la moitié basse (vérifié sur tout
  // le catalogue par backend/tests/test_arrows.py). La case se coupe donc sans arbitrage.
  const byCell = new Map<string, Clue[]>();
  for (const clue of clues) {
    if (clue.cell_x === null || clue.cell_y === null) continue;
    const key = `${clue.cell_x}-${clue.cell_y}`;
    byCell.set(key, [...(byCell.get(key) ?? []), clue]);
  }

  // Une taille commune aux définitions de la grille, comme dans les magazines : celle qu'atteignent les trois quarts
  // d'entre elles. Les plus longues seules descendent en dessous ; HALTE n'est plus énorme à côté de ses voisines.
  const clueCap = commonClueSize(
    clues.map((clue) => ({
      text: definitions?.[clueKey(clue)] ?? "",
      arrow: clue.arrow,
      half: (byCell.get(`${clue.cell_x}-${clue.cell_y}`)?.length ?? 0) > 1,
    })),
    boldDefinitions,
  );

  const selectedClue =
    clues.find((clue) => clueKey(clue) === selectedKey) ?? null;
  const lit = new Set(
    litCells ??
      (selectedClue && variant === "edition"
        ? cellsOf(selectedClue).map((cell) => `${cell.x}-${cell.y}`)
        : []),
  );
  const unknown = new Set(unknownCells ?? []);

  // Le mot mystère : les numéros des cases, et la rangée qui attend leurs lettres au-dessus de la grille (#220)
  const mystery = grid.mystery?.cells.length ? grid.mystery : null;
  const letterCells = new Set(
    grid.cells
      .filter((cell) => !cell.is_black)
      .map((cell) => `${cell.x}-${cell.y}`),
  );
  const separators = separatorLines(grid.words ?? [], letterCells);
  const broken = new Set(
    variant === "edition" || letterMode ? (mystery?.broken ?? []) : [],
  );
  const numbered = (mystery?.cells ?? [])
    .map((cell, index) => ({ ...cell, number: index + 1 }))
    .filter((cell) => letterCells.has(`${cell.x}-${cell.y}`));
  const numberedKeys = new Set(numbered.map((cell) => `${cell.x}-${cell.y}`));
  const row = mystery ? mysteryLayout(mystery.word, grid.width * CELL) : null;
  // Au-dessus de la rangée, sa définition seule ; sans définition, « Mot mystère » écrit comme une définition (choix de
  // l'auteur, 20/12/2026 : le titre en capitales est de trop quand la définition dit déjà ce qu'on cherche)
  const clueLines = mystery?.clue ? mysteryClueLines(mystery.clue, grid.width * CELL) : [MYSTERY_LABEL];
  const clueHeight = clueLines.length * MYSTERY_CLUE_SIZE * MYSTERY_CLUE_LINE;
  const rowTop = clueHeight + MYSTERY_CLUE_SIZE * 0.4;
  // La hauteur de la rangée : la grille est dessinée d'autant plus bas
  const extra = row ? MYSTERY_GAP + rowTop + row.height : 0;

  const pickable = new Set(mysteryPick?.candidates ?? []);

  const fillOf = (cell: { x: number; y: number; is_black: boolean }) => {
    // En correction des lettres, une case définition se sélectionne aussi (elle peut redevenir lettre) : elle garde son
    // gris, et un contour jaune vif la signale, pour qu'on la voie bien devenir case définition
    if (cell.is_black) return definitionFill;
    if (selectedCell && selectedCell.x === cell.x && selectedCell.y === cell.y)
      return PAPER.selected;
    if (mysteryPick?.number) {
      const moving = grid.mystery?.cells[mysteryPick.number - 1];
      if (moving && moving.x === cell.x && moving.y === cell.y) return PAPER.selected;
      if (pickable.has(`${cell.x}-${cell.y}`)) return CANDIDATE;
    }
    if (lit.has(`${cell.x}-${cell.y}`)) return PAPER.highlight;
    if (variant !== "vierge")
      return (
        SOURCE_TINT[cellSources?.[`${cell.x}-${cell.y}`] ?? ""] ?? PAPER.cell
      );
    return PAPER.cell;
  };

  return (
    <svg
      viewBox={`${-BORDER / 2} ${-BORDER / 2} ${grid.width * CELL + BORDER} ${grid.height * CELL + extra + BORDER}`}
      // Où commence la grille sous la rangée du mot mystère : le PDF n'ombre que la grille (grid-export.ts)
      data-grid-top={extra}
      className={className}
      // Une grille qu'on touche : pas de zoom au double toucher (toucher deux fois une case change de sens)
      style={
        onSelectCell || onSelect ? { touchAction: "manipulation" } : undefined
      }
      role="img"
      aria-label={
        `Grille ${grid.width} sur ${grid.height}, ${grid.words.length} mots` +
        (mystery ? `, mot mystère en ${mystery.cells.length} lettres` : "") +
        (mystery?.clue ? `, définition du mot mystère : ${mystery.clue}` : "")
      }
    >
      {/* La rangée du mot mystère, au-dessus de la grille (#220) : vide à remplir, ou écrite sur la page solution */}
      {mystery && row && (
        <g data-mystery-row="">
          {clueLines.map((line, index) => {
            const x = (grid.width * CELL) / 2;
            const y = (index + 1) * MYSTERY_CLUE_SIZE * MYSTERY_CLUE_LINE - MYSTERY_CLUE_SIZE * 0.3;
            return (
              <text
                key={`definition-${index}`}
                x={x}
                y={y}
                textAnchor="middle"
                fontSize={MYSTERY_CLUE_SIZE}
                fontWeight="400"
                fontFamily={GRID_FONT}
                fill={PAPER.letter}
                // Inclinée plutôt qu'en italique, comme les définitions : le PDF n'embarque pas d'italique, et sans
                // cela il retombait sur une serif (Times)
                transform={`translate(${x} ${y}) skewX(-9) translate(${-x} ${-y})`}
                data-mystery-clue={mystery.clue ? "" : undefined}
              >
                {line}
              </text>
            );
          })}
          {row.boxes.map((box) => {
            // Une grille à jouer : la rangée montre ce que le joueur a écrit, pas la solution
            const letter = mysteryLetters
              ? (mysteryLetters[box.number] ?? "")
              : showLetters
                ? box.letter
                : "";
            return (
              <g key={`rangee-${box.number}`} data-mystery-box={box.number}>
                <rect
                  x={box.x}
                  y={rowTop + box.y}
                  width={row.size}
                  height={row.size}
                  fill={PAPER.cell}
                  stroke={PAPER.line}
                  strokeWidth={LINE * 1.3}
                />
                <text
                  x={box.x + row.size - 5}
                  y={rowTop + box.y + row.size - 6}
                  textAnchor="end"
                  fontSize={row.size * 0.26}
                  fontWeight="700"
                  fontFamily={GRID_FONT}
                  fill={PAPER.letter}
                >
                  {box.number}
                </text>
                {letter && (
                  <text
                    data-mystery-letter=""
                    x={box.x + row.size / 2}
                    y={rowTop + box.y + row.size / 2 + row.size * 0.56 * CAP_MIDDLE}
                    textAnchor="middle"
                    fontSize={row.size * 0.56}
                    fontWeight={inkOf(mysteryLetters ? letterFont : undefined).fontWeight}
                    fontFamily={
                      mysteryLetters && letterFont ? letterFont : GRID_FONT
                    }
                    fill={inkOf(mysteryLetters ? letterFont : undefined).fill}
                  >
                    {letter}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      )}
      <g transform={extra ? `translate(0 ${extra})` : undefined}>
        {/* Trois passes : en SVG, l'ordre de dessin décide de ce qui est au-dessus, et les flèches
          débordent sur la case voisine — dessinées trop tôt, la case suivante les effacerait. */}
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
          />
        ))}
        {selectedCell && grid.cells.some((c) => c.is_black && c.x === selectedCell.x && c.y === selectedCell.y) && (
          <rect
            x={selectedCell.x * CELL + 5}
            y={selectedCell.y * CELL + 5}
            width={CELL - 10}
            height={CELL - 10}
            fill="none"
            stroke={PAPER.selected}
            strokeWidth={8}
            data-selection-definition=""
          />
        )}

        {/* Séparateurs des mots d'une expression : visibles dans toutes les vues, c'est un indice pour le joueur */}
        {separators.map((sep) => (
          <g key={`sep-${sep.x1}-${sep.y1}-${sep.x2}-${sep.y2}`}>
            <line
              x1={sep.x1}
              y1={sep.y1}
              x2={sep.x2}
              y2={sep.y2}
              stroke={SEPARATOR.gap}
              strokeWidth={SEPARATOR.gapWidth}
            />
            <line
              data-separator=""
              x1={sep.x1}
              y1={sep.y1}
              x2={sep.x2}
              y2={sep.y2}
              stroke={SEPARATOR.color}
              strokeWidth={SEPARATOR.width}
              strokeDasharray={SEPARATOR.dash}
              strokeLinecap="butt"
            />
          </g>
        ))}

        {/* Mots hors lexique : un trait sous la case, visible sans lire la liste */}
        {unknown.size > 0 &&
          grid.cells
            .filter(
              (cell) => !cell.is_black && unknown.has(`${cell.x}-${cell.y}`),
            )
            .map((cell) => (
              <line
                key={`inconnu-${cell.x}-${cell.y}`}
                x1={cell.x * CELL + 8}
                y1={cell.y * CELL + CELL - 7}
                // Le trait s'arrête avant le numéro du mot mystère, qui occupe le coin bas droit
                x2={
                  cell.x * CELL +
                  CELL -
                  (numberedKeys.has(`${cell.x}-${cell.y}`) ? 34 : 8)
                }
                y2={cell.y * CELL + CELL - 7}
                stroke={PAPER.unknown}
                strokeWidth={LINE * 1.6}
              />
            ))}

        {showLetters &&
          grid.cells
            .filter((cell) => !cell.is_black)
            .map((cell) => (
              <text
                key={`lettre-${cell.x}-${cell.y}`}
                x={cell.x * CELL + CELL / 2}
                y={cell.y * CELL + CELL / 2 + CELL * 0.56 * CAP_MIDDLE}
                textAnchor="middle"
                fontSize={CELL * 0.56}
                fontWeight={inkOf(letterFont).fontWeight}
                fontFamily={letterFont ?? GRID_FONT}
                fill={inkOf(letterFont).fill}
              >
                {letters.get(`${cell.x}-${cell.y}`)}
              </text>
            ))}

        {/* Les numéros du mot mystère, dans toutes les vues : sur la grille vierge, c'est ce que le joueur suit */}
        {numbered.map((cell) => (
          <text
            key={`mystere-${cell.number}`}
            data-mystery-number={cell.number}
            x={cell.x * CELL + CELL - 7}
            y={cell.y * CELL + CELL - 8}
            textAnchor="end"
            fontSize={NUMBER_SIZE}
            fontWeight="700"
            fontFamily={GRID_FONT}
            fill={broken.has(cell.number) ? PAPER.unknown : PAPER.letter}
          >
            {cell.number}
          </text>
        ))}

        {showClues &&
          grid.cells
            .filter((cell) => cell.is_black)
            .map((cell) => {
              const clueList = byCell.get(`${cell.x}-${cell.y}`) ?? [];
              const split = clueList.length > 1;
              const x = cell.x * CELL;
              const y = cell.y * CELL;

              return (
                <g key={`def-${cell.x}-${cell.y}`}>
                  {clueList.map((clue) => {
                    const key = clueKey(clue);
                    // Deux définitions : celle qui sort à droite occupe la moitié haute, l'autre la basse
                    const offset = split
                      ? clue.exit === "right"
                        ? CELL * 0.25
                        : CELL * 0.75
                      : CELL / 2;
                    const shape = arrowShape(clue.arrow ?? "", offset);
                    const text = definitions?.[key] ?? "";
                    const boxY =
                      split && clue.exit === "bottom" ? y + CELL / 2 : y;
                    const boxHeight = split ? CELL / 2 : CELL;

                    return (
                      <g key={key}>
                        {selectedKey === key && (
                          <rect
                            x={x}
                            y={boxY}
                            width={CELL}
                            height={boxHeight}
                            fill={PAPER.selected}
                          />
                        )}
                        {shape && (
                          <g
                            fill={PAPER.arrow}
                            stroke={PAPER.arrow}
                            transform={`translate(${x} ${y})`}
                          >
                            <path
                              d={shape.d}
                              fill="none"
                              strokeWidth={LINE * 1.3}
                              strokeLinecap="butt"
                              strokeLinejoin="miter"
                            />
                            <polygon points={shape.head} stroke="none" />
                          </g>
                        )}
                        {text && (
                          <ClueText
                            text={text}
                            x={x}
                            y={boxY}
                            height={boxHeight}
                            arrow={clue.arrow}
                            bold={boldDefinitions}
                            italic={italicDefinitions}
                            cap={clueCap}
                          />
                        )}
                        {onSelect && (
                          <rect
                            x={x}
                            y={boxY}
                            width={CELL}
                            height={boxHeight}
                            fill="transparent"
                            className="cursor-pointer"
                            data-clue={key}
                            onClick={() => onSelect(key)}
                          >
                            <title>{`Définir ${clue.text}`}</title>
                          </rect>
                        )}
                      </g>
                    );
                  })}

                  {/* La séparation des deux moitiés se trace par-dessus le fond de sélection */}
                  {split && (
                    <line
                      x1={x}
                      y1={y + CELL / 2}
                      x2={x + CELL}
                      y2={y + CELL / 2}
                      stroke={PAPER.line}
                      strokeWidth={LINE * 0.7}
                    />
                  )}
                </g>
              );
            })}

        {letterMode &&
          onSelectCell &&
          grid.cells.map((cell) => (
            <rect
              key={`clic-${cell.x}-${cell.y}`}
              x={cell.x * CELL}
              y={cell.y * CELL}
              width={CELL}
              height={CELL}
              fill="transparent"
              className={cell.is_black ? "cursor-pointer" : "cursor-text"}
              // Repère de la case : le champ de saisie s'y pose, et l'écran la garde visible (saisie-grille.tsx)
              data-cell={`${cell.x}-${cell.y}`}
              onClick={() => onSelectCell({ x: cell.x, y: cell.y })}
            />
          ))}

        {/* Le numéro du mot mystère qu'on déplace : Tab jusqu'au numéro, ← → d'une case à l'autre, Entrée */}
        {mysteryPick && (
          <g data-mystery-pick="">
            {numbered.map((cell) => (
              <rect
                key={`numero-${cell.number}`}
                role="button"
                tabIndex={0}
                aria-pressed={mysteryPick.number === cell.number}
                aria-label={`Numéro ${cell.number} : changer de case`}
                data-mystery-pick-number={cell.number}
                x={cell.x * CELL}
                y={cell.y * CELL}
                width={CELL}
                height={CELL}
                fill="transparent"
                className="cursor-pointer outline-none focus-visible:stroke-[#17150f] focus-visible:stroke-[6]"
                onClick={() => mysteryPick.onNumber(cell.number)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    mysteryPick.onNumber(cell.number);
                  }
                }}
              />
            ))}
            {mysteryPick.number !== null &&
              mysteryPick.candidates.map((key) => {
                const [x, y] = key.split("-").map(Number);
                return (
                  <rect
                    key={`case-${key}`}
                    role="button"
                    tabIndex={0}
                    aria-label={`Mettre le numéro ${mysteryPick.number} sur la case colonne ${x + 1}, ligne ${y + 1}`}
                    data-mystery-candidate={key}
                    x={x * CELL}
                    y={y * CELL}
                    width={CELL}
                    height={CELL}
                    fill="transparent"
                    className="cursor-pointer outline-none focus-visible:stroke-[#17150f] focus-visible:stroke-[6]"
                    onClick={() => mysteryPick.onCell({ x, y })}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        mysteryPick.onCell({ x, y });
                      } else if (event.key === "Escape") mysteryPick.onCancel();
                      else if (event.key.startsWith("Arrow")) moveFocus(event, "[data-mystery-candidate]");
                    }}
                  />
                );
              })}
          </g>
        )}

        {/* Le cadre extérieur par-dessus tout : c'est lui qui ferme la grille */}
        {frame && (
          <rect
            x={0}
            y={0}
            width={grid.width * CELL}
            height={grid.height * CELL}
            fill="none"
            stroke={PAPER.line}
            strokeWidth={BORDER}
          />
        )}
      </g>
    </svg>
  );
}

/**
 * Largeur de chaque signe d'Archivo Narrow, en em, lue dans les fichiers de police embarqués (table `hmtx`, graisses
 * 700 et 500). Le PDF embarque ces mêmes fichiers : la coupe calculée ici est celle du papier, au point près.
 *
 * Avant (jusqu'au 15/12/2026), une largeur **moyenne** par lettre (0,53 em) : un mot plein de M, comme ABONDAMMENT,
 * sortait de sa case, et la borne de prudence pour les mots longs (0,68 em) rapetissait toute la définition.
 */
const METRICS: Record<"bold" | "regular", Record<string, number>> = {"bold": {"A": 0.592, "B": 0.592, "C": 0.592, "D": 0.592, "E": 0.547, "F": 0.501, "G": 0.638, "H": 0.592, "I": 0.228, "J": 0.456, "K": 0.592, "L": 0.501, "M": 0.683, "N": 0.592, "O": 0.638, "P": 0.547, "Q": 0.638, "R": 0.592, "S": 0.547, "T": 0.501, "U": 0.592, "V": 0.547, "W": 0.774, "X": 0.547, "Y": 0.547, "Z": 0.501, "À": 0.592, "Â": 0.592, "Ä": 0.592, "Ç": 0.592, "É": 0.547, "È": 0.547, "Ê": 0.547, "Ë": 0.547, "Î": 0.228, "Ï": 0.228, "Ô": 0.638, "Ö": 0.638, "Ù": 0.592, "Û": 0.592, "Ü": 0.592, "Ÿ": 0.547, "Œ": 0.82, "Æ": 0.82, "0": 0.456, "1": 0.456, "2": 0.456, "3": 0.456, "4": 0.456, "5": 0.456, "6": 0.456, "7": 0.456, "8": 0.456, "9": 0.456, " ": 0.228, "'": 0.195, "’": 0.228, "-": 0.273, ".": 0.228, ",": 0.228, ";": 0.273, ":": 0.273, "!": 0.273, "?": 0.501, "«": 0.456, "»": 0.456, "(": 0.273, ")": 0.273, "/": 0.228, "&": 0.592, "…": 0.82}, "regular": {"A": 0.561, "B": 0.561, "C": 0.592, "D": 0.592, "E": 0.547, "F": 0.501, "G": 0.638, "H": 0.592, "I": 0.228, "J": 0.425, "K": 0.561, "L": 0.47, "M": 0.683, "N": 0.592, "O": 0.638, "P": 0.547, "Q": 0.638, "R": 0.592, "S": 0.547, "T": 0.501, "U": 0.592, "V": 0.547, "W": 0.774, "X": 0.547, "Y": 0.547, "Z": 0.501, "À": 0.561, "Â": 0.561, "Ä": 0.561, "Ç": 0.592, "É": 0.547, "È": 0.547, "Ê": 0.547, "Ë": 0.547, "Î": 0.228, "Ï": 0.228, "Ô": 0.638, "Ö": 0.638, "Ù": 0.592, "Û": 0.592, "Ü": 0.592, "Ÿ": 0.547, "Œ": 0.82, "Æ": 0.82, "0": 0.456, "1": 0.456, "2": 0.456, "3": 0.456, "4": 0.456, "5": 0.456, "6": 0.456, "7": 0.456, "8": 0.456, "9": 0.456, " ": 0.228, "'": 0.169, "’": 0.197, "-": 0.273, ".": 0.228, ",": 0.228, ";": 0.242, ":": 0.242, "!": 0.242, "?": 0.47, "«": 0.456, "»": 0.456, "(": 0.273, ")": 0.273, "/": 0.228, "&": 0.561, "…": 0.82}};
/** Un signe absent de la table (rare) compte pour une lettre large */
const FALLBACK_WIDTH = 0.6;

export function textWidth(text: string, fontSize: number, bold = true) {
  const table = METRICS[bold ? "bold" : "regular"];
  let width = 0;
  for (const char of text) width += table[char] ?? FALLBACK_WIDTH;
  return width * fontSize;
}

/** Comme dans les magazines : capitales accentuées. La saisie de l'auteur, elle, reste telle quelle. */
export const printedCase = (text: string) => text.toLocaleUpperCase("fr");

const VOWELS = new Set([..."AEIOUYÀÂÄÉÈÊËÎÏÔÖÙÛÜŸŒÆ"]);
/** Les consonnes qui ne se séparent pas : on coupe avant elles (MÉ-THODE, CA-BLE), jamais entre */
const INSEPARABLE = new Set(["BL", "BR", "CH", "CL", "CR", "DR", "FL", "FR", "GL", "GR", "GN", "PH", "PL", "PR", "TH", "TR", "VR", "QU", "GU"]);

/**
 * Où couper un mot en fin de ligne, à la syllabe : avant une consonne suivie d'une voyelle (MÉTHO-DIQUE), entre deux
 * consonnes (ABONDAM-MENT), jamais au milieu d'une paire inséparable. Trois lettres au moins de chaque côté.
 */
export function syllableBreaks(word: string): number[] {
  const letters = [...word];
  const vowel = (i: number) => VOWELS.has(letters[i]);
  const consonant = (i: number) => /\p{L}/u.test(letters[i] ?? "") && !vowel(i);
  const pair = (i: number) => INSEPARABLE.has((letters[i] ?? "") + (letters[i + 1] ?? ""));
  const breaks: number[] = [];
  for (let i = 3; i <= letters.length - 3; i++) {
    if (vowel(i - 1) && consonant(i) && (vowel(i + 1) || (consonant(i + 1) && pair(i)))) breaks.push(i);
    else if (consonant(i - 1) && consonant(i) && !pair(i - 1) && !(consonant(i + 1) && pair(i))) breaks.push(i);
    else if (consonant(i - 2) && consonant(i - 1) && consonant(i) && pair(i)) breaks.push(i);
  }
  return breaks;
}

/** Tailles de définition, en unités de case (CELL = 100) : la taille visée, et le plancher de lisibilité */
const CLUE_SIZE = { half: { nominal: 15, floor: 9.5 }, full: { nominal: 17, floor: 10.5 } };
/** Sans couper de mot, une définition au-dessus de cette taille reste lisible : on ne la coupe pas */
const COMFORTABLE = { half: 12.5, full: 13.5 };
const PADDING = 5;
const LEADING = 1.04;

/**
 * Découpe une définition en lignes qui entrent dans sa case, et dit si elle déborde.
 *
 * - les largeurs sont mesurées (`textWidth`), et chaque ligne est centrée par son propre calcul : le PDF n'a plus à
 *   deviner ;
 * - la place réservée dépend de la flèche : celle qui descend mord le bas de la case, les autres le côté droit ;
 * - un mot trop long se coupe à la syllabe, avec un trait d'union, **seulement** si le texte deviendrait petit
 *   autrement, et une seule fois par définition (choix de l'auteur, 15/12/2026) ;
 * - `cap` borne la taille : c'est la taille commune de la grille (`commonClueSize`).
 *
 * `overflow` est dit à l'auteur pendant qu'il écrit : une définition rognée à l'impression sans prévenir serait le
 * pire des silences.
 */
export function wrapDefinition(text: string, arrow: string | null, half: boolean, bold = true, cap = Infinity) {
  // La flèche qui descend ne mord la case que sur son court départ (STEM) ; dans une demi-case, elle part d'un bord
  // et le texte centré l'évite : on lui laisse moins
  const reserved = { left: 0, right: 0, bottom: 0 };
  if (arrow === "bas" || arrow === "coudee_bas_droite") reserved.bottom = half ? 5 : STEM + 1;
  else reserved.right = STEM + 1;

  const height = half ? CELL / 2 : CELL;
  const usable = CELL - reserved.left - reserved.right - PADDING * 2;
  const words = printedCase(text).split(" ").filter(Boolean);
  const width = (line: string, size: number) => textWidth(line, size, bold);

  /** Les lignes à une taille et une largeur données ; `null` si un mot n'y tient pas */
  const wrap = (size: number, limit: number, hyphenate: boolean): string[] | null => {
    const lines: string[] = [];
    const queue = [...words];
    let current = "";
    let cut = false;
    while (queue.length) {
      const word = queue.shift()!;
      const candidate = current ? `${current} ${word}` : word;
      if (width(candidate, size) <= limit) {
        current = candidate;
        continue;
      }
      if (current) {
        lines.push(current);
        current = "";
        queue.unshift(word);
        continue;
      }
      if (!hyphenate || cut) return null;
      const letters = [...word];
      const at = syllableBreaks(word)
        .reverse()
        .find((i) => width(letters.slice(0, i).join("") + "-", size) <= limit);
      if (at === undefined) return null;
      lines.push(letters.slice(0, at).join("") + "-");
      queue.unshift(letters.slice(at).join(""));
      cut = true;
    }
    if (current) lines.push(current);
    return lines;
  };

  /** Coupe **équilibrée** : à nombre de lignes égal, on resserre pour éviter l'orpheline (« IL DONNE / LA CADENCE ») */
  const balanced = (size: number, hyphenate: boolean) => {
    let best = wrap(size, usable, hyphenate);
    if (!best) return null;
    for (let limit = usable - 2; limit > usable / 2; limit -= 2) {
      const candidate = wrap(size, limit, hyphenate);
      if (!candidate || candidate.length > best.length) break;
      best = candidate;
    }
    return best;
  };

  /**
   * Au-delà de trois lignes dans une demi-case (cinq dans une case), une définition n'est plus lisible dans une
   * grille, même si elle y tient géométriquement.
   */
  const maxLines = (size: number) =>
    Math.min(half ? 3 : 5, Math.floor((height - reserved.bottom - (half ? 3 : 6)) / (size * LEADING)));

  const { nominal, floor } = CLUE_SIZE[half ? "half" : "full"];
  const sizes: number[] = [];
  for (let size = Math.max(floor, Math.min(nominal, cap)); size >= floor - 1e-9; size -= 0.5) sizes.push(size);

  // La plus grande taille où la définition tient sans couper de mot ; puis, si elle devient petite, une taille
  // nettement plus grande en coupant un mot à la syllabe
  let pick: { size: number; lines: string[] } | null = null;
  for (const size of sizes) {
    const lines = balanced(size, false);
    if (lines && lines.length <= maxLines(size)) {
      pick = { size, lines };
      break;
    }
  }
  if (!pick || pick.size < COMFORTABLE[half ? "half" : "full"]) {
    for (const size of sizes) {
      if (pick && size < pick.size + 1) break;
      const lines = balanced(size, true);
      if (lines && lines.length <= maxLines(size)) {
        pick = { size, lines };
        break;
      }
    }
  }
  const overflow = !pick;
  if (!pick) {
    const lines = balanced(floor, true) ?? [printedCase(text)];
    pick = { size: floor, lines: lines.slice(0, maxLines(floor)) };
  }
  return { lines: pick.lines, overflow, fontSize: pick.size, lineHeight: pick.size * LEADING, reserved, usable };
}

/**
 * La taille commune des définitions d'une grille, par sorte de case : celle qu'atteignent les trois quarts des
 * définitions. Une définition plus courte s'y aligne ; une plus longue garde sa taille, plus petite.
 */
export function commonClueSize(
  clues: { text: string; arrow: string | null; half: boolean }[],
  bold = true,
): { half: number; full: number } {
  const sizes = { half: [] as number[], full: [] as number[] };
  for (const clue of clues) {
    if (clue.text.trim()) sizes[clue.half ? "half" : "full"].push(wrapDefinition(clue.text, clue.arrow, clue.half, bold).fontSize);
  }
  const quartile = (list: number[]) =>
    list.length ? [...list].sort((a, b) => a - b)[Math.floor(list.length / 4)] : Infinity;
  const half = quartile(sizes.half);
  // Une case entière n'écrit jamais plus petit qu'une demi-case
  return { half, full: Math.max(quartile(sizes.full), Number.isFinite(half) ? half + 1 : Infinity) };
}

function ClueText({
  text,
  x,
  y,
  height,
  arrow,
  bold,
  italic,
  cap,
}: {
  text: string;
  x: number;
  y: number;
  height: number;
  arrow: string | null;
  bold: boolean;
  italic: boolean;
  cap: { half: number; full: number };
}) {
  const half = height <= CELL / 2;
  const { lines: shown, fontSize, lineHeight, reserved, usable } = wrapDefinition(
    text,
    arrow,
    half,
    bold,
    half ? cap.half : cap.full,
  );

  const centerX = x + reserved.left + PADDING + usable / 2;
  const centerY = y + (height - reserved.bottom) / 2;
  // Des capitales : le centre optique d'une ligne est à mi-hauteur des capitales, au-dessus de la ligne de base
  const startY = centerY - ((shown.length - 1) * lineHeight) / 2 + fontSize * CAP_MIDDLE;

  return (
    <text
      fill={PAPER.letter}
      fontSize={fontSize}
      fontWeight={bold ? 700 : 400}
      fontFamily={GRID_FONT}
      /*
        Une inclinaison plutôt qu'une police italique : le PDF embarque la police du dessin, et une
        troisième graisse à charger pour un réglage de style ne vaut pas son poids. Inclinée autour du
        centre du texte, la définition reste dans sa case.
      */
      transform={
        italic
          ? `translate(${centerX} ${centerY}) skewX(-9) translate(${-centerX} ${-centerY})`
          : undefined
      }
    >
      {/* Chaque ligne centrée par sa largeur mesurée (ancre « start ») : le PDF n'a plus à recentrer à sa façon */}
      {shown.map((line, index) => (
        <tspan key={line + index} x={centerX - textWidth(line, fontSize, bold) / 2} y={startY + index * lineHeight}>
          {line}
        </tspan>
      ))}
    </text>
  );
}
