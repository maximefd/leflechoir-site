"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { GridPlayer } from "@/components/grid/grid-player";
import { linkClass } from "@/components/legal/section";
import { apiFetch, hasSession } from "@/lib/api-client";
import { decodeGrid, fragmentParams, GridLinkError, GRILLE_LINK_KEY, missingClues, savedGridOf, specOf, type GridFile } from "@/lib/grille-api";
import { withNext } from "@/lib/next-path";

const KEY = GRILLE_LINK_KEY;

const LANGUES: Record<string, string> = { fr: "français", de: "allemand", en: "anglais" };

const NAVIGATEUR_ANCIEN = "Ton navigateur est trop ancien pour ouvrir ce lien. Mets-le à jour, ou ouvre le lien dans un autre navigateur.";

type State = { status: "loading" } | { status: "empty" } | { status: "error"; message: string }
  | { status: "ready"; grid: GridFile; play: boolean };

function readHash(): string {
  const hash = window.location.hash;
  try {
    if (hash.includes("g=")) {
      sessionStorage.setItem(KEY, hash);
      return hash;
    }
    return sessionStorage.getItem(KEY) ?? "";
  } catch {
    return hash;
  }
}

/**
 * Une grille de l'API ouverte (ADR 0032), lue dans son lien : rien n'est stocké chez nous. On la joue avec le lecteur
 * de la grille du jour, on l'imprime, ou on l'enregistre dans son compte pour la retoucher (« Mes grilles »).
 */
export function GrillePartagee() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState<number | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    setConnected(hasSession());
    const params = fragmentParams(readHash());
    const data = params.get("g");
    if (!data) {
      setState({ status: "empty" });
      return;
    }
    decodeGrid(data)
      .then((grid) => setState({ status: "ready", grid, play: params.get("mode") === "jouer" }))
      .catch((error: unknown) => setState({
        status: "error",
        message: error instanceof GridLinkError
          ? "Ce lien est abîmé ou incomplet : la grille ne se lit pas."
          : NAVIGATEUR_ANCIEN,
      }));
  }, []);

  if (state.status === "loading") {
    return <p className="flex items-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Lecture de la grille…</p>;
  }
  if (state.status === "empty" || state.status === "error") {
    return (
      <div className="space-y-3" data-testid="grille-absente">
        <p>{state.status === "error" ? state.message : "Ce lien ne contient pas de grille."}</p>
        {!(state.status === "error" && state.message === NAVIGATEUR_ANCIEN) && (
          <p className="text-muted-foreground">
            Demande à l&apos;assistant de te redonner le lien en entier, ou{" "}
            <Link href="/grid" className={linkClass}>crée ta propre grille</Link>.
          </p>
        )}
      </div>
    );
  }

  const { grid } = state;
  const missing = missingClues(grid);
  // Partagée depuis l'éditeur (lot 5) : chaque mot vient de l'auteur, sans IA ni moteur (audit sécurité du 15/12/2026)
  const faiteALaMain = grid.words.length > 0 && grid.words.every((word) => word.source === "auteur");
  const foreign = grid.lang !== "fr" ? LANGUES[grid.lang] ?? grid.lang : null;

  const save = async () => {
    setSaving(true);
    try {
      const { payload, definitions } = savedGridOf(grid);
      const created = await apiFetch("/api/grids", { method: "POST", body: { grid: payload } });
      if (Object.keys(definitions).length) {
        await apiFetch(`/api/grids/${created.id}`, { method: "PATCH", body: { definitions } });
      }
      setSavedId(created.id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "La grille n'a pas pu être enregistrée.");
    } finally {
      setSaving(false);
    }
  };

  // Jamais le fragment dans `?next=` : il deviendrait une requête, et la grille partirait au serveur avec le nom de son
  // auteur (audit des scripts, 09/11/2026). Elle attend dans l'onglet (`sessionStorage`) le retour de la connexion.
  const here = "/grille";

  return (
    <div className="space-y-6">
      {grid.author && (
        <p className="text-lg font-medium" data-testid="auteur">Une grille de {grid.author.slice(0, 60)}</p>
      )}
      <p className="text-muted-foreground">
        {grid.rows[0].length} × {grid.rows.length} cases, {grid.words.length} mots
        {grid.mystery ? `, un mot mystère en ${grid.mystery.word.replace(/ /g, "").length} lettres` : ""}
        {foreign ? ` — grille en ${foreign}` : ""}.
      </p>

      {missing > 0 ? (
        <div className="rounded-lg border p-4" data-testid="definitions-manquantes">
          <p>
            {missing === 1 ? "Un mot n'a" : `${missing} mots n'ont`} pas encore de définition : la grille ne se joue
            pas encore.
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Enregistre-la dans ton compte pour écrire ce qui manque, ou demande à l&apos;assistant de les écrire.
          </p>
        </div>
      ) : (
        <GridPlayer spec={specOf(grid)} title="Ta grille de mots fléchés" />
      )}

      <section className="rounded-lg border p-4" aria-labelledby="garder">
        <h2 id="garder" className="font-semibold">La garder, la retoucher</h2>
        {savedId !== null ? (
          <Button asChild className="mt-3">
            <Link href={`/grids/edit?id=${savedId}`}>
              Ouvrir dans l&apos;éditeur <ArrowRight className="ml-1 h-4 w-4" />
            </Link>
          </Button>
        ) : connected ? (
          <Button onClick={save} disabled={saving} className="mt-3" data-testid="enregistrer-grille">
            {saving ? "Enregistrement…" : "Enregistrer dans mes grilles"}
          </Button>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            Ce lien suffit pour la rejouer ou l&apos;imprimer : rien n&apos;est gardé chez nous.{" "}
            <Link href={withNext("/register", here)} className={linkClass}>Crée un compte</Link>{" "}
            (ou <Link href={withNext("/login", here)} className={linkClass}>connecte-toi</Link>) pour
            l&apos;enregistrer et retoucher ses définitions.
          </p>
        )}
      </section>

      {/* Le texte vient de qui a créé la grille, et la grille ne nous parvient pas (avis juridique du 09/11/2026) :
          on le dit, et on dit à qui s'adresser */}
      <p className="text-xs text-muted-foreground" data-testid="grille-tiers">
        Cette grille et ses définitions ont été écrites par{" "}
        {grid.author ? grid.author.slice(0, 60) : "la personne qui te l'a envoyée"}
        {faiteALaMain ? ", pas par nous." : ", avec l'aide d'une IA et de notre moteur."} Elle voyage entière dans son lien, que ton navigateur ne nous
        envoie pas : nous ne la recevons pas et ne pouvons pas la retirer. Si elle te paraît illicite, adresse-toi à la
        personne qui te l&apos;a envoyée.
      </p>

      <p className="text-sm text-muted-foreground">
        Envie de la tienne ? <Link href="/grid" className={linkClass}>Crée une grille autour de tes mots</Link>.
      </p>
    </div>
  );
}
