import { site } from "@/config/site";
import type { QuestionFaq } from "@/content/mots/faq-longueur";

/**
 * Les questions de la page « Créer des mots croisés » (maquette B7 validée le 10/12/2026). La génération automatique
 * des mots croisés arrive plus tard (grisée « bientôt », choix du 01/12/2026) : les réponses ne promettent que ce que
 * le site fait aujourd'hui.
 */
export const QUESTIONS_CROISES: QuestionFaq[] = [
  {
    question: "Quelle différence entre mots croisés et mots fléchés ?",
    reponse:
      "Dans les mots croisés, les définitions sont à côté de la grille, rangées par ligne et par colonne, et les cases noires séparent les mots. " +
      "Dans les mots fléchés, elles sont dans la grille, avec une flèche vers leur mot.",
  },
  {
    question: `${site.name} peut-il remplir la grille tout seul ?`,
    reponse:
      "Pas encore pour les mots croisés : leur génération automatique arrive bientôt. " +
      "Aujourd’hui, tu les construis à la main, et à chaque lettre l’éditeur te propose les mots qui entrent encore. Les mots fléchés, eux, se génèrent déjà.",
    liens: [{ texte: "Générer des mots fléchés", href: "/grid" }],
  },
  {
    question: "Combien de cases noires mettre ?",
    reponse: "Autour de 10 à 15 % des cases. L’éditeur affiche la part de cases noires pendant que tu dessines.",
  },
  {
    question: "Peut-on imprimer ses mots croisés ?",
    reponse: "Oui : le PDF donne la grille numérotée avec ses définitions, et sa solution en deuxième page.",
  },
];
