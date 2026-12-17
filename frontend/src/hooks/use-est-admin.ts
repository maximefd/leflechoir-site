"use client";

import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/auth-context";
import { apiFetch } from "@/lib/api-client";

/**
 * L'administrateur est-il connecté ? `GET /api/admin/moi` répond 200 à lui seul, 404 à tout autre (backend/admin.py).
 * Demandé seulement si une session existe : un visiteur ne fait aucun appel. Sert à ouvrir à l'auteur les grilles
 * du jour avant leur parution (ADR 0026).
 */
export function useEstAdmin(): { estAdmin: boolean; enCours: boolean } {
  const { isAuthenticated, isLoading } = useAuth();
  const query = useQuery({
    queryKey: ["admin-moi"],
    enabled: isAuthenticated,
    retry: false,
    staleTime: Infinity,
    queryFn: async () => {
      // /api/admin répond 404 à un jeton expiré, jamais 401 : une lecture ordinaire renouvelle d'abord la session
      await apiFetch("/api/users/me");
      await apiFetch("/api/admin/moi");
      return true;
    },
  });
  return {
    estAdmin: query.data === true,
    enCours: isLoading || (isAuthenticated && query.isPending),
  };
}
