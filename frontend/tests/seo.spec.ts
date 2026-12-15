import { readdirSync } from "node:fs";
import { expect, test } from "@playwright/test";

/**
 * Référencement (#113) : les pages publiques ont un titre, une description, une canonique et un aperçu de
 * partage ; les pages privées sont en `noindex` ; robots.txt et le sitemap sont servis.
 *
 * L'adresse attendue est celle du site (src/config/site.ts), sauf si NEXT_PUBLIC_SITE_URL la remplace.
 */
const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://leflechoir.fr").replace(/\/+$/, "");

const NOMBRES = ["deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix"];

const PUBLIC_PAGES = [
  { path: "/", title: "Le Fléchoir — créer des mots fléchés de pro, simplement", canonical: SITE_URL },
  { path: "/search", title: "Recherche de mots | Le Fléchoir", canonical: `${SITE_URL}/search` },
  { path: "/grid", title: "Générateur de mots fléchés gratuit en ligne | Le Fléchoir", canonical: `${SITE_URL}/grid` },
  {
    path: "/creer-des-mots-fleches",
    title: "Comment créer des mots fléchés : de l’idée à la grille | Le Fléchoir",
    canonical: `${SITE_URL}/creer-des-mots-fleches`,
  },
  {
    path: "/creer-des-mots-croises",
    title: "Créer des mots croisés en ligne, gratuitement | Le Fléchoir",
    canonical: `${SITE_URL}/creer-des-mots-croises`,
  },
  { path: "/jouer", title: "Mots fléchés du jour, gratuits et en ligne | Le Fléchoir", canonical: `${SITE_URL}/jouer` },
  { path: "/articles", title: "Articles sur les mots fléchés | Le Fléchoir", canonical: `${SITE_URL}/articles` },
  { path: "/a-propos", title: "Qui fait Le Fléchoir | Le Fléchoir", canonical: `${SITE_URL}/a-propos` },
  { path: "/quoi-de-neuf", title: "Quoi de neuf ? | Le Fléchoir", canonical: `${SITE_URL}/quoi-de-neuf` },
  {
    path: "/mots-fleches-ia",
    title: "Créer des mots fléchés avec ChatGPT, Claude ou Le Chat | Le Fléchoir",
    canonical: `${SITE_URL}/mots-fleches-ia`,
  },
  { path: "/developpeurs", title: "L'API pour les développeurs | Le Fléchoir", canonical: `${SITE_URL}/developpeurs` },
  { path: "/contact", title: "Contact | Le Fléchoir", canonical: `${SITE_URL}/contact` },
  { path: "/legal", title: "Mentions légales | Le Fléchoir", canonical: `${SITE_URL}/legal` },
  { path: "/privacy", title: "Confidentialité | Le Fléchoir", canonical: `${SITE_URL}/privacy` },
  { path: "/terms", title: "Conditions d'utilisation | Le Fléchoir", canonical: `${SITE_URL}/terms` },
  { path: "/sources", title: "Sources et licences | Le Fléchoir", canonical: `${SITE_URL}/sources` },
];

/**
 * Les pages de mots : publiques (titre, canonique, aperçu), mais hors des moteurs depuis le 20/11/2026
 * (MOTS_INDEXES, lib/seo.ts) : `noindex, follow`, et absentes du sitemap.
 */
const MOTS_PAGES = [
  { path: "/mots", title: "Listes de mots pour les mots fléchés | Le Fléchoir", canonical: `${SITE_URL}/mots` },
  ...[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => ({
    path: `/mots/${NOMBRES[n - 2]}-lettres`,
    title:
      n <= 3
        ? `Mots de ${n} lettres pour les mots fléchés | Le Fléchoir`
        : n === 10
          ? "Mot de 10 lettres commençant ou finissant par | Le Fléchoir"
          : `Mot de ${n} lettres commençant par, finissant par | Le Fléchoir`,
    canonical: `${SITE_URL}/mots/${NOMBRES[n - 2]}-lettres`,
  })),
  { path: "/mots/cinq-lettres/commencant-par-a", title: /^Mots de 5 lettres commençant par A/, canonical: `${SITE_URL}/mots/cinq-lettres/commencant-par-a` },
];

const PRIVATE_PAGES = ["/admin", "/account", "/grids", "/grids/new", "/grids/edit?id=1", "/dictionaries", "/login", "/register",
  "/forgot-password", "/reset-password", "/verify-email"];

for (const { path, title, canonical } of PUBLIC_PAGES) {
  test(`${path} : indexable, avec titre, description, canonique et aperçu`, async ({ page }) => {
    await page.goto(path);

    await expect(page).toHaveTitle(title);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /.{50,}/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", canonical);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", `${SITE_URL}/og.png`);
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
    expect(await page.title()).not.toContain("Terminator");
  });
}

for (const { path, title, canonical } of MOTS_PAGES) {
  test(`${path} : publique mais en noindex, follow`, async ({ page }) => {
    await page.goto(path);

    await expect(page).toHaveTitle(title);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", canonical);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, follow");
  });
}

for (const path of PRIVATE_PAGES) {
  test(`${path} : en noindex, sans canonique`, async ({ page }) => {
    await page.goto(path);

    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  });
}

