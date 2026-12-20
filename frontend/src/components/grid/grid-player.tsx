"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { Eye, Link2, Loader2, Mail, MessageSquare, Printer, Share2 } from "lucide-react";
import { BandeDuMot } from "@/components/jouer/bande-du-mot";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { GridSvg, HAND_FONT } from "@/components/grid/grid-svg";
import { SaisieGrille } from "@/components/grid/saisie-grille";
import { site } from "@/config/site";
import { useGridGame, plural, mysteryPlayed } from "@/lib/use-grid-game";
import type { MiniGridSpec } from "@/lib/mini-grid";
import { definitionFillOf, exportPdf } from "@/lib/grid-export";
import { usePdfLook } from "@/components/grid/pdf-style-choice";
import { trackPdfExport, trackPlay } from "@/lib/audience";
import { SensMention, SensTexte, useSensDesMots } from "@/components/sens/sens-des-mots";

const keyOf = ({ x, y }: { x: number; y: number }) => `${x}-${y}`;

const chrono = (ms: number) => {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};
export const inWords = (ms: number) => {
  const seconds = Math.round(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  return minutes ? `${minutes} min ${String(seconds % 60).padStart(2, "0")} s` : `${seconds} s`;
};

/** Le coup d'œil : la solution reste affichée ce nombre de secondes, puis la grille du joueur revient. */
const PEEK_SECONDS = 3;

/**
 * Une grille à jouer en pleine page : la grille du jour et celles de la bibliothèque ([ADR 0026]). Le cœur
 * (`useGridGame`) est celui de la petite grille des articles ; ici s'ajoutent le chrono (il ne court qu'à
 * partir de la première lettre, comme au papier : le temps regarde jouer, il ne presse pas), le mot mystère
 * qui se remplit au fil de la grille, l'impression gratuite (la grille, sans sa solution), le joker qui
 * compte ses tours, le partage du lien, et le panneau de fin qui propose de créer sa propre grille.
 *
 * Le joueur écrit au crayon (`HAND_FONT`) : le remplissage a l'air d'une main, la grille reste un imprimé.
 * La solution ne se dévoile pas par mégarde : un coup d'œil de trois secondes ou l'abandon, en connaissance
 * de cause. La partie compte (une seule fois par page) dès la première lettre écrite : mesure sans cookie
 * (ADR 0016).
 */
export function GridPlayer({ spec, title, onSolved, fin, encore }: {
  spec: MiniGridSpec;
  title: string;
  /** Une grille juste sans la solution montrée, avec son temps (les grilles du jour la notent : lib/reussites.ts) */
  onSolved?: (ms: number | null) => void;
  /** Ce qui s'ajoute au panneau de fin (la série en cours) */
  fin?: ReactNode;
  /** La première carte de la fin : continuer à jouer (la grille d'hier, les grilles parues) */
  encore?: ReactNode;
}) {
  const {
    mini, entries, cursor, wrong, message, solved, revealed, current, definition, inputRef,
    selectCell, goTo, ecrire, effacer, onKeyDown, check, reveal, restart,
  } = useGridGame(spec, { onFirstLetter: play });

  const blankRef = useRef<HTMLDivElement>(null);
  // Le style choisi à la dernière impression sur cet appareil (« En couleurs » sinon)
  const [pdfLook] = usePdfLook();
  const [printing, setPrinting] = useState(false);
  const [askSolution, setAskSolution] = useState(false);
  const [askJoker, setAskJoker] = useState(false);
  const [jokers, setJokers] = useState(0);
  const [peekLeft, setPeekLeft] = useState<number | null>(null); // secondes restantes du coup d'œil
  // Sur un écran très étroit (320 px), la grille garde 56 à 64 px par case et défile de côté : on le dit tant que la
  // dernière colonne n'a pas été vue, sinon on ne la soupçonne pas (vérification du 19/12/2026)
  const defile = useRef<HTMLDivElement>(null);
  const [resteACote, setResteACote] = useState(false);
  useEffect(() => {
    const boite = defile.current;
    if (!boite) return;
    const mesurer = () => setResteACote(boite.scrollLeft + boite.clientWidth < boite.scrollWidth - 8);
    mesurer();
    boite.addEventListener("scroll", mesurer, { passive: true });
    const observateur = new ResizeObserver(mesurer);
    observateur.observe(boite);
    return () => {
      boite.removeEventListener("scroll", mesurer);
      observateur.disconnect();
    };
  }, []);

  // L'horloge : discrète, elle démarre à la première lettre et s'arrête sur une grille juste ou révélée
  const [running, setRunning] = useState(false);
  const startedAt = useRef(0);
  const [elapsed, setElapsed] = useState<number | null>(null); // figée, une fois la partie finie
  const played = useRef(false); // la balise « partie jouée » ne part qu'une fois par page
  const [, setTick] = useState(0);

  function play() {
    if (!running && !solved && !revealed) {
      startedAt.current = Date.now();
      setElapsed(null);
      setRunning(true);
    }
    if (!played.current) {
      played.current = true;
      trackPlay();
    }
  }

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setTick((count) => count + 1), 1000);
    return () => clearInterval(timer);
  }, [running]);

  useEffect(() => {
    if ((solved || revealed) && running) {
      setElapsed(Date.now() - startedAt.current);
      setRunning(false);
    }
  }, [solved, revealed, running]);

  // La réussite part une fois l'horloge arrêtée, pour en donner le temps ; une seule fois par partie. Le coup d'œil
  // et le joker sont des aides : la grille finie juste compte ; seule la solution dévoilée l'empêche (l'auteur, 26/10)
  const reported = useRef(false);
  useEffect(() => {
    if (!solved) reported.current = false;
    else if (!revealed && !running && !reported.current) {
      reported.current = true;
      onSolved?.(elapsed);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [solved, revealed, running, elapsed]);

  // La grille complète et juste se termine d'elle-même : le « Bravo » n'attend pas un clic sur le joker,
  // qui reste le geste pour souligner les erreurs en cours de route. L'effet ne regarde que le basculement
  // de `complete` : le vérifier à chaque frappe ne ferait que refuser ce qu'il vient d'accorder.
  const everyLetter = Object.keys(mini.solution);
  const complete = everyLetter.length > 0 && everyLetter.every((key) => entries[key] === mini.solution[key]);
  useEffect(() => {
    if (complete && !solved && !revealed) check();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [complete]);

  // Le coup d'œil défile tout seul ; à la fin, la grille du joueur revient et le clavier se rouvre
  useEffect(() => {
    if (peekLeft === null) return;
    if (peekLeft <= 0) {
      setPeekLeft(null);
      inputRef.current?.focus();
      return;
    }
    const timer = setTimeout(() => setPeekLeft((left) => (left == null ? null : left - 1)), 1000);
    return () => clearTimeout(timer);
  }, [peekLeft, inputRef]);

  const restartGame = () => {
    restart();
    setRunning(false);
    setElapsed(null);
  };

  const utiliserJoker = () => {
    setJokers((tours) => tours + 1);
    check();
  };
  const clicJoker = () => {
    // La première fois, le joker s'explique : on sait ce qu'on dépense avant de le faire
    if (jokers === 0) setAskJoker(true);
    else utiliserJoker();
  };

  const print = async () => {
    const blank = blankRef.current?.querySelector("svg");
    if (!blank) return;
    setPrinting(true);
    try {
      // La grille seule : la solution ne s'imprime pas, elle se joue
      await exportPdf(title, blank, null, "a4", `Mots fléchés · ${mini.grid.width} × ${mini.grid.height} cases`, pdfLook);
      trackPdfExport();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "L'impression a échoué.");
    } finally {
      setPrinting(false);
    }
  };

  /** Le lien seul, jamais une partie : la feuille de partage du téléphone, sinon le presse-papiers. */
  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${title} — ${site.name}`, url });
        return;
      } catch (error) {
        // Le partage fermé sans partir : un changement d'avis, pas un échec à signaler
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Lien copié — envoie la grille à qui tu veux.");
    } catch {
      toast.error("Le lien n’a pas pu être copié.");
    }
  };

  // Les horizontaux d'abord, puis les verticaux, chacun dans l'ordre de lecture
  const byDirection = [...mini.words].sort(
    (a, b) => Number(a.direction === "down") - Number(b.direction === "down") || a.y - b.y || a.x - b.x,
  );

  const peeking = peekLeft !== null;
  const letters = peeking ? mini.solution : entries; // pendant le coup d'œil, la grille complétée
  const shown = {
    ...mini.grid,
    cells: mini.grid.cells.map((cell) => (cell.is_black ? cell : { ...cell, char: letters[keyOf(cell)] ?? "" })),
  };
  const mystery = mini.grid.mystery;
  const finished = solved || revealed;
  // La partie finie, le panneau de fin vient à l'écran (demande de l'auteur du 26/10/2026) : le clavier du téléphone
  // se ferme, et la page descend jusqu'à lui, d'un coup
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!finished) return;
    inputRef.current?.blur();
    // Deux images plus tard : la page qui l'entoure ajoute au-dessus ce que la partie finie lui apprend (réussite, série)
    // et repousserait le panneau hors de l'écran (grille du 03/11/2026, panneau 64 px trop bas)
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => endRef.current?.scrollIntoView({ block: "center" }));
    });
    return () => cancelAnimationFrame(frame);
  }, [finished, inputRef]);
  // Le sens des mots (ADR 0028) : seulement la partie finie, jamais pendant (pas même demandé à l'API avant)
  const sens = useSensDesMots(mini.words.map((word) => word.text), finished);
  const clock = running ? Date.now() - startedAt.current : elapsed;

  const totalLetters = everyLetter.length;
  const written = everyLetter.filter((key) => entries[key]).length;
  const shareUrl = typeof window === "undefined" ? "" : window.location.href;
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Lien copié : envoie la grille à qui tu veux.");
    } catch {
      toast.error("Le lien n’a pas pu être copié.");
    }
  };

  /** La fin de partie (maquette S-Jouer, état « grille réussie ») : un choix, pas un appel. */
  const finDePartie = (
    <div ref={endRef} className="scroll-mt-24 space-y-5" data-testid="grid-end">
      <div className="space-y-1">
        {solved && (
          <p className="text-sm font-semibold uppercase tracking-wide text-attenue">
            Grille réussie · {mini.words.length} / {mini.words.length}
          </p>
        )}
        <p className="text-[26px] font-extrabold leading-tight tracking-[-0.01em]">
          {solved ? "Bravo, la grille est juste !" : "Voici la solution."}
        </p>
        <p className="text-[16px] text-attenue">
          {solved && clock != null && <>Terminée en {inWords(clock)}. </>}
          {mystery && (
            <>
              Le mot mystère était <strong className="font-grille text-foreground">{mystery.word}</strong>.
            </>
          )}
        </p>
        {fin}
      </div>
      <p className="text-[17px] font-semibold">Et maintenant, c’est comme tu veux.</p>
      {encore && <div className="rounded-[20px] bg-sauge p-5">{encore}</div>}
      <div className="space-y-3 rounded-[20px] border-[1.5px] border-trait p-5">
        <p className="text-[17px] font-bold">La grille t’a plu ?</p>
        <p className="text-[15px] text-attenue">Partage-la à un ami : il la jouera avec le même lien.</p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => void copyLink()} data-testid="share-button">
            <Link2 className="size-4" aria-hidden />
            Copier le lien
          </Button>
          <Button asChild size="sm" variant="outline">
            <a href={`mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(shareUrl)}`}>
              <Mail className="size-4" aria-hidden />
              E-mail
            </a>
          </Button>
          <Button asChild size="sm" variant="outline">
            <a href={`sms:?&body=${encodeURIComponent(`${title} ${shareUrl}`)}`}>
              <MessageSquare className="size-4" aria-hidden />
              SMS
            </a>
          </Button>
        </div>
      </div>
      <div className="space-y-2 rounded-[20px] border-[1.5px] border-trait p-5">
        <p className="text-[17px] font-bold">Et si tu essayais de créer ta propre grille ?</p>
        <p className="text-[15px] text-attenue">
          Tu donnes tes mots, le moteur remplit la grille, tu écris les définitions. Gratuit de bout en bout, jusqu’au
          PDF.
        </p>
        <Button asChild size="sm" variant="outline">
          <Link href="/creer">Essayer la création</Link>
        </Button>
      </div>
      <button type="button" onClick={restartGame} className="text-sm text-attenue underline underline-offset-4 hover:text-foreground">
        Effacer et refaire celle-ci
      </button>
    </div>
  );

  return (
    <section aria-label={title} className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)] lg:items-start lg:gap-10">
      <div className="min-w-0 lg:col-start-1 lg:row-start-1">
        {/* Téléphone et tablette : la définition en cours colle en haut de l'écran (sous l'en-tête à partir de la
            tablette) ; clavier ouvert ou grande grille, elle reste lisible. Sur ordinateur, la bande la remplace. */}
        <div data-collant className="sticky top-0 z-10 -mx-4 flex items-center justify-between gap-4 bg-background px-4 py-2 md:top-[4.875rem] md:mx-0 md:px-0 lg:hidden">
          <p className="min-h-7 flex-1 text-lg font-semibold text-foreground" aria-live="polite" data-testid="grid-clue">
            {current && definition ? `${definition} (${plural(current.text.length, "lettre")})` : " "}
          </p>
          <p className="shrink-0 font-mono text-sm text-muted-foreground" data-testid="grid-chrono" aria-label="Temps de la partie">
            {clock != null ? chrono(clock) : "0:00"}
          </p>
        </div>
        {peeking && (
          <p className="mt-3 flex items-center justify-center gap-3 rounded-[14px] border-[1.5px] border-encre bg-[#fff1a8] p-2 text-sm text-foreground" data-testid="grid-peek">
            <Eye className="h-4 w-4 shrink-0" aria-hidden />
            La solution, encore {plural(peekLeft ?? 0, "seconde")}…
            <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => setPeekLeft(null)}>J’ai vu</Button>
          </p>
        )}
        {/* La grille tient en entier dans la hauteur de la fenêtre (sous l'en-tête et la définition en cours), quelle
            que soit sa taille : sa largeur est bornée par la hauteur disponible, à ses proportions. Sur ordinateur, c'est
            la seule borne. En dessous de 64 px par case, les définitions ne se lisent plus : sur un écran étroit, la grille garde cette
            taille et défile de côté. Les grilles de 6 colonnes (format téléphone) descendent à 56 px : elles tiennent
            sans défiler de 375 à 430 px de large, et leurs définitions se lisent aussi en clair dessous */}
        {resteACote && (
          <p className="mt-3 text-right text-sm text-attenue" data-testid="grille-defile">
            La grille continue à droite : fais-la glisser →
          </p>
        )}
        <div ref={defile} className={`-mx-4 mt-3 overflow-x-auto px-4 lg:mx-0 lg:px-0 ${peeking ? "pointer-events-none" : ""}`}>
          <div
            className="relative mx-auto min-w-[var(--largeur-mini)] max-w-[min(48rem,calc((100svh-6rem)*var(--proportion)))] md:max-w-[min(48rem,calc((100svh-8rem)*var(--proportion)))] lg:min-w-0"
            style={
              {
                "--largeur-mini": `${mini.grid.width * (mini.grid.width <= 6 ? 56 : 64)}px`,
                "--proportion": mini.grid.width / mini.grid.height,
              } as CSSProperties
            }
          >
            <GridSvg
              grid={shown}
              variant="lettres"
              definitions={mini.definitions}
              selectedCell={cursor}
              onSelectCell={selectCell}
              litCells={current?.cells}
              unknownCells={wrong}
              letterFont={HAND_FONT}
              mysteryLetters={mystery ? mysteryPlayed(mini, letters) : undefined}
            />
            <SaisieGrille
              inputRef={inputRef}
              cursor={cursor}
              onLetters={ecrire}
              onBackspace={effacer}
              onKeyDown={onKeyDown}
              enterKeyHint="next"
              disabled={peeking}
              // Revenir à la saisie reprend où l'on en était ; seul un début de partie va au premier mot
              onFocus={() => !cursor && mini.words[0] && goTo(mini.words[0])}
            />
          </div>
        </div>
      </div>

      <aside className="mt-6 space-y-5 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-3" aria-label="La partie">
        {finished ? (
          // Sous la grille au téléphone, dans la colonne de droite sur ordinateur
          finDePartie
        ) : (
          <>
            <div className="hidden lg:block">
              <BandeDuMot
                word={current ?? null}
                definition={definition}
                entries={entries}
                cursor={cursor}
                wrong={wrong}
                onSelect={selectCell}
              />
            </div>
            <div className="flex items-baseline justify-between text-[16px]">
              <span data-testid="lettres-ecrites">
                <strong>{written}</strong> lettre{written > 1 ? "s" : ""} sur {totalLetters}
              </span>
              <span className="hidden font-mono text-attenue lg:inline" aria-label="Temps de la partie">
                {clock != null ? inWords(clock) : "0 s"}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={clicJoker} data-testid="joker-button">
                Joker{jokers > 0 ? ` · ${jokers}` : ""}
              </Button>
              <Button variant="outline" onClick={() => setAskSolution(true)}>Voir la solution</Button>
            </div>
            {/* Sur écran tactile, pas de touches de clavier à montrer : le geste du doigt */}
            <p className="hidden text-sm text-attenue pointer-coarse:block">
              Touche une case ou une définition, puis tape. Touche encore la case pour changer de sens.
            </p>
            <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-attenue pointer-coarse:hidden">
              <span><kbd className="kbd">← ↑ → ↓</kbd> se déplacer</span>
              <span><kbd className="kbd">Tab</kbd> changer de sens</span>
              <span><kbd className="kbd">Entrée</kbd> mot suivant</span>
              <span><kbd className="kbd">Retour arrière</kbd> effacer</span>
            </p>
            {mystery && <p className="text-sm text-attenue">Les cases numérotées remplissent le mot mystère.</p>}
          </>
        )}
        <p className="min-h-5 text-sm text-foreground" role="status">{finished ? "" : message}</p>
        <div className="flex flex-wrap gap-x-4 text-sm">
          {!finished && (
            <button type="button" onClick={restartGame} className="min-h-11 text-attenue underline underline-offset-4 hover:text-foreground">
              Recommencer
            </button>
          )}
          <button type="button" disabled={printing} onClick={print} className="inline-flex min-h-11 items-center gap-1.5 text-attenue underline underline-offset-4 hover:text-foreground">
            {printing ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Printer className="size-4" aria-hidden />}
            Imprimer
          </button>
          {!finished && (
            <button type="button" onClick={share} className="inline-flex min-h-11 items-center gap-1.5 text-attenue underline underline-offset-4 hover:text-foreground">
              <Share2 className="size-4" aria-hidden />
              Partager
            </button>
          )}
        </div>
      </aside>

      {/* Sous la grille, dans sa colonne : la colonne de droite, collante, ne peut plus passer par-dessus */}
      <div className="min-w-0 lg:col-start-1 lg:row-start-2">
        {finished && Object.keys(sens).length > 0 && (
          <details open className="mt-6 rounded-[20px] border-[1.5px] border-trait p-5" data-testid="sens-des-mots">
            <summary className="cursor-pointer text-[16px] font-semibold">Les mots de la grille et leur sens</summary>
            <ul className="mt-3 space-y-2">
              {mini.words.filter((word) => sens[word.text]).map((word) => (
                <li key={`${word.text}-${word.x}-${word.y}-${word.direction}`}>
                  <p className="text-sm">
                    <span className="font-grille font-semibold">{word.text}</span>
                    {mini.cluesByWord[word.text] && (
                      <span className="ml-2 italic text-muted-foreground">« {mini.cluesByWord[word.text]} »</span>
                    )}
                  </p>
                  <SensTexte word={word.text} sens={sens[word.text]} />
                </li>
              ))}
            </ul>
            <SensMention className="mt-3 border-t pt-3" />
          </details>
        )}
        {/* Dans la grille, les définitions ont leur taille d'imprimé : trop petites pour un écran. Les voici en clair. */}
        <ol className="mt-6 gap-x-6 text-[15px] sm:columns-2 lg:columns-3" aria-label="Les définitions">
          {byDirection.map((word) => {
            const active = word === current;
            const done = word.cells.every((cell) => entries[cell]);
            return (
              <li key={`${word.direction}-${word.x}-${word.y}`} className="break-inside-avoid py-0.5">
                <button
                  type="button"
                  className={`w-full rounded px-2 py-1 text-left ${active ? "bg-jaune text-encre" : "hover:bg-sauge"} ${done && !active ? "text-muted-foreground" : ""}`}
                  onClick={() => goTo(word)}
                >
                  <span aria-hidden="true">{word.direction === "across" ? "→ " : "↓ "}</span>
                  {mini.cluesByWord[word.text]} <span className="text-muted-foreground">({word.text.length})</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Le joker, la première fois : qu'il s'explique avant d'agir */}
      <Dialog open={askJoker} onOpenChange={setAskJoker}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Utiliser le joker ?</DialogTitle>
            <DialogDescription>
              Le joker vérifie les cases déjà complétées : une lettre fausse s’y souligne en rouge. Il
              n’écrit rien à ta place.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost" size="sm">Pas maintenant</Button>
            </DialogClose>
            <DialogClose asChild>
              <Button size="sm" onClick={utiliserJoker}>Utiliser le joker</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* La solution ne se dévoile pas par mégarde : un coup d’œil ou l’abandon, en connaissance de cause */}
      <Dialog open={askSolution} onOpenChange={setAskSolution}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Dévoiler la solution ?</DialogTitle>
            <DialogDescription>
              Un coup d’œil de trois secondes, le temps de débloquer une case — ou la grille dévoilée pour
              de bon, et la partie s’arrête là.
              {onSolved && " Dévoilée, la grille ne comptera pas parmi tes réussites ; le coup d’œil, lui, ne l’empêche pas."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost" size="sm">Annuler</Button>
            </DialogClose>
            {!finished && (
              <DialogClose asChild>
                <Button variant="outline" size="sm" onClick={reveal}>Abandonner</Button>
              </DialogClose>
            )}
            <DialogClose asChild>
              <Button size="sm" onClick={() => setPeekLeft(PEEK_SECONDS)}>Regarder vite fait (3 s)</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Le rendu du PDF : hors cadre mais mis en page, sinon l'export ne mesure rien */}
      <div ref={blankRef} aria-hidden className="pointer-events-none absolute -left-[9999px] top-0 w-[640px]">
        <GridSvg grid={mini.grid} variant="vierge" definitions={mini.definitions} definitionFill={definitionFillOf(pdfLook)} />
      </div>
    </section>
  );
}
