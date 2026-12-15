"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GridSvg } from "@/components/grid/grid-svg";
import { CrosswordSvg } from "@/components/grid/crossword-svg";
import type { GridData } from "@/components/grid/grid-display";
import { apiFetch } from "@/lib/api-client";
import { useAuth } from "@/contexts/auth-context";
import { MAX_DRAFTS, canStoreDraft, draftPath, storeDraft } from "@/lib/draft-grid";

const MIN_SIDE = 4;
const MAX_SIDE = 20;

/** Un dessin de grille sans lettres, pour choisir : cases définitions en gris, cases lettres en blanc. */
function shapeOf(rows: string[]): GridData {
  return {
    width: rows[0]?.length ?? 0,
    height: rows.length,
    layout: "apercu",
    seed: null,
    cells: rows.flatMap((row, y) => [...row].map((char, x) => ({ x, y, char: "", is_black: char === "x" }))),
    words: [],
    fill_ratio: 0,
    wish_ratio: 0,
    must_words: [],
  };
}

/** Le genre de grille, et sa valeur dans l'adresse (`/grids/new?type=croises`). */
type Genre = "arrowword" | "crossword";
const GENRES: { value: Genre; label: string }[] = [
  { value: "arrowword", label: "Mots fléchés" },
  { value: "crossword", label: "Mots croisés" },
];
const CROISES = "croises";

const clampSide = (value: number) => Math.min(MAX_SIDE, Math.max(MIN_SIDE, Math.round(value) || MIN_SIDE));

/**
 * Créer une grille à la main (roadmap, point 5B) : une taille, puis l'éditeur. Son tutoriel propose trois départs
 * (#221) : la première ligne et la première colonne, une grille de magazine tirée au hasard, ou une grille vierge.
 * Plus de galerie de mises en page toutes faites.
 *
 * Avec un compte, la grille se range aussitôt dans « Mes grilles ». Sans compte, elle devient le brouillon de ce
 * navigateur (ADR 0038) : un seul à la fois, rangé dans le compte à l'inscription.
 */
