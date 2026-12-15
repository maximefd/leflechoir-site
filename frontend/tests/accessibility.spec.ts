import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/**
 * Contrôle d'accessibilité automatique (#25).
 *
 * axe ne juge que ce qui se vérifie par le code : contraste, intitulés, rôles, ordre des titres,
 * repères de page. Il ne dit pas si un écran est compréhensible — la [revue UX](../../docs/AUDIT-UX.md)
 * s'en charge. Un écran qui passe axe peut rester mauvais ; un écran qui échoue est inutilisable
 * pour quelqu'un qui navigue au clavier ou au lecteur d'écran.
 */
const PAGES = [
  { path: "/", name: "accueil" },
  { path: "/search", name: "recherche par motif" },
  { path: "/grid", name: "génération" },
  { path: "/creer-des-mots-fleches", name: "guide de création" },
  { path: "/articles", name: "articles" },
  { path: "/quoi-de-neuf", name: "quoi de neuf" },
  { path: "/a-propos", name: "qui fait le site" },
  { path: "/creer", name: "créer une grille" },
  { path: "/mots", name: "listes de mots" },
  { path: "/mots/cinq-lettres", name: "mot de 5 lettres (la rangée de cases)" },
  { path: "/mots/cinq-lettres?motif=A%3F%3F%3F%3F", name: "mot de 5 lettres avec ses résultats" },
  { path: "/mots/cinq-lettres/commencant-par-a", name: "mots de 5 lettres commençant par A (liste complète)" },
  { path: "/mots/cinq-lettres/finissant-par-ez", name: "mots de 5 lettres finissant par EZ" },
  { path: "/mots/six-lettres/finissant-par-eur", name: "mots de 6 lettres finissant par EUR" },
  { path: "/mots/six-lettres", name: "mot de 6 lettres (pastilles vers les listes)" },
  { path: "/mots/quatre-lettres", name: "mot de 4 lettres (raccourcis en boutons)" },
  { path: "/mots/dix-lettres?motif=ABCDEFGHIJKL", name: "mot de 10 lettres, longueur changée sur place (12)" },
  { path: "/mots/deux-lettres", name: "mots de 2 lettres" },
  { path: "/mots/trois-lettres", name: "mots de 3 lettres" },
  { path: "/articles/mots-fleches-dans-le-monde", name: "article et sa grille" },
  { path: "/grids", name: "mes grilles" },
  { path: "/grids/new", name: "créer une grille à la main" },
  { path: "/dictionaries", name: "dictionnaires" },
  { path: "/login", name: "connexion" },
  { path: "/register", name: "inscription" },
  { path: "/account", name: "mon compte (invité)" },
  { path: "/developpeurs", name: "l'API pour les développeurs" },
  { path: "/contact", name: "contact" },
  { path: "/privacy", name: "confidentialité" },
  { path: "/terms", name: "conditions d'utilisation" },
  { path: "/legal", name: "mentions légales" },
  { path: "/forgot-password", name: "mot de passe oublié" },
  { path: "/reset-password?token=essai", name: "nouveau mot de passe" },
  { path: "/verify-email", name: "confirmation de l'adresse (lien incomplet)" },
  { path: "/page-inexistante", name: "page introuvable" },
];

for (const page of PAGES) {
  test(`aucune violation WCAG A/AA sur ${page.name}`, async ({ page: browserPage }) => {
    await browserPage.goto(page.path);
    // Les boutons désactivés au premier rendu (le temps de charger formats et session) redeviennent
    // actifs par une transition d'opacité. Mesurer pendant cette transition ferait voir à axe un
    // contraste à 50 % qui n'existe qu'un instant : on attend que la page se pose.
    await browserPage.waitForLoadState("networkidle");
    await browserPage.waitForTimeout(400);

    const results = await new AxeBuilder({ page: browserPage })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      // L'indicateur de développement de Next.js n'appartient pas à l'application
      .exclude("nextjs-portal")
      .analyze();

    // En cas d'échec, le message doit nommer la règle et l'élément, pas seulement « 3 violations »
    expect(
      results.violations.map((violation) => ({
        règle: violation.id,
        description: violation.help,
        éléments: violation.nodes.map((node) => node.target.join(" ")),
      })),
    ).toEqual([]);
  });
}
