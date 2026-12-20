"use client";

import { Button } from "@/components/ui/button";


export type WordDifficulty = {
  word: string;
  length: number;
  rare_letters: string[];
  success_rate: number;
  level: string;
  reasons: string[];
  in_lexicon: boolean;
};

export type Difficulty = {
  /** « catalogue » ou « sur_mesure » (#210) : sur mesure, rien n'est encore mesuré. */
  geometry?: "catalogue" | "sur_mesure";
  words: WordDifficulty[];
  /** `null` sur mesure : les taux ont été mesurés sur le catalogue, aucun n'est inventé (#210). */
  success_rate: number | null;
  level: string | null;
  measured: boolean;
  hardest: string | null;
  advice: string | null;
  /** Une grande grille ferait nettement mieux : dit quand le format choisi est petit ou moyen. */
  size_advice: string | null;
  size_class: string | null;
  unknown_words: string[];
  /** Mots qui ne tiennent dans aucune mise en page du format choisi : signalés avant de générer. */
  impossible: { word: string; problem: string }[];
  /** Formats du catalogue qui accueillent ces mots, du plus petit au plus grand (« 13x16 »). */
  fitting_formats: string[];
  /** Format qui donne nettement plus de chances à ces mots (15 points ou plus), à proposer en un clic. */
  better_format: { format: string; width: number; height: number; success_rate: number } | null;
  /** Sur mesure (#219, #220) : la plus petite grille qui a la meilleure probabilité de recevoir ces mots. */
  best_size?: { width: number; height: number; success_rate: number } | null;
};

/**
 * Les chances, dites en mots (maquettes B7 : « très probable », jamais en pourcentage). Les seuils suivent ceux de
 * l'ajout d'un mot : au-dessus de 70 %, un mot arrive obligatoire.
 */
export function chancesEnMots(rate: number | null | undefined): string | null {
  if (typeof rate !== "number") return null;
  if (rate >= 0.9) return "Très probable";
  if (rate > 0.7) return "Probable";
  if (rate >= 0.4) return "Possible";
  return "Peu probable";
}

/**
 * La ligne sous « Générer la grille » : la réussite estimée de la grille avec ses mots obligatoires, puis
 * « Quelques secondes. » (jamais de durée chiffrée). Sans mot obligatoire, la grille aboutit presque toujours.
 */
export function estimationEnMots(difficulty: Difficulty | null, hasRequiredWords: boolean, isLoading: boolean): string {
  if (!hasRequiredWords) return "Quelques secondes. Gratuit de bout en bout, jusqu’au PDF.";
  if (!difficulty) return isLoading ? "Estimation…" : "Quelques secondes.";
  if (difficulty.impossible?.length > 0) return "Un mot obligatoire ne tient pas dans cette taille.";
  const enMots = chancesEnMots(difficulty.success_rate);
  return enMots ? `Réussite estimée : ${enMots.toLowerCase()}. Quelques secondes.` : "Quelques secondes.";
}

/**
 * La taille conseillée pour les mots imposés (#220) : la plus petite grille qui a la meilleure probabilité de
 * les recevoir (`best_size`, #219), à prendre d'un clic.
 */
export function SizeAdvice({ best, current, onApply, disabled }: {
  best: { width: number; height: number };
  current: { width: number; height: number } | null;
  onApply: (size: { width: number; height: number }) => void;
  disabled?: boolean;
}) {
  const applied = current?.width === best.width && current?.height === best.height;
  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] bg-background p-3 text-[15px]">
      <p>
        Taille conseillée pour tes mots : <strong className="tabular-nums">{best.width}&nbsp;×&nbsp;{best.height}</strong>
        {applied && <span className="text-muted-foreground"> (c&apos;est celle choisie)</span>}
      </p>
      {!applied && (
        <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={() => onApply(best)}>
          Prendre {best.width}&nbsp;×&nbsp;{best.height}
        </Button>
      )}
    </div>
  );
}

/**
 * Mots qui ne tiennent pas dans la taille choisie, signalés dès la saisie (#73) : plus longs que tout mot
 * d'une grille dessinée à cette taille. Obligatoires ou souhaités : un mot souhaité impossible serait sinon
 * accepté sans un mot, et jamais placé.
 */
export function FitNotice({ fit }: { fit: Pick<Difficulty, "impossible"> }) {
  return (
    <div role="status" className="space-y-2 rounded-[14px] bg-background p-3">
      <p className="text-[15px] font-semibold text-destructive">Ces mots ne tiennent pas dans une grille de cette taille</p>
      <ul className="space-y-1 text-xs">
        {fit.impossible.map((item) => (
          <li key={item.word}>
            <span className="font-grille font-semibold">{item.word}</span> — {item.problem}
          </li>
        ))}
      </ul>
      {/* Le message de l'API dit déjà « Agrandis-la » : ne pas le redire juste dessous (vérification du 19/12/2026) */}
      <p className="text-xs text-muted-foreground">
        {fit.impossible.every((item) => /Agrandis/.test(item.problem))
          ? `Ou raccourcis-${fit.impossible.length > 1 ? "les" : "le"}.`
          : "Agrandis la grille, ou raccourcis-les."}
      </p>
    </div>
  );
}
