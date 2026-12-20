"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GridSvg } from "@/components/grid/grid-svg";
import { DEMO_DEFINITIONS, DEMO_GRID } from "@/components/home/demo-grid";
import { MiniCase } from "@/components/home/mini-case";
import { LogoMark } from "@/components/brand/logo";
import { site } from "@/config/site";
import { wordProblem } from "@/lib/mots-saisis";

/** Les cases de PIANO dans la grille d'exemple : le mot qui compte, en jaune */
const PIANO = ["1-2", "2-2", "3-2", "4-2", "5-2"];

/** Les quatre étapes, en liste sous « Et sur papier » (revue avec l'auteur le 14/12/2026) : des phrases complètes,
 * valables pour Générer comme pour À la main */
const ETAPES = [
  { titre: "Choisis ta grille", texte: "Une taille, et si tu veux, les mots qui comptent pour toi : un prénom, une ville, un souvenir." },
  {
    titre: "Remplis-la",
    texte:
      "Le moteur la remplit en quelques secondes autour de tes mots. Tu préfères la faire toi-même ? On te propose les mots qui tiennent aux croisements.",
  },
  {
    titre: "Écris tes définitions",
    texte: "Une par mot, à même la grille. C’est là qu’elle devient la tienne : clins d’œil, souvenirs, petites blagues.",
  },
  { titre: "Imprime-la", texte: "Le PDF sort prêt à offrir, avec la solution en seconde page. Gratuit, de bout en bout." },
];

/** Le mot mystère de la grille imprimée d'exemple (« Spécial musique ») */
const SOLO = ["S", "O", "L", "O"];

/**
 * L'accueil (charte B7, maquettes validées le 10/12/2026) : un seul appel « Créer », avec un mot qui compte pour soi
 * (facultatif) ; le choix entre Générer et À la main vient sur l'écran suivant (`/creer?mot=…`). Puis la grille du jour, le papier,
 * les quatre étapes et les questions fréquentes (`children`).
 */
