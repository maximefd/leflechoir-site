"use client";

import { useEffect, useState } from "react";
import { MessageCircleHeart, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api-client";
import { site } from "@/config/site";

/** Les écrans où la languette sort (jamais sur Créer), chacun avec ses mots (maquette V-Humain, 10/12/2026 ; « Quoi de
 * neuf ? » et « Qui fait le site » ajoutés par l'auteur le 14/12, où elle sort à chaque visite). */
export type Ecran = "accueil" | "generer" | "jouer" | "articles" | "quoi-de-neuf" | "a-propos";

const TEXTES: Record<Ecran, { titre: string; accroche: string; texte: string; bouton: string; choix?: string[] }> = {
  accueil: {
    titre: "Bienvenue !",
    accroche: `Une petite suggestion pour l’auteur ${site.nameAfterDe} ?`,
    texte: "Je fais ce site seul. Si tu passes un bon moment, dis-le-moi, ça me fait toujours plaisir.",
    bouton: "Je passe un bon moment",
  },
  generer: {
    titre: "Ta grille est prête.",
    accroche: "Es-tu satisfait de la génération ?",
    texte: "Je fais ce site seul, et je lis chaque mot.",
    bouton: "Je suis content de ma grille",
  },
  jouer: {
    titre: "Bravo !",
    accroche: "Elle t’a plu ?",
    texte: "Je lis tout.",
    bouton: "Envoyer à l’auteur",
    choix: ["Trop facile", "Trop dur"],
  },
  articles: {
    titre: "Bonne lecture",
    accroche: "Un petit mot pour l’auteur des articles ?",
    texte: "Une idée, un sujet, une remarque : je lis tout.",
    bouton: "Envoyer à l’auteur",
  },
  "quoi-de-neuf": {
    titre: "Une idée pour la suite ?",
    accroche: "Dis-moi ce qui te manque.",
    texte: "Je fais ce site seul, et la prochaine nouveauté vient souvent d’un mot comme le tien.",
    bouton: "Envoyer à l’auteur",
  },
  "a-propos": {
    titre: "Enchanté !",
    accroche: "Un petit mot pour l’auteur ?",
    texte: "Une idée, une remarque, un merci : je lis tout.",
    bouton: "Envoyer à l’auteur",
  },
};

type Etat = "cachee" | "fermee" | "petite" | "ouverte" | "merci";

const LIBELLES: Record<Ecran, string> = {
  accueil: "Accueil",
  generer: "Générer",
  jouer: "Jouer",
  articles: "Articles",
  "quoi-de-neuf": "Quoi de neuf ?",
  "a-propos": "Qui fait le site",
};
/** Fermée d'un ×, elle ne revient plus ; envoyée, elle s'en va pour le reste de la visite */
const FERMEE = "terminator:languette-fermee";
const ENVOYEE = "terminator:languette-envoyee";
/** Au bout de ce temps sans geste, la phrase rentre : il ne reste qu'un petit onglet */
const RENTRE_MS = 6000;

/**
 * « Un mot à l'auteur » (lot 6, ADR 0042) : une languette sauge au bord droit, pour qu'on sache qu'une personne fait
 * le site et qu'on peut lui écrire. Quatre états : fermée (avec sa phrase), faite petite, ouverte, merci. Le mot part
 * comme un message du formulaire de contact (motif `mot`), sans cookie ni adresse IP.
 */
/**
 * `toujours` : elle sort à chaque visite de la page, même fermée d'un × ou après un mot déjà envoyé (et ce × ne la
 * fait pas disparaître des autres écrans).
 */
export function Languette({
  ecran,
  visible: visibleDemande = true,
  toujours = false,
  finDeLecture = false,
}: {
  ecran: Ecran;
  visible?: boolean;
  toujours?: boolean;
  /** Elle n'attend pas l'arrivée : elle sort quand on arrive au bas de la page (un article lu, choix de l'auteur du 15/12) */
  finDeLecture?: boolean;
}) {
  const [lu, setLu] = useState(!finDeLecture);
  useEffect(() => {
    if (!finDeLecture) return;
    const verifier = () => {
      if (window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 600) setLu(true);
    };
    window.addEventListener("scroll", verifier, { passive: true });
    return () => window.removeEventListener("scroll", verifier);
  }, [finDeLecture]);
  const visible = visibleDemande && lu;
  const [etat, setEtat] = useState<Etat>("cachee");
  const [choix, setChoix] = useState<string | null>(null);
  const [mot, setMot] = useState("");
  const [envoi, setEnvoi] = useState(false);
  /** Le temps de la glissade de sortie : l'état suivant n'arrive qu'une fois la languette repartie */
  const [sortie, setSortie] = useState(false);
  const t = TEXTES[ecran];

  useEffect(() => {
    if (!visible) return;
    // Un navigateur piloté (tests de bout en bout) ne la voit pas, sauf demandée par `?languette` : collée au bord,
    // elle couvrirait les boutons que les parcours cliquent
    if (navigator.webdriver && !new URLSearchParams(window.location.search).has("languette")) return;
    try {
      if (!toujours && (localStorage.getItem(FERMEE) || sessionStorage.getItem(ENVOYEE))) return;
    } catch {
      // Stockage refusé : elle sort quand même, et se fermera pour la page
    }
    setEtat("fermee");
    const timer = setTimeout(() => setEtat((e) => (e === "fermee" ? "petite" : e)), RENTRE_MS);
    return () => clearTimeout(timer);
  }, [visible, toujours]);

  if (etat === "cachee" || !visible) return null;

  /** Referme en douceur (180 ms, rien si l'on a demandé moins d'animations), puis passe à l'état suivant */
  const partir = (suite: Etat) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setEtat(suite);
      return;
    }
    setSortie(true);
    setTimeout(() => {
      setSortie(false);
      setEtat(suite);
    }, 180);
  };

  const fermer = () => {
    try {
      if (!toujours) localStorage.setItem(FERMEE, "1");
    } catch {
      // Rien à garder : elle reste fermée le temps de la page
    }
    partir("cachee");
  };

  const envoyer = async () => {
    setEnvoi(true);
    const message = [LIBELLES[ecran], choix ?? t.bouton, mot.trim()].filter(Boolean).join(" · ");
    try {
      await apiFetch("/api/contact", { method: "POST", body: { reason: "mot", message } });
    } catch {
      // Un mot gentil perdu ne vaut pas un message d'erreur : le merci reste vrai pour qui l'a écrit
    }
    try {
      sessionStorage.setItem(ENVOYEE, "1");
    } catch {
      // Sans stockage, elle ne reviendra simplement pas sur cette page
    }
    setEnvoi(false);
    setEtat("merci");
    setTimeout(() => partir("cachee"), 5000);
  };

  if (etat === "ouverte" || etat === "merci") {
    return (
      <aside
        aria-label="Un mot à l’auteur"
        className={`${sortie ? "languette-sortie" : "languette-entree"} fixed bottom-4 right-4 z-40 w-[min(22rem,calc(100vw-2rem))] rounded-[20px] border-[1.5px] border-encre bg-white p-5 shadow-[0_12px_40px_rgba(23,21,15,0.18)] md:bottom-auto md:top-1/2 md:-translate-y-1/2`}
      >
        <button type="button" aria-label="Fermer" onClick={() => partir(etat === "merci" ? "cachee" : "petite")} className="absolute right-3 top-3 text-attenue hover:text-foreground">
          <X className="size-4" />
        </button>
        {etat === "merci" ? (
          <div role="status" className="space-y-2 pr-4">
            <p className="text-[17px] font-bold">Merci, ça me fait vraiment plaisir !</p>
            <p className="text-sm text-attenue">
              {site.authorFirstName}, auteur {site.nameAfterDe}
            </p>
          </div>
        ) : (
          <form
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              void envoyer();
            }}
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-attenue">Un mot à l’auteur</p>
            <p className="text-[17px] font-bold">
              {t.titre} <span className="font-normal">{t.accroche}</span>
            </p>
            <p className="text-sm text-attenue">{t.texte}</p>
            {t.choix && (
              <div className="flex flex-wrap gap-2" role="group" aria-label="Ton avis">
                {t.choix.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={choix === c}
                    onClick={() => setChoix((x) => (x === c ? null : c))}
                    className={`h-8 rounded-full border-[1.5px] px-3 text-sm font-semibold ${choix === c ? "border-encre bg-jaune" : "border-trait hover:border-encre"}`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            )}
            <label className="block text-sm font-medium">
              Un mot en plus ? <span className="font-normal text-attenue">(facultatif)</span>
              <textarea
                value={mot}
                onChange={(event) => setMot(event.target.value)}
                maxLength={1500}
                rows={3}
                className="mt-1 w-full resize-none rounded-[14px] bg-sauge p-3 text-[16px]"
              />
            </label>
            <Button type="submit" disabled={envoi} className="w-full">
              {t.bouton}
            </Button>
          </form>
        )}
      </aside>
    );
  }

  // Fermée (avec sa phrase) ou faite petite : un onglet collé au bord droit
  return (
    <div className={`${sortie ? "languette-sortie" : "languette-entree"} fixed right-0 top-1/2 z-40 flex -translate-y-1/2 items-center`}>
      <button
        type="button"
        onClick={() => partir("ouverte")}
        aria-label={`Un mot à l’auteur : ${t.titre} ${t.accroche}`}
        className="flex items-center gap-2 rounded-l-[16px] bg-sauge py-3 pl-3 pr-3 text-left text-sm shadow-[0_6px_24px_rgba(23,21,15,0.12)] hover:bg-[#dbe6d5]"
      >
        <MessageCircleHeart className="size-5 shrink-0" aria-hidden />
        {etat === "fermee" && (
          <span className="max-w-[13rem]">
            <strong>{t.titre}</strong> {t.accroche}
          </span>
        )}
      </button>
      {etat === "fermee" && (
        <button type="button" aria-label="Ne plus afficher" onClick={fermer} className="absolute -left-2 -top-2 grid size-5 place-items-center rounded-full border border-trait bg-white text-attenue hover:text-foreground">
          <X className="size-3" />
        </button>
      )}
    </div>
  );
}
