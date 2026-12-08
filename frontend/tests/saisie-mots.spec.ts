import { expect, test, type Page } from "@playwright/test";

/** Les mots imposés, vérifiés à la saisie : un mot que l'API refuse faisait échouer toute la demande (07/12/2026). */
const field = (page: Page) => page.getByLabel("Mot à placer dans la grille");
const listed = (page: Page, word: string) => page.getByRole("button", { name: `Retirer ${word}`, exact: true });

async function paste(page: Page, text: string) {
  await field(page).evaluate((input, pasted) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", pasted);
    input.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
  }, text);
}

test("un texte trop long n'entre pas dans la liste, et dit pourquoi", async ({ page }) => {
  await page.goto("/grid");
  const phrase = "noel sapin cadeau bougie guirlande";
  await field(page).fill(phrase);
  await field(page).press("Enter");

  await expect(page.locator("#mots-refuses")).toContainText("plus de 30 caractères");
  await expect(page.getByRole("button", { name: /^Retirer / })).toHaveCount(0);
  // Le texte reste dans le champ : des virgules suffisent à le corriger
  await expect(field(page)).toHaveValue(phrase);
  await field(page).fill(phrase.replaceAll(" ", ", "));
  await expect(page.locator("#mots-refuses")).toHaveCount(0);
  await field(page).press("Enter");
  for (const word of ["NOEL", "SAPIN", "CADEAU", "BOUGIE", "GUIRLANDE"]) await expect(listed(page, word)).toBeVisible();
  await expect(field(page)).toHaveValue("");
});

test("une liste collée, une ligne par mot : les bons entrent, les autres restent à corriger", async ({ page }) => {
  await page.goto("/grid");
  await paste(page, "noël\r\narc-en-ciel\nR2D2\nnoël\n");

  await expect(listed(page, "NOËL")).toHaveCount(1);
  await expect(listed(page, "ARC-EN-CIEL")).toBeVisible();
  await expect(page.locator("#mots-refuses")).toContainText("R2D2 : lettres seulement");
  await expect(field(page)).toHaveValue("R2D2");
});

test("la liste s'arrête à vingt mots, et le dit", async ({ page }) => {
  await page.goto("/grid");
  const words = Array.from({ length: 21 }, (_, index) => `MOT${String.fromCharCode(65 + index)}`);
  await paste(page, words.join(";"));

  await expect(page.getByRole("button", { name: /^Retirer / })).toHaveCount(20);
  await expect(page.locator("#mots-refuses")).toContainText("MOTU : laissé de côté");
});

test("trop de mots obligatoires : l'échec conseille d'en passer en souhaités", async ({ page }) => {
  await page.route("**/api/grids/generate", (route) =>
    route.fulfill({ status: 422, json: { error: "Pas de grille trouvée à temps.", reason: "timeout" } }));
  // Sans estimation, tous les mots arrivent souhaités : le test seul les rend obligatoires
  await page.route("**/api/grids/difficulty", (route) => route.fulfill({ status: 503, json: { error: "Indisponible." } }));
  await page.goto("/grid");
  await paste(page, "PORTE,TABLE,LAMPE,CHAISE");
  for (const word of ["PORTE", "TABLE", "LAMPE", "CHAISE"]) {
    const toggle = page.getByRole("button", { name: `${word} obligatoire`, exact: true });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
  }
  await page.getByRole("button", { name: "Générer la grille" }).click();
  await expect(page.getByText("Ta liste compte 4 mots obligatoires")).toBeVisible();
});
