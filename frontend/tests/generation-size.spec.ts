import { expect, test } from "@playwright/test";

/**
 * La taille de la grille (#220, maquettes B7) : toutes les grilles sont dessinées par le moteur. Petite, Moyenne,
 * Grande ou Sur mesure (deux réglettes de 5 à 20), et la taille conseillée pour les mots
 * imposés, à prendre d'un clic.
 */
test("une grille en taille libre, dessinée par le moteur", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/grid");

  await expect(page.getByRole("main").getByText("Du catalogue")).toHaveCount(0);
  // Trois tailles d'un clic et « Sur mesure » (maquettes B7), « Moyenne » 10 × 13 par défaut
  const presets = page.getByRole("radiogroup", { name: "Tailles courantes" }).getByRole("radio");
  await expect(presets).toHaveCount(4);
  await expect(page.getByRole("radio", { name: /Petite\s*7\s*×\s*9/ })).toBeVisible();
  await expect(page.getByRole("radio", { name: /Grande\s*13\s*×\s*16/ })).toBeVisible();
  await expect(page.getByRole("radio", { name: /Moyenne\s*10\s*×\s*13/ })).toBeChecked();
  // Les réglettes n'encombrent pas la page tant qu'on garde une taille courante : « Sur mesure » les ouvre
  await expect(page.getByLabel("Largeur")).toHaveCount(0);
  await page.locator("label").filter({ hasText: /^Sur mesure/ }).click();
  await expect(page.getByLabel("Largeur")).toBeFocused();
  await page.getByLabel("Largeur").fill("8");
  await page.getByLabel("Hauteur").fill("6");
  // Plus aucune taille d'un clic : c'est « Sur mesure »
  await expect(page.getByRole("radio", { checked: true })).toHaveAccessibleName(/Sur mesure/);

  const request = page.waitForRequest((req) => req.url().endsWith("/api/grids/generate") && req.method() === "POST");
  await page.getByRole("button", { name: "Générer la grille" }).click();
  const body = JSON.parse((await request).postData() || "{}");
  expect(body.geometry).toBe("sur_mesure");
  expect(body.size).toEqual({ width: 8, height: 6 });

  // La première génération charge le lexique
  const result = page.getByRole("region", { name: "Grille générée" });
  await expect(result.getByRole("heading", { name: "Ta grille, 8 × 6" })).toBeVisible({ timeout: 60_000 });
});

test("une taille libre hors bornes ne se génère pas", async ({ page }) => {
  await page.goto("/grid");
  await page.locator("label").filter({ hasText: /^Sur mesure/ }).click();
  await page.getByLabel("Largeur").fill("25");

  await expect(page.getByText("De 5 à 20 cases de côté.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Générer la grille" })).toBeDisabled();
});

test("la taille conseillée pour les mots imposés se prend d'un clic", async ({ page }) => {
  await page.goto("/grid");
  await page.locator("label").filter({ hasText: /^Petite\s*7\s*×\s*9$/ }).click();
  const mot = page.getByLabel("Mot à placer dans la grille");
  await mot.fill("CHOCOLAT");
  await mot.press("Enter");

  // `best_size` vient de la table de difficulté du sur mesure (#219)
  const advice = page.getByText(/Taille conseillée pour tes mots/);
  await expect(advice).toBeVisible();
  const take = page.getByRole("button", { name: /^Prendre \d+\s*×\s*\d+$/ });
  if (await take.isVisible()) {
    const [, width, height] = (await take.textContent())!.match(/(\d+)\s*×\s*(\d+)/)!;
    await take.click();
    // Une taille courante se coche ; une autre ouvre les réglettes, réglées sur elle
    const courante = page.getByRole("radio", { name: new RegExp(`${width}\\s*×\\s*${height}`) });
    if (await courante.count()) await expect(courante).toBeChecked();
    else await expect(page.getByLabel("Largeur")).toHaveValue(width);
  }
  await expect(page.getByText("(c'est celle choisie)")).toBeVisible();
});

test("un mot de 13 lettres : la taille conseillée le loge, dès la saisie", async ({ page }) => {
  await page.goto("/grid");
  // Ordre du panneau (maquettes B7) : les mots, la taille, les options (mot mystère), puis les dictionnaires
  const headings = page.locator("form h2, form h3");
  await expect(headings.first()).toContainText("Tes mots");
  const texts = await headings.allTextContents();
  const order = ["Tes mots", "Taille", "Options", "Puiser dans tes dictionnaires"].map(
    (title) => texts.findIndex((text) => text.includes(title)),
  );
  expect(order.every((index) => index >= 0)).toBe(true);
  expect(order).toEqual([...order].sort((a, b) => a - b));

  // On part d'une autre taille : sinon le conseil, égal au défaut 10 × 13, se prend sans bouton
  await page.locator("label").filter({ hasText: /^Petite\s*7\s*×\s*9$/ }).click();
  const mot = page.getByLabel("Mot à placer dans la grille");
  await mot.fill("ORNITHORYNQUE");
  await mot.press("Enter");
  // #222 : un mot de plus de 9 lettres n'est plus refusé ; depuis la mesure en hauteur (07/10),
  // le conseil le loge dans un 10 × 13 plutôt qu'un carré de 13
  await page.getByRole("button", { name: /^Prendre 10\s*×\s*13$/ }).click();
  await expect(page.getByRole("radio", { name: /Moyenne\s*10\s*×\s*13/ })).toBeChecked();
  await expect(page.getByText("Ces mots ne tiennent pas dans une grille de cette taille")).toHaveCount(0);
});
