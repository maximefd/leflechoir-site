import type { GridData } from "@/components/grid/grid-display";

/**
 * Les grilles faites sans compte, gardées dans le navigateur (ADR 0038, #216 ; ADR 0041 : plusieurs à la fois).
 *
 * Chaque brouillon a son identifiant (`?brouillon=<id>` dans l'adresse de l'éditeur). Il survit au rechargement et au
 * détour par l'inscription, puis il est rangé dans le compte (`POST /api/drafts/import`) et oublié. Tous sont oubliés
 * à la déconnexion, comme la dernière grille générée (last-grid.ts).
 *
 * Commodité, pas stockage : un navigateur en navigation privée peut tout refuser. L'éditeur garde alors le brouillon
 * en mémoire le temps de la page — d'où les `try` qui avalent l'erreur.
 */
const KEY = "terminator:brouillons";
/** L'ancienne clé, d'un seul brouillon : lue une fois, puis versée dans la liste. */
const OLD_KEY = "terminator:brouillon";
/** De quoi tenir dans le stockage du navigateur (5 Mo), avec de la marge : au-delà, on demande d'en ranger. */
export const MAX_DRAFTS = 20;

export type DraftGrid = {
  /** Son identifiant sur cet appareil ; absent tant qu'il n'est pas gardé (`storeDraft` le donne). */
  id?: string;
  /** Dernière modification (ISO), pour trier « Mes grilles ». */
  updatedAt?: string;
  /** Le nom choisi par l'auteur, ou null : l'API en compose un à l'import (format et jour). */
  name: string | null;
  /** Le nom affiché tant qu'il n'en a pas choisi (celui que `/api/drafts/blank` a proposé). */
  defaultName: string;
  /** La grille telle que l'API l'a renvoyée en dernier (`grid` de `/api/drafts/edit`) : de quoi l'afficher tout de suite. */
  grid: GridData;
  definitions: Record<string, string>;
  notes: string;
  /** L'invitation « après un vrai travail » a été fermée : elle ne revient plus pour ce brouillon (lib/bon-moment.ts). */
  promptDismissed: boolean;
  /**
   * Le remplissage de la grille à sa création (0 à 1) : une grille venue de Générer arrive pleine, et ce remplissage
   * n'est pas le travail du visiteur (lib/bon-moment.ts). Absent sur les brouillons d'avant le 20/12/2026 : 0.
   */
  startFill?: number;
};

/**
 * Ce que l'API attend d'un brouillon (`DraftGrid` côté API) : les cases, la taille, le layout, le mot mystère, et le
 * genre (mots croisés, ADR 0039) ; sans genre, des mots fléchés.
 */
