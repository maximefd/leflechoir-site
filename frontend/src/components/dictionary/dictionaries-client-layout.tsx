"use client";

import { useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Check, ChevronRight, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AuthLink } from "@/components/auth/auth-link";
import { useAuth } from "@/contexts/auth-context";
import { site } from "@/config/site";
import {
  PAR_DEFAUT,
  activerDictionnaire,
  ajouterMot,
  creerDictionnaire,
  LETTRES_MAX_GRILLE,
  lettres,
  listerDictionnaires,
  listerMots,
  renommerDictionnaire,
  retirerMot,
  supprimerDictionnaire,
  type Dictionnaire,
} from "@/components/dictionary/api";

/**
 * « Mes dictionnaires » (maquette S-Dictionnaires, validée le 10/12/2026) : une page pédagogique quand elle est vide
 * (exemple, trois étapes, trois idées de sujets), des cartes ensuite, et une page par dictionnaire (`?id=3`).
 * Le dictionnaire « actif » n'apparaît plus : il n'était pas compris.
 */
export function DictionariesClientLayout() {
  const { isAuthenticated, isLoading } = useAuth();
  const id = Number(useSearchParams().get("id")) || null;

  return (
    <main className="mx-auto max-w-[1200px] px-5 pt-6 pb-10 md:px-10">
      {/* Tant que la session n'est pas relue, ni page ni invitation : les deux seraient fausses */}
      {isLoading ? (
        <p className="text-sm text-attenue">Chargement…</p>
      ) : !isAuthenticated ? (
        <SansCompte />
      ) : id ? (
        <PageDictionnaire id={id} />
      ) : (
        <ListeDictionnaires />
      )}
    </main>
  );
}

const titre = "text-[44px] font-extrabold leading-none tracking-[-0.03em] md:text-[64px]";
const chapo = "max-w-[60ch] text-[18px] text-attenue md:text-[20px]";
const lienFil = "underline underline-offset-4";
const motGrille = "font-grille font-bold uppercase tracking-[0.06em]";

function Fil({ children }: { children: ReactNode }) {
  return (
    <nav aria-label="Fil d’Ariane" className="text-[15px] text-attenue">
      <Link href="/creer" className={lienFil}>Créer</Link> / {children}
    </nav>
  );
}

function BoutonGenerer({ href, children, jaune }: { href: string; children: ReactNode; jaune: boolean }) {
  return (
    <Link
      href={href}
      className={`inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-[16px] font-semibold ${
        jaune ? "bg-jaune hover:bg-jaune-vif" : "border-[1.5px] border-encre hover:bg-sauge"
      }`}
    >
      {children} <ArrowRight className="size-4" aria-hidden />
    </Link>
  );
}

/** Créer un dictionnaire, ou renommer le « Dictionnaire par défaut » vide que le serveur donne à tout compte neuf */
function useCreer() {
  const router = useRouter();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ name, dictionnaires }: { name: string; dictionnaires: Dictionnaire[] }) => {
      const vide = dictionnaires.length === 1 && dictionnaires[0].name === PAR_DEFAUT && dictionnaires[0].word_count === 0;
      return vide ? renommerDictionnaire(dictionnaires[0].id, name) : creerDictionnaire(name);
    },
    onSuccess: async (dico) => {
      await queryClient.invalidateQueries({ queryKey: ["dictionaries"] });
      router.push(`/dictionaries?id=${dico.id}`);
    },
    onError: (error) => toast.error(error.message),
  });
}

const ETAPES: [string, string][] = [
  ["Je crée un dictionnaire", "Un nom, un sujet : la famille, le jardin, un voyage."],
  ["J’y mets mes mots", "Un mot à la fois, avec sa définition si tu veux : elle te sera proposée dans l’éditeur."],
  ["Je génère une grille avec", "Dans Générer, je le coche : ses mots prennent place s’ils rentrent."],
];

function Etapes() {
  return (
    <ol className="grid gap-8 md:grid-cols-3">
      {ETAPES.map(([quoi, comment], index) => (
        <li key={quoi}>
          <span className="grid size-10 place-items-center rounded-full bg-jaune text-[18px] font-bold" aria-hidden>
            {index + 1}
          </span>
          <h3 className="mt-4 text-[20px] font-bold">{quoi}</h3>
          <p className="mt-2 text-[16px] text-attenue">{comment}</p>
        </li>
      ))}
    </ol>
  );
}

