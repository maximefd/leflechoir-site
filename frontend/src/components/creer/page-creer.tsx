"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { Check, Hourglass, List, Pencil, Search } from "lucide-react";
import { site } from "@/config/site";
import { GrilleDessin } from "@/components/creer/grille-dessin";
import { LIENS_AIDE } from "@/components/layout/rubriques";
import { wordProblem } from "@/lib/mots-saisis";
import { cn } from "@/lib/utils";

/** Générer : une grille remplie autour de POING et PENNY (les mots de l'exemple, en jaune) */
const GENERER = ["#S#A#D", "FERMAI", "#POING", "MAI#ON", "#R#UNE", "PENNY#", "##AIME", "EVITAT", "#ETETE"];
const GENERER_JAUNE = ["1-2", "2-2", "3-2", "4-2", "5-2", "0-5", "1-5", "2-5", "3-5", "4-5"];
/** À la main : trois mots déjà posés, et la colonne où trois mots entrent encore */
const A_LA_MAIN = ["#S#C#.", "SUSHIS", "#PIANO", ".E.T..", "#RESTE"];
const A_LA_MAIN_JAUNE = ["3-0", "3-1", "3-2", "3-3", "3-4"];
const ENTRENT = ["CHATS", "CHAOS", "CHARS"];

const ICONES: Record<string, ReactNode> = {
  "/search": <Search className="size-5" aria-hidden />,
  "/mots": <List className="size-5" aria-hidden />,
  "/creer-des-mots-fleches": <Pencil className="size-5" aria-hidden />,
};

const bouton =
  "inline-flex h-14 items-center rounded-full bg-foreground px-7 text-[19px] font-semibold text-background no-underline hover:bg-foreground/85";

function Coche({ children }: { children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <Check className="mt-1 size-5 shrink-0" aria-hidden />
      <span>{children}</span>
    </li>
  );
}

/**
 * La page « Créer » (charte B7, validée le 10/12/2026) : deux grandes cartes de même poids, « Générer » et « À la
 * main », puis les mots croisés et ce qui aide, même sur papier (les anciens « Outils »). Arrivé de l'accueil avec un
 * mot (`?mot=PIANO`), la page le rappelle : il suit le visiteur dans les deux voies.
 */
