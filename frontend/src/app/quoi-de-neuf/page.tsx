import { type Metadata } from "next";
import { NOUVEAUTES } from "@/content/nouveautes";
import { EntreeNouveaute } from "@/components/humain/nouveautes";
import { publicPage } from "@/lib/seo";
import { Languette } from "@/components/humain/languette";

export const metadata: Metadata = publicPage({
  path: "/quoi-de-neuf",
  title: "Quoi de neuf ?",
  description: "Ce que l’auteur a ajouté, écrit ou réparé sur le site, mois après mois : nouvelles fonctions, articles, corrections.",
});

const leMois = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });

/** La page complète des nouvelles (lot 6), liée depuis le pied de page et le bas de l'accueil : groupées par mois. */
export default function QuoiDeNeufPage() {
  const mois = [...new Set(NOUVEAUTES.map((entree) => entree.date.slice(0, 7)))];
  return (
    <main className="container mx-auto max-w-3xl p-4 md:p-8">
      <h1 className="text-[32px] font-extrabold leading-tight tracking-[-0.02em] md:text-[40px]">Quoi de neuf&nbsp;?</h1>
      <p className="mt-2 text-[17px] text-attenue">Ce que j’ai ajouté, écrit ou réparé sur le site, du plus récent au plus ancien.</p>
      {mois.map((m) => (
        <section key={m} aria-labelledby={`mois-${m}`} className="mt-10">
          <h2 id={`mois-${m}`} className="text-[20px] font-bold first-letter:uppercase">
            {leMois(`${m}-01`)}
          </h2>
          <ul className="mt-2">
            {NOUVEAUTES.filter((entree) => entree.date.startsWith(m)).map((entree) => (
              <EntreeNouveaute key={`${entree.date}-${entree.texte.slice(0, 20)}`} entree={entree} />
            ))}
          </ul>
        </section>
      ))}
      <Languette ecran="quoi-de-neuf" toujours />
    </main>
  );
}
