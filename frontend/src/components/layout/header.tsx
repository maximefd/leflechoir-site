"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/auth-context";
import { site } from "@/config/site";
import { ACCUEIL, RUBRIQUES, rubriqueActive } from "@/components/layout/rubriques";
import { AuthLink } from "@/components/auth/auth-link";
import { LogoMark } from "@/components/brand/logo";
import { apiFetch } from "@/lib/api-client";
import { listDrafts, draftHasWork } from "@/lib/draft-grid";
import { loadLastGrid } from "@/lib/last-grid";
import { cn } from "@/lib/utils";

/**
 * L'en-tête, d'après la charte B7 (validée le 10/12/2026, écrans « En-tête et pied » du canevas).
 * Ordinateur : le logo, les rubriques (Accueil, Créer, Jouer, Articles ; l'onglet actif porte le filet jaune), puis à
 * droite « Créer une grille » en version légère et le bouton « Compte » sur fond sauge, qui ouvre une carte douce.
 * Téléphone : le logo et le bouton du compte (silhouette, ou l'initiale), et dessous Créer, Jouer et Articles, jamais
 * cachés ni répétés dans le menu ; ouvert, le bouton devient une pilule avec une croix. Sur téléphone, l'en-tête ne colle
 * pas : clavier ouvert, il prendrait un tiers de ce qui reste à l'écran pour jouer ou écrire dans une grille.
 */
