import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { site } from "@/config/site";
import { GrilleDessin } from "@/components/creer/grille-dessin";
import { FaqDepliable } from "@/components/faq/faq-depliable";
import { QUESTIONS_CROISES } from "@/content/faq-croises";

/** « Au bord de l'eau » : la grille d'exemple, ses définitions rangées par ligne et par colonne */
const EXEMPLE = ["CRABES", "EAU#SI", "N#DITE", "TRAC#R", "#ACIER", "OSE#TA"];
const ROMAINS = ["I", "II", "III", "IV", "V", "VI"];
const HORIZONTALEMENT = "I. Ils marchent de côté. II. Élément liquide. – Note. III. Appelée. V. Métal des ancres.";
const VERTICALEMENT = "1. Centaine. 2. Dieu du soleil. – Rien à signaler. 3. Il en faut pour plonger. 6. Chaîne de montagnes.";

/** À la main : la grille commencée, et la ligne où un mot entre encore */
const COMMENCEE = ["CRABES", "E....#", "N#....", "T....#", "#.....", "...#.."];

const ETAPES_MAIN = [
  { titre: "Dessine la grille", texte: "Choisis la taille, noircis les cases. L’éditeur te montre la part de cases noires." },
  { titre: "Remplis avec les suggestions", texte: "À chaque lettre, les mots qui entrent encore. Tes propres mots passent aussi." },
  { titre: "Écris et imprime", texte: "Les définitions se rangent en Horizontalement et Verticalement. Le PDF donne la grille et sa solution." },
];

const principal =
  "inline-flex h-12 items-center gap-2 rounded-full bg-foreground px-6 text-[17px] font-semibold text-background no-underline hover:bg-foreground/85";
const secondaire =
  "inline-flex h-12 items-center gap-2 rounded-full border-[1.5px] border-trait bg-background px-6 text-[17px] font-semibold no-underline";

/** Le bouton de la génération des mots croisés : grisé, « bientôt » (choix de l'auteur du 01/12/2026) */
function GenererBientot() {
  return (
    <span aria-disabled="true" className="inline-flex h-12 cursor-not-allowed items-center gap-2.5 rounded-full bg-case-def px-6 text-[17px] font-semibold text-attenue">
      Générer des mots croisés
      <span className="rounded-full bg-background px-2 py-0.5 text-[13px]">bientôt</span>
    </span>
  );
}

/**
 * La page « Créer des mots croisés » (maquette B7, validée le 10/12/2026), qui porte la requête dans les moteurs et
 * mène à l'éditeur réglé pour les mots croisés. La génération automatique y est annoncée, grisée « bientôt » : la
 * création à la main passe devant.
 */
