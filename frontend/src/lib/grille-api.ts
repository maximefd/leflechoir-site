import { strFromU8, strToU8, unzlibSync, zlibSync } from "fflate";
import { wordProblem } from "@/lib/mots-saisis";
import { buildMiniGrid } from "@/lib/mini-grid";
import { tailleNommee } from "@/lib/tailles";
import type { MiniGridSpec } from "@/lib/mini-grid";

/**
 * Les grilles de l'API ouverte sur le site (ADR 0032) : on ne les stocke pas, elles voyagent dans le lien.
 *
 * - `/grille#g=…` : une grille entière (le fichier de grille de l'API, compressé en zlib puis en base64 d'adresse),
 *   après le « # » : le navigateur ne l'envoie jamais au serveur. La page la fait jouer, imprimer, ou l'enregistre
 *   dans un compte (« Mes grilles ») pour la retoucher.
 * - `/creer?lang=…&taille=…&mots=…&mystere=…&niveau=…` : le lien préparé qu'une IA écrit sans outil. On le lit avec
 *   tolérance : une IA oublie parfois un « & » (essai du 27/10/2026, docs/API-BESOINS.md).
 */

/** Le lien de la grille ouverte, gardé le temps de l'onglet (dans le navigateur seul) : il survit au détour par la
 * connexion */
export const GRILLE_LINK_KEY = "terminator:grille-api";

export type GridFileWord = {
  answer: string;
  x: number;
  y: number;
  direction: "across" | "down";
  source?: string;
  clue?: string | null;
  /** Le mot tel qu'on l'écrit (« pomme de terre »), quand il diffère de la réponse en capitales. */
  display?: string;
  /** Séparateurs d'une expression : l'indice k tombe entre les lettres k-1 et k de la réponse. */
  breaks?: number[];
};

export type GridFile = {
  format?: string;
  version?: number;
  type?: string;
  lang: string;
  level?: string;
  seed?: number | null;
  rows: string[];
  words: GridFileWord[];
  mystery?: { word: string; cells: { x: number; y: number }[]; clue?: string };
  /** Facultatif : le nom dont la personne a signé sa grille */
  author?: string;
};

function fromBase64Url(text: string): Uint8Array {
  const padded = text.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (text.length % 4)) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

