"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, BookPlus, Check, Eraser, PenLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { apiFetch } from "@/lib/api-client";
import type { GridSource } from "@/lib/grid-source";
import type { PlacedWord } from "@/components/grid/grid-display";
import { SuggestWord } from "@/components/suggestions/suggest-word";
import { SensMention, SensTexte, useSensDesMots } from "@/components/sens/sens-des-mots";

export type { PlacedWord } from "@/components/grid/grid-display";

type Suggestions = {
  pattern: string;
  allowed: string[];
  words: string[];
  truncated: boolean;
  current: string;
  keep_letters: boolean;
  // Seulement si la requête porte `with_sens` (Wiktionnaire, CC BY-SA 4.0)
  sens?: Record<string, { lemme: string; textes: string[]; source: string; licence: string; modifications: string }>;
  sens_available?: boolean;
  source?: string;
  licence?: string;
  licence_url?: string;
};

type Dictionary = { id: number; name: string; is_active: boolean };

/**
 * Le panneau du mode lettres : le mot en cours, ceux qui pourraient le remplacer, et ce que le
 * lexique en dit.
 *
 * Les propositions viennent du serveur, qui n'offre que des mots **laissant les croisements
 * valides** — proposer PERTE si le vertical devient impossible ne rendrait service à personne.
 */
