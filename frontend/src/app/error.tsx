"use client";

import { ErrorContent } from "@/components/layout/error-content";

// Une erreur dans une page : le reste du site (en-tête, pied de page) reste en place
export default function Error({ error }: { error: Error & { digest?: string } }) {
  return <ErrorContent error={error} />;
}
