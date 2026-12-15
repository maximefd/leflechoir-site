"use client";

import { ErrorContent } from "@/components/layout/error-content";
import { site } from "@/config/site";
import "./globals.css";

// Une erreur dans la mise en page elle-même : celle-ci remplace tout le document, d'où <html> et <body>
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  return (
    <html lang={site.lang}>
      <body className="min-h-screen bg-background font-sans antialiased">
        <ErrorContent error={error} />
      </body>
    </html>
  );
}
