import { jsPDF } from "jspdf";
import { svg2pdf } from "svg2pdf.js";

import { GRID_FONT } from "@/components/grid/grid-svg";
import { site } from "@/config/site";
import { trackPdfExport } from "@/lib/audience";

/**
 * Export d'une grille : PDF vectoriel et fichier de travail.
 *
 * Le PDF part du **même SVG que l'écran** — pas de second rendu à maintenir, et un trait net à
 * n'importe quelle taille d'impression. La police du dessin y est **embarquée** : sans elle, le
 * convertisseur retombait sur une serif large, et un texte calé à l'écran débordait sur le papier.
 */
const A4 = { width: 595.28, height: 841.89 }; // points, portrait
const MARGIN = 46;

/** Les formats de l'étape 3 (maquettes B7) : A3 pour l'afficher, A5 pour la glisser dans une carte. */
export type PageFormat = "a3" | "a4" | "a5";
const PAGES: Record<PageFormat, { width: number; height: number; margin: number }> = {
  a3: { width: 841.89, height: 1190.55, margin: 60 },
  a4: { ...A4, margin: MARGIN },
  a5: { width: 419.53, height: 595.28, margin: 30 },
};
/** La police des titres du site (Archivo, très gras), pour le titre de la page */
const TITLE_FONT = "ArchivoTitre";

/** Charte B7 (maquette S-Editeur-Etape3, « le vrai PDF ») : fond blanc, filet jaune en haut, logo discret en bas */
/** Le jaune du logo : la marque ne change pas avec la teinte */
const JAUNE = "#ffe14a";
const ENCRE = "#17150f";
const ATTENUE = "#555046";

/**
 * Le style du PDF, choisi à l'impression (choix de l'auteur, 15/12/2026, parmi six maquettes) : « En couleurs » par
 * défaut, « Affiche » pour oser. `definition` est le fond des cases définitions, passé au dessin de la grille
 * (`GridSvg.definitionFill`).
 */
export type PdfStyle = "couleurs" | "affiche";
export const PDF_STYLES: { id: PdfStyle; label: string; hint: string }[] = [
  { id: "couleurs", label: "En couleurs", hint: "Bandeau, pied de page et logo" },
  { id: "affiche", label: "Affiche", hint: "Toute la page en couleur" },
];
export const DEFAULT_PDF_STYLE: PdfStyle = "couleurs";

/**
 * La teinte du PDF, dans les deux styles (choix de l'auteur, 20/12/2026) : `accent` colore le filet et la pastille
 * « Solution » (En couleurs) ou toute la page (Affiche) ; `clair` le bandeau, le pied et les cases définitions ;
 * `ombre` l'ombre de la grille en couleurs (l'affiche garde son ombre noire). Citron est la teinte d'origine.
 */
export type PdfTeinte = "citron" | "corail" | "ciel" | "lavande" | "menthe" | "bonbon";
export type Teinte = { id: PdfTeinte; label: string; accent: string; clair: string; ombre: string };
export const PDF_TEINTES: Teinte[] = [
  { id: "citron", label: "Citron", accent: "#ffe14a", clair: "#e6eee2", ombre: "#c9d8c0" },
  { id: "corail", label: "Corail", accent: "#ff8a6b", clair: "#ffe4da", ombre: "#f4b9a5" },
  { id: "ciel", label: "Ciel", accent: "#78c3f0", clair: "#e0f0fb", ombre: "#b3d8f0" },
  { id: "lavande", label: "Lavande", accent: "#b8a2f2", clair: "#ece6fc", ombre: "#cfc1f4" },
  { id: "menthe", label: "Menthe", accent: "#5fd3a2", clair: "#dcf5e9", ombre: "#a6e2c7" },
  { id: "bonbon", label: "Bonbon", accent: "#ff9bcd", clair: "#ffe6f2", ombre: "#f5bcd8" },
];
export const DEFAULT_PDF_TEINTE: PdfTeinte = "citron";
export const teinteOf = (id: PdfTeinte): Teinte => PDF_TEINTES.find((entry) => entry.id === id) ?? PDF_TEINTES[0];

/** L'allure du PDF : un style et une teinte */
export type PdfLook = { style: PdfStyle; teinte: PdfTeinte };
export const DEFAULT_PDF_LOOK: PdfLook = { style: DEFAULT_PDF_STYLE, teinte: DEFAULT_PDF_TEINTE };
/** Le fond des cases définitions, passé au dessin de la grille (`GridSvg.definitionFill`) */
export const definitionFillOf = (look: PdfLook) => teinteOf(look.teinte).clair;
/** La solution sert à vérifier des lettres : aux trois cinquièmes de la page, elle épargne l'encre */
const SOLUTION_SHARE = 0.6;

