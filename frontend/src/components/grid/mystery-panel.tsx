"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Plus, Shuffle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api-client";
import type { GridSource } from "@/lib/grid-source";
import { brokenDescription, mysteryProblem, normalizeMystery } from "@/lib/mystery";
import type { GridData, Mystery } from "@/components/grid/grid-display";

/**
 * Le mot mystère d'une grille conservée ou d'un brouillon (#218) : le poser, le changer, lui donner d'autres cases, le retirer.
 *
 * Les cases se choisissent sur le serveur, comme à la génération : loin des mots de l'auteur, un numéro par
 * mot autant que possible, réparties sur la grille. Une lettre absente est dite ici, sous le champ.
 * Une définition facultative (120 caractères) l'accompagne : elle s'écrit sous le titre de la rangée.
 * L'auteur peut aussi choisir lui-même la case d'un numéro, dans l'aperçu (`picking`, grid-svg.tsx).
 */
export function MysteryPanel({
  edit,
  mystery,
  onUpdated,
  picking,
  onCancelPick,
}: {
  /** Modifier la grille : conservée ou brouillon (lib/grid-source.ts). */
  edit: GridSource["edit"];
  mystery: Mystery | null | undefined;
  onUpdated: (grid: GridData) => void;
  /** Le numéro choisi dans l'aperçu, sa lettre et le nombre de cases qui peuvent le recevoir. */
  picking?: { number: number; letter: string; candidates: number } | null;
  onCancelPick?: () => void;
}) {
  const [draft, setDraft] = useState(mystery?.word ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // Sans mot, le panneau reste fermé : un bouton « Ajouter » suffit à dire que ça existe
  const [open, setOpen] = useState(false);

  // Le mot affiché suit le serveur : posé, changé ou retiré ailleurs (annulation, autre onglet)
  useEffect(() => setDraft(mystery?.word ?? ""), [mystery?.word]);

  const [clueDraft, setClueDraft] = useState(mystery?.clue ?? "");
  useEffect(() => setClueDraft(mystery?.clue ?? ""), [mystery?.clue]);
  const clueUnchanged = clueDraft.trim() === (mystery?.clue ?? "");

  const hint = mysteryProblem(draft);
  const unchanged = Boolean(mystery) && normalizeMystery(draft) === mystery?.word;

  const send = async (body: Record<string, unknown>) => {
    setPending(true);
    setError(null);
    try {
      const updated = await edit(body);
      onUpdated(updated.grid);
    } catch (sendError) {
      if (sendError instanceof ApiError && sendError.data.reason === "mystery_letters_missing") setError(sendError.message);
      else toast.error(sendError instanceof Error ? sendError.message : "Le mot mystère n'a pas pu être enregistré.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="space-y-3 rounded-[20px] border-[1.5px] border-trait p-5">
      <h2 className="text-[17px] font-bold">
        Mot mystère <span className="font-normal text-attenue">(facultatif)</span>
      </h2>
      {!mystery && !open ? (
        <>
          <p className="text-sm text-attenue">
            Des cases numérotées dont les lettres, remises dans l&apos;ordre, forment un mot à deviner : un prénom,
            « MERCI »…
          </p>
          <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
            <Plus className="mr-1 h-4 w-4" />
            Ajouter un mot mystère
          </Button>
        </>
      ) : (
        <>
          {mystery && <p className="text-sm text-attenue">Tu peux le garder, le changer ou le retirer.</p>}
          <form
            className="space-y-1"
            onSubmit={(event) => {
              event.preventDefault();
              if (!hint && draft.trim() && !unchanged) void send({ mystery_word: draft.trim() });
            }}
          >
            <label htmlFor="mystery-word" className="text-sm font-medium">
              Le mot
            </label>
            <div className="flex gap-2">
              <Input
                id="mystery-word"
                placeholder="Ex : MARIE"
                maxLength={40}
                value={draft}
                disabled={pending}
                className="font-grille uppercase tracking-wide"
                onChange={(event) => {
                  setDraft(event.target.value);
                  setError(null);
                }}
                aria-invalid={hint || error ? true : undefined}
              />
              <Button type="submit" size="sm" className="h-9" disabled={pending || Boolean(hint) || !draft.trim() || unchanged}>
                {mystery ? "Changer" : "Placer"}
              </Button>
            </div>
            {hint && <p className="text-xs text-destructive">{hint}</p>}
            {error && (
              <p role="alert" className="text-xs text-destructive">
                {error}
              </p>
            )}
          </form>
        </>
      )}
      {mystery && (
        <>
          <form
            className="space-y-1"
            onSubmit={(event) => {
              event.preventDefault();
              if (!pending && !clueUnchanged) void send({ mystery_clue: clueDraft.trim() });
            }}
          >
            <label htmlFor="mystery-clue" className="text-sm font-medium">
              Sa définition <span className="font-normal text-attenue">(facultatif)</span>
            </label>
            <div className="flex gap-2">
              <Input
                id="mystery-clue"
                placeholder="Ex : Elle fête ses 80 ans"
                maxLength={120}
                value={clueDraft}
                disabled={pending}
                onChange={(event) => setClueDraft(event.target.value)}
              />
              <Button type="submit" size="sm" className="h-9" disabled={pending || clueUnchanged}>
                Enregistrer
              </Button>
            </div>
            {mystery.clue && (
              <Button type="button" size="sm" variant="ghost" className="-ml-2" disabled={pending} onClick={() => void send({ mystery_clue: "" })}>
                Retirer la définition
              </Button>
            )}
          </form>

          <div className="space-y-2 rounded-[14px] bg-sauge p-4 text-sm">
            <p className="font-semibold">D&apos;où viennent ses lettres</p>
            {(mystery.broken ?? []).length > 0 && (
              <p className="flex items-start gap-1.5 text-amber-700">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Incomplet : {brokenDescription(mystery)}, et aucune case libre ne porte cette lettre. Remets-la dans la
                grille, ou change de mot.
              </p>
            )}
            {picking ? (
              <div role="status" className="space-y-2">
                <p>
                  <strong>
                    Le {picking.number} ({picking.letter}) est choisi.
                  </strong>{" "}
                  {picking.candidates
                    ? `Clique l’une des ${picking.candidates > 1 ? `${picking.candidates} cases surlignées` : "case surlignée"}.`
                    : `Aucune autre case ne porte un ${picking.letter}.`}
                </p>
                <Button type="button" size="sm" variant="outline" onClick={onCancelPick}>
                  Annuler
                </Button>
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-attenue">
                  <span>
                    <kbd className="kbd">Tab</kbd> jusqu&apos;au numéro
                  </span>
                  <span>
                    <kbd className="kbd">←</kbd> <kbd className="kbd">→</kbd> case suivante
                  </span>
                  <span>
                    <kbd className="kbd">Entrée</kbd> la choisir
                  </span>
                </p>
              </div>
            ) : (
              <p className="text-attenue">
                Une case par lettre a été choisie, loin de tes mots. Pour en changer une, clique son numéro dans
                l&apos;aperçu, puis une case surlignée : elle porte la même lettre.
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={pending}
              // Une autre seed : d'autres cases aussi bonnes, quand la grille en offre
              onClick={() => void send({ mystery_word: mystery.word, mystery_seed: Math.floor(Math.random() * 1_000_000) })}
            >
              <Shuffle className="mr-1 h-4 w-4" />
              Tirer d&apos;autres cases
            </Button>
            <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={() => void send({ mystery_word: "" })}>
              Retirer le mot mystère
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
