import type { Clue } from "@/components/grid/grid-svg";

export type Cell = { x: number; y: number; char: string; is_black: boolean };

export type PlacedWord = {
  text: string;
  x: number;
  y: number;
  direction: "across" | "down";
  /** « must », « wish », « common » — ou « manuel » quand l'auteur l'a corrigé lui-même */
  source: string;
  /** Longueur de l'emplacement : le texte peut être troué, elle ne bouge pas. */
  length?: number;
  /** Faux si l'auteur a effacé des lettres : « P?RTE » est un mot en cours, pas un mot inconnu. */
  complete?: boolean;
  /** Connu du lexique ou d'un dictionnaire de l'auteur ; `null` tant que le mot est inachevé. */
  in_lexicon?: boolean | null;
  /** Séparateurs d'une expression (« POMME DE TERRE ») : l'indice k (1 à longueur-1) tombe entre les lettres k-1 et k. */
  breaks?: number[];
};

/**
 * Le mot mystère (#218) : la case n° i + 1 porte la i-ième lettre du mot. Une espace sépare les mots d'un
 * message (« JOYEUX NOEL ») : la rangée de cases au-dessus de la grille y laisse un blanc.
 */
export type Mystery = {
  word: string;
  seed: number | null;
  cells: { x: number; y: number }[];
  /** Numéros dont la case a perdu sa lettre, faute d'autre case pour eux (éditeur seulement). */
  broken?: number[];
  /** La définition du mot mystère, écrite par l'auteur (120 caractères au plus) ; absente quand il n'y en a pas. */
  clue?: string | null;
};

export type GridData = {
  width: number;
  height: number;
  layout: string;
  seed: number | null;
  cells: Cell[];
  words: PlacedWord[];
  fill_ratio: number;
  wish_ratio: number;
  must_words: string[];
  /** Où va la définition de chaque mot et par où part sa flèche (#26) */
  clues?: Clue[];
  /** D'où vient la forme de la grille (#210) : une mise en page du catalogue, ou dessinée sur mesure. */
  geometry?: "catalogue" | "sur_mesure";
  mystery?: Mystery | null;
  /** Le genre de la grille (ADR 0039) : absent = mots fléchés, toutes les grilles d'avant. */
  type?: "arrowword" | "crossword";
};
