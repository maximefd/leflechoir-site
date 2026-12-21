"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Languette } from "@/components/humain/languette";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { AlertTriangle, BookOpen, RefreshCw } from "lucide-react";
import { ActionsGrille, useActionsGrille, type SavedRef } from "@/components/generer/actions";
import { AttenteMots, ATTENTE_MIN_MS } from "@/components/generer/attente";
import { MotsDeLaGrille, ResultatGrille } from "@/components/generer/resultat";
import { ChoixTaille, isSide } from "@/components/generer/taille";
import { ApiError, apiFetch, apiStream } from "@/lib/api-client";
import { useDebounce } from "@/hooks/use-debounce";
import type { GridData } from "@/components/grid/grid-display";
import { WordList, type WordEntry } from "@/components/grid/word-list";
import { chancesEnMots, estimationEnMots, FitNotice, SizeAdvice, type Difficulty } from "@/components/grid/difficulty-panel";
import { DictionaryPicker } from "@/components/grid/dictionary-picker";
import { loadLastGrid, storeLastGrid } from "@/lib/last-grid";
import { readPreparedLink, type PreparedLink } from "@/lib/grille-api";
import { wordProblem } from "@/lib/mots-saisis";
import { mysteryProblem, normalizeMystery } from "@/lib/mystery";
import { corpsAvance, MotsEcartes, ReglagesAvances, reglagesIllisibles, useAccesAvance, useMotsEcartes, useReglages } from "@/components/generer/reglages-avances";

/** La grille est là, mais le mot mystère n'a pas pu y être écrit : il manque des lettres (#218). */
type MysteryError = { error: string; reason: string; missing: string[] };

type GridSize = { width: number; height: number };

const sizeKey = (size: GridSize) => `${size.width}x${size.height}`;
const DEFAULT_SIZE = { width: "10", height: "13" };

/** Où en est la recherche (#209, #220) : de quoi faire avancer la barre, sans montrer de grille intermédiaire. */
type Search = {
  /** Début de la recherche, horloge du navigateur (ms). */
  startedAt: number;
  /** Fin attendue annoncée par l'API (`expected_s`), en secondes depuis le début ; `null` avant le premier événement. */
  expected: number | null;
  record: number | null;
  words: number;
};

// Le moteur écrit sans accent ni tiret : ARC-EN-CIEL est placé sous la forme ARCENCIEL
const plainWord = (word: string) => word.normalize("NFD").replace(/[^A-Za-z]/g, "").toUpperCase();

/** Une demande d'estimation, gardée en texte le temps que la saisie se pose (`useDebounce`). */
function parseRequestKey(key: string): { words: string[]; size: GridSize | null } {
  const { words, size } = JSON.parse(key) as { words: string[]; size: string };
  const [width, height] = size.split("x").map(Number);
  return { words, size: size ? { width, height } : null };
}

/**
 * Ce que veulent dire des échecs répétés, quand l'estimation annonçait mieux.
 *
 * À 66 % par tentative, trois échecs de suite n'arrivent qu'une fois sur 26. Le dire vaut mieux que
 * de laisser l'auteur relancer indéfiniment : la vraie information, c'est que l'estimation — mesurée
 * sur des mots courants du lexique — ne colle pas à ses mots.
 */
function RepeatedFailures({ attempts, hardest }: { attempts: number; rate: number | null; hardest: string | null }) {
  if (attempts < 2) return null;
  return (
    <div className="mt-3 space-y-2 border-t border-destructive/20 pt-3 text-[15px]">
      <p>
        <strong>
          {attempts} tentatives, {attempts} échecs.
        </strong>{" "}
        L&apos;estimation ne colle pas à tes mots : relancer encore ne changera probablement rien.
      </p>
      <p className="text-attenue">Ce qui change vraiment les choses, dans l&apos;ordre :</p>
      <ul className="list-disc space-y-1 pl-5 text-attenue">
        {hardest && (
          <li>
            passer <span className="font-grille font-bold">{hardest}</span> en « Souhaité » : il sera placé s&apos;il
            rentre, sans faire échouer la grille ;
          </li>
        )}
        <li>raccourcir : c&apos;est la longueur qui décide, bien plus que le nombre de mots ;</li>
        <li>prendre la taille conseillée : pour des mots longs, une grande grille offre plus d&apos;emplacements.</li>
      </ul>
    </div>
  );
}

/** « Signaler ce problème » : le formulaire de contact, déjà réglé sur « problème » et muni de l'identifiant de la requête. */
function ReportProblem({ requestId }: { requestId: string | null }) {
  const href = requestId ? `/contact?reason=problem&request=${encodeURIComponent(requestId)}` : "/contact?reason=problem";
  return (
    <p className="text-sm">
      <Link href={href} className="underline underline-offset-2">Signaler ce problème</Link>
    </p>
  );
}

