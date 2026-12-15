/**
 * Ce que le compte gratuit apporte : une seule liste, reprise partout où le site en parle (fenêtre « Garde ta grille
 * partout » des maquettes B7, inscription, impression, Chercher un mot). Sans compte, tout se fait déjà sur
 * l'appareil : générer, créer à la main, écrire ses définitions, imprimer (ADR 0038, ADR 0041). Le compte n'ajoute
 * que ce qui suit ; ne pas lui prêter autre chose (check de cohérence du 15/12/2026).
 */
export const AVANTAGES_COMPTE = [
  "Tes grilles sur tous tes appareils, même si tu vides ton navigateur",
  "Partager la grille à un proche pour qu’il la joue en ligne",
  "Tes listes de mots, à retrouver dans tes prochaines grilles",
] as const;

/** La même promesse en une phrase, pour l'inscription */
export const PROMESSE_COMPTE =
  "Retrouve tes grilles sur tous tes appareils, partage-les pour les faire jouer en ligne, et garde tes listes de mots.";
