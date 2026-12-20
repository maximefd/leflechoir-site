"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isWordList, splitWords, wordProblem } from "@/lib/mots-saisis";

export type WordEntry = {
  id: string;
  text: string;
  /** Obligatoire : la grille est refusée sans lui. Sinon souhaité : placé s'il rentre. */
  required: boolean;
  /** Ajouté à l'instant : obligatoire ou souhaité reste à décider, selon les chances de la grille. */
  pending?: boolean;
};

type WordListProps = {
  entries: WordEntry[];
  onChange: (entries: WordEntry[]) => void;
  disabled?: boolean;
  /** Les chances de chaque mot, en mots (« Très probable »), par mot en majuscules. */
  chances?: Record<string, string | null>;
  /** Réglages avancés (l'auteur, ou le local) : pas de plafond, l'API non plus. */
  illimite?: boolean;
};

const MAX_WORDS = 20;

export function WordList({ entries, onChange, disabled, chances = {}, illimite = false }: WordListProps) {
  const maxWords = illimite ? Infinity : MAX_WORDS;
  const [draft, setDraft] = useState("");

  // Ce qui n'est pas entré dans la liste au dernier ajout, et pourquoi
  const [problems, setProblems] = useState<{ word: string; problem: string }[]>([]);

  /** Un mot, ou une liste collée : les bons entrent, les autres restent dans le champ, à corriger. */
  const addWords = (typed: string) => {
    const added: WordEntry[] = [];
    const refused: string[] = [];
    const found: typeof problems = [];
    for (const word of splitWords(typed)) {
      const text = word.toUpperCase();
      if ([...entries, ...added].some((entry) => entry.text === text)) continue;
      const problem = wordProblem(text);
      if (problem) {
        refused.push(word);
        found.push({ word, problem });
      } else if (entries.length + added.length >= maxWords) {
        found.push({ word, problem: `laissé de côté, la liste s'arrête à ${MAX_WORDS} mots.` });
      } else {
        // Souhaité le temps d'estimer : l'écran décide ensuite s'il peut le rendre obligatoire sans trop
        // faire baisser les chances de la grille (voir GridClientLayout)
        added.push({ id: `${text}-${Date.now()}`, text, required: false, pending: true });
      }
    }
    if (added.length) onChange([...entries, ...added]);
    setDraft(refused.join(", "));
    setProblems(found);
  };

  const toggle = (id: string) =>
    onChange(
      entries.map((entry) => (entry.id === id ? { ...entry, required: !entry.required, pending: false } : entry)),
    );

  const remove = (id: string) => onChange(entries.filter((entry) => entry.id !== id));

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Input
          value={draft}
          disabled={disabled || (entries.length >= maxWords && !draft)}
          placeholder="Un mot, puis Entrée"
          className="h-12 flex-1 text-[17px]"
          onChange={(event) => {
            setDraft(event.target.value);
            setProblems([]);
          }}
          onPaste={(event) => {
            // Un champ d'une ligne avale les retours à la ligne : une liste collée deviendrait un seul mot
            const pasted = event.clipboardData.getData("text");
            if (!isWordList(pasted)) return;
            event.preventDefault();
            const { value, selectionStart, selectionEnd } = event.currentTarget;
            addWords(value.slice(0, selectionStart ?? value.length) + pasted + value.slice(selectionEnd ?? value.length));
          }}
          onKeyDown={(event) => {
            // Entrée et Tab ajoutent le mot et laissent le curseur en place : on tape sa liste
            // d'une traite. Tab sur un champ vide reprend son rôle habituel et quitte le champ.
            if (event.key === "Enter" || (event.key === "Tab" && !event.shiftKey && draft.trim())) {
              event.preventDefault();
              addWords(draft);
            }
          }}
          aria-label="Mot à placer dans la grille"
          aria-invalid={problems.length > 0}
          aria-describedby={problems.length > 0 ? "mots-refuses" : undefined}
        />
        <Button type="button" size="lg" onClick={() => addWords(draft)} disabled={disabled || !draft.trim()}>
          Ajouter
        </Button>
      </div>

      {problems.length > 0 && (
        <ul id="mots-refuses" role="alert" className="space-y-1 text-sm text-destructive">
          {problems.map(({ word, problem }, index) => (
            <li key={`${index}-${word}`} className="break-words">
              <span className="font-semibold">{word.length > 40 ? `${word.slice(0, 40)}…` : word}</span> : {problem}
            </li>
          ))}
        </ul>
      )}

      {entries.length > 0 && (
        <ul>
          {entries.map((entry) => (
            <li key={entry.id} className="flex items-center gap-3 border-b border-trait py-3">
              <span className="min-w-0 flex-1 truncate font-grille text-lg font-bold tracking-[0.08em]" title={entry.text}>
                {entry.text}
              </span>
              {/* Obligatoire ou souhaité : un clic bascule (le jaune pour ce qui compte, le blanc pour le souhait) */}
              <button
                type="button"
                disabled={disabled}
                aria-pressed={entry.required}
                aria-label={`${entry.text} obligatoire`}
                title="Obligatoire : la grille est refusée si le mot n'y entre pas. Souhaité : placé s'il trouve sa place."
                onClick={() => toggle(entry.id)}
                className={`shrink-0 rounded-full px-3 py-1 text-sm font-semibold transition-colors disabled:opacity-60 ${
                  entry.required ? "bg-jaune text-foreground" : "bg-background text-foreground"
                }`}
              >
                {entry.pending ? "…" : entry.required ? "Obligatoire" : "Souhaité"}
              </button>
              <span className="w-24 shrink-0 text-[15px] text-attenue">{chances[entry.text] ?? ""}</span>
              <button
                type="button"
                disabled={disabled}
                onClick={() => remove(entry.id)}
                aria-label={`Retirer ${entry.text}`}
                className="flex size-8 shrink-0 items-center justify-center rounded-full text-lg hover:bg-background"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
