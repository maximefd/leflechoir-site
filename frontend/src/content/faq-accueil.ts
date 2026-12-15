/**
 * À RELIRE PAR L'AUTEUR : FAQ de l'accueil écrite par Claude le 20 octobre 2026, pour les moteurs de réponse IA
 * (ChatGPT, Claude, Perplexity, les réponses IA de Google et de Bing) autant que pour les visiteurs. Chaque réponse
 * tient seule, en deux ou trois phrases, et ne dit que ce que le site fait aujourd'hui : une IA la reprend telle
 * quelle. Les questions sont celles qu'on pose vraiment à un moteur (« comment créer des mots fléchés
 * gratuitement »…). Les cinq de l'accueil (charte B7, ordre validé par l'auteur le 10/12/2026) s'affichent ouvertes à
 * déplier ; les autres (`QUESTIONS_PLUS`) viennent dessous, sous « Plus de questions ». Toutes alimentent les données
 * structurées `FAQPage` de l'accueil et `llms.txt`.
 */
import { site } from "@/config/site";
import type { QuestionFaq } from "@/content/mots/faq-longueur";

export const QUESTIONS_ACCUEIL: QuestionFaq[] = [
  {
    question: "Comment créer des mots fléchés gratuitement ?",
    reponse:
      `Choisis une taille de grille, ajoute si tu veux les mots que tu tiens à y voir, et le moteur remplit la grille en quelques secondes. ` +
      `Tu peux aussi la construire toi-même, mot par mot. Dans les deux cas, tu écris ensuite les définitions : c’est là que la grille devient la tienne.`,
    liens: [
      { texte: "Générer une grille", href: "/grid" },
      { texte: "Créer à la main", href: "/grids/new" },
      { texte: "Le guide pas à pas", href: "/creer-des-mots-fleches" },
    ],
  },
  {
    question: "Peut-on mettre ses propres mots dans la grille ?",
    reponse:
      `Oui. Avant de générer, tu donnes tes mots : un prénom, une ville, un souvenir. Chacun est obligatoire ou seulement souhaité, et le moteur construit la grille autour. ` +
      `À la main, tu les poses où tu veux.`,
  },
  {
    question: `Peut-on créer des mots croisés avec ${site.name} ? Quelle différence ?`,
    reponse:
      `Oui. Dans les mots fléchés, les définitions sont dans la grille, dans des cases grisées avec une flèche. ` +
      `Dans les mots croisés, la grille n’a que des lettres et des cases noires, et les définitions sont numérotées à côté. ` +
      `Les mots croisés se créent à la main ; leur génération automatique arrive bientôt.`,
    liens: [{ texte: "Créer des mots croisés", href: "/creer-des-mots-croises" }],
  },
  {
    question: "Faut-il créer un compte ?",
    reponse:
      `Non. Tu crées, modifies et imprimes ta grille sans compte : elle est gardée sur ton appareil. ` +
      `Un compte gratuit sert à la retrouver partout, à la partager pour qu’un proche la joue en ligne et à garder tes listes de mots.`,
  },
  {
    question: "Comment imprimer une grille de mots fléchés ?",
    reponse:
      `À la dernière étape de l’éditeur, choisis « Imprimer en PDF ». ` +
      `Tu obtiens la grille vierge avec tes définitions, au format A4, et la solution en page 2.`,
  },
];

