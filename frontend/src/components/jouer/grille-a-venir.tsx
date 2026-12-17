"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { JouerUneGrille } from "@/components/jouer/jouer-une-grille";
import { linkClass } from "@/components/legal/section";
import { LOADERS, aujourdhui } from "@/content/grilles";
import type { GrilleJson } from "@/content/grilles/types";
import { useEstAdmin } from "@/hooks/use-est-admin";
import { titreDuJour } from "@/lib/seo";

/**
 * Une grille datée d'après le build (page-grille.tsx) : avant son jour (heure de Paris), elle annonce sa date et
 * renvoie à la grille du jour ; le jour venu, elle se charge et se joue. Le choix se fait dans le navigateur.
 * L'administrateur, lui, la joue dès maintenant, avec un bandeau qui le lui rappelle (retour de l'auteur, 17/12/2026).
 */
export function GrilleAVenir({ date }: { date: string }) {
  const [etat, setEtat] = useState<"attente" | "a-venir" | GrilleJson>("attente");
  const { estAdmin, enCours } = useEstAdmin();
  const parue = date <= aujourdhui();

  useEffect(() => {
    if (enCours) return;
    if (!parue && !estAdmin) {
      setEtat("a-venir");
      return;
    }
    LOADERS[date]().then((module) => setEtat(module.default));
  }, [date, parue, estAdmin, enCours]);

  const titre = titreDuJour(date);
  const jour = titre.replace("Mots fléchés du ", "");
  if (typeof etat === "object") {
    if (parue) return <JouerUneGrille data={etat} />;
    return (
      <>
        <p role="status" className="border-b bg-muted px-4 py-2 text-center text-sm">
          Avant-première : cette grille paraîtra le {jour}. Tu la vois parce que tu es l&apos;administrateur.
        </p>
        <JouerUneGrille data={etat} />
      </>
    );
  }
  return (
    <main className="container mx-auto max-w-3xl p-4 md:p-8" aria-busy={etat === "attente"}>
      <h1 className="text-[32px] font-extrabold leading-tight tracking-[-0.02em] md:text-[40px]">{titre}</h1>
      {etat === "a-venir" && (
        <p className="mt-4 text-lg text-muted-foreground">
          Cette grille paraîtra le {jour}. En attendant,{" "}
          <Link href="/jouer" className={linkClass}>joue la grille du jour</Link>.
        </p>
      )}
    </main>
  );
}