export function LetterPanel({
  suggest,
  word,
  words,
  onReplace,
  onClear,
  unknownWords,
  withDictionaries = true,
  blockLabel = "case définition",
}: {
  /** Les suggestions d'un emplacement : celles de la grille conservée ou du brouillon (lib/grid-source.ts). */
  suggest: GridSource["suggest"];
  word: PlacedWord | null;
  /** Tous les mots de la grille : pour marquer les lettres que le mot partage. */
  words: PlacedWord[];
  onReplace: (word: string) => void;
  onClear: () => void;
  unknownWords: string[];
  /** Sans compte, pas de dictionnaire où ranger un mot hors lexique : seule la suggestion au lexique reste. */
  withDictionaries?: boolean;
  /** Le nom de la case qui suit un mot plus court : « case définition », ou « case noire » en mots croisés. */
  blockLabel?: string;
}) {
  // Les trois listes de la maquette, demandées ensemble : garder toutes les lettres, changer celles
  // qui ne servent qu'à ce mot, ou s'arrêter plus tôt (une case définition suit, roadmap 5B)
  const [lists, setLists] = useState<Record<Variant, Suggestions | null> | null>(null);
  const [isLoading, setLoading] = useState(false);

  useEffect(() => {
    if (!word) {
      setLists(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const ask = (variant: Variant) =>
      suggest({
        x: word.x,
        y: word.y,
        direction: word.direction,
        keep_letters: variant !== "remplacer",
        shorter: variant === "court",
      }).catch(() => null);
    Promise.all(VARIANTS.map(ask))
      .then(([combler, remplacer, court]) => !cancelled && setLists({ combler, remplacer, court }))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [suggest, word]);

  const combler = lists?.combler ?? null;
  // Un emplacement libre : rien n'y est écrit et aucun croisement ne le contraint encore (roadmap 5B)
  const isFree = Boolean(
    combler && !/[A-Z]/.test(combler.pattern) && combler.allowed.every((letters) => letters === ""),
  );

  const complete = Boolean(word && word.complete !== false && !word.text.includes("?"));
  const wordSens = useSensDesMots(word && complete ? [word.text] : [], complete);

  // Les lettres que partage un mot de l'autre sens : elles restent en place quoi qu'on choisisse
  const crossed = useMemo(() => {
    if (!word) return new Set<number>();
    const other = word.direction === "across" ? "down" : "across";
    const length = word.length ?? word.text.length;
    const hits = new Set<number>();
    for (const candidate of words.filter((w) => w.direction === other)) {
      const span = candidate.length ?? candidate.text.length;
      for (let i = 0; i < length; i += 1) {
        const x = word.direction === "across" ? word.x + i : word.x;
        const y = word.direction === "across" ? word.y : word.y + i;
        const inside =
          other === "down"
            ? candidate.x === x && y >= candidate.y && y < candidate.y + span
            : candidate.y === y && x >= candidate.x && x < candidate.x + span;
        if (inside) hits.add(i);
      }
    }
    return hits;
  }, [word, words]);

  // Sans mot choisi, le guide de l'étape 1 (au-dessus, dans l'éditeur) suffit
  if (!word) return unknownWords.length > 0 ? <UnknownWords words={unknownWords} withDictionaries={withDictionaries} /> : null;

  const letters = Array.from({ length: word.length ?? word.text.length }, (_, i) => word.text[i] ?? "?");
  const crossedLetters = [...crossed].sort((a, b) => a - b).map((i) => letters[i]).filter((l) => l !== "?");
  const freeLetters = letters.filter((l, i) => !crossed.has(i) && l !== "?");
  const otherSense = word.direction === "across" ? "verticaux" : "horizontaux";
  const place = word.direction === "across" ? `ligne ${word.y + 1}` : `colonne ${word.x + 1}`;

  const keep = (combler?.words ?? []).filter((w) => w !== word.text);
  const others = (lists?.remplacer?.words ?? []).filter((w) => w !== word.text && !keep.includes(w));
  // Deux familles, pour que le titre dise vrai : ceux qui gardent les lettres croisées (seules les lettres libres
  // changent), et ceux qui en changent aussi (les mots qui croisent changent avec, en restant des mots du lexique)
  const keepsCrossed = (w: string) => [...crossed].every((i) => letters[i] === "?" || w[i] === letters[i]);
  const change = others.filter(keepsCrossed);
  const changeCrossings = others.filter((w) => !keepsCrossed(w));
  const shorter = lists?.court?.words ?? [];

  return (
    <div className="space-y-4">
      <div className="space-y-4 rounded-[20px] border-[1.5px] border-trait p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold">
            {word.direction === "across" ? "Horizontal" : "Vertical"} · {letters.length} lettres · {place}
          </p>
          <Button variant="ghost" size="sm" className="-mr-2" onClick={onClear}>
            <Eraser className="mr-1 h-4 w-4" />
            Effacer le mot
          </Button>
        </div>

        <div>
          <Cases letters={letters} crossed={crossed} label={`Mot en cours : ${word.text}`} />
          {crossedLetters.length > 0 && (
            <p className="mt-2 text-sm text-attenue">
              Coin jaune : {enumerer(crossedLetters)} {crossedLetters.length > 1 ? "font" : "fait"} aussi partie de
              mots {otherSense}.
            </p>
          )}
          <SensTexte word={word.text} sens={wordSens[word.text.toUpperCase()]} className="mt-2 text-[15px] text-attenue" />
          <WordState word={word} />
        </div>

        {isLoading && !lists ? (
          <p className="text-sm text-muted-foreground" role="status">Recherche…</p>
        ) : isFree ? (
          // Aucune lettre posée, aucun croisement écrit : des milliers de mots iraient, la liste n'aiderait pas
          <div className="space-y-1 text-sm">
            <p className="font-medium">Lance-toi, écris ton premier mot ! Clique une case et tape.</p>
            <p className="text-attenue">
              Un mot qui ne remplit pas toute la ligne ? Ceux de « Un mot plus court » sont suivis d&apos;une{" "}
              {blockLabel}.
            </p>
            <Groupe id="court" titre="Un mot plus court" mots={shorter} actuel={word.text} onPick={onReplace} />
          </div>
        ) : (
          <>
            <Groupe
              id="garder"
              titre={keep.length === 0 ? "Aucun mot ne garde toutes tes lettres" : `${keep.length} ${keep.length > 1 ? "mots gardent" : "mot garde"} toutes tes lettres`}
              mots={keep}
              actuel={word.text}
              onPick={onReplace}
              note="Un clic ou Entrée le place."
              vide={
                combler
                  ? "Regarde les mots ci-dessous, ou écris le tien."
                  : undefined
              }
            />
            {change.length > 0 && (
              <Groupe
                id="changer"
                titre={`${change.length} autre${change.length > 1 ? "s" : ""} mot${change.length > 1 ? "s" : ""}${
                  freeLetters.length ? ` si tu changes ${enumerer(freeLetters)}` : ""
                }`}
                mots={change}
                actuel={word.text}
                onPick={onReplace}
                note={
                  crossedLetters.length
                    ? `Ces lettres ne servent qu’à ce mot. ${enumerer(crossedLetters)} ${
                        crossedLetters.length > 1 ? "restent" : "reste"
                      } en place.`
                    : "Aucune de ces lettres ne croise un autre mot."
                }
              />
            )}
            {changeCrossings.length > 0 && (
              <Groupe
                id="croisements"
                titre={`${changeCrossings.length} mot${changeCrossings.length > 1 ? "s" : ""} qui change${
                  changeCrossings.length > 1 ? "nt" : ""
                } aussi ${crossedLetters.length > 1 ? "des lettres croisées" : "la lettre croisée"}`}
                mots={changeCrossings}
                actuel={word.text}
                onPick={onReplace}
                note={`Les mots ${otherSense} qui croisent changent avec, et restent des mots du lexique.`}
              />
            )}
            {shorter.length > 0 && (
              <Groupe
                id="court"
                titre="Un mot plus court"
                mots={shorter}
                actuel={word.text}
                onPick={onReplace}
                note={`Le mot s’arrête plus tôt ; une ${blockLabel} s’ajoute toute seule juste derrière. Sur un emplacement plus long, elle le coupe en deux : la suite devient un autre mot.`}
              />
            )}
            {(lists?.remplacer?.truncated || combler?.truncated) && (
              <p className="text-xs text-muted-foreground">Les plus courants d&apos;abord ; les listes sont plus longues.</p>
            )}
          </>
        )}
      </div>

      {unknownWords.length > 0 && <UnknownWords words={unknownWords} withDictionaries={withDictionaries} />}
    </div>
  );
}

type Variant = "combler" | "remplacer" | "court";
const VARIANTS: Variant[] = ["combler", "remplacer", "court"];

/** « A », « A et B », « A, B et C » */
function enumerer(items: string[]) {
  return items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} et ${items[items.length - 1]}`;
}

/** Le mot en cases, comme dans la grille ; un coin jaune vif marque la lettre qu'un autre mot partage. */
function Cases({ letters, crossed, label }: { letters: string[]; crossed: Set<number>; label: string }) {
  return (
    <div className="flex flex-wrap" role="img" aria-label={label}>
      {letters.map((letter, i) => (
        <span
          key={i}
          className="relative -ml-[1.5px] grid size-10 place-items-center border-[1.5px] border-encre bg-white font-grille text-xl font-semibold first:ml-0"
        >
          {letter === "?" ? "" : letter}
          {crossed.has(i) && (
            <span
              aria-hidden
              className="absolute right-0 top-0 size-0 border-l-[10px] border-t-[10px] border-l-transparent border-t-jaune-vif"
            />
          )}
        </span>
      ))}
    </div>
  );
}

/** Une liste de mots à poser d'un clic, sous son titre. */
function Groupe({
  id,
  titre,
  mots,
  actuel,
  onPick,
  note,
  vide,
}: {
  id: string;
  titre: string;
  mots: string[];
  actuel: string;
  onPick: (word: string) => void;
  note?: string;
  vide?: string;
}) {
  const titleId = `suggestions-${id}`;
  return (
    <section aria-labelledby={titleId} className="space-y-2">
      <h3 id={titleId} className="text-sm font-semibold">
        {titre}
      </h3>
      {mots.length ? (
        <ul aria-labelledby={titleId} className="flex flex-wrap gap-1.5">
          {mots.map((candidate) => (
            <li key={candidate}>
              <button
                type="button"
                onClick={() => onPick(candidate)}
                disabled={candidate === actuel}
                className="rounded-full bg-sauge px-3 py-1 font-grille text-base font-semibold tracking-wide hover:bg-jaune disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {candidate}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        vide && <p className="text-sm text-attenue">{vide}</p>
      )}
      {note && mots.length > 0 && <p className="text-xs text-attenue">{note}</p>}
    </section>
  );
}

function WordState({ word }: { word: PlacedWord }) {
  // Un mot troué n'est pas un mot inconnu : c'est un mot en cours, et c'est le geste de l'auteur
  if (word.complete === false || word.text.includes("?")) {
    return (
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <PenLine className="h-3.5 w-3.5 shrink-0" />
        Inachevé — à combler
      </p>
    );
  }
  if (word.in_lexicon === false) {
    return (
      <p className="flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-500">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        Hors lexique — le mot est posé, à toi de juger.
      </p>
    );
  }
  return (
    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
      <Check className="h-3.5 w-3.5 shrink-0" />
      Dans le lexique
      {word.source === "manuel" && " · corrigé à la main"}
    </p>
  );
}

/** Les mots hors lexique de la grille, avec de quoi les adopter d'un geste. */
function UnknownWords({ words, withDictionaries }: { words: string[]; withDictionaries: boolean }) {
  const queryClient = useQueryClient();
  const [target, setTarget] = useState<string | null>(null);

  const { data: dictionaries } = useQuery<Dictionary[], Error>({
    queryKey: ["dictionaries"],
    queryFn: () => apiFetch("/api/dictionaries"),
    enabled: withDictionaries,
  });

  const chosen = target ?? String(dictionaries?.find((d) => d.is_active)?.id ?? dictionaries?.[0]?.id ?? "");

  const add = useMutation({
    mutationFn: (word: string) =>
      apiFetch(`/api/dictionaries/${chosen}/words`, { method: "POST", body: { mot: word } }),
    onSuccess: (_data, word) => {
      const name = dictionaries?.find((d) => String(d.id) === chosen)?.name ?? "ton dictionnaire";
      toast.success(`« ${word} » ajouté à ${name}.`);
      queryClient.invalidateQueries({ queryKey: ["saved-grids"] });
      queryClient.invalidateQueries({ queryKey: ["dictionaries"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <div className="space-y-2 rounded-[20px] bg-[#fff1a8] p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-500">
        Hors lexique dans cette grille
      </p>
      <p className="text-xs text-muted-foreground">
        Rien ne t&apos;empêche de les garder. S&apos;ils sont bons, range-les : ils serviront aux
        prochaines grilles et à la recherche.
      </p>

      {dictionaries && dictionaries.length > 1 && (
        <Select value={chosen} onValueChange={setTarget}>
          <SelectTrigger className="h-8 text-xs" aria-label="Dictionnaire où ranger le mot">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {dictionaries.map((dictionary) => (
              <SelectItem key={dictionary.id} value={String(dictionary.id)}>
                {dictionary.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      <ul className="space-y-1">
        {words.map((word) => (
          <li key={word} className="flex items-center justify-between gap-2">
            <span className="font-grille text-sm font-semibold">{word}</span>
            <span className="flex shrink-0 items-center gap-1">
              {withDictionaries && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={add.isPending || !chosen}
                  onClick={() => add.mutate(word)}
                  title="Le ranger dans ton dictionnaire"
                >
                  <BookPlus className="mr-1 h-3.5 w-3.5" />
                  Ajouter
                </Button>
              )}
              {/* Au lexique commun, pour tout le monde : l'auteur relit la proposition */}
              <SuggestWord word={word} kind="add" source="editor_unknown" />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const sameWord = (a: PlacedWord | null, b: PlacedWord) =>
  Boolean(a) && a!.x === b.x && a!.y === b.y && a!.direction === b.direction;

/**
 * La relecture, mot par mot : la grille entière en liste, avec ce que le lexique dit de chacun.
 *
 * C'est la première étape d'une grille conservée — on ne définit pas un mot qu'on va remplacer.
 * Les mots à regarder de près (hors lexique, inachevés) remontent en tête.
 */
export function WordReview({
  words,
  current,
  onPick,
}: {
  words: PlacedWord[];
  current: PlacedWord | null;
  onPick: (word: PlacedWord) => void;
}) {
  const ordered = useMemo(() => {
    const rank = (word: PlacedWord) =>
      word.complete === false || word.text.includes("?") ? 0 : word.in_lexicon === false ? 1 : 2;
    return [...words].sort(
      (a, b) =>
        rank(a) - rank(b) ||
        (a.direction === b.direction ? 0 : a.direction === "across" ? -1 : 1) ||
        a.y - b.y ||
        a.x - b.x,
    );
  }, [words]);

  // Le sens de chaque mot (Wiktionnaire), comme dans Générer : on relit mieux un mot dont on voit le sens
  const sens = useSensDesMots(words.filter((word) => word.complete !== false && !word.text.includes("?")).map((w) => w.text));

  const toCheck = ordered.filter(
    (word) => word.complete === false || word.text.includes("?") || word.in_lexicon === false,
  ).length;

  return (
    <div className="rounded-[20px] bg-sauge p-3">
      <p className="px-2 pt-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Les {words.length} mots de la grille
      </p>
      <p className="px-2 pb-2 text-xs text-muted-foreground">
        {toCheck > 0
          ? `${toCheck} à regarder de près, en tête de liste.`
          : "Tous sont dans le lexique."}
      </p>
      <ul className="space-y-0.5">
        {ordered.map((word) => {
          const unfinished = word.complete === false || word.text.includes("?");
          return (
            <li key={`${word.x}-${word.y}-${word.direction}`} className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onPick(word)}
                aria-current={sameWord(current, word) ? "true" : undefined}
                className={`flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-sm hover:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  sameWord(current, word) ? "bg-secondary" : ""
                }`}
              >
                <span className="min-w-0 flex-1">
                  <span className="font-grille text-[16px] font-semibold tracking-wide">{word.text}</span>
                  {!unfinished && (
                    <SensTexte word={word.text} sens={sens[word.text.toUpperCase()]} className="line-clamp-2 text-[13px] text-attenue" />
                  )}
                </span>
                <span className="text-xs text-muted-foreground">
                  {word.direction === "across" ? "→" : "↓"}
                </span>
                {unfinished ? (
                  <PenLine className="h-3.5 w-3.5 text-muted-foreground" aria-label="inachevé" />
                ) : word.in_lexicon === false ? (
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-700 dark:text-amber-500" aria-label="hors lexique" />
                ) : (
                  <Check className="h-3.5 w-3.5 text-emerald-600/70" aria-label="dans le lexique" />
                )}
              </button>
              {!unfinished && word.in_lexicon !== false && <SuggestWord word={word.text} kind="remove" source="editor" />}
            </li>
          );
        })}
      </ul>
      <SensMention className="px-2 pt-2" />
    </div>
  );
}