export function PageMotsCroises() {
  return (
    <main className="mx-auto max-w-[1200px] px-4 pt-6 pb-20 md:px-10">
      <nav aria-label="Fil d’Ariane" className="text-[15px] text-attenue">
        <Link href="/creer" className="text-attenue underline underline-offset-2">
          Créer
        </Link>{" "}
        / Mots croisés
      </nav>

      <section className="mt-8 grid items-start gap-12 md:grid-cols-2">
        <div>
          <span className="rounded-full bg-jaune px-2.5 py-1 text-sm font-semibold">Nouveau</span>
          <h1 className="mt-5 text-[44px] leading-none font-extrabold tracking-[-0.04em] md:text-[60px]">Créer des mots croisés</h1>
          <p className="mt-6 max-w-[40ch] text-[19px] leading-relaxed">
            Construis ta grille case par case : {site.name} te souffle les mots qui entrent encore. Ensuite, tu écris tes
            définitions et tu l’imprimes. Bientôt, il la remplira aussi autour de tes mots.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/grids/new?type=croises" className={principal}>
              Créer à la main <ArrowRight className="size-4" aria-hidden />
            </Link>
            <GenererBientot />
          </div>
          <p className="mt-4 text-[15px] text-attenue">Gratuit de bout en bout, jusqu’au PDF.</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-[16px] bg-sauge px-5 py-4">
            <GrilleDessin lignes={["#."]} taille={14} className="border-2" />
            <div className="min-w-[200px] flex-1">
              <p className="font-semibold">Non merci, je veux faire des mots fléchés</p>
              <p className="text-sm text-attenue">Les définitions dans la grille, avec une flèche vers leur mot.</p>
            </div>
            <p className="flex gap-4 text-[15px] font-semibold">
              <Link href="/grid" className="underline underline-offset-4">Générer</Link>
              <Link href="/grids/new" className="underline underline-offset-4">À la main</Link>
            </p>
          </div>
        </div>

        <figure className="rounded-[20px] bg-background p-6 shadow-[0_1px_3px_rgba(23,21,15,0.08),0_16px_40px_rgba(23,21,15,0.14)]" aria-label="Exemple : des mots croisés, « Au bord de l’eau »">
          <p className="text-center text-xl font-extrabold">Au bord de l’eau</p>
          <div className="mt-4 flex justify-center">
            <div className="grid grid-cols-[auto_auto] gap-x-2 gap-y-1">
              <span />
              <span className="grid grid-cols-6 text-center text-sm text-attenue" style={{ width: 6 * 42 + 5 + 6 }}>
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <span key={n}>{n}</span>
                ))}
              </span>
              <span className="grid grid-rows-6 pt-[3px] text-right text-sm text-attenue">
                {ROMAINS.map((r) => (
                  <span key={r} className="flex h-[43px] items-center justify-end">
                    {r}
                  </span>
                ))}
              </span>
              <GrilleDessin lignes={EXEMPLE} genre="croises" taille={42} />
            </div>
          </div>
          <figcaption className="mt-5 grid gap-5 text-sm sm:grid-cols-2">
            <p>
              <strong className="block">Horizontalement</strong>
              {HORIZONTALEMENT}
            </p>
            <p>
              <strong className="block">Verticalement</strong>
              {VERTICALEMENT}
            </p>
          </figcaption>
        </figure>
      </section>

      <section aria-labelledby="facons" className="mt-20">
        <h2 id="facons" className="text-[34px] leading-[1.05] font-extrabold tracking-[-0.02em] md:text-[40px]">
          Comment ça marche
        </h2>
        <div className="mt-8 grid gap-6 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className="rounded-[28px] bg-sauge p-7 md:p-9">
            <span className="rounded-full bg-background px-2.5 py-1 text-sm font-semibold">Plus long, plus de défi</span>
            <div className="mt-6 flex flex-wrap items-center gap-6">
              <GrilleDessin lignes={COMMENCEE} genre="croises" pale={["1-1", "2-1", "3-1"]} taille={22} />
              <p className="text-sm text-attenue">
                Entre encore :{" "}
                <span className="ml-1 rounded-full bg-jaune px-3 py-1 font-grille text-[15px] font-bold tracking-[0.04em] text-foreground">EAU</span>
              </p>
            </div>
            <h3 className="mt-6 text-2xl font-extrabold">Créer à la main</h3>
            <ol className="mt-5 flex flex-col gap-5">
              {ETAPES_MAIN.map((etape, index) => (
                <li key={etape.titre} className="flex gap-4">
                  <span aria-hidden className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-jaune font-extrabold">
                    {index + 1}
                  </span>
                  <span>
                    <strong className="block text-lg">{etape.titre}</strong>
                    <span className="text-attenue">{etape.texte}</span>
                  </span>
                </li>
              ))}
            </ol>
            <div className="mt-7">
              <Link href="/grids/new?type=croises" className={principal}>
                Créer à la main <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          </div>
          <div className="flex flex-col rounded-[28px] border-2 border-dashed border-trait p-7 md:p-9">
            <span className="self-start rounded-full bg-case-def px-2.5 py-1 text-sm font-semibold">Bientôt</span>
            <h3 className="mt-6 text-2xl font-extrabold">Générer automatiquement</h3>
            <p className="mt-3 text-attenue">
              Tu donneras tes mots et la taille de la grille ; le moteur remplira la grille autour, placera les cases noires et
              numérotera. Pour les mots fléchés, c’est déjà là.
            </p>
            <div className="mt-auto pt-7">
              <Link href="/grid" className={secondaire}>
                Générer des mots fléchés <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <FaqDepliable questions={QUESTIONS_CROISES} style="cartes" className="mt-20" />

      <section aria-labelledby="premiere" className="mt-20 rounded-[28px] bg-sauge px-7 py-9 md:px-10">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <h2 id="premiere" className="text-[28px] leading-tight font-extrabold tracking-[-0.02em] md:text-[32px]">
            Ta première grille de mots croisés
          </h2>
          <Link href="/grids/new?type=croises" className={principal}>
            Créer à la main <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        <p className="mt-5 text-[15px]">
          Non merci, je veux faire des mots fléchés :{" "}
          <Link href="/grid" className="underline underline-offset-2">les générer</Link> ou{" "}
          <Link href="/grids/new" className="underline underline-offset-2">les créer à la main</Link>.
        </p>
      </section>
    </main>
  );
}
