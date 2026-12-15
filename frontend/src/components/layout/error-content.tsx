"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { reportError } from "@/lib/monitoring";
import { isStaleVersionError, reloadOnce } from "@/lib/version-perimee";

/**
 * La page d'erreur du site, à la place de l'écran anglais de Next (« Application error »). Une erreur due à une mise en
 * ligne récente recharge la page toute seule, une fois ; les autres sont signalées et proposent de recharger.
 */
export function ErrorContent({ error }: { error: Error & { digest?: string } }) {
  const stale = isStaleVersionError(error);
  const [reloading, setReloading] = useState(stale);

  useEffect(() => {
    if (stale && reloadOnce()) return;
    setReloading(false);
    void reportError(error);
  }, [error, stale]);

  return (
    <main className="container mx-auto max-w-xl p-4 py-16 text-center md:p-8 md:py-24">
      {reloading ? (
        <>
          <h1 className="text-[32px] font-extrabold leading-tight tracking-[-0.02em] md:text-[40px]">Le site vient d&apos;être mis à jour</h1>
          <p className="mt-4 text-muted-foreground">La page se recharge…</p>
        </>
      ) : (
        <>
          <h1 className="text-[32px] font-extrabold leading-tight tracking-[-0.02em] md:text-[40px]">Cette page n&apos;a pas pu s&apos;afficher</h1>
          <p className="mt-4 text-muted-foreground">
            {stale
              ? "Le site vient d'être mis à jour. Recharge la page pour passer à la nouvelle version."
              : "Un problème est survenu de notre côté. Recharge la page ; si ça recommence, reviens à l'accueil."}
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button onClick={() => window.location.reload()}>Recharger la page</Button>
            {/* Pas le routeur : un vrai chargement de l'accueil, dans la version à jour */}
            <Button variant="outline" onClick={() => window.location.assign("/")}>Retour à l&apos;accueil</Button>
          </div>
        </>
      )}
    </main>
  );
}