test("l'accueil décrit l'application et ses questions fréquentes en données structurées", async ({ page }) => {
  await page.goto("/");

  const json = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? "{}");
  expect(json["@graph"][0]).toMatchObject({ "@type": "WebApplication", name: "Le Fléchoir", url: SITE_URL });
  // La FAQ des données structurées est celle qui s'affiche : mêmes questions, même ordre
  const faq = json["@graph"][1];
  expect(faq["@type"]).toBe("FAQPage");
  const affichees = (await page.getByRole("region", { name: "Questions fréquentes" }).locator("summary[data-question]").allTextContents()).map((t) => t.trim());
  expect(affichees.length).toBeGreaterThanOrEqual(6);
  expect(faq.mainEntity.map((q: { name: string }) => q.name)).toEqual(affichees);
  expect(affichees).toContain("Comment créer des mots fléchés gratuitement ?");
});

test("l'accueil mène au connecteur et à l'API depuis son contenu, pas seulement le pied de page", async ({ page, request }) => {
  await page.goto("/");

  // Une ligne discrète, pour les assistants et les moteurs plus que pour les visiteurs
  const main = page.getByRole("main");
  await expect(main.getByRole("link", { name: "créer des mots fléchés avec ChatGPT, Claude ou Le Chat" })).toHaveAttribute("href", "/mots-fleches-ia");
  await expect(main.getByRole("link", { name: "l'API pour les développeurs" })).toHaveAttribute("href", "/developpeurs");
  // La FAQ y mène aussi, et répond à la question de l'API (dans les données structurées et llms.txt)
  const faq = page.getByRole("region", { name: "Questions fréquentes" });
  await faq.getByText(/^Plus de questions/).click();
  await expect(faq.getByText("Existe-t-il une API pour créer des mots fléchés ?")).toBeVisible();
  await expect(faq.locator('a[href="/developpeurs"]')).toHaveCount(2);
  await expect(faq.locator('a[href="/mots-fleches-ia"]')).toHaveCount(2);
  // « Avec l'IA » s'appuie sur l'article qui montre qu'une IA seule rate sa grille
  await expect(faq.locator('a[href="/articles/pourquoi-les-ia-ratent-leurs-mots-fleches"]')).toHaveCount(1);
  await expect(faq).not.toContainText("Ce n’est pas nécessaire");
  expect(await (await request.get("/llms.txt")).text()).toContain("### Existe-t-il une API pour créer des mots fléchés ?");
});

