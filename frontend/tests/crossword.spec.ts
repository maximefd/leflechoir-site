import { expect, test, type Page } from "@playwright/test";

/**
 * Une grille de mots croisés à la main (ADR 0039), de la création au PDF : le lien `?type=croises` préchoisit le
 * genre, une case noire se pose sans flèche ni définition, et les définitions s'écrivent hors de la grille,
 * « Horizontalement » par ligne (I, II…) et « Verticalement » par colonne (1, 2…).
 * Crée un compte jetable (quota d'inscription : voir `saved-grids.spec.ts`).
 */

/**
 * La case (x, y) de la grille affichée, par son repère `data-cell` : par ses coordonnées, (0, 0) attrapait aussi le
 * cadre de la grille, qui commence au même point (l'éditeur garde hors écran deux copies pour l'export PDF).
 */
const caseDe = (page: Page, x: number, y: number) =>
  page.getByLabel("Grille, correction des lettres").locator(`svg rect[data-cell="${x}-${y}"]`).last();

/** Clique la case (x, y), puis tape des lettres dans le sens courant, une écriture à la fois. */
async function ecrire(page: Page, x: number, y: number, lettres: string) {
  await caseDe(page, x, y).click();
  for (const lettre of lettres) {
    const saved = page.waitForResponse((r) => r.request().method() === "PATCH" && r.url().includes("/api/grids/"));
    await page.keyboard.press(lettre);
    await saved;
  }
}

test("une grille de mots croisés se crée, se remplit et se définit ligne par ligne", async ({ page }) => {
  test.setTimeout(120_000);

  await page.goto("/register");
  await page.getByLabel("Email").fill(`croises_${Date.now()}@test.com`);
  await page.getByLabel("Mot de passe").fill("TestPassword123");
  await page.getByRole("button", { name: "Créer un compte" }).click();
  await expect(page.getByTestId("menu-compte")).toHaveAttribute("data-connecte", "oui");

  // Le lien de la rubrique préchoisit les mots croisés ; la bascule reste là pour changer d'avis
  await page.goto("/grids/new?type=croises");
  // Le titre suit le genre choisi (choix de l'auteur du 08/12/2026)
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Créer des mots croisés");
  await expect(page.getByRole("button", { name: "Mots croisés" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/grille de magazine au hasard/i)).toHaveCount(0);
  await page.getByLabel("Largeur").fill("4");
  await page.getByLabel("Hauteur").fill("4");
  const created = page.waitForRequest((r) => r.method() === "POST" && r.url().endsWith("/api/grids/blank"));
  await page.getByRole("button", { name: /Créer une grille vide de 4\s*×\s*4/ }).click();
  expect(JSON.parse((await created).postData() ?? "{}")).toMatchObject({ width: 4, height: 4, type: "crossword" });
  await expect(page).toHaveURL(/\/grids\/edit\?id=\d+/);

  // La numérotation des journaux, et pas de tutoriel des mots fléchés
  const grille = page.getByLabel("Grille, correction des lettres").locator("svg[data-crossword]");
  await expect(grille.locator('[data-row-label="IV"]')).toHaveCount(1);
  await expect(grille.locator('[data-column-label="4"]')).toHaveCount(1);
  await expect(page.getByRole("dialog", { name: /étape 1 sur/ })).toHaveCount(0);

  // Une case noire, en bas à droite : le libellé parle de case noire, pas de case définition
  await caseDe(page, 3, 3).click();
  await expect(page.getByRole("button", { name: "En faire une case définition" })).toHaveCount(0);
  await page.getByRole("button", { name: "En faire une case noire" }).click();
  await expect(page.getByRole("button", { name: "En faire une case blanche" })).toBeVisible();
  await expect(grille.locator("rect[data-black]")).toHaveCount(1);
  // Toujours sélectionnée, elle se voit noire tout de suite, avec un contour jaune pour la retrouver
  await expect(grille.locator("rect[data-black]")).toHaveAttribute("fill", "#17150f");
  await expect(grille.locator("rect[data-selection-noire]")).toHaveCount(1);

  // Des lettres : la première ligne
  await ecrire(page, 0, 0, "TOUR");
  // À l'étape des lettres, on ne parle pas encore des définitions : elles viennent à l'étape 2
  await expect(page.getByText(/mots? sans définition/)).toHaveCount(0);

  // Les définitions : une liste par sens, une entrée par ligne ou colonne qui porte un mot
  await page.getByRole("button", { name: "Passer aux définitions" }).click();
  const horizontalement = page.getByRole("region", { name: "Horizontalement" });
  const verticalement = page.getByRole("region", { name: "Verticalement" });
  await expect(horizontalement.locator("[data-crossword-line]")).toHaveCount(4);
  await expect(verticalement.locator("[data-crossword-line]")).toHaveCount(4);
  await expect(horizontalement.locator("[data-crossword-line]").first()).toContainText("I");

  const champ = horizontalement.getByRole("textbox", { name: "Définition de TOUR" });
  const saved = page.waitForRequest(
    (r) => r.method() === "PATCH" && r.url().includes("/api/grids/") && (r.postData() ?? "").includes("Tourne en rond"),
  );
  await champ.fill("Tourne en rond");
  await champ.press("Enter");
  // Même clé que les mots fléchés : la case de départ et le sens
  expect(JSON.parse((await saved).postData() ?? "{}").definitions).toMatchObject({ "0-0-across": "Tourne en rond" });
  await expect(page.getByRole("status", { name: "À vérifier" })).toContainText(/mots sans définition/);

  // L'aperçu montre les définitions telles qu'elles s'imprimeront ; pas de mot mystère en mots croisés
  await page.getByRole("button", { name: /Mise en page et export/ }).click();
  await expect(page.getByRole("region", { name: "Horizontalement (aperçu)" })).toContainText("I.Tourne en rond");
  await expect(page.getByText(/mot mystère/i)).toHaveCount(0);

  const pdf = page.waitForEvent("download");
  await page.getByRole("button", { name: "PDF sans la solution" }).click();
  await page.getByRole("button", { name: "Exporter quand même" }).click();
  expect((await pdf).suggestedFilename()).toMatch(/\.pdf$/);
});
