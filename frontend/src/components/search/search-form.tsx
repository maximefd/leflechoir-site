"use client";

import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useDebounce } from "@/hooks/use-debounce";
import { ScrollArea } from "@/components/ui/scroll-area";
import { apiFetch } from "@/lib/api-client";
import { SuggestWord } from "@/components/suggestions/suggest-word";
import { type SensDuMot, SensMention, SensTexte, useShowSens } from "@/components/sens/sens-des-mots";

type SearchResult = {
  mot: string;
  source: string;
  definition?: string;
  /** Le sens du mot tiré du Wiktionnaire (ADR 0028), à part de `definition`, celle des dictionnaires */
  sens?: SensDuMot | null;
};

/** Motifs proposés à l'écran vide : ils se chargent d'un clic plutôt que d'être à recopier. */
const EXAMPLES = ["P??LE", "?A?SON", "MER??"];

/** Un motif passé dans l'adresse (`/search?motif=A%3F%3F`) : lettres et points d'interrogation seulement */
function motifDeLAdresse(search: string): string {
  const motif = new URLSearchParams(search).get("motif") ?? "";
  return motif.toUpperCase().replace(/[^A-Z?]/g, "").slice(0, 30);
}

export function SearchForm() {
  const [pattern, setPattern] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [showSens, setShowSens] = useShowSens();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const debouncedPattern = useDebounce(pattern, 300);

  // Les pages de listes de mots (/mots) arrivent ici avec leur motif : la page statique ne le connaît qu'au chargement
  useEffect(() => {
    const motif = motifDeLAdresse(window.location.search);
    if (motif) setPattern(motif);
  }, []);

  // Le motif cherché suit l'adresse (`?motif=`) : un détour par la connexion, un rechargement ou un lien partagé
  // ramènent la même recherche
  const urlReady = useRef(false);
  useEffect(() => {
    // Au montage, le motif de l'adresse n'est pas encore passé par l'attente : ne pas l'effacer
    if (!urlReady.current) {
      urlReady.current = true;
      return;
    }
    const params = new URLSearchParams(window.location.search);
    if ((params.get("motif") ?? "") === debouncedPattern) return;
    if (debouncedPattern) params.set("motif", debouncedPattern);
    else params.delete("motif");
    const query = params.toString();
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`);
  }, [debouncedPattern]);

  useEffect(() => {
    let loadingTimer: NodeJS.Timeout;

    const search = async () => {
      if (debouncedPattern.length < 2) {
        setResults([]);
        setError(null);
        return;
      }

      loadingTimer = setTimeout(() => {
        setIsLoading(true);
      }, 200);

      try {
        setError(null);
        // On utilise maintenant apiFetch, qui gère le token et les erreurs
        const data = await apiFetch(`/api/search`, {
          method: "POST",
          body: { mask: debouncedPattern.toUpperCase() },
        });
        setResults(data.results || []);
      } catch (err: unknown) {
        if (err instanceof Error) {
          setError(err.message);
        } else {
          setError("La recherche a échoué.");
        }
        setResults([]);
      } finally {
        clearTimeout(loadingTimer);
        setIsLoading(false);
      }
    };

    search();
    
    return () => {
      clearTimeout(loadingTimer);
    }
  }, [debouncedPattern]);

  return (
    <div className="w-full max-w-xl">
      <div className="mb-4 space-y-1">
        <h1 className="text-[32px] font-extrabold leading-tight tracking-[-0.02em] md:text-[40px]">Chercher un mot</h1>
        <p className="text-sm text-muted-foreground">
          Tape les lettres que tu connais et un <span className="font-mono font-semibold">?</span> par
          case vide. La recherche part dès la deuxième lettre.
        </p>
      </div>

      <Label htmlFor="pattern" className="sr-only">
        Motif à rechercher
      </Label>
      <div className="relative">
        <Input
          id="pattern"
          type="search"
          placeholder="Ex : P??LE"
          className="font-mono text-lg uppercase tracking-widest"
          autoComplete="off"
          value={pattern}
          onChange={(e) => setPattern(e.target.value)}
        />
        {isLoading && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2">
            <svg className="animate-spin h-5 w-5 text-muted-foreground" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
          </div>
        )}
      </div>

      <div className="mt-8">
        {/* Écran vide : il explique la syntaxe au lieu de ne rien montrer. */}
        {debouncedPattern.length === 0 && !isLoading && (
          <div className="rounded-md border border-dashed p-6 text-center">
            <p className="text-sm text-muted-foreground">Essaie un de ces motifs :</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {EXAMPLES.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => setPattern(example)}
                  className="rounded-full bg-secondary px-3 py-1 font-mono text-sm font-semibold hover:bg-secondary/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>
        )}

        {debouncedPattern.length === 1 && !isLoading && (
          <p className="text-center text-sm text-muted-foreground">
            Encore une lettre : la recherche démarre à deux caractères.
          </p>
        )}

        {isLoading && results.length === 0 && (
          <p className="text-center text-muted-foreground italic">Recherche en cours...</p>
        )}
        
        {error && (
            <p className="text-center text-destructive">{error}</p>
        )}

        {!isLoading && !error && debouncedPattern.length >= 2 && results.length === 0 && (
          <div className="rounded-md border border-dashed p-6 text-center">
            <p className="text-muted-foreground">
              Aucun mot ne correspond à{" "}
              <span className="font-mono font-semibold uppercase">{debouncedPattern}</span>.
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Remplace une lettre par un <span className="font-mono font-semibold">?</span>, ou ajoute le mot
              à l&apos;un de tes dictionnaires s&apos;il te manque.
            </p>
            {/* Un mot entier, sans case inconnue : il manque peut-être au lexique */}
            {!debouncedPattern.includes("?") && (
              <div className="mt-4 flex justify-center">
                <SuggestWord key={debouncedPattern} word={debouncedPattern} kind="add" source="search_empty" />
              </div>
            )}
          </div>
        )}
        
        {results.length > 0 && (
          <div className="rounded-md border">
            <ScrollArea className="h-[60vh]">
              <div className="p-4">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-muted-foreground">
                    {results.length} résultat{results.length > 1 ? 's' : ''}
                  </p>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={showSens} onChange={(event) => setShowSens(event.target.checked)}
                           className="h-4 w-4 accent-primary" />
                    Afficher le sens
                  </label>
                </div>
                <div className="space-y-4">
                  {results.map((word, index) => (
                    <div key={`${word.mot}-${index}`}>
                      <div className="flex items-center justify-between">
                        <p className="font-mono text-base font-semibold">{word.mot}</p>
                        {word.source === 'PERSONNEL' ? (
                          <span className="text-xs font-semibold text-primary px-2 py-1 bg-primary/10 rounded-full">
                            Personnel
                          </span>
                        ) : (
                          <SuggestWord word={word.mot} kind="remove" source="search" />
                        )}
                      </div>
                      {word.definition && (
                        <p className="text-sm text-muted-foreground mt-1 italic">
                          {word.definition}
                        </p>
                      )}
                      {showSens && <SensTexte word={word.mot} sens={word.sens ?? undefined} className="mt-1" />}
                    </div>
                  ))}
                  {showSens && results.some((word) => (word.sens?.textes?.length ?? 0) > 0) && (
                    <SensMention className="border-t pt-3" />
                  )}
                </div>
              </div>
            </ScrollArea>
          </div>
        )}
      </div>
    </div>
  );
}

