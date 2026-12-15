import { type Metadata } from "next";
import { Suspense } from "react";
import { NewGrid } from "@/components/grid/new-grid";
// Hors des moteurs (une page outil, presque sans texte : le guide et /creer-des-mots-croises portent la recherche),
// mais ses liens se suivent. Choix de l'auteur du 15/12/2026, depuis que l'éditeur s'ouvre sans compte.
export const metadata: Metadata = {
  title: "Créer une grille à la main",
  description: "Une grille de mots fléchés ou de mots croisés, à remplir à la main.",
  robots: { index: false, follow: true },
};

/** <Suspense> : Next l'exige autour de useSearchParams (`?type=croises`) dans un export statique. */
export default function NewGridPage() {
  return (
    <Suspense>
      <NewGrid />
    </Suspense>
  );
}
