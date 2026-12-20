/**
 * Quand inviter à créer un compte, pendant une grille faite à la main sans compte (ADR 0038, #216).
 *
 * La règle, en deux parties :
 *
 * 1. **Au geste qui demande un compte** — télécharger le fichier de travail. Le geste ne se fait pas ; l'invitation
 *    dit pourquoi. Elle revient à chaque geste de ce genre : c'est le visiteur qui la demande. Le PDF se fait sans
 *    compte, « Mes grilles » liste les grilles de l'appareil et en garde plusieurs (ADR 0041) : ces gestes-là
 *    n'invitent plus (vérification du 19/12/2026).
 * 2. **Une fois, après un vrai travail** — la moitié de la grille remplie par le visiteur (`fill_ratio` gagné depuis
 *    la création ≥ 0,5) ou une première définition écrite. Une grille venue de Générer arrive pleine : seule une
 *    définition compte alors (vérification du 19/12/2026 : l'invitation s'ouvrait dès l'arrivée). Fermée, elle ne revient plus pour ce brouillon (le refus est gardé avec lui, `promptDismissed`).
 *
 * Jamais à l'ouverture d'une grille vide : on laisse d'abord essayer. Module pur, sans React ni stockage : la règle se
 * lit et se teste ici.
 */

/** Les gestes qui demandent un compte. */
export type AccountAction = "fichier";

/** Pourquoi l'invitation s'affiche : un geste, ou le travail déjà fait. */
export type AccountReason = AccountAction | "travail";

/** Une grille à moitié remplie : le seuil du « vrai travail ». */
export const FILL_THRESHOLD = 0.5;

export type DraftProgress = {
  /** Part des cases lettres remplies, de 0 à 1 (`fill_ratio` de l'API). */
  fillRatio: number;
  /** Définitions écrites (non vides). */
  definitions: number;
  /** Le remplissage de départ (`startFill` du brouillon) : ce que le moteur ou le layout avait déjà posé. */
  startFill?: number;
};

export function meaningfulWork({ fillRatio, definitions, startFill = 0 }: DraftProgress): boolean {
  return fillRatio - startFill >= FILL_THRESHOLD || definitions > 0;
}

/** L'invitation « après un vrai travail » : seulement si le travail est là et qu'elle n'a pas déjà été fermée. */
export function askAfterWork(progress: DraftProgress, dismissed: boolean): boolean {
  return !dismissed && meaningfulWork(progress);
}

/** Ce que dit l'invitation, selon ce qui l'amène. */
export const ACCOUNT_MESSAGES: Record<AccountReason, string> = {
  fichier: "Le fichier de travail demande un compte gratuit.",
  travail: "Ta grille avance bien ! Pour ne pas la perdre, range-la dans un compte gratuit.",
};

/** Ce que l'invitation promet, quelle qu'en soit la raison. */
export const ACCOUNT_PROMISE =
  "Ta grille est gardée dans ce navigateur. Crée ton compte ou connecte-toi : elle passera dans « Mes grilles », " +
  "avec ses définitions et ses notes.";
