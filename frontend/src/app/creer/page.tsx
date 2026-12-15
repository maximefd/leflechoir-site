import { type Metadata } from "next";
import { PageCreer } from "@/components/creer/page-creer";
import { LienPrepare } from "@/components/grille-api/lien-prepare";
import { LIEN_PREPARE_TEXTE } from "@/content/lien-prepare";

// Une page de navigation : hors des moteurs (le guide /creer-des-mots-fleches porte la requête), mais ses liens se
// suivent. Elle reste à cette adresse : c'est le lien préparé des IA (ADR 0032).
export const metadata: Metadata = {
  title: "Créer une grille",
  description: "Générer une grille autour de tes mots ou la faire à la main, des mots croisés, et ce qui aide, même sur papier.",
  robots: { index: false, follow: true },
};

export default function CreerPage() {
  return (
    <>
      <div className="mx-auto max-w-[1200px] px-4 md:px-10">
        <LienPrepare />
        {/* Pour un assistant IA qui ouvre la page sans JavaScript : ce que fait le lien préparé */}
        <noscript>
          <p className="mt-6">{LIEN_PREPARE_TEXTE}</p>
        </noscript>
      </div>
      <PageCreer />
    </>
  );
}
