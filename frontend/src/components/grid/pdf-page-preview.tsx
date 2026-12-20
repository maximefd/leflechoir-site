"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { LogoMark } from "@/components/brand/logo";
import { GRID_FONT } from "@/components/grid/grid-svg";
import { site } from "@/config/site";
import {
  bandeauDe,
  echelleDe,
  gridTopOf,
  pageOf,
  piedDe,
  placeDeLaGrille,
  teinteOf,
  type PageFormat,
  type PdfLook,
} from "@/lib/grid-export";

const ENCRE = "#17150f";
const ATTENUE = "#555046";

/**
 * La page 1 du PDF, telle qu'elle sortira (choix de l'auteur, 20/12/2026) : le style, la teinte et le format se voient
 * dès qu'on clique, avant d'imprimer. Les mesures sont celles de grid-export.ts, en points, rapportées à la largeur de
 * la page (unités `cqw`) ; la grille est placée par la même fonction que dans le PDF (`placeDeLaGrille`).
 *
 * `children` est le dessin de la grille (GridSvg), qui reste interactif : à l'étape 3, on y choisit toujours la case
 * d'un numéro du mot mystère.
 */
export function PdfPagePreview({
  format,
  look,
  title,
  subtitle,
  children,
  className = "w-full",
}: {
  format: PageFormat;
  look: PdfLook;
  title: string;
  subtitle?: string;
  children: ReactNode;
  className?: string;
}) {
  const page = pageOf(format);
  const k = echelleDe(page);
  const m = page.margin;
  const teinte = teinteOf(look.teinte);
  const couleurs = look.style === "couleurs";
  const u = (pt: number) => `${(pt / page.width) * 100}cqw`;

  // Les proportions du dessin de la grille, lues sur le SVG rendu : la rangée du mot mystère l'allonge
  const gridRef = useRef<HTMLDivElement>(null);
  const [shape, setShape] = useState({ ratio: 1, gridTop: 0 });
  useLayoutEffect(() => {
    const svg = gridRef.current?.querySelector("svg");
    if (!svg) return;
    const box = svg.viewBox.baseVal;
    if (!box?.width) return;
    const next = { ratio: box.height / box.width, gridTop: gridTopOf(svg) / box.width };
    setShape((shape) => (shape.ratio === next.ratio && shape.gridTop === next.gridTop ? shape : next));
    // Le dessin change avec la grille (mot mystère ajouté, définition plus longue) : relu à chaque nouveau dessin
  }, [children]);
  const place = placeDeLaGrille(page, look.style, shape.ratio);
  const gridTop = shape.gridTop * place.width;

  const at = (x: number, y: number, extra: CSSProperties = {}): CSSProperties => ({
    position: "absolute",
    left: u(x),
    top: u(y),
    ...extra,
  });
  const pied = piedDe(page);
  const titleSize = (couleurs ? 26 : 44) * k;
  const logo = (couleurs ? 40 : 34) * k;

  return (
    <div
      className={`relative overflow-hidden shadow-[0_8px_28px_rgba(23,21,15,0.18)] ${className}`}
      style={{
        aspectRatio: `${page.width} / ${page.height}`,
        containerType: "inline-size",
        background: couleurs ? "#ffffff" : teinte.accent,
        color: ENCRE,
      }}
      data-testid="apercu-pdf"
      aria-label={`Aperçu de la page à imprimer : ${couleurs ? "en couleurs" : "affiche"}, teinte ${teinte.label}, ${format.toUpperCase()}`}
    >
      {/* Le haut de la page */}
      {couleurs ? (
        <>
          <div style={at(0, 0, { width: "100%", height: u(bandeauDe(page)), background: teinte.clair })} />
          <div style={at(0, 0, { width: "100%", height: u(7 * k), background: teinte.accent })} />
          <p
            className="truncate font-sans font-extrabold leading-none"
            style={at(m, m + 18 * k - titleSize * 0.78, { fontSize: u(titleSize), maxWidth: u(page.width - m * 2 - logo - 12 * k) })}
          >
            {title}
          </p>
          <div style={at(page.width - m - logo, m - 8 * k, { width: u(logo), height: u(logo) })}>
            <LogoMark fleche className="size-full" />
          </div>
        </>
      ) : (
        <>
          <p
            className="truncate font-sans font-extrabold leading-none"
            style={at(m - 3 * k, m + 30 * k - titleSize * 0.78, { fontSize: u(titleSize), maxWidth: u(page.width - m * 2 + 3 * k) })}
          >
            {title}
          </p>
          <div style={at(m, m + 44 * k - 1.5 * k, { width: u(page.width - m * 2), height: u(3 * k), background: ENCRE })} />
          <div style={at(page.width - m - logo, m + 52 * k, { width: u(logo), height: u(logo) })}>
            <LogoMark fleche className="size-full" />
          </div>
        </>
      )}
      {subtitle && (
        <span
          className="whitespace-nowrap rounded-full font-bold leading-none"
          style={at(m, (couleurs ? m + 38 * k : m + 66 * k) - 11 * k, {
            fontFamily: GRID_FONT,
            fontSize: u(10.5 * k),
            height: u(16 * k),
            padding: `${u(3 * k)} ${u(8 * k)} 0`,
            background: couleurs ? "#ffffff" : ENCRE,
            color: couleurs ? ENCRE : teinte.accent,
          })}
        >
          {subtitle}
        </span>
      )}

      {/* La grille, posée comme une carte sur son ombre, sous la rangée du mot mystère */}
      <div
        style={at(place.x + place.shadow, place.top + gridTop + place.shadow, {
          width: u(place.width),
          height: u(place.height - gridTop),
          background: couleurs ? teinte.ombre : ENCRE,
        })}
      />
      <div ref={gridRef} style={at(place.x, place.top, { width: u(place.width) })}>
        {children}
      </div>

      {/* Le pied de page */}
      {couleurs && (
        <>
          <div style={at(0, pied - 16 * k, { width: "100%", height: u(page.height - pied + 16 * k), background: teinte.clair })} />
          <div style={at(0, page.height - 4 * k, { width: "100%", height: u(4 * k), background: teinte.accent })} />
        </>
      )}
      {!couleurs && <div style={at(m, pied - 14 * k, { width: u(page.width - m * 2), height: u(0.75 * k), background: ENCRE })} />}
      <div
        className="flex items-end whitespace-nowrap leading-none"
        style={at(m, pied - 9 * k + 1.5 * k, { width: u(page.width - m * 2), height: u(9 * k), fontSize: u(8.5 * k), gap: u(4 * k) })}
      >
        <span style={{ width: u(9 * k), height: u(9 * k), flex: "none" }}>
          <LogoMark fleche className="size-full" />
        </span>
        <span className="font-sans font-extrabold">{site.name}</span>
        <span style={{ fontFamily: GRID_FONT, color: ATTENUE, marginLeft: u(2 * k) }}>{new URL(site.url).host}</span>
        <span className="ml-auto" style={{ fontFamily: GRID_FONT, color: ATTENUE }}>
          Page 1
        </span>
      </div>
    </div>
  );
}
