"use client";

import { AVANTAGES_COMPTE } from "@/content/compte";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  NotebookPen,
  Smartphone,
  AlertTriangle,
  Archive,
  ArchiveRestore,
  ArrowLeft,
  ArrowRight,
  Bold,
  Check,
  Download,
  FileText,
  Italic,
  Pencil,
  Redo2,
  Undo2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Toggle } from "@/components/ui/toggle";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { apiFetch } from "@/lib/api-client";
import { useAuth } from "@/contexts/auth-context";
import { useDebounce } from "@/hooks/use-debounce";
import { GridSvg, clueKey, wrapDefinition, type Clue, type MysteryPick } from "@/components/grid/grid-svg";
import { LetterPanel, WordReview, type PlacedWord } from "@/components/grid/letter-panel";
import { HandTutorial, type TutorialStep } from "@/components/grid/hand-tutorial";
import { MysteryPanel } from "@/components/grid/mystery-panel";
import { brokenDescription, movedNumbers } from "@/lib/mystery";
import { forgetDraft, loadDraft, updateDraft, type DraftGrid } from "@/lib/draft-grid";
import { draftSource, savedGridSource, type GridSource } from "@/lib/grid-source";
import { importerBrouillon } from "@/lib/importer-brouillon";
import { playLinkOf } from "@/lib/grille-api";
import { site } from "@/config/site";
import { askAfterWork, type AccountAction, type AccountReason } from "@/lib/bon-moment";
import { AccountPrompt } from "@/components/grid/account-prompt";
import { forgetTyping, keepTyping, readTyping } from "@/lib/saisie-en-cours";
import { CrosswordSvg } from "@/components/grid/crossword-svg";
import {
  CrosswordCluesPreview,
  CrosswordDefinitions,
  DIRECTION_TITLES,
  definitionField,
} from "@/components/grid/crossword-definitions";
import { cellsOfEntry, crosswordEntries, crosswordLines, lineText, whereIs, wordsWithoutDefinition } from "@/lib/crossword";

/** Les étapes qu'on peut passer (« Je les place moi-même », « Suivant ») et celle qui les suit. */
const NEXT_STEP: Partial<Record<TutorialStep, TutorialStep>> = { 1: 2, 2: 3, 3: 4, 6: 7 };
import type { GridData } from "@/components/grid/grid-display";
import { definitionFillOf, exportCrosswordPdf, exportJson, exportPdf, type PageFormat } from "@/lib/grid-export";
import { PdfFormatChoice, PdfStyleChoice, usePdfLook } from "@/components/grid/pdf-style-choice";
import { PdfPagePreview } from "@/components/grid/pdf-page-preview";
import { placerChamp, SaisieGrille } from "@/components/grid/saisie-grille";
import { SensMention, SensTexte, useSensDesMots } from "@/components/sens/sens-des-mots";
import { AuthLink } from "@/components/auth/auth-link";

/** Ce qui sort des conventions des layouts : signalé, jamais refusé (roadmap, point 5A). */
type LayoutWarning = { kind: string; message: string; cells: [number, number][] };

type GridContent = GridData & {
  clues?: Clue[];
  words: PlacedWord[];
  unknown_words?: string[];
  layout_warnings?: LayoutWarning[];
  /** Les définitions déjà écrites pour ces mots dans les dictionnaires de l'auteur (#91), par mot. */
  dictionary_definitions?: Record<string, { definition: string; dictionary: string }[]>;
};

type SavedGrid = {
  id: number;
  name: string;
  grid: GridContent;
  definitions: Record<string, string>;
  notes: string;
  archived: boolean;
};

type Mode = "lettres" | "definitions" | "apercu";

/**
 * Le travail sur une grille, dans l'ordre où il se fait : on ne définit pas un mot qu'on va
 * remplacer, et la mise en forme ne se juge qu'une fois les définitions écrites.
 */
const STEPS: { mode: Mode; label: string }[] = [
  { mode: "lettres", label: "Remplir la grille" },
  { mode: "definitions", label: "Définitions" },
  { mode: "apercu", label: "Mise en page et export" },
];

type CellEdit = { x: number; y: number; char: string };
/** Une case lettre devenue case définition, ou l'inverse. */
type BlockEdit = { x: number; y: number; is_black: boolean };
/** Une modification de la grille, telle qu'on l'envoie et telle qu'on l'annule. */
type GridEdit = { cells?: CellEdit[]; blocks?: BlockEdit[] };

/**
 * La grille tient dans la fenêtre, quelle qu'elle soit.
 *
 * On travaille une grille en la voyant **entière** : un 13×18 qui déborde oblige à faire défiler
 * entre deux lettres. Plutôt qu'une marge fixe — qui suppose une hauteur d'en-tête et se trompe dès
 * qu'on change de fenêtre —, la colonne occupe la hauteur disponible et le dessin prend ce qui
 * reste (`flex-1` + `min-h-0`), la largeur suivant le rapport du SVG.
 *
 * Seulement sur grand écran (`lg:`), où la colonne a une hauteur. En dessous, elle n'en a pas : `h-full` ne
 * repose sur rien, et Safari (WebKit) réduisait le dessin à rien, alors que l'export PDF, dessiné en
 * `h-auto w-full`, restait bon. Sur téléphone, la grille prend donc la largeur, et le défilement fait le reste.
 */
const FITS_SCREEN = "h-auto w-full lg:h-full lg:max-h-full lg:w-auto lg:max-w-full";


/**
 * L'éditeur d'une grille conservée (`gridId`) ou du brouillon sans compte (`gridId` null, ADR 0038) : définitions,
 * lettres, notes, export.
 *
 * Les définitions s'écrivent **sur la grille remplie** — définir un mot qu'on ne voit pas n'a pas de
 * sens. La grille vierge et la solution sont rendues en même temps, hors cadre : ce sont elles qui
 * partent au PDF, et un SVG absent au moment de l'export ne se dessine pas.
 *
 * Les deux modes passent par la même interface (`GridSource`) : seuls changent l'endroit où la grille est gardée et
 * ce qui demande un compte (PDF, fichier de travail, « Mes grilles », archives), annoncé par l'invitation au bon moment.
 */
