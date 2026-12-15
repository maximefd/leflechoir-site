/**
 * Le site servi par ce build : son nom public, son adresse, sa langue et ses contacts (ADR 0017).
 *
 * Terminator est le nom du moteur ; les visiteurs ne voient que le nom du site. Un export statique par site :
 * `NEXT_PUBLIC_SITE` choisit l'entrée au build (défaut : le site français) ; une entrée inconnue fait échouer
 * le build. `NEXT_PUBLIC_SITE_URL` remplace l'adresse, pour une préversion ou le développement.
 */
export type SiteConfig = {
  /** Nom public, dans les titres, l'en-tête, le pied de page et les pages légales */
  name: string;
  /** Le nom après « de » et après « à », contraction comprise : jamais « de Le Fléchoir » */
  nameAfterDe: string;
  nameAfterA: string;
  /** Accroche du titre de l'accueil et des partages */
  tagline: string;
  description: string;
  /** Hôte canonique, sans barre finale */
  url: string;
  lang: string;
  /** Langue et pays des aperçus de partage (Open Graph) */
  locale: string;
  contactEmail: string;
  securityEmail: string;
  /** Le connecteur MCP de l'API ouverte (ADR 0032), le même pour toutes les langues */
  connectorUrl: string;
  /** L'API ouverte (ADR 0032), sans barre finale : une adresse internationale, la langue en paramètre */
  apiUrl: string;
  /** Le prénom qui signe le merci de la languette « un mot à l'auteur » (choix de l'auteur du 10/12/2026) */
  authorFirstName: string;
};

export const SITES = {
  fr: {
    name: "Le Fléchoir",
    nameAfterDe: "du Fléchoir",
    nameAfterA: "au Fléchoir",
    tagline: "créer des mots fléchés de pro, simplement",
    description:
      "Crée tes mots fléchés : trouve le mot qui manque par motif (P??LE), ou laisse le moteur remplir une grille entière, puis écris les définitions et exporte en PDF.",
    url: "https://leflechoir.fr",
    lang: "fr",
    locale: "fr_FR",
    contactEmail: "contact@leflechoir.fr",
    securityEmail: "securite@leflechoir.fr",
    connectorUrl: "https://mcp.leflechoir.fr/mcp",
    apiUrl: "https://api.leflechoir.fr",
    authorFirstName: "Maxime",
  },
} satisfies Record<string, SiteConfig>;

export type SiteKey = keyof typeof SITES;

export function isSiteKey(key: string): key is SiteKey {
  return Object.prototype.hasOwnProperty.call(SITES, key);
}

function resolveSite(): SiteConfig {
  const key = process.env.NEXT_PUBLIC_SITE || "fr";
  if (!isSiteKey(key)) {
    throw new Error(`NEXT_PUBLIC_SITE inconnu : « ${key} ». Sites connus : ${Object.keys(SITES).join(", ")}.`);
  }
  const url = (process.env.NEXT_PUBLIC_SITE_URL || SITES[key].url).replace(/\/+$/, "");
  return { ...SITES[key], url };
}

export const site: SiteConfig = resolveSite();
