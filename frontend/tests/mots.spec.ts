import { expect, test } from "@playwright/test";

/**
 * Les listes de mots (`/mots`) : de 2 à 10 lettres, toutes au même format (2 à 8 depuis le 20/10/2026, 9 et 10 depuis
 * le 25/10) : un outil par longueur, une page par initiale et par terminaison, avec la liste complète dans le HTML.
 * La recherche lit le motif de l'adresse (`?motif=`).
 */
const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://leflechoir.fr").replace(/\/+$/, "");

const PETITES = [
  { slug: "deux-lettres", longueur: 2, mot: "LE", initiale: "l" },
  { slug: "trois-lettres", longueur: 3, mot: "EAU", initiale: "e" },
];

for (const { slug, longueur, mot, initiale } of PETITES) {
  test(`/mots/${slug} : l'outil, et la page de chaque initiale avec ses mots`, async ({ page }) => {
    await page.goto(`/mots/${slug}`);

    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Mot de ${longueur} lettres : trouve celui qui te manque`);
    await expect(page.getByLabel(/^Lettre \d+ sur /)).toHaveCount(longueur);

    await page.getByRole("main").getByRole("link", { name: `Mots de ${longueur} lettres commençant par ${initiale.toUpperCase()}`, exact: true }).first().click();

    await expect(page).toHaveURL(new RegExp(`/mots/${slug}/commencant-par-${initiale}$`));
    await expect(page.getByRole("main").getByText(mot, { exact: true }).first()).toBeVisible();
    // Aucune fréquence, aucune définition : seulement des mots
    await expect(page.getByText(/zipf|fréquence/i)).toHaveCount(0);
  });
}

test("la recherche lit le motif de l'adresse, en nettoyant ce qui n'est pas une lettre", async ({ page }) => {
  await page.goto("/search?motif=p%3F%3Fle%3Cb%3E");

  await expect(page.getByLabel("Motif à rechercher")).toHaveValue("P??LEB");
});

test("la recherche sans motif dans l'adresse reste vide", async ({ page }) => {
  await page.goto("/search");

  await expect(page.getByLabel("Motif à rechercher")).toHaveValue("");
});

test("/mots présente les outils de 2 à 10 lettres, et leurs pages par initiale et terminaison", async ({ page }) => {
  await page.goto("/mots");

  const titres = await page.getByRole("main").locator("h3 a").evaluateAll((a) => a.map((l) => l.getAttribute("href")));
  expect(titres).toEqual([
    "/mots/deux-lettres", "/mots/trois-lettres", "/mots/quatre-lettres", "/mots/cinq-lettres", "/mots/six-lettres",
    "/mots/sept-lettres", "/mots/huit-lettres", "/mots/neuf-lettres", "/mots/dix-lettres",
  ]);

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Listes de mots");
  const main = page.getByRole("main");
  await expect(main.getByRole("link", { name: "Mots de 2 lettres commençant par A" })).toHaveAttribute(
    "href", "/mots/deux-lettres/commencant-par-a");
  await expect(main.getByRole("link", { name: "Mots de 5 lettres finissant par EZ" })).toHaveAttribute(
    "href", "/mots/cinq-lettres/finissant-par-ez");
  await expect(main.getByRole("link", { name: "Mots de 8 lettres finissant par ION" })).toHaveAttribute(
    "href", "/mots/huit-lettres/finissant-par-ion");
});

test("la page Créer mène à /mots, et /mots à chaque longueur", async ({ page }) => {
  await page.goto("/creer");
  await page.getByRole("main").getByRole("link", { name: /^Listes de mots/ }).click();

  await expect(page).toHaveURL(/\/mots$/);
  await page.getByRole("link", { name: "Mot de 2 lettres", exact: true }).click();
  await expect(page).toHaveURL(/\/mots\/deux-lettres$/);
});

test("les listes de mots sont dans la rubrique Créer de l'en-tête", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("banner").getByRole("navigation", { name: "Rubriques" }).getByRole("link", { name: "Créer" }).click();

  await expect(page).toHaveURL(/\/creer$/);
  await page.getByRole("main").getByRole("link", { name: /^Listes de mots/ }).click();
  await expect(page).toHaveURL(/\/mots$/);
  // La rubrique reste allumée dans les pages qu'elle regroupe
  await expect(page.getByRole("banner").getByRole("link", { name: "Créer" }).first()).toHaveAttribute("aria-current", "page");
});

test("les pages de mots sont hors du sitemap (MOTS_INDEXES, depuis le 20/11/2026), mais toujours en ligne", async ({ page, request }) => {
  const body = await (await request.get("/sitemap.xml")).text();
  const urls = [...body.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url);

  expect(urls.filter((url) => /\/mots(\/|$)/.test(url))).toEqual([]);
  // Le guide pour les assistants IA n'est pas une page de mots : il reste
  expect(urls).toContain(`${SITE_URL}/mots-fleches-ia`);
  for (const chemin of ["/mots", "/mots/cinq-lettres", "/mots/six-lettres/finissant-par-eur"]) {
    await page.goto(chemin);
    await expect(page.locator('meta[name="robots"]'), chemin).toHaveAttribute("content", "noindex, follow");
  }
});
