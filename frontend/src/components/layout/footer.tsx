import Link from "next/link";
import { LienQuoiDeNeuf } from "@/components/humain/lien-quoi-de-neuf";
import { site } from "@/config/site";
import { LogoMark } from "@/components/brand/logo";

/**
 * Le pied de page (charte B7 ; maquette S-Commun revue avec l'auteur le 14/12/2026), sur fond sauge, avec le logo et le
 * message du site :
 * - sur ordinateur et tablette, trois colonnes titrées (Créer ; Jouer et lire ; Le site), et seule la phrase sur la
 *   mesure d'audience en dessous ;
 * - sur téléphone, deux colonnes de quatre liens, puis une petite ligne (Quoi de neuf ?, qui fait le site, mentions…).
 * La phrase sur la mesure mène à la page confidentialité (et au refus d'être compté).
 */
export function Footer() {
  const lien = "text-foreground no-underline hover:underline";
  const petit = "text-attenue no-underline hover:underline";
  const titre = "text-sm font-bold uppercase tracking-[0.08em] text-attenue";
  return (
    <footer className="bg-sauge">
      <div className="mx-auto flex max-w-[1200px] flex-wrap gap-x-10 gap-y-8 px-5 pt-14 text-[17px] md:px-10">
        <div className="flex flex-[2_1_260px] flex-col gap-3">
          <Link href="/" className="flex items-center gap-2.5 no-underline">
            <LogoMark size={32} />
            <span className="text-[22px] font-extrabold tracking-[-0.02em] whitespace-nowrap">{site.name}</span>
          </Link>
          {/* Le message du site, choisi par l'auteur (14/12/2026) : la phrase courte partout, l'explication là où il y a
              la place (pas sur téléphone) */}
          <p className="font-bold">Tes mots. Tes définitions. Ta grille.</p>
          <p className="hidden max-w-[40ch] text-attenue md:block">
            Crée gratuitement des mots fléchés ou croisés personnalisés, à offrir à ceux que tu aimes.
          </p>
        </div>

        {/* Ordinateur et tablette : trois colonnes titrées */}
        <nav aria-label="Créer" className="hidden flex-[1_1_160px] flex-col gap-2.5 md:flex">
          <p className={titre}>Créer</p>
          <Link href="/grid" className={lien}>Générer une grille</Link>
          <Link href="/grids/new" className={lien}>Créer à la main</Link>
          <Link href="/creer-des-mots-croises" className={lien}>Mots croisés</Link>
          <Link href="/creer-des-mots-fleches" className={lien}>Le guide</Link>
          <Link href="/mots-fleches-ia" className={lien}>Avec une IA</Link>
          <Link href="/developpeurs" className={lien}>API</Link>
        </nav>
        <nav aria-label="Jouer et lire" className="hidden flex-[1_1_160px] flex-col gap-2.5 md:flex">
          <p className={titre}>Jouer et lire</p>
          <Link href="/jouer" className={lien}>La grille du jour</Link>
          <Link href="/articles" className={lien}>Articles</Link>
          <Link href="/mots" className={lien}>Listes de mots</Link>
          <LienQuoiDeNeuf className={lien} />
        </nav>
        <nav aria-label="Le site" className="hidden flex-[1_1_160px] flex-col gap-2.5 md:flex">
          <p className={titre}>Le site</p>
          <Link href="/a-propos" className={lien}>Qui fait le site</Link>
          <Link href="/contact" className={lien}>Contact</Link>
          <Link href="/privacy" className={lien}>Confidentialité</Link>
          <Link href="/legal" className={lien}>Mentions légales</Link>
          <Link href="/terms" className={lien}>Conditions</Link>
          <Link href="/sources" className={lien}>Sources</Link>
        </nav>

        {/* Téléphone : deux colonnes de quatre */}
        <nav aria-label="Pied de page" className="grid w-full grid-cols-2 gap-x-6 gap-y-2.5 md:hidden">
          <div className="flex flex-col gap-2.5">
            <Link href="/grid" className={lien}>Générer une grille</Link>
            <Link href="/grids/new" className={lien}>Créer à la main</Link>
            <Link href="/creer-des-mots-croises" className={lien}>Mots croisés</Link>
            <Link href="/creer-des-mots-fleches" className={lien}>Le guide</Link>
          </div>
          <div className="flex flex-col gap-2.5">
            <Link href="/jouer" className={lien}>La grille du jour</Link>
            <Link href="/articles" className={lien}>Articles</Link>
            <Link href="/contact" className={lien}>Contact</Link>
            <Link href="/privacy" className={lien}>Confidentialité</Link>
          </div>
        </nav>
      </div>
      <div className="mx-auto max-w-[1200px] px-5 pt-10 pb-8 md:px-10">
        <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2.5 border-t border-trait pt-[18px] text-[15px]">
          <nav aria-label="Informations" className="flex flex-wrap gap-x-[18px] gap-y-1.5 md:hidden">
            <LienQuoiDeNeuf className={petit} />
            <Link href="/a-propos" className={petit}>Qui fait le site</Link>
            <Link href="/legal" className={petit}>Mentions légales</Link>
            <Link href="/terms" className={petit}>Conditions</Link>
            <Link href="/sources" className={petit}>Sources</Link>
          </nav>
          <Link href="/privacy#audience" className={petit}>
            Les visites sont comptées sans cookie ni script tiers.
          </Link>
        </div>
      </div>
    </footer>
  );
}