export function PageCreer() {
  const [mot, setMot] = useState("");
  const [change, setChange] = useState(false);
  const [saisie, setSaisie] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);

  // Lu après le montage : l'export statique ne connaît pas la requête
  useEffect(() => {
    const lu = new URLSearchParams(window.location.search).get("mot")?.normalize("NFC").trim().toUpperCase() ?? "";
    if (lu && !wordProblem(lu)) setMot(lu);
  }, []);

  const valider = (event: FormEvent) => {
    event.preventDefault();
    const texte = saisie.normalize("NFC").trim().toUpperCase();
    const probleme = texte ? wordProblem(texte) : null;
    if (probleme) return setErreur(probleme);
    setMot(texte);
    setChange(false);
    window.history.replaceState(null, "", texte ? `/creer?mot=${encodeURIComponent(texte)}` : "/creer");
  };

  const avecMot = (chemin: string) => (mot ? `${chemin}${chemin.includes("?") ? "&" : "?"}mot=${encodeURIComponent(mot)}` : chemin);

  return (
    <main className="mx-auto max-w-[1200px] px-4 pt-8 pb-20 md:px-10 md:pt-12">
      <h1 className="text-[44px] leading-none font-extrabold tracking-[-0.04em] md:text-[64px]">Créer une grille</h1>

      {change ? (
        <form onSubmit={valider} className="mt-5 flex flex-wrap items-center gap-3" noValidate>
          <label htmlFor="mot-creer" className="text-[17px]">
            Ton mot
          </label>
          <input
            id="mot-creer"
            value={saisie}
            onChange={(event) => {
              setSaisie(event.target.value);
              setErreur(null);
            }}
            autoFocus
            autoComplete="off"
            autoCapitalize="characters"
            className="h-11 w-48 rounded-full border-2 border-foreground bg-jaune px-4 font-grille text-xl font-bold tracking-[0.06em] uppercase"
          />
          <button type="submit" className="h-11 rounded-full bg-foreground px-5 font-semibold text-background">
            Valider
          </button>
          {erreur && (
            <p role="alert" className="w-full text-attenue">
              {erreur}
            </p>
          )}
        </form>
      ) : mot ? (
        <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 text-[17px]">
          Ton mot
          <span className="rounded-full bg-jaune px-3 py-1 font-grille text-xl font-bold tracking-[0.06em]">{mot}</span>
          t’attend dans les deux cas.
          <button
            type="button"
            onClick={() => {
              setSaisie(mot);
              setChange(true);
            }}
            className="font-semibold underline underline-offset-4"
          >
            Changer
          </button>
        </p>
      ) : null}

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <section aria-labelledby="voie-generer" className="flex flex-col rounded-[28px] bg-sauge p-7 md:p-10">
          <div className="flex flex-wrap justify-between gap-8">
            <div className="max-w-[30ch] min-w-[220px] flex-1">
              <h2 id="voie-generer" className="text-[40px] leading-none font-extrabold tracking-[-0.03em] md:text-[48px]">
                Générer
              </h2>
              <p className="mt-5 text-lg leading-relaxed">
                Le moteur remplit la grille autour des mots que tu as choisis. Tu corriges la grille comme tu le souhaites. Tu
                écris tes définitions.
              </p>
              <ul className="mt-5 flex flex-col gap-3 text-[17px]">
                <Coche>Mots obligatoires et mots souhaités</Coche>
                <Coche>Petite, moyenne, grande ou sur mesure</Coche>
              </ul>
            </div>
            <GrilleDessin lignes={GENERER} jaune={GENERER_JAUNE} taille={22} className="self-start" />
          </div>
          <div className="mt-auto pt-10">
            <Link href={avecMot("/grid")} className={bouton}>
              Générer une grille
            </Link>
            <p className="mt-4 text-[15px] text-attenue">Gratuit de bout en bout, jusqu’au PDF</p>
          </div>
        </section>

        <section aria-labelledby="voie-main" className="flex flex-col rounded-[28px] bg-sauge p-7 md:p-10">
          <div className="flex flex-wrap justify-between gap-8">
            <div className="max-w-[30ch] min-w-[220px] flex-1">
              <h2 id="voie-main" className="text-[40px] leading-none font-extrabold tracking-[-0.03em] md:text-[48px]">
                À la main
              </h2>
              <p className="mt-5 text-lg leading-relaxed">
                Tu choisis une taille de grille. Tu remplis tes mots un par un. {site.name} te souffle ce qui entre encore avec
                les nouvelles contraintes.
              </p>
              <ul className="mt-5 flex flex-col gap-3 text-[17px]">
                <Coche>Taille libre, de 4 à 20 cases de côté</Coche>
                <Coche>Annuler, rétablir, enregistré au fil de l’eau</Coche>
              </ul>
              <p className="mt-4 flex gap-3 text-[15px] text-attenue">
                <Hourglass className="mt-0.5 size-4 shrink-0" aria-hidden />
                Plus long, mais déjà un jeu.
              </p>
            </div>
            <div className="self-start">
              <GrilleDessin lignes={A_LA_MAIN} jaune={A_LA_MAIN_JAUNE} taille={30} />
              <p className="mt-3 text-sm text-attenue">Plus que trois mots entrent ici :</p>
              <ul className="mt-2 flex max-w-[180px] flex-wrap gap-2" aria-label="Les mots qui entrent encore">
                {ENTRENT.map((entre, index) => (
                  <li
                    key={entre}
                    className={cn(
                      "rounded-full px-3 py-1 font-grille text-[15px] font-bold tracking-[0.04em]",
                      index === 0 ? "bg-jaune" : "bg-background shadow-[0_0_0_1.5px_var(--trait)]",
                    )}
                  >
                    {entre}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-3 pt-8">
            <Link href={avecMot("/grids/new")} className={bouton}>
              Créer à la main
            </Link>
            <p className="text-[15px] text-attenue">Gratuit de bout en bout, jusqu’au PDF</p>
          </div>
        </section>
      </div>

      <section aria-labelledby="voie-croises" className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-4 rounded-[28px] border-2 border-trait px-7 py-6">
        <GrilleDessin lignes={["..#", ".A.", "#.."]} jaune={["1-1"]} genre="croises" taille={14} className="border-2" />
        <div className="min-w-[240px] flex-1">
          <h2 id="voie-croises" className="flex flex-wrap items-center gap-3 text-2xl font-extrabold">
            Mots croisés
            <span className="rounded-full bg-jaune px-2.5 py-0.5 text-sm font-semibold">Nouveau</span>
          </h2>
          <p className="mt-1 text-[17px] text-attenue">
            Cases noires, définitions à côté de la grille. Le même éditeur, réglé pour les mots croisés.
          </p>
        </div>
        <Link href="/creer-des-mots-croises" className="text-[17px] font-semibold underline underline-offset-4">
          Créer des mots croisés
        </Link>
      </section>

      <nav aria-labelledby="pour-aider" className="mt-12 flex flex-wrap items-center gap-x-9 gap-y-4 border-t border-trait pt-8">
        <h2 id="pour-aider" className="text-xl font-extrabold">
          Pour t’aider, même sur papier
        </h2>
        {LIENS_AIDE.map((lien) => (
          <Link key={lien.href} href={lien.href} title={lien.texte} className="inline-flex items-center gap-2.5 text-lg font-semibold no-underline hover:underline">
            {ICONES[lien.href]}
            {lien.label}
          </Link>
        ))}
      </nav>
    </main>
  );
}
