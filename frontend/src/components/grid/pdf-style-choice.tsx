"use client";

import { useEffect, useState } from "react";

import { DEFAULT_PDF_STYLE, PDF_STYLES, type PdfStyle } from "@/lib/grid-export";

/** Le dernier style choisi, gardé sur l'appareil : on ne le redemande pas à chaque impression */
const KEY = "pdf-style";

export function usePdfStyle() {
  const [style, setStyle] = useState<PdfStyle>(DEFAULT_PDF_STYLE);
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(KEY);
      if (PDF_STYLES.some((entry) => entry.id === saved)) setStyle(saved as PdfStyle);
    } catch {
      // Stockage refusé (navigation privée) : le style par défaut
    }
  }, []);
  const choose = (next: PdfStyle) => {
    setStyle(next);
    try {
      window.localStorage.setItem(KEY, next);
    } catch {
      // Le choix vaut pour cette fois
    }
  };
  return [style, choose] as const;
}

/** Une vignette par style : un coin de page à ses couleurs, pour choisir sans lire */
const SWATCH: Record<PdfStyle, string> = {
  couleurs: "linear-gradient(#ffe14a 0 18%, #e6eee2 18% 55%, #ffffff 55%)",
  affiche: "linear-gradient(#ffe14a 0 100%)",
};

/** Le choix du style du PDF, à côté du format (étape 3 de l'éditeur, impression depuis Générer) */
export function PdfStyleChoice({ value, onChange }: { value: PdfStyle; onChange: (style: PdfStyle) => void }) {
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
            aria-checked={value === entry.id}
            onClick={() => onChange(entry.id)}
            title={entry.hint}
            className={`flex h-9 items-center gap-2 rounded-full border-[1.5px] pl-2 pr-4 text-sm font-semibold ${
              value === entry.id ? "border-encre bg-jaune" : "border-trait hover:border-encre"
            }`}
          >
            <span aria-hidden className="size-5 rounded-[5px] border border-encre/30" style={{ background: SWATCH[entry.id] }} />
            {entry.label}
          </button>
        ))}
      </div>
    </div>
  );
}
