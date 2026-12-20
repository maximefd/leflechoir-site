import { apiFetch } from "@/lib/api-client";

export type Dictionnaire = { id: number; name: string; is_active: boolean; word_count: number; apercu: string[] };
export type MotPerso = { id: number; mot: string; mot_affiche: string; definition: string | null };

/** Le dictionnaire que le serveur crée pour tout compte neuf : vide, il se renomme au lieu d'en créer un autre */
export const PAR_DEFAUT = "Dictionnaire par défaut";

export const listerDictionnaires = (): Promise<Dictionnaire[]> => apiFetch("/api/dictionaries");
export const listerMots = (id: number): Promise<MotPerso[]> => apiFetch(`/api/dictionaries/${id}/words`);
export const ajouterMot = (id: number, mot: string, definition: string): Promise<MotPerso> =>
  apiFetch(`/api/dictionaries/${id}/words`, { method: "POST", body: { mot, definition } });
export const retirerMot = (id: number, motId: number) => apiFetch(`/api/dictionaries/${id}/words/${motId}`, { method: "DELETE" });
export const supprimerDictionnaire = (id: number) => apiFetch(`/api/dictionaries/${id}`, { method: "DELETE" });
export const renommerDictionnaire = (id: number, name: string): Promise<Dictionnaire> =>
  apiFetch(`/api/dictionaries/${id}`, { method: "PATCH", body: { name } });
export const activerDictionnaire = (id: number) => apiFetch(`/api/dictionaries/${id}`, { method: "PATCH", body: { is_active: true } });
export const creerDictionnaire = (name: string): Promise<Dictionnaire> => apiFetch("/api/dictionaries", { method: "POST", body: { name } });

/** Les lettres d'un mot, sans tiret ni espace (SAINT-MALO : 9 lettres) */
export const lettres = (mot: string) => mot.replace(/[^\p{L}]/gu, "").length;

/** Le plus grand côté d'une grille (Générer « Sur mesure », éditeur) : un mot plus long n'y entre jamais. */
export const LETTRES_MAX_GRILLE = 20;
