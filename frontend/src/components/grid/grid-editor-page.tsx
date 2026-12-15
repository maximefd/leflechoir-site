"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { GridEditor } from "@/components/grid/grid-editor";

/**
 * Lit l'adresse et ouvre l'éditeur : une grille conservée (`?id=12`), ou le brouillon sans compte gardé dans ce
 * navigateur (`?brouillon=<id>`, ou aucun identifiant : le plus récent ; ADR 0038 et 0041).
 */
export function GridEditorFromAddress() {
  const params = useSearchParams();
  const id = params.get("id");

  if (id === null) {
    const draftId = params.get("brouillon");
    return <GridEditor key={draftId ?? ""} gridId={null} draftId={draftId} />;
  }

  const gridId = Number(id);
  if (!Number.isInteger(gridId) || gridId < 1) {
    return (
      <main className="container mx-auto max-w-2xl p-4 text-center md:p-8">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em]">Grille introuvable</h1>
        <p className="mt-3 text-[16px] text-attenue">Cette adresse ne désigne aucune grille.</p>
        <Button asChild className="mt-6">
          <Link href="/grids">Retour à mes grilles</Link>
        </Button>
      </main>
    );
  }
  return <GridEditor key={gridId} gridId={gridId} />;
}
