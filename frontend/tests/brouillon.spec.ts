import { expect, test, type Page } from "@playwright/test";

/**
 * Créer une grille à la main sans compte (ADR 0038, #216) : le brouillon reste dans le navigateur, l'invitation vient
 * au bon moment, et l'inscription range la grille dans « Mes grilles », définitions comprises.
 * Crée un compte jetable (quota d'inscription : voir `saved-grids.spec.ts`).
 */

const caseDe = (page: Page, x: number, y: number) =>
  page.getByLabel("Grille, correction des lettres").locator(`svg [data-cell="${x}-${y}"]`).last();

/** Écrit des lettres à partir d'une case : chacune part à `/api/drafts/edit`, sans compte. */
async function ecrire(page: Page, x: number, y: number, lettres: string) {
  await caseDe(page, x, y).click();
  for (const lettre of lettres) {
    const fait = page.waitForResponse((r) => r.url().includes("/api/drafts/edit") && r.ok());
    await page.keyboard.press(lettre);
    await fait;
  }
}

test("une grille commencée sans compte passe dans « Mes grilles » à l'inscription", async ({ page }) => {
  test.setTimeout(120_000);

  await page.goto("/grids/new");
  await page.getByLabel("Largeur").fill("4");
  await page.getByLabel("Hauteur").fill("4");
  await page.getByRole("button", { name: /Créer une grille vide de 4\s*×\s*4/ }).click();
  await expect(page).toHaveURL(/\/grids\/edit\?brouillon=[a-z0-9]+$/);
  // Jamais d'invitation à l'ouverture
  await expect(page.getByText("Ta grille avance bien")).toHaveCount(0);

  await ecrire(page, 0, 0, "SALE");
  await ecrire(page, 0, 1, "ROI");

  // Le PDF reste possible sans compte : au clic, une fenêtre dit ce que le compte ajoute
  await page.getByRole("button", { name: "PDF", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Garde ta grille partout" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Continuer sans compte" })).toBeVisible();
  await page.keyboard.press("Escape");

  // Le brouillon survit au rechargement
  await page.reload();
  await expect(caseDe(page, 0, 0)).toBeVisible();
  const premiere = page.url();

  // Une deuxième grille ne remplace pas la première : les deux sont sur l'appareil (ADR 0041)
  await page.goto("/grids/new");
  await page.getByRole("button", { name: /Créer une grille vide de/ }).click();
  await expect(page).toHaveURL(/\/grids\/edit\?brouillon=[a-z0-9]+$/);
  expect(page.url()).not.toBe(premiere);
  await page.goto("/grids");
  await expect(page.getByRole("heading", { name: "2 grilles sur cet appareil" })).toBeVisible();

  await page.goto(premiere);
  await expect(caseDe(page, 0, 0)).toBeVisible();
  await page.getByRole("button", { name: "PDF", exact: true }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Créer mon compte" }).click();
  await expect(page).toHaveURL(/\/register\?next=/);
  await page.getByLabel("Email").fill(`brouillon_${Date.now()}@test.com`);
  await page.getByLabel("Mot de passe").fill("TestPassword123");
  await page.getByRole("button", { name: "Créer un compte" }).click();

  // Retour à l'éditeur, sur la grille rangée dans le compte
  await expect(page).toHaveURL(/\/grids\/edit\?id=\d+$/, { timeout: 15_000 });
  await expect(page.getByText("enregistré", { exact: true })).toBeVisible();
  await page.goto("/grids");
  await expect(page.getByText(/4×4 à la main du/)).toBeVisible();

  // L'autre grille est restée sur l'appareil : elle se range d'un geste
  await expect(page.getByRole("heading", { name: "1 grille sur cet appareil" })).toBeVisible();
  await page.getByRole("button", { name: "La ranger dans Mes grilles" }).click();
  await expect(page.getByRole("heading", { name: /sur cet appareil/ })).toHaveCount(0);
});
