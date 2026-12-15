import { ApiError, apiFetch } from "@/lib/api-client";
import { draftPayload, type DraftGrid } from "@/lib/draft-grid";

/** Les définitions écrites seulement : une case vidée ne part pas. */
const writtenOnly = (definitions: Record<string, string>) =>
  Object.fromEntries(Object.entries(definitions).filter(([, text]) => text.trim()));

/**
 * Range un brouillon de cet appareil dans « Mes grilles » (`POST /api/drafts/import`, ADR 0038). Un nom que l'API
 * refuse (caractère non permis) ne doit pas coûter la grille : elle en compose alors un.
 */
export async function importerBrouillon(draft: DraftGrid): Promise<{ id: number; name: string }> {
  const body = { grid: draftPayload(draft.grid), definitions: writtenOnly(draft.definitions), notes: draft.notes };
  const send = (withName: boolean) =>
    apiFetch("/api/drafts/import", { method: "POST", body: withName && draft.name ? { ...body, name: draft.name } : body });
  try {
    return await send(true);
  } catch (failure) {
    if (failure instanceof ApiError && failure.data.reason === "invalid_request" && draft.name) return send(false);
    throw failure;
  }
}
