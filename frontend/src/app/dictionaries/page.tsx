import { type Metadata } from "next";
import { Suspense } from "react";
import { DictionariesClientLayout } from "@/components/dictionary/dictionaries-client-layout";
import { privatePage } from "@/lib/seo";

export const metadata: Metadata = privatePage({
  title: "Mes dictionnaires",
  description: "Mets de côté les mots de ton monde, par sujet : ils prennent place dans les grilles que tu génères.",
});

/** La liste (/dictionaries) et un dictionnaire (/dictionaries?id=3) : export statique, l'identifiant passe en paramètre */
export default function DictionariesPage() {
  return (
    <Suspense>
      <DictionariesClientLayout />
    </Suspense>
  );
}
