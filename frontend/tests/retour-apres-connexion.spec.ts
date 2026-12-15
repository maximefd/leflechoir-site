import { expect, test } from "@playwright/test";
import { safeNext, withNext } from "../src/lib/next-path";
import { askAfterWork, meaningfulWork } from "../src/lib/bon-moment";

/**
 * Après la connexion ou l'inscription, on revient sur la page d'où l'on venait, avec sa requête (ADR 0038).
 * Les deux premiers tests sont unitaires (pas de navigateur) : les fonctions pures qui décident du retour et de
 * l'invitation au compte.
 */

const ORIGIN = "https://exemple.fr";

test("le retour garde la requête et l'ancre, et refuse ce qui sort du site", () => {
  expect(safeNext("/grids/edit?id=12", ORIGIN)).toBe("/grids/edit?id=12");
  expect(safeNext("/search?motif=CH%3FT#resultats", ORIGIN)).toBe("/search?motif=CH%3FT#resultats");
  for (const dangerous of ["//exemple.com", "https://exemple.com", "/\\exemple.com", "/\t/exemple.com", "grids", ""]) {
    expect(safeNext(dangerous, ORIGIN)).toBeNull();
  }
  // Jamais vers une page du compte : on y tournerait en rond
  expect(safeNext("/login?next=/grid", ORIGIN)).toBeNull();
  expect(safeNext("/register", ORIGIN)).toBeNull();

  expect(withNext("/login", "/grid?taille=7x9")).toBe("/login?next=%2Fgrid%3Ftaille%3D7x9");
  expect(withNext("/register", "/")).toBe("/register");
});

test("l'invitation au compte vient après un vrai travail, jamais avant, et pas après un refus", () => {
  expect(meaningfulWork({ fillRatio: 0, definitions: 0 })).toBe(false);
  expect(meaningfulWork({ fillRatio: 0.49, definitions: 0 })).toBe(false);
  expect(meaningfulWork({ fillRatio: 0.5, definitions: 0 })).toBe(true);
  expect(meaningfulWork({ fillRatio: 0.1, definitions: 1 })).toBe(true);
  expect(askAfterWork({ fillRatio: 0.8, definitions: 3 }, true)).toBe(false);
  expect(askAfterWork({ fillRatio: 0.8, definitions: 3 }, false)).toBe(true);
});

test("se connecter depuis une recherche y ramène, motif compris, même en passant par l'inscription", async ({ page }) => {
  await page.goto("/search");
  await page.getByRole("searchbox", { name: "Motif à rechercher" }).fill("CH?T");
  await expect(page).toHaveURL(/motif=CH%3FT/);

  await page.getByTestId("menu-compte").click();
  await page.getByTestId("login-button-link").click();
  await expect(page).toHaveURL(/\/login\?next=%2Fsearch%3Fmotif%3DCH%253FT/);

  // La bascule vers l'inscription garde la destination
  await page.getByRole("link", { name: "S'inscrire" }).click();
  await expect(page).toHaveURL(/\/register\?next=%2Fsearch%3Fmotif%3DCH%253FT/);
  await page.getByLabel("Email").fill(`retour_${Date.now()}@test.com`);
  await page.getByLabel("Mot de passe").fill("TestPassword123");
  await page.getByRole("button", { name: "Créer un compte" }).click();

  await expect(page).toHaveURL(/\/search\?motif=CH%3FT$/, { timeout: 15_000 });
  await expect(page.getByRole("searchbox", { name: "Motif à rechercher" })).toHaveValue("CH?T");
});