/** Serveur occupé (`busy_server`) : nombre de nouveaux essais automatiques, et l'attente avant chacun */
const BUSY_RETRIES = 3;
const BUSY_RETRY_S = 4;

/** Refus de génération : chaque cause mérite sa propre explication, pas un « impossible » commun. */
function FailureNotice({
  error,
  attempts,
  rate,
  hardest,
  requiredCount,
}: {
  error: ApiError;
  attempts: number;
  requiredCount: number;
  rate: number | null;
  hardest: string | null;
}) {
  const data = error.data as {
    reason?: string;
    details?: { word: string; problem: string }[];
    unplaced?: string[];
  };

  return (
    <div className="space-y-2 rounded-[20px] bg-sauge p-5">
      <p className="font-medium text-destructive">{error.message}</p>

      {data.reason === "must_words" && (
        <>
          <ul className="space-y-1 text-sm">
            {(data.details ?? []).map((detail) => (
              <li key={detail.word}>
                <span className="font-mono font-semibold">{detail.word}</span> — {detail.problem}
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">
            Agrandis la grille, raccourcis ces mots, ou passe-les en « Souhaité ».
          </p>
        </>
      )}

      {data.reason === "must_words_unplaced" && (
        <p className="text-sm">
          Le solveur n&apos;a pas réussi à placer{" "}
          <span className="font-mono font-semibold">{(data.unplaced ?? []).join(", ")}</span>. Ces mots entrent
          dans la grille, mais aucun croisement ne fonctionne. Relance pour tenter une autre disposition, ou
          passe-les en « Souhaité ».
        </p>
      )}

      {data.reason === "timeout" && (
        <p className="text-sm">
          {requiredCount > MAX_REQUIRED_BY_DEFAULT
            ? `Ta liste compte ${requiredCount} mots obligatoires : c'est beaucoup pour une seule grille. Garde « Obligatoire » ` +
              "pour les plus importants ; les autres seront placés s'ils rentrent."
            : "Relance : chaque tentative suit un chemin différent."}
        </p>
      )}

      <RepeatedFailures attempts={attempts} rate={rate} hardest={hardest} />
      <ReportProblem requestId={error.requestId} />
    </div>
  );
}

/** Au-delà de trois mots, ou sous 70 % de chances, un mot ajouté arrive souhaité. */
const MAX_REQUIRED_BY_DEFAULT = 3;
const REQUIRED_THRESHOLD = 0.7;
/**
 * L'écran de génération.
 *
 * Pensé pour quelqu'un qui arrive sans rien savoir : une taille, un bouton, une grille. Imposer des
 * mots reste possible, mais c'est une **option**, repliée par défaut — l'ancien écran ouvrait sur la
 * liste de mots et laissait croire qu'il fallait la remplir.
 *
 * La demande et la dernière grille sont gardées dans le navigateur (`last-grid`) : on peut aller se
 * connecter et revenir la conserver.
 */
const LANGUES: Record<string, string> = { de: "allemand", en: "anglais" };

/** Ce que le lien préparé n'a pas pu suivre, dit plutôt que passé sous silence : la grille part quand même. Le niveau
 * n'en fait pas partie : le générateur du site choisit ses mots lui-même, et les assistants le donnent presque toujours. */
function announce(link: PreparedLink) {
  const notes: string[] = [];
  if (link.lang && link.lang !== "fr") {
    notes.push(`Le lien demande une grille en ${LANGUES[link.lang] ?? link.lang} : ce site fait des grilles en français.`);
  }
  if (link.ignored.length) notes.push(`Pas compris, donc laissé de côté : ${link.ignored.join(", ")}.`);
  if (notes.length) toast.info(notes.join(" "), { duration: 12_000 });
}

export function GridClientLayout() {
  const [entries, setEntries] = useState<WordEntry[]>([]);
  const [sizeFields, setSizeFields] = useState(DEFAULT_SIZE);
  const [dictionaryIds, setDictionaryIds] = useState<number[]>([]);
  const [gridData, setGridData] = useState<GridData | null>(null);
  const [saved, setSaved] = useState<SavedRef | null>(null);
  // Les mots demandés que le moteur n'a pas pu placer : un souhaité absent doit se voir
  const [unplaced, setUnplaced] = useState<string[]>([]);
  const [restored, setRestored] = useState(false);
  const [failure, setFailure] = useState<ApiError | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  // Où en est la recherche (#220) : la barre, pas de grille intermédiaire
  const [search, setSearch] = useState<Search | null>(null);
  const streamRef = useRef<AbortController | null>(null);
  // Échecs consécutifs pour une même demande : c'est leur répétition qui informe, pas le dernier
  const [failures, setFailures] = useState(0);
  // Serveur occupé (ses places de génération sont prises) : les secondes avant le nouvel essai automatique
  const [busyRetry, setBusyRetry] = useState<number | null>(null);
  const [difficulty, setDifficulty] = useState<Difficulty | null>(null);
  const [isEstimating, setIsEstimating] = useState(false);
  // Le mot mystère tapé, et son échec sur la dernière grille (lettres absentes) : la grille, elle, est là
  const [mystery, setMystery] = useState("");
  const [mysteryOpen, setMysteryOpen] = useState(false);
  // Sa définition (facultative, modifiable ensuite dans l'éditeur) : écrite sur la grille, rangée avec elle
  const [mysteryClue, setMysteryClue] = useState("");
  // L'attente est passée et la grille arrivée : « Ta grille est prête. » s'affiche un instant avant la grille
  const [pret, setPret] = useState(false);
  const [mysteryError, setMysteryError] = useState<MysteryError | null>(null);
  // Réglages avancés : l'auteur connecté, ou tout le monde en local
  const [reglages, setReglages, resetReglages] = useReglages();
  const motsEcartes = useMotsEcartes();
  const acces = useAccesAvance();
  const resultRef = useRef<HTMLElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  // Arrivé par un lien préparé : la grille se lance seule, dès que ses mots sont rangés (obligatoires ou souhaités)
  const [launch, setLaunch] = useState(false);
  // Le lien lu une fois : l'adresse est nettoyée aussitôt, et l'effet de montage peut repasser (mode strict de React)
  const preparedRef = useRef<PreparedLink | null | undefined>(undefined);
  // Le dictionnaire à cocher d'office (`?dictionnaire=3`, depuis « Mes dictionnaires »)
  const dicoRef = useRef(0);
  // Le mot qui compte venu de l'accueil (`?mot=PIANO`), lu une fois pour la même raison
  const motRef = useRef("");

  // Lu après le montage : le stockage n'existe pas au rendu statique, et l'y lire casserait l'hydratation
  useEffect(() => {
    const first = preparedRef.current === undefined;
    if (first) preparedRef.current = readPreparedLink(window.location.search);
    const link = preparedRef.current;
    const last = loadLastGrid();
    if (link) {
      // Le lien préparé (ADR 0032) l'emporte sur la grille gardée : c'est une nouvelle demande. Ses mots passent
      // par le même tri que ceux qu'on tape (« pending ») ; l'adresse est nettoyée pour qu'un rechargement ne relance
      // pas la grille, sauf `utm_source`, que la mesure lit au départ de la page.
      if (link.size) setSizeFields({ width: String(link.size.width), height: String(link.size.height) });
      setEntries(link.words.map((text, index) => ({ id: `lien-${index}-${text}`, text, required: false, pending: true })));
      setMystery(link.mystery);
      setMysteryOpen(Boolean(link.mystery));
      if (first) {
        announce(link);
        const source = new URLSearchParams(window.location.search).get("utm_source");
        window.history.replaceState(null, "", source ? `${window.location.pathname}?utm_source=${encodeURIComponent(source)}` : window.location.pathname);
      }
      setLaunch(true);
    } else if (last) {
      if (last.size) setSizeFields({ width: String(last.size.width), height: String(last.size.height) });
      // Une liste gardée d'avant la vérification à la saisie peut contenir un mot que l'API refuse
      setEntries(last.entries.filter((entry) => !wordProblem(entry.text)));
      setDictionaryIds(last.dictionaryIds);
      setGridData(last.grid);
      setSaved(last.saved);
      setMystery(last.mystery ?? "");
      setMysteryClue(last.grid?.mystery?.clue ?? "");
      if (last.mystery) setMysteryOpen(true);
    }
    // Arrivé de l'accueil ou de « Créer » avec un mot qui compte (`?mot=PIANO`) : il s'ajoute aux mots obligatoires,
    // sans lancer la grille (le visiteur choisit d'abord sa taille). L'adresse est nettoyée.
    if (first) motRef.current = link ? "" : new URLSearchParams(window.location.search).get("mot")?.normalize("NFC").trim().toUpperCase() ?? "";
    const mot = motRef.current;
    if (mot && !wordProblem(mot)) {
      setEntries((current) =>
        current.some((entry) => entry.text === mot) ? current : [...current, { id: `mot-${mot}`, text: mot, required: true }],
      );
    }
    // Arrivé de « Mes dictionnaires » (`?dictionnaire=3`, « Générer une grille avec ces mots ») : ce dictionnaire est coché
    // Lu une fois (l'adresse est nettoyée), appliqué à chaque passage : en mode strict, le second passage relit la
    // grille gardée, qui écraserait le choix
    if (first) dicoRef.current = link ? 0 : Number(new URLSearchParams(window.location.search).get("dictionnaire")) || 0;
    const dico = dicoRef.current;
    if (dico > 0) {
      setDictionaryIds((current) => (current.includes(dico) ? current : [...current, dico]));
    }
    if (first && (mot || dico > 0)) window.history.replaceState(null, "", window.location.pathname);
    setRestored(true);
  }, []);

  const width = Number(sizeFields.width);
  const height = Number(sizeFields.height);
  // La taille demandée, nulle tant qu'elle sort des bornes
  const size: GridSize | null = isSide(width) && isSide(height) ? { width, height } : null;
  const sizeLabel = size ? sizeKey(size) : "";

  useEffect(() => {
    // Avant la lecture, ce serait écraser la grille gardée par un écran encore vide
    if (!restored) return;
    const [storedWidth, storedHeight] = sizeLabel.split("x").map(Number);
    storeLastGrid({
      size: sizeLabel ? { width: storedWidth, height: storedHeight } : null,
      entries,
      dictionaryIds,
      grid: gridData,
      saved,
      mystery,
    });
  }, [restored, sizeLabel, entries, dictionaryIds, gridData, saved, mystery]);
  const mysteryWord = mysteryOpen ? mystery.trim() : "";
  // Pas plus long que la plus grande dimension de la grille (maquettes B7)
  const mysteryLetters = normalizeMystery(mysteryWord).replace(/ /g, "").length;
  const mysteryHint = !mysteryWord
    ? null
    : mysteryProblem(mysteryWord) ??
      (size && mysteryLetters > Math.max(size.width, size.height)
        ? `Pour une grille ${size.width} × ${size.height}, le mot mystère tient en ${Math.max(size.width, size.height)} lettres au plus.`
        : null);

  const chooseSize = (next: GridSize) => setSizeFields({ width: String(next.width), height: String(next.height) });

  const required = entries.filter((entry) => entry.required).map((entry) => entry.text);
  const wished = entries.filter((entry) => !entry.required).map((entry) => entry.text);
  // Le chiffre ne doit pas sauter à chaque frappe : on attend que la saisie se pose
  const estimateKey = useDebounce(JSON.stringify({ words: required, size: sizeLabel }), 300);

  // Tous les mots imposés, obligatoires ou souhaités : ceux qui ne tiennent pas dans la taille (un mot
  // souhaité impossible serait accepté sans rien dire, et jamais placé), et la taille conseillée (#220)
  // Dès qu'un mot est saisi ou changé, même avant de savoir s'il sera obligatoire ; sans taille valide, la taille
  // conseillée seule (retour de l'auteur du 06/10/2026)
  const fitKey = useDebounce(
    JSON.stringify({ words: entries.map((entry) => entry.text), size: sizeLabel }),
    300,
  );
  const [fit, setFit] = useState<Pick<Difficulty, "impossible" | "best_size" | "words"> | null>(null);
  useEffect(() => {
    const { words, size } = parseRequestKey(fitKey);
    if (!words.length) {
      setFit(null);
      return;
    }
    let cancelled = false;
    apiFetch("/api/grids/difficulty", {
      method: "POST",
      body: { must_words: words, ...(size ? { size } : {}), geometry: "sur_mesure" },
    })
      .then((data) => { if (!cancelled) setFit(data); })
      .catch(() => { if (!cancelled) setFit(null); });
    return () => { cancelled = true; };
  }, [fitKey]);

  // Changer un mot ou la taille, c'est une autre demande : les échecs précédents ne la concernent plus
  useEffect(() => setFailures(0), [estimateKey]);

  useEffect(() => {
    const { words, size } = parseRequestKey(estimateKey);
    if (!words.length) {
      setDifficulty(null);
      return;
    }
    let cancelled = false;
    setIsEstimating(true);
    apiFetch("/api/grids/difficulty", {
      method: "POST",
      body: { must_words: words, ...(size ? { size } : {}), geometry: "sur_mesure" },
    })
      .then((data) => { if (!cancelled) setDifficulty(data); })
      .catch(() => { if (!cancelled) setDifficulty(null); })
      .finally(() => { if (!cancelled) setIsEstimating(false); });
    return () => { cancelled = true; };
  }, [estimateKey]);

  /**
   * Obligatoire ou souhaité, décidé à l'ajout : les trois premiers mots arrivent obligatoires tant
   * que la grille garde **plus de 70 %** de chances d'aboutir avec eux ; au-delà, souhaités. Le taux
   * est celui de l'ensemble — PORTE seul passe à 100 %, PORTE et MUSIQUE ensemble tombent à 61 %.
   * Un mot à la fois, dans l'ordre de saisie, puisque chacun change le taux du suivant. L'auteur qui
   * bascule un mot avant la réponse a le dernier mot : sa décision n'est pas écrasée.
   */
  useEffect(() => {
    const next = entries.find((entry) => entry.pending);
    if (!next || !sizeLabel) return;
    const [width, height] = sizeLabel.split("x").map(Number);
    let cancelled = false;
    const already = entries.filter((entry) => entry.required).map((entry) => entry.text);
    const settle = (isRequired: boolean) =>
      setEntries((list) =>
        list.map((entry) =>
          entry.id === next.id && entry.pending ? { ...entry, required: isRequired, pending: false } : entry,
        ),
      );
    if (already.length >= MAX_REQUIRED_BY_DEFAULT) {
      // Tous les mots en attente d'un coup : un par rendu, une longue liste collée enchaînerait des dizaines de
      // mises à jour (« Maximum update depth exceeded »)
      setEntries((list) =>
        list.some((entry) => entry.pending)
          ? list.map((entry) => (entry.pending ? { ...entry, required: false, pending: false } : entry))
          : list,
      );
      return;
    }
    apiFetch("/api/grids/difficulty", {
      method: "POST",
      body: { must_words: [...already, next.text], size: { width, height }, geometry: "sur_mesure" },
    })
      // Sans taux mesuré, le mot arrive souhaité : il ne peut pas faire échouer la grille
      .then((data) => {
        if (!cancelled) settle(typeof data.success_rate === "number" && data.success_rate > REQUIRED_THRESHOLD);
      })
      .catch(() => { if (!cancelled) settle(false); });
    return () => { cancelled = true; };
  }, [entries, sizeLabel]);

  const generate = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (!size || mysteryHint) return;
    const illisibles = acces.actif ? reglagesIllisibles(reglages) : [];
    if (illisibles.length > 0) {
      setFailure(new ApiError(`Réglages avancés : ${illisibles.map((nom) => `« ${nom} »`).join(", ")} ${illisibles.length > 1 ? "attendent des nombres" : "attend un nombre"}.`,
        0, { reason: "advanced_invalid" }));
      return;
    }
    setIsGenerating(true);
    setFailure(null);
    setGridData(null);
    setSaved(null);
    setUnplaced([]);
    setMysteryError(null);
    setPret(false);
    const startedAt = Date.now();
    // Sur téléphone, l'attente puis la grille tombent sous le formulaire : la page y descend seule (maquettes B7)
    if (window.matchMedia("(max-width: 1023px)").matches) {
      window.setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    }
    // En flux (#209) : les événements `progress` font avancer la barre (#220) ; la grille arrive avec `done`
    const stream = new AbortController();
    streamRef.current = stream;
    setSearch({ startedAt, expected: null, record: null, words: 0 });
    try {
      const request = () =>
        apiStream(
          "/api/grids/generate",
          {
            method: "POST",
            signal: stream.signal,
            body: {
              size,
              geometry: "sur_mesure",
              seed: Math.floor(Math.random() * 1_000_000),
              must_words: required,
              wish_words: wished,
              wish_dictionary_ids: dictionaryIds,
              ...(mysteryWord ? { mystery_word: mysteryWord } : {}),
              ...(acces.actif ? corpsAvance(reglages, motsEcartes.ecartes) : {}),
            },
          },
          (event, payload) => {
            if (event !== "progress") return;
            setSearch((current) =>
              current && {
                ...current,
                expected: typeof payload.expected_s === "number" ? payload.expected_s : current.expected,
                record: typeof payload.record === "number" ? payload.record : current.record,
                words: Number(payload.words ?? current.words),
              },
            );
          },
        );
      let data: Awaited<ReturnType<typeof request>>;
      for (let attempt = 1; ; attempt++) {
        try {
          data = await request();
          break;
        } catch (error) {
          // Les places de génération sont prises : on réessaie tout seul, quelques fois, avant d'afficher l'erreur
          const busy = error instanceof ApiError && error.data.reason === "busy_server";
          if (!busy || attempt > BUSY_RETRIES || stream.signal.aborted) throw error;
          for (let left = BUSY_RETRY_S; left > 0; left--) {
            setBusyRetry(left);
            await new Promise((resolve) => window.setTimeout(resolve, 1000));
            if (stream.signal.aborted) throw error;
          }
          setBusyRetry(null);
        }
      }
      const grid = data.grid as GridData;
      if (grid.mystery && mysteryClue.trim()) grid.mystery = { ...grid.mystery, clue: mysteryClue.trim() };
      // L'attente dure au moins 2,4 s, puis « Ta grille est prête. » un instant (maquettes B7)
      await new Promise((resolve) => window.setTimeout(resolve, Math.max(0, startedAt + ATTENTE_MIN_MS - Date.now())));
      if (stream.signal.aborted) return;
      setPret(true);
      await new Promise((resolve) => window.setTimeout(resolve, 450));
      setGridData(grid);
      setMysteryError((data.mystery_error as MysteryError | undefined) ?? null);
      setUnplaced(wished.filter((word) => !grid.words.some((placed) => plainWord(placed.text) === plainWord(word))));
      setFailures(0);
    } catch (error) {
      // Page quittée : rien à afficher
      if (stream.signal.aborted) return;
      setFailures((count) => count + 1);
      setFailure(error instanceof ApiError
        ? error
        : new ApiError(error instanceof Error ? error.message : "Une erreur inattendue est survenue.", 0, {}));
    } finally {
      if (streamRef.current === stream) {
        streamRef.current = null;
        setBusyRetry(null);
        setIsGenerating(false);
        setSearch(null);
      }
    }
  };

  // Une recherche en cours s'arrête si la page est quittée
  useEffect(() => () => streamRef.current?.abort(), []);

  // Le lien préparé : un seul départ, une fois les mots du lien rangés, sans clic (demande de l'auteur du 13/11/2026)
  useEffect(() => {
    if (!launch || !restored || entries.some((entry) => entry.pending)) return;
    // Un mot mystère que la grille ne peut pas porter : la grille part sans lui, et l'écran le dit
    if (mysteryHint) {
      toast.info(`Mot mystère laissé de côté : ${mysteryHint}`, { duration: 12_000 });
      setMysteryOpen(false);
      return;
    }
    setLaunch(false);
    void generate();
    // `generate` lit l'état du rendu en cours : c'est celui qu'on veut, et il change à chaque rendu
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [launch, restored, entries, mysteryHint]);

  const actions = useActionsGrille(gridData, saved, setSaved);
  const chances = Object.fromEntries((fit?.words ?? []).map((word) => [word.word.toUpperCase(), chancesEnMots(word.success_rate)]));
  const changeClue = (clue: string) => {
    setMysteryClue(clue);
    // La grille déjà là la reçoit aussi : elle s'imprime et se range avec
    setGridData((grid) => (grid?.mystery ? { ...grid, mystery: { ...grid.mystery, clue: clue.trim() || null } } : grid));
  };

  return (
    <main className="mx-auto max-w-[1200px] px-5 pt-8 pb-16 md:px-10">
      <nav aria-label="Fil d'Ariane" className="text-[15px] text-attenue">
        <Link href="/creer" className="underline underline-offset-4">Créer</Link> / Générer
      </nav>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-[44px] leading-[1.02] font-extrabold tracking-[-0.03em] md:text-[56px]">Générer une grille</h1>
        {/* Mots fléchés ou mots croisés : la génération des croisés arrive bientôt (choix du 01/12/2026) */}
        <div className="flex items-center rounded-full bg-sauge p-1" role="group" aria-label="Genre de grille">
          <span aria-current="true" className="rounded-full bg-foreground px-5 py-2 text-[17px] font-semibold text-background">Mots fléchés</span>
          <span aria-disabled="true" title="La génération des mots croisés arrive bientôt" className="flex items-center gap-2 px-4 py-2 text-[17px] font-semibold text-attenue">
            Mots croisés
            <span className="rounded-full bg-background px-2 py-0.5 text-xs font-bold">bientôt</span>
          </span>
        </div>
      </div>
      {!gridData && !isGenerating && (
        <p className="mt-4 max-w-[44em] text-lg text-attenue">
          Le moteur remplit la grille autour des mots que tu as choisis. Tu corriges la grille comme tu le souhaites.
          Tu écris tes définitions.
        </p>
      )}

      <div className="mt-8 grid items-start gap-10 lg:grid-cols-[minmax(0,460px)_minmax(0,1fr)]">
        <form ref={formRef} onSubmit={generate} className="space-y-8 rounded-[28px] bg-sauge p-6 md:p-7">
          {/* Les mots, puis la taille, les options et le bouton (maquettes B7). Les mots sont facultatifs : sans eux,
              le moteur choisit tout seul */}
          <section className="space-y-3">
            <h2 className="text-lg font-bold">
              Tes mots <span className="font-normal text-attenue">(facultatif)</span>
            </h2>
            <WordList entries={entries} onChange={setEntries} disabled={isGenerating} chances={chances} illimite={acces.actif} />
            {fit && fit.impossible?.length > 0 && <FitNotice fit={fit} />}
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold">Taille</h2>
            {fit?.best_size && (
              <SizeAdvice best={fit.best_size} current={size} onApply={chooseSize} disabled={isGenerating} />
            )}
            <ChoixTaille value={sizeFields} onChange={setSizeFields} disabled={isGenerating} />
          </section>

          <section className="space-y-4">
            <h2 className="text-lg font-bold">Options</h2>
            <div>
              <label className="flex items-center gap-3 text-[17px]">
                <input
                  type="checkbox"
                  checked={mysteryOpen}
                  disabled={isGenerating}
                  onChange={(event) => setMysteryOpen(event.target.checked)}
                  className="size-5 accent-foreground"
                />
                Mot mystère
              </label>
              {mysteryOpen ? (
                <div className="mt-3 space-y-3 pl-8">
                  <label className="block">
                    <span className="text-[15px] font-semibold">Le mot</span>
                    <Input
                      value={mystery}
                      maxLength={40}
                      disabled={isGenerating}
                      placeholder="Ex : VOYAGE"
                      onChange={(event) => setMystery(event.target.value)}
                      aria-invalid={mysteryHint ? true : undefined}
                      aria-describedby={mysteryHint ? "mystery-hint" : undefined}
                      className="mt-1 font-semibold tracking-[0.06em] uppercase"
                    />
                  </label>
                  {mysteryHint && (
                    <p id="mystery-hint" className="text-sm text-destructive">
                      {mysteryHint}
                    </p>
                  )}
                  {/* Coché sans mot, la grille partait sans mot mystère, sans un mot (vérification du 19/12/2026) */}
                  {!mysteryWord && (
                    <p className="text-sm text-attenue">Écris le mot : sans lui, la grille n&apos;aura pas de mot mystère.</p>
                  )}
                  <label className="block">
                    <span className="text-[15px] font-semibold">Sa définition</span>{" "}
                    <span className="text-sm text-attenue">(facultatif, modifiable ensuite)</span>
                    <Input
                      value={mysteryClue}
                      maxLength={120}
                      disabled={isGenerating}
                      placeholder="Ex : Il forme la jeunesse"
                      onChange={(event) => changeClue(event.target.value)}
                      className="mt-1"
                    />
                  </label>
                </div>
              ) : (
                <p className="mt-2 pl-8 text-[15px] text-attenue">
                  Un mot caché dans la grille, ses lettres dans des cases numérotées.
                </p>
              )}
            </div>
            <div className="flex gap-3 rounded-[20px] bg-background p-4">
              <BookOpen className="mt-0.5 size-5 shrink-0" aria-hidden />
              <div className="min-w-0 flex-1">
                <h3 className="text-[17px] font-bold">Puiser dans tes dictionnaires</h3>
                <DictionaryPicker selected={dictionaryIds} onChange={setDictionaryIds} disabled={isGenerating} illimite={acces.actif} />
              </div>
            </div>
            {acces.actif && (
              <ReglagesAvances value={reglages} onChange={setReglages} onReset={resetReglages} disabled={isGenerating}
                maxBudget={acces.maxBudget} />
            )}
            {acces.actif && (
              <MotsEcartes ecartes={motsEcartes.ecartes} onReautoriser={motsEcartes.reautoriser}
                onToutReautoriser={motsEcartes.toutReautoriser} disabled={isGenerating} />
            )}
          </section>

          <div>
            <Button
              type="submit"
              size="lg"
              disabled={isGenerating || !size || Boolean(mysteryHint)}
              aria-busy={isGenerating || undefined}
              className="h-14 w-full text-lg"
            >
              Générer la grille
            </Button>
            <p className="mt-3 text-[15px] text-attenue">{estimationEnMots(difficulty, required.length > 0, isEstimating)}</p>
          </div>
        </form>

        <section ref={resultRef} aria-label="Grille générée" aria-live="polite" className="min-w-0 scroll-mt-24 lg:sticky lg:top-24">
          {failure && (
            <FailureNotice
              error={failure}
              attempts={failures}
              rate={difficulty?.success_rate ?? null}
              hardest={difficulty?.hardest ?? null}
              requiredCount={required.length}
            />
          )}
          {isGenerating && busyRetry !== null && (
            <p role="status" className="mb-4 rounded-[20px] bg-sauge p-4 text-[17px]">
              <strong>Serveur occupé.</strong> Nouvel essai automatique dans {busyRetry} seconde{busyRetry > 1 ? "s" : ""}…
            </p>
          )}
          {isGenerating && search && size ? (
            <AttenteMots
              width={size.width}
              height={size.height}
              mots={required.length ? required : wished}
              mystere={normalizeMystery(mysteryWord)}
              startedAt={search.startedAt}
              expected={search.expected}
              prete={pret}
            />
          ) : gridData ? (
            <div className="space-y-8">
              {mysteryError && (
                // Une alerte, pas une carte sauge : sur ce fond, on croyait que tout allait bien (recette, 11/12)
                <div role="alert" className="space-y-3 rounded-[20px] border-[1.5px] border-encre bg-[#fff1a8] p-5">
                  <p className="flex items-start gap-3">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-encre text-jaune" aria-hidden>
                      <AlertTriangle className="size-4" />
                    </span>
                    <span>
                      <strong className="block text-[17px]">Le mot mystère n&apos;a pas pu être placé</strong>
                      {mysteryError.error}
                    </span>
                  </p>
                  <p className="text-[15px]">
                    En attendant, la grille ci-dessous est prête, sans mot mystère. Tu peux aussi changer de mot
                    avant de relancer.
                  </p>
                  <Button type="button" size="sm" disabled={isGenerating} onClick={() => formRef.current?.requestSubmit()}>
                    <RefreshCw className="size-4" aria-hidden />
                    Relancer la génération
                  </Button>
                </div>
              )}
              <ResultatGrille grid={gridData} onEcrire={actions.ecrire}>
                <ActionsGrille
                  grid={gridData}
                  saved={saved}
                  actions={actions}
                  disabled={isGenerating}
                  onRegenerate={() => formRef.current?.requestSubmit()}
                />
              </ResultatGrille>
              <MotsDeLaGrille grid={gridData} unplaced={unplaced}
                {...(acces.actif ? { ecartes: motsEcartes.ecartes, onEcarter: motsEcartes.ecarter } : {})} />
            </div>
          ) : (
            !failure && <AvantLaGrille size={size} />
          )}
        </section>
      </div>
      <Languette ecran="generer" visible={Boolean(gridData) && !isGenerating} />
    </main>
  );
}

/**
 * Avant la première grille (maquettes B7) : la grille grisée « Ta grille apparaîtra ici », à la taille choisie, et
 * les quatre étapes.
 */
function AvantLaGrille({ size }: { size: GridSize | null }) {
  const cote = size ? Math.max(12, Math.min(26, Math.floor(300 / Math.max(size.width, size.height)))) : 20;
  return (
    <div className="space-y-8">
      <div className="grid items-center gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,240px)]">
        <div className="relative flex justify-center">
          {size && (
            <div
              aria-hidden
              className="grid border-[1.5px] border-foreground/30 opacity-70"
              style={{ gridTemplateColumns: `repeat(${size.width}, ${cote}px)`, gridAutoRows: `${cote}px` }}
            >
              {Array.from({ length: size.width * size.height }, (_, i) => (
                <span key={i} className="border-[0.5px] border-foreground/15 bg-case-def/60" />
              ))}
            </div>
          )}
          <p className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-[20px] bg-background px-5 py-3 text-center shadow-[0_6px_20px_rgba(23,21,15,0.12)]">
            <span className="block text-[15px] font-semibold">Ta grille apparaîtra ici</span>
            {size && <span className="block text-sm tabular-nums text-attenue">{size.width} × {size.height}</span>}
          </p>
        </div>
        <div>
          <h2 className="text-[28px] leading-[1.1] font-extrabold tracking-[-0.02em]">Ta première grille en quelques secondes</h2>
          <p className="mt-3 text-[16px] text-attenue">
            Ajoute un ou deux mots qui comptent pour toi, choisis une taille, puis « Générer la grille ».
          </p>
        </div>
      </div>
      <ol className="grid gap-6 rounded-[28px] bg-sauge p-6 sm:grid-cols-2 md:p-7">
        {[
          ["Générer", "Le moteur remplit la grille autour de tes mots."],
          ["Modifier", "Tu changes un mot, une lettre, à ton goût."],
          ["Définir", "Tu écris tes définitions, avec de l’aide."],
          ["Imprimer", "Un PDF prêt à offrir, ou un lien pour jouer en ligne."],
        ].map(([titre, texte], index) => (
          <li key={titre} className="flex gap-3">
            <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-[15px] font-bold ${index === 0 ? "bg-jaune" : "bg-background"}`}>
              {index + 1}
            </span>
            <span>
              <span className="block text-[17px] font-bold">{titre}</span>
              <span className="block text-[15px] text-attenue">{texte}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
