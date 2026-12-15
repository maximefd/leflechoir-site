import { redirect } from "next/navigation";

/**
 * Outils s'est fondu dans Créer (grande mise à jour, décembre 2026). En ligne, `out/_redirects` répond par une
 * redirection permanente ; cette page ne sert qu'au développement et aux anciens liens servis sans elle.
 */
export default function OutilsPage() {
  redirect("/creer");
}
