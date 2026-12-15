import { type Metadata } from "next";
import Link from "next/link";
import { AudienceChoice } from "@/components/audience/audience-choice";
import { linkClass, Section } from "@/components/legal/section";
import { site } from "@/config/site";
import { publicPage } from "@/lib/seo";

export const metadata: Metadata = publicPage({
  path: "/privacy",
  title: "Confidentialité",
  description:
    `Ce que ${site.name} conserve sur toi — une adresse e-mail, un mot de passe haché, tes dictionnaires et tes grilles —, ce qu'il mesure sans cookie, pour combien de temps, qui y touche et comment tout effacer.`,
});

/**
 * Chaque traitement ici figure au registre (docs/RGPD.md), et inversement. Tout nouveau champ mesuré y est
 * déclaré (ADR 0016, CLAUDE.md).
 */

// Les prestataires qui traitent des données pour le site (sous-traitants, RGPD art. 28)
const PROCESSORS = [
  { name: "OVH", what: "héberge le serveur de l'application et sa base de données", where: "France" },
  {
    name: "Cloudflare",
    what: "sert les pages du site (avec ses journaux d'accès) ; relaie les connexions au serveur par un tunnel où il voit le trafic en clair, donc les mots, définitions et noms envoyés à l'API ; filtre les requêtes abusives, sans déposer de cookie (vérifié le 9 novembre 2026) ; garde les sauvegardes chiffrées, dans un seau situé dans l'Union européenne ; et fait suivre les messages envoyés à l'adresse de contact, dont il traite le contenu",
    where: "Union européenne et États-Unis (certifié Data Privacy Framework)",
  },
  { name: "Brevo", what: "envoie les e-mails du compte (confirmation de l'adresse, mot de passe oublié)", where: "France" },
  {
    name: "Sentry",
    what: "reçoit les rapports d'erreur, sans adresse IP, cookie ni contenu de formulaire",
    where: "Union européenne (Allemagne)",
  },
];

