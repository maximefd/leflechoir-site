import { apiFetch } from "@/lib/api-client";
import type { GridData } from "@/components/grid/grid-display";
import { draftPayload, updateDraft } from "@/lib/draft-grid";

/**
 * D'où vient la grille de l'éditeur, et où partent ses modifications : une grille conservée (l'API la garde), ou le
 * brouillon sans compte (le navigateur la garde, l'API calcule ; ADR 0038). L'éditeur ne voit que cette interface.
 *
 * - `edit` : lettres, cases définitions, aperçu (`preview`), mot mystère — la réponse de `PATCH /api/grids/<id>` ;
 * - `suggest` : les mots d'un emplacement — la réponse de `POST /api/grids/<id>/suggestions`.
 */
export type GridSource = {
  kind: "saved" | "draft";
  /** Identifie la grille pour les états qui ne se rejouent qu'une fois par grille (tutoriel, lecture des notes). */
  key: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  edit: (body: Record<string, unknown>) => Promise<any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  suggest: (body: Record<string, unknown>) => Promise<any>;
};

export function savedGridSource(gridId: number): GridSource {
  return {
    kind: "saved",
    key: `grille-${gridId}`,
    edit: (body) => apiFetch(`/api/grids/${gridId}`, { method: "PATCH", body }),
    suggest: (body) => apiFetch(`/api/grids/${gridId}/suggestions`, { method: "POST", body }),
  };
}

/**
 * Le brouillon : chaque modification part avec la grille courante, et la grille recalculée la remplace, en mémoire et
 * dans le navigateur. `current` est lue au moment de l'envoi : l'éditeur envoie ses écritures l'une après l'autre.
 */
export function draftSource(initial: GridData, id?: string): GridSource {
  let current = initial;
  return {
    kind: "draft",
    key: `brouillon-${id ?? ""}`,
    edit: async (body) => {
      const result = await apiFetch("/api/drafts/edit", { method: "POST", body: { ...body, grid: draftPayload(current) } });
      if (result?.grid) {
        current = result.grid as GridData;
        updateDraft(id, { grid: current });
      }
      return result;
    },
    suggest: (body) => apiFetch("/api/drafts/suggestions", { method: "POST", body: { ...body, grid: draftPayload(current) } }),
  };
}
