"use client";

import { AVANTAGES_COMPTE } from "@/content/compte";
import { useRef, useState } from "react";
import { Loader2, Printer } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { GridSvg } from "@/components/grid/grid-svg";
import type { GridData } from "@/components/grid/grid-display";
import { useAuth } from "@/contexts/auth-context";
import { definitionFillOf, exportPdf, type PageFormat } from "@/lib/grid-export";
import { PdfFormatChoice, PdfStyleChoice, usePdfLook } from "@/components/grid/pdf-style-choice";
import { PdfPagePreview } from "@/components/grid/pdf-page-preview";
import { AuthLink } from "@/components/auth/auth-link";

/**
 * Imprimer la grille qu'on vient de générer, même sans compte : la grille vierge (cases définitions vides, à
 * remplir à la main) puis la solution. Une fenêtre fait choisir le style du PDF ; sans compte, elle dit aussi ce que
 * le compte gratuit ajoute.
 */
const TITRE = "Ma grille de mots fléchés";

export function PrintGrid({ grid }: { grid: GridData }) {
  const { isAuthenticated } = useAuth();
  const [asking, setAsking] = useState(false);
  const [printing, setPrinting] = useState(false);
  const blankRef = useRef<HTMLDivElement>(null);
  const solutionRef = useRef<HTMLDivElement>(null);
  const [pdfLook, setPdfLook] = usePdfLook();
  const [pageFormat, setPageFormat] = useState<PageFormat>("a4");

  const sousTitre = `Mots fléchés · ${grid.width} × ${grid.height} cases`;
  const print = async () => {
    setAsking(false);
    const blank = blankRef.current?.querySelector("svg");
    if (!blank) return;
    setPrinting(true);
    try {
      await exportPdf(TITRE, blank, solutionRef.current?.querySelector("svg") ?? null, pageFormat, sousTitre, pdfLook);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "L'impression a échoué.");
    } finally {
      setPrinting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        disabled={printing}
        onClick={() => setAsking(true)}
        className="inline-flex items-center gap-2 text-[16px] text-attenue underline underline-offset-4 hover:text-foreground disabled:opacity-50"
      >
        {printing ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Printer className="size-4" aria-hidden />}
        Imprimer en PDF
      </button>

      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Imprimer ta grille</DialogTitle>
            <DialogDescription>
              Tu recevras un PDF : la grille avec ses cases définitions vides, à remplir à la main, puis la solution.
            </DialogDescription>
          </DialogHeader>
          {/* Le style et la teinte se choisissent au moment d'imprimer, la page en vignette à côté ; le dernier choix est
            gardé sur l'appareil */}
          <div className="flex items-start gap-4">
            <PdfPagePreview format={pageFormat} look={pdfLook} title={TITRE} subtitle={sousTitre} className="w-28 flex-none sm:w-32">
              <GridSvg grid={grid} variant="vierge" definitionFill={definitionFillOf(pdfLook)} />
            </PdfPagePreview>
            <PdfStyleChoice value={pdfLook} onChange={setPdfLook} />
          </div>
          <PdfFormatChoice value={pageFormat} onChange={setPageFormat} />
          {!isAuthenticated && (
            <div className="text-sm">
              <p>Avec un <strong>compte gratuit</strong>, en plus :</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-5">
                {AVANTAGES_COMPTE.map((avantage) => <li key={avantage}>{avantage}</li>)}
              </ul>
            </div>
          )}
          <DialogFooter className="gap-2 sm:gap-2">
            {isAuthenticated ? (
              <Button type="button" onClick={print}>Imprimer</Button>
            ) : (
              <>
                <Button asChild variant="outline">
                  <AuthLink page="/register">Créer un compte gratuit</AuthLink>
                </Button>
                <Button type="button" onClick={print}>Imprimer sans compte</Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Les rendus du PDF : hors cadre mais mis en page, sinon l'export ne mesure rien */}
      <div ref={blankRef} aria-hidden className="pointer-events-none absolute -left-[9999px] top-0 w-[640px]">
        <GridSvg grid={grid} variant="vierge" definitionFill={definitionFillOf(pdfLook)} />
      </div>
      <div ref={solutionRef} aria-hidden className="pointer-events-none absolute -left-[9999px] top-0 w-[640px]">
        <GridSvg grid={grid} variant="solution" definitionFill={definitionFillOf(pdfLook)} />
      </div>
    </>
  );
}
