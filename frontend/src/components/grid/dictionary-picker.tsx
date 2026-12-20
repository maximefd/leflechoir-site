"use client";

import { useQuery } from "@tanstack/react-query";
import { Toggle } from "@/components/ui/toggle";
import { apiFetch } from "@/lib/api-client";
import { useAuth } from "@/contexts/auth-context";
import Link from "next/link";
import { site } from "@/config/site";
import { AuthLink } from "@/components/auth/auth-link";

type Dictionary = { id: number; name: string; is_active: boolean; word_count?: number };

/** L'API en accepte dix au plus (ADR 0007) : autant le dire avant qu'elle refuse. */
const MAX_DICTIONARIES = 10;

type DictionaryPickerProps = {
  selected: number[];
  onChange: (ids: number[]) => void;
  disabled?: boolean;
  /** Réglages avancés (l'auteur, ou le local) : pas de plafond, l'API non plus. */
  illimite?: boolean;
};

export function DictionaryPicker({ selected, onChange, disabled, illimite = false }: DictionaryPickerProps) {
  const max = illimite ? Infinity : MAX_DICTIONARIES;
  const { isAuthenticated } = useAuth();
  const { data: all, isLoading, error } = useQuery<Dictionary[], Error>({
    queryKey: ["dictionaries"],
    queryFn: () => apiFetch("/api/dictionaries"),
    enabled: isAuthenticated,
  });

  if (!isAuthenticated) {
    return (
      <p className="text-sm text-muted-foreground">
        <AuthLink page="/login" className="underline underline-offset-2">Connecte-toi</AuthLink> pour puiser dans tes
        dictionnaires personnels, les mêmes que dans la recherche par motif.
      </p>
    );
  }

  if (isLoading) return <p className="text-sm text-muted-foreground">Chargement de tes dictionnaires…</p>;
  if (error) return <p className="text-sm text-destructive">{error.message}</p>;
  // Un dictionnaire vide n'apporte rien à la grille : le « Dictionnaire par défaut » d'un compte neuf ne se propose pas
  // (tests de la recette, 15/12/2026)
  const dictionaries = all?.filter((dictionary) => (dictionary.word_count ?? 1) > 0 || selected.includes(dictionary.id));
  if (!dictionaries?.length) {
    return (
      <p className="text-sm text-muted-foreground">
        Tu n&apos;as pas encore de mots à toi.{" "}
        <Link href="/dictionaries" className="underline underline-offset-2">Crée un dictionnaire</Link> : prénoms,
        jardin, métier… {site.name} les glissera dans tes grilles.
      </p>
    );
  }

  const toggle = (id: number) =>
    onChange(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id]);

  return (
    <div className="space-y-2">
      {/*
        Tous les dictionnaires se cochent, aucun n'entre de lui-même — pas même l'actif
        ([ADR 0011](docs/adr/0011-dictionnaires-choisis.md)). L'actif sert à la recherche par motif ;
        rien ne dit que la grille du jour doit hériter de ce qu'on y range.
      */}
      <div className="flex flex-wrap gap-2">
        {dictionaries.map((dictionary) => (
          <Toggle
            key={dictionary.id}
            variant="outline"
            pressed={selected.includes(dictionary.id)}
            onPressedChange={() => toggle(dictionary.id)}
            disabled={disabled || (!selected.includes(dictionary.id) && selected.length >= max)}
            aria-label={`Utiliser le dictionnaire ${dictionary.name}`}
            // Coché = sauge et bord encre (charte B7) : le gris du réglage par défaut ne se distingue pas d'un bouton inactif
            className="data-[state=on]:border-encre data-[state=on]:bg-sauge data-[state=on]:font-semibold data-[state=on]:text-encre"
          >
            {dictionary.name}
          </Toggle>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        {selected.length === 0
          ? "Aucun dictionnaire coché : la grille n'utilisera que tes mots saisis et le lexique commun."
          : "Leurs mots sont placés s'ils rentrent, sans jamais faire échouer la grille."}{" "}
        {selected.length >= max && `Maximum de ${MAX_DICTIONARIES} atteint.`}
      </p>
    </div>
  );
}