export function GridEditor({ gridId, draftId = null }: { gridId: number | null; draftId?: string | null }) {
  const { isAuthenticated, isLoading: isSessionLoading } = useAuth();
  const queryClient = useQueryClient();
  const router = useRouter();
  const isDraft = gridId === null;

  // Le brouillon, lu une fois dans ce navigateur : `undefined` tant qu'il n'est pas lu, `null` s'il n'y en a pas
  const [draft, setDraft] = useState<DraftGrid | null | undefined>(undefined);
  const [draftGridSource, setDraftGridSource] = useState<GridSource | null>(null);
  useEffect(() => {
    if (!isDraft) return;
    const kept = loadDraft(draftId);
    setDraft(kept);
    setDraftGridSource(kept ? draftSource(kept.grid, kept.id) : null);
  }, [isDraft, draftId]);
  const source = useMemo(
    () => (gridId === null ? draftGridSource : savedGridSource(gridId)),
    [gridId, draftGridSource],
  );
  const sourceKey = source?.key ?? null;
  const editGrid = useCallback<GridSource["edit"]>(
    (body) => (source ? source.edit(body) : Promise.reject(new Error("Grille introuvable."))),
    [source],
  );
  const suggestWords = useCallback<GridSource["suggest"]>(
    (body) => (source ? source.suggest(body) : Promise.reject(new Error("Grille introuvable."))),
    [source],
  );
  const draftKey = draft?.id;
  /** Garde un changement du brouillon : dans ce navigateur, et en mémoire si le stockage est refusé. */
  const keepInDraft = useCallback((change: Partial<DraftGrid>) => {
    updateDraft(draftKey, change);
    setDraft((current) => (current ? { ...current, ...change } : current));
  }, [draftKey]);
  // L'invitation à créer un compte (lib/bon-moment.ts) : amenée par un geste qui en demande un
  const [accountAsk, setAccountAsk] = useState<AccountAction | null>(null);

  const [mode, setMode] = useState<Mode>("lettres");
  // « Plus tard » sur le bandeau sans compte : il se replie le temps de la page (maquettes B7)
  const [bandeauReplie, setBandeauReplie] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [definitions, setDefinitions] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState("");
  const [content, setContent] = useState<GridContent | null>(null);
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  const [direction, setDirection] = useState<"across" | "down">("across");
  const [draftName, setDraftName] = useState<string | null>(null);
  const [isExporting, setExporting] = useState(false);
  const [bold, setBold] = useState(true);
  const [italic, setItalic] = useState(false);
  // L'export attend une confirmation quand la grille n'est pas finie : `true` = avec la solution
  const [pendingPdf, setPendingPdf] = useState<boolean | null>(null);
  // Annulation : on garde les **lettres d'avant**, pas des copies de grille. Une correction ne
  // touche que quelques cases, et l'inverse d'une pose de lettre est une autre pose de lettre.
  const [past, setPast] = useState<GridEdit[]>([]);
  // Changement de case en attente de confirmation : il sortirait des conventions des layouts
  const [pendingBlock, setPendingBlock] = useState<{ edit: GridEdit; warnings: LayoutWarning[] } | null>(null);
  const [future, setFuture] = useState<GridEdit[]>([]);

  const inputRef = useRef<HTMLInputElement>(null);
  const blankRef = useRef<HTMLDivElement>(null);
  // Le mode lettres écrit par un champ invisible posé sur la grille : seul un champ ouvre le clavier d'un téléphone
  const letterInputRef = useRef<HTMLInputElement>(null);
  // Fermer l'avertissement d'export rend le focus au bouton PDF, sauf si l'on part compléter
  const writeAfterDialog = useRef(false);
  const solutionRef = useRef<HTMLDivElement>(null);

  const { data: savedData, isLoading, error } = useQuery<SavedGrid, Error>({
    queryKey: ["saved-grids", gridId],
    queryFn: () => apiFetch(`/api/grids/${gridId}`),
    enabled: !isDraft && isAuthenticated,
  });
  /**
   * Après une écriture, la liste « Mes grilles » se relit, mais pas cette grille : sa relecture, lancée à chaque
   * lettre, pouvait répondre après la lettre suivante et remettre à l'écran une grille en retard (une lettre qui
   * disparaît un instant, un tutoriel qui saute une étape). La grille renvoyée par l'écriture entre dans le cache.
   */
  const refreshAfterWrite = useCallback(
    (grid?: GridContent) => {
      if (grid && !isDraft) {
        queryClient.setQueryData<SavedGrid>(["saved-grids", gridId], (old) => (old ? { ...old, grid } : old));
      }
      return queryClient.invalidateQueries({
        predicate: ({ queryKey }) => queryKey[0] === "saved-grids" && (isDraft || queryKey[1] !== gridId),
      });
    },
    [queryClient, isDraft, gridId],
  );
  // Le brouillon se présente comme une grille conservée : l'écran n'a qu'une forme de données à lire
  const data = useMemo<SavedGrid | undefined>(
    () =>
      isDraft
        ? draft
          ? { id: 0, name: draft.name ?? draft.defaultName, grid: draft.grid, definitions: draft.definitions,
              notes: draft.notes, archived: false }
          : undefined
        : savedData,
    [isDraft, draft, savedData],
  );

  /**
   * Le texte en cours de frappe ne se recharge pas.
   *
   * Chaque lettre posée invalide la requête, donc les données reviennent du serveur pendant que
   * l'auteur écrit ses notes. Réappliquer la réponse effacerait ce qu'il est en train de taper :
   * définitions et notes ne sont donc lues qu'à l'ouverture de la grille. Le contenu de la grille,
   * lui, vient toujours du serveur — c'est lui qui recalcule les mots. Celui d'un brouillon n'est lu qu'à
   * l'ouverture : ensuite, ce sont les réponses de l'API qui le font avancer.
   */
  const seeded = useRef<string | null>(null);
  useEffect(() => {
    if (!data || !sourceKey) return;
    if (!isDraft || seeded.current !== sourceKey) setContent(data.grid);
    if (seeded.current === sourceKey) return;
    seeded.current = sourceKey;
    // Une saisie que la session expirée a interrompue (lib/saisie-en-cours.ts) reprend où elle en était, et part
    // à l'enregistrement comme toute frappe
    const typed = isDraft ? null : readTyping<{ definitions: Record<string, string>; notes: string }>(sourceKey);
    setDefinitions(typed?.definitions ?? data.definitions ?? {});
    setNotes(typed?.notes ?? data.notes ?? "");
    // Une grille neuve s'ouvre sur la relecture ; une grille déjà entamée, là où on l'avait laissée
    setMode(Object.values(data.definitions ?? {}).some(Boolean) ? "definitions" : "lettres");
  }, [data, sourceKey, isDraft]);

  useEffect(() => {
    try {
      setBold(localStorage.getItem("terminator:definitions-grasses") !== "non");
      setItalic(localStorage.getItem("terminator:definitions-italiques") === "oui");
    } catch {
      // Stockage refusé (navigation privée) : on garde la valeur par défaut
    }
  }, []);

  const remember = (key: string, value: boolean) => {
    try {
      localStorage.setItem(key, value ? "oui" : "non");
    } catch {
      // Sans stockage, le réglage ne survit pas au rechargement : pas une raison d'échouer
    }
  };
  const changeBold = (next: boolean) => {
    setBold(next);
    remember("terminator:definitions-grasses", next);
  };
  const changeItalic = (next: boolean) => {
    setItalic(next);
    remember("terminator:definitions-italiques", next);
  };

  const patch = useMutation({
    // Un brouillon garde son nom, ses définitions et ses notes dans le navigateur : rien ne part à l'API
    mutationFn: async (body: Record<string, unknown>) => {
      if (!isDraft) return apiFetch(`/api/grids/${gridId}`, { method: "PATCH", body });
      const { name, definitions, notes } = body as Partial<Pick<DraftGrid, "definitions" | "notes">> & { name?: string };
      keepInDraft({
        ...(name !== undefined ? { name } : {}),
        ...(definitions !== undefined ? { definitions } : {}),
        ...(notes !== undefined ? { notes } : {}),
      });
      return null;
    },
    onSuccess: (_result, body) => {
      // Enregistrée telle qu'elle est à l'écran : la saisie gardée pour l'onglet n'a plus d'objet
      if (sourceKey && "definitions" in body && JSON.stringify(body) === pendingRef.current) forgetTyping(sourceKey);
      // Un nom ou un rangement changé se lit dans la grille conservée : elle se relit. Le reste (définitions, notes)
      // est déjà à l'écran, mais entre dans le cache : rouvrir l'éditeur ne doit pas repartir d'un état ancien
      if ("name" in body || "archived" in body) return queryClient.invalidateQueries({ queryKey: ["saved-grids"] });
      if (!isDraft) {
        queryClient.setQueryData<SavedGrid>(["saved-grids", gridId], (old) =>
          old
            ? {
                ...old,
                ...("definitions" in body ? { definitions: body.definitions as Record<string, string> } : {}),
                ...("notes" in body ? { notes: body.notes as string } : {}),
              }
            : old,
        );
      }
      return refreshAfterWrite();
    },
    onError: (mutationError: Error) => toast.error(mutationError.message),
  });
  const patchRef = useRef(patch);
  patchRef.current = patch;

  // Enregistrement au fil de la frappe, définitions et notes : rien à cliquer, rien à perdre
  const pending = JSON.stringify({ definitions, notes });
  const pendingRef = useRef(pending);
  pendingRef.current = pending;
  // Ce qui n'est pas encore enregistré est gardé pour l'onglet : une session qui expire ne le fait pas perdre
  useEffect(() => {
    if (isDraft || !sourceKey || saved.current === null || pending === saved.current) return;
    keepTyping(sourceKey, JSON.parse(pending));
  }, [isDraft, sourceKey, pending]);
  const settled = useDebounce(pending, 600);
  const saved = useRef<string | null>(null);
  useEffect(() => {
    if (!data) return;
    if (saved.current === null) saved.current = JSON.stringify({ definitions: data.definitions ?? {}, notes: data.notes ?? "" });
    if (settled === saved.current) return;
    saved.current = settled;
    patchRef.current.mutate(JSON.parse(settled));
    // `data` change à chaque enregistrement réussi : le mettre en dépendance relancerait la boucle
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settled]);

  /**
   * Quitter un champ enregistre sans attendre.
   *
   * L'attente de 600 ms suffit tant qu'on continue de taper ; elle ne suffit pas si on ferme
   * l'onglet dans la foulée. Le départ du curseur est le signal le plus sûr que la phrase est finie.
   */
  const flush = () => {
    if (pending === saved.current) return;
    saved.current = pending;
    patchRef.current.mutate(JSON.parse(pending));
  };

  // Mots croisés (ADR 0039) : cases noires, pas de flèche, définitions hors de la grille
  const isCrossword = content?.type === "crossword";

  /** Ordre de travail : celui de la lecture d'une grille, et la moitié haute avant la basse. */
  const clues = useMemo(() => {
    // En mots croisés, les mots se définissent dans l'ordre du journal : horizontalement, puis verticalement
    if (content?.type === "crossword") {
      return crosswordEntries(content.words).map(
        (entry): Clue => ({ ...entry, cell_x: null, cell_y: null, arrow: null, exit: null }),
      );
    }
    const list = [...(content?.clues ?? [])];
    list.sort((a, b) =>
      (a.cell_y ?? 0) - (b.cell_y ?? 0) ||
      (a.cell_x ?? 0) - (b.cell_x ?? 0) ||
      (a.exit === "right" ? 0 : 1) - (b.exit === "right" ? 0 : 1),
    );
    return list;
  }, [content]);

  // Le sens des mots (ADR 0028) : un aide-mémoire sous le champ, jamais une définition à reprendre. Un seul
  // appel pour toute la grille ; un mot inachevé (« P?RTE ») n'en a pas
  const sens = useSensDesMots(clues.map((clue) => clue.text).filter((text) => /^[A-Z]{2,}$/.test(text)));

  // Le mot choisi peut disparaître quand l'auteur déplace une case définition : on repart du premier
  useEffect(() => {
    if (clues.length > 0 && !clues.some((clue) => clueKey(clue) === selected)) setSelected(clueKey(clues[0]));
  }, [clues, selected]);

  // Sur une grande grille, le mot suivant tombe souvent hors écran : on le ramène sans sautiller
  useEffect(() => {
    if (!selected) return;
    document.querySelector(`[data-clue="${CSS.escape(selected)}"]`)?.scrollIntoView({ block: "nearest" });
    document.querySelector(`[data-clue-row="${CSS.escape(selected)}"]`)?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  // Mots croisés : un champ par mot, le mot choisi (dans la grille ou par Entrée) prend le focus
  useEffect(() => {
    if (!isCrossword || mode !== "definitions" || !selected) return;
    const field = document.querySelector<HTMLInputElement>(definitionField(selected));
    if (field && document.activeElement !== field) field.focus({ preventScroll: true });
  }, [isCrossword, mode, selected]);

  const move = useCallback(
    (step: number) => {
      if (clues.length === 0) return;
      const index = clues.findIndex((clue) => clueKey(clue) === selected);
      setSelected(clueKey(clues[(index + step + clues.length) % clues.length]));
      inputRef.current?.focus();
    },
    [clues, selected],
  );

  /** Le mot qui passe par une case dans un sens donné, tel que le serveur l'a recalculé. */
  const wordAt = useCallback(
    (cell: { x: number; y: number } | null, wanted: "across" | "down"): PlacedWord | null => {
      if (!cell || !content) return null;
      return (
        content.words.find((word) => {
          if (word.direction !== wanted) return false;
          const length = word.length ?? word.text.length;
          return wanted === "across"
            ? word.y === cell.y && cell.x >= word.x && cell.x < word.x + length
            : word.x === cell.x && cell.y >= word.y && cell.y < word.y + length;
        }) ?? null
      );
    },
    [content],
  );

  // Grille vide faite à la main : l'allure classique reste proposée tant que la première ligne et la première
  // colonne n'ont ni lettre ni toutes leurs cases définitions (l'auteur peut changer d'avis)
  const classicBlocks: BlockEdit[] = useMemo(
    () =>
      (content?.cells ?? [])
        .filter((cell) => (cell.y === 0 && cell.x % 2 === 0) || (cell.x === 0 && cell.y % 2 === 0))
        .map((cell) => ({ x: cell.x, y: cell.y, is_black: true })),
    [content],
  );
  /**
   * Le troisième départ (#221) : une géométrie de style magazine tirée par le moteur (`POST /api/grids/geometry`),
   * posée comme toute modification de la grille, donc annulable. Seulement sur une grille sans lettre.
   */
  const canDrawMagazine = Boolean(
    !isCrossword &&
    content?.layout === "manuel" && content.width >= 5 && content.height >= 5 && !content.cells.some((cell) => cell.char),
  );
  const [isDrawing, setDrawing] = useState(false);
  const drawMagazine = async () => {
    if (!content) return false;
    setDrawing(true);
    try {
      const { rows } = (await apiFetch("/api/grids/geometry", {
        method: "POST",
        body: { width: content.width, height: content.height },
      })) as { rows: string[] };
      const blocks = content.cells
        .filter((cell) => (rows[cell.y]?.[cell.x] === "x") !== cell.is_black)
        .map((cell) => ({ x: cell.x, y: cell.y, is_black: !cell.is_black }));
      if (blocks.length) await writeEdit({ blocks });
      return true;
    } catch (drawError) {
      toast.error(drawError instanceof Error ? drawError.message : "La géométrie n'a pas pu être tirée.");
      return false;
    } finally {
      setDrawing(false);
    }
  };
  const canPrefill = Boolean(
    !isCrossword &&
    content?.layout === "manuel" &&
      classicBlocks.length > 0 &&
      (content?.cells ?? []).every((cell) => (cell.x > 0 && cell.y > 0) || !cell.char) &&
      classicBlocks.some(({ x, y }) => !content?.cells.find((cell) => cell.x === x && cell.y === y)?.is_black),
  );
  // Tutoriel de la grille faite à la main : à chaque grille encore vide, une étape à la fois, jusqu'aux
  // définitions. `guided` reste vrai tant que l'auteur ne l'a pas passé : l'étape suivante revient d'elle-même.
  const [tutorial, setTutorial] = useState<TutorialStep | null>(null);
  const [guided, setGuided] = useState(false);
  const tutorialFor = useRef<string | null>(null);
  const hasDefinitions = Boolean(content?.cells.some((cell) => cell.is_black));
  const isEmptyGrid = Boolean(content && !content.cells.some((cell) => cell.char));
  const isFullGrid = Boolean(
    content && !isEmptyGrid && content.cells.every((cell) => cell.is_black || cell.char),
  );
  const isHandMade = content?.layout === "manuel" || content?.seed === null;
  useEffect(() => {
    if (!content || !sourceKey || tutorialFor.current === sourceKey) return;
    tutorialFor.current = sourceKey;
    // Le tutoriel parle de cases définitions et de flèches : il ne vaut que pour les mots fléchés
    if (isHandMade && isEmptyGrid && content.type !== "crossword") {
      setGuided(true);
      setTutorial(hasDefinitions ? 2 : 1);
    }
  }, [content, sourceKey, isHandMade, isEmptyGrid, hasDefinitions]);
  // Le parcours guidé avance aussi selon ce que fait l'auteur, par n'importe quel chemin (onglet, bouton du
  // bas, bouton du tutoriel) ; jamais en arrière : `reached` retient l'étape la plus avancée déjà montrée
  const reached = useRef(0);
  useEffect(() => {
    if (tutorial !== null && tutorial > reached.current) reached.current = tutorial;
  }, [tutorial]);
  const allDefined = (content?.clues ?? []).length > 0
    && (content?.clues ?? []).every((clue) => (definitions ?? {})[clueKey(clue)]);
  useEffect(() => {
    if (!guided) return;
    const show = (step: TutorialStep) => {
      if (step > reached.current) setTutorial(step);
    };
    if (mode === "lettres" && isFullGrid) show(5);
    if (mode === "definitions" && !allDefined) show(6);
    if (mode === "definitions" && allDefined) show(8);
  }, [guided, isFullGrid, mode, allDefined]);
  // Les étapes 2, 3 et 6 avancent d'elles-mêmes dès qu'un mot ou une définition de plus est écrit pendant
  // l'étape : rejouer le tutoriel sur une grille commencée montre donc chaque étape
  const completeWords = (content?.words ?? []).filter((word) => !word.text.includes("?")).length;
  const writtenDefinitions = Object.values(definitions ?? {}).filter(Boolean).length;
  const progressAtStep = useRef({ words: 0, definitions: 0 });
  useEffect(() => {
    progressAtStep.current = { words: completeWords, definitions: writtenDefinitions };
    // Seulement au changement d'étape : le compte de départ est celui du moment où elle s'ouvre
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tutorial]);
  useEffect(() => {
    if ((tutorial === 2 || tutorial === 3) && completeWords > progressAtStep.current.words) {
      setTutorial(tutorial === 2 ? 3 : 4);
    }
    if (tutorial === 6 && writtenDefinitions > progressAtStep.current.definitions) setTutorial(7);
  }, [tutorial, completeWords, writtenDefinitions]);
  const replayTutorial = () => {
    reached.current = 0;
    setGuided(true);
    setTutorial(mode === "lettres" ? (hasDefinitions ? 2 : 1) : 6);
    if (mode === "apercu") setMode("definitions");
  };

  /**
   * Après l'inscription ou la connexion, le brouillon passe dans « Mes grilles » (`POST /api/drafts/import`), puis il
   * est oublié et l'éditeur s'ouvre sur la grille rangée. Un refus (plafond de grilles…) laisse le brouillon en place.
   */
  const [importError, setImportError] = useState<string | null>(null);
  const importStarted = useRef(false);
  useEffect(() => {
    if (!isDraft || isSessionLoading || !isAuthenticated || !draft || importStarted.current) return;
    importStarted.current = true;
    importerBrouillon(draft)
      .then((saved: { id: number; name: string }) => {
        forgetDraft(draft.id);
        queryClient.invalidateQueries({ queryKey: ["saved-grids"] });
        toast.success(`Ta grille est rangée dans « Mes grilles » : « ${saved.name} ».`);
        router.replace(`/grids/edit?id=${saved.id}`);
      })
      .catch((importFailure) =>
        setImportError(importFailure instanceof Error ? importFailure.message : "Erreur inattendue."),
      );
  }, [isDraft, isSessionLoading, isAuthenticated, draft, queryClient, router]);

  // Étape 3 : l'auteur choisit lui-même la case d'un numéro du mot mystère (même lettre, aucun autre numéro)
  const [pickNumber, setPickNumber] = useState<number | null>(null);
  // Le lien pour jouer la grille en ligne ; refait à la demande, car la grille change
  const [playLink, setPlayLink] = useState<string | null>(null);
  // Le format du PDF (étape 3) : A4 par défaut
  const [pageFormat, setPageFormat] = useState<PageFormat>("a4");
  // Le style du PDF (« En couleurs » par défaut, « Affiche »), gardé sur l'appareil
  const [pdfLook, setPdfLook] = usePdfLook();
  // Sans compte, le PDF demandé (avec ou sans solution) attend la réponse à l'invitation
  const [pdfInvite, setPdfInvite] = useState<boolean | null>(null);
  const applyMysteryGrid = (grid: GridData) => {
    setContent(grid as GridContent);
    if (isDraft) setDraft((current) => (current ? { ...current, grid } : current));
    void refreshAfterWrite(grid as GridContent);
  };
  const mysteryLetters = (content?.mystery?.word ?? "").replace(/ /g, "");
  const pickLetter = pickNumber !== null ? (mysteryLetters[pickNumber - 1] ?? "") : "";
  const pickCandidates = useMemo(() => {
    if (pickNumber === null || !content?.mystery) return [];
    const taken = new Set(content.mystery.cells.map((cell) => `${cell.x}-${cell.y}`));
    return content.cells
      .filter((cell) => !cell.is_black && cell.char === pickLetter && !taken.has(`${cell.x}-${cell.y}`))
      .map((cell) => `${cell.x}-${cell.y}`);
  }, [pickNumber, pickLetter, content]);
  const mysteryPick: MysteryPick = {
    number: pickNumber,
    candidates: pickCandidates,
    onNumber: (number) => setPickNumber((current) => (current === number ? null : number)),
    onCancel: () => setPickNumber(null),
    onCell: ({ x, y }) => {
      const number = pickNumber;
      if (number === null) return;
      setPickNumber(null);
      editGrid({ mystery_move: { number, x, y } })
        .then((updated) => applyMysteryGrid(updated.grid))
        .catch((moveError: Error) => toast.error(moveError.message));
    },
  };

  const currentWord = wordAt(cursor, direction);
  const cursorCell = cursor ? content?.cells.find((cell) => cell.x === cursor.x && cell.y === cursor.y) ?? null : null;
  // Un même avertissement peut viser plusieurs endroits : on le dit une fois, avec le compte
  const layoutWarnings = useMemo(() => {
    const counts = new Map<string, number>();
    // Une case définition qui n'annonce rien existe dans deux layouts du catalogue : on ne la signale
    // qu'au moment où l'auteur en crée une (demande de confirmation)
    for (const warning of (content?.layout_warnings ?? []).filter((w) => w.kind !== "case_vide")) {
      counts.set(warning.message, (counts.get(warning.message) ?? 0) + 1);
    }
    return [...counts].map(([message, count]) => ({ message, count }));
  }, [content]);
  const litCells = currentWord
    ? Array.from({ length: currentWord.length ?? currentWord.text.length }, (_, i) =>
        currentWord.direction === "across"
          ? `${currentWord.x + i}-${currentWord.y}`
          : `${currentWord.x}-${currentWord.y + i}`,
      )
    : [];

  /** Les cases des mots hors lexique : elles se soulignent dans la grille. */
  const unknownCells = useMemo(() => {
    if (!content) return [];
    return content.words
      .filter((word) => word.in_lexicon === false)
      .flatMap((word) =>
        Array.from({ length: word.length ?? word.text.length }, (_, i) =>
          word.direction === "across" ? `${word.x + i}-${word.y}` : `${word.x}-${word.y + i}`,
        ),
      );
  }, [content]);

  /** Ce qu'il faudrait réécrire pour revenir à l'état actuel de ces cases. */
  const inverseOf = (edit: GridEdit): GridEdit => {
    const cellAt = (x: number, y: number) => content?.cells.find((cell) => cell.x === x && cell.y === y);
    return {
      ...(edit.cells ? { cells: edit.cells.map(({ x, y }) => ({ x, y, char: cellAt(x, y)?.char ?? "" })) } : {}),
      ...(edit.blocks
        ? { blocks: edit.blocks.map(({ x, y }) => ({ x, y, is_black: Boolean(cellAt(x, y)?.is_black) })) }
        : {}),
    };
  };

  const writeLetters = (cells: CellEdit[], remember = true) => writeEdit({ cells }, remember);

  // Les écritures partent l'une après l'autre : deux frappes rapprochées, envoyées ensemble, faisaient perdre la
  // première au serveur (chacune relit la grille, la dernière enregistrée gagne), et la réponse arrivée la dernière
  // pouvait réafficher une lettre déjà effacée
  const writeQueue = useRef<Promise<unknown>>(Promise.resolve());

  const writeEdit = async (edit: GridEdit, remember = true) => {
    const before = inverseOf(edit);
    try {
      const turn = writeQueue.current.then(() => editGrid(edit));
      writeQueue.current = turn.catch(() => undefined);
      const updated = await turn;
      // Une lettre numérotée corrigée : son numéro passe sur une autre case, et l'auteur doit le savoir (#218)
      const moved = movedNumbers(content?.mystery, updated.grid.mystery);
      if (moved.length > 0) {
        toast.info(
          moved.length > 1
            ? `Mot mystère : les numéros ${moved.join(", ")} ont changé de case, leur lettre a changé.`
            : `Mot mystère : le numéro ${moved[0]} a changé de case, sa lettre a changé.`,
        );
      }
      setContent(updated.grid);
      if (isDraft) setDraft((current) => (current ? { ...current, grid: updated.grid } : current));
      if (remember) {
        setPast((stack) => [...stack.slice(-49), before]);
        setFuture([]);
      }
      void refreshAfterWrite(updated.grid);
      return before;
    } catch (writeError) {
      toast.error(writeError instanceof Error ? writeError.message : "La lettre n'a pas pu être posée.");
      return null;
    }
  };

  /**
   * Transforme une case, après avoir prévenu si le changement sort des conventions des layouts :
   * l'auteur décide, mais en connaissance de cause. Seuls les avertissements nouveaux comptent.
   */
  const toggleBlock = async (block: BlockEdit) => {
    const edit: GridEdit = { blocks: [block] };
    // Tant qu'aucune lettre n'est écrite, toute case définition est « hors règles » : on ne dérange pas
    if (isEmptyGrid) {
      void writeEdit(edit);
      return;
    }
    try {
      const preview = await editGrid({ ...edit, preview: true });
      const before = content?.layout_warnings ?? [];
      const same = (a: LayoutWarning, b: LayoutWarning) =>
        a.kind === b.kind && JSON.stringify(a.cells) === JSON.stringify(b.cells);
      const added = (preview.layout_warnings as LayoutWarning[]).filter((w) => !before.some((b) => same(w, b)));
      if (added.length > 0) {
        setPendingBlock({ edit, warnings: added });
        return;
      }
    } catch {
      // Sans aperçu, on applique : le serveur refusera de toute façon ce qui est impossible
    }
    void writeEdit(edit);
  };

  /** Une case qui porte une lettre : on l'efface d'abord (le serveur l'exige), puis on la change ; chacun s'annule. */
  const makeBlock = async (cell: { x: number; y: number; char?: string | null }) => {
    if ((cell.char ?? "").trim()) {
      const cleared = await writeEdit({ cells: [{ x: cell.x, y: cell.y, char: "" }] });
      if (!cleared) return;
    }
    await toggleBlock({ x: cell.x, y: cell.y, is_black: true });
  };

  const undo = async () => {
    const last = past[past.length - 1];
    if (!last) return;
    const redoEntry = await writeEdit(last, false);
    if (!redoEntry) return;
    setPast((stack) => stack.slice(0, -1));
    setFuture((stack) => [...stack, redoEntry]);
  };

  const redo = async () => {
    const next = future[future.length - 1];
    if (!next) return;
    const undoEntry = await writeEdit(next, false);
    if (!undoEntry) return;
    setFuture((stack) => stack.slice(0, -1));
    setPast((stack) => [...stack, undoEntry]);
  };

  const selectCell = (cell: { x: number; y: number }) => {
    // Dans le geste même du toucher : plus tard, le téléphone n'ouvrirait pas son clavier. Le champ se pose d'abord
    // sur la case : le clavier qui s'ouvre fait défiler jusqu'à elle, pas jusqu'au haut de la grille
    placerChamp(letterInputRef.current, cell);
    letterInputRef.current?.focus({ preventScroll: true });
    setPendingBlock(null);
    // Un second clic sur la même case change de sens : c'est le geste des grilles croisées.
    // Mais seulement si un mot y passe dans l'autre sens — sinon le panneau se viderait sans raison.
    if (cursor && cursor.x === cell.x && cursor.y === cell.y) {
      const other = direction === "across" ? "down" : "across";
      if (wordAt(cell, other)) setDirection(other);
      return;
    }
    setCursor(cell);
    // Une case au croisement d'un seul mot : on prend ce sens-là plutôt que de laisser le vide
    if (!wordAt(cell, direction)) {
      const other = direction === "across" ? "down" : "across";
      if (wordAt(cell, other)) setDirection(other);
    }
  };

  /**
   * Mots croisés, étape des définitions : une case choisit le mot qui y passe, l'horizontal d'abord ; un second clic
   * sur une case du mot choisi passe au mot de l'autre sens, s'il y en a un.
   */
  const selectWordAt = (cell: { x: number; y: number }) => {
    const across = wordAt(cell, "across");
    const down = wordAt(cell, "down");
    const acrossKey = across ? clueKey(across) : null;
    const downKey = down ? clueKey(down) : null;
    let next = acrossKey ?? downKey;
    if (selected && selected === acrossKey) next = downKey ?? acrossKey;
    else if (selected && selected === downKey) next = acrossKey ?? downKey;
    if (next) setSelected(next);
  };

  /**
   * Écrit des lettres à partir de la case du curseur, dans le sens du mot, et avance d'autant. Le plus souvent une
   * seule ; plusieurs quand un clavier de téléphone insère d'un coup la suggestion qu'on a touchée.
   */
  const typeLetters = (keys: string) => {
    if (!content || !cursor) return;
    if (content.cells.some((cell) => cell.x === cursor.x && cell.y === cursor.y && cell.is_black)) return;
    // Le moteur travaille en majuscules sans accent : on y ramène la frappe
    const chars = keys.normalize("NFD").replace(/[^A-Za-z]/g, "").toUpperCase();
    if (!chars) return;
    const isFree = (cell: { x: number; y: number }) =>
      content.cells.some((candidate) => candidate.x === cell.x && candidate.y === cell.y && !candidate.is_black);
    const writes: { x: number; y: number; char: string }[] = [];
    let at = cursor;
    for (const char of chars) {
      writes.push({ ...at, char });
      const next = direction === "across" ? { x: at.x + 1, y: at.y } : { x: at.x, y: at.y + 1 };
      if (!isFree(next)) break;
      at = next;
    }
    void writeLetters(writes);
    setCursor(at);
  };

  /**
   * Retour arrière : on efface la case courante si elle porte une lettre, sinon on recule et on efface celle d'avant.
   * Maintenu, il remonte le mot en le vidant — c'est le geste attendu. Il arrive par la touche d'un vrai clavier, ou
   * par le champ quand un clavier de téléphone ne dit pas la touche (saisie-grille.tsx).
   */
  const eraseBack = () => {
    if (!content || !cursor) return;
    if (content.cells.some((cell) => cell.x === cursor.x && cell.y === cursor.y && cell.is_black)) return;
    const inGrid = (cell: { x: number; y: number }) =>
      content.cells.some((candidate) => candidate.x === cell.x && candidate.y === cell.y && !candidate.is_black);
    const letterAt = (cell: { x: number; y: number }) =>
      content.cells.find((candidate) => candidate.x === cell.x && candidate.y === cell.y)?.char ?? "";
    const back = direction === "across" ? { x: cursor.x - 1, y: cursor.y } : { x: cursor.x, y: cursor.y - 1 };
    if (letterAt(cursor)) {
      void writeLetters([{ ...cursor, char: "" }]);
      if (inGrid(back)) setCursor(back);
    } else if (inGrid(back)) {
      void writeLetters([{ ...back, char: "" }]);
      setCursor(back);
    }
  };

  const onLetterKey = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (!content) return;
    // Annuler et rétablir marchent même sans case sélectionnée
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
      event.preventDefault();
      void undo();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "y") {
      event.preventDefault();
      void redo();
      return;
    }
    // Échap lâche le mot choisi : le panneau revient au guide de l'étape 1
    if (event.key === "Escape" && cursor) {
      event.preventDefault();
      setCursor(null);
      return;
    }
    if (!cursor) return;
    // Une case définition ne reçoit pas de lettre : elle se transforme depuis le panneau
    if (content.cells.some((cell) => cell.x === cursor.x && cell.y === cursor.y && cell.is_black)) return;

    const isLetter = /^[a-zA-ZàâäéèêëîïôöùûüçÀÂÄÉÈÊËÎÏÔÖÙÛÜÇ]$/.test(event.key);
    const inGrid = (cell: { x: number; y: number }) =>
      content.cells.some((candidate) => candidate.x === cell.x && candidate.y === cell.y && !candidate.is_black);

    if (event.key === "Backspace") {
      event.preventDefault();
      eraseBack();
      return;
    }
    // Suppr efface sans bouger : utile quand on nettoie une case au milieu d'un mot
    if (event.key === "Delete") {
      event.preventDefault();
      void writeLetters([{ ...cursor, char: "" }]);
      return;
    }

    if (isLetter) {
      event.preventDefault();
      typeLetters(event.key);
      return;
    }

    const moves: Record<string, { x: number; y: number }> = {
      ArrowRight: { x: 1, y: 0 },
      ArrowLeft: { x: -1, y: 0 },
      ArrowDown: { x: 0, y: 1 },
      ArrowUp: { x: 0, y: -1 },
    };
    if (moves[event.key]) {
      event.preventDefault();
      const next = { x: cursor.x + moves[event.key].x, y: cursor.y + moves[event.key].y };
      if (inGrid(next)) setCursor(next);
      return;
    }
    if (event.key === "Tab") {
      event.preventDefault();
      setDirection((previous) => (previous === "across" ? "down" : "across"));
    }
  };

  const clearWord = () => {
    if (!currentWord) return;
    void writeLetters(
      Array.from({ length: currentWord.length ?? currentWord.text.length }, (_, index) => ({
        x: currentWord.direction === "across" ? currentWord.x + index : currentWord.x,
        y: currentWord.direction === "down" ? currentWord.y + index : currentWord.y,
        char: "",
      })),
    );
  };

  const replaceWord = (word: string) => {
    if (!currentWord) return;
    const at = (index: number) => ({
      x: currentWord.direction === "across" ? currentWord.x + index : currentWord.x,
      y: currentWord.direction === "down" ? currentWord.y + index : currentWord.y,
    });
    const cells = [...word].map((char, index) => ({ ...at(index), char }));
    // Un mot plus court que l'emplacement est suivi d'une case définition : un seul geste, une seule annulation
    const length = currentWord.length ?? currentWord.text.length;
    void writeEdit(word.length < length ? { blocks: [{ ...at(word.length), is_black: true }], cells } : { cells });
  };

  if (isDraft) {
    if (isSessionLoading || draft === undefined || (isAuthenticated && draft && !importError)) {
      return (
        <p className="p-8 text-center text-[15px] text-attenue">
          {isAuthenticated && draft ? "Rangement de ta grille dans « Mes grilles »…" : "Chargement…"}
        </p>
      );
    }
    if (draft === null) {
      return (
        <main className="container mx-auto max-w-xl p-8 text-center">
          <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em]">Aucune grille en cours</h1>
          <p className="mt-3 text-[16px] text-attenue">
            Ce navigateur ne garde aucune grille commencée sans compte.
          </p>
          <Button asChild className="mt-6">
            <Link href="/grids/new">Créer une grille à la main</Link>
          </Button>
        </main>
      );
    }
  } else if (isSessionLoading || (isAuthenticated && isLoading)) {
    return <p className="p-8 text-center text-[15px] text-attenue">Chargement…</p>;
  }
  if (!isDraft && !isAuthenticated) {
    return (
      <main className="container mx-auto max-w-xl p-8 text-center">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em]">Cette grille demande un compte</h1>
        <p className="mt-3 text-[16px] text-attenue">
          Les grilles conservées appartiennent à celui qui les a gardées.
        </p>
        <Button asChild className="mt-6">
          <AuthLink page="/login">Se connecter</AuthLink>
        </Button>
      </main>
    );
  }
  if (error || !data || !content) {
    return (
      <main className="container mx-auto max-w-xl p-8 text-center">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em]">Grille introuvable</h1>
        <p className="mt-3 text-[16px] text-attenue">{error?.message ?? "Elle a peut-être été supprimée."}</p>
        <Button asChild variant="outline" className="mt-6">
          <Link href="/grids">Retour à mes grilles</Link>
        </Button>
      </main>
    );
  }

  const tutorialCard =
    tutorial !== null && mode !== "apercu" ? (
      <HandTutorial
        step={tutorial}
        onPrefill={() => {
          void writeEdit({ blocks: classicBlocks });
          setTutorial(2);
        }}
        onMagazine={
          canDrawMagazine
            ? () => {
                void drawMagazine().then((done) => done && setTutorial(2));
              }
            : undefined
        }
        isDrawing={isDrawing}
        onNext={() => setTutorial((step) => (step === null ? null : NEXT_STEP[step] ?? step))}
        onDefinitions={() => {
          setMode("definitions");
          setTutorial(6);
        }}
        onLayout={() => {
          setMode("apercu");
          setTutorial(null);
        }}
        onDone={() => setTutorial(null)}
        onSkip={() => {
          setTutorial(null);
          setGuided(false);
        }}
      />
    ) : null;

  // L'invitation : au geste qui demande un compte, ou une fois après un vrai travail (lib/bon-moment.ts)
  const accountReason: AccountReason | null = !isDraft || isAuthenticated
    ? null
    : accountAsk ??
      (askAfterWork(
        { fillRatio: content.fill_ratio ?? 0, definitions: writtenDefinitions, startFill: draft?.startFill ?? 0 },
        draft?.promptDismissed ?? false,
      )
        ? "travail"
        : null);

  const selectedClue = clues.find((clue) => clueKey(clue) === selected) ?? null;
  const defined = clues.filter((clue) => definitions[clueKey(clue)]?.trim()).length;
  const missing = clues.length - defined;
  const percent = clues.length ? Math.round((defined / clues.length) * 100) : 0;
  // Le remplissage, en cases lettres : l'avancement de l'étape 1 (maquettes B7)
  const letterCells = content.cells.filter((cell) => !cell.is_black);
  const emptyCells = letterCells.filter((cell) => !cell.char || cell.char === "?").length;
  const fillPercent = letterCells.length ? Math.round(((letterCells.length - emptyCells) / letterCells.length) * 100) : 0;
  const current = selectedClue ? definitions[clueKey(selectedClue)] ?? "" : "";
  const sharesItsCell = (clue: Clue) =>
    clues.some((other) => other !== clue && other.cell_x === clue.cell_x && other.cell_y === clue.cell_y);
  // Une définition de mots croisés s'écrit hors de la grille : elle ne déborde d'aucune case
  const overflows = (clue: Clue, text: string) =>
    !isCrossword && Boolean(text) && wrapDefinition(text, clue.arrow, sharesItsCell(clue), bold).overflow;
  const tooLong = clues.filter((clue) => overflows(clue, definitions[clueKey(clue)] ?? ""));
  const unfinished = content.words.filter((word) => word.complete === false || word.text.includes("?"));
  const withoutDefinition = isCrossword ? wordsWithoutDefinition(content.words, definitions) : [];
  // On choisit les mots d'abord, puis les définitions : l'encadré n'en parle qu'à partir de l'étape 2 (choix du 08/12/2026)
  const warnWithoutDefinition = mode === "definitions" ? withoutDefinition : [];
  /** Le nom des cases sans lettre : cases définitions en mots fléchés, cases noires en mots croisés. */
  const blockName = isCrossword ? "case noire" : "case définition";
  const selectedEntry = isCrossword && selectedClue ? { ...selectedClue, length: selectedClue.length ?? selectedClue.text.length } : null;

  /**
   * Ce qui aide à définir un mot, sous son champ : ce que l'auteur a déjà écrit dans ses dictionnaires (#91), à
   * reprendre d'un clic, et le sens du mot (ADR 0028).
   */
  const definitionHelp = (text: string, key: string, value: string) => (
    <>
      {/* #91 : ce que l'auteur a déjà écrit pour ce mot dans ses dictionnaires, à reprendre d'un clic */}
      {(content.dictionary_definitions?.[text] ?? [])
        .filter(({ definition }) => definition.slice(0, 120) !== value)
        .map(({ definition, dictionary }) => (
          <div
            key={`${dictionary}-${definition}`}
            className="mt-2 flex items-start justify-between gap-2 rounded-md bg-secondary/40 p-2 text-xs"
          >
            <p>
              <span className="text-muted-foreground">Dans ton dictionnaire « {dictionary} » : </span>
              {definition}
            </p>
            <Button
              size="sm"
              variant="outline"
              className="h-7 shrink-0"
              // Mots croisés : le champ garde le focus, la suggestion ne le lui vole pas
              onMouseDown={isCrossword ? (event) => event.preventDefault() : undefined}
              onClick={() => {
                // Un clic est un geste fini : enregistré tout de suite, sans l'attente de la frappe
                const next = { ...definitions, [key]: definition.slice(0, 120) };
                setDefinitions(next);
                saved.current = JSON.stringify({ definitions: next, notes });
                patchRef.current.mutate({ definitions: next, notes });
                inputRef.current?.focus();
              }}
            >
              Utiliser
            </Button>
          </div>
        ))}
      {sens[text] && (
        <div className="mt-2 space-y-1 rounded-md border border-dashed p-2">
          <p className="text-xs font-medium">Sens du mot</p>
          <SensTexte word={text} sens={sens[text]} />
          <SensMention />
        </div>
      )}
    </>
  );

  const svgOf = (container: HTMLDivElement | null) => container?.querySelector("svg") ?? null;
  const makePlayLink = async () => {
    try {
      const words = clues.map((clue) => ({
        text: clue.text,
        x: clue.x,
        y: clue.y,
        direction: clue.direction,
        clue: definitions[clueKey(clue)]?.trim() ?? "",
      }));
      const link = await playLinkOf(window.location.origin, content, words, site.lang);
      setPlayLink(link);
      await navigator.clipboard.writeText(link).catch(() => undefined);
      toast.success("Lien créé et copié.");
    } catch {
      toast.error("Le lien n'a pas pu être créé. Ton navigateur est peut-être trop ancien : essaie avec un autre.");
    }
  };

  /** Le sous-titre du PDF (maquette S-Editeur-Etape3) : le genre et la taille, « Mots fléchés · 6 × 7 cases » */
  const sousTitre = `${isCrossword ? "Mots croisés" : "Mots fléchés"} · ${content.width} × ${content.height} cases`;
  const downloadPdf = async (withSolution: boolean) => {
    const blank = svgOf(blankRef.current);
    if (!blank) return;
    setExporting(true);
    try {
      if (isCrossword) {
        const { across, down } = crosswordLines(content.words);
        const sections = [
          { title: DIRECTION_TITLES.across, lines: across },
          { title: DIRECTION_TITLES.down, lines: down },
        ].map(({ title, lines }) => ({
          title,
          lines: lines.map((line) => ({ label: line.label, text: lineText(line, definitions) })),
        }));
        await exportCrosswordPdf(data.name, blank, withSolution ? svgOf(solutionRef.current) : null, sections, sousTitre, pdfLook);
      } else {
        await exportPdf(data.name, blank, withSolution ? svgOf(solutionRef.current) : null, pageFormat, sousTitre, pdfLook);
      }
    } catch (exportError) {
      toast.error(exportError instanceof Error ? exportError.message : "L'export a échoué.");
    } finally {
      setExporting(false);
    }
  };

  /** Une grille inachevée s'exporte quand même, mais pas sans que l'auteur l'ait su. */
  const requestPdf = (withSolution: boolean, invited = false) => {
    // Sans compte, le PDF reste possible (maquettes B7) : au clic, on dit d'abord ce qu'un compte gratuit ajoute
    // Une fois par grille, jamais avant (maquette S-Compte) : la suivante imprime tout droit
    const dejaInvite = `terminator:invite-pdf:${draft?.id ?? draftId ?? "brouillon"}`;
    if (isDraft && !invited && !localStorage.getItem(dejaInvite)) {
      setPdfInvite(withSolution);
      return;
    }
    if (isDraft) localStorage.setItem(dejaInvite, "1");
    setPdfInvite(null);
    // Une définition trop longue est coupée dans sa case : on prévient comme pour une grille inachevée (19/12/2026)
    if (missing > 0 || unfinished.length > 0 || tooLong.length > 0) setPendingPdf(withSolution);
    else void downloadPdf(withSolution);
  };

  const goToMissing = () => {
    const first = clues.find((clue) => !definitions[clueKey(clue)]?.trim());
    writeAfterDialog.current = true;
    setPendingPdf(null);
    setMode("definitions");
    if (first) setSelected(clueKey(first));
  };

  const goToTooLong = () => {
    writeAfterDialog.current = true;
    setPendingPdf(null);
    setMode("definitions");
    if (tooLong[0]) setSelected(clueKey(tooLong[0]));
  };

  const toggleArchive = () => {
    const archived = !data.archived;
    patch.mutate(
      { archived },
      {
        onSuccess: () =>
          toast.success(
            archived ? "Grille archivée : elle est rangée dans Mes grilles › Archivées." : "Grille sortie de l'archive.",
          ),
      },
    );
  };

  /** Choisir un mot dans la liste de relecture : le curseur s'y pose, et le clavier suit. */
  const pickWord = (word: PlacedWord) => {
    setCursor({ x: word.x, y: word.y });
    setDirection(word.direction);
    placerChamp(letterInputRef.current, { x: word.x, y: word.y });
    letterInputRef.current?.focus({ preventScroll: true });
  };

  return (
    /*
     * Un plan de travail, pas une page qui défile : sur grand écran l'éditeur occupe la fenêtre
     * (moins l’en-tête, 4,875 rem), la grille prend la hauteur qui reste et le panneau défile seul.
     * En dessous de `lg`, la page redevient un document qu'on fait défiler — une grille et un
     * panneau côte à côte n'y tiendraient pas.
     */
    <main className="container mx-auto flex flex-col p-4 md:p-6 lg:h-[calc(100svh-4.875rem)] lg:overflow-hidden">
      {importError && (
        <p role="alert" className="mb-4 shrink-0 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">
          Ta grille n&apos;a pas pu être rangée dans « Mes grilles » : {importError} Elle reste gardée dans ce navigateur.
        </p>
      )}
      {accountReason && (
        <AccountPrompt
          reason={accountReason}
          onDismiss={() => {
            setAccountAsk(null);
            // Fermée une fois, l'invitation « après un vrai travail » ne revient plus pour ce brouillon
            keepInDraft({ promptDismissed: true });
          }}
        />
      )}
      {/* Sans compte, la grille vit sur l'appareil : le bandeau le dit tant qu'on n'est pas connecté (maquettes B7) */}
      {isDraft && !isAuthenticated && !accountReason && !bandeauReplie && (
        <div className="mb-4 flex shrink-0 flex-wrap items-center gap-x-6 gap-y-2 rounded-[20px] bg-sauge px-5 py-3 text-[16px]">
          <Smartphone className="size-5 shrink-0" aria-hidden />
          <p className="min-w-0 flex-1">Ta grille est gardée sur cet appareil. Avec un compte gratuit, tu la retrouves partout.</p>
          <AuthLink page="/register" className="font-semibold underline underline-offset-4">Créer un compte</AuthLink>
          <button type="button" onClick={() => setBandeauReplie(true)} className="text-attenue hover:text-foreground">
            Plus tard
          </button>
        </div>
      )}
      <div className="mb-4 flex shrink-0 flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          {/* « Mes grilles » liste aussi les grilles de l'appareil (ADR 0041) : sans compte, on y va comme les autres */}
          <Button asChild variant="ghost" size="sm" className="-ml-2">
            <Link href="/grids">
              <ArrowLeft className="mr-1 h-4 w-4" />
              Mes grilles
            </Link>
          </Button>
          <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em] md:text-[34px]">
            {isCrossword ? "Créer des mots croisés" : "Créer des mots fléchés"}
          </h1>
          {draftName === null ? (
            <div className="mt-1 flex items-center gap-2 text-[17px] text-attenue">
              {/* Le nom de la grille, titre de second rang : les guillemets ne font pas partie du nom lu */}
              <h2 className="font-normal">
                <span aria-hidden>« </span>
                {data.name}
                <span aria-hidden> »</span>
              </h2>
              <button
                type="button"
                aria-label="Renommer la grille"
                // La zone qui réagit au doigt fait 44 px ; le crayon garde sa taille
                className="relative text-muted-foreground after:absolute after:-inset-3.5 hover:text-foreground"
                onClick={() => setDraftName(data.name)}
              >
                <Pencil className="h-4 w-4" />
              </button>
              {data.archived && (
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                  Archivée
                </span>
              )}
            </div>
          ) : (
            <>
              <Input
                autoFocus
                className="mt-1 max-w-sm text-xl font-semibold"
                aria-label="Nom de la grille"
                maxLength={100}
                value={draftName}
                onChange={(event) => setDraftName(event.target.value)}
                onBlur={() => {
                  const name = draftName.trim();
                  if (name && name !== data.name) patch.mutate({ name });
                  setDraftName(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.currentTarget.blur();
                  if (event.key === "Escape") setDraftName(null);
                }}
              />
              {/* 100 caractères au plus : on le dit avant d'y être, plutôt que de couper en silence (19/12/2026) */}
              {draftName.length >= 80 && (
                <p className="mt-1 text-xs text-attenue" aria-live="polite">
                  {draftName.length} / 100 caractères
                </p>
              )}
            </>
          )}

          <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {content.unknown_words && content.unknown_words.length > 0 && (
              <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-500">
                <AlertTriangle className="h-3.5 w-3.5" />
                {content.unknown_words.length} hors lexique
              </span>
            )}
            {tooLong.length > 0 && (
              <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-500">
                <AlertTriangle className="h-3.5 w-3.5" />
                {tooLong.length} trop longue{tooLong.length > 1 ? "s" : ""}
              </span>
            )}
            {isDraft ? (
              <span className="inline-flex items-center gap-1">
                <Check className="h-3.5 w-3.5" />
                gardée dans ce navigateur
              </span>
            ) : patch.isPending ? (
              <span>enregistrement…</span>
            ) : (
              <span className="inline-flex items-center gap-1">
                <Check className="h-3.5 w-3.5" />
                enregistré
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" disabled={isExporting} onClick={() => requestPdf(false)}>
            <FileText className="mr-1 h-4 w-4" />
            PDF
          </Button>
          <Button variant="outline" size="sm" disabled={isExporting} onClick={() => requestPdf(true)}>
            <FileText className="mr-1 h-4 w-4" />
            PDF + solution
          </Button>
          {!isDraft && (
            <Button variant="outline" size="sm" disabled={patch.isPending} onClick={toggleArchive}>
              {data.archived ? (
                <>
                  <ArchiveRestore className="mr-1 h-4 w-4" />
                  Sortir de l&apos;archive
                </>
              ) : (
                <>
                  <Archive className="mr-1 h-4 w-4" />
                  Archiver
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {/* grid-cols-1 : sur téléphone, la colonne ne dépasse jamais l'écran, quel que soit son contenu */}
      <div className="grid min-h-0 flex-1 items-start gap-6 grid-cols-1 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {/* Hauteur **définie** et non plafonnée : sans elle, le `100 %` du dessin n'a rien à quoi se
            rapporter et le SVG reprend sa taille intrinsèque — le piège classique des pourcentages. */}
        <div className="flex min-h-0 flex-col lg:h-full">
          {/* Les étapes, numérotées : on voit par où commencer et où l'on en est */}
          <nav aria-label="Étapes" className="mb-3 shrink-0">
            <ol className="flex flex-wrap items-center gap-2">
              {STEPS.map((step, index) => {
                const active = mode === step.mode;
                return (
                  <li key={step.mode}>
                    <button
                      type="button"
                      aria-current={active ? "step" : undefined}
                      onClick={() => setMode(step.mode)}
                      className={`flex items-center gap-2.5 rounded-full py-2 pr-3 pl-2 text-[16px] font-semibold transition-colors ${
                        active ? "bg-sauge" : "text-attenue hover:bg-sauge/60"
                      }`}
                    >
                      <span
                        aria-hidden
                        className={`flex size-6 items-center justify-center rounded-full text-[13px] font-bold ${
                          active ? "bg-foreground text-background" : "border-[1.5px] border-trait bg-background text-foreground"
                        }`}
                      >
                        {index + 1}
                      </span>
                      {step.label}
                      {step.mode === "lettres" && (
                        <span className={`rounded-full px-2 py-0.5 text-[13px] tabular-nums ${active ? "bg-background" : ""}`}>
                          {fillPercent} %
                        </span>
                      )}
                      {step.mode === "definitions" && (
                        <span
                          role="progressbar"
                          aria-label="Définitions écrites"
                          aria-valuenow={percent}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          className={`rounded-full px-2 py-0.5 text-[13px] tabular-nums ${active ? "bg-background" : ""}`}
                        >
                          {percent} %
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          {/* Le tutoriel, au-dessus de la grille et non par-dessus : toutes les cases restent à portée. Sur grand écran,
              il passe en tête du panneau : au-dessus, il écrasait la grille (vérification du 19/12/2026) */}
          {tutorialCard && <div className="shrink-0 lg:hidden">{tutorialCard}</div>}

          {/* Grille vide créée à la main : l'allure classique, en un clic (roadmap 5B) */}
          {mode === "lettres" && canPrefill && tutorial !== 1 && (
            <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-md border bg-secondary/20 p-2 text-xs">
              <span>Où placer les cases définitions ?</span>
              {/* Le même ordre que le tutoriel : la grille de magazine d'abord (retour de l'auteur du 09/10/2026) */}
              <span className="flex flex-wrap gap-2">
                {canDrawMagazine && (
                  <Button size="sm" disabled={isDrawing} onClick={() => void drawMagazine()}>
                    Grille de magazine au hasard
                  </Button>
                )}
                <Button
                  size="sm"
                  variant={canDrawMagazine ? "outline" : "default"}
                  onClick={() => void writeEdit({ blocks: classicBlocks })}
                >
                  Première ligne et première colonne
                </Button>
              </span>
            </div>
          )}

          <div
            className="relative flex min-h-0 flex-1 items-start justify-center overflow-hidden rounded-md outline-none has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-ring"
            aria-label={mode === "lettres" ? "Grille, correction des lettres" : undefined}
          >
            {/* Le mode lettres écoute le clavier par ce champ : les touchers passent au travers, jusqu'aux cases */}
            {mode === "lettres" && (
              <SaisieGrille
                inputRef={letterInputRef}
                cursor={cursor}
                onLetters={typeLetters}
                onBackspace={eraseBack}
                onKeyDown={onLetterKey}
              />
            )}
            {isCrossword ? (
              <CrosswordSvg
                grid={content}
                className={FITS_SCREEN}
                variant={mode === "apercu" ? "vierge" : mode === "lettres" ? "lettres" : "edition"}
                selectedCell={mode === "lettres" ? cursor : null}
                litCells={mode === "lettres" ? litCells : mode === "definitions" && selectedEntry ? cellsOfEntry(selectedEntry) : []}
                unknownCells={mode === "apercu" ? [] : unknownCells}
                onSelectCell={mode === "lettres" ? selectCell : mode === "definitions" ? selectWordAt : undefined}
              />
            ) : mode === "apercu" ? (
              // Étape 3 : la page entière, telle que le PDF la sortira (style, teinte, format)
              <PdfPagePreview format={pageFormat} look={pdfLook} title={data.name} subtitle={sousTitre} className={FITS_SCREEN}>
                <GridSvg
                  grid={content}
                  variant="vierge"
                  definitions={definitions}
                  boldDefinitions={bold}
                  italicDefinitions={italic}
                  definitionFill={definitionFillOf(pdfLook)}
                  mysteryPick={content.mystery ? mysteryPick : undefined}
                />
              </PdfPagePreview>
            ) : mode === "lettres" ? (
              <GridSvg
                grid={content}
                className={FITS_SCREEN}
                variant="lettres"
                definitions={definitions}
                boldDefinitions={bold}
                italicDefinitions={italic}
                selectedCell={cursor}
                onSelectCell={selectCell}
                litCells={litCells}
                unknownCells={unknownCells}
              />
            ) : (
              <GridSvg
                grid={content}
                className={FITS_SCREEN}
                variant="edition"
                definitions={definitions}
                boldDefinitions={bold}
                italicDefinitions={italic}
                selectedKey={selected}
                unknownCells={unknownCells}
                onSelect={(key) => {
                  setSelected(key);
                  inputRef.current?.focus();
                }}
              />
            )}
          </div>

          {mode === "lettres" && (
            <div className="mt-3 flex shrink-0 flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => void undo()} disabled={past.length === 0}>
                <Undo2 className="mr-1 h-4 w-4" />
                Annuler
              </Button>
              <Button variant="outline" size="sm" onClick={() => void redo()} disabled={future.length === 0}>
                <Redo2 className="mr-1 h-4 w-4" />
                Rétablir
              </Button>
              {/* Le remplissage sur la même ligne : chaque ligne prise ici l'est à la grille, sur un écran bas */}
              <span className="ml-auto text-[16px]">
                <span className="font-semibold">Grille remplie à {fillPercent} %</span>
                <span className="text-attenue">
                  {" · "}
                  {emptyCells} case{emptyCells > 1 ? "s" : ""} vide{emptyCells > 1 ? "s" : ""}
                </span>
              </span>
              <div aria-hidden className="h-1.5 w-full overflow-hidden rounded-full bg-trait">
                <div className="h-full rounded-full bg-jaune-vif" style={{ width: `${fillPercent}%` }} />
              </div>
              {/* Tab, pour changer de sens, ne se devine pas ; sur un écran bas d'ordinateur, la grille passe avant */}
              <p className="hidden text-sm text-attenue pointer-coarse:block">
                Touche une case, puis tape. Touche encore la case pour changer de sens.
              </p>
              <p className="flex w-full flex-wrap gap-x-4 gap-y-1 text-sm text-attenue pointer-coarse:hidden lg:[@media(max-height:820px)]:hidden">
                <span><kbd className="kbd">← ↑ → ↓</kbd> se déplacer</span>
                <span><kbd className="kbd">Tab</kbd> changer de sens</span>
                <span><kbd className="kbd">Retour arrière</kbd> effacer</span>
                <span><kbd className="kbd">Suppr</kbd> effacer sur place</span>
                <span><kbd className="kbd">Ctrl</kbd>+<kbd className="kbd">Z</kbd> annuler</span>
                <span><kbd className="kbd">Échap</kbd> lâcher le mot</span>
              </p>
            </div>
          )}

          {mode === "lettres" && pendingBlock && (
            <div role="alertdialog" aria-label="Confirmer le changement de case" className="mt-2 shrink-0 space-y-2 rounded-[14px] border-[1.5px] border-jaune-vif bg-[#fff1a8] p-3 text-xs">
              <p className="font-medium">Ce changement donne une grille peu conventionnelle :</p>
              <ul className="list-disc pl-4 text-muted-foreground">
                {[...new Set(pendingBlock.warnings.map((w) => w.message))].map((message) => (
                  <li key={message}>{message}</li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  onClick={() => {
                    void writeEdit(pendingBlock.edit);
                    setPendingBlock(null);
                  }}
                >
                  Transformer quand même
                </Button>
                <Button size="sm" variant="outline" onClick={() => setPendingBlock(null)}>
                  Annuler
                </Button>
              </div>
            </div>
          )}

          {/* Un numéro du mot mystère sans case qui porte sa lettre : la grille imprimée serait fausse (#218) */}
          {mode === "lettres" && content.mystery && (content.mystery.broken ?? []).length > 0 && (
            <div role="status" className="mt-2 shrink-0 rounded-[14px] bg-[#fff1a8] p-2 text-xs">
              <p className="font-medium">Mot mystère : {brokenDescription(content.mystery)}.</p>
              <p className="text-muted-foreground">
                Aucune case libre ne porte cette lettre : remets-la dans la grille, ou change de mot dans « Mise en
                page et export ».
              </p>
            </div>
          )}

          {/* Mots croisés : ce que le serveur signale (lettre isolée, grille coupée), et les mots sans définition */}
          {isCrossword && mode !== "apercu" && !isEmptyGrid && (layoutWarnings.length > 0 || warnWithoutDefinition.length > 0) && (
            <div role="status" aria-label="À vérifier" className="mt-2 shrink-0 rounded-[14px] bg-[#fff1a8] p-2 text-xs">
              <p className="font-medium">À vérifier :</p>
              <ul className="list-disc pl-4 text-muted-foreground">
                {layoutWarnings.map(({ message, count }) => (
                  <li key={message}>
                    {message}
                    {count > 1 ? ` (${count} fois)` : ""}
                  </li>
                ))}
                {warnWithoutDefinition.length > 0 && (
                  <li>
                    {warnWithoutDefinition.length === 1
                      ? `Mot sans définition : ${warnWithoutDefinition[0].text}`
                      : `${warnWithoutDefinition.length} mots sans définition`}
                  </li>
                )}
              </ul>
            </div>
          )}

          {/* Signalé, jamais refusé : l'auteur fait la grille qu'il veut */}
          {!isCrossword && mode === "lettres" && layoutWarnings.length > 0 && !isEmptyGrid && (
            <div role="status" className="mt-2 shrink-0 rounded-[14px] bg-[#fff1a8] p-2 text-xs">
              <p className="font-medium">Pas conventionnel :</p>
              <ul className="list-disc pl-4 text-muted-foreground">
                {layoutWarnings.map(({ message, count }) => (
                  <li key={message}>
                    {message}
                    {count > 1 ? ` (${count} fois)` : ""}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Les rendus de l'export : hors cadre mais mis en page, sinon le PDF ne mesure rien */}
          <div ref={blankRef} aria-hidden className="pointer-events-none absolute -left-[9999px] top-0 w-[640px]">
            {isCrossword ? (
              <CrosswordSvg grid={content} variant="vierge" />
            ) : (
              <GridSvg
                grid={content}
                variant="vierge"
                definitions={definitions}
                boldDefinitions={bold}
                italicDefinitions={italic}
                definitionFill={definitionFillOf(pdfLook)}
              />
            )}
          </div>
          <div ref={solutionRef} aria-hidden className="pointer-events-none absolute -left-[9999px] top-0 w-[640px]">
            {isCrossword ? (
              <CrosswordSvg grid={content} variant="solution" />
            ) : (
              <GridSvg grid={content} variant="solution" definitionFill={definitionFillOf(pdfLook)} />
            )}
          </div>
        </div>

        <div className="flex flex-col gap-4 lg:h-full lg:min-h-0">
          {tutorialCard && <div className="hidden shrink-0 lg:block">{tutorialCard}</div>}
          {/* Pendant le tutoriel, le panneau s'efface, sauf quand l'étape y renvoie (suggestions, définition) */}
          <div
            className={`space-y-4 transition-opacity lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-1 ${
              tutorial !== null && [1, 2, 4, 5].includes(tutorial) ? "opacity-40" : ""
            } ${tutorial === 3 || tutorial === 6 ? "rounded-lg ring-2 ring-primary" : ""}`}
          >
            {/* Toujours à portée : revoir le tutoriel ou lire le guide, quand on ne sait plus comment s'y prendre */}
            {mode !== "apercu" && !isCrossword && (
              <div className="flex flex-wrap items-center gap-2 rounded-[20px] bg-sauge p-2 text-xs">
                <span className="font-medium">Besoin d&apos;aide ?</span>
                {/* Le tutoriel est celui de la grille faite à la main : sans objet sur une grille générée */}
                {isHandMade && (
                  <Button variant="outline" size="sm" onClick={replayTutorial}>
                    Revoir le tutoriel
                  </Button>
                )}
                <Button asChild variant="ghost" size="sm">
                  <Link href="/creer-des-mots-fleches" target="_blank" rel="noopener">
                    Lire le guide
                  </Link>
                </Button>
              </div>
            )}
            {mode === "lettres" && (
              <>
                {/* Étape 1, toujours en vue : les deux chemins (recette, 11/12) */}
                <div className="space-y-3 rounded-[20px] border-[1.5px] border-encre p-5">
                  {isEmptyGrid ? (
                    <>
                      <h2 className="text-[19px] font-bold">Écris ton premier mot</h2>
                      <p className="text-[16px]">Clique une case de la grille et tape : les suggestions suivent.</p>
                    </>
                  ) : fillPercent < 100 ? (
                    // Grille entamée : « Ta grille te plaît ? » venait trop tôt, à 14 % (vérification du 19/12/2026)
                    <>
                      <h2 className="text-[19px] font-bold">Continue ta grille</h2>
                      <p className="text-[16px]">
                        Clique une case et tape, ou clique un mot pour voir ce qui entre. Les définitions peuvent
                        attendre que la grille soit pleine.
                      </p>
                      <Button variant="outline" className="w-full sm:w-auto" onClick={() => setMode("definitions")}>
                        Écrire déjà les définitions
                        <ArrowRight className="size-4" aria-hidden />
                      </Button>
                    </>
                  ) : (
                    <>
                      <h2 className="text-[19px] font-bold">Ta grille te plaît ?</h2>
                      <Button className="w-full sm:w-auto" onClick={() => setMode("definitions")}>
                        Oui, écrire les définitions
                        <ArrowRight className="size-4" aria-hidden />
                      </Button>
                      <p className="text-[16px]">
                        <strong>Sinon</strong>, clique un mot pour le remplacer, ou tape tes lettres.
                      </p>
                    </>
                  )}
                  {/* La case choisie : en faire une case définition, ou l'inverse, d'un vrai bouton */}
                  {cursorCell && (
                    <div className="flex flex-wrap items-center gap-2 border-t border-trait pt-3">
                      <span className="text-sm text-attenue">
                        Case colonne {cursorCell.x + 1}, ligne {cursorCell.y + 1} :
                      </span>
                      {cursorCell.is_black ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void toggleBlock({ x: cursorCell.x, y: cursorCell.y, is_black: false })}
                        >
                          {isCrossword ? "En faire une case blanche" : "En faire une case lettre"}
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          className="bg-jaune text-encre hover:bg-jaune-vif"
                          onClick={() => void makeBlock(cursorCell)}
                        >
                          En faire une {blockName}
                        </Button>
                      )}
                    </div>
                  )}
                </div>
                <LetterPanel
                  suggest={suggestWords}
                  withDictionaries={!isDraft}
                  word={currentWord}
                  words={content.words}
                  onReplace={replaceWord}
                  onClear={clearWord}
                  unknownWords={content.unknown_words ?? []}
                  blockLabel={blockName}
                />
                <WordReview words={content.words} current={currentWord} onPick={pickWord} />
                {/* Collé en bas du panneau : sous une liste de quarante mots, l'étape suivante se perdrait */}
                <div className="sticky bottom-0 bg-background pb-1 pt-2">
                  <Button size="lg" className="w-full" onClick={() => setMode("definitions")}>
                    Passer aux définitions
                    <ArrowRight className="size-4" aria-hidden />
                  </Button>
                  <p className="mt-1.5 text-center text-sm text-attenue">
                    Tu peux y passer avant la fin, et revenir remplir quand tu veux.
                  </p>
                </div>
              </>
            )}
  
            {mode === "definitions" && isCrossword && (
              <>
                <CrosswordDefinitions
                  words={content.words}
                  definitions={definitions}
                  selected={selected}
                  onSelect={setSelected}
                  onChange={(key, value) => setDefinitions((state) => ({ ...state, [key]: value }))}
                  onBlur={flush}
                  onNext={() => move(1)}
                  renderHelp={(entry) => definitionHelp(entry.text, entry.key, definitions[entry.key] ?? "")}
                />
                <div className="sticky bottom-0 bg-background pb-1 pt-2">
                  <Button
                    className="w-full"
                    variant={missing === 0 ? "default" : "outline"}
                    onClick={() => setMode("apercu")}
                  >
                    Voir la mise en page et exporter
                    <ArrowRight className="ml-1 h-4 w-4" />
                  </Button>
                </div>
              </>
            )}
  
            {mode === "definitions" && !isCrossword && (
              <>
                <div className="rounded-[20px] bg-sauge p-5">
                  {selectedClue ? (
                    <>
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="font-grille text-xl font-semibold tracking-wide">{selectedClue.text}</p>
                        <p className="text-xs text-muted-foreground">
                          {selectedClue.direction === "across" ? "horizontal" : "vertical"} ·{" "}
                          {selectedClue.text.length} lettres
                        </p>
                      </div>
                      <Input
                        ref={inputRef}
                        aria-label={`Définition de ${selectedClue.text}`}
                        autoFocus
                        maxLength={120}
                        className="mt-2"
                        placeholder="Sa définition, telle qu'elle sera imprimée"
                        value={current}
                        onChange={(event) =>
                          setDefinitions((state) => ({ ...state, [clueKey(selectedClue)]: event.target.value }))
                        }
                        onBlur={flush}
                        onKeyDown={(event) => {
                          if (event.key === "Tab" || event.key === "Enter") {
                            event.preventDefault();
                            move(event.key === "Tab" && event.shiftKey ? -1 : 1);
                          }
                        }}
                      />
                      <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                        <span>
                          <span className="pointer-coarse:hidden"><kbd className="rounded border px-1">Tab</kbd> ou </span>
                          <kbd className="rounded border px-1">Entrée</kbd> : mot suivant
                        </span>
                        <span>{current.length}/120</span>
                      </div>
                      {definitionHelp(selectedClue.text, clueKey(selectedClue), current)}
                      {overflows(selectedClue, current) && (
                        <p className="mt-2 flex items-start gap-1.5 text-xs text-amber-700 dark:text-amber-500">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          Trop longue pour la case : la fin sera coupée à l&apos;impression.
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Aucun mot sélectionné. Choisis-en un dans la grille ou dans la liste.
                    </p>
                  )}
                </div>
  
                <ul className="space-y-0.5 rounded-[20px] bg-sauge p-3">
                  {clues.map((clue) => {
                    const key = clueKey(clue);
                    const text = definitions[key];
                    return (
                      <li key={key} data-clue-row={key}>
                        <button
                          type="button"
                          onClick={() => {
                            setSelected(key);
                            inputRef.current?.focus();
                          }}
                          className={`flex w-full items-baseline gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                            selected === key ? "bg-secondary" : ""
                          }`}
                        >
                          <span className="w-24 shrink-0 font-grille font-semibold">{clue.text}</span>
                          <span className={`truncate ${text ? "text-muted-foreground" : "text-destructive"}`}>
                            {text || "à définir"}
                          </span>
                          {overflows(clue, text ?? "") && (
                            <AlertTriangle className="ml-auto h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-500" />
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
  
                <div className="sticky bottom-0 bg-background pb-1 pt-2">
                  <Button
                    className="w-full"
                    variant={missing === 0 ? "default" : "outline"}
                    onClick={() => setMode("apercu")}
                  >
                    Voir la mise en page et exporter
                    <ArrowRight className="ml-1 h-4 w-4" />
                  </Button>
                </div>
              </>
            )}
  
            {mode === "apercu" && isCrossword && <CrosswordCluesPreview words={content.words} definitions={definitions} />}
  
            {mode === "apercu" && (
              <>
                <div className="space-y-3 rounded-[20px] bg-sauge p-5">
                  <h2 className="text-[17px] font-bold">
                    {missing > 0 || unfinished.length > 0 ? "Exporter ta grille" : "Ta grille est prête"}
                  </h2>
                  {(missing > 0 || unfinished.length > 0) && (
                    <p className="flex items-start gap-1.5 text-xs text-amber-700 dark:text-amber-500">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      {missing > 0 && `${missing} définition${missing > 1 ? "s" : ""} à écrire`}
                      {missing > 0 && unfinished.length > 0 && " · "}
                      {unfinished.length > 0 && `${unfinished.length} mot${unfinished.length > 1 ? "s" : ""} inachevé${unfinished.length > 1 ? "s" : ""}`}
                    </p>
                  )}
                  {tooLong.length > 0 && (
                    <p className="flex items-start gap-1.5 text-xs text-amber-700 dark:text-amber-500">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      {tooLong.length} définition{tooLong.length > 1 ? "s" : ""} trop longue{tooLong.length > 1 ? "s" : ""} :
                      coupée{tooLong.length > 1 ? "s" : ""} sur le PDF
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button disabled={isExporting} onClick={() => requestPdf(true)}>
                      <FileText className="mr-1 h-4 w-4" />
                      PDF avec la solution
                    </Button>
                    <Button variant="outline" disabled={isExporting} onClick={() => requestPdf(false)}>
                      PDF sans la solution
                    </Button>
                  </div>
                  <p className="text-sm text-attenue">
                    Avec la solution : la grille en page 1, la solution en page 2.
                  </p>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="-ml-2"
                    onClick={() => (isDraft ? setAccountAsk("fichier") : exportJson(data.name, content, definitions))}
                  >
                    <Download className="mr-1 h-4 w-4" />
                    Fichier de travail
                  </Button>
                  <p className="text-xs text-muted-foreground">
                    Le fichier de travail garde la grille et ses définitions, pour les archiver ou les
                    reprendre ailleurs.
                  </p>
                </div>
                {/* Partager pour faire jouer en ligne (lot 5) : avec un compte, la grille voyage dans le lien */}
                {!isCrossword && (
                  <div className="space-y-3 rounded-[20px] border-[1.5px] border-trait p-5">
                    <h2 className="text-[17px] font-bold">Partager pour la faire jouer</h2>
                    {isDraft ? (
                      <>
                        <p className="text-sm text-attenue">
                          Un lien à envoyer : on joue ta grille en ligne, sans rien installer. Le partage demande un
                          compte gratuit.
                        </p>
                        <Button asChild size="sm" variant="outline">
                          <AuthLink page="/register">Créer un compte gratuit</AuthLink>
                        </Button>
                      </>
                    ) : missing > 0 || unfinished.length > 0 ? (
                      <p className="text-sm text-attenue">
                        Pour la faire jouer, il faut une grille finie : toutes les lettres, et une définition par mot.
                      </p>
                    ) : playLink ? (
                      <>
                        <p className="text-sm text-attenue">
                          Le lien est copié. Ta grille est enregistrée dans le lien lui-même.
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <Button size="sm" onClick={() => void navigator.clipboard.writeText(playLink).then(() => toast.success("Lien copié."), () => toast.error("Le lien n'a pas pu être copié : sélectionne-le et copie-le à la main."))}>
                            Copier le lien
                          </Button>
                          <Button asChild size="sm" variant="outline">
                            <a href={`mailto:?subject=${encodeURIComponent(data.name)}&body=${encodeURIComponent(playLink)}`}>E-mail</a>
                          </Button>
                          <Button asChild size="sm" variant="outline">
                            <a href={`sms:?&body=${encodeURIComponent(playLink)}`}>SMS</a>
                          </Button>
                          <Button asChild size="sm" variant="ghost">
                            <a href={playLink} target="_blank" rel="noopener noreferrer">L&apos;essayer</a>
                          </Button>
                        </div>
                      </>
                    ) : (
                      <>
                        <p className="text-sm text-attenue">Un lien à envoyer : on joue ta grille en ligne, sans compte.</p>
                        <Button size="sm" onClick={() => void makePlayLink()}>
                          Créer le lien à partager
                        </Button>
                      </>
                    )}
                  </div>
                )}
  
                {/* La mise en forme se règle ici, sous les yeux : c'est l'aperçu qui montre son effet */}
                {isCrossword && (
                  <div className="rounded-[20px] border-[1.5px] border-trait p-5">
                    <h2 className="mb-3 text-[17px] font-bold">Mise en page</h2>
                    <PdfStyleChoice value={pdfLook} onChange={setPdfLook} />
                  </div>
                )}
                {!isCrossword && (
                <div className="rounded-[20px] border-[1.5px] border-trait p-5">
                  <h2 className="mb-3 text-[17px] font-bold">Mise en page</h2>
                  <PdfStyleChoice value={pdfLook} onChange={setPdfLook} />
                  <div className="mt-3">
                    <PdfFormatChoice value={pageFormat} onChange={setPageFormat} />
                  </div>
                  <p className="mt-3 text-sm font-medium">Définitions</p>
                  <div className="mt-2 flex gap-2">
                    <Toggle
                      variant="outline"
                      pressed={bold}
                      onPressedChange={changeBold}
                      aria-label="Définitions en gras"
                    >
                      <Bold className="mr-1 h-4 w-4" />
                      Gras
                    </Toggle>
                    <Toggle
                      variant="outline"
                      pressed={italic}
                      onPressedChange={changeItalic}
                      aria-label="Définitions en italique"
                    >
                      <Italic className="mr-1 h-4 w-4" />
                      Italique
                    </Toggle>
                  </div>
                  <p className="mt-2 text-xs text-attenue">
                    Pour toutes les définitions, à l&apos;écran comme dans le PDF. Leur taille s&apos;ajuste toute
                    seule à la case.
                  </p>
                </div>
                )}
  
                {/* Pas de mot mystère en mots croisés (ADR 0039) */}
                {!isCrossword && (
                <MysteryPanel
                  edit={editGrid}
                  mystery={content.mystery}
                  onUpdated={applyMysteryGrid}
                  picking={
                    pickNumber !== null && content.mystery
                      ? { number: pickNumber, letter: pickLetter, candidates: mysteryPick.candidates.length }
                      : null
                  }
                  onCancelPick={() => setPickNumber(null)}
                />
                )}
  
              </>
            )}
  
            {/* Le bloc-notes : les idées viennent avant les définitions, et rarement en une fois */}
            <div className="rounded-[20px] border-[1.5px] border-trait p-5">
              <label htmlFor="notes" className="flex items-center gap-2 text-[17px] font-bold">
                <NotebookPen className="size-4" aria-hidden />
                Brouillon · notes personnelles
              </label>
              <textarea
                id="notes"
                rows={5}
                maxLength={5000}
                placeholder="Idées, mots à caser, thème, où tu en es…"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                onBlur={flush}
                className="mt-3 w-full resize-y rounded-[14px] bg-sauge p-3 text-[16px]"
              />
              <p className="mt-1 text-sm text-attenue">Gardé avec la grille, rien que pour toi.</p>
            </div>
          </div>
        </div>
      </div>

      {/* Sans compte : l'invitation au moment d'imprimer, qui laisse imprimer quand même */}
      <Dialog open={pdfInvite !== null} onOpenChange={(open) => !open && setPdfInvite(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-[26px] font-extrabold tracking-[-0.01em]">Garde ta grille partout</DialogTitle>
            <DialogDescription className="text-[16px]">
              Elle est déjà gardée sur cet appareil, compte ou pas. Avec un compte gratuit, en plus :
            </DialogDescription>
          </DialogHeader>
          <ul className="space-y-2.5 text-[16px]">
            {AVANTAGES_COMPTE.map((avantage) => (
              <li key={avantage} className="flex gap-3">
                <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-sauge" aria-hidden>
                  <Check className="size-3.5" />
                </span>
                {avantage}
              </li>
            ))}
          </ul>
          <div className="mt-2 flex flex-col gap-2">
            <Button asChild size="lg">
              <AuthLink page="/register">Créer mon compte</AuthLink>
            </Button>
            <Button type="button" size="lg" variant="secondary" onClick={() => pdfInvite !== null && requestPdf(pdfInvite, true)}>
              Continuer sans compte
            </Button>
            <p className="mt-1 text-center text-sm text-attenue">
              Déjà un compte ? <AuthLink page="/login" className="font-semibold text-encre underline underline-offset-4">Se connecter</AuthLink>
            </p>
          </div>
        </DialogContent>
      </Dialog>

      {/* Exporter une grille inachevée reste possible : on prévient, on ne bloque pas */}
      <Dialog open={pendingPdf !== null} onOpenChange={(open) => !open && setPendingPdf(null)}>
        <DialogContent
          onCloseAutoFocus={(event) => {
            if (!writeAfterDialog.current) return;
            writeAfterDialog.current = false;
            event.preventDefault();
            inputRef.current?.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>
              {missing > 0 || unfinished.length > 0
                ? "La grille n'est pas finie"
                : tooLong.length > 1 ? "Des définitions débordent" : "Une définition déborde"}
            </DialogTitle>
            <DialogDescription>
              {missing > 0 &&
                `${missing} définition${missing > 1 ? "s" : ""} sur ${clues.length} ${
                  missing > 1 ? "restent" : "reste"
                } à écrire : ${
                  isCrossword
                    ? `${missing > 1 ? "elles seront remplacées" : "elle sera remplacée"} par « … »`
                    : missing > 1 ? "leurs cases seront vides" : "sa case sera vide"
                } sur le PDF.`}
              {missing > 0 && unfinished.length > 0 && " "}
              {unfinished.length > 0 &&
                `${unfinished.length} mot${unfinished.length > 1 ? "s ont" : " a"} encore des cases sans lettre.`}
              {(missing > 0 || unfinished.length > 0) && tooLong.length > 0 && " "}
              {tooLong.length > 0 &&
                `${tooLong.length > 1 ? `${tooLong.length} définitions sont trop longues` : "Une définition est trop longue"} pour sa case (${tooLong
                  .slice(0, 4)
                  .map((clue) => clue.text)
                  .join(", ")}${tooLong.length > 4 ? "…" : ""}) : ${
                  tooLong.length > 1 ? "elles seront coupées" : "elle sera coupée"
                } sur le PDF.`}
            </DialogDescription>
            {/* Mots croisés : les mots à définir, nommés, pour aller les écrire (choix de l'auteur du 08/12/2026) */}
            {isCrossword && withoutDefinition.length > 0 && (
              <p aria-label="Mots sans définition" className="text-sm text-muted-foreground">
                {withoutDefinition
                  .slice(0, 8)
                  .map((entry) => `${entry.text} (${whereIs(entry)})`)
                  .join(", ")}
                {withoutDefinition.length > 8 && `, et ${withoutDefinition.length - 8} autres`}
              </p>
            )}
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                const withSolution = pendingPdf ?? false;
                setPendingPdf(null);
                void downloadPdf(withSolution);
              }}
            >
              Exporter quand même
            </Button>
            {missing > 0 ? (
              <Button onClick={goToMissing}>Compléter les définitions</Button>
            ) : unfinished.length === 0 ? (
              <Button onClick={goToTooLong}>{tooLong.length > 1 ? "Les raccourcir" : "La raccourcir"}</Button>
            ) : (
              <Button
                onClick={() => {
                  setPendingPdf(null);
                  setMode("lettres");
                }}
              >
                Compléter les mots
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </main>
  );
}
