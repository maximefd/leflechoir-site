"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Toggle } from "@/components/ui/toggle";
import { Lock } from "lucide-react";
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
};

const MAX_WORDS = 20;

export function WordList({ entries, onChange, disabled }: WordListProps) {
  const [draft, setDraft] = useState("");
  const [dragged, setDragged] = useState<number | null>(null);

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
      } else if (entries.length + added.length >= MAX_WORDS) {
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

  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= entries.length) return;
    const next = [...entries];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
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
          disabled={disabled || (entries.length >= MAX_WORDS && !draft)}
          placeholder="Un mot à placer (ex : PORTE)"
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
        <Button type="button" onClick={() => addWords(draft)} disabled={disabled || !draft.trim()}>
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

      {entries.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          Le moteur essaiera de les placer. <kbd className="rounded border px-1">Entrée</kbd> pour
          enchaîner les mots, ou colle une liste séparée par des virgules.
        </p>
      ) : (
        <ul className="space-y-2">
          {entries.map((entry, index) => (
            <li
              key={entry.id}
              draggable={!disabled}
              onDragStart={() => setDragged(index)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={() => {
                if (dragged !== null) move(dragged, index);
                setDragged(null);
              }}
              onDragEnd={() => setDragged(null)}
              className={`flex items-center gap-1 rounded-md border p-1.5 ${dragged === index ? "opacity-50" : ""}`}
            >
              <span className="cursor-grab select-none px-1 text-muted-foreground" aria-hidden="true">
                ⠿
              </span>
              <span className="min-w-0 flex-1 truncate font-mono font-semibold" title={entry.text}>{entry.text}</span>

              <Toggle
                size="sm"
                variant="outline"
                disabled={disabled}
                pressed={entry.required}
                onPressedChange={() => toggle(entry.id)}
                aria-label={`${entry.text} obligatoire`}
                title="Obligatoire : la grille est refusée si le mot n'y entre pas"
                className="h-7 px-2 text-xs data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
              >
                <Lock className="mr-1 h-3 w-3" />
                Obligatoire
              </Toggle>

              {/* Le glisser-déposer ne suffit pas au clavier : deux boutons font le même travail */}
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7" disabled={disabled || index === 0}
                      onClick={() => move(index, index - 1)} aria-label={`Monter ${entry.text}`}>
                ↑
              </Button>
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7" disabled={disabled || index === entries.length - 1}
                      onClick={() => move(index, index + 1)} aria-label={`Descendre ${entry.text}`}>
                ↓
              </Button>
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7" disabled={disabled}
                      onClick={() => remove(entry.id)} aria-label={`Retirer ${entry.text}`}>
                ✕
              </Button>
            </li>
          ))}
        </ul>
      )}

      {entries.length > 0 && (
        <p className="text-xs text-muted-foreground">
          Les premiers mots sont <strong>obligatoires</strong> tant que la grille garde plus de 70 % de
          chances d&apos;aboutir ; les autres sont <strong>souhaités</strong> : placés s&apos;ils trouvent
          leur place, sans jamais faire échouer la grille. Un clic sur « Obligatoire » bascule.
        </p>
      )}
    </div>
  );
}
