/**
 * Où revenir après la connexion ou l'inscription (`/login?next=/grid?taille=7x9`).
 *
 * Toute entrée vers `/login` et `/register` passe par `withNext` (ou par `AuthLink`, qui l'appelle avec la page
 * courante) : on revient sur la page d'origine, **avec sa requête** (`?id=`, `?motif=`…) et son ancre. Ce qui n'est
 * pas dans l'adresse se garde ailleurs, page par page : la dernière grille générée (last-grid.ts), le brouillon
 * (draft-grid.ts), la saisie en cours de l'éditeur (saisie-en-cours.ts).
 *
 * Seul un chemin **interne** est suivi : `//exemple.com` ou `https://…` feraient de la page de
 * connexion un tremplin vers un autre site. Sans paramètre valable, on retourne à l'accueil.
 *
 * On juge l'adresse telle que le navigateur la lira, pas son texte : l'analyseur d'URL retire
 * tabulations et retours à la ligne, et lit « \ » comme « / ». Ainsi `/⇥/exemple.com` devient
 * `//exemple.com`, qu'un simple test sur le texte laissait passer.
 */

/** Les pages du compte qui mènent ailleurs : on n'y revient jamais après coup, on suit leur propre `next`. */
const AUTH_PAGES = ["/login", "/register", "/forgot-password", "/reset-password", "/verify-email"];

const isAuthPage = (pathname: string) => AUTH_PAGES.some((page) => pathname === page || pathname === `${page}/`);

/** Le chemin interne désigné par `next`, ou null s'il est absent, externe ou une page du compte (pas de boucle). */
export function safeNext(next: string | null, origin: string): string | null {
  if (!next || !next.startsWith("/")) return null;
  let target: URL;
  try {
    target = new URL(next, origin);
  } catch {
    return null;
  }
  if (target.origin !== origin || isAuthPage(target.pathname)) return null;
  return target.pathname + target.search + target.hash;
}

export function nextPath(fallback = "/"): string {
  if (typeof window === "undefined") return fallback;
  return safeNext(new URLSearchParams(window.location.search).get("next"), window.location.origin) ?? fallback;
}

/** Le lien vers une page d'authentification qui ramène ici ensuite. L'accueil n'a pas besoin d'être dit. */
export function withNext(page: "/login" | "/register", next: string) {
  return next && next !== "/" ? `${page}?next=${encodeURIComponent(next)}` : page;
}

/**
 * Où revenir depuis la page courante : elle-même, requête et ancre comprises. Depuis une page du compte (passer de
 * la connexion à l'inscription), c'est sa propre destination qui continue, pour que `next` survive à la bascule.
 */
export function returnPath(): string {
  if (typeof window === "undefined") return "/";
  const { pathname, search, hash } = window.location;
  if (isAuthPage(pathname)) return nextPath("/");
  return pathname + search + hash;
}

/** Le lien vers la connexion ou l'inscription qui ramène à la page courante. */
export function authHref(page: "/login" | "/register"): string {
  return withNext(page, returnPath());
}
