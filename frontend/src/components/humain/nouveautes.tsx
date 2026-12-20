import Link from "next/link";
import { NOUVEAUTES, type Etiquette, type Nouveaute } from "@/content/nouveautes";

const STYLES: Record<Etiquette, string> = {
  Nouveau: "bg-jaune text-encre",
  Article: "bg-sauge text-encre",
  Corrigé: "border-[1.5px] border-encre bg-white text-encre",
};

const leJour = (date: string, annee = false) =>
  new Date(`${date}T12:00:00Z`)
    .toLocaleDateString("fr-FR", { day: "numeric", month: "long", ...(annee ? { year: "numeric" } : {}), timeZone: "UTC" })
    .replace(/^1 /, "1er ");

/** Une nouvelle : la date, l'étiquette, la phrase de l'auteur, et le lien s'il y en a un. */
export function EntreeNouveaute({ entree, annee = false }: { entree: Nouveaute; annee?: boolean }) {
  return (
    <li className="grid gap-x-4 gap-y-1 border-t border-trait py-4 first:border-t-0 sm:grid-cols-[9rem_minmax(0,1fr)]">
      <div className="flex items-center gap-2 sm:flex-col sm:items-start">
        <span className={`rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${STYLES[entree.etiquette]}`}>{entree.etiquette}</span>
        <time dateTime={entree.date} className="text-sm text-attenue">
          {leJour(entree.date, annee)}
        </time>
      </div>
      <p className="text-[16px] leading-relaxed">
        {entree.texte}
        {entree.lien && (
          <>
            {" "}
            <Link href={entree.lien.href} className="font-medium underline underline-offset-4">
              {entree.lien.texte}
            </Link>
            .
          </>
        )}
      </p>
    </li>
  );
}

/** Le bloc du bas de l'accueil : les trois dernières nouvelles, puis la page complète. */
export function QuoiDeNeufAccueil() {
  return (
    <section aria-labelledby="quoi-de-neuf" className="mt-16">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="quoi-de-neuf" className="text-[26px] font-extrabold tracking-[-0.01em]">Quoi de neuf&nbsp;?</h2>
        <Link href="/quoi-de-neuf" className="text-[16px] font-medium underline underline-offset-4">
          Toutes les nouvelles
        </Link>
      </div>
      <p className="mt-1 text-[16px] text-attenue">Ce que j’ai ajouté, écrit ou réparé ces derniers temps.</p>
      <ul className="mt-4">
        {NOUVEAUTES.slice(0, 3).map((entree) => (
          <EntreeNouveaute key={`${entree.date}-${entree.texte.slice(0, 20)}`} entree={entree} />
        ))}
      </ul>
    </section>
  );
}
