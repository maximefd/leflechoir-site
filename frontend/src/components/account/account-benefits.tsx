"use client";

import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { AuthLink } from "@/components/auth/auth-link";
import { AVANTAGES_COMPTE } from "@/content/compte";

/** Sur Chercher un mot, ce que le compte y change : les mots de ses dictionnaires d'abord. */
const FOCUS = {
  search: {
    title: "Avec un compte gratuit, tes mots d'abord",
    items: [
      "Les mots de tes dictionnaires apparaissent en premier dans les résultats, marqués « Personnel »",
      "Des dictionnaires par thème : prénoms, lieux, mots de famille…",
      "Les mêmes mots peuvent être placés dans tes grilles à la génération",
    ],
  },
} as const;

/**
 * Ce que le compte gratuit apporte, montré seulement à qui n'est pas connecté (charte B7 : carte sauge, coches
 * rondes). Sans `page`, la liste commune (content/compte.ts) ; avec, ce que le compte change sur la page.
 * Ses liens ramènent à la page courante, telle qu'elle est au moment du clic (AuthLink).
 */
export function AccountBenefits({
  page,
  className = "",
}: {
  page?: keyof typeof FOCUS;
  className?: string;
}) {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading || isAuthenticated) return null;

  const title = page ? FOCUS[page].title : "Avec un compte gratuit, en plus";
  const items = page ? FOCUS[page].items : AVANTAGES_COMPTE;

  return (
    <aside aria-label="Ce que le compte apporte" className={`rounded-[22px] bg-sauge p-6 ${className}`}>
      <p className="text-[20px] font-bold">{title}</p>
      <ul className="mt-3 space-y-2.5 text-[15px]">
        {items.map((item) => (
          <li key={item} className="flex gap-3">
            <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-background" aria-hidden>
              <Check className="size-3.5" />
            </span>
            {item}
          </li>
        ))}
      </ul>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button asChild size="sm">
          <AuthLink page="/register">Créer un compte gratuit</AuthLink>
        </Button>
        <Button asChild size="sm" variant="outline">
          <AuthLink page="/login">Se connecter</AuthLink>
        </Button>
      </div>
    </aside>
  );
}
