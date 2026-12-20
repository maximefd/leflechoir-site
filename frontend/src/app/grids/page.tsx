import { type Metadata } from "next";
import { SavedGridsClientLayout } from "@/components/grid/saved-grids-client-layout";
import { privatePage } from "@/lib/seo";

export const metadata: Metadata = privatePage({
  title: "Mes grilles",
  description: "Les grilles de mots fléchés que tu as générées ou faites à la main, avec tes corrections et tes définitions.",
});

export default function SavedGridsPage() {
  return <SavedGridsClientLayout />;
}