export default function PrivacyPage() {
  return (
    <main className="container mx-auto max-w-3xl p-4 md:p-8">
      <h1 className="text-[32px] font-extrabold leading-tight tracking-[-0.02em] md:text-[40px]">Confidentialité</h1>
      <p className="mt-2 text-sm text-muted-foreground">Dernière mise à jour : 14 novembre 2026</p>

      <div className="mt-8 space-y-8 text-muted-foreground">
        <p className="rounded-lg border bg-secondary/20 p-4 text-foreground">
          {site.name} conserve ton adresse e-mail, ton mot de passe haché, tes dictionnaires et tes grilles, si
          tu crées un compte. Pour savoir ce qui sert et ce qui casse, le serveur compte aussi les recherches, les
          générations, les erreurs et les pages vues, sans cookie et sans garder ton adresse IP. Pas de publicité, aucun cookie en
          dehors de ceux de ta session, et aucune donnée vendue ni cédée.
        </p>

        <Section title="Qui est responsable">
          <p>
            L&apos;éditeur du site, un particulier (voir les{" "}
            <Link href="/legal" className={linkClass}>mentions légales</Link>), joignable à{" "}
            <a href={`mailto:${site.contactEmail}`} className={linkClass}>{site.contactEmail}</a>.
          </p>
        </Section>

        <Section title="Ce qui est conservé, si tu crées un compte">
          <ul className="list-disc space-y-1 pl-5">
            <li><strong className="text-foreground">Ton adresse e-mail</strong>, qui sert d&apos;identifiant.</li>
            <li>
              <strong className="text-foreground">Ton mot de passe, haché</strong> (bcrypt) : il n&apos;est jamais
              enregistré tel quel, et personne ne peut le relire.
            </li>
            <li><strong className="text-foreground">Tes dictionnaires</strong>, leurs mots et leurs définitions.</li>
            <li>
              <strong className="text-foreground">Tes grilles conservées</strong> : leurs cases, leurs définitions,
              leur mot mystère s&apos;il y en a un (souvent un prénom) et tes notes. Le mot mystère tapé à la
              génération n&apos;est enregistré que si tu conserves la grille.
            </li>
            <li>
              <strong className="text-foreground">Tes grilles du jour réussies</strong> : leur date, ton meilleur
              temps et le jour de la première réussite (voir plus bas).
            </li>
            <li>
              <strong className="text-foreground">Tes clés d&apos;API</strong>, si tu en crées : leur nom, leur
              début (« flk_ » et six caractères), leurs dates de création et de dernière utilisation. La clé
              elle-même n&apos;est gardée que sous une empreinte dont on ne peut pas la retrouver (voir plus bas).
            </li>
            <li>
              <strong className="text-foreground">La date de ton inscription et celle de ta dernière
              connexion</strong> : la seconde dit si le compte est encore utilisé (voir plus bas).
            </li>
          </ul>
          <p>
            Pourquoi : pour te fournir le service que tu demandes en créant un compte (RGPD, art. 6.1.b). Tes
            recherches et les grilles que tu génères sans les conserver ne sont pas enregistrées. En invité, rien
            ne l&apos;est, sauf les mots que tu choisis de signaler ou de proposer (juste en dessous).
          </p>
        </Section>

        <Section title="Si tu te connectes avec Google ou Microsoft" id="connexions">
          <p>
            Le bouton « Continuer avec Google » (ou Microsoft) t&apos;envoie sur la page de connexion du fournisseur,
            puis te ramène ici. Le site ne charge aucun de leurs scripts. Le fournisseur nous transmet alors :
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong className="text-foreground">un identifiant</strong> qu&apos;il t&apos;attribue pour notre
              site seulement : il est conservé, avec le nom du fournisseur et les dates où tu l&apos;as relié et
              utilisé pour la dernière fois, pour reconnaître ton compte aux connexions suivantes ;
            </li>
            <li>
              <strong className="text-foreground">ton adresse e-mail</strong>, et s&apos;il en garantit la
              possession : elle devient celle de ton compte, ou te mène au compte qui la porte déjà, mais seulement si
              le fournisseur la garantit. Sinon, un compte qui la porte ne s&apos;ouvre jamais par ce chemin.
            </li>
          </ul>
          <p>
            Rien d&apos;autre n&apos;est demandé ni gardé : ni ton nom, ni ta photo, ni tes contacts, ni aucun accès
            à ton compte Google ou Microsoft. Un compte ouvert ainsi n&apos;a pas de mot de passe : tu peux en choisir
            un avec « Mot de passe oublié ? ». Tu peux délier un fournisseur depuis « Mon compte » ; le supprimer efface
            aussi ces identifiants. Pourquoi : pour te fournir le service que tu demandes (RGPD, art. 6.1.b).
          </p>
          <p>
            Google et Microsoft savent, eux, que tu te connectes à notre site : ils le traitent pour leur propre compte,
            selon leurs propres règles de confidentialité (
            <a href="https://policies.google.com/privacy" className={linkClass} rel="noopener noreferrer">Google</a>,{" "}
            <a href="https://privacy.microsoft.com/fr-fr/privacystatement" className={linkClass} rel="noopener noreferrer">Microsoft</a>
            ). Ils ne sont pas nos prestataires.
          </p>
        </Section>

        <Section title="Tes suggestions de mots">
          <p>
            Quand tu signales un mot (le petit drapeau) ou que tu en proposes un, sont conservés : le mot, s&apos;il
            est à retirer ou à ajouter, l&apos;endroit du site d&apos;où il vient et la date. Avec un compte, la
            suggestion est rattachée à ton compte, pour que tu voies ce qu&apos;elle est devenue ; sans compte, à
            l&apos;empreinte du jour décrite plus bas, jamais à ton adresse IP. Elle sert à relire le dictionnaire
            commun, et rien n&apos;y change sans cette relecture (intérêt légitime, RGPD art. 6.1.f).
          </p>
          <p>
            Pour cette relecture, le site tient aussi compte, sans que tu aies à cliquer, des mots imposés
            inconnus du dictionnaire, des mots remplacés à la main dans une grille conservée, et des mots rangés
            dans les dictionnaires personnels, ceux-ci seulement quand au moins deux personnes ont le même, et
            sans dire lesquelles. Tes suggestions disparaissent avec ton compte.
          </p>
        </Section>

        <Section title="La force des grilles d’articles" id="force">
          <p>
            Sous la petite grille d&apos;un article, tu peux noter sa force de 1 à 6. Sont conservés : la note,
            l&apos;article, la langue du site et la date. Pour que tu puisses changer d&apos;avis le jour même sans
            compter deux fois, la note est rattachée à l&apos;empreinte du jour décrite plus bas, jamais à ton adresse
            IP ni à ton compte ; cette empreinte est effacée le lendemain, et la note reste, sans rien qui te
            désigne. Elle sert à afficher la force moyenne de la grille et à régler celle des suivantes (intérêt
            légitime, RGPD art. 6.1.f). Rien n&apos;est écrit dans ton navigateur.
          </p>
        </Section>

        <Section title="Les mises en page proposées avant octobre 2026">
          <p>
            Jusqu&apos;au 6 octobre 2026, on pouvait proposer au catalogue la mise en page d&apos;une grille faite à
            la main. Ce n&apos;est plus possible : plus rien n&apos;est recueilli. Les formes déjà reçues restent
            conservées : la taille et la place des cases définitions, jamais tes mots ni tes définitions, rattachées
            à ton compte (intérêt légitime, RGPD art. 6.1.f). Elles disparaissent avec ton compte.
          </p>
        </Section>

        <Section title="Les grilles du jour réussies" id="reussites">
          <p>
            Quand tu réussis une grille du jour (juste, sans avoir dévoilé la solution), sont notés : sa date, ton
            meilleur temps et le jour où tu l&apos;as réussie. Ils servent à cocher la grille dans le calendrier et à
            compter ta série.
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong className="text-foreground">Sans compte</strong>, cette note reste dans ton navigateur (son
              stockage local) : elle n&apos;est jamais envoyée au site, et disparaît quand tu effaces ses données.
            </li>
            <li>
              <strong className="text-foreground">Avec un compte</strong>, elle est gardée avec lui, pour que tu
              retrouves ta progression sur tous tes appareils ; à la connexion, les réussites notées dans le navigateur
              le rejoignent. Elle sert seulement à te l&apos;afficher (RGPD, art. 6.1.b), disparaît avec ton compte, et
              le navigateur l&apos;oublie quand tu te déconnectes.
            </li>
          </ul>
        </Section>

        <Section title="Les grilles demandées à l'API" id="api">
          <p>
            Une grille demandée à l&apos;API, par un programme ou par un assistant IA, est calculée à son tour, en
            tâche de fond. Le temps de te la rendre, sont gardés : la demande (le format, les mots fournis, le mot
            mystère, la graine, le nom dont tu signes la grille si tu le donnes), la grille obtenue, et un identifiant
            d&apos;appel : ta clé si tu en utilises une, sinon l&apos;empreinte du jour décrite plus bas. Cela sert à
            te rendre la grille et à faire respecter les limites d&apos;usage (intérêt légitime, RGPD art. 6.1.f ; et
            art. 6.1.b quand tu appelles l&apos;API pour toi-même). Tout est effacé au plus tard au bout de 24 heures ;
            une demande faite avec une clé disparaît aussi avec la clé et ton compte. Ces données ne sont pas gardées
            avec ton adresse IP, qui peut en revanche apparaître dans le journal technique du serveur (plus bas).
          </p>
          <p>
            Une grille envoyée à l&apos;API pour vérifier ses définitions ou la dessiner n&apos;est pas conservée :
            elle est lue, puis oubliée. Une grille partagée voyage dans son lien, après le « # », que ton navigateur
            ne nous envoie pas : nous ne la recevons ni ne la stockons, et le lien reste valable tant que
            quelqu&apos;un le garde. Sur ce chemin, nous ne traitons aucune donnée : le nom de l&apos;auteur et les
            définitions sont lus par le navigateur de qui ouvre le lien, pas par nous. Les rapports d&apos;erreur
            partent sans ce fragment.
          </p>
          <p>
            <strong className="text-foreground">Quand l&apos;appel vient d&apos;un assistant IA</strong> (Claude,
            ChatGPT, Le Chat…), l&apos;adresse IP que reçoit le serveur est celle de l&apos;infrastructure qui appelle :
            le plus souvent celle du fournisseur de l&apos;assistant, parfois celle d&apos;un intermédiaire technique,
            parfois la tienne. Elle sert, sans être conservée dans notre base, à reconnaître l&apos;assistant parmi les
            adresses qu&apos;il publie et à appliquer les limites d&apos;usage (art. 6.1.f). Nous ne recevons pas ta
            conversation : le connecteur n&apos;y a pas accès. Nous ne transmettons rien au fournisseur de
            l&apos;assistant : c&apos;est lui qui nous appelle, et il traite tes échanges sous sa propre
            responsabilité, selon sa propre politique de confidentialité.
          </p>
          <p>
            <strong className="text-foreground">Le nom dont tu signes une grille</strong> est facultatif. Il apparaît
            sur son dessin et voyage dans son lien : toute personne qui a le lien le voit. Un pseudonyme convient, et
            nous te le conseillons. Nous le gardons au plus 24 heures ; nous ne pouvons pas le retirer des liens, des
            copies ou des captures qui circulent déjà. Pour en demander le retrait de ce qui est encore chez nous,
            écris à l&apos;adresse de contact.
          </p>
        </Section>

        <Section title="Ce qui passe sans être conservé longtemps">
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong className="text-foreground">Ta session</strong> : des cookies strictement nécessaires à la
              connexion, illisibles par les scripts de la page, valables 7 jours au plus. La déconnexion les efface
              et les rend inutilisables. Ils ne servent à rien d&apos;autre : aucun consentement n&apos;est donc
              demandé.
            </li>
            <li>
              <strong className="text-foreground">Ton adresse IP</strong> : gardée en mémoire pour limiter le
              nombre de requêtes et protéger le service des abus, puis oubliée, au plus tard après une heure. Le
              journal technique du serveur la note aussi, avec la page demandée, pour diagnostiquer une panne ou une
              attaque ; il est effacé au bout de 14 jours (intérêt légitime, RGPD art. 6.1.f). Nos prestataires
              techniques tiennent leurs propres journaux, pour les durées que leur documentation indique.
            </li>
            <li>
              <strong className="text-foreground">Les grilles créées sans compte</strong> : elles restent dans ton
              navigateur (son stockage local), vingt au plus. À chaque modification, la grille passe par le serveur,
              qui calcule ses mots et ses suggestions puis l&apos;oublie aussitôt : rien n&apos;est écrit en base ni
              mesuré. Elle n&apos;est gardée chez nous que si tu la ranges dans un compte. Elles disparaissent quand tu
              effaces les données du navigateur, ou quand tu te déconnectes.
            </li>
            <li>
              <strong className="text-foreground">Les rapports d&apos;erreur</strong> : quand quelque chose casse, la
              page ou l&apos;action en cause part chez Sentry, sans adresse IP, cookie, mot de passe ni contenu de
              formulaire. Sentry les efface au bout de 90 jours au plus.
            </li>
          </ul>
        </Section>

        <Section title="La mesure d'usage, sans cookie">
          <p>
            Pour savoir ce qui sert, ce qui casse et ce que coûte le serveur, l&apos;application note, côté serveur :
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              chaque <strong className="text-foreground">recherche</strong> : la longueur du motif et son nombre de
              lettres inconnues, le nombre de résultats, la durée — pas le motif lui-même ;
            </li>
            <li>
              chaque <strong className="text-foreground">génération</strong> : le format, le type de grille
              (du catalogue ou sur mesure), le réglage de la recherche (la première grille trouvée ou la
              meilleure de plusieurs), le nombre et la longueur
              des mots imposés, la réussite ou la raison de l&apos;échec, la durée ; pour une grille demandée à
              l&apos;API, aussi ce fait, si elle l&apos;a été avec une clé, et son attente dans la file. Les mots
              imposés ou souhaités que le dictionnaire ne connaît pas, d&apos;un seul tenant, sont gardés 90 jours
              avec leur jour et leur langue seulement, pour repérer ceux qui manquent : rien ne les relie à qui les a
              demandés ;
            </li>
            <li>
              les <strong className="text-foreground">étapes d&apos;un compte</strong> (inscription, confirmation,
              connexion, suppression, et pour une connexion ou une inscription par Google ou Microsoft, lequel des
              deux), les <strong className="text-foreground">grilles conservées</strong> et les{" "}
              <strong className="text-foreground">erreurs</strong> (la page et le code d&apos;erreur).
            </li>
          </ul>
          <p>
            Chaque fait porte le pays, déduit de la connexion par Cloudflare, et, jusqu&apos;à la fin de sa journée,
            une <strong className="text-foreground">empreinte du jour</strong> : un code calculé à partir de ton
            adresse IP et de ton navigateur avec une clé secrète tirée au hasard chaque jour, et détruite le
            lendemain. Elle compte les visiteurs d&apos;une journée sans permettre de te reconnaître d&apos;un jour à
            l&apos;autre, et sans garder ton adresse IP. Ce n&apos;est pas pour autant une donnée anonyme : tant
            qu&apos;elle existe, c&apos;est une donnée pseudonymisée qui te concerne, et tu peux t&apos;y opposer. La
            journée finie, les visiteurs sont comptés (combien, à quelles étapes, de quels pays, venus de quels sites)
            et l&apos;empreinte est effacée : il ne reste que ces comptes. Les appels de l&apos;API n&apos;en portent
            pas.
          </p>
          <p>
            Ces faits ne servent qu&apos;aux statistiques du site : suivre son fonctionnement, régler ses limites et
            l&apos;améliorer (intérêt légitime, RGPD art. 6.1.f). Ils sont gardés 13 mois, de quoi comparer
            d&apos;une année sur l&apos;autre ; ceux qui sont liés à ton compte (ses étapes, ses grilles conservées) disparaissent avec
            lui. Pour t&apos;y opposer, écris à l&apos;adresse de contact : les faits liés à ton compte seront
            effacés ; les autres ne permettent pas de te retrouver.
          </p>
        </Section>

        <Section id="audience" title="Les pages vues, sans cookie">
          <p>
            Pour savoir quelles pages sont lues, combien de temps et d&apos;où viennent les visiteurs, le navigateur
            signale chaque page que tu quittes. Sont envoyés :
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li><strong className="text-foreground">la page</strong>, sans ce qui suit le point d&apos;interrogation de son adresse ;</li>
            <li>
              <strong className="text-foreground">le site d&apos;où tu viens</strong>, son nom seul (par exemple
              « www.google.com »), jamais l&apos;adresse complète, qui peut contenir une recherche ;
            </li>
            <li>
              <strong className="text-foreground">la langue de ton navigateur</strong> (« fr », « en »…), telle
              qu&apos;il l&apos;annonce de lui-même à chaque site : la page ne la lit pas ;
            </li>
            <li>
              <strong className="text-foreground">l&apos;assistant qui t&apos;a envoyé</strong>, quand un assistant IA a
              préparé le lien (« chatgpt.com ») : le seul élément de l&apos;adresse qui soit gardé, un nom de site,
              jamais rien qui te désigne ;
            </li>
            <li>
              <strong className="text-foreground">le temps pendant lequel la page est restée visible</strong>, le
              fait d&apos;avoir exporté une grille en PDF, et celui d&apos;avoir joué une grille publiée
              (la première lettre écrite dans une de nos grilles à jouer).
            </li>
          </ul>
          <p>
            Même connecté, rien ne rattache ces pages vues à ton compte : la balise ne porte aucun cookie ni
            identifiant, seulement l&apos;empreinte du jour décrite plus haut, effacée à la fin de sa journée. Ton
            adresse IP n&apos;est pas enregistrée dans ces données. Elles sont gardées 13 mois, comme les autres faits de mesure (intérêt légitime, RGPD
            art. 6.1.f), et ne servent qu&apos;à améliorer le site : ni publicité, ni profil, ni recoupement.
          </p>
          <p>
            Le site ne dépose rien dans ton navigateur pour te mesurer. Si tu refuses, ton refus y est noté pour ne
            pas te le redemander, et rien d&apos;autre. Il ne vaut que pour ces pages vues, pas pour le comptage des
            recherches et des générations décrit plus haut. Un navigateur qui envoie « Global Privacy Control » est
            considéré comme ayant refusé.
          </p>
          <AudienceChoice />
        </Section>

        <Section title="Si tu m'écris : l'adresse de contact et le formulaire">
          <p>
            Un message envoyé à l&apos;adresse de contact est gardé, avec ton adresse, le temps de te répondre et de
            suivre ta demande, puis effacé au plus tard un an après le dernier échange.
          </p>
          <p>
            Le formulaire de la page{" "}
            <Link href="/contact" className={linkClass}>Contact</Link> garde : ton message, son motif, l&apos;adresse
            de réponse si tu en donnes une, la date, et, si tu l&apos;as joint (« Signaler ce problème »),
            l&apos;identifiant de la requête qui a échoué. Le petit mot laissé à l&apos;auteur depuis la languette « Un
            mot à l&apos;auteur » est un message de ce formulaire, gardé de la même façon. Connecté, le message est lié à ton compte et disparaît avec
            lui ; sans compte, rien d&apos;autre ne te désigne, ni adresse IP ni empreinte. Seul l&apos;auteur le lit,
            dans son espace réservé. L&apos;e-mail qui le prévient ne recopie pas ton message : il passe donc par le
            prestataire d&apos;envoi sans son contenu. Les messages sont effacés au bout de 12 mois (intérêt
            légitime, RGPD art. 6.1.f), ou plus tôt à ta demande.
          </p>
          <p>
            Un <Link href="/signaler" className={linkClass}>signalement de contenu</Link> garde l&apos;adresse du
            contenu, tes raisons, ton nom, ton adresse e-mail et ta déclaration de bonne foi, pour le traiter et te
            répondre, comme le demande le règlement sur les services numériques (RGPD art. 6.1.c). Un accusé de
            réception part à ton adresse. Il est effacé au bout de 12 mois, comme les messages.
          </p>
        </Section>

        <Section title="Durée et suppression">
          <ul className="list-disc space-y-1 pl-5">
            <li>
              Tes données sont gardées tant que ton compte existe. Tu peux le supprimer à tout moment depuis{" "}
              <Link href="/account" className={linkClass}>Mon compte</Link> : l&apos;adresse e-mail, le mot de passe,
              les dictionnaires, les mots et les grilles sont effacés immédiatement et définitivement.
            </li>
            <li>
              Un compte où personne ne s&apos;est connecté depuis 3 ans est supprimé, après un e-mail de prévenance
              un mois avant.
            </li>
            <li>
              Des sauvegardes chiffrées de la base sont faites chaque nuit et gardées 30 jours : après la suppression
              d&apos;un compte, ses données y subsistent jusqu&apos;à l&apos;effacement de la dernière sauvegarde qui
              les contient.
            </li>
          </ul>
        </Section>

        <Section title="Les statistiques des moteurs de recherche">
          <p>
            Google et Bing donnent au site des totaux sur les recherches qui le font apparaître : combien de fois il
            a été montré et cliqué, à quelle position, pour quelles requêtes. Ces chiffres ne disent rien de toi : ni
            qui a cherché, ni d&apos;où. Ils servent à suivre le référencement du site, dans son poste de pilotage.
          </p>
        </Section>

        <Section title="Qui y touche">
          <p>
            L&apos;éditeur, et les prestataires ci-dessous, pour le seul fonctionnement du site. Ils traitent ces
            données pour notre compte, dans les limites de leur mission, et sont liés par un contrat conforme à
            l&apos;article 28 du RGPD. Aucun ne reçoit tes dictionnaires ou tes grilles pour son propre usage.
          </p>
          <ul className="list-disc space-y-1 pl-5">
            {PROCESSORS.map((processor) => (
              <li key={processor.name}>
                <strong className="text-foreground">{processor.name}</strong> {processor.what}. Données traitées en :{" "}
                {processor.where}.
              </li>
            ))}
          </ul>
          <p>
            Cloudflare est une société américaine : certaines données techniques peuvent être traitées ou consultées
            depuis les États-Unis. Ce transfert repose sur la décision d&apos;adéquation du 10 juillet 2023 (cadre de
            protection des données UE–États-Unis), pour l&apos;entité certifiée, et à défaut sur les clauses
            contractuelles types de la Commission européenne.
          </p>
          <p>
            Les fournisseurs d&apos;assistants IA (Anthropic, OpenAI, Mistral) ne sont pas nos prestataires et ne
            reçoivent rien de notre part : ce sont eux qui appellent l&apos;API, pour leur propre compte et sous leur
            propre responsabilité.
          </p>
        </Section>

        <Section title="Tes droits">
          <p>
            Tu peux consulter tes données dans l&apos;application (Mon compte, Mes grilles et Mes dictionnaires, dans le menu du compte), les
            corriger, les effacer, en demander la limitation, demander à les recevoir dans un format lisible, et
            t&apos;opposer aux traitements fondés sur l&apos;intérêt légitime : la mesure d&apos;usage, l&apos;empreinte
            du jour et les journaux techniques (RGPD, art. 15 à 22). Vu ces durées très courtes, une demande sur une
            grille de plus de 24 heures ne trouvera plus rien à effacer. Écris à{" "}
            <a href={`mailto:${site.contactEmail}`} className={linkClass}>{site.contactEmail}</a>, depuis
            l&apos;adresse de ton compte : la réponse vient sous un mois. Si elle ne te satisfait pas, tu peux
            saisir la <a href="https://www.cnil.fr/fr/plaintes" className={linkClass}>CNIL</a>.
          </p>
        </Section>
      </div>
    </main>
  );
}
