"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/auth-context";
import { apiFetch } from "@/lib/api-client";

/**
 * Réglages avancés de la génération : pour l'auteur, connecté à un compte administrateur (`flask admin grant`), et
 * pour tous en local (GENERATION_ADVANCED=1). C'est l'API qui décide (`/api/grids/reglages-avances`) et qui refuse le
 * champ `advanced` à tout autre visiteur.
 */
export function useAccesAvance(): { actif: boolean; maxBudget: number | null } {
  const { isAuthenticated } = useAuth();
  const [acces, setAcces] = useState<{ actif: boolean; maxBudget: number | null }>({ actif: false, maxBudget: null });
  useEffect(() => {
    let cancelled = false;
    apiFetch("/api/grids/reglages-avances")
      .then((data: { advanced?: boolean; max_budget_s?: number | null }) => {
        if (!cancelled) setAcces({ actif: data.advanced === true, maxBudget: data.max_budget_s ?? null });
      })
      .catch(() => { if (!cancelled) setAcces({ actif: false, maxBudget: null }); });
    return () => { cancelled = true; };
  }, [isAuthenticated]);
  return acces;
}

const STORAGE_KEY = "reglages-avances";

/** Tout en texte, comme les champs : vide = le réglage habituel du site. */
export type Reglages = {
  time_budget_s: string;
  patience_s: string;
  quality: "" | "best" | "first";
  geometry: "sur_mesure" | "catalogue";
  frequency_mode: "" | "none" | "exact" | "band" | "known" | "tiebreak";
  use_global: boolean;
  seed: string;
  repair: string;
  match_geometry: boolean;
  match_lengths: string;
  climb_share: string;
  max_candidates: string;
};

const DEFAUTS: Reglages = {
  time_budget_s: "",
  patience_s: "",
  quality: "",
  geometry: "sur_mesure",
  frequency_mode: "",
  use_global: true,
  seed: "",
  repair: "",
  match_geometry: false,
  match_lengths: "",
  climb_share: "",
  max_candidates: "",
};

const nombre = (value: string) => (value.trim() === "" ? undefined : Number(value.replace(",", ".")));

/** Les champs numériques du panneau et leur nom à l'écran. */
const NOMBRES = {
  time_budget_s: "Temps maximal",
  patience_s: "Patience",
  seed: "Seed",
  repair: "Cases ajoutables",
  climb_share: "Part des montées",
  max_candidates: "Candidats par emplacement",
  match_lengths: "Longueurs de tes mots",
} as const;

/** Une saisie qui n'est pas un nombre (« 30s », « trente ») : sans ce contrôle, elle partirait vide, sans un mot. */
const illisible = (value: string) => value.trim() !== "" && !Number.isFinite(nombre(value));

/** Les champs numériques mal saisis, par leur nom à l'écran : la génération ne part pas tant qu'il en reste. */
export function reglagesIllisibles(reglages: Reglages): string[] {
  return (Object.keys(NOMBRES) as (keyof typeof NOMBRES)[])
    .filter((key) => illisible(reglages[key]))
    .map((key) => NOMBRES[key]);
}

/** Ce que les réglages ajoutent au corps de `/api/grids/generate` (le reste du corps ne change pas). */
export function corpsAvance(reglages: Reglages, ecartes: string[] = []): Record<string, unknown> {
  const advanced = Object.fromEntries(
    Object.entries({
      time_budget_s: nombre(reglages.time_budget_s),
      patience_s: nombre(reglages.patience_s),
      repair: nombre(reglages.repair),
      match_geometry: reglages.match_geometry || undefined,
      match_lengths: nombre(reglages.match_lengths),
      climb_share: nombre(reglages.climb_share),
      max_candidates: nombre(reglages.max_candidates),
      excluded_words: ecartes.length > 0 ? ecartes : undefined,
    }).filter(([, value]) => value !== undefined),
  );
  const seed = nombre(reglages.seed);
  return {
    geometry: reglages.geometry,
    use_global: reglages.use_global,
    ...(reglages.quality ? { quality: reglages.quality } : {}),
    ...(reglages.frequency_mode ? { frequency_mode: reglages.frequency_mode } : {}),
    ...(seed !== undefined ? { seed } : {}),
    advanced,
  };
}

