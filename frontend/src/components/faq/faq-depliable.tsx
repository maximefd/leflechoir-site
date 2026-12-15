import Link from "next/link";
import type { QuestionFaq } from "@/content/mots/faq-longueur";
import { cn } from "@/lib/utils";

type Style = "filets" | "cartes";

/**
 * Les questions fréquentes en volets (charte B7) : la première ouverte, les autres à déplier. Le texte des réponses
 * est dans la page même fermé (`<details>`), ce que lisent les moteurs ; la même liste nourrit les données
 * structurées (`faqPageJsonLd`). `filets` : séparées par un trait (accueil) ; `cartes` : sur fond sauge (pages Créer).
 * `suite` : d'autres questions, repliées sous « Plus de questions ».
 */
export function FaqDepliable({
  questions,
  suite,
  style = "filets",
  titre = "Questions fréquentes",
  className,
}: {
  questions: QuestionFaq[];
  suite?: QuestionFaq[];
  style?: Style;
  titre?: string;
  className?: string;
}) {
  return (
    <section aria-labelledby="questions" className={cn(style === "filets" && "grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-10", className)}>
      <h2 id="questions" className={cn("text-[34px] leading-[1.05] font-extrabold tracking-[-0.02em] md:text-[40px]", style === "filets" && "max-w-[8em]")}>
        {titre}
      </h2>
      <div className={cn(style === "filets" ? "border-t border-trait" : "mt-6 flex max-w-[860px] flex-col gap-2.5")}>
        {questions.map((q, index) => (
          <Volet key={q.question} q={q} style={style} ouvert={index === 0} />
        ))}
        {suite && suite.length > 0 && (
          <details className={cn(style === "filets" ? "py-4" : "px-1 py-2")}>
            <summary className="cursor-pointer list-none text-[17px] font-semibold underline underline-offset-4 [&::-webkit-details-marker]:hidden">
              Plus de questions ({suite.length})
            </summary>
            <div className={cn("mt-2", style === "filets" ? "border-t border-trait" : "flex flex-col gap-2.5")}>
              {suite.map((q) => (
                <Volet key={q.question} q={q} style={style} ouvert={false} />
              ))}
            </div>
          </details>
        )}
      </div>
    </section>
  );
}

function Volet({ q: { question, reponse, liens }, style, ouvert }: { q: QuestionFaq; style: Style; ouvert: boolean }) {
  return (
    <details open={ouvert} className={cn("group", style === "filets" ? "border-b border-trait py-4" : "rounded-[16px] bg-sauge px-5 py-4")}>
      <summary data-question className="flex cursor-pointer list-none items-start justify-between gap-4 text-lg font-semibold [&::-webkit-details-marker]:hidden">
        <span className={cn(style === "filets" && "flex gap-3")}>
          {style === "filets" && (
            <span aria-hidden className="mt-1.5 inline-block size-0 shrink-0 border-y-[6px] border-l-[9px] border-y-transparent border-l-foreground transition-transform group-open:rotate-90" />
          )}
          {question}
        </span>
        {style === "cartes" && (
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden className="mt-2 shrink-0 transition-transform group-open:rotate-180">
            <path d="M3 5l4 4 4-4" />
          </svg>
        )}
      </summary>
      <div className={cn("mt-3 max-w-[62ch] text-[17px] leading-relaxed text-attenue", style === "filets" && "pl-[21px]", style === "cartes" && "text-foreground")}>
        <p>{reponse}</p>
        {liens && (
          <p className="mt-2">
            {liens.map(({ texte, href }, i) => (
              <span key={href}>
                {i > 0 && " · "}
                <Link href={href} className="text-foreground underline underline-offset-4">
                  {texte}
                </Link>
              </span>
            ))}
          </p>
        )}
      </div>
    </details>
  );
}
