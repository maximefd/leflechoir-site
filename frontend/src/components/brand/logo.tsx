import { useId } from "react";

/**
 * Le logo du site (charte B7, validé le 09/12/2026) : une flèche coudée vers le bas, à l'encre, d'un trait tremblé,
 * sur l'aplat jaune ; derrière, la grille entière en grisé et la case de définition en haut à gauche, en jaune vif.
 * `fleche` : la flèche seule, sans grille, pour les petites tailles (sous 48 px hors en-tête).
 * Le dessin vient de la charte ; le nom du site, lui, vient de la configuration (`site.name`).
 */
export function LogoMark({ size = 36, fleche = false, className }: { size?: number; fleche?: boolean; className?: string }) {
  const id = useId().replace(/:/g, "");
  const filtre = `logo-f-${id}`;
  const coupe = `logo-c-${id}`;
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" className={className} style={{ display: "block", flexShrink: 0 }}>
      <rect width="120" height="120" rx="26" fill="#ffe14a" />
      <defs>
        <filter id={filtre} filterUnits="userSpaceOnUse" x="-10" y="-10" width="140" height="140">
          <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves={1} seed={4} result="o" />
          <feDisplacementMap in="SourceGraphic" in2="o" scale="2.52" xChannelSelector="R" yChannelSelector="G" result="d" />
          <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves={2} seed={9} result="g" />
          <feDisplacementMap in="d" in2="g" scale="0.63" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <clipPath id={coupe}>
          <rect width="120" height="120" rx="26" />
        </clipPath>
      </defs>
      {!fleche && (
        <g clipPath={`url(#${coupe})`}>
          <g filter={`url(#${filtre})`}>
            <rect x="-2" y="-2" width="32" height="32" fill="#ffc929" />
            <g opacity="0.2" fill="none" stroke="#17150f" strokeWidth="2">
              <path d="M0 30H120 M30 0V120 M0 60H120 M60 0V120 M0 90H120 M90 0V120" />
            </g>
          </g>
        </g>
      )}
      <g filter={`url(#${filtre})`} fill="none" stroke="#17150f" strokeLinecap="round" strokeLinejoin="round" strokeWidth="14">
        <path d="M25.5 37.2C37 35.4 51.6 36.9 65.8 35.4C67.2 50.5 65.3 70.2 66.4 88.8" />
        <path d="M43.2 69.6C50.6 76.2 58.4 83.4 66.3 90.4C73.6 83.1 80.2 76.8 88.9 67.6" />
      </g>
    </svg>
  );
}
