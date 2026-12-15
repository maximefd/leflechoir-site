import { type Metadata } from "next";
import Link from "next/link";
import { formatDate } from "@/components/articles/article-view";
import { site } from "@/config/site";
import { LISTED } from "@/content/articles";
import { readingMinutes } from "@/content/articles/types";
import { VIGNETTE_GUIDE, VignetteGrille, type Vignette } from "@/components/articles/vignette-grille";
import { publicPage } from "@/lib/seo";

/**
 * La liste des articles : créer une grille, le plaisir de jouer, les coulisses du métier,
 * le jeu dans le monde. « Articles » est un nom provisoire : l'auteur choisit le nom de la rubrique.
 */
/**
 * La description que montrent Google et Bing : les sujets des articles publiés (le guide, l'article sur les IA, le jeu
 * dans le monde), « mots fléchés » dès les premiers mots, 155 caractères au plus. Jamais les sujets des brouillons :
 * une description que la page ne tient pas, le moteur la remplace. À revoir à chaque article publié.
 */
const DESCRIPTION =
  "Comment créer une grille de mots fléchés, pourquoi ChatGPT et les IA les ratent, découvrir le jeu dans le monde : nos articles.";

export const metadata: Metadata = publicPage({ path: "/articles", title: "Articles sur les mots fléchés", description: DESCRIPTION });

/** Le guide existait avant la rubrique : il y figure comme un article */
const GUIDE = {
  href: "/creer-des-mots-fleches",
  title: "Comment créer des mots fléchés : de l’idée à la grille",
  chapo: "Dessiner la grille, la remplir, écrire les définitions : une grille de 7 sur 9 construite pas à pas, à la main.",
  published: "2026-09-30",
  draft: false,
};

type Entree = {
  href: string;
  title: string;
  chapo: string;
  published: string;
  minutes: number | null;
  draft?: boolean;
  vignette?: Vignette;
};

const surTitre = (item: Entree) =>
  <>
    <time dateTime={item.published}>{formatDate(item.published)}</time>
    {item.minutes ? ` · ${item.minutes} min de lecture` : " · Le guide"}
    {item.draft && <span className="ml-2 rounded-full bg-jaune px-2 py-0.5 text-xs font-semibold text-encre">Brouillon</span>}
  </>;

export default function ArticlesPage() {
  const items: Entree[] = [
    ...LISTED.map((article) => ({
      href: `/articles/${article.slug}`,
      title: article.title,
      chapo: article.chapo,
      published: article.published,
      minutes: readingMinutes(article),
      draft: article.draft,
      // L'illustration de l'article lui-même, s'il en a une (sinon, pas de vignette)
      vignette: article.illustrations?.[0] && { rows: article.illustrations[0].rows, label: article.illustrations[0].titre },
    })),
    { ...GUIDE, minutes: null, vignette: VIGNETTE_GUIDE },
  ].sort((a, b) => b.published.localeCompare(a.published));
  // À la une : le dernier article publié (un brouillon n'y monte pas)
  const une = items.find((item) => !item.draft && item.minutes) ?? items[0];
  const autres = items.filter((item) => item !== une);

  return (
    <main className="mx-auto max-w-[1200px] px-5 pt-8 pb-4 md:px-10">
      <h1 className="text-[44px] font-extrabold leading-[0.98] tracking-[-0.03em] md:text-[64px]">Articles</h1>
      <p className="mt-4 max-w-[52ch] text-[19px] md:text-[21px]">
        Pour ceux qui jouent comme pour ceux qui créent leurs grilles : des astuces, l’histoire du jeu, quelques
        expériences. Et dans chaque article, une petite grille à résoudre.
      </p>

      <Link
        href={une.href}
        className="group mt-10 grid items-center gap-8 rounded-[28px] bg-sauge p-6 text-encre md:grid-cols-[auto_1fr] md:gap-14 md:px-12 md:py-11"
      >
        {une.vignette && (
          <>
            <span className="md:hidden">
              <VignetteGrille vignette={une.vignette} taille={28} />
            </span>
            <span className="hidden md:block">
              <VignetteGrille vignette={une.vignette} taille={46} />
            </span>
          </>
        )}
        <div className="flex flex-col gap-3.5">
          <span className="text-base text-attenue">{surTitre(une)}</span>
          <h2 className="text-[30px] font-extrabold leading-[1.04] tracking-[-0.025em] md:text-[44px]">{une.title}</h2>
          <p className="text-[18px] md:text-[19px]">{une.chapo}</p>
          <span className="font-semibold underline underline-offset-4 group-hover:decoration-jaune-vif">Lire l’article</span>
        </div>
      </Link>

      <ul className="mt-12">
        {autres.map((item) => (
          <li key={item.href} className="border-t-2 border-sauge">
            <Link href={item.href} className="group flex items-start gap-10 py-7 text-encre">
              <span className="flex min-w-0 max-w-[760px] flex-1 flex-col gap-1.5">
                <span className="text-base text-attenue">{surTitre(item)}</span>
                <h2 className="text-[22px] font-extrabold leading-[1.15] tracking-[-0.015em] group-hover:underline group-hover:decoration-jaune-vif md:text-[28px]">
                  {item.title}
                </h2>
                <span className="text-[17px] text-attenue md:text-[18px]">{item.chapo}</span>
              </span>
              {item.vignette && (
                <span className="hidden shrink-0 sm:block">
                  <VignetteGrille vignette={item.vignette} taille={16} />
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-14 text-[17px] text-attenue">
        Une question sur les mots fléchés que personne ne traite ? <Link href="/contact" className="text-encre underline underline-offset-4">Écris-moi</Link>,
        elle fera peut-être le prochain article {site.nameAfterDe}.
      </p>
    </main>
  );
}
