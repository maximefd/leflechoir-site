/**
 * Quand inviter à créer un compte, pendant une grille faite à la main sans compte (ADR 0038, #216).
 *
 * La règle, en deux parties :
 *
 * 1. **Au geste qui demande un compte** — imprimer ou télécharger le PDF, le fichier de travail, ouvrir « Mes
 *    grilles », commencer une deuxième grille en gardant la première. Le geste ne se fait pas ; l'invitation dit
 *    pourquoi. Elle revient à chaque geste de ce genre : c'est le visiteur qui la demande.
 * 2. **Une fois, après un vrai travail** — la grille remplie à moitié (`fill_ratio` ≥ 0,5) ou une première définition
 *    écrite. Fermée, elle ne revient plus pour ce brouillon (le refus est gardé avec lui, `promptDismissed`).
 *
 * Jamais à l'ouverture d'une grille vide : on laisse d'abord essayer. Module pur, sans React ni stockage : la règle se
 * lit et se teste ici.
 */

/** Les gestes qui demandent un compte. */
export type AccountAction = "pdf" | "fichier" | "mes-grilles" | "autre-grille";

/** Pourquoi l'invitation s'affiche : un geste, ou le travail déjà fait. */
export type AccountReason = AccountAction | "travail";

/** Une grille à moitié remplie : le seuil du « vrai travail ». */
export const FILL_THRESHOLD = 0.5;

export type DraftProgress = {
  /** Part des cases lettres remplies, de 0 à 1 (`fill_ratio` de l'API). */
  fillRatio: number;
  /** Définitions écrites (non vides). */
  definitions: number;
};

export function meaningfulWork({ fillRatio, definitions }: DraftProgress): boolean {
  return fillRatio >= FILL_THRESHOLD || definitions > 0;
}

/** L'invitation « après un vrai travail » : seulement si le travail est là et qu'elle n'a pas déjà été fermée. */
export function askAfterWork(progress: DraftProgress, dismissed: boolean): boolean {
  return !dismissed && meaningfulWork(progress);
}

/** Ce que dit l'invitation, selon ce qui l'amène. */
export const ACCOUNT_MESSAGES: Record<AccountReason, string> = {
  pdf: "Le PDF de ta grille demande un compte gratuit.",
  fichier: "Le fichier de travail demande un compte gratuit.",
  "mes-grilles": "« Mes grilles » range tes grilles dans ton compte gratuit.",
  "autre-grille": "Pour garder plusieurs grilles, il faut un compte gratuit.",
  travail: "Ta grille avance bien ! Pour ne pas la perdre, range-la dans un compte gratuit.",
};

/** Ce que l'invitation promet, quelle qu'en soit la raison. */
export const ACCOUNT_PROMISE =
  "Ta grille est gardée dans ce navigateur. Crée ton compte ou connecte-toi : elle passera dans « Mes grilles », " +
  "avec ses définitions et ses notes.";
