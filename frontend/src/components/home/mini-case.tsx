"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { GridSvg, HAND_FONT } from "@/components/grid/grid-svg";
import { GRILLES, LOADERS, aujourdhui } from "@/content/grilles";
import type { GrilleJson } from "@/content/grilles/types";
import { buildMiniGrid, specFromGeneration, type MiniWord } from "@/lib/mini-grid";
import { cn } from "@/lib/utils";

const NOMBRES = ["", "une", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix"];

/** Le jour en lettres, pour la phrase sous le titre : « Ce jeudi 10 décembre » */
function leJour(date: string): string {
  const texte = new Date(`${date}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  return `Ce ${texte.replace(/ 1 /, " 1er ")}`;
}

/**
 * « Et pour toi, une grille par jour » (accueil, charte B7) : une définition courte et facile, tirée de la vraie grille
 * du jour, à remplir dans des cases jaunes, à l'écriture du joueur. Le bouton Jouer ouvre la grille du jour, qu'on ait
 * trouvé ou non. La grille du jour se choisit dans le navigateur (le jour avance sans redéployer, ADR 0026) ; sans
 * grille ce jour-là, la section ne montre que l'invitation.
 */
export function MiniCase() {
  const [grille, setGrille] = useState<GrilleJson | null>(null);
  const [lettres, setLettres] = useState<string[]>([]);
  const champs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    const jour = aujourdhui();
    const choix = GRILLES.find((g) => g.date === jour);
    if (choix) LOADERS[choix.date]().then((module) => setGrille(module.default));
  }, []);

  const jeu = useMemo(() => {
    if (!grille) return null;
    const mini = buildMiniGrid(specFromGeneration(grille, grille.clues));
    // La plus facile : le mot le plus court d'au moins trois lettres, puis la définition la plus courte
    const mot = [...mini.words]
      .filter((word) => word.text.length >= 3 && mini.cluesByWord[word.text])
      .sort((a, b) => a.text.length - b.text.length || mini.cluesByWord[a.text].length - mini.cluesByWord[b.text].length)[0] as MiniWord | undefined;
    return mot ? { mini, mot, definition: mini.cluesByWord[mot.text] } : null;
  }, [grille]);

  useEffect(() => {
    if (jeu) setLettres(Array(jeu.mot.text.length).fill(""));
  }, [jeu]);

  const trouve = jeu ? lettres.join("") === jeu.mot.text : false;
  const plein = jeu ? lettres.every(Boolean) : false;

  const ecrire = (index: number, valeur: string) => {
    const lettre = valeur.normalize("NFD").replace(/[^a-zA-Z]/g, "").slice(-1).toUpperCase();
    setLettres((avant) => avant.map((l, i) => (i === index ? lettre : l)));
    if (lettre && index + 1 < lettres.length) champs.current[index + 1]?.focus();
  };
  const touche = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace" && !lettres[index] && index > 0) champs.current[index - 1]?.focus();
    if (event.key === "ArrowLeft" && index > 0) champs.current[index - 1]?.focus();
    if (event.key === "ArrowRight" && index + 1 < lettres.length) champs.current[index + 1]?.focus();
  };

  // La grille montre les lettres tapées dans les cases du mot, et rien d'autre
  const montree = jeu && {
    ...jeu.mini.grid,
    cells: jeu.mini.grid.cells.map((cell) => {
      if (cell.is_black) return cell;
      const rang = jeu.mot.cells.indexOf(`${cell.x}-${cell.y}`);
      return { ...cell, char: rang >= 0 ? lettres[rang] ?? "" : "" };
    }),
  };

  return (
    <section aria-labelledby="grille-par-jour" className="bg-sauge">
      <div className="mx-auto grid max-w-[1200px] items-center gap-10 px-4 py-14 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-20 md:px-10 md:py-20">
        <div className="order-2 mx-auto w-full max-w-[400px] md:order-1">
          {montree && jeu ? (
            <GridSvg grid={montree} variant="lettres" definitions={jeu.mini.definitions} litCells={jeu.mot.cells} letterFont={HAND_FONT} />
          ) : (
            <div className="aspect-[2/3] w-full bg-background" aria-hidden />
          )}
        </div>
        <div className="order-1 md:order-2">
          <h2 id="grille-par-jour" className="text-[34px] leading-[1.05] font-extrabold tracking-[-0.02em] md:text-[44px]">
            Et pour toi, une grille par jour
          </h2>
          <p className="mt-4 max-w-[38ch] text-[19px] leading-relaxed">
            {grille && jeu
              ? `${leJour(grille.date)} : ${jeu.mini.grid.width} × ${jeu.mini.grid.height} cases, ${jeu.mini.words.length} définitions, à jouer gratuitement en ligne.`
              : "Chaque jour, une nouvelle grille de mots fléchés, à jouer gratuitement en ligne."}
          </p>
          <div className="mt-6 max-w-[460px] rounded-[20px] bg-background p-6">
            {jeu && (
              <>
                <p className="text-[15px] text-attenue">Une définition de la grille du jour</p>
                <p className="mt-2 text-xl font-bold" id="mini-case-definition">
                  {jeu.definition} en {NOMBRES[jeu.mot.text.length] ?? jeu.mot.text.length} lettres
                </p>
              </>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-4">
              {jeu && (
                <div role="group" aria-labelledby="mini-case-definition" className="flex">
                  {lettres.map((lettre, index) => (
                    <input
                      key={index}
                      ref={(element) => {
                        champs.current[index] = element;
                      }}
                      value={lettre}
                      onChange={(event) => ecrire(index, event.target.value)}
                      onKeyDown={(event) => touche(index, event)}
                      aria-label={`Lettre ${index + 1}`}
                      autoComplete="off"
                      autoCapitalize="characters"
                      inputMode="text"
                      maxLength={2}
                      className={cn(
                        "size-12 border-2 border-foreground bg-jaune text-center text-[30px] text-graphite uppercase outline-none focus-visible:bg-jaune-vif focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-foreground",
                        index > 0 && "-ml-[2px]",
                      )}
                      style={{ fontFamily: `${HAND_FONT}, cursive` }}
                    />
                  ))}
                </div>
              )}
              <Link
                href="/jouer"
                className="inline-flex h-12 items-center rounded-full bg-foreground px-7 text-[17px] font-semibold text-background no-underline hover:bg-foreground/85"
              >
                Jouer
              </Link>
            </div>
            <p className="mt-3 min-h-6 text-[15px] text-attenue" role="status">
              {trouve ? "Bravo ! La suite t’attend dans la grille du jour." : plein ? "Pas tout à fait : dans la grille du jour, les mots qui se croisent t’aideront." : ""}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
