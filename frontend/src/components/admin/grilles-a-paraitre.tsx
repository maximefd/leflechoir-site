"use client";

import Link from "next/link";
import { Group, Section } from "@/components/admin/parts";
import { linkClass } from "@/components/legal/section";
import { GRILLES, aujourdhui } from "@/content/grilles";
import { titreDuJour } from "@/lib/seo";

/**
 * Les grilles du jour pas encore parues (ADR 0026) : l'administrateur les ouvre en avant-première, pour les relire
 * ou les essayer. Le stock vient du site lui-même (content/grilles), pas de l'API.
 */
export function GrillesAParaitre() {
  const jour = aujourdhui();
  const aVenir = GRILLES.filter((grille) => grille.date > jour).reverse();
  return (
    <Group id="grilles-a-paraitre" title={`Grilles à paraître (${aVenir.length})`}>
      <Section title="Grilles du jour en avant-première"
        description="Elles ne s'ouvrent avant leur jour que pour toi ; les visiteurs voient « Cette grille paraîtra le … ».">
        {aVenir.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucune grille d&apos;avance : le stock est épuisé.</p>
        ) : (
          <ul className="grid gap-1 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {aVenir.map((grille) => (
              <li key={grille.date}>
                <Link href={`/jouer/${grille.date}`} className={linkClass}>
                  {titreDuJour(grille.date).replace("Mots fléchés du ", "")}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </Group>
  );
}
