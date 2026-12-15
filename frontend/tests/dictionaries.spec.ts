import { expect, test } from "@playwright/test";

/**
 * Parcours complet d'un dictionnaire personnel : créer, ajouter un mot, supprimer le dictionnaire.
 *
 * Ce chemin ne s'atteint qu'une fois connecté ; le test crée donc un compte jetable, comme
 * `auth.spec.ts`. L'API et sa base de développement doivent tourner (`make dev-api`).
 *
 * Attention en local : `RATELIMIT_REGISTER` vaut « 5 par heure ». Enchaîner les exécutions finit par
 * faire échouer l'inscription — ce n'est pas le test qui casse, c'est le quota.
 */
const signUp = async (page: import("@playwright/test").Page) => {
  const email = `dico_${Date.now()}@test.com`;
  await page.goto("/register");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mot de passe").fill("TestPassword123");
  await page.getByRole("button", { name: "Créer un compte" }).click();
  await expect(page.getByTestId("menu-compte")).toHaveAttribute("data-connecte", "oui");
};

test("un compte neuf, un dictionnaire, un mot, puis plus rien", async ({ page }) => {
  await signUp(page);
  await page.goto("/dictionaries");

  // La page vide explique avant de demander (maquette S-Dictionnaires) : exemple, trois étapes, trois idées
  await expect(page.getByRole("heading", { name: "En trois étapes" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Trois idées de sujets" })).toBeVisible();

  // Le premier dictionnaire prend la place du « Dictionnaire par défaut » vide que l'API donne à tout compte neuf
  await page.getByRole("button", { name: "Ton premier dictionnaire" }).click();
  await page.getByLabel("Son nom").fill("Musique");
  await page.getByRole("button", { name: "Créer", exact: true }).click();
  await expect(page).toHaveURL(/\/dictionaries\?id=\d+$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Musique");
  await expect(page.getByRole("heading", { name: "Ton premier mot" })).toBeVisible();

  await page.getByLabel("Le mot").fill("TEMPO");
  await page.getByLabel("Sa définition").fill("Il donne la cadence");
  await page.getByRole("button", { name: "Ajouter le mot" }).click();
  await expect(page.getByRole("heading", { name: "1 mot" })).toBeVisible();
  await expect(page.getByText("Il donne la cadence")).toBeVisible();
  await expect(page.getByRole("link", { name: /Générer une grille avec ces mots/ })).toHaveAttribute("href", /\/grid\?dictionnaire=\d+$/);

  // Le lien coche ce dictionnaire dans Générer, même quand une grille précédente est gardée sur l'appareil
  const dico = page.url();
  await page.goto("/grid");
  await expect(page.getByRole("button", { name: "Utiliser le dictionnaire Musique" })).toHaveAttribute("aria-pressed", "false");
  await page.goto(dico);
  await page.getByRole("link", { name: /Générer une grille avec ces mots/ }).click();
  await expect(page).toHaveURL(/\/grid$/);
  await expect(page.getByRole("button", { name: "Utiliser le dictionnaire Musique" })).toHaveAttribute("aria-pressed", "true");
  await page.goto(dico);

  // La carte de la liste compte le mot et le montre
  await page.getByRole("link", { name: "Mes dictionnaires" }).click();
  await expect(page.getByRole("link", { name: /Musique.*1 mot.*TEMPO/ })).toBeVisible();
  await page.getByRole("link", { name: /Musique/ }).click();

  await page.getByRole("button", { name: "Retirer TEMPO" }).click();
  await expect(page.getByRole("heading", { name: "Pas encore de mot" })).toBeVisible();

  await page.getByRole("button", { name: "Supprimer ce dictionnaire" }).click();
  await expect(page.getByText(/Supprimer « Musique » \?/)).toBeVisible();
  await page.getByRole("button", { name: "Supprimer définitivement" }).click();

  // Retour à la liste : l'API en recrée un vide, la page redevient celle du premier passage
  await expect(page).toHaveURL(/\/dictionaries$/);
  await expect(page.getByRole("heading", { name: "Trois idées de sujets" })).toBeVisible();
});

test("les dictionnaires demandent un compte, sans faire croire qu'ils sont vides", async ({ page }) => {
  await page.goto("/dictionaries");

  await expect(page.getByText(/Les dictionnaires demandent un compte gratuit/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Créer un compte" })).toBeVisible();
  await expect(page.getByText("Générer une grille et chercher un mot marchent sans compte.")).toBeVisible();
});