/** Les idées de sujets (page vide) et, une fois le dictionnaire créé, ce qu'on peut y mettre */
const IDEES: { nom: string; texte: string; pistes: string[] }[] = [
  {
    nom: "Les prénoms de la famille",
    texte: "Les prénoms, les surnoms, le nom du chat : ceux qui feront sourire.",
    pistes: ["Les prénoms des enfants, des cousins", "Les surnoms qu’on ne dit qu’en famille", "Le nom du chat, du chien", "Le village des vacances"],
  },
  {
    nom: "Le jardin",
    texte: "Tes fleurs, tes outils, ce qui pousse au potager.",
    pistes: ["Les fleurs et les arbres que tu as plantés", "Tes outils, et leurs petits noms", "Ce qui pousse au potager", "Le chien qui creuse les massifs"],
  },
  {
    nom: "Notre voyage",
    texte: "Les villes, les plats, les mots rapportés de là-bas.",
    pistes: ["Les villes traversées", "Les plats goûtés là-bas", "Les mots appris sur place", "Ce qu’il y avait dans la valise"],
  },
];
const PISTES = ["Les mots de ton sujet qui te font sourire", "Des prénoms, des lieux, des surnoms", "Un mot qu’on n’attend pas dans une grille", "Une expression à toi, en plusieurs mots"];