test("robots.txt ouvre tout le site, sauf les listes de mots aux robots d'entraînement, et donne le sitemap", async ({ request }) => {
  const body = await (await request.get("/robots.txt")).text();

  expect(body).toContain("Allow: /");
  // Seule interdiction : /mots/ pour les robots qui aspirent des textes pour entraîner des IA (15/10/2026)
  expect(body.match(/Disallow: .*/g)).toEqual(["Disallow: /mots/"]);
  expect(body).toContain("User-Agent: GPTBot");
  const tousLesRobots = body.split(/\n\s*\n/).find((bloc) => bloc.includes("User-Agent: *")) ?? "";
  expect(tousLesRobots).not.toContain("Disallow");
  expect(body).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`);
  // Le poste de pilotage n'y est jamais cité (ADR 0016) : il porte noindex, en balise et en X-Robots-Tag
  expect(body).not.toContain("admin");
});

test("le sitemap liste les pages publiques, et elles seules", async ({ request }) => {
  const body = await (await request.get("/sitemap.xml")).text();
  const urls = [...body.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url);

  // Les grilles à jouer (ADR 0026) : une page par date parue, de la plus récente à la plus ancienne,
  // telles que produites dans src/content/grilles
  // Seulement celles déjà parues : une grille à venir n'est pas donnée aux moteurs avant son jour (heure de Paris)
  const jour = new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(new Date());
  const dates = readdirSync("src/content/grilles")
    .filter((file) => /^\d{4}-\d{2}-\d{2}\.json$/.test(file))
    .map((file) => file.replace(/\.json$/, ""))
    .filter((date) => date <= jour)
    .sort((a, b) => b.localeCompare(a));

  // Les pages, puis les articles publiés (les brouillons restent dehors), puis les grilles à jouer ; aucune page de
  // mots (MOTS_INDEXES)
  expect(urls).toEqual([
    ...PUBLIC_PAGES.map(({ canonical }) => canonical),
    `${SITE_URL}/articles/pourquoi-les-ia-ratent-leurs-mots-fleches`,
    `${SITE_URL}/articles/mots-fleches-dans-le-monde`,
    ...dates.map((date) => `${SITE_URL}/jouer/${date}`),
  ]);
});

/** Le jour à Paris, au format AAAA-MM-JJ (comme `aujourdhui()` du site). */
const aujourdhuiAParis = () => new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(new Date());

test("le sitemap date chaque page (lastmod), sans date à venir", async ({ request }) => {
  const body = await (await request.get("/sitemap.xml")).text();
  const entrees = [...body.matchAll(/<url>\s*<loc>(.*?)<\/loc>([\s\S]*?)<\/url>/g)];

  expect(entrees.length).toBeGreaterThan(PUBLIC_PAGES.length);
  for (const [, url, reste] of entrees) {
    const lastmod = reste.match(/<lastmod>(.*?)<\/lastmod>/)?.[1];
    // Une page fixe : la date du dernier commit qui l'a touchée (scripts/dates-des-pages.mjs)
    expect(lastmod, url).toMatch(/^\d{4}-\d{2}-\d{2}/);
    if (/^\d{4}-\d{2}-\d{2}$/.test(lastmod ?? "")) {
      // Une date sans heure (grille du jour, article) est un jour du calendrier de Paris : celui du site. Lue par
      // Date.parse, elle deviendrait minuit UTC, « à venir » chaque nuit entre minuit et 1 h ou 2 h à Paris
      expect(lastmod! <= aujourdhuiAParis(), url).toBe(true);
    } else {
      expect(Date.parse(lastmod ?? ""), url).toBeLessThanOrEqual(Date.now());
    }
  }
});

test("llms.txt présente le site aux assistants IA : ses outils, ses pages et sa FAQ, avec des adresses absolues", async ({ request }) => {
  const response = await request.get("/llms.txt");

  expect(response.ok()).toBe(true);
  expect(response.headers()["content-type"]).toContain("text/plain");
  const body = await response.text();
  expect(body.startsWith("# Le Fléchoir\n\n> ")).toBe(true);
  expect(body).toContain(`(${SITE_URL}/grid)`);
  expect(body).toContain(`(${SITE_URL}/articles/mots-fleches-dans-le-monde)`);
  expect(body).toContain(`(${SITE_URL}/mots/cinq-lettres)`);
  expect(body).toContain("### Comment créer des mots fléchés gratuitement ?");
  // Que des liens vers le site lui-même, aucun brouillon
  for (const [, url] of body.matchAll(/\]\((.*?)\)/g)) expect(url.startsWith(`${SITE_URL}/`), url).toBe(true);
  expect(body).not.toContain("ecrire-une-definition-de-mots-fleches");
  // Retour du 13/11/2026 : un assistant doit trouver seul le lien préparé, le connecteur et l'API
  expect(body).toContain("## Pour un assistant IA");
  expect(body).toContain(`${SITE_URL}/grid?taille=moyenne&mots=`);
  expect(body).toContain("### ChatGPT ou Claude peuvent-ils me préparer une grille de mots fléchés ?");
  expect(body).toContain("https://mcp.leflechoir.fr/mcp");
  expect(body).toContain("https://api.leflechoir.fr/v1/openapi.json");
  expect(body).toContain(`(${SITE_URL}/developpeurs)`);
});

test("la page « Qui fait le site » se trouve depuis le pied de page, avec ses données structurées", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("contentinfo").getByRole("link", { name: "Qui fait le site" }).click();

  await expect(page).toHaveURL(/\/a-propos$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Qui fait Le Fléchoir");
  const json = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? "{}");
  expect(json).toMatchObject({ "@type": "AboutPage", about: { "@type": "Organization", name: "Le Fléchoir", url: SITE_URL } });
});

test("l'image de partage est un PNG", async ({ request }) => {
  const response = await request.get("/og.png");

  expect(response.ok()).toBe(true);
  expect(response.headers()["content-type"]).toContain("image/png");
});

test("security.txt donne l'adresse des failles et une date d'expiration de moins d'un an", async ({ request }) => {
  const response = await request.get("/.well-known/security.txt");
  const body = await response.text();

  expect(response.headers()["content-type"]).toContain("text/plain");
  expect(body).toContain("Contact: mailto:securite@leflechoir.fr");
  const expires = Date.parse(body.match(/^Expires: (.+)$/m)?.[1] ?? "");
  expect(expires - Date.now()).toBeGreaterThan(0);
  expect(expires - Date.now()).toBeLessThan(365 * 24 * 60 * 60 * 1000);
});

test("la page contact donne les deux adresses, et le pied de page y mène", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("contentinfo").getByRole("link", { name: "Contact" }).click();

  await expect(page).toHaveURL(/\/contact$/);
  await expect(page.getByRole("link", { name: "contact@leflechoir.fr" })).toHaveAttribute(
    "href", "mailto:contact@leflechoir.fr");
  await expect(page.getByRole("link", { name: "securite@leflechoir.fr" })).toHaveAttribute(
    "href", "mailto:securite@leflechoir.fr");
});

test("les pages publiques ne renvoient plus vers GitHub, qui deviendra privé", async ({ page }) => {
  // Toutes les pages publiques dans un seul test : 30 s ne suffisent pas quand le Mac de la CI locale est chargé
  test.slow();
  for (const { path } of PUBLIC_PAGES) {
    await page.goto(path);
    await expect(page.locator('a[href*="github.com"]'), path).toHaveCount(0);
  }
});

test("une adresse inconnue répond en français", async ({ page }) => {
  await page.goto("/page-inexistante");

  await expect(page.getByRole("heading", { name: "Cette page n'existe pas" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Retour à l'accueil" })).toBeVisible();
});