/** Les réglages, gardés d'une visite à l'autre dans le navigateur. */
export function useReglages() {
  const [reglages, setReglages] = useState<Reglages>(DEFAUTS);
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored) setReglages({ ...DEFAUTS, ...JSON.parse(stored) });
    } catch {
      // Réglages illisibles : ceux par défaut
    }
  }, []);
  const change = (next: Reglages) => {
    setReglages(next);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  };
  return [reglages, change, () => change(DEFAUTS)] as const;
}

function Champ({ label, aide, children }: { label: string; aide?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-[15px] font-semibold">{label}</span>
      {children}
      {aide && <span className="mt-1 block text-sm text-attenue">{aide}</span>}
    </label>
  );
}

const selectClass = "mt-1 h-10 w-full rounded-md border bg-background px-3 text-[15px]";

export function ReglagesAvances({
  value,
  onChange,
  onReset,
  disabled,
  maxBudget,
}: {
  value: Reglages;
  onChange: (next: Reglages) => void;
  onReset: () => void;
  disabled?: boolean;
  /** Le temps maximal accordé par l'API (secondes). */
  maxBudget: number | null;
}) {
  const set = <K extends keyof Reglages>(key: K, next: Reglages[K]) => onChange({ ...value, [key]: next });
  const texte = (key: keyof typeof NOMBRES, placeholder: string) => {
    const faux = illisible(value[key]);
    return (
      <>
        <Input
          inputMode="decimal"
          value={value[key]}
          placeholder={placeholder}
          disabled={disabled}
          onChange={(event) => set(key, event.target.value)}
          aria-invalid={faux || undefined}
          className="mt-1"
        />
        {faux && <span className="mt-1 block text-sm font-semibold text-destructive">Un nombre, par exemple {placeholder === "auto" || placeholder === "aléatoire" ? "10" : placeholder}.</span>}
      </>
    );
  };

  return (
    <details className="rounded-[20px] bg-background p-4">
      <summary className="cursor-pointer text-[17px] font-bold">Réglages avancés</summary>
      <div className="mt-4 space-y-4">
        <p className="text-sm text-attenue">
          Champ vide : le réglage habituel du site. Pour qu&apos;un temps long serve vraiment, mets la patience à 0
          (sinon le moteur rend la grille dès qu&apos;elle ne s&apos;améliore plus). Pour rendre un mot obligatoire ou
          souhaité, bascule-le dans la liste « Tes mots ».
        </p>
        <div className="grid grid-cols-2 gap-3">
          <Champ label="Temps maximal (s)" aide={`1 à ${maxBudget ?? 3600}. Site : 5 s.`}>{texte("time_budget_s", "5")}</Champ>
          <Champ label="Patience (s)" aide="0 : tout le temps.">{texte("patience_s", "auto")}</Champ>
          <Champ label="Qualité">
            <select className={selectClass} value={value.quality} disabled={disabled}
              onChange={(event) => set("quality", event.target.value as Reglages["quality"])}>
              <option value="">Réglage du site</option>
              <option value="best">Meilleure grille</option>
              <option value="first">Première trouvée</option>
            </select>
          </Champ>
          <Champ label="Géométrie">
            <select className={selectClass} value={value.geometry} disabled={disabled}
              onChange={(event) => set("geometry", event.target.value as Reglages["geometry"])}>
              <option value="sur_mesure">Sur mesure</option>
              <option value="catalogue">Catalogue</option>
            </select>
          </Champ>
          <Champ label="Fréquence des mots">
            <select className={selectClass} value={value.frequency_mode} disabled={disabled}
              onChange={(event) => set("frequency_mode", event.target.value as Reglages["frequency_mode"])}>
              <option value="">Réglage du moteur</option>
              <option value="none">Aucune</option>
              <option value="exact">Exacte</option>
              <option value="band">Par paliers</option>
              <option value="known">Mots connus</option>
              <option value="tiebreak">Départage</option>
            </select>
          </Champ>
          <Champ label="Seed" aide="Vide : tirage au hasard.">{texte("seed", "aléatoire")}</Champ>
          <Champ label="Cases ajoutables" aide="Sur mesure (moteur : 3).">{texte("repair", "3")}</Champ>
          <Champ label="Part des montées" aide="0 à 1 (moteur : 0,5).">{texte("climb_share", "0.5")}</Champ>
          <Champ label="Candidats par emplacement">{texte("max_candidates", "auto")}</Champ>
          <Champ label="Longueurs de tes mots" aide="0 à 1, sur mesure.">{texte("match_lengths", "0")}</Champ>
        </div>
        <label className="flex items-center gap-3 text-[15px]">
          <input type="checkbox" className="size-5 accent-foreground" checked={value.match_geometry} disabled={disabled}
            onChange={(event) => set("match_geometry", event.target.checked)} />
          Géométrie choisie pour tes mots
        </label>
        <label className="flex items-center gap-3 text-[15px]">
          <input type="checkbox" className="size-5 accent-foreground" checked={!value.use_global} disabled={disabled}
            onChange={(event) => set("use_global", !event.target.checked)} />
          Seulement mes mots (sans le lexique commun)
        </label>
        <button type="button" onClick={onReset} disabled={disabled} className="text-sm underline underline-offset-4">
          Revenir aux réglages du site
        </button>
      </div>
    </details>
  );
}

