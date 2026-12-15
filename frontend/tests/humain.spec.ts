import { expect, test } from "@playwright/test";

/**
 * Un site plus humain (lot 6, ADR 0042) : la languette « Un mot à l'auteur » et la page « Quoi de neuf ? ».
 * La languette est masquée pour les navigateurs pilotés, sauf avec `?languette` dans l'adresse.
 */
/** Un article : la languette y sort une fois lu, arrivé en bas de la page */
const ARTICLE = "/articles/mots-fleches-dans-le-monde?languette";
async function lireJusquAuBout(page: import("@playwright/test").Page) {
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.waitForTimeout(500);
  await page.mouse.wheel(0, 100_000);
  await page.waitForTimeout(300);
  await page.mouse.wheel(0, 100_000);
}

test("l'accueil n'a pas de languette : elle n'envahit pas l'arrivée sur le site", async ({ page }) => {
  await page.goto("/?languette");
  await page.waitForTimeout(1_500);
  await expect(page.getByRole("button", { name: /^Un mot à l’auteur/ })).toHaveCount(0);
});

test("la languette sort à la fin d'un article et envoie un mot à l'auteur, comme un message de contact", async ({ page }) => {
  const sent: { reason: string; message: string }[] = [];
  await page.route("**/api/contact", async (route) => {
    sent.push(route.request().postDataJSON());
    await route.fulfill({ status: 201, json: { message: "Merci" } });
  });
  await page.goto(ARTICLE);
  await page.waitForTimeout(1_000);
  // Pas à l'arrivée : seulement une fois l'article lu
  await expect(page.getByRole("button", { name: /^Un mot à l’auteur/ })).toHaveCount(0);
  await lireJusquAuBout(page);

  const onglet = page.getByRole("button", { name: /^Un mot à l’auteur : Bonne lecture/ });
  await expect(onglet).toBeVisible({ timeout: 10_000 });
  await onglet.click();
  const carte = page.getByRole("complementary", { name: "Un mot à l’auteur" });
  await carte.getByRole("textbox").fill("Bravo pour le site");
  await carte.getByRole("button", { name: "Envoyer à l’auteur" }).click();

  await expect(carte).toContainText("Merci, ça me fait vraiment plaisir !");
  expect(sent).toHaveLength(1);
  expect(sent[0].reason).toBe("mot");
  expect(sent[0].message).toContain("Bravo pour le site");
});

test("sans « ?languette », un navigateur piloté ne voit pas la languette", async ({ page }) => {
  await page.goto("/");
  await page.waitForTimeout(7_000);
  await expect(page.getByRole("button", { name: /^Un mot à l’auteur/ })).toHaveCount(0);
});

test("« Quoi de neuf ? » : trois nouvelles sur l'accueil, la page complète depuis le pied de page", async ({ page }) => {
  await page.goto("/");
  const bloc = page.getByRole("region", { name: "Quoi de neuf ?" });
  await expect(bloc.getByRole("listitem")).toHaveCount(3);

  await page.getByRole("contentinfo").getByRole("link", { name: /^Quoi de neuf/ }).click();
  await expect(page).toHaveURL(/\/quoi-de-neuf$/);
  await expect(page.getByRole("heading", { level: 1, name: "Quoi de neuf ?" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Pourquoi les IA ratent leurs mots fléchés" })).toBeVisible();
});

test("sur « Qui fait le site » et « Quoi de neuf ? », la languette sort à chaque visite, même fermée ailleurs", async ({ page }) => {
  await page.goto(ARTICLE);
  await lireJusquAuBout(page);
  await page.getByRole("button", { name: "Ne plus afficher" }).click();
  for (const adresse of ["/a-propos?languette", "/quoi-de-neuf?languette"]) {
    await page.goto(adresse);
    await expect(page.getByRole("button", { name: /^Un mot à l’auteur/ })).toBeVisible();
  }
});
