"use client";

import { useState } from "react";
import { Check, Flag, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api-client";

type Source = "search" | "search_empty" | "grid" | "editor" | "editor_unknown" | "mots";

/**
 * Suggérer un mot en un clic (roadmap 1e) : le signaler (à retirer du lexique) ou le proposer (à y ajouter).
 * Rien ne change dans le lexique : l'auteur relit chaque suggestion. Avec ou sans compte, sans limite.
 */
export function SuggestWord({ word, kind, source }: { word: string; kind: "remove" | "add"; source: Source }) {
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");

  const send = async () => {
    setState("sending");
    try {
      await apiFetch("/api/suggestions", { method: "POST", body: { kind, word, source } });
      setState("done");
      toast.success(kind === "remove"
        ? `Signalé, merci. Je relis ${word} avant de le retirer du lexique.`
        : `« ${word} » proposé, merci : il sera relu avant d'être ajouté.`);
    } catch (error) {
      setState("idle");
      toast.error(error instanceof Error ? error.message : "La suggestion n'a pas pu partir.");
    }
  };

  if (kind === "remove") {
    // Maquette V-Signaler (choix B, 10/12/2026) : le drapeau seul, et l'infobulle « Signaler un mot »
    const label = state === "done" ? `${word} est signalé` : `Signaler un mot : ${word}`;
    return (
      <Button type="button" variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-muted-foreground hover:text-foreground"
        disabled={state !== "idle"} onClick={send} aria-label={label} title={state === "done" ? "Signalé, merci" : "Signaler un mot"}>
        {state === "sending" ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
          : state === "done" ? <Check className="h-3.5 w-3.5 text-emerald-600" />
          : <Flag className="h-3.5 w-3.5" />}
      </Button>
    );
  }

  return (
    <Button type="button" variant="outline" size="sm" disabled={state !== "idle"} onClick={send}>
      {state === "sending" ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
        : state === "done" ? <Check className="mr-1 h-3.5 w-3.5 text-emerald-600" />
        : <Plus className="mr-1 h-3.5 w-3.5" />}
      {state === "done" ? "Proposé, merci" : source === "search_empty" ? "Ce mot manque ? Propose-le" : "Proposer"}
    </Button>
  );
}