const ECARTES_KEY = "mots-ecartes";

/**
 * Les mots écartés des prochaines grilles (accès VIP) : ni retirés du dictionnaire ni signalés, seulement plus
 * proposés par le moteur, jusqu'à ce que l'auteur les réautorise. Gardés dans le navigateur, à part des réglages :
 * « Revenir aux réglages du site » ne les efface pas.
 */
export function useMotsEcartes() {
  const [ecartes, setEcartes] = useState<string[]>([]);
  useEffect(() => {
    try {
      const stored = JSON.parse(window.localStorage.getItem(ECARTES_KEY) ?? "[]");
      if (Array.isArray(stored)) setEcartes(stored.filter((mot): mot is string => typeof mot === "string"));
    } catch {
      // Liste illisible : aucune
    }
  }, []);
  const change = (next: string[]) => {
    setEcartes(next);
    window.localStorage.setItem(ECARTES_KEY, JSON.stringify(next));
  };
  return {
    ecartes,
    ecarter: (mot: string) => {
      const upper = mot.toUpperCase();
      if (!ecartes.includes(upper)) change([...ecartes, upper].sort((a, b) => a.localeCompare(b, "fr")));
    },
    reautoriser: (mot: string) => change(ecartes.filter((ecarte) => ecarte !== mot)),
    toutReautoriser: () => change([]),
  };
}

/** La liste des mots écartés, chacun avec sa croix pour le réautoriser. */
export function MotsEcartes({ ecartes, onReautoriser, onToutReautoriser, disabled }: {
  ecartes: string[];
  onReautoriser: (mot: string) => void;
  onToutReautoriser: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="rounded-[20px] bg-background p-4">
      <h3 className="text-[17px] font-bold">
        Mots écartés <span className="font-normal text-attenue">· {ecartes.length}</span>
      </h3>
      {ecartes.length === 0 ? (
        <p className="mt-2 text-sm text-attenue">
          Aucun. Sous une grille, la croix à côté d&apos;un mot l&apos;écarte des prochaines générations, sans le retirer
          du dictionnaire.
        </p>
      ) : (
        <>
          <ul className="mt-3 flex flex-wrap gap-2">
            {ecartes.map((mot) => (
              <li key={mot} className="flex items-center gap-1 rounded-full border border-trait py-1 pl-3 pr-1">
                <span className="font-grille text-[15px] font-bold tracking-[0.06em]">{mot}</span>
                <button type="button" onClick={() => onReautoriser(mot)} disabled={disabled}
                  aria-label={`Réautoriser ${mot}`} title="Réautoriser"
                  className="rounded-full p-1 hover:bg-muted">
                  <X className="size-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={onToutReautoriser} disabled={disabled}
            className="mt-3 text-sm underline underline-offset-4">
            Tout réautoriser
          </button>
        </>
      )}
    </div>
  );
}
