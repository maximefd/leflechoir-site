"use client";

import { useEffect, useState } from "react";

import { DEFAULT_PDF_LOOK, PDF_STYLES, PDF_TEINTES, teinteOf, type PageFormat, type PdfLook } from "@/lib/grid-export";

/** Le dernier style et la dernière teinte choisis, gardés sur l'appareil : on ne les redemande pas à chaque impression */
const STYLE_KEY = "pdf-style";
const TEINTE_KEY = "pdf-teinte";

export function usePdfLook() {
  const [look, setLook] = useState<PdfLook>(DEFAULT_PDF_LOOK);
  useEffect(() => {
    try {
      const style = window.localStorage.getItem(STYLE_KEY);
      const teinte = window.localStorage.getItem(TEINTE_KEY);
      setLook((current) => ({
        style: PDF_STYLES.find((entry) => entry.id === style)?.id ?? current.style,
        teinte: PDF_TEINTES.find((entry) => entry.id === teinte)?.id ?? current.teinte,
      }));
    } catch {
      // Stockage refusé (navigation privée) : l'allure par défaut
    }
  }, []);
  const choose = (next: PdfLook) => {
    setLook(next);
    try {
      window.localStorage.setItem(STYLE_KEY, next.style);
      window.localStorage.setItem(TEINTE_KEY, next.teinte);
    } catch {
      // Le choix vaut pour cette fois
    }
  };
  return [look, choose] as const;
}

/** La vignette d'un style, à la teinte choisie : un coin de page, pour choisir sans lire */
const swatchOf = (style: PdfLook["style"], accent: string, clair: string) =>
  style === "affiche" ? accent : `linear-gradient(${accent} 0 18%, ${clair} 18% 55%, #ffffff 55%)`;

/**
 * Le choix du style et de la teinte du PDF, à côté du format (étape 3 de l'éditeur, impression depuis Générer).
 * Les teintes valent pour les deux styles (choix de l'auteur, 20/12/2026).
 */
export function PdfStyleChoice({ value, onChange }: { value: PdfLook; onChange: (look: PdfLook) => void }) {
  const teinte = teinteOf(value.teinte);
  return (
    <div>
      <p className="text-sm font-medium" id="style-pdf">
        Style
      </p>
      <div role="radiogroup" aria-labelledby="style-pdf" className="mt-2 flex flex-wrap gap-2">
        {PDF_STYLES.map((entry) => (
          <button
            key={entry.id}
            type="button"
            role="radio"
            aria-checked={value.style === entry.id}
            onClick={() => onChange({ ...value, style: entry.id })}
            title={entry.hint}
            className={`flex h-9 items-center gap-2 rounded-full border-[1.5px] pl-2 pr-4 text-sm font-semibold ${
              value.style === entry.id ? "border-encre bg-jaune" : "border-trait hover:border-encre"
            }`}
          >
            <span
              aria-hidden
              className="size-5 rounded-[5px] border border-encre/30"
              style={{ background: swatchOf(entry.id, teinte.accent, teinte.clair) }}
            />
            {entry.label}
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm font-medium" id="teinte-pdf">
        Teinte <span className="font-normal text-attenue">· {teinte.label}</span>
      </p>
      <div role="radiogroup" aria-labelledby="teinte-pdf" className="mt-1.5 flex flex-wrap gap-1">
        {PDF_TEINTES.map((entry) => (
          <button
            key={entry.id}
            type="button"
            role="radio"
            aria-checked={value.teinte === entry.id}
            aria-label={entry.label}
            title={entry.label}
            onClick={() => onChange({ ...value, teinte: entry.id })}
            className={`grid size-11 place-items-center rounded-full border-[2.5px] ${
              value.teinte === entry.id ? "border-encre" : "border-transparent hover:border-trait"
            }`}
          >
            <span aria-hidden className="size-8 rounded-full border border-encre/20" style={{ background: entry.accent }} />
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Le format de la page : A3 pour l'afficher, A5 pour la glisser dans une carte. Le même choix dans l'éditeur (étape 3)
 * et dans « Imprimer ta grille » de Générer (vérification du 19/12/2026).
 */
export function PdfFormatChoice({ value, onChange }: { value: PageFormat; onChange: (format: PageFormat) => void }) {
  return (
    <div>
      <p className="text-sm font-medium" id="format-pdf">Format</p>
      <div role="radiogroup" aria-labelledby="format-pdf" className="mt-2 flex gap-2">
        {(["a3", "a4", "a5"] as const).map((format) => (
          <button
            key={format}
            type="button"
            role="radio"
            aria-checked={value === format}
            onClick={() => onChange(format)}
            className={`h-9 rounded-full border-[1.5px] px-4 text-sm font-semibold ${
              value === format ? "border-encre bg-jaune" : "border-trait hover:border-encre"
            }`}
          >
            {format.toUpperCase()}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-xs text-attenue">A3 pour l&apos;afficher, A5 pour la glisser dans une carte.</p>
    </div>
  );
}
