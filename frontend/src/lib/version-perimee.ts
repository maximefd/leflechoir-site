/**
 * Après une mise en ligne, un onglet resté ouvert garde l'ancienne version du site. Ses fichiers JavaScript n'existent
 * plus chez Cloudflare (chaque déploiement remplace tous les fichiers) : la page suivante ne se charge pas. Recharger
 * la page suffit, elle arrive alors dans la nouvelle version.
 */

/** Gardé le temps de l'onglet : le moment du dernier rechargement automatique. */
export const RELOAD_KEY = "terminator:rechargement-version";
/** Un seul rechargement automatique par minute : si la nouvelle version échoue elle aussi, on ne boucle pas. */
const RELOAD_GAP_MS = 60_000;

/** L'erreur vient-elle d'un fichier de l'ancienne version, introuvable ? */
export function isStaleVersionError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  if (error.name === "ChunkLoadError") return true;
  return /Loading (CSS )?chunk|Failed to load chunk|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i
    .test(error.message);
}

/** Recharge la page une fois ; faux si un rechargement automatique vient déjà d'avoir lieu. */
export function reloadOnce(now = Date.now()): boolean {
  try {
    const last = Number(window.sessionStorage.getItem(RELOAD_KEY) || 0);
    if (now - last < RELOAD_GAP_MS) return false;
    window.sessionStorage.setItem(RELOAD_KEY, String(now));
  } catch {
    // Stockage refusé (navigation privée stricte) : on recharge quand même, une boucle reste impossible à détecter
  }
  window.location.reload();
  return true;
}
