/**
 * L'illustration d'un article en vignette dans la liste des articles (maquette S-Articles) : la grille que montre
 * l'article lui-même (la grille rendue par une IA, la première étape du guide), jamais une grille prise au hasard.
 *
 * Une ligne par rangée : une lettre, « # » pour une case sans lettre hachurée (l'illustration des IA), « > » pour une
 * case de définition, « . » pour une case blanche encore vide.
 */
export type Vignette = { rows: string[]; label: string };

const HACHURES = "repeating-linear-gradient(135deg, #ecebe6 0 3px, #ffffff 3px 6px)";

export function VignetteGrille({ vignette, taille }: { vignette: Vignette; taille: number }) {
  const largeur = Math.max(...vignette.rows.map((row) => row.length));
  return (
    <div
      role="img"
      aria-label={vignette.label}
      className="grid w-max gap-px border-2 border-encre bg-encre"
      style={{ gridTemplateColumns: `repeat(${largeur}, ${taille}px)` }}
    >
      {vignette.rows.flatMap((row, y) =>
        Array.from({ length: largeur }, (_, x) => {
          const c = row[x] ?? ".";
          return (
            <span
              key={`${x}-${y}`}
              style={{ width: taille, height: taille, fontSize: taille * 0.6, ...(c === "#" ? { background: HACHURES } : {}) }}
              className={`flex items-center justify-center font-grille font-bold leading-none ${c === ">" ? "bg-case-def" : c === "#" ? "" : "bg-white"}`}
            >
              {/\p{L}/u.test(c) ? c : ""}
            </span>
          );
        }),
      )}
    </div>
  );
}

/** Le guide, première étape : CONTREBAS à la verticale, BLASON à travers son B (comme dans le guide) */
export const VIGNETTE_GUIDE: Vignette = {
  label: "Le guide, première étape : CONTREBAS à la verticale, BLASON à travers son B",
  rows: [">C.....", ".O.....", ".N.....", ".T.....", ".R.....", ".E.....", ">BLASON", ".A.....", ".S....."],
};
