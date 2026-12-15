"use client";

import type { MiniWord } from "@/lib/mini-grid";
import { HAND_FONT } from "@/components/grid/grid-svg";

/**
 * La définition en cours, en grand (maquette S-Jouer, choix B du 10/12/2026) : la ligne du mot sortie de la grille,
 * en noir et blanc, la case définition puis les cases des lettres. Un mot vertical s'y lit couché à l'horizontale.
 * Les lettres sont celles de la grille : on tape dans l'une ou l'autre, elles s'écrivent aux deux endroits.
 * Les cases se partagent la largeur (un mot de 10 lettres tient dans la colonne, sans barre de défilement).
 */
export function BandeDuMot({
  word,
  definition,
  entries,
  cursor,
  wrong,
  onSelect,
}: {
  word: MiniWord | null;
  definition: string | null;
  entries: Record<string, string>;
  cursor: { x: number; y: number } | null;
  wrong: string[];
  onSelect: (cell: { x: number; y: number }) => void;
}) {
  if (!word || !definition) {
    return (
      <div className="rounded-[20px] border-[1.5px] border-trait p-5 text-[16px] text-attenue">
        Touche une case de la grille ou une définition pour commencer.
      </div>
    );
  }
  const across = word.direction === "across";
  const bad = new Set(wrong);
  return (
    <div className="space-y-3">
      <p className="text-sm font-semibold uppercase tracking-wide text-attenue">
        {across ? "Horizontal" : "Vertical"} · {word.cells.length} lettre{word.cells.length > 1 ? "s" : ""}
      </p>
      <div className="@container flex w-full" role="group" aria-label={`Mot en cours : ${definition}`}>
        <div className="relative flex w-[26%] max-w-28 shrink-0 items-center border-[1.5px] border-encre bg-case-def p-2 text-[14px] font-semibold leading-tight break-words">
          {definition}
          <span aria-hidden className="absolute -right-[7px] top-1/2 -translate-y-1/2 text-[13px] leading-none">
            {across ? "▶" : "▼"}
          </span>
        </div>
        {word.cells.map((key) => {
          const [x, y] = key.split("-").map(Number);
          const active = cursor?.x === x && cursor?.y === y;
          return (
            <button
              key={key}
              type="button"
              tabIndex={-1}
              aria-label={`Case ${word.cells.indexOf(key) + 1}${entries[key] ? `, ${entries[key]}` : ", vide"}`}
              onClick={() => onSelect({ x, y })}
              className={`-ml-[1.5px] grid aspect-square min-w-0 max-w-16 flex-1 place-items-center border-[1.5px] border-encre bg-white text-[min(32px,7cqw)] text-graphite ${
                active ? "relative z-10 outline outline-[3px] -outline-offset-[3px] outline-encre" : ""
              } ${bad.has(key) ? "underline decoration-red-600 decoration-[3px] underline-offset-4" : ""}`}
              style={{ fontFamily: HAND_FONT }}
            >
              {entries[key] ?? ""}
            </button>
          );
        })}
      </div>
      <p className="text-sm text-attenue">Tape ici ou dans la grille : la lettre s’écrit aux deux endroits.</p>
    </div>
  );
}
