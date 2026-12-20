"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowRight, Bookmark, Check, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AuthLink } from "@/components/auth/auth-link";
import { PrintGrid } from "@/components/grid/print-grid";
import type { GridData } from "@/components/grid/grid-display";
import { useAuth } from "@/contexts/auth-context";
import { apiFetch } from "@/lib/api-client";
import { MAX_DRAFTS, canStoreDraft, draftPath, storeDraft } from "@/lib/draft-grid";

export type SavedRef = { id: number; name: string };

/** Ranger la grille dans le compte, avec la définition du mot mystère si l'auteur l'a déjà écrite. */
async function enregistrerGrille(grid: GridData): Promise<SavedRef> {
  const created = await apiFetch("/api/grids", { method: "POST", body: { grid } });
  const clue = grid.mystery?.clue?.trim();
  if (clue) await apiFetch(`/api/grids/${created.id}`, { method: "PATCH", body: { mystery_clue: clue } });
  return { id: created.id, name: created.name };
}

/**
 * Ce qu'on fait d'une grille générée (maquettes B7, actions sous la grille) : « Relire et écrire les définitions »
 * (l'éditeur), « Enregistrer la grille » (Mes grilles), puis, en retrait, « Imprimer en PDF » et « Générer une autre
 * grille ». Sans compte, l'éditeur ouvre la grille comme brouillon gardé sur l'appareil (ADR 0038) ; enregistrer
 * invite à se connecter, et la grille attend ici (last-grid).
 */
export function useActionsGrille(grid: GridData | null, saved: SavedRef | null, onSaved: (saved: SavedRef) => void) {
  const { isAuthenticated } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [invitation, setInvitation] = useState(false);

  const ranger = async () => {
    if (!grid) return null;
    if (saved) return saved;
    const ref = await enregistrerGrille(grid);
    onSaved(ref);
    queryClient.invalidateQueries({ queryKey: ["saved-grids"] });
    return ref;
  };

  const ouvrirBrouillon = () => {
    if (!grid) return;
    // Plusieurs grilles sur l'appareil (ADR 0041) : chacune son brouillon, rien n'est remplacé
    if (!canStoreDraft()) {
      toast.error(`Tu as déjà ${MAX_DRAFTS} grilles sur cet appareil. Supprimes-en dans « Mes grilles », ou range-les dans un compte gratuit.`);
      return;
    }
    const id = storeDraft({ name: null, defaultName: `Mots fléchés ${grid.width}×${grid.height}`, grid, definitions: {}, notes: "", promptDismissed: false, startFill: grid.fill_ratio ?? 1 });
    router.push(draftPath(id));
  };

  const ecrire = async () => {
    if (!grid || busy) return;
    if (!isAuthenticated) {
      ouvrirBrouillon();
      return;
    }
    setBusy(true);
    try {
      const ref = await ranger();
      if (ref) router.push(`/grids/edit?id=${ref.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "La grille n'a pas pu être enregistrée.");
      setBusy(false);
    }
  };

  const enregistrer = async () => {
    if (!grid || busy) return;
    if (!isAuthenticated) {
      setInvitation(true);
      return;
    }
    setBusy(true);
    try {
      await ranger();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "La grille n'a pas pu être enregistrée.");
    } finally {
      setBusy(false);
    }
  };

  const fenetres = (
    <>
      <Dialog open={invitation} onOpenChange={setInvitation}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enregistrer ta grille</DialogTitle>
            <DialogDescription>
              Avec un compte gratuit, tes grilles se rangent dans « Mes grilles ». Celle-ci t&apos;attendra ici le temps
              de te connecter.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button asChild variant="outline">
              <AuthLink page="/login">Se connecter</AuthLink>
            </Button>
            <Button asChild>
              <AuthLink page="/register">Créer un compte gratuit</AuthLink>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );

  return { ecrire, enregistrer, busy, fenetres };
}

export function ActionsGrille({
  grid,
  saved,
  actions,
  onRegenerate,
  disabled,
}: {
  grid: GridData;
  saved: SavedRef | null;
  actions: ReturnType<typeof useActionsGrille>;
  onRegenerate: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <Button type="button" size="lg" onClick={actions.ecrire} disabled={actions.busy || disabled}>
          Relire et écrire les définitions
          <ArrowRight className="size-4" aria-hidden />
        </Button>
        {saved ? (
          <Button asChild size="lg" variant="outline">
            <Link href="/grids">
              <Check className="size-4" aria-hidden />
              Enregistrée dans Mes grilles
            </Link>
          </Button>
        ) : (
          <Button type="button" size="lg" variant="outline" onClick={actions.enregistrer} disabled={actions.busy || disabled}>
            <Bookmark className="size-4" aria-hidden />
            Enregistrer la grille
          </Button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-7 gap-y-2">
        <PrintGrid grid={grid} />
        <button
          type="button"
          onClick={onRegenerate}
          disabled={disabled}
          className="inline-flex items-center gap-2 text-[16px] text-attenue underline underline-offset-4 hover:text-foreground disabled:opacity-50"
        >
          <RefreshCw className="size-4" aria-hidden />
          Générer une autre grille
        </button>
      </div>
      {actions.fenetres}
    </div>
  );
}
