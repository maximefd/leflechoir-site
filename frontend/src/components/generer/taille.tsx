"use client";

import { useEffect, useRef, useState } from "react";
import { PRESETS } from "@/lib/tailles";
import { cn } from "@/lib/utils";

export type ChampsTaille = { width: string; height: string };

/** Bornes de l'API (`GENERATED_SIDES`, backend/grid_generator.py). */
export const SIDES = { min: 5, max: 20 };
export const isSide = (side: number) => Number.isInteger(side) && side >= SIDES.min && side <= SIDES.max;

const COTES = [
  { side: "width", label: "Largeur" },
  { side: "height", label: "Hauteur" },
] as const;

/**
 * La taille de la grille (maquettes B7) : Petite, Moyenne, Grande ou Sur mesure ; « Sur mesure » ouvre deux réglettes de 5 à 20.
 * Chaque réglette a sa case, qui se règle aussi au clavier (↑ et ↓, ou le nombre tapé) : c'est elle qui porte le
 * nom « Largeur » ou « Hauteur » ; la réglette, à la souris ou au doigt, en double le geste. Les tailles d'un clic
 * sont des boutons radio natifs, masqués : les flèches passent de l'une à l'autre.
 */
export function ChoixTaille({
  value,
  onChange,
  disabled,
}: {
  value: ChampsTaille;
  onChange: (value: ChampsTaille) => void;
  disabled?: boolean;
}) {
  const largeurRef = useRef<HTMLInputElement>(null);
  const valid = isSide(Number(value.width)) && isSide(Number(value.height));
  const preset = PRESETS.find((p) => String(p.width) === value.width && String(p.height) === value.height);
  // Les réglettes ne se montrent que pour « Sur mesure » (retour de l'auteur du 15/12/2026, surtout sur téléphone) :
  // choisie d'un clic, ou parce que la taille n'est aucune des trois courantes
  const [surMesure, setSurMesure] = useState(false);
  const [focaliser, setFocaliser] = useState(false);
  const reglettes = surMesure || !preset;
  useEffect(() => {
    if (focaliser && reglettes) {
      largeurRef.current?.focus();
      setFocaliser(false);
    }
  }, [focaliser, reglettes]);
  const options = [
    ...PRESETS.map((p) => ({
      key: p.name,
      name: p.name,
      dims: `${p.width} × ${p.height}`,
      checked: preset === p && !surMesure,
      choose: () => {
        setSurMesure(false);
        onChange({ width: String(p.width), height: String(p.height) });
      },
    })),
    {
      key: "sur-mesure",
      name: "Sur mesure",
      dims: "5 à 20",
      checked: reglettes,
      choose: () => {
        setSurMesure(true);
        setFocaliser(true);
      },
    },
  ];
  const w = Number(value.width);
  const h = Number(value.height);

  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label="Tailles courantes" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {options.map((option) => (
          <label key={option.key} className="relative">
            <input
              type="radio"
              name="size-preset"
              checked={option.checked}
              onChange={option.choose}
              disabled={disabled}
              className="peer sr-only"
            />
            <span className="flex min-h-12 cursor-pointer flex-col justify-center rounded-[14px] border-[1.5px] border-trait bg-background px-2.5 py-1.5 leading-tight transition-colors peer-checked:border-foreground peer-checked:bg-foreground peer-checked:text-background peer-focus-visible:outline-3 peer-focus-visible:outline-jaune-vif peer-disabled:cursor-not-allowed peer-disabled:opacity-50">
              <span className="text-[15px] font-semibold whitespace-nowrap">{option.name}</span>
              <span className="text-xs tabular-nums opacity-80">{option.dims}</span>
            </span>
          </label>
        ))}
      </div>

      {reglettes && (
      <div className="flex items-center gap-4 rounded-[20px] bg-background p-4">
        <div className="min-w-0 flex-1 space-y-3">
          {COTES.map(({ side, label }) => (
            <div key={side}>
              <span className="text-[15px] font-semibold" aria-hidden>{label}</span>
              <div className="mt-1 flex items-center gap-3">
                <input
                  type="range"
                  min={SIDES.min}
                  max={SIDES.max}
                  step={1}
                  value={isSide(Number(value[side])) ? value[side] : String(SIDES.min)}
                  onChange={(event) => onChange({ ...value, [side]: event.target.value })}
                  disabled={disabled}
                  tabIndex={-1}
                  aria-hidden
                  className="reglette min-w-0 flex-1"
                />
                <input
                  ref={side === "width" ? largeurRef : undefined}
                  type="number"
                  inputMode="numeric"
                  min={SIDES.min}
                  max={SIDES.max}
                  step={1}
                  value={value[side]}
                  onChange={(event) => onChange({ ...value, [side]: event.target.value })}
                  disabled={disabled}
                  aria-label={label}
                  aria-invalid={!isSide(Number(value[side]))}
                  className="h-11 w-16 rounded-[14px] border-[1.5px] border-trait bg-background text-center text-lg font-semibold tabular-nums"
                />
              </div>
            </div>
          ))}
          <p className={cn("text-xs", valid ? "text-attenue" : "text-destructive")}>
            {valid ? "Ou au clavier : ↑ et ↓ dans la case." : `De ${SIDES.min} à ${SIDES.max} cases de côté.`}
          </p>
        </div>
        {/* La forme de la grille, à l'échelle : on voit tout de suite si elle est haute ou large */}
        <div aria-hidden className="hidden w-24 shrink-0 flex-col items-center gap-1.5 sm:flex">
          {valid && (
            <span className="block border-[1.5px] border-foreground bg-case-def" style={{ width: w * 4, height: h * 4 }} />
          )}
          <span className="text-xs font-semibold tabular-nums">{valid ? `${w} × ${h}` : "—"}</span>
        </div>
      </div>
      )}
    </div>
  );
}
