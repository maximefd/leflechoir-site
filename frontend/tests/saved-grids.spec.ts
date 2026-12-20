import { expect, test } from "@playwright/test";

/**
 * Générer une grille sans compte, s'inscrire, la conserver, la retrouver, la supprimer (#24).
 *
 * Le parcours commence en invité : c'est le cas où l'on perdait sa grille — générée, appréciée,
 * puis envolée pendant l'inscription.
 *
 * Comme `dictionaries.spec.ts`, ce parcours crée un compte jetable ; `RATELIMIT_REGISTER` vaut
 * « 5 par heure », donc enchaîner les exécutions en local finit par buter sur le quota.
 */
test("une grille générée se conserve et se retrouve", async ({ page }) => {
  test.setTimeout(120_000);

  await page.goto("/grid");
  // Les mots imposés sont une option, et l'écran le dit
  await expect(page.getByRole("heading", { name: /Tes mots\s*\(facultatif\)/ })).toBeVisible();
  // Le bouton radio est masqué sous sa vignette : c'est elle qu'on clique, comme un visiteur
  await page.locator("label").filter({ hasText: /^Petite\s*7\s*×\s*9$/ }).click();
  await expect(page.getByRole("radio", { name: /7\s*×\s*9/ })).toBeChecked();

  // Un mot facile arrive obligatoire ; un mot qui ferait tomber les chances sous 70 %, souhaité
  const mot = page.getByLabel("Mot à placer dans la grille");
  await mot.fill("PORTE");
  await mot.press("Enter");
  await expect(page.getByRole("button", { name: "PORTE obligatoire" })).toHaveAttribute("aria-pressed", "true");
  // On attend la décision elle-même : avant elle, le mot est déjà affiché non coché
  const decision = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/grids/difficulty") &&
      (response.request().postData() ?? "").includes("ANTICONSTITUTIONNEL"),
  );
  await mot.fill("ANTICONSTITUTIONNEL");
  await mot.press("Enter");
  await decision;
  await expect(page.getByRole("button", { name: "ANTICONSTITUTIONNEL obligatoire" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  // La grille du parcours se génère sans mot imposé : on les retire
  await page.getByRole("button", { name: "Retirer PORTE" }).click();
  await page.getByRole("button", { name: "Retirer ANTICONSTITUTIONNEL" }).click();

  await page.getByRole("button", { name: "Générer la grille" }).click();
  // Budget serveur : 20 s, et la première génération charge le lexique
  await expect(page.getByRole("heading", { name: "Ta grille, 7 × 9" })).toBeVisible({ timeout: 60_000 });
  // Le premier des mots de la grille : son sens (ADR 0028) arrive après, dans le même élément de liste
  const premierMot = page.locator("section[aria-labelledby='mots-grille'] li span.font-grille").first();
  const firstWord = (await premierMot.textContent())?.trim();

  // Enregistrer demande un compte ; l'inscription ramène à la grille, qui a attendu
  await page.getByRole("button", { name: "Enregistrer la grille" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Créer un compte gratuit" }).click();
  await expect(page).toHaveURL(/\/register\?next=%2Fgrid/);
  await page.getByLabel("Email").fill(`grilles_${Date.now()}@test.com`);
  await page.getByLabel("Mot de passe").fill("TestPassword123");
  await page.getByRole("button", { name: "Créer un compte" }).click();
  await expect(page).toHaveURL(/\/grid$/);
  await expect(page.getByTestId("menu-compte")).toHaveAttribute("data-connecte", "oui");
  await expect(premierMot).toHaveText(firstWord ?? "");
  await expect(page.getByRole("radio", { name: /7\s*×\s*9/ })).toBeChecked();

  await page.getByRole("button", { name: "Enregistrer la grille" }).click();
  await expect(page.getByRole("link", { name: "Enregistrée dans Mes grilles" })).toBeVisible();

  // L'étape suivante est proposée franchement, et elle commence par la relecture des mots
  await page.getByRole("button", { name: "Relire et écrire les définitions" }).click();
  await expect(page).toHaveURL(/\/grids\/edit\?id=\d+/);
  await expect(page.getByRole("button", { name: /Remplir la grille/ })).toHaveAttribute("aria-current", "step");

  await page.goto("/grids");
  // Le compte est neuf : sa seule grille est celle du parcours, reconnue à sa silhouette
  const saved = page.getByRole("listitem").filter({ has: page.getByRole("img", { name: /Silhouette d'une grille 7 sur 9/ }) });
  await expect(saved).toBeVisible();
  // La liste ne transporte que des résumés : l'avancement des définitions est ce qu'on y cherche
  await expect(saved.getByText(/définition|Définitions complètes/)).toBeVisible();
  // Et sa silhouette, dessinée depuis la forme envoyée avec le résumé — c'est ce qu'on reconnaît
  await expect(saved.getByRole("img", { name: /Silhouette d'une grille 7 sur 9/ })).toBeVisible();

  // Archiver range la grille sans rien perdre : elle sort de la liste de travail, pas de la base
  await saved.getByRole("button", { name: "Archiver" }).click();
  await expect(page.getByText(/Aucune grille ne correspond/)).toBeVisible();
  await page.getByRole("button", { name: "Voir les grilles archivées" }).click();
  await expect(saved).toBeVisible();

  await saved.getByRole("button", { name: /^Supprimer / }).click();
  await expect(page.getByText(/Aucune grille rangée ici|Aucune grille ne correspond/)).toBeVisible();
});