const FONTS = [
  { file: "archivo-narrow-500.ttf", family: GRID_FONT, style: "normal" as const },
  { file: "archivo-narrow-700.ttf", family: GRID_FONT, style: "bold" as const },
  { file: "archivo-800.ttf", family: TITLE_FONT, style: "bold" as const },
];

/** Base64 par tranches : `String.fromCharCode(...)` sur 57 Ko d'un coup fait déborder la pile. */
function toBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(binary);
}

async function embedFont(pdf: jsPDF) {
  for (const { file, family, style } of FONTS) {
    const response = await fetch(`/fonts/${file}`);
    if (!response.ok) throw new Error("La police de la grille n'a pas pu être chargée.");
    pdf.addFileToVFS(file, toBase64(await response.arrayBuffer()));
    pdf.addFont(file, family, style);
  }
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

/** Un nom de fichier sûr, tiré du nom que l'auteur a donné à sa grille. */
export function safeFilename(name: string, extension: string) {
  const base = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    // « 7×9 du 15/12/2026 » → « 7x9-du-15-12-2026 » : le signe × et les barres ne disparaissent plus en collant les
    // chiffres (« 79-du-15122026 », tests de la recette du 15/12/2026)
    .replace(/×/g, "x")
    .replace(/[/\\.:]/g, "-")
    .replace(/[^a-zA-Z0-9 _-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
  return `${base || "grille"}.${extension}`;
}

export type Page = { width: number; height: number; margin: number };
export const pageOf = (format: PageFormat): Page => PAGES[format];

/** Ce qui grandit avec la page : le filet, le titre et le pied d'une A3 ne sont pas ceux d'une A5 */
export const echelleDe = (page: Page) => page.width / A4.width;

/** La hauteur du bandeau (En couleurs) : le haut de la page jusque sous le sous-titre */
export const bandeauDe = (page: Page) => page.margin + 62 * echelleDe(page);
/** L'ordonnée où la grille peut commencer, sous le haut de la page */
export const hautDe = (page: Page, style: PdfStyle) =>
  style === "couleurs" ? bandeauDe(page) + 22 * echelleDe(page) : page.margin + 100 * echelleDe(page);
/** La ligne de base du pied de page */
export const piedDe = (page: Page) => page.height - page.margin * 0.75;
/** L'ordonnée au-dessus de laquelle tout doit tenir */
export const basDe = (page: Page) => piedDe(page) - 26 * echelleDe(page);

/**
 * La place de la grille sur la page : centrée, à la plus grande taille qui tienne, `share` de cette taille pour la
 * solution. `ratio` est la hauteur du dessin sur sa largeur. Partagé avec l'aperçu de l'étape 3 (pdf-page-preview.tsx),
 * qui montre ainsi la grille exactement où le PDF la pose.
 */
export function placeDeLaGrille(page: Page, style: PdfStyle, ratio: number, share = 1) {
  const top = hautDe(page, style);
  const bottom = basDe(page);
  // L'ombre de la grille dépasse de quelques points : on lui garde la place
  const shadow = (style === "couleurs" ? 7 : 10) * echelleDe(page);
  const usable = page.width - page.margin * 2;
  const width = Math.min(usable - shadow * 2, (bottom - top - shadow * 2) / ratio) * share;
  return { x: page.margin + (usable - width) / 2, top, width, height: width * ratio, shadow };
}

/**
 * Le haut de la page, avec le titre (libre : le nom de la grille) et le sous-titre. En couleurs : un bandeau sauge sous
 * un filet jaune, le logo à droite, le sous-titre dans une pastille (jaune pour « Solution »). Affiche : la page entière
 * en jaune. Rend l'ordonnée où la grille peut commencer.
 */
function drawHeader(pdf: jsPDF, page: Page, look: PdfLook, title: string, subtitle?: string) {
  const k = echelleDe(page);
  const { style } = look;
  const teinte = teinteOf(look.teinte);
  if (style === "couleurs") {
    const band = bandeauDe(page);
    pdf.setFillColor(teinte.clair);
    pdf.rect(0, 0, page.width, band, "F");
    pdf.setFillColor(teinte.accent);
    pdf.rect(0, 0, page.width, 7 * k, "F");
    const logo = 40 * k;
    drawLogo(pdf, page.width - page.margin - logo, page.margin - 8 * k, logo);
    pdf.setTextColor(ENCRE);
    const line = fitTitle(pdf, title, page.width - page.margin * 2 - logo - 12 * k, 26 * k, 16 * k);
    pdf.text(line, page.margin, page.margin + 18 * k);
    if (subtitle) {
      const y = page.margin + 38 * k;
      pdf.setFont(GRID_FONT, "bold");
      pdf.setFontSize(10.5 * k);
      const width = pdf.getTextWidth(subtitle) + 16 * k;
      pdf.setFillColor(subtitle === "Solution" ? teinte.accent : "#ffffff");
      pdf.roundedRect(page.margin, y - 11 * k, width, 16 * k, 8 * k, 8 * k, "F");
      pdf.text(subtitle, page.margin + 8 * k, y);
    }
    pdf.setTextColor(0);
    return hautDe(page, style);
  }

  // Affiche : toute la page en couleur, un très grand titre souligné d'un trait épais, le sous-titre en pastille noire
  const m = page.margin;
  pdf.setFillColor(teinte.accent);
  pdf.rect(0, 0, page.width, page.height, "F");
  pdf.setTextColor(ENCRE);
  pdf.text(fitTitle(pdf, title, page.width - m * 2 + 3 * k, 44 * k, 24 * k), m - 3 * k, m + 30 * k);
  pdf.setDrawColor(ENCRE);
  pdf.setLineWidth(3 * k);
  pdf.line(m, m + 44 * k, page.width - m, m + 44 * k);
  pdf.setLineWidth(1);
  if (subtitle) {
    const y = m + 66 * k;
    pdf.setFont(GRID_FONT, "bold");
    pdf.setFontSize(10.5 * k);
    const width = pdf.getTextWidth(subtitle) + 16 * k;
    pdf.setFillColor(ENCRE);
    pdf.roundedRect(m, y - 11 * k, width, 16 * k, 8 * k, 8 * k, "F");
    pdf.setTextColor(teinte.accent);
    pdf.text(subtitle, m + 8 * k, y);
  }
  drawLogo(pdf, page.width - m - 34 * k, m + 52 * k, 34 * k);
  pdf.setTextColor(0);
  pdf.setDrawColor(0);
  return hautDe(page, style);
}

/**
 * Le titre sur une ligne, dans la largeur donnée : la taille descend avec la longueur, jusqu'à `min` ; au-delà, le
 * titre est raccourci par « … ». Un nom de grille est libre (« 5×5 à la main du 15/12/2026 ») : sans cela, il sortait
 * de la page.
 */
function fitTitle(pdf: jsPDF, title: string, maxWidth: number, size: number, min: number) {
  pdf.setFont(TITLE_FONT, "bold");
  pdf.setFontSize(size);
  const width = pdf.getTextWidth(title);
  if (width <= maxWidth) return title;
  // Un peu de marge sur la règle de trois : les largeurs arrondies ne doivent pas faire déborder d'un cheveu
  pdf.setFontSize(Math.max(min, (size * maxWidth * 0.98) / width));
  if (pdf.getTextWidth(title) <= maxWidth) return title;
  let text = title;
  while (text.length > 1 && pdf.getTextWidth(`${text.trimEnd()}…`) > maxWidth) text = text.slice(0, -1);
  return `${text.trimEnd()}…`;
}

/** Le logo, dessiné à la main : l'aplat jaune arrondi et la flèche coudée vers le bas, à l'encre */
function drawLogo(pdf: jsPDF, x: number, y: number, size: number) {
  const u = size / 120;
  pdf.setFillColor(JAUNE);
  pdf.roundedRect(x, y, size, size, 26 * u, 26 * u, "F");
  pdf.setDrawColor(ENCRE);
  pdf.setLineWidth(14 * u);
  pdf.setLineCap("round");
  pdf.setLineJoin("round");
  pdf.lines([[41 * u, -1 * u], [0, 53 * u]], x + 25 * u, y + 37 * u, [1, 1], "S", false);
  pdf.lines([[23 * u, 21 * u], [23 * u, -22 * u]], x + 43 * u, y + 69 * u, [1, 1], "S", false);
  pdf.setLineWidth(1);
  pdf.setLineCap("butt");
}

/**
 * Le pied de chaque page : un filet, le logo et le nom du site à gauche, l'adresse du site en gris (lisible après une
 * photocopie : une grille imprimée passe dans des dizaines de mains, accord de l'auteur du 08/10/2026), le numéro de
 * page à droite. Rend l'ordonnée au-dessus de laquelle tout doit tenir.
 */
function drawFooter(pdf: jsPDF, page: Page, look: PdfLook, numero: number) {
  const k = echelleDe(page);
  const { style } = look;
  const teinte = teinteOf(look.teinte);
  const y = piedDe(page);
  // En couleurs, le pied répond au bandeau : une bande claire, bordée de la couleur vive
  if (style === "couleurs") {
    pdf.setFillColor(teinte.clair);
    pdf.rect(0, y - 16 * k, page.width, page.height - y + 16 * k, "F");
    pdf.setFillColor(teinte.accent);
    pdf.rect(0, page.height - 4 * k, page.width, 4 * k, "F");
  }
  pdf.setDrawColor(style === "couleurs" ? teinte.clair : ENCRE);
  pdf.setLineWidth(0.75 * k);
  pdf.line(page.margin, y - 14 * k, page.width - page.margin, y - 14 * k);
  pdf.setLineWidth(1);

  const logo = 9 * k;
  drawLogo(pdf, page.margin, y - logo + 1.5 * k, logo);
  pdf.setFont(TITLE_FONT, "bold");
  pdf.setFontSize(8.5 * k);
  pdf.setTextColor(ENCRE);
  const nameX = page.margin + logo + 4 * k;
  pdf.text(site.name, nameX, y);
  const hostX = nameX + pdf.getTextWidth(site.name) + 6 * k;
  pdf.setFont(GRID_FONT, "normal");
  pdf.setTextColor(ATTENUE);
  pdf.text(new URL(site.url).host, hostX, y);
  pdf.text(`Page ${numero}`, page.width - page.margin, y, { align: "right" });
  pdf.setTextColor(0);
  pdf.setDrawColor(0);
  return basDe(page);
}

/** Une page de grille : l'habillage, puis la grille centrée, à la plus grande taille qui tienne */
async function drawPage(
  pdf: jsPDF,
  svg: SVGSVGElement,
  look: PdfLook,
  title: string,
  subtitle: string | undefined,
  numero: number,
  page: Page = PAGES.a4,
  share = 1,
) {
  const viewBox = svg.viewBox.baseVal;
  const ratio = viewBox.height / viewBox.width;
  drawHeader(pdf, page, look, title, subtitle);
  drawFooter(pdf, page, look, numero);
  const { x, top, width, height, shadow } = placeDeLaGrille(page, look.style, ratio, share);
  // Une ombre décalée, teintée ou noire franche : la grille posée sur la page comme une carte. Sous la grille seule :
  // au-dessus, la rangée du mot mystère reste sur le fond de la page (elle cachait son titre et sa définition)
  const gridTop = (gridTopOf(svg) * width) / viewBox.width;
  pdf.setFillColor(look.style === "couleurs" ? teinteOf(look.teinte).ombre : ENCRE);
  pdf.rect(x + shadow, top + gridTop + shadow, width, height - gridTop, "F");
  await svg2pdf(svg, pdf, { x, y: top, width, height });
}

/** Où commence la grille dans son dessin, sous la rangée du mot mystère (`data-grid-top` de GridSvg) */
export const gridTopOf = (svg: SVGSVGElement) => Number(svg.dataset.gridTop ?? 0) || 0;

/**
 * Écrit le PDF. `blank` et `solution` sont les SVG déjà rendus par la page ; la solution est
 * facultative — une grille qu'on envoie à quelqu'un ne part pas toujours avec sa réponse.
 */
export async function exportPdf(
  name: string,
  blank: SVGSVGElement,
  solution: SVGSVGElement | null,
  format: PageFormat = "a4",
  subtitle?: string,
  look: PdfLook = DEFAULT_PDF_LOOK,
) {
  const pdf = new jsPDF({ unit: "pt", format, orientation: "portrait" });
  await embedFont(pdf);

  await drawPage(pdf, blank, look, name, subtitle, 1, PAGES[format]);
  if (solution) {
    pdf.addPage();
    await drawPage(pdf, solution, look, name, "Solution", 2, PAGES[format], SOLUTION_SHARE);
  }
  pdf.save(safeFilename(name, "pdf"));
  trackPdfExport();
}

/** Une partie des définitions de mots croisés : « Horizontalement » et ses lignes, déjà mises en texte. */
export type CrosswordPrintSection = { title: string; lines: { label: string; text: string }[] };

/** La grille de mots croisés occupe au plus cette part de la hauteur utile : les définitions suivent dessous. */
const CROSSWORD_GRID_SHARE = 0.55;
const CLUE_SIZE = 10.5;
const CLUE_LEADING = 1.35;

/**
 * Le PDF d'une grille de mots croisés (ADR 0039) : le titre, la grille vierge numérotée, puis les définitions,
 * « Horizontalement » et « Verticalement », sur autant de pages qu'il faut ; la solution sur la page suivante si
 * elle est demandée. Les définitions d'une même ligne sont déjà jointes par « – » (`lineText`).
 */
export async function exportCrosswordPdf(
  name: string,
  blank: SVGSVGElement,
  solution: SVGSVGElement | null,
  sections: CrosswordPrintSection[],
  subtitle?: string,
  look: PdfLook = DEFAULT_PDF_LOOK,
) {
  const pdf = new jsPDF({ unit: "pt", format: "a4", orientation: "portrait" });
  await embedFont(pdf);
  const page = PAGES.a4;
  const teinte = teinteOf(look.teinte);

  const usableWidth = A4.width - MARGIN * 2;
  const top = drawHeader(pdf, page, look, name, subtitle);
  let numero = 1;
  const bottom = drawFooter(pdf, page, look, numero);
  const viewBox = blank.viewBox.baseVal;
  const ratio = viewBox.height / viewBox.width;
  const gridWidth = Math.min(usableWidth, ((bottom - top) * CROSSWORD_GRID_SHARE) / ratio);
  const gridHeight = gridWidth * ratio;

  // Centrée : une grille étroite ne se colle pas à la marge de gauche
  await svg2pdf(blank, pdf, { x: MARGIN + (usableWidth - gridWidth) / 2, y: top, width: gridWidth, height: gridHeight });

  let y = top + gridHeight + CLUE_SIZE * 2.2;
  const lineHeight = CLUE_SIZE * CLUE_LEADING;
  const newPage = () => {
    pdf.addPage();
    numero += 1;
    // La suite des définitions garde le fond du style : page en couleur pour l'affiche, filet clair et vif sinon
    pdf.setFillColor(look.style === "affiche" ? teinte.accent : teinte.clair);
    pdf.rect(0, 0, page.width, look.style === "affiche" ? page.height : 18, "F");
    pdf.setFillColor(teinte.accent);
    pdf.rect(0, 0, page.width, 7, "F");
    drawFooter(pdf, page, look, numero);
    y = MARGIN + CLUE_SIZE;
  };

  for (const section of sections) {
    if (section.lines.length === 0) continue;
    // Un titre ne reste pas seul en bas de page : il part avec au moins une ligne
    if (y + lineHeight * 2.5 > bottom) newPage();
    pdf.setFont(GRID_FONT, "bold");
    pdf.setFontSize(CLUE_SIZE + 1);
    pdf.text(section.title.toLocaleUpperCase("fr"), MARGIN, y);
    y += lineHeight * 1.3;

    for (const line of section.lines) {
      const prefix = `${line.label}. `;
      pdf.setFont(GRID_FONT, "bold");
      pdf.setFontSize(CLUE_SIZE);
      const prefixWidth = pdf.getTextWidth(prefix);
      pdf.setFont(GRID_FONT, "normal");
      const wrapped: string[] = pdf.splitTextToSize(line.text, usableWidth - prefixWidth);
      wrapped.forEach((text, index) => {
        if (y > bottom) newPage();
        if (index === 0) {
          pdf.setFont(GRID_FONT, "bold");
          pdf.text(prefix, MARGIN, y);
          pdf.setFont(GRID_FONT, "normal");
        }
        pdf.text(text, MARGIN + prefixWidth, y);
        y += lineHeight;
      });
    }
    y += lineHeight * 0.8;
  }

  if (solution) {
    pdf.addPage();
    await drawPage(pdf, solution, look, name, "Solution", numero + 1, PAGES.a4, SOLUTION_SHARE);
  }
  pdf.save(safeFilename(name, "pdf"));
  trackPdfExport();
}

/** Le fichier de travail : la grille, ses définitions, et de quoi savoir d'où elle vient. */
export function exportJson(name: string, grid: unknown, definitions: Record<string, string>) {
  const content = {
    format: "terminator/grille",
    version: 1,
    name,
    exported_at: new Date().toISOString(),
    grid,
    definitions,
  };
  download(
    new Blob([JSON.stringify(content, null, 2)], { type: "application/json" }),
    safeFilename(name, "json"),
  );
}
