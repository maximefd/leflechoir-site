import { expect, test } from "@playwright/test";

/**
 * L'attente (maquettes B7, « Des mots qui cherchent ») : pendant la recherche, les étapes du moteur, sans grille
 * intermédiaire ni « Garder celle-ci » ; puis une seule grille, la meilleure.
 *
 * Des mots souhaités qu'aucune grille ne peut tous porter : la recherche dure jusqu'à l'arrêt anticipé.
 */
test("« Des mots qui cherchent » pendant la recherche, puis une seule grille", async ({ page }) => {
  test.setTimeout(90_000);
  await page.route("**/api/grids/generate", async (route) => {
    const body = JSON.parse(route.request().postData() || "{}");
    const wish = ["MERCI", "SALON", "TABLE", "RADIO", "SALUT", "PAIRE", "CHAISE", "JARDIN", "ORANGE"];
    await route.continue({
      postData: JSON.stringify({ ...body, quality: "best", wish_words: wish, must_words: [] }),
    });
  });

  await page.goto("/grid");
  await page.locator("label").filter({ hasText: /^Petite\s*7\s*×\s*9$/ }).click();
  await page.getByRole("button", { name: "Générer la grille" }).click();

  const result = page.getByRole("region", { name: "Grille générée" });
  await expect(result.getByText("Des mots qui cherchent")).toBeVisible();
  await expect(result.getByRole("status")).toHaveText(/Je place les mots…|Je vérifie les mots…|Grille serrée/);
  await expect(page.getByRole("button", { name: "Générer la grille" })).toBeDisabled();
  // Aucune grille pendant la recherche, et plus de bouton pour en garder une en cours de route
  await expect(result.locator("svg[role='img']")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Garder celle-ci" })).toHaveCount(0);
  await expect(page.getByText(/Essai n°/)).toHaveCount(0);

  // La première génération charge le lexique
  await expect(result.getByRole("heading", { name: "Ta grille, 7 × 9" })).toBeVisible({ timeout: 60_000 });
  await expect(result.getByText("Des mots qui cherchent")).toHaveCount(0);
  await expect(result.getByRole("button", { name: "Relire et écrire les définitions" })).toBeVisible();
  // Une grille est affichée : le bouton propose d'en générer une autre
  await expect(page.getByRole("button", { name: "Générer une autre grille" })).toBeEnabled();
});

test("serveur occupé : la page réessaie toute seule, sans que la personne reclique", async ({ page }) => {
  test.setTimeout(90_000);
  let refusals = 0;
  await page.route("**/api/grids/generate", async (route) => {
    // Les deux places de génération prises, une fois (tests de la recette du 15/12/2026)
    if (refusals < 1) {
      refusals += 1;
      await route.fulfill({
        status: 429,
        contentType: "application/json",
        body: JSON.stringify({ error: "Le générateur est occupé. Réessaie dans quelques secondes.", reason: "busy_server" }),
      });
      return;
    }
    await route.continue();
  });

  await page.goto("/grid");
  await page.locator("label").filter({ hasText: /^Petite\s*7\s*×\s*9$/ }).click();
  await page.getByRole("button", { name: "Générer la grille" }).click();

  await expect(page.getByText(/Serveur occupé\. Nouvel essai automatique dans \d secondes?…/)).toBeVisible();
  const result = page.getByRole("region", { name: "Grille générée" });
  await expect(result.getByRole("heading", { name: "Ta grille, 7 × 9" })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(/Serveur occupé/)).toHaveCount(0);
  expect(refusals).toBe(1);
});
