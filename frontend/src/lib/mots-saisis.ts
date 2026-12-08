/**
 * Les mots tapés ou collés par l'auteur, vérifiés avant d'entrer dans sa liste. Un mot que l'API refuse
 * (`GridWord`, backend/schemas.py) fait échouer toute la demande, sans dire lequel : le 07/12/2026, un visiteur a
 * essuyé quatorze refus de suite pour un texte trop long. Garder ces règles égales à celles de l'API.
 */
export const MAX_WORD_LENGTH = 30;

const LETTERS = "A-Za-zÀ-ÖØ-öø-ÿŒœÆæ";
const WORD = new RegExp(`^[${LETTERS}][${LETTERS}'’ -]*[${LETTERS}]$`);
const SEPARATORS = /[,;\t\r\n]+/;

/** Une liste collée : virgules, points-virgules, tabulations (tableur) ou retours à la ligne. L'espace, lui, fait partie du mot. */
export const isWordList = (text: string) => SEPARATORS.test(text.trim());

export const splitWords = (text: string) =>
  text.normalize("NFC").split(SEPARATORS).map((word) => word.trim()).filter(Boolean);

/** Ce qui empêche un mot d'entrer dans une grille, en une phrase ; `null` s'il convient. */
export function wordProblem(word: string): string | null {
  if (word.length > MAX_WORD_LENGTH) {
    return `plus de ${MAX_WORD_LENGTH} caractères. Pour plusieurs mots, sépare-les par des virgules.`;
  }
  if (word.length < 2) return "il faut au moins deux lettres.";
  if (!WORD.test(word)) return "lettres seulement (tiret, apostrophe et espace permis à l'intérieur).";
  return null;
}
