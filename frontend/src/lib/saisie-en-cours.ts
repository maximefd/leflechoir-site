/**
 * Une saisie pas encore enregistrée, gardée le temps de l'onglet (sessionStorage).
 *
 * Une session qui expire en pleine frappe remplace l'écran par l'invitation à se connecter : sans cela, la phrase en
 * cours (une définition, une note) serait perdue au retour. Elle est relue à la réouverture de la page, puis oubliée
 * dès que l'API l'a enregistrée. Rien ne sort de l'onglet ; un stockage refusé ne fait rien échouer.
 */
const PREFIX = "terminator:saisie:";

export function keepTyping(key: string, value: unknown) {
  try {
    sessionStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Stockage refusé : la saisie ne survivra qu'en mémoire
  }
}

export function readTyping<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function forgetTyping(key: string) {
  try {
    sessionStorage.removeItem(PREFIX + key);
  } catch {
    // Rien à oublier
  }
}
