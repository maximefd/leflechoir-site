"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Flag, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GridSvg, type GridVariant } from "@/components/grid/grid-svg";
import type { GridData, PlacedWord } from "@/components/grid/grid-display";
import { SuggestWord } from "@/components/suggestions/suggest-word";
import { SensMention, SensTexte, useSensDesMots } from "@/components/sens/sens-des-mots";
import { cn } from "@/lib/utils";

/** Une case peut appartenir à deux mots : la provenance la plus « voulue » l'emporte (obligatoire, puis souhaité). */
function provenances(grid: GridData) {
  const priority = ["common", "wish", "must"];
  const origin: Record<string, string> = {};
  for (const word of grid.words) {
    for (let i = 0; i < word.text.length; i += 1) {
      const key = `${word.x + (word.direction === "across" ? i : 0)}-${word.y + (word.direction === "down" ? i : 0)}`;
      if (!origin[key] || priority.indexOf(word.source) > priority.indexOf(origin[key])) origin[key] = word.source;
    }
  }
  return origin;
}

/**
 * La grille générée (maquettes B7) : « Ta grille, L × H », la bascule Solution / Grille à jouer, puis la grille.
 * Juste après une génération, le premier passage à « Grille à jouer » ouvre une fenêtre sur un voile gris : il
 * manque les définitions, et elle invite à écrire les siennes. Elle ne s'ouvre qu'une fois par grille.
 */