/** Les paramètres du fragment d'adresse (« #mode=jouer&g=… »). */
export function fragmentParams(hash: string): URLSearchParams {
  return new URLSearchParams(hash.replace(/^#/, ""));
}

/** Un lien qui ne contient pas une grille lisible : tronqué, recopié de travers, ou écrit à la main de travers. */
export class GridLinkError extends Error {
  constructor(message = "Ce lien ne contient pas une grille lisible.") {
    super(message);
    this.name = "GridLinkError";
  }
}

/** Au-delà, ce n'est pas une grille : une grille de 20 × 20 avec toutes ses définitions tient en ~15 000 caractères. */
const MAX_LINK_DATA = 100_000;

/**
 * Le fichier de grille contenu dans un lien ; une `GridLinkError` si le lien est abîmé ou ne contient pas une grille
 * que le lecteur sait afficher. La décompression passe par fflate plutôt que par `DecompressionStream`, que les
 * navigateurs n'ont qu'à partir de 2023 (Safari 16.4, Firefox 113) : un iPhone plus ancien croyait le lien abîmé.
 * Toute autre erreur vient du navigateur lui-même, trop ancien.
 */
export async function decodeGrid(data: string): Promise<GridFile> {
  if (data.length > MAX_LINK_DATA) throw new GridLinkError();
  let grid: GridFile;
  try {
    grid = JSON.parse(strFromU8(unzlibSync(fromBase64Url(data)))) as GridFile;
  } catch {
    throw new GridLinkError();
  }
  const width = grid?.rows?.[0]?.length ?? 0;
  if (!Array.isArray(grid?.rows) || !grid.rows.length || grid.rows.some((row) => typeof row !== "string" || row.length !== width || !/^[#A-Z]+$/.test(row))
      || !Array.isArray(grid.words)) {
    throw new GridLinkError();
  }
  // Une grille jouable doit se dessiner : ses mots sont ceux des rangées, chacun a sa case de définition, chaque case
  // du mot mystère porte sa lettre. Sinon la page plantait (écran blanc) au lieu de dire que le lien est abîmé.
  if (!missingClues(grid)) {
    try {
      buildMiniGrid(specOf(grid));
    } catch {
      throw new GridLinkError();
    }
  }
  return grid;
}

/** La grille pour le lecteur du site (celui de la grille du jour) : les lignes, une définition par mot. */
export function specOf(grid: GridFile): MiniGridSpec {
  const clues: Record<string, string> = {};
  for (const word of grid.words) {
    if (word.clue) clues[word.answer] = word.clue;
  }
  return { rows: grid.rows, clues, mystery: grid.mystery?.cells.length ? grid.mystery : undefined };
}

export const missingClues = (grid: GridFile) => grid.words.filter((word) => !word.clue).length;

const SOURCES: Record<string, string> = { required: "must", preferred: "wish", lexicon: "common" };

/**
 * La grille telle que « Conserver » l'enregistre (`POST /api/grids`), et ses définitions par position, pour
 * `PATCH /api/grids/{id}` : la copie facultative passe par les grilles conservées qui existent déjà.
 */
export function savedGridOf(grid: GridFile) {
  const height = grid.rows.length;
  const width = grid.rows[0].length;
  const cells = grid.rows.flatMap((row, y) =>
    [...row].map((char, x) => ({ x, y, char: char === "#" ? "" : char, is_black: char === "#" })));
  const words = grid.words.map((word) => ({
    text: word.answer, x: word.x, y: word.y, direction: word.direction, source: SOURCES[word.source ?? ""] ?? "common",
  }));
  const definitions = Object.fromEntries(
    grid.words.filter((word) => word.clue).map((word) => [`${word.x}-${word.y}-${word.direction}`, word.clue as string]));
  const mystery = grid.mystery && grid.mystery.cells.length >= 3
    ? { word: grid.mystery.word, seed: grid.seed ?? null, cells: grid.mystery.cells, ...(grid.mystery.clue ? { clue: grid.mystery.clue } : {}) } : undefined;
  return {
    payload: { width, height, layout: "sur-mesure", seed: grid.seed ?? null, cells, words, must_words: [],
      ...(mystery ? { mystery } : {}) },
    definitions,
  };
}

// --- Le lien préparé ---

export type PreparedLink = {
  lang: string | null;
  size: { width: number; height: number } | null;
  words: string[];
  mystery: string;
  level: "easy" | "medium" | "hard" | null;
  /** Ce qui n'a pas pu être lu, pour le dire plutôt que l'ignorer */
  ignored: string[];
};

const LEVELS: Record<string, "easy" | "medium" | "hard"> = {
  facile: "easy", easy: "easy", leicht: "easy", moyen: "medium", medium: "medium", mittel: "medium",
  difficile: "hard", hard: "hard", schwer: "hard",
};
const KEYS = ["lang", "taille", "size", "mots", "words", "mystere", "mystery", "niveau", "level"];

/** « 10x10 », « 10×10 », « 10 x 10 » : une taille de 5 à 20 cases de côté ; ou « petite », « moyenne », « grande ». */
function sizeOf(text: string): PreparedLink["size"] {
  const named = tailleNommee(text);
  if (named) return { width: named.width, height: named.height };
  const match = /^(\d{1,2})\s*[x×X*]\s*(\d{1,2})$/.exec(text.trim());
  if (!match) return null;
  const [width, height] = [Number(match[1]), Number(match[2])];
  return width >= 5 && width <= 20 && height >= 5 && height <= 20 ? { width, height } : null;
}

/**
 * Le lien préparé, lu avec tolérance. Un paramètre collé dans la liste des mots faute de « & »
 * (`mots=gateau,bougie,mystere=MAMIE&niveau=facile`) est retrouvé ; ce qui ne se lit pas est rendu dans `ignored`.
 */
export function readPreparedLink(search: string): PreparedLink | null {
  const params = new URLSearchParams(search);
  const values = new Map<string, string>();
  for (const [key, value] of params) {
    values.set(key.toLowerCase(), value);
  }
  if (!KEYS.some((key) => values.has(key))) return null;

  const ignored: string[] = [];
  const words: string[] = [];
  for (const item of (values.get("mots") ?? values.get("words") ?? "").split(/[,;\n]+/)) {
    const text = item.normalize("NFC").trim();
    if (!text) continue;
    const glued = /^([a-zA-Z]+)\s*=\s*(.*)$/.exec(text);
    if (glued && KEYS.includes(glued[1].toLowerCase())) {
      // Un « & » oublié : le paramètre suivant est resté collé aux mots
      const key = glued[1].toLowerCase();
      if (!values.has(key) || !values.get(key)) values.set(key, glued[2]);
      continue;
    }
    if (!wordProblem(text.toUpperCase())) {
      words.push(text);
    } else {
      ignored.push(text);
    }
  }
  const sizeText = values.get("taille") ?? values.get("size") ?? "";
  const size = sizeText ? sizeOf(sizeText) : null;
  if (sizeText && !size) ignored.push(`taille=${sizeText}`);
  const levelText = (values.get("niveau") ?? values.get("level") ?? "").trim().toLowerCase();
  const level = LEVELS[levelText] ?? null;
  if (levelText && !level) ignored.push(`niveau=${levelText}`);
  const mystery = (values.get("mystere") ?? values.get("mystery") ?? "").trim().slice(0, 40);
  const lang = (values.get("lang") ?? "").trim().toLowerCase().slice(0, 2) || null;
  return { lang, size, words: [...new Set(words)].slice(0, 60), mystery, level, ignored };
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Le contraire de `decodeGrid` : le fichier de grille, compressé dans le fragment d'un lien. */
export async function encodeGrid(grid: GridFile): Promise<string> {
  return toBase64Url(zlibSync(strToU8(JSON.stringify(grid)), { level: 9 }));
}

/**
 * Le lien pour jouer en ligne une grille de l'éditeur (lot 5, compte obligatoire) : la grille voyage dans le
 * fragment, comme celles de l'API ouverte (ADR 0032). Rien n'est stocké, et personne ne suit les joueurs.
 */
export async function playLinkOf(
  origin: string,
  grid: { width: number; height: number; cells: { x: number; y: number; char?: string | null; is_black?: boolean }[]; mystery?: { word: string; cells: { x: number; y: number }[]; clue?: string | null } | null },
  words: { text: string; x: number; y: number; direction: "across" | "down"; clue: string }[],
  lang: string,
): Promise<string> {
  const at = new Map(grid.cells.map((cell) => [`${cell.x}-${cell.y}`, cell]));
  const rows = Array.from({ length: grid.height }, (_, y) =>
    Array.from({ length: grid.width }, (_, x) => {
      const cell = at.get(`${x}-${y}`);
      return !cell || cell.is_black ? "#" : (cell.char ?? "").toUpperCase();
    }).join(""),
  );
  const file: GridFile = {
    format: "flechoir.grid",
    version: 1,
    type: "arrowword",
    lang,
    rows,
    words: words.map(({ text, x, y, direction, clue }) => ({ answer: text, x, y, direction, source: "auteur", clue })),
    ...(grid.mystery ? { mystery: { word: grid.mystery.word, cells: grid.mystery.cells, ...(grid.mystery.clue ? { clue: grid.mystery.clue } : {}) } } : {}),
  };
  return `${origin}/grille#mode=jouer&g=${await encodeGrid(file)}`;
}