export function NewGrid() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Mots croisés (ADR 0039) : choisis par `?type=croises`, le lien de la rubrique « Créer ». L'adresse porte le
  // choix (et non un état de la page) : passer d'un lien du menu à l'autre change de genre sans recharger
  const genre: Genre = searchParams.get("type") === CROISES ? "crossword" : "arrowword";
  const isCrossword = genre === "crossword";
  const pathOf = (value: Genre) => (value === "crossword" ? `/grids/new?type=${CROISES}` : "/grids/new");
  const chooseGenre = (next: Genre) => router.replace(pathOf(next), { scroll: false });
  const { isAuthenticated, isLoading: isSessionLoading } = useAuth();
  // Petit par défaut : une première grille se finit mieux en 6 × 7 qu'en 13 × 16
  const [width, setWidth] = useState(6);
  const [height, setHeight] = useState(7);
  const [isCreating, setCreating] = useState(false);


  const create = async (body: { width: number; height: number }) => {
    setCreating(true);
    try {
      // En mots croisés, la taille seule : pas de mise en page du catalogue
      const request = isCrossword ? { ...body, type: "crossword" } : body;
      if (isAuthenticated) {
        const saved = await apiFetch("/api/grids/blank", { method: "POST", body: request });
        router.push(`/grids/edit?id=${saved.id}`);
        return;
      }
      // Plusieurs grilles sur l'appareil (ADR 0041) : une de plus, rien n'est remplacé
      if (!canStoreDraft()) {
        toast.error(`Tu as déjà ${MAX_DRAFTS} grilles sur cet appareil. Supprimes-en dans « Mes grilles », ou range-les dans un compte gratuit.`);
        setCreating(false);
        return;
      }
      const { name, grid } = await apiFetch("/api/drafts/blank", { method: "POST", body: request });
      const id = storeDraft({ name: null, defaultName: name, grid, definitions: {}, notes: "", promptDismissed: false });
      router.push(draftPath(id));
    } catch (createError) {
      toast.error(createError instanceof Error ? createError.message : "La grille n'a pas pu être créée.");
      setCreating(false);
    }
  };


  return (
    <main className="container mx-auto max-w-5xl p-4 md:p-8">
      <div className="text-center">
        <h1 className="text-[32px] font-extrabold leading-tight tracking-[-0.02em] md:text-[40px]">
          {isCrossword ? "Créer des mots croisés" : "Créer des mots fléchés"}
        </h1>
        {isCrossword ? (
          <p className="mx-auto mt-2 max-w-xl text-muted-foreground">
            Choisis une taille. Dans l&apos;éditeur, place tes cases noires et tes mots, avec des suggestions qui
            gardent les croisements valides, puis écris les définitions, horizontalement et verticalement.
          </p>
        ) : (
          <p className="mx-auto mt-2 max-w-xl text-muted-foreground">
            Choisis une taille. Dans l&apos;éditeur, pars de la première ligne et de la première colonne, d&apos;une
            grille de magazine tirée au hasard, ou d&apos;une grille vierge. Tu remplis ensuite les mots, avec des
            suggestions qui gardent les croisements valides.
          </p>
        )}
        <GenreSwitch value={genre} onChange={chooseGenre} />
      </div>


      <section aria-labelledby="vide" className="mt-10 space-y-4">
        <h2 id="vide" className="text-xl font-semibold">La taille de ta grille</h2>
        <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,16rem)]">
          <div className="space-y-4">
            {/* Un conseil, discret : la taille par défaut le suit déjà */}
            <p className="text-sm text-muted-foreground">
              Première grille ? Un petit format, 6&nbsp;×&nbsp;6 ou 6&nbsp;×&nbsp;7, est plus simple pour commencer.
            </p>
            <p className="text-sm text-muted-foreground">
              De {MIN_SIDE} à {MAX_SIDE} cases de côté.
              {!isCrossword && " La grille de magazine au hasard demande au moins 5 cases de côté."}
            </p>
            <div className="flex flex-wrap items-end gap-4">
              <div className="space-y-1">
                <Label htmlFor="largeur">Largeur</Label>
                <Input
                  id="largeur"
                  type="number"
                  min={MIN_SIDE}
                  max={MAX_SIDE}
                  value={width}
                  onChange={(event) => setWidth(Number(event.target.value))}
                  onBlur={() => setWidth(clampSide(width))}
                  className="w-24"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="hauteur">Hauteur</Label>
                <Input
                  id="hauteur"
                  type="number"
                  min={MIN_SIDE}
                  max={MAX_SIDE}
                  value={height}
                  onChange={(event) => setHeight(Number(event.target.value))}
                  onBlur={() => setHeight(clampSide(height))}
                  className="w-24"
                />
              </div>
              <Button
                disabled={isSessionLoading || isCreating}
                onClick={() => void create({ width: clampSide(width), height: clampSide(height) })}
              >
                Créer une grille vide de{" "}
                {clampSide(width)}&nbsp;×&nbsp;{clampSide(height)}
              </Button>
            </div>
          </div>
          <div className="mx-auto w-full max-w-[16rem]">
            {isCrossword ? (
              <CrosswordSvg grid={shapeOf(Array(clampSide(height)).fill("-".repeat(clampSide(width))))} variant="vierge" />
            ) : (
              <GridSvg grid={shapeOf(Array(clampSide(height)).fill("-".repeat(clampSide(width))))} variant="vierge" />
            )}
          </div>
        </div>
      </section>

    </main>
  );
}

/** La bascule « Mots fléchés / Mots croisés » : deux boutons pressables, au clavier comme au toucher. */
function GenreSwitch({ value, onChange }: { value: Genre; onChange: (genre: Genre) => void }) {
  return (
    <div role="group" aria-label="Genre de grille" className="mx-auto mt-4 inline-flex gap-1 rounded-md border p-1">
      {GENRES.map((genre) => (
        <Button
          key={genre.value}
          type="button"
          size="sm"
          variant={value === genre.value ? "default" : "ghost"}
          aria-pressed={value === genre.value}
          onClick={() => onChange(genre.value)}
        >
          {genre.label}
        </Button>
      ))}
    </div>
  );
}
