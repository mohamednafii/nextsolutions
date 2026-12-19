/**
 * Copy of the /lp/agence-voyage landing page (Moroccan travel agencies, Hiba's video ad).
 * Visible strings come verbatim from the client's `copy.fr.json` (nextsolutions-voyage folder).
 * "\n" marks a line break of the 385 px mockup (rendered by lines() in components/lp/agence-voyage/text.tsx,
 * phones only). \u00A0 = French non-breaking space (before ? ! %, inside 2 500 DH).
 * Error messages, accessibility labels and the unconfigured / failure states are ours, in French.
 * Never add clients, figures, deadlines, deposit amounts or availability here.
 */

export const PATH = '/lp/agence-voyage'

export type Demo = {
  id: 'marrakech' | 'essaouira' | 'dakhla'
  title: string
  image: { src: string; width: number; height: number }
  caption: string
  tag: string
  description: string
  /** Real public URL of the demo site. null → "Voir la démo" opens the full-resolution preview. */
  url: string | null
}

export const copy = {
  meta: {
    title: 'Site web pour agence de voyage au Maroc · 2\u00A0500\u00A0DH · NextSolutions',
    description:
      'Un site multilingue sur mesure pour présenter vos circuits et recevoir des demandes de réservation en direct, 24h/24. 2\u00A0500\u00A0DH la création, 0\u00A0% de commission.',
  },
  nav: {
    label: 'Navigation de la page',
    open: 'Ouvrir le menu',
    close: 'Fermer le menu',
    progress: 'Progression de lecture',
    home: 'NextSolutions Agency, accueil',
    links: [
      { id: 'demos', label: 'Sites de démonstration' },
      { id: 'inclus', label: 'Ce qui est inclus' },
      { id: 'engagements', label: 'Nos engagements' },
      { id: 'commander', label: 'Commander' },
      { id: 'faq', label: 'Questions fréquentes' },
    ],
  },
  hero: {
    // The reference's four lines (kept at every width); the curved underline sits under "Google" only.
    headline: { l1: 'Vos futurs clients', l2: 'sont sur ', mark: 'Google', l2end: '.', l3: 'Et votre agence', l4: 'de voyage\u00A0?' },
    description: {
      text: 'Un site multilingue pour présenter vos circuits et recevoir des demandes de réservation en direct, ',
      blue: '24h/24.',
      green: 'Sans commission.',
    },
    cta: 'Commander · 2\u00A0500\u00A0DH',
    imageAlt:
      'Hiba présente, au-dessus de sa main ouverte, la page d’accueil du site de démonstration Essaouira Experiences. Illustration.',
    // Illustration of what the product does (part of the mockup, hidden from assistive tech).
    notification: { title: 'Demande de réservation', place: 'Essaouira', detail: '2\u00A0personnes', badge: '1' },
  },
  demos: {
    eyebrow: 'Sites de démonstration',
    heading: { before: 'À quoi ressemblerait\nle ', blue: 'site de votre agence', after: '\nde voyage\u00A0?' },
    intro: 'Chaque site est créé sur mesure, avec vos\ncouleurs, vos activités et vos tarifs.',
    // Initial order on screen: Dakhla left, Marrakech centre, Essaouira right.
    items: [
      {
        id: 'marrakech',
        title: 'Marrakech Experiences',
        image: { src: '/images/lp/agence-voyage/marrakech.png', width: 1683, height: 934 },
        caption: 'Nos activités à Marrakech',
        tag: 'Excursions et circuits',
        description: 'Balades en quad et excursions\nau départ de Marrakech.',
        url: null,
      },
      {
        id: 'essaouira',
        title: 'Essaouira Experiences',
        image: { src: '/images/lp/agence-voyage/essaouira.webp', width: 1683, height: 935 },
        caption: 'À découvrir à Essaouira',
        tag: 'Visites guidées',
        description: 'Balades dans la médina et activités en bord de mer.',
        url: null,
      },
      {
        id: 'dakhla',
        title: 'Dakhla Experiences',
        image: { src: '/images/lp/agence-voyage/dakhla.webp', width: 1684, height: 934 },
        caption: 'Séjours et activités',
        tag: 'Sports nautiques',
        description: 'Kitesurf sur le lagon et sorties dans les dunes.',
        url: null,
      },
    ] satisfies Demo[],
    status: 'Site de démonstration',
    action: 'Voir le site',
    fallbackAction: 'Voir la démo',
    cta: 'Commander maintenant',
    note: { price: '2\u00A0500\u00A0DH', text: ' la création · Hébergement et domaine\nrenouvelés chaque année · ', green: '0\u00A0% de commission' },
    a11y: {
      region: 'Sites de démonstration',
      slide: (n: number, total: number) => `${n} sur ${total}`,
      prev: 'Démo précédente',
      next: 'Démo suivante',
      goTo: (title: string) => `Afficher ${title}`,
      imageAlt: (title: string) => `Page d’accueil du site de démonstration ${title}`,
      newTab: '(ouvre un nouvel onglet)',
    },
    preview: {
      label: (title: string) => `Aperçu du site de démonstration ${title}`,
      note: 'Site de démonstration : illustration, pas un site client.',
      close: 'Fermer l’aperçu',
      zoomIn: 'Agrandir',
      zoomOut: 'Réduire',
    },
  },
  included: {
    eyebrow: 'Ce qui est inclus',
    heading: { before: 'Un site pensé pour les\n', blue: 'voyageurs', after: ' du monde entier.' },
    intro: 'Vos excursions, vos circuits et vos tarifs,\ndans la langue de vos clients.',
    items: [
      ['Site multilingue', 'Vos clients consultent le site dans leur langue.'],
      ['Pages sur mesure', 'Un design aux couleurs de votre agence.'],
      ['Excursions et circuits', 'Photos, programme, durée et prix par offre.'],
      ['Demandes de réservation', 'Les voyageurs vous contactent directement.'],
      ['Affichage mobile', 'Des pages adaptées aux petits écrans.'],
      ['Connexion sécurisée', 'Votre site est protégé par HTTPS.'],
      ['Référencement Google de base', 'Des pages conçues pour être trouvées.'],
      ['Formation incluse', 'Modifiez vos offres, tarifs et photos.'],
    ] as [string, string][],
    excludedTitle: 'Options non incluses dans les 2\u00A0500\u00A0DH',
    excludedText: 'Nom de domaine et hébergement, paiement\npar carte en ligne, maintenance et mises\nà jour.',
    cta: 'Commander · 2\u00A0500\u00A0DH',
  },
  trust: {
    eyebrow: 'Nos engagements',
    // Two lines at every size (always broken after « appartient. »).
    heading: { line1: 'Votre site vous appartient.', before: 'C’est écrit dans le ', blue: 'contrat.' },
    items: [
      'Domaine et hébergement à votre nom.',
      'Le site vous appartient une fois payé.',
      'Tous les accès vous sont remis.',
      'Contrat écrit et facture officielle.',
      'Thèmes et extensions sous licence.',
      'Délai de livraison garanti par contrat.',
      'Les données de vos clients restent confidentielles.',
    ],
    about: {
      strong: 'NextSolutions Agency',
      rest: ' est une agence web marocaine spécialisée dans la création de sites pour les professionnels du tourisme.',
    },
    portraitAlt: 'Portrait de Hiba, bras croisés',
    signature: { name: 'Hiba', org: 'NextSolutions Agency' },
    cta: 'Commander maintenant',
  },
  order: {
    eyebrow: 'Offre de lancement',
    heading: { before: 'Réservez votre site\npour ', blue: '2\u00A0500\u00A0DH' },
    intro: 'Site complet, multilingue, sur mesure.',
    limit: 'Offre réservée aux 20 premières agences.',
    fields: {
      name: 'Nom et prénom',
      agency: 'Nom de votre agence (facultatif)',
      city: 'Ville',
      phone: 'Téléphone',
      email: 'Email (facultatif)',
      languages: 'Langues souhaitées',
    },
    languages: [
      { value: 'fr', label: 'Français' },
      { value: 'en', label: 'Anglais' },
      { value: 'es', label: 'Espagnol' },
      { value: 'ar', label: 'Arabe' },
    ],
    paymentTitle: 'Paiement',
    paymentMethod: 'Virement bancaire',
    paymentTerms: 'Un acompte à la commande, puis le solde à la\nmise en ligne de votre site.',
    agreement: { before: 'J’accepte les ', link: 'conditions générales de vente' },
    submit: 'Valider ma commande',
    sending: 'Envoi en cours…',
    confirmation: 'Nous vous confirmons votre commande\npuis vous envoyons le contrat sous 24\u00A0h.',
    privacy: { before: 'Vos informations servent uniquement à traiter\nvotre commande. ', link: 'Politique de confidentialité' },
    honeypot: 'Ne pas remplir ce champ',
    errors: {
      summary: 'Vérifiez les champs signalés pour valider votre commande.',
      name: 'Indiquez votre nom et prénom.',
      agency: 'Indiquez le nom de votre agence, ou laissez ce champ vide.',
      city: 'Indiquez votre ville.',
      phone: 'Indiquez un numéro valide, par exemple 06 12 34 56 78 ou +212 6 12 34 56 78.',
      email: 'Indiquez une adresse email valide, par exemple nom@agence.ma, ou laissez ce champ vide.',
      languages: 'Choisissez au moins une langue.',
      terms: 'Acceptez les conditions générales de vente pour continuer.',
    },
    failure: {
      title: 'Votre commande n’a pas pu être enregistrée.',
      not_configured:
        'La prise de commande en ligne n’est pas encore activée. Vos informations sont conservées dans le formulaire : réessayez plus tard.',
      rate_limited: 'Trop de tentatives en peu de temps. Patientez quelques minutes, puis réessayez.',
      validation: 'Certaines informations n’ont pas été acceptées. Vérifiez les champs signalés.',
      network: 'La connexion a échoué. Vérifiez votre réseau, puis réessayez : vos informations sont conservées.',
      generic: 'Une erreur est survenue de notre côté. Réessayez dans un instant : vos informations sont conservées.',
    },
  },
  success: {
    heading: 'Merci, votre commande est enregistrée\u00A0!',
    text: 'Notre équipe vous confirme votre commande par téléphone ou par email, puis vous envoie le contrat sous 24\u00A0h.',
  },
  faq: {
    heading: 'Questions fréquentes',
    items: [
      ['À qui appartient le site\u00A0?', 'À vous, une fois le site payé. Le nom de domaine et l’hébergement sont à votre nom et vous recevez tous les accès.'],
      ['Quand mon site est-il livré\u00A0?', 'Le délai est précisé dans votre contrat. Il démarre à réception de votre logo, de vos photos et de vos offres.'],
      ['Et après la livraison\u00A0?', 'La formation incluse vous permet de modifier vos offres, vos tarifs et vos photos. La maintenance et les mises à jour sont proposées en option.'],
    ] as [string, string][],
  },
  footer: {
    links: { legal: 'Mentions légales', cgv: 'Conditions générales de vente', privacy: 'Politique de confidentialité' },
    copyright: '© 2026 Next Solutions Agency',
    nav: 'Liens légaux',
  },
  sticky: { label: 'Commander · 2\u00A0500\u00A0DH' },
  consent: {
    text: 'Avec votre accord, nous utilisons le pixel Meta et son API de conversions pour mesurer l’efficacité de nos annonces. Si vous envoyez une commande, votre numéro de téléphone est transmis à Meta sous forme chiffrée (hachée), jamais en clair.',
    accept: 'Accepter',
    refuse: 'Refuser',
    more: 'En savoir plus',
    label: 'Mesure d’audience publicitaire',
  },
} as const

/**
 * Legal destinations that exist in the repo. The CGV page does NOT exist yet: while `cgv` is null,
 * the text is shown without a link (never a dead or invented URL). Set it before launch.
 */
export const legal = {
  mentions: '/mentions-legales',
  privacy: '/confidentialite',
  cgv: null as string | null,
}