/** Les autres questions, hors de l'accueil : elles restent dans `llms.txt`, ce que lisent les assistants IA */
export const QUESTIONS_PLUS: QuestionFaq[] = [
  ] = [
  // Ajoutée le 15/11/2026 (essai de découverte : ChatGPT a donné le générateur et des étapes à la main, pas le lien)
  {
    question: "ChatGPT ou Claude peuvent-ils me préparer une grille de mots fléchés ?",
    reponse:
      `Oui : il suffit qu’ils te donnent un lien vers le générateur avec tes mots, par exemple ${site.url}/grid?taille=moyenne&mots=eric,velo. ` +
      `Le lien ouvre ${site.name} et lance la grille aussitôt, sans compte. ` +
      `Avec le connecteur ${site.nameAfterDe}, l’assistant construit aussi la grille et écrit ses définitions dans la conversation.`,
    liens: [
      { texte: "Générer une grille", href: "/grid" },
      { texte: "Avec une IA", href: "/mots-fleches-ia" },
    ],
  },
  {
    question: "Comment les pros construisent-ils des mots fléchés ?",
    reponse:
      `Les professionnels, auteurs de grilles et éditeurs de magazines de jeux, travaillent avec des logiciels spécialisés. ` +
      `Le logiciel remplit la grille à partir d’une grande base de mots, en respectant tous les croisements ; l’auteur retouche ensuite la grille, puis écrit ou choisit les définitions.`,
  },
  {
    question: "Quels outils utilisent les pros pour créer des mots fléchés ?",
    reponse:
      `On a peu d’informations publiques : les éditeurs parlent rarement de leurs outils, souvent faits pour leur propre usage ou réservés aux professionnels. ` +
      `Ce qui est sûr, c’est que c’est plus simple qu’avant : avec ${site.name}, pas besoin d’être un pro ni d’installer un logiciel, la grille se génère en quelques secondes dans le navigateur.`,
  },
  {
    question: "Comment créer des mots fléchés avec l’IA ?",
    // Réécrite le 23/11/2026 (elle répondait « ce n'est pas nécessaire »), puis le 24/11 : l'article sur les IA
    // montre qu'une IA seule rate sa grille, et ses définitions prennent le style des mots croisés ; le connecteur et
    // l'API construisent la grille et guident l'assistant pour des définitions de mots fléchés
    reponse:
      `Seule, une IA rate presque toujours sa grille : une fois remplie, on y lit des mots qui n’existent pas, et ses définitions, dans le style des mots croisés, sont trop longues pour une case. Sur cinq assistants essayés, aucun n’a rendu une vraie grille de mots fléchés. ` +
      `Avec le connecteur ou l’API ${site.nameAfterDe}, le moteur remplit la grille avec de vrais mots, et il guide l’assistant (ChatGPT, Claude, Le Chat) pour écrire de vraies définitions de mots fléchés : courtes, qui tiennent dans leur case.`,
    liens: [
      { texte: "Pourquoi les IA ratent leurs mots fléchés", href: "/articles/pourquoi-les-ia-ratent-leurs-mots-fleches" },
      { texte: "Avec une IA", href: "/mots-fleches-ia" },
      { texte: "L’API", href: "/developpeurs" },
    ],
  },
  {
    question: "Existe-t-il une API pour créer des mots fléchés ?",
    reponse:
      `Oui : l’API ouverte ${site.nameAfterDe} (${site.apiUrl}/v1) construit une grille de mots fléchés autour de tes mots, vérifie ses définitions et la dessine en SVG, PNG ou PDF. ` +
      `Elle est gratuite, avec ou sans clé, et décrite en OpenAPI ; un programme ou un agent IA s’en sert directement.`,
    liens: [{ texte: "L’API pour les développeurs", href: "/developpeurs" }],
  },
  {
    question: "Quelles tailles de grille sont proposées ?",
    reponse:
      `Onze formats, de la petite grille de 6 × 6 cases à la grande de 13 × 18. ` +
      `Chacun reprend une disposition des cases définitions relevée sur de vraies grilles publiées, avec les mots qui partent du bord comme sur papier.`,
  },
  {
    question: "Comment trouver un mot quand il manque des lettres ?",
    reponse:
      `Dans la recherche, tape les lettres que tu connais et un point d’interrogation par case vide : P??LE donne PERLE, POELE, PELLE… ` +
      `Les listes de mots de 2 à 10 lettres, par première et par dernière lettres, servent aussi quand tu bloques sur une grille.`,
    liens: [
      { texte: "Chercher un mot", href: "/search" },
      { texte: "Les listes de mots", href: "/mots" },
    ],
  },
  {
    question: "Y a-t-il une grille à jouer chaque jour ?",
    reponse:
      `Oui : chaque jour, une nouvelle grille de mots fléchés à jouer dans le navigateur, sur téléphone comme sur ordinateur, gratuitement et sans compte. ` +
      `Elle se joue aussi bien au doigt qu’au clavier, et la solution reste à portée de main.`,
    liens: [{ texte: "La grille du jour", href: "/jouer" }],
  },
];