export function ResultatGrille({ grid, onEcrire, children }: { grid: GridData; onEcrire: () => void; children?: ReactNode }) {
  const [variant, setVariant] = useState<GridVariant>("solution");
  const [fenetre, setFenetre] = useState(false);
  const [vue, setVue] = useState(false);
  const premierRef = useRef<HTMLButtonElement>(null);

  // Une nouvelle grille : la fenêtre pourra s'ouvrir de nouveau, et on revient à la solution
  useEffect(() => {
    setVariant("solution");
    setVue(false);
    setFenetre(false);
  }, [grid]);
  useEffect(() => {
    if (fenetre) premierRef.current?.focus();
  }, [fenetre]);

  const jouer = () => {
    setVariant("vierge");
    if (!vue) {
      setVue(true);
      setFenetre(true);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-extrabold tracking-[-0.02em]">
          Ta grille, {grid.width} × {grid.height}
        </h2>
        <div className="flex rounded-full bg-sauge p-1" role="group" aria-label="Affichage de la grille">
          {([["solution", "Solution", () => setVariant("solution")], ["vierge", "Grille à jouer", jouer]] as const).map(
            ([key, label, onClick]) => (
              <button
                key={key}
                type="button"
                aria-pressed={variant === key}
                onClick={onClick}
                className={cn("rounded-full px-4 py-1.5 text-[15px] font-semibold", variant === key && "bg-background shadow-[0_1px_2px_rgba(23,21,15,0.12)]")}
              >
                {label}
              </button>
            ),
          )}
        </div>
      </div>

      <div className="relative">
        {/* La grille se voit en entier : une grande mise en page ne doit pas obliger à défiler */}
        <div className="flex justify-center">
          <GridSvg grid={grid} variant={variant} cellSources={provenances(grid)} className="h-auto max-h-[80vh] w-full max-w-2xl" />
        </div>
        {fenetre && (
          <div
            className="absolute inset-0 flex items-center justify-center bg-[#17150f]/45 p-4"
            onKeyDown={(event) => event.key === "Escape" && setFenetre(false)}
          >
            <div role="dialog" aria-modal="false" aria-labelledby="manque-titre" className="w-full max-w-md rounded-[4px] bg-background p-7 shadow-[0_12px_32px_rgba(23,21,15,0.25)]">
              <h3 id="manque-titre" className="text-2xl font-extrabold tracking-[-0.02em]">Il manque les définitions</h3>
              <p className="mt-3 text-[16px] leading-relaxed text-attenue">
                Ta grille est remplie, mais ses cases grises attendent encore leurs définitions. Écris les tiennes :
                c&apos;est ce qui rendra ta grille jouable, et bien à toi.
              </p>
              <Button ref={premierRef} type="button" size="lg" className="mt-5 w-full justify-between" onClick={onEcrire}>
                Écrire mes définitions
                <ArrowRight className="size-4" aria-hidden />
              </Button>
              <button
                type="button"
                onClick={() => setFenetre(false)}
                className="mx-auto mt-4 block text-[15px] font-semibold underline decoration-jaune-vif decoration-2 underline-offset-4"
              >
                Voir d&apos;abord la grille vide
              </button>
            </div>
          </div>
        )}
      </div>
      {children}
    </div>
  );
}

const PREMIERS = 6;

/** Un mot de la grille et son sens (Wiktionnaire), en Archivo Narrow comme la grille. */
/** Écarter un mot des prochaines grilles (accès VIP seulement) : `ecarte` s'il l'est déjà. */
type Ecarter = { ecarte: boolean; onEcarter: () => void };

function Mot({ word, sens, signaler, ecarter }: {
  word: PlacedWord; sens: ReturnType<typeof useSensDesMots>; signaler?: boolean; ecarter?: Ecarter;
}) {
  return (
    <li className="border-t border-trait py-3">
      <div className="flex items-center justify-between gap-2">
        <span className={cn("font-grille text-lg font-bold tracking-[0.08em]", ecarter?.ecarte && "text-attenue line-through")}>
          {word.text}
        </span>
        <span className="flex items-center gap-1">
          {ecarter && (
            <button type="button" onClick={ecarter.onEcarter} disabled={ecarter.ecarte}
              aria-label={ecarter.ecarte ? `${word.text} est écarté` : `Ne plus proposer ${word.text}`}
              title={ecarter.ecarte ? "Écarté des prochaines grilles" : "Ne plus proposer"}
              className="rounded-full p-1.5 text-attenue hover:bg-muted hover:text-foreground disabled:opacity-40">
              <X className="size-4" aria-hidden />
            </button>
          )}
          {signaler && <SuggestWord word={word.text} kind="remove" source="grid" />}
        </span>
      </div>
      <SensTexte word={word.text} sens={sens[word.text.toUpperCase()]} className="mt-0.5 text-[15px] text-attenue" />
    </li>
  );
}

/**
 * Les mots de la grille, triés (maquettes B7) : tes mots obligatoires placés, tes mots souhaités placés, puis le
 * sens des autres mots (les six premiers, puis « Voir les N suivants »). Les souhaités sans place sont dits à la fin.
 */
export function MotsDeLaGrille({ grid, unplaced = [], ecartes, onEcarter }: {
  grid: GridData;
  unplaced?: string[];
  /** Accès VIP : les mots écartés des prochaines grilles, et la croix qui en écarte un de plus. */
  ecartes?: string[];
  onEcarter?: (mot: string) => void;
}) {
  const ecarter = (mot: string): Ecarter | undefined =>
    onEcarter ? { ecarte: (ecartes ?? []).includes(mot.toUpperCase()), onEcarter: () => onEcarter(mot) } : undefined;
  const [tous, setTous] = useState(false);
  const sens = useSensDesMots(grid.words.map((word) => word.text));
  const obligatoires = grid.words.filter((word) => word.source === "must");
  const souhaites = grid.words.filter((word) => word.source === "wish");
  const autres = grid.words.filter((word) => word.source !== "must" && word.source !== "wish");
  const montres = tous ? autres : autres.slice(0, PREMIERS);

  return (
    <section aria-labelledby="mots-grille" className="border-t border-trait pt-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="mots-grille" className="text-2xl font-extrabold tracking-[-0.02em]">Les mots de la grille</h2>
        <p className="text-sm text-attenue">Le sens vient du Wiktionnaire.</p>
        <p className="flex items-center gap-1.5 text-sm text-attenue">
          <Flag className="size-3.5 shrink-0" aria-hidden />
          Signaler un mot : le drapeau en bout de ligne. Je relis chaque mot signalé.
        </p>
      </div>

      {(obligatoires.length > 0 || souhaites.length > 0) && (
        <>
          <h3 className="mt-5 text-[17px] font-bold">Tes mots</h3>
          <div className="mt-3 grid gap-x-7 sm:grid-cols-2">
            {[
              { mots: obligatoires, label: "Obligatoire, placé", pastille: "bg-jaune" },
              { mots: souhaites, label: "Souhaité, placé", pastille: "bg-sauge" },
            ].map(({ mots, label, pastille }) =>
              mots.length > 0 ? (
                <div key={label}>
                  <p className={cn("mb-2 inline-block rounded-full px-3 py-1 text-sm font-bold", pastille)}>
                    {label} · {mots.length}
                  </p>
                  <ul>
                    {mots.map((word) => <Mot key={`${word.text}-${word.x}-${word.y}`} word={word} sens={sens} />)}
                  </ul>
                </div>
              ) : null,
            )}
          </div>
        </>
      )}

      {autres.length > 0 && (
        <>
          <h3 className="mt-6 text-[17px] font-bold">
            Le sens des autres mots <span className="font-normal text-attenue">· {autres.length} mots</span>
          </h3>
          <ul className="mt-3 grid gap-x-7 sm:grid-cols-2">
            {montres.map((word) => (
              <Mot key={`${word.text}-${word.x}-${word.y}`} word={word} sens={sens} signaler ecarter={ecarter(word.text)} />
            ))}
          </ul>
          {!tous && autres.length > PREMIERS && (
            <button type="button" onClick={() => setTous(true)} className="mt-3 text-[16px] font-semibold underline underline-offset-4">
              Voir les {autres.length - PREMIERS} suivants
            </button>
          )}
        </>
      )}

      {unplaced.length > 0 && (
        <p className="mt-5 text-[15px] text-attenue">
          Sans place dans cette grille : <span className="font-grille font-bold tracking-[0.06em]">{unplaced.join(", ")}</span>. Une autre
          génération ou une taille plus grande leur en laissera peut-être une.
        </p>
      )}
      {Object.keys(sens).length > 0 && <SensMention className="mt-5" />}
    </section>
  );
}
