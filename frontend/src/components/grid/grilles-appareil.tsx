"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Smartphone, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GridThumbnail } from "@/components/grid/grid-thumbnail";
import { AuthLink } from "@/components/auth/auth-link";
import { draftPath, forgetDraft, listDrafts, type DraftGrid } from "@/lib/draft-grid";
import { importerBrouillon } from "@/lib/importer-brouillon";

const shapeOf = (draft: DraftGrid) =>
  Array.from({ length: draft.grid.height }, (_, y) =>
    Array.from({ length: draft.grid.width }, (_, x) =>
      draft.grid.cells.find((cell) => cell.x === x && cell.y === y)?.is_black ? "x" : "-",
    ).join(""),
  );

const quand = (iso?: string) =>
  iso && !iso.startsWith("1970")
    ? new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })
    : null;

/**
 * Les grilles faites sans compte et gardées sur cet appareil (ADR 0041). Sans compte : la liste, et l'invitation à
 * les retrouver partout. Connecté : celles qui restent ici, à ranger dans « Mes grilles » d'un geste.
 */
export function GrillesSurAppareil({ connecte }: { connecte: boolean }) {
  const queryClient = useQueryClient();
  const [drafts, setDrafts] = useState<DraftGrid[] | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => setDrafts(listDrafts()), []);

  if (drafts === null || (connecte && drafts.length === 0)) return null;

  const supprimer = (draft: DraftGrid) => {
    forgetDraft(draft.id);
    setDrafts(listDrafts());
    toast.success(`« ${draft.name ?? draft.defaultName} » est supprimée de cet appareil.`);
  };

  const ranger = async () => {
    setBusy(true);
    let rangees = 0;
    for (const draft of drafts) {
      try {
        await importerBrouillon(draft);
        forgetDraft(draft.id);
        rangees += 1;
      } catch (failure) {
        toast.error(failure instanceof Error ? failure.message : "Une grille n'a pas pu être rangée.");
        break;
      }
    }
    setDrafts(listDrafts());
    setBusy(false);
    if (rangees) {
      queryClient.invalidateQueries({ queryKey: ["saved-grids"] });
      toast.success(rangees > 1 ? `${rangees} grilles rangées dans « Mes grilles ».` : "Grille rangée dans « Mes grilles ».");
    }
  };

  return (
    <section aria-labelledby="sur-appareil" className="mx-auto mt-8 max-w-3xl rounded-[20px] bg-sauge p-5 md:p-6">
      <h2 id="sur-appareil" className="flex items-center gap-2 text-[19px] font-bold">
        <Smartphone className="size-5" aria-hidden />
        {drafts.length
          ? `${drafts.length} ${drafts.length > 1 ? "grilles" : "grille"} sur cet appareil`
          : "Aucune grille sur cet appareil"}
      </h2>
      {connecte ? (
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <p className="text-sm text-attenue">Faites avant de te connecter. Range-les avec les autres :</p>
          <Button size="sm" disabled={busy} onClick={() => void ranger()}>
            {drafts.length > 1 ? "Les ranger dans Mes grilles" : "La ranger dans Mes grilles"}
          </Button>
        </div>
      ) : (
        <p className="mt-2 text-sm text-attenue">
          Elles restent dans ce navigateur.{" "}
          <AuthLink page="/register" className="font-medium text-foreground underline underline-offset-4">
            Avec un compte gratuit
          </AuthLink>
          , tu les retrouves partout.
        </p>
      )}

      {drafts.length > 0 ? (
        <ul className="mt-4 divide-y divide-trait">
          {drafts.map((draft) => (
            <li key={draft.id} className="flex items-center gap-4 py-3">
              <div className="w-12 shrink-0">
                <GridThumbnail shape={shapeOf(draft)} croises={draft.grid.type === "crossword"} className="max-h-12" />
              </div>
              <div className="min-w-0 flex-1">
                <Link href={draftPath(draft.id!)} className="font-semibold hover:underline">
                  {draft.name ?? draft.defaultName}
                </Link>
                <p className="text-sm text-attenue">
                  {draft.grid.width} × {draft.grid.height}
                  {quand(draft.updatedAt) && ` · modifiée le ${quand(draft.updatedAt)}`}
                </p>
              </div>
              <Button asChild size="sm" variant="outline">
                <Link href={draftPath(draft.id!)}>Ouvrir</Link>
              </Button>
              <Button
                size="icon"
                variant="ghost"
                aria-label={`Supprimer ${draft.name ?? draft.defaultName} de cet appareil`}
                onClick={() => supprimer(draft)}
              >
                <Trash2 className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button asChild size="sm">
            <Link href="/grid">Générer une grille</Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/grids/new">Créer à la main</Link>
          </Button>
        </div>
      )}
    </section>
  );
}