function ListeDictionnaires() {
  const { data, error } = useQuery({ queryKey: ["dictionaries"], queryFn: listerDictionnaires });
  const creer = useCreer();
  const [nom, setNom] = useState("");
  const [ouvert, setOuvert] = useState(false);
  if (error) return <p role="alert" className="text-destructive">{error.message}</p>;
  if (!data) return <p className="text-sm text-attenue">Chargement…</p>;

  const vide = data.length === 1 && data[0].word_count === 0;
  const soumettre = (event: FormEvent) => {
    event.preventDefault();
    if (nom.trim()) creer.mutate({ name: nom.trim(), dictionnaires: data });
  };
  const champNom = (
    <form onSubmit={soumettre} className="mt-3 flex gap-2">
      <Input aria-label="Son nom" value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Bretagne, Prénoms…" maxLength={100} className="h-11 rounded-full bg-white" />
      <Button type="submit" size="lg" disabled={!nom.trim() || creer.isPending}>Créer</Button>
    </form>
  );

  if (vide) {
    return (
      <>
        <Fil>Mes dictionnaires</Fil>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
          <h1 className={titre}>Mes dictionnaires</h1>
          <BoutonGenerer href="/grid" jaune={false}>Générer une grille</BoutonGenerer>
        </div>
        <p className={`mt-5 ${chapo}`}>
          Mets de côté les mots de ton monde : les prénoms de la famille, le jardin, ton métier, un voyage.{" "}
          {site.name} les glisse dans les grilles qu’il génère pour toi, et la grille te ressemble vraiment.
        </p>

        <section aria-labelledby="exemple" className="mt-12 grid items-center gap-10 md:grid-cols-[1fr_1.2fr]">
          <div>
            <h2 id="exemple" className="text-[26px] font-extrabold leading-tight tracking-[-0.01em] md:text-[30px]">Une poignée de mots autour d’un même sujet</h2>
            <p className="mt-4 text-[17px]">C’est ça, un dictionnaire. Tu en fais autant que tu veux, et tu choisis à chaque grille lesquels utiliser.</p>
            <p className="mt-3 text-[17px] text-attenue">
              Les mots sont placés s’ils rentrent, sans jamais faire échouer la grille. Plus tu en mets, plus ils ont de chances d’y trouver leur place.
            </p>
          </div>
          <Exemple />
        </section>

        <section aria-labelledby="etapes" className="mt-14 border-t border-trait pt-10">
          <h2 id="etapes" className="mb-8 text-[28px] font-extrabold tracking-[-0.01em]">En trois étapes</h2>
          <Etapes />
        </section>

        <section aria-labelledby="idees" className="mt-14 border-t border-trait pt-10">
          <h2 id="idees" className="text-[28px] font-extrabold tracking-[-0.01em]">Trois idées de sujets</h2>
          <p className="mt-2 text-[17px] text-attenue">Un clic crée le dictionnaire avec ce nom. Il est vide : c’est toi qui y mets tes mots.</p>
          <ul className="mt-6 grid gap-4 md:grid-cols-3">
            {IDEES.map((idee) => (
              <li key={idee.nom} className="flex flex-col rounded-[22px] border-[1.5px] border-trait p-6">
                <span className="w-max rounded-full border border-dashed border-trait px-2 py-0.5 text-[13px] text-attenue">Vide, à remplir</span>
                <h3 className="mt-3 text-[22px] font-extrabold">{idee.nom}</h3>
                <p className="mt-2 flex-1 text-[16px] text-attenue">{idee.texte}</p>
                <Button
                  type="button"
                  variant="outline"
                  className="mt-4 w-max"
                  aria-label={`Créer « ${idee.nom} »`}
                  disabled={creer.isPending}
                  onClick={() => creer.mutate({ name: idee.nom, dictionnaires: data })}
                >
                  Créer celui-ci
                </Button>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[16px] text-attenue">Ou n’importe quel autre sujet : ton métier, ton club, un mariage, une passion.</p>
        </section>

        <section aria-labelledby="a-toi" className="mt-12 rounded-[28px] bg-sauge p-6 md:p-10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 id="a-toi" className="text-[28px] font-extrabold tracking-[-0.01em]">Ton sujet à toi ?</h2>
              <p className="mt-1 text-[16px] text-attenue">Un nom suffit pour commencer. Tes dictionnaires te suivent sur tous tes appareils.</p>
            </div>
            {!ouvert && (
              <Button type="button" size="lg" className="gap-3" onClick={() => setOuvert(true)}>
                <span className="grid size-6 place-items-center rounded-full bg-jaune text-encre" aria-hidden><Plus className="size-4" /></span>
                Ton premier dictionnaire
              </Button>
            )}
          </div>
          {ouvert && <div className="max-w-md">{champNom}</div>}
        </section>
      </>
    );
  }

  return (
    <>
      <Fil>Mes dictionnaires</Fil>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
        <h1 className={titre}>Mes dictionnaires</h1>
        <BoutonGenerer href="/grid" jaune>Générer une grille avec mes mots</BoutonGenerer>
      </div>
      <p className={`mt-5 ${chapo}`}>Les mots de ton monde, mis de côté par sujet. Coche-les dans Générer : ils prennent place dans ta grille.</p>

      <details className="group mt-5 w-max max-w-full">
        <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full bg-sauge px-4 py-2 text-[15px]">
          <span className="grid size-5 place-items-center rounded-full bg-white text-[12px] font-bold" aria-hidden>?</span>
          <span><strong>Comment ça marche</strong> : trois étapes, de tes mots à ta grille</span>
          <ChevronRight className="size-4 transition-transform group-open:rotate-90" aria-hidden />
        </summary>
        <div className="mt-6 max-w-[1100px]"><Etapes /></div>
      </details>

      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.map((dico) => (
          <li key={dico.id}>
            <Link href={`/dictionaries?id=${dico.id}`} className="flex h-full min-h-44 flex-col rounded-[22px] bg-sauge p-6 hover:ring-2 hover:ring-encre">
              <span className="text-[24px] font-extrabold leading-tight">{dico.name}</span>
              <span className="mt-2 text-[15px] text-attenue">{dico.word_count} mot{dico.word_count > 1 ? "s" : ""}</span>
              <span className={`mt-auto pt-6 text-[16px] ${motGrille}`}>
                {dico.apercu.length ? `${dico.apercu.join(" · ")}${dico.word_count > dico.apercu.length ? " …" : ""}` : <span className="font-sans normal-case tracking-normal text-attenue">Vide, à remplir</span>}
              </span>
            </Link>
          </li>
        ))}
        <li className="rounded-[22px] border-[1.5px] border-dashed border-trait p-6">
          <h2 className="flex items-center gap-3 text-[20px] font-bold">
            <span className="grid size-7 place-items-center rounded-full bg-jaune" aria-hidden><Plus className="size-4" /></span>
            Nouveau dictionnaire
          </h2>
          <p className="mt-4 text-[15px] font-semibold">Son nom</p>
          {champNom}
        </li>
      </ul>

      <section aria-labelledby="ou" className="mt-14 border-t border-trait pt-10">
        <h2 id="ou" className="text-[28px] font-extrabold tracking-[-0.01em]">Où reviennent tes mots</h2>
        <div className="mt-6 grid max-w-[760px] gap-8 md:grid-cols-2">
          <div>
            <h3 className="text-[20px] font-bold">Dans Générer</h3>
            <p className="mt-2 text-[16px] text-attenue">
              Coche un ou plusieurs dictionnaires. Leurs mots sont <strong className="text-encre">souhaités</strong> : placés s’ils trouvent leur place,
              sans jamais faire échouer la grille. Un mot indispensable se tape dans « Tes mots », en obligatoire.
            </p>
            <Link href="/grid" className="mt-3 inline-flex items-center gap-2 font-semibold underline underline-offset-4">Générer une grille <ArrowRight className="size-4" aria-hidden /></Link>
          </div>
          <div>
            <h3 className="text-[20px] font-bold">Dans l’éditeur</h3>
            <p className="mt-2 text-[16px] text-attenue">
              Quand un de tes mots arrive dans une grille, la définition que tu lui as donnée t’est proposée. Un mot que le site ne connaît pas
              encore se range ici d’un clic.
            </p>
            <Link href="/grids/new" className="mt-3 inline-flex items-center gap-2 font-semibold underline underline-offset-4">Créer à la main <ArrowRight className="size-4" aria-hidden /></Link>
          </div>
        </div>
      </section>
    </>
  );
}

/** L'exemple de la page vide : le dictionnaire « Famille » et ses mots croisés dans une grille */
function Exemple() {
  const rangee = (lettresRangee: string, debut: number) =>
    Array.from({ length: 8 }, (_, x) => {
      const lettre = x >= debut && x - debut < lettresRangee.length ? lettresRangee[x - debut] : "";
      return lettre;
    });
  const lignes = [rangee("", 0), rangee("PAPILOU", 1), rangee("     É", 1), rangee("     O", 1), rangee("ANNA", 4)];
  return (
    <figure className="rounded-[28px] bg-sauge p-6 md:p-8">
      <div className="flex flex-wrap items-center gap-6">
        <div className="rounded-[18px] bg-white p-4">
          <p className="font-bold">Famille</p>
          <p className="text-[13px] text-attenue">3 mots</p>
          <ul className={`mt-2 text-[16px] ${motGrille}`}>
            {["LÉON", "ANNA", "PAPILOU"].map((mot) => <li key={mot} className="border-b border-trait py-1.5">{mot}</li>)}
          </ul>
        </div>
        <ArrowRight className="size-7 shrink-0" aria-hidden />
        <div role="img" aria-label="Une grille où PAPILOU, LÉON et ANNA se croisent" className="grid w-max grid-cols-[repeat(8,26px)] gap-px border-2 border-encre bg-encre sm:grid-cols-[repeat(8,32px)]">
          {lignes.flatMap((ligne, y) =>
            ligne.map((lettre, x) => {
              const motif = lettre.trim();
              return (
                <span key={`${x}-${y}`} className={`grid size-[26px] place-items-center text-[14px] sm:size-[32px] sm:text-[16px] ${motGrille} ${motif ? "bg-jaune" : x === 0 || y === 0 ? "bg-case-def" : "bg-white"}`}>
                  {motif}
                </span>
              );
            }),
          )}
        </div>
      </div>
      <figcaption className="mt-5 text-[15px] text-attenue">Coché dans Générer, le dictionnaire « Famille » glisse ses mots dans la grille.</figcaption>
    </figure>
  );
}

const PAR_PAGE = 12;

function PageDictionnaire({ id }: { id: number }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: dictionnaires } = useQuery({ queryKey: ["dictionaries"], queryFn: listerDictionnaires });
  const { data: mots, error } = useQuery({ queryKey: ["words", id], queryFn: () => listerMots(id) });
  const [mot, setMot] = useState("");
  const [definition, setDefinition] = useState("");
  const [ordre, setOrdre] = useState<"recents" | "alpha">("recents");
  const [longueur, setLongueur] = useState("");
  const [tout, setTout] = useState(false);
  const [suppression, setSuppression] = useState(false);
  const champMot = useRef<HTMLInputElement>(null);
  const dico = dictionnaires?.find((d) => d.id === id);

  const rafraichir = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ["words", id] }),
    queryClient.invalidateQueries({ queryKey: ["dictionaries"] }),
  ]);
  const ajout = useMutation({
    mutationFn: () => ajouterMot(id, mot.trim(), definition.trim()),
    onSuccess: async (nouveau) => {
      // Un mot plus long que la plus grande grille est gardé (la recherche par motif s'en sert), mais on le dit
      if (lettres(nouveau.mot_affiche) > LETTRES_MAX_GRILLE) {
        toast.warning(
          `« ${nouveau.mot_affiche} » est dans « ${dico?.name ?? "ton dictionnaire"} », mais avec ${lettres(nouveau.mot_affiche)} lettres, il n'entre dans aucune grille (${LETTRES_MAX_GRILLE} cases au plus).`,
        );
      } else {
        toast.success(`« ${nouveau.mot_affiche} » est dans « ${dico?.name ?? "ton dictionnaire"} ».`);
      }
      setMot("");
      setDefinition("");
      await rafraichir();
      champMot.current?.focus();
    },
    onError: (e) => toast.error(e.message),
  });
  const retrait = useMutation({
    mutationFn: (motId: number) => retirerMot(id, motId),
    onSuccess: rafraichir,
    onError: (e) => toast.error(e.message),
  });
  const effacement = useMutation({
    mutationFn: async () => {
      await supprimerDictionnaire(id);
      // Le serveur garde un dictionnaire « actif » pour la recherche par motif : supprimer l'actif n'en laisse aucun,
      // et la recherche perdrait les mots personnels. Un autre prend le relais.
      const reste = (dictionnaires ?? []).filter((d) => d.id !== id);
      if (dico?.is_active && reste.length) await activerDictionnaire(reste[0].id).catch(() => undefined);
    },
    onSuccess: async () => {
      toast.success("Dictionnaire supprimé.");
      await queryClient.invalidateQueries({ queryKey: ["dictionaries"] });
      router.push("/dictionaries");
    },
    onError: (e) => toast.error(e.message),
  });

  const affiches = useMemo(() => {
    const n = Number(longueur);
    const liste = (mots ?? []).filter((m) => !n || lettres(m.mot_affiche) === n);
    return ordre === "alpha" ? [...liste].sort((a, b) => a.mot_affiche.localeCompare(b.mot_affiche, "fr")) : [...liste].sort((a, b) => b.id - a.id);
  }, [mots, ordre, longueur]);

  if (error) return <p role="alert" className="text-destructive">{error.message}</p>;
  if (!dictionnaires || !mots) return <p className="text-sm text-attenue">Chargement…</p>;
  if (!dico) {
    return (
      <p className="text-[17px]">
        Ce dictionnaire n’existe plus. <Link href="/dictionaries" className={lienFil}>Retour à Mes dictionnaires</Link>
      </p>
    );
  }

  const vide = mots.length === 0;
  const pistes = IDEES.find((idee) => idee.nom === dico.name)?.pistes ?? PISTES;
  const visibles = tout ? affiches : affiches.slice(0, PAR_PAGE);
  const soumettre = (event: FormEvent) => {
    event.preventDefault();
    if (mot.trim()) ajout.mutate();
  };

  return (
    <>
      <Fil>
        <Link href="/dictionaries" className={lienFil}>Mes dictionnaires</Link> / {dico.name}
      </Fil>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
        <h1 className={`${titre} break-words`}>{dico.name}</h1>
        {vide ? (
          <span className="inline-flex min-h-11 items-center rounded-full border-[1.5px] border-trait px-5 text-[16px] font-semibold text-attenue" aria-disabled>
            Générer une grille avec ces mots
          </span>
        ) : (
          <BoutonGenerer href={`/grid?dictionnaire=${dico.id}`} jaune>Générer une grille avec ces mots</BoutonGenerer>
        )}
      </div>
      {vide && <p className="mt-2 text-[17px] text-attenue">0 mot pour l’instant</p>}

      <div className="mt-8 grid items-start gap-10 lg:grid-cols-[minmax(0,26rem)_1fr]">
        <div>
          <form onSubmit={soumettre} className="rounded-[24px] bg-sauge p-6">
            <h2 className="text-[22px] font-bold">{vide ? "Ton premier mot" : "Ajouter un mot"}</h2>
            <label htmlFor="dico-mot" className="mt-4 block text-[15px] font-semibold">Le mot</label>
            <Input
              id="dico-mot"
              ref={champMot}
              value={mot}
              onChange={(e) => setMot(e.target.value)}
              placeholder={vide ? "Par exemple : HORTENSIA" : "Un mot ou une expression"}
              maxLength={50}
              className="mt-1.5 h-12 bg-white"
              required
            />
            <label htmlFor="dico-definition" className="mt-4 block text-[15px] font-semibold">
              Sa définition <span className="font-normal text-attenue">(facultatif)</span>
            </label>
            <Input
              id="dico-definition"
              value={definition}
              onChange={(e) => setDefinition(e.target.value)}
              placeholder="Telle qu’elle irait dans la case"
              maxLength={200}
              className="mt-1.5 h-12 bg-white"
            />
            <Button type="submit" size="lg" className="mt-4 w-full" disabled={!mot.trim() || ajout.isPending}>
              {ajout.isPending ? "Ajout…" : "Ajouter le mot"}
            </Button>
          </form>
          <button type="button" onClick={() => setSuppression(true)} className="mt-5 inline-flex items-center gap-2 px-2 text-[15px] text-attenue hover:text-encre">
            <Trash2 className="size-4" aria-hidden /> Supprimer ce dictionnaire
          </button>
        </div>

        {vide ? (
          <section aria-labelledby="pas-encore">
            <h2 id="pas-encore" className="border-b-2 border-encre pb-4 text-[22px] font-bold">Pas encore de mot</h2>
            <h3 className="mt-6 text-[16px] font-bold">Des idées pour ce dictionnaire</h3>
            <ul className="mt-2">
              {pistes.map((piste) => (
                <li key={piste} className="flex items-center gap-3 border-b border-trait py-2.5 text-[16px]">
                  <span className="size-1.5 rounded-full bg-jaune-vif" aria-hidden /> {piste}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[15px] text-attenue">
              Dès le premier mot, « Générer une grille avec ces mots » s’allume. Plus il y en a, plus ta grille te ressemble.
            </p>
          </section>
        ) : (
          <section aria-labelledby="les-mots">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-encre pb-4">
              <h2 id="les-mots" className="text-[24px] font-extrabold">{mots.length} mot{mots.length > 1 ? "s" : ""}</h2>
              <div className="flex flex-wrap items-center gap-3">
                <div role="radiogroup" aria-label="Ordre des mots" className="flex rounded-full bg-sauge p-1">
                  {([["recents", "Plus récents"], ["alpha", "De A à Z"]] as const).map(([valeur, libelle]) => (
                    <button
                      key={valeur}
                      type="button"
                      role="radio"
                      aria-checked={ordre === valeur}
                      onClick={() => setOrdre(valeur)}
                      className={`rounded-full px-4 py-1.5 text-[14px] font-semibold ${ordre === valeur ? "bg-encre text-white" : ""}`}
                    >
                      {libelle}
                    </button>
                  ))}
                </div>
                <label className="flex items-center gap-2 text-[15px] font-semibold">
                  Longueur
                  <Input
                    type="number"
                    min={2}
                    max={50}
                    value={longueur}
                    onChange={(e) => setLongueur(e.target.value)}
                    placeholder="toutes"
                    className="h-10 w-24 rounded-full bg-white text-center"
                  />
                </label>
              </div>
            </div>
            {affiches.length === 0 ? (
              <p className="py-6 text-[16px] text-attenue">Aucun mot de {longueur} lettres dans ce dictionnaire.</p>
            ) : (
              <ul>
                {visibles.map((m) => (
                  <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-b border-trait py-4 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_auto_auto]">
                    <span className={`text-[18px] ${motGrille}`}>{m.mot_affiche}</span>
                    <span className={`col-span-2 row-start-2 text-[16px] sm:col-span-1 sm:row-start-auto ${m.definition ? "" : "text-attenue"}`}>
                      {m.definition || "Pas de définition"}
                    </span>
                    {lettres(m.mot_affiche) > LETTRES_MAX_GRILLE ? (
                      <span className="col-span-2 row-start-3 text-[14px] text-[#b45309] sm:col-span-1 sm:row-start-auto">
                        {lettres(m.mot_affiche)} lettres : trop long pour une grille
                      </span>
                    ) : (
                      <span className="hidden text-[14px] text-attenue sm:block">{lettres(m.mot_affiche)} lettres</span>
                    )}
                    <button
                      type="button"
                      aria-label={`Retirer ${m.mot_affiche}`}
                      title="Retirer ce mot"
                      disabled={retrait.isPending}
                      onClick={() => retrait.mutate(m.id)}
                      className="col-start-2 row-start-1 grid size-9 place-items-center rounded-full hover:bg-sauge sm:col-start-auto sm:row-start-auto"
                    >
                      <X className="size-4" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {!tout && affiches.length > PAR_PAGE && (
              <div className="mt-6 text-center">
                <Button type="button" variant="outline" size="lg" onClick={() => setTout(true)}>
                  Voir les {affiches.length - PAR_PAGE} autres mots
                </Button>
              </div>
            )}
          </section>
        )}
      </div>

      <Dialog open={suppression} onOpenChange={setSuppression}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Supprimer « {dico.name} » ?</DialogTitle>
            <DialogDescription>
              {mots.length ? `Ses ${mots.length} mot${mots.length > 1 ? "s" : ""} seront effacés avec lui. ` : ""}
              C’est définitif : {site.name} ne garde pas de copie.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setSuppression(false)}>Annuler</Button>
            <Button variant="destructive" disabled={effacement.isPending} onClick={() => effacement.mutate()}>
              {effacement.isPending ? "Suppression…" : "Supprimer définitivement"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Sans compte : l'usage d'abord, puis le compte. Générer marche sans compte. */
function SansCompte() {
  return (
    <>
      <Fil>Mes dictionnaires</Fil>
      <div className="mt-2 grid items-start gap-10 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <h1 className={titre}>Mes dictionnaires</h1>
          <p className={`mt-6 ${chapo} text-encre`}>
            Mets de côté les mots de ton monde (la famille, le jardin, un voyage) pour les retrouver dans tes grilles.
            Les dictionnaires demandent un compte gratuit :
          </p>
          <ul className="mt-4 space-y-2 text-[17px]">
            {["ils te suivent sur tous tes appareils ;", "leurs mots reviennent dans Générer et dans l’éditeur."].map((avantage) => (
              <li key={avantage} className="flex items-center gap-3">
                <span className="grid size-6 place-items-center rounded-full bg-jaune" aria-hidden><Check className="size-3.5" /></span>
                {avantage}
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild size="lg"><AuthLink page="/register">Créer un compte</AuthLink></Button>
            <Button asChild size="lg" variant="outline"><AuthLink page="/login">Se connecter</AuthLink></Button>
          </div>
          <p className="mt-4 text-[15px] text-attenue">Générer une grille et chercher un mot marchent sans compte.</p>
        </div>
        <figure aria-label="Exemple : un dictionnaire « Musique »" className="rounded-[28px] bg-sauge p-7 lg:mt-12">
          <p className="text-[22px] font-bold">Musique</p>
          <p className="text-[14px] text-attenue">18 mots</p>
          <ul className="mt-3">
            {[["SOLFÈGE", "L’alphabet du musicien"], ["TEMPO", "Il donne la cadence"], ["VALSE", "Elle tourne à trois temps"]].map(([m, d]) => (
              <li key={m} className="flex gap-3 border-b border-trait py-2.5">
                <span className={`text-[17px] ${motGrille}`}>{m}</span>
                <span className="text-[15px] text-attenue">{d}</span>
              </li>
            ))}
          </ul>
        </figure>
      </div>
    </>
  );
}
