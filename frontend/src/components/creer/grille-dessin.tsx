import { cn } from "@/lib/utils";

/**
 * Une petite grille d'illustration (pages Créer), dessinée d'après une chaîne par ligne : « # » une case pleine (case
 * définition grisée en mots fléchés, case noire en mots croisés), « . » une case vide, une lettre sinon. Image fixe :
 * angles droits, traits à l'encre, lettres de la solution en Archivo Narrow, mots mis en avant en jaune.
 */
export function GrilleDessin({
  lignes,
  jaune = [],
  pale = [],
  genre = "fleches",
  taille = 30,
  className,
}: {
  lignes: string[];
  /** Les cases « x-y » en jaune (#ffe14a) */
  jaune?: string[];
  /** Les cases « x-y » en jaune pâle (là où un mot entre encore) */
  pale?: string[];
  genre?: "fleches" | "croises";
  /** Côté d'une case, en pixels */
  taille?: number;
  className?: string;
}) {
  const largeur = Math.max(...lignes.map((ligne) => ligne.length));
  return (
    <div
      aria-hidden
      className={cn("inline-grid border-[3px] border-foreground bg-foreground", className)}
      style={{ gridTemplateColumns: `repeat(${largeur}, ${taille}px)`, gap: 1 }}
    >
      {lignes.flatMap((ligne, y) =>
        [...ligne.padEnd(largeur, ".")].map((car, x) => {
          const cle = `${x}-${y}`;
          const plein = car === "#";
          return (
            <span
              key={cle}
              className={cn(
                "flex items-center justify-center font-grille leading-none font-bold",
                plein ? (genre === "croises" ? "bg-foreground" : "bg-case-def") : jaune.includes(cle) ? "bg-jaune" : pale.includes(cle) ? "bg-[#fff1a8]" : "bg-background",
              )}
              style={{ width: taille, height: taille, fontSize: taille * 0.62 }}
            >
              {plein || car === "." ? "" : car}
            </span>
          );
        }),
      )}
    </div>
  );
}
