"use client";

import { useEffect, useMemo, useState } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/** Au moins 2,4 s d'animation, même quand le moteur répond plus vite (jamais affichées). */
export const ATTENTE_MIN_MS = 2400;

const ALPHABET = "ESAITNRULODCMPÉVQFBGHJXYZK";
const TICK = 90;

/** Un tirage stable d'une case à l'autre : la même grille d'attente pour la même taille. */
const hash = (n: number) => {
  let x = (n + 0x9e3779b9) | 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};

type Etape = { cle: "placer" | "verifier" | "cacher"; texte: string; fin: number };

/**
 * L'attente de la génération (maquettes B7, « Des mots qui cherchent ») : tes mots d'abord, puis, ligne par ligne,
 * des lettres essayées en gris avant la bonne ; un reflet vérifie chaque colonne, puis le mot mystère se cache.
 * Le temps se partage 4/3/2/1 (placer, vérifier, cacher, grille finie), ou 5/4/1 sans mot mystère, sur la durée
 * annoncée par l'API. Si le moteur traîne, la dernière étape reste active avec « Grille serrée, encore un instant. »
 * Avec « réduire les animations » : les étapes en texte, sans défilement ni lettres essayées.
 */
export function AttenteMots({
  width,
  height,
  mots,
  mystere,
  startedAt,
  expected,
  prete,
}: {
  width: number;
  height: number;
  mots: string[];
  mystere: string;
  startedAt: number;
  /** Durée annoncée par l'API (`expected_s`), en secondes ; `null` avant le premier événement. */
  expected: number | null;
  /** La grille est arrivée et l'attente minimale est passée : la dernière étape se coche. */
  prete: boolean;
}) {
  const [now, setNow] = useState(() => Date.now());
  const [reduit, setReduit] = useState(false);
  useEffect(() => {
    setReduit(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const timer = window.setInterval(() => setNow(Date.now()), TICK);
    return () => window.clearInterval(timer);
  }, []);

  const etapes: Etape[] = mystere
    ? [
        { cle: "placer", texte: "Je place les mots…", fin: 0.4 },
        { cle: "verifier", texte: "Je vérifie les mots…", fin: 0.7 },
        { cle: "cacher", texte: `Je cache ${mystere}…`, fin: 0.9 },
      ]
    : [
        { cle: "placer", texte: "Je place les mots…", fin: 0.5 },
        { cle: "verifier", texte: "Je vérifie les mots…", fin: 0.9 },
      ];
  const duree = Math.max(ATTENTE_MIN_MS, (expected ?? 4) * 1000);
  const ecoule = now - startedAt;
  const f = prete ? 1 : Math.min(0.9, ecoule / duree);
  const enCours = etapes.findIndex((etape) => f < etape.fin);
  const serree = !prete && ecoule > duree * 1.1;

  // Les cases : quelques cases de définition (grisées), le reste à remplir dans l'ordre de lecture, tes mots d'abord
  const cases = useMemo(() => {
    const premieres = mots.join("").replace(/[^A-ZÀ-Ý]/g, "");
    let lettre = 0;
    return Array.from({ length: width * height }, (_, i) => {
      const x = i % width;
      const y = Math.floor(i / width);
      const definition = (x === 0 && y % 2 === 0) || (y === 0 && x % 2 === 0) || hash(i * 7 + width) < 0.1;
      if (definition) return { definition: true, finale: "" };
      const finale = lettre < premieres.length ? premieres[lettre] : ALPHABET[Math.floor(hash(i * 31 + height) * 18)];
      lettre += 1;
      return { definition: false, finale };
    });
  }, [width, height, mots]);
  const lettres = cases.filter((c) => !c.definition).length;
  const finPlacer = etapes[0].fin;
  const remplies = prete ? lettres : Math.floor(Math.min(1, f / finPlacer) * lettres);
  // Le reflet de la vérification passe de colonne en colonne
  const debutVerif = finPlacer;
  const finVerif = etapes[1].fin;
  const reflet = f >= debutVerif && f < finVerif ? Math.floor(((f - debutVerif) / (finVerif - debutVerif)) * width) : -1;
  // Le mot mystère se cache : ses lettres s'allument une à une sur des cases tirées au sort
  const cachees = useMemo(() => {
    const indices = cases.map((c, i) => (c.definition ? -1 : i)).filter((i) => i >= 0);
    return [...mystere.replace(/ /g, "")].map((_, k) => indices[Math.floor(hash(k * 13 + width * height) * indices.length)]);
  }, [cases, mystere, width, height]);
  const nbCachees = mystere && f >= finVerif ? Math.ceil(Math.min(1, (f - finVerif) / 0.1) * cachees.length) : 0;
  const tic = Math.floor(now / TICK);

  const cote = Math.max(14, Math.min(34, Math.floor(420 / Math.max(width, height))));
  let rang = -1;

  return (
    <div className="flex flex-col items-center gap-6 md:flex-row md:items-start">
      {!reduit && (
        <div aria-hidden className="shrink-0 rounded-[4px] bg-background p-3">
          <div
            className="grid border-[1.5px] border-foreground"
            style={{ gridTemplateColumns: `repeat(${width}, ${cote}px)`, gridAutoRows: `${cote}px` }}
          >
            {cases.map((c, i) => {
              const x = i % width;
              if (c.definition) return <span key={i} className="border-[0.5px] border-foreground/60 bg-case-def" />;
              rang += 1;
              const remplie = rang < remplies;
              // Les trois dernières lettres posées hésitent encore, en gris
              const essai = remplie && rang >= remplies - 3 && !prete;
              const lettre = !remplie ? "" : essai ? ALPHABET[Math.floor(hash(i * 3 + tic) * ALPHABET.length)] : c.finale;
              const numero = cachees.slice(0, nbCachees).indexOf(i);
              return (
                <span
                  key={i}
                  className={cn(
                    "flex items-center justify-center border-[0.5px] border-foreground/60 font-grille font-bold leading-none transition-colors",
                    essai ? "text-graphite/50" : "text-foreground",
                    x === reflet && "bg-[#fff1a8]",
                    numero >= 0 && "bg-jaune",
                  )}
                  style={{ fontSize: cote * 0.6 }}
                >
                  {lettre}
                </span>
              );
            })}
          </div>
        </div>
      )}
      <div className="w-full max-w-xs space-y-3">
        <p className="text-xl font-extrabold tracking-[-0.02em]">Des mots qui cherchent</p>
        <ol className="space-y-2 text-[17px]">
          {etapes.map((etape, index) => {
            const faite = prete || (enCours === -1 ? true : index < enCours);
            const active = !prete && (index === enCours || (enCours === -1 && index === etapes.length - 1));
            return (
              <li key={etape.cle} className={cn("flex items-center gap-2", active ? "font-semibold" : faite ? "text-attenue" : "text-attenue/60")}>
                <span className="flex size-5 items-center justify-center">
                  {faite && !active ? <Check className="size-4" aria-hidden /> : active ? <span className="size-2 animate-pulse rounded-full bg-jaune-vif" /> : null}
                </span>
                {etape.texte}
              </li>
            );
          })}
        </ol>
        <div aria-hidden className="h-1.5 w-full overflow-hidden rounded-full bg-trait">
          <div className="h-full rounded-full bg-foreground transition-[width] duration-100 ease-linear" style={{ width: `${Math.round(f * 100)}%` }} />
        </div>
        <p role="status" className="text-[15px] font-semibold">
          {prete ? "Ta grille est prête." : serree ? "Grille serrée, encore un instant." : (etapes[enCours] ?? etapes[etapes.length - 1]).texte}
        </p>
      </div>
    </div>
  );
}
