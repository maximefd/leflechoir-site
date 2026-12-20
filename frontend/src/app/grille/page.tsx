import { type Metadata } from "next";
import { GrillePartagee } from "@/components/grille-api/grille-partagee";
import { site } from "@/config/site";

// Une grille de l'API ouverte (ADR 0032), contenue dans son lien : rien à indexer, chaque adresse est une grille privée
export const metadata: Metadata = {
  title: "Une grille de mots fléchés",
  // L'aperçu des liens partagés (SMS, WhatsApp) : une grille faite dans l'éditeur comme par un assistant IA
  description: `Une grille de mots fléchés préparée rien que pour toi : à jouer en ligne, sur téléphone ou ordinateur, ou à imprimer.`,
  robots: { index: false, follow: true },
};

export default function GrillePage() {
  return (
    // La largeur de la grille du jour (jouer-une-grille.tsx) : en max-w-3xl, la grille partagée ne faisait que 260 px
    // de large sur ordinateur, définitions illisibles (vérification du 19/12/2026)
    <main className="container mx-auto max-w-6xl p-4 md:p-8">
      <h1 className="text-[32px] font-extrabold leading-tight tracking-[-0.02em] md:text-[40px]">Une grille de mots fléchés</h1>
      <p className="mt-2 text-muted-foreground">Préparée rien que pour toi, sur {site.name}.</p>
      {/* Pour un assistant IA qui ouvre la page sans JavaScript : ce qu'elle fait, au lieu d'une page vide */}
      <noscript>
        <p className="mt-4">
          Cette page affiche la grille de mots fléchés contenue dans son adresse (après le « # ») : on la joue en ligne,
          on l&apos;imprime ou on l&apos;enregistre. Elle a besoin de JavaScript ; la grille n&apos;est jamais envoyée au
          serveur.
        </p>
      </noscript>
      <div className="mt-6">
        <GrillePartagee />
      </div>
    </main>
  );
}
