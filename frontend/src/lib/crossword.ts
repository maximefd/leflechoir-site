/**
 * Les mots croisés (ADR 0039) : numérotation des lignes et des colonnes, et définitions rangées comme dans un
 * journal, « Horizontalement » par ligne, « Verticalement » par colonne.
 *
 * Module pur : pas de React, pas d'appel réseau. Les mots viennent du serveur (`grid.words`, une suite d'au moins
 * deux cases non noires) ; les définitions gardent la clé de toutes les grilles, `x-y-direction` (case de départ).
 */

export type CrosswordDirection = "across" | "down";

/** Ce qu'il faut d'un mot placé : sa case de départ, son sens, son texte (troué de « ? » s'il est inachevé). */
export type CrosswordWordInput = {
  text: string;
  x: number;
  y: number;
  direction: CrosswordDirection;
  length?: number;
};

export type CrosswordEntry = {
  /** Clé de la définition : `x-y-direction`, la même que pour les mots fléchés. */
  key: string;
  text: string;
  x: number;
  y: number;
  direction: CrosswordDirection;
  length: number;
};

/** Une ligne (horizontalement) ou une colonne (verticalement) qui porte au moins un mot. */
export type CrosswordLine = {
  direction: CrosswordDirection;
  /** Rang de la ligne ou de la colonne, à partir de 0 (y pour une ligne, x pour une colonne). */
  index: number;
  /** « I », « II »… pour une ligne ; « 1 », « 2 »… pour une colonne. */
  label: string;
  /** Les mots dans l'ordre de lecture : de gauche à droite, ou de haut en bas. */
  entries: CrosswordEntry[];
};

const ROMAN: [number, string][] = [
  [1000, "M"],
  [900, "CM"],
  [500, "D"],
  [400, "CD"],
  [100, "C"],
  [90, "XC"],
  [50, "L"],
  [40, "XL"],
  [10, "X"],
  [9, "IX"],
  [5, "V"],
  [4, "IV"],
  [1, "I"],
];

/** 1 → « I », 14 → « XIV ». Un nombre inférieur à 1 donne une chaîne vide. */
export function toRoman(value: number): string {
  let rest = Math.floor(value);
  let out = "";
  for (const [amount, symbol] of ROMAN) {
    while (rest >= amount) {
      out += symbol;
      rest -= amount;
    }
  }
  return out;
}

/** L'étiquette d'une ligne (chiffres romains) ou d'une colonne (chiffres arabes), à partir d'un rang compté de 0. */
export const rowLabel = (y: number) => toRoman(y + 1);
export const columnLabel = (x: number) => String(x + 1);

export const crosswordKey = (word: Pick<CrosswordWordInput, "x" | "y" | "direction">) =>
  `${word.x}-${word.y}-${word.direction}`;

const lengthOf = (word: CrosswordWordInput) => word.length ?? word.text.length;

/** Les mots, dans l'ordre d'un journal : horizontaux ligne par ligne, puis verticaux colonne par colonne. */
export function crosswordEntries(words: readonly CrosswordWordInput[]): CrosswordEntry[] {
  const toEntry = (word: CrosswordWordInput): CrosswordEntry => ({
    key: crosswordKey(word),
    text: word.text,
    x: word.x,
    y: word.y,
    direction: word.direction,
    length: lengthOf(word),
  });
  const across = words.filter((word) => word.direction === "across").sort((a, b) => a.y - b.y || a.x - b.x);
  const down = words.filter((word) => word.direction === "down").sort((a, b) => a.x - b.x || a.y - b.y);
  return [...across, ...down].map(toEntry);
}

/** Les définitions regroupées : une entrée par ligne (ou colonne) qui porte au moins un mot. */
export function crosswordLines(words: readonly CrosswordWordInput[]): {
  across: CrosswordLine[];
  down: CrosswordLine[];
} {
  const across = new Map<number, CrosswordEntry[]>();
  const down = new Map<number, CrosswordEntry[]>();
  for (const entry of crosswordEntries(words)) {
    const groups = entry.direction === "across" ? across : down;
    const index = entry.direction === "across" ? entry.y : entry.x;
    groups.set(index, [...(groups.get(index) ?? []), entry]);
  }
  const toLines = (groups: Map<number, CrosswordEntry[]>, direction: CrosswordDirection) =>
    [...groups.entries()]
      .sort(([a], [b]) => a - b)
      .map(([index, entries]) => ({
        direction,
        index,
        label: direction === "across" ? rowLabel(index) : columnLabel(index),
        entries,
      }));
  return { across: toLines(across, "across"), down: toLines(down, "down") };
}

/** Une définition écrite (non vide une fois les blancs retirés). */
const written = (definitions: Record<string, string>, key: string) => Boolean(definitions[key]?.trim());

/** Les mots qui n'ont pas encore de définition, dans l'ordre du journal. */
export function wordsWithoutDefinition(
  words: readonly CrosswordWordInput[],
  definitions: Record<string, string>,
): CrosswordEntry[] {
  return crosswordEntries(words).filter((entry) => !written(definitions, entry.key));
}

/** Où trouver un mot dans les définitions : « ligne II » en horizontal, « colonne 3 » en vertical. */
export function whereIs(entry: Pick<CrosswordEntry, "x" | "y" | "direction">): string {
  return entry.direction === "across" ? `ligne ${rowLabel(entry.y)}` : `colonne ${columnLabel(entry.x)}`;
}

/** Ce que l'imprimé met pour un mot dont la définition manque : la place reste visible, le décompte juste. */
export const MISSING_DEFINITION = "…";
/** Entre deux définitions d'une même ligne, à l'impression. */
export const DEFINITION_SEPARATOR = " – ";

/** Le texte imprimé d'une ligne : ses définitions à la suite, séparées par « – ». */
export function lineText(line: CrosswordLine, definitions: Record<string, string>): string {
  return line.entries
    .map((entry) => (written(definitions, entry.key) ? definitions[entry.key].trim() : MISSING_DEFINITION))
    .join(DEFINITION_SEPARATOR);
}

/** Les cases d'un mot, en clés `x-y` (surbrillance du mot choisi). */
export function cellsOfEntry(entry: Pick<CrosswordEntry, "x" | "y" | "direction" | "length">): string[] {
  return Array.from({ length: entry.length }, (_, i) =>
    entry.direction === "across" ? `${entry.x + i}-${entry.y}` : `${entry.x}-${entry.y + i}`,
  );
}
