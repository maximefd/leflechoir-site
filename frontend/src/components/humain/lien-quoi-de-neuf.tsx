"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { nouveauteRecente } from "@/content/nouveautes";

/**
 * Le lien « Quoi de neuf ? » du pied de page, avec un point jaune pendant la semaine qui suit une nouvelle (lot 6).
 * La date se lit dans le navigateur : le site est un export statique, construit avant la nouvelle parfois.
 */
export function LienQuoiDeNeuf({ className }: { className?: string }) {
  const [recente, setRecente] = useState(false);
  useEffect(() => setRecente(nouveauteRecente(new Date())), []);
  return (
    <Link href="/quoi-de-neuf" className={`${className ?? ""} inline-flex items-center gap-2`}>
      Quoi de neuf&nbsp;?
      {recente && (
        <span className="size-2 rounded-full bg-jaune-vif ring-1 ring-encre/30" role="img" aria-label="(une nouveauté cette semaine)" />
      )}
    </Link>
  );
}
