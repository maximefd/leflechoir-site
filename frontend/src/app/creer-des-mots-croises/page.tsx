import { PageMotsCroises } from "@/components/creer/page-mots-croises";
import { QUESTIONS_CROISES } from "@/content/faq-croises";
import { faqPageJsonLd, publicPage } from "@/lib/seo";

export const metadata = publicPage({
  path: "/creer-des-mots-croises",
  title: "Créer des mots croisés en ligne, gratuitement",
  description:
    "Crée tes mots croisés en ligne : dessine la grille, remplis-la avec les mots qui entrent encore, écris tes définitions et imprime-la en PDF, solution comprise. Gratuit.",
});

export default function Page() {
  return (
    <>
      <script
        type="application/ld+json"
        // Échapper « < » : une chaîne ne peut pas fermer la balise
        dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", ...faqPageJsonLd(QUESTIONS_CROISES) }).replace(/</g, "\\u003c") }}
      />
      <PageMotsCroises />
    </>
  );
}