export function Header() {
  const pathname = usePathname();
  const active = rubriqueActive(pathname);

  const onglet = (href: string) =>
    cn("py-1.5 whitespace-nowrap no-underline hover:underline underline-offset-8", active === href && "onglet-actif hover:no-underline");

  return (
    <header className="relative z-50 w-full border-b-2 border-sauge bg-background md:sticky md:top-0">
      {/* Ordinateur : 76 px de haut plus le filet de 2 px (4,875 rem), sous lesquels collent les bandeaux des grilles à jouer */}
      <div className="mx-auto flex max-w-[1200px] items-center gap-x-11 px-4 pt-3 md:h-[76px] md:px-10 md:pt-0">
        <Link href="/" data-testid="logo-link" className="flex shrink-0 items-center gap-2.5 no-underline">
          <LogoMark size={36} />
          <span className="text-[21px] font-extrabold tracking-[-0.02em] whitespace-nowrap md:text-2xl">{site.name}</span>
        </Link>

        <nav aria-label="Rubriques" className="hidden gap-7 text-[17px] font-semibold md:flex">
          {[ACCUEIL, ...RUBRIQUES].map((rubrique) => (
            <Link key={rubrique.href} href={rubrique.href} aria-current={active === rubrique.href ? "page" : undefined} className={onglet(rubrique.href)}>
              {rubrique.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          <Link
            href="/creer"
            className="hidden min-h-11 items-center gap-2.5 pr-2 pl-1 text-[17px] font-semibold whitespace-nowrap no-underline hover:underline md:inline-flex"
          >
            <span aria-hidden className="inline-flex size-[30px] shrink-0 items-center justify-center rounded-full bg-jaune">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <path d="M7 2v10M2 7h10" />
              </svg>
            </span>
            Créer une grille
          </Link>
          <MenuCompte />
        </div>
      </div>

      {/* Téléphone : Créer, Jouer et Articles sous le logo ; l'accueil passe par le logo */}
      <nav aria-label="Rubriques" className="flex gap-[22px] px-4 pb-1.5 text-[17px] font-semibold md:hidden">
        {RUBRIQUES.map((rubrique) => (
          <Link
            key={rubrique.href}
            href={rubrique.href}
            aria-current={active === rubrique.href ? "page" : undefined}
            className={cn("py-2.5 whitespace-nowrap no-underline", active === rubrique.href && "onglet-actif")}
          >
            {rubrique.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}

type Compte = { email: string; grids: number };

/** Les grilles gardées sur cet appareil, sans compte : les brouillons commencés et la dernière grille générée */
function grillesSurCetAppareil(): number {
  try {
    return listDrafts().filter(draftHasWork).length + (loadLastGrid() ? 1 : 0);
  } catch {
    return 0;
  }
}

function pluriel(n: number, mot: string) {
  return `${n} ${mot}${n > 1 ? "s" : ""}`;
}

/**
 * Le bouton du compte et sa carte douce (coins de 20 px, ombre légère, aucun trait).
 * Visiteur : silhouette et « Compte » ; la carte donne Mes grilles (gardées sur cet appareil), Se connecter et Créer un
 * compte. Connecté : l'initiale ; une seule entrée qui ouvre Mon compte, puis Mes grilles au même niveau que les autres
 * choix, Mes dictionnaires et Se déconnecter.
 */
function MenuCompte() {
  const { isAuthenticated, logout } = useAuth();
  const pathname = usePathname();
  const [ouvert, setOuvert] = useState(false);
  const [surAppareil, setSurAppareil] = useState(0);
  const boite = useRef<HTMLDivElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);

  const compte = useQuery<Compte>({
    queryKey: ["account"],
    queryFn: () => apiFetch("/api/users/me"),
    enabled: isAuthenticated,
    staleTime: 60_000,
  });

  // Une page change : le menu se referme
  useEffect(() => setOuvert(false), [pathname]);

  useEffect(() => {
    if (!ouvert) return;
    if (!isAuthenticated) setSurAppareil(grillesSurCetAppareil());
    const dehors = (event: PointerEvent) => {
      if (boite.current && !boite.current.contains(event.target as Node)) setOuvert(false);
    };
    const touche = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOuvert(false);
        bouton.current?.focus();
      }
    };
    document.addEventListener("pointerdown", dehors);
    document.addEventListener("keydown", touche);
    return () => {
      document.removeEventListener("pointerdown", dehors);
      document.removeEventListener("keydown", touche);
    };
  }, [ouvert, isAuthenticated]);

  const initiale = compte.data?.email?.charAt(0).toUpperCase() ?? "";
  const fermer = () => setOuvert(false);
  const entree = "flex items-baseline justify-between gap-2.5 rounded-xl px-3 py-[11px] text-base font-medium no-underline hover:bg-sauge";
  const detail = "text-sm font-normal text-attenue";

  const pastille = (taille: string) => (
    <span aria-hidden className={cn("inline-flex shrink-0 items-center justify-center rounded-full bg-jaune font-extrabold", taille)}>
      {initiale}
    </span>
  );
  const silhouette = (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <circle cx="9" cy="6" r="3.2" />
      <path d="M2.5 16c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5" />
    </svg>
  );
  const croix = (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" />
    </svg>
  );
  const chevron = (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden className={cn("transition-transform", !ouvert && "rotate-180")}>
      <path d="M2.5 7.5L6 4l3.5 3.5" />
    </svg>
  );

  const libelle = isAuthenticated
    ? ouvert
      ? "Fermer le menu du compte"
      : "Mon compte et mes grilles"
    : ouvert
      ? "Fermer le menu"
      : "Mes grilles et connexion";

  return (
    <div ref={boite} className="relative">
      <button
        ref={bouton}
        type="button"
        aria-haspopup="menu"
        aria-expanded={ouvert}
        aria-label={libelle}
        data-testid="menu-compte"
        data-connecte={isAuthenticated ? "oui" : "non"}
        onClick={() => setOuvert((valeur) => !valeur)}
        className={cn(
          "inline-flex min-h-11 items-center gap-2 rounded-full text-[17px] font-semibold whitespace-nowrap",
          // Téléphone : un rond de 44 px (silhouette sur sauge, ou l'initiale sur jaune) ; ouvert, une pilule avec une croix
          isAuthenticated && !ouvert ? "max-md:bg-transparent" : "",
          "bg-sauge",
          ouvert ? "pr-[13px] pl-1 md:px-3.5" : "max-md:size-11 max-md:justify-center md:px-3.5",
          isAuthenticated && "md:pl-[7px]",
        )}
      >
        {isAuthenticated ? (
          <>
            <span className="md:hidden">{pastille(ouvert ? "size-9 text-lg" : "size-10 text-[19px]")}</span>
            <span className="hidden md:inline">{pastille("size-[30px] text-[15px]")}</span>
            <span className="hidden md:inline">Mon compte</span>
          </>
        ) : (
          <>
            <span className={cn("inline-flex items-center justify-center", ouvert && "size-9")}>{silhouette}</span>
            <span className="hidden md:inline">Compte</span>
          </>
        )}
        <span className={cn("hidden md:inline")}>{chevron}</span>
        {ouvert && <span className="md:hidden">{croix}</span>}
      </button>

      {ouvert && (
        <div
          role="menu"
          aria-label={isAuthenticated ? "Mon compte" : "Mes grilles et connexion"}
          className="absolute top-[calc(100%+60px)] right-0 z-50 md:top-[calc(100%+8px)] flex w-[300px] flex-col rounded-[20px] bg-background p-2 text-left shadow-[0_1px_3px_rgba(23,21,15,0.08),0_16px_40px_rgba(23,21,15,0.14)] md:w-[280px]"
        >
          {isAuthenticated ? (
            <>
              <Link role="menuitem" href="/account" onClick={fermer} className="flex items-center gap-3 rounded-[14px] px-3 py-2.5 no-underline hover:bg-sauge">
                {pastille("size-9 text-lg")}
                <span className="flex min-w-0 flex-1 flex-col leading-tight">
                  <strong className="text-[17px] font-bold">Mon compte</strong>
                  <span className="truncate text-sm text-attenue">{compte.data?.email ?? ""}</span>
                </span>
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="var(--attenue)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M5 2.5L9.5 7 5 11.5" />
                </svg>
              </Link>
              <span aria-hidden className="mx-3 my-1.5 border-t border-sauge" />
              <Link role="menuitem" href="/grids" onClick={fermer} className={entree}>
                Mes grilles
                {compte.data && <span className={detail}>{pluriel(compte.data.grids, "grille")}</span>}
              </Link>
              <Link role="menuitem" href="/dictionaries" onClick={fermer} className={entree}>
                Mes dictionnaires
              </Link>
              <span aria-hidden className="mx-3 my-1.5 border-t border-sauge" />
              <button
                role="menuitem"
                type="button"
                data-testid="logout-button"
                onClick={() => {
                  fermer();
                  logout();
                }}
                className={cn(entree, "w-full text-left")}
              >
                Se déconnecter
              </button>
            </>
          ) : (
            <>
              <Link role="menuitem" href="/grids" onClick={fermer} className={entree}>
                Mes grilles
                {surAppareil > 0 && <span className={detail}>{surAppareil} sur cet appareil</span>}
              </Link>
              <span aria-hidden className="mx-3 my-1.5 border-t border-sauge" />
              <AuthLink role="menuitem" page="/login" onClick={fermer} className={entree} data-testid="login-button-link">
                Se connecter
              </AuthLink>
              <AuthLink role="menuitem" page="/register" onClick={fermer} className={entree}>
                Créer un compte<span className={detail}>gratuit</span>
              </AuthLink>
            </>
          )}
        </div>
      )}
    </div>
  );
}