export function draftPayload(grid: GridData) {
  const mystery = grid.mystery
    ? {
        word: grid.mystery.word,
        seed: grid.mystery.seed,
        cells: grid.mystery.cells,
        ...(grid.mystery.clue ? { clue: grid.mystery.clue } : {}),
      }
    : null;
  return {
    width: grid.width,
    height: grid.height,
    layout: grid.layout,
    cells: grid.cells.map(({ x, y, char, is_black }) => ({ x, y, char: char ?? "", is_black: Boolean(is_black) })),
    mystery,
    ...(grid.type === "crossword" ? { type: "crossword" as const } : {}),
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

function parseDraft(raw: unknown): DraftGrid | null {
  if (!isRecord(raw)) return null;
  const parsed = raw as Partial<DraftGrid>;
  const grid = parsed.grid;
  if (!grid || !Array.isArray(grid.cells) || !Number.isInteger(grid.width) || !Number.isInteger(grid.height)) {
    return null;
  }
  const definitions = isRecord(parsed.definitions)
    ? Object.fromEntries(Object.entries(parsed.definitions).filter(([, text]) => typeof text === "string"))
    : {};
  return {
    id: typeof parsed.id === "string" && parsed.id ? parsed.id : newId(),
    updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date(0).toISOString(),
    name: typeof parsed.name === "string" && parsed.name.trim() ? parsed.name : null,
    defaultName:
      typeof parsed.defaultName === "string" && parsed.defaultName.trim()
        ? parsed.defaultName
        : `${grid.width}×${grid.height} à la main`,
    grid,
    definitions: definitions as Record<string, string>,
    notes: typeof parsed.notes === "string" ? parsed.notes : "",
    promptDismissed: parsed.promptDismissed === true,
    startFill: typeof parsed.startFill === "number" ? parsed.startFill : 0,
  };
}

function newId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function writeAll(drafts: DraftGrid[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(drafts));
    return true;
  } catch {
    // Stockage refusé ou plein : le brouillon ne survivra pas au rechargement, rien de plus
    return false;
  }
}

/** Tous les brouillons de cet appareil, le plus récent d'abord. */
export function listDrafts(): DraftGrid[] {
  try {
    const raw = localStorage.getItem(KEY);
    const drafts = raw ? (JSON.parse(raw) as unknown[]) : [];
    let list = (Array.isArray(drafts) ? drafts : []).map(parseDraft).filter((d): d is DraftGrid => d !== null);
    // L'ancien brouillon unique rejoint la liste une fois pour toutes
    const old = localStorage.getItem(OLD_KEY);
    if (old) {
      const migrated = parseDraft(JSON.parse(old));
      if (migrated) list = [migrated, ...list];
      localStorage.removeItem(OLD_KEY);
      writeAll(list);
    }
    return list.sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));
  } catch {
    return [];
  }
}

/** Un brouillon par son identifiant ; sans identifiant (ou s'il n'existe plus), le plus récent. */
export function loadDraft(id?: string | null): DraftGrid | null {
  const drafts = listDrafts();
  return (id ? drafts.find((draft) => draft.id === id) : null) ?? drafts[0] ?? null;
}

/** Garde un nouveau brouillon (ou remplace celui qui a le même identifiant) ; rend son identifiant. */
export function storeDraft(draft: DraftGrid): string {
  const id = draft.id ?? newId();
  const others = listDrafts().filter((kept) => kept.id !== id);
  writeAll([{ ...draft, id, updatedAt: new Date().toISOString() }, ...others]);
  return id;
}

/** Peut-on garder un brouillon de plus sur cet appareil ? */
export function canStoreDraft(): boolean {
  return listDrafts().length < MAX_DRAFTS;
}

/** Change une partie d'un brouillon gardé (nom, définitions, notes, grille…), s'il existe. */
export function updateDraft(id: string | undefined, change: Partial<DraftGrid>): DraftGrid | null {
  const current = id ? listDrafts().find((draft) => draft.id === id) : null;
  if (!current) return null;
  const next = { ...current, ...change, id: current.id };
  storeDraft(next);
  return next;
}

/** Rangé dans le compte, ou supprimé : ce brouillon disparaît de ce navigateur. */
export function forgetDraft(id: string | undefined) {
  if (!id) return;
  writeAll(listDrafts().filter((draft) => draft.id !== id));
}

/** À la déconnexion : plus aucun brouillon sur cet appareil. */
export function forgetAllDrafts() {
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(OLD_KEY);
  } catch {
    // Rien à effacer si le stockage est refusé
  }
}

/** L'adresse de l'éditeur ouvert sur un brouillon. */
export function draftPath(id: string) {
  return `/grids/edit?brouillon=${encodeURIComponent(id)}`;
}

/** Le brouillon a-t-il du contenu, qu'on perdrait en le remplaçant ? Une lettre, une définition ou une note. */
export function draftHasWork(draft: DraftGrid | null): boolean {
  if (!draft) return false;
  return (
    draft.grid.cells.some((cell) => cell.char) ||
    Object.values(draft.definitions).some((text) => text.trim()) ||
    Boolean(draft.notes.trim())
  );
}
