import { type Metadata } from "next";
import Link from "next/link";
import { FaqDepliable } from "@/components/faq/faq-depliable";
import { Landing } from "@/components/home/landing";
import { QuoiDeNeufAccueil } from "@/components/humain/nouveautes";
import { site } from "@/config/site";
import { QUESTIONS_ACCUEIL, QUESTIONS_PLUS } from "@/content/faq-accueil";
import { faqPageJsonLd, publicPage } from "@/lib/seo";

export const metadata: Metadata = publicPage({
  path: "/",
  description: `${site.name} génère une grille de mots fléchés autour de tes mots, ou t'aide à la faire à la main, et maintenant des mots croisés : tu la modifies, écris tes définitions et l'imprimes.`,
});

// Données structurées : ce qu'est le site, et ses questions fréquentes, pour les moteurs de recherche et de réponse IA
// (#113, #134)
const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebApplication",
      name: site.name,
      url: site.url,
      description: site.description,
      inLanguage: site.lang,
      applicationCategory: "DesignApplication",
      operatingSystem: "Navigateur web",
      offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
    },
    faqPageJsonLd([...QUESTIONS_ACCUEIL, ...QUESTIONS_PLUS]),
  ],
};

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        // Échapper « < » : une chaîne de la configuration ne peut pas fermer la balise
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
      />
      <Landing>
        <FaqDepliable questions={QUESTIONS_ACCUEIL} suite={QUESTIONS_PLUS} />
        {/* Une ligne discrète, pour les assistants et les moteurs plus que pour les visiteurs */}
        <p className="mt-10 text-[15px] text-attenue">
          Aussi :{" "}
          <Link href="/mots-fleches-ia" className="underline underline-offset-4">
            créer des mots fléchés avec ChatGPT, Claude ou Le Chat
          </Link>
          {" · "}
          <Link href="/developpeurs" className="underline underline-offset-4">
            l&apos;API pour les développeurs
          </Link>
        </p>
        <QuoiDeNeufAccueil />
      </Landing>
    </>
  );
}
