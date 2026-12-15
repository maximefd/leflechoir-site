"use client";

import type { ReactNode } from "react";
import { Input } from "@/components/ui/input";
import {
  crosswordLines,
  lineText,
  type CrosswordEntry,
  type CrosswordLine,
  type CrosswordWordInput,
} from "@/lib/crossword";

/**
 * Les définitions d'une grille de mots croisés (ADR 0039), hors de la grille comme dans un journal :
 * « Horizontalement » ligne par ligne (I, II…), « Verticalement » colonne par colonne (1, 2…).
 *
 * Deux vues : la saisie, un champ par mot ; la relecture, telle qu'elle s'imprimera (définitions d'une même ligne
 * à la suite, séparées par « – »). Classes rangées en tête de fichier : les maquettes B7 fixeront le style.
 */
const STYLE = {
  section: "space-y-2 rounded-lg border p-3",
  heading: "text-xs font-semibold uppercase tracking-wide text-muted-foreground",
  line: "flex gap-3 rounded-md px-1 py-1",
  label: "w-10 shrink-0 text-right font-mono text-sm font-semibold",
  entries: "min-w-0 flex-1 space-y-2",
  word: "font-mono text-xs font-semibold tracking-wide text-muted-foreground",
  missing: "text-destructive",
  preview: "text-sm leading-relaxed",
  previewLabel: "mr-1 font-semibold",
} as const;

export const DIRECTION_TITLES = { across: "Horizontalement", down: "Verticalement" } as const;

/** Le champ d'un mot porte ce repère : l'éditeur y ramène le focus quand on choisit le mot dans la grille. */
export const definitionField = (key: string) => `[data-definition="${CSS.escape(key)}"]`;

export function CrosswordDefinitions({
  words,
  definitions,
  selected,
  onSelect,
  onChange,
  onBlur,
  onNext,
  renderHelp,
}: {
  words: readonly CrosswordWordInput[];
  definitions: Record<string, string>;
  selected: string | null;
  onSelect: (key: string) => void;
  onChange: (key: string, value: string) => void;
  onBlur: () => void;
  /** Entrée : mot suivant. */
  onNext: () => void;
  /** Ce qui aide à définir le mot choisi (dictionnaires de l'auteur, sens du mot), sous son champ. */
  renderHelp?: (entry: CrosswordEntry) => ReactNode;
}) {
  const { across, down } = crosswordLines(words);

  const section = (direction: "across" | "down", lines: CrosswordLine[]) => (
    <section aria-label={DIRECTION_TITLES[direction]} className={STYLE.section}>
      <h2 className={STYLE.heading}>{DIRECTION_TITLES[direction]}</h2>
      {lines.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucun mot dans ce sens pour l&apos;instant.</p>
      ) : (
        <ol className="space-y-1">
          {lines.map((line) => (
            <li key={`${direction}-${line.index}`} className={STYLE.line} data-crossword-line={line.label}>
              <span className={STYLE.label}>{line.label}</span>
              <div className={STYLE.entries}>
                {line.entries.map((entry) => {
                  const value = definitions[entry.key] ?? "";
                  return (
                    <div key={entry.key} data-clue-row={entry.key} className="space-y-1">
                      <p className={STYLE.word}>
                        {entry.text}
                        {!value.trim() && <span className={`ml-2 font-sans font-normal ${STYLE.missing}`}>à définir</span>}
                      </p>
                      <Input
                        data-definition={entry.key}
                        aria-label={`Définition de ${entry.text}`}
                        maxLength={120}
                        placeholder="Sa définition"
                        className={selected === entry.key ? "ring-2 ring-ring" : undefined}
                        value={value}
                        onFocus={() => onSelect(entry.key)}
                        onChange={(event) => onChange(entry.key, event.target.value)}
                        onBlur={onBlur}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault();
                            onNext();
                          }
                        }}
                      />
                      {selected === entry.key && renderHelp?.(entry)}
                    </div>
                  );
                })}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );

  return (
    <div className="space-y-3" data-crossword-definitions="">
      {section("across", across)}
      {section("down", down)}
      <p className="text-xs text-muted-foreground">
        <span className="pointer-coarse:hidden"><kbd className="rounded border px-1">Tab</kbd> ou </span>
        <kbd className="rounded border px-1">Entrée</kbd> : mot
        suivant.
      </p>
    </div>
  );
}

/** Les définitions telles qu'elles s'imprimeront : une ligne par ligne de la grille, ses définitions à la suite. */
export function CrosswordCluesPreview({
  words,
  definitions,
}: {
  words: readonly CrosswordWordInput[];
  definitions: Record<string, string>;
}) {
  const { across, down } = crosswordLines(words);
  const block = (direction: "across" | "down", lines: CrosswordLine[]) => (
    <section aria-label={`${DIRECTION_TITLES[direction]} (aperçu)`} className="space-y-1">
      <h3 className={STYLE.heading}>{DIRECTION_TITLES[direction]}</h3>
      <ul className="space-y-0.5">
        {lines.map((line) => (
          <li key={`${direction}-${line.index}`} className={STYLE.preview}>
            <span className={STYLE.previewLabel}>{line.label}.</span>
            {lineText(line, definitions)}
          </li>
        ))}
      </ul>
    </section>
  );
  return (
    <div className="space-y-3 rounded-lg border p-4">
      <p className={STYLE.heading}>Définitions imprimées</p>
      {block("across", across)}
      {block("down", down)}
    </div>
  );
}