export function Landing({ children }: { children?: ReactNode }) {
  const router = useRouter();
  const [mot, setMot] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);

  const creer = (event: FormEvent) => {
    event.preventDefault();
    const texte = mot.normalize("NFC").trim().toUpperCase();
    if (!texte) return router.push("/creer");
    const probleme = wordProblem(texte);
    if (probleme) return setErreur(probleme);
    router.push(`/creer?mot=${encodeURIComponent(texte)}`);
  };

  return (
    <main>
      <section className="mx-auto max-w-[1200px] px-4 pt-8 md:px-10 md:pt-9">
        <h1 className="max-w-[11em] text-[44px] leading-[0.96] font-extrabold tracking-[-0.04em] text-balance md:text-[88px] md:leading-[0.94]">
          Des mots fléchés pour ceux que tu aimes
        </h1>
        <div className="mt-8 grid grid-cols-1 items-start gap-x-[72px] gap-y-10 md:mt-11 md:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-7 pt-2">
            <p className="max-w-[28ch] text-[19px] leading-[1.45] md:text-[23px]">
              Un prénom, un souvenir, la ville d’un mariage : fais-en une vraie grille, à offrir ou à imprimer.
            </p>
            <form onSubmit={creer} className="flex flex-col gap-3" noValidate>
              <label htmlFor="mot-accueil" className="text-[17px] font-semibold">
                Un mot qui compte pour toi <span className="font-normal text-attenue">(facultatif)</span>
              </label>
              <div className="flex gap-2.5">
                <input
                  id="mot-accueil"
                  type="text"
                  value={mot}
                  onChange={(event) => {
                    setMot(event.target.value);
                    setErreur(null);
                  }}
                  placeholder="PIANO"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  aria-invalid={erreur ? true : undefined}
                  aria-describedby="mot-accueil-aide"
                  className="h-16 min-w-0 flex-1 rounded-full border-[3px] border-foreground bg-jaune px-[22px] font-grille text-[30px] font-bold tracking-[0.06em] uppercase placeholder:text-foreground/35 md:text-[34px]"
                />
                <button type="submit" className="h-16 shrink-0 rounded-full bg-foreground px-6 text-xl font-semibold text-background hover:bg-foreground/85">
                  Créer
                </button>
              </div>
              <p id="mot-accueil-aide" className="text-[17px] text-attenue" role={erreur ? "alert" : undefined}>
                {erreur ?? "Ensuite, tu choisis : le moteur remplit la grille autour, ou tu la fais à la main."}
              </p>
            </form>
            {/* Le petit encart de la nouveauté (audit SEO du 15/12) : il mène à la page des mots croisés */}
            <Link
              href="/creer-des-mots-croises"
              className="inline-flex w-fit items-center gap-3 rounded-full border-[1.5px] border-trait py-1.5 pr-4 pl-1.5 text-[17px] font-semibold text-foreground no-underline hover:border-foreground"
            >
              <span className="rounded-full bg-jaune px-2.5 py-0.5 text-sm font-semibold">Nouveau</span>
              Les mots croisés aussi
              <span aria-hidden>→</span>
            </Link>
          </div>
          <div className="mx-auto w-full max-w-[520px] md:max-w-none" role="img" aria-label="Exemple : une grille construite autour de PIANO">
            <GridSvg grid={DEMO_GRID} variant="edition" definitions={DEMO_DEFINITIONS} litCells={PIANO} />
          </div>
        </div>
      </section>

      <MiniCase />

      <section aria-labelledby="sur-papier" className="mx-auto grid max-w-[1200px] items-center gap-12 px-4 py-20 md:grid-cols-2 md:gap-20 md:px-10 md:py-28">
        {/* La première page du PDF « En couleurs », le style par défaut (choix de l'auteur, 15/12/2026). Sur téléphone,
            elle vient après « Et sur papier » (retour de l'auteur, 15/12/2026) ; à gauche du texte sur ordinateur. */}
        <figure className="order-last mx-auto w-full md:order-first max-w-[300px] overflow-hidden bg-background shadow-[0_2px_6px_rgba(23,21,15,0.08),0_20px_48px_rgba(23,21,15,0.14)]" aria-label="Exemple de grille imprimée">
          <div className="flex items-start justify-between border-t-[5px] border-jaune bg-sauge px-6 pt-4 pb-3.5">
            <div>
              <p className="text-lg leading-tight font-extrabold">Spécial musique</p>
              <p className="mt-1.5 inline-block rounded-full bg-background px-2 py-0.5 text-[10px] font-bold">Mots fléchés · 6 × 7 cases</p>
            </div>
            <LogoMark size={26} fleche />
          </div>
          <div className="px-6 pt-4">
            <div className="flex gap-1">
              {SOLO.map((_, index) => (
                <span key={index} className="relative size-5 border-[1.5px] border-foreground">
                  <span className="absolute top-0 left-0.5 text-[8px] leading-none font-bold">{index + 1}</span>
                </span>
              ))}
            </div>
            <p className="mt-1 text-[11px] italic">Morceau pour un seul musicien</p>
            <div className="mt-3 mb-5 shadow-[5px_5px_0_#c9d8c0]">
              <GridSvg grid={DEMO_GRID} variant="vierge" definitions={DEMO_DEFINITIONS} definitionFill="#e6eee2" />
            </div>
          </div>
          <figcaption className="flex items-center justify-between border-b-[3px] border-jaune bg-sauge px-6 py-2.5 text-[10px] text-attenue">
            <span className="flex items-center gap-1.5 font-bold text-foreground">
              <LogoMark size={14} fleche />
              {site.name}
            </span>
            Solution en page 2
          </figcaption>
        </figure>
        <div>
          <h2 id="sur-papier" className="text-[40px] leading-[1.05] font-extrabold tracking-[-0.02em] md:text-[56px]">
            Et sur papier
          </h2>
          <p className="mt-5 max-w-[34ch] text-[19px] leading-relaxed">
            Une grille imprimée, avec tes mots et tes définitions : c’est la plus jolie façon de l’offrir. Glisse-la dans une
            carte, pose-la sur la table d’anniversaire.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link
              href="/creer"
              className="inline-flex h-12 items-center rounded-full bg-foreground px-7 text-[17px] font-semibold text-background no-underline hover:bg-foreground/85"
            >
              Créer
            </Link>
            <p className="text-[15px] text-attenue">Le PDF est gratuit, solution comprise.</p>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="etapes"
        className="mx-auto grid max-w-[1200px] items-start gap-10 px-4 pt-4 pb-20 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-16 md:px-10 md:pb-28"
      >
        <div className="flex flex-col items-start gap-4">
          <h2 id="etapes" className="text-balance text-[34px] leading-[1.05] font-extrabold tracking-[-0.025em] md:text-[44px]">
            Comment ça marche&nbsp;?
          </h2>
          <p className="text-[19px] leading-relaxed text-attenue md:text-[20px]">De ton idée à la grille imprimée, en quatre étapes gratuites.</p>
          <div className="mt-2 hidden flex-col items-start gap-4 md:flex">
            <Link
              href="/creer"
              className="inline-flex h-14 items-center rounded-full bg-foreground px-8 text-[19px] font-semibold text-background no-underline hover:bg-foreground/85"
            >
              Créer ma grille
            </Link>
            <Link
              href="/creer-des-mots-fleches"
              className="text-[17px] font-semibold text-foreground underline decoration-jaune-vif decoration-[3px] underline-offset-[5px]"
            >
              Comment s’y prendre : le guide
            </Link>
          </div>
        </div>
        <ol className="flex flex-col gap-9">
          {ETAPES.map((etape, index) => (
            <li key={etape.titre} className="relative flex items-start gap-5">
              {index < ETAPES.length - 1 && (
                <span aria-hidden className="absolute top-11 -bottom-9 left-[21px] w-0.5 bg-trait" />
              )}
              <span
                aria-hidden
                className="relative z-[1] inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-jaune font-grille text-[21px] font-bold"
              >
                {index + 1}
              </span>
              <div className="pt-2.5">
                <h3 className="text-2xl leading-tight font-extrabold tracking-[-0.02em]">{etape.titre}</h3>
                <p className="mt-2 max-w-[46ch] text-[18px] leading-normal text-attenue">{etape.texte}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="flex flex-col items-start gap-4 md:hidden">
          <Link
            href="/creer"
            className="inline-flex h-14 items-center rounded-full bg-foreground px-8 text-[19px] font-semibold text-background no-underline hover:bg-foreground/85"
          >
            Créer ma grille
          </Link>
          <Link
            href="/creer-des-mots-fleches"
            className="text-[17px] font-semibold text-foreground underline decoration-jaune-vif decoration-[3px] underline-offset-[5px]"
          >
            Comment s’y prendre : le guide
          </Link>
        </div>
      </section>

      {children && <div className="mx-auto max-w-[1200px] px-4 pb-20 md:px-10 md:pb-28">{children}</div>}
    </main>
  );
}
