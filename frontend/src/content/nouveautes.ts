/**
 * « Quoi de neuf ? » (lot 6, maquette V-Nouveautes, choix de l'auteur du 10/12/2026) : la trace datée des mises à
 * jour, écrite par l'auteur à la première personne. Trois étiquettes : Nouveau (jaune), Article (sauge), Corrigé
 * (blanche cerclée). La plus récente d'abord. Une entrée au moins par mois, pour que les dates restent fraîches.
 *
 * Le nom du site n'est jamais écrit ici : il vient de la configuration (ADR 0017).
 */
export type Etiquette = "Nouveau" | "Article" | "Corrigé";

export type Nouveaute = {
  /** AAAA-MM-JJ */
  date: string;
  etiquette: Etiquette;
  texte: string;
  /** Un article, ou une page du site, où la nouvelle mène */
  lien?: { href: string; texte: string };
};

export const NOUVEAUTES: Nouveaute[] = [
  {
    // À dater du jour de la mise en ligne
    date: "2026-12-20",
    etiquette: "Nouveau",
    texte:
      "Tes grilles imprimées prennent des couleurs : six teintes au choix, en style « En couleurs » ou « Affiche », et tu vois la page entière avant de télécharger le PDF.",
    lien: { href: "/creer", texte: "Créer une grille" },
  },
  {
    // À dater du jour de la livraison de la grande mise à jour
    date: "2026-12-15",
    etiquette: "Nouveau",
    texte:
      "Le site fait peau neuve : Générer et l’éditeur ont été refaits, tu peux garder plusieurs grilles sans compte, et partager la tienne pour qu’un proche la joue en ligne.",
  },
  {
    date: "2026-11-24",
    etiquette: "Nouveau",
    texte: "Tu peux maintenant créer une grille avec ChatGPT, Claude ou Le Chat : l’assistant passe par le site pour la remplir.",
    lien: { href: "/mots-fleches-ia", texte: "Comment faire" },
  },
  {
    date: "2026-11-14",
    etiquette: "Article",
    texte: "J’ai demandé une grille à cinq assistants IA et vérifié chaque case. Tout est dans",
    lien: { href: "/articles/pourquoi-les-ia-ratent-leurs-mots-fleches", texte: "Pourquoi les IA ratent leurs mots fléchés" },
  },
  {
    date: "2026-10-07",
    etiquette: "Article",
    texte: "Mots fléchés, mots croisés, Schwedenrätsel : j’ai raconté le jeu tel qu’on le pratique ailleurs, dans",
    lien: { href: "/articles/mots-fleches-dans-le-monde", texte: "le jeu dans le monde" },
  },
];

/** Le point jaune près du lien du pied de page : une semaine après la dernière nouvelle */
export function nouveauteRecente(maintenant: Date): boolean {
  const derniere = NOUVEAUTES[0];
  if (!derniere) return false;
  const depuis = maintenant.getTime() - new Date(`${derniere.date}T00:00:00`).getTime();
  return depuis >= 0 && depuis < 7 * 24 * 3600 * 1000;
}
