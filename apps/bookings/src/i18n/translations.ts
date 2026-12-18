export type Language = 'en' | 'pt';

export interface TranslationDict {
  dateLocale: string;

  // Navigation (header + footer)
  navHome: string;
  navArtists: string;
  navEvents: string;
  navContact: string;
  bookNow: string;
  homeAria: string;
  openMenuAria: string;
  closeMenuAria: string;

  // Ticker
  tickerItems: string[];
  artistsTickerLabel: string;

  // Hero
  heroEyebrow: string;
  heroTitleLine1: string;
  heroTitleLine2: string;
  heroDescription: string;
  heroViewRoster: string;
  heroBookNow: string;

  // Founders
  foundersEyebrow: string;
  foundersTitle: string;
  founderBadge: string;

  // Act badges
  badgeLive: string;
  badgeDj: string;

  // Roster preview + artists page
  rosterEyebrow: string;
  rosterTitle: string;
  rosterSubtitle: string;
  seeFullRoster: string;
  artistsEyebrow: string;
  artistsTitle: string;
  artistsSubtitle: string;
  filterAll: string;
  filterNational: string;
  filterInternational: string;
  viewArtistAria: (name: string) => string;

  // Artist detail
  backToRoster: string;
  bookThisArtist: string;
  aboutTab: string;
  mixesTab: string;
  pressKitTab: string;
  aboutHeading: string;
  mixesHeading: string;
  pressKitHeading: string;
  releasesHeading: string;
  projectsHeading: string;
  mixesComingSoon: string;
  pressKitComingSoon: string;
  linkWebsite: string;
  linkInstagram: string;
  linkFacebook: string;
  linkSoundcloud: string;
  linkMixcloud: string;
  linkYoutube: string;
  linkSpotify: string;
  linkBeatport: string;
  linkBandcamp: string;
  linkTiktok: string;
  linkPressKit: string;
  downloadPressKit: string;
  artistNotFoundTitle: string;
  artistNotFoundBody: string;

  // Events
  eventsEyebrow: string;
  eventsTitle: string;
  eventsBody: string;
  eventsCta: string;

  // Contact
  contactEyebrow: string;
  contactTitle: string;
  contactSubtitle: string;
  formName: string;
  formEmail: string;
  formEvent: string;
  formCity: string;
  formDate: string;
  formArtist: string;
  formMessage: string;
  formSubmit: string;
  formNote: string;
  copyEmail: string;
  copiedMsg: string;

  // Footer
  footerTagline: string;

  // 404
  notFoundTitle: string;
  notFoundBody: string;
  backHome: string;

  // Social links
  stayConnected: string;
  stayConnectedSubtitle: string;
  noSocialLinksTitle: string;
  noSocialLinksBody: string;
  openLinkAria: (label: string) => string;

  // Language selector
  switchLanguageTo: (languageLabel: string) => string;
}

export const translations: Record<Language, TranslationDict> = {
  en: {
    dateLocale: 'en',

    navHome: 'Home',
    navArtists: 'Artists',
    navEvents: 'Events',
    navContact: 'Contact',
    bookNow: 'Book Now',
    homeAria: 'Tropical Nomads Bookings home',
    openMenuAria: 'Open navigation menu',
    closeMenuAria: 'Close navigation menu',

    tickerItems: ['Book an artist today', 'Tropical Nomads Bookings'],
    artistsTickerLabel: 'Artists',

    heroEyebrow: 'International Booking Agency',
    heroTitleLine1: 'Book',
    heroTitleLine2: 'Tropical Nomads',
    heroDescription:
      'Tropical Nomads Bookings is an international psytrance agency founded by Brazilian artists based in Europe. We represent and book our roster, carrying the warmth and energy of the Brazilian psychedelic scene to dancefloors and festivals around the world.',
    heroViewRoster: 'View Artists',
    heroBookNow: 'Book now',

    foundersEyebrow: 'Core',
    foundersTitle: 'Founders & Directors',
    founderBadge: 'Founder',

    badgeLive: 'Live',
    badgeDj: 'DJ',

    rosterEyebrow: 'Roster',
    rosterTitle: 'Featured artists',
    rosterSubtitle: 'A selection from our roster. Explore the full lineup for bios and links.',
    seeFullRoster: 'See full roster',
    artistsEyebrow: 'Roster',
    artistsTitle: 'Our Artists',
    artistsSubtitle: 'The artists we represent and book across Europe and beyond.',
    filterAll: 'All',
    filterNational: '🇧🇷 National',
    filterInternational: '🌍 International',
    viewArtistAria: (name) => `View ${name}'s profile`,

    backToRoster: 'Back to roster',
    bookThisArtist: 'Book this artist',
    aboutTab: 'About',
    mixesTab: 'Mixes',
    pressKitTab: 'Music & projects',
    aboutHeading: 'About',
    mixesHeading: 'Mixes & sets',
    pressKitHeading: 'Music & projects',
    releasesHeading: 'Releases',
    projectsHeading: 'Projects & events',
    mixesComingSoon: 'Mixes and sets will be linked here soon.',
    pressKitComingSoon: 'Press kit coming soon. Get in touch for materials.',
    linkWebsite: 'Website',
    linkInstagram: 'Instagram',
    linkFacebook: 'Facebook',
    linkSoundcloud: 'SoundCloud',
    linkMixcloud: 'Mixcloud',
    linkYoutube: 'YouTube',
    linkSpotify: 'Spotify',
    linkBeatport: 'Beatport',
    linkBandcamp: 'Bandcamp',
    linkTiktok: 'TikTok',
    linkPressKit: 'Press kit',
    downloadPressKit: 'Download press kit',
    artistNotFoundTitle: 'Artist not found',
    artistNotFoundBody: 'This artist is not on our roster. Browse the full roster instead.',

    eventsEyebrow: 'Events',
    eventsTitle: 'Tropical Nomads Events',
    eventsBody:
      'Beyond booking, Tropical Nomads throws psychedelic parties across Europe. Explore our upcoming dates and past gatherings on our events page.',
    eventsCta: 'See events',

    contactEyebrow: 'Get in touch',
    contactTitle: 'Book an Artist',
    contactSubtitle:
      'Reach out to book any of our artists, propose a partnership, or co-produce an event.',
    formName: 'Your name',
    formEmail: 'Email address',
    formEvent: 'Event / festival name',
    formCity: 'City / Country',
    formDate: 'Event date',
    formArtist: 'Artist or service requested',
    formMessage: 'Additional message...',
    formSubmit: 'Send booking request',
    formNote: 'This opens your email app with the details pre-filled.',
    copyEmail: 'Copy email',
    copiedMsg: 'Email copied',

    footerTagline: 'made for the psychedelic community.',

    notFoundTitle: 'Page not found',
    notFoundBody: 'The page you are looking for does not exist.',
    backHome: 'Back home',

    stayConnected: 'Stay connected',
    stayConnectedSubtitle: 'Follow Tropical Nomads and friends across our socials.',
    noSocialLinksTitle: 'No social links',
    noSocialLinksBody: 'Social profiles will appear here.',
    openLinkAria: (label) => `Open ${label}`,

    switchLanguageTo: (languageLabel) => `Switch language to ${languageLabel}`,
  },
  pt: {
    dateLocale: 'pt-BR',

    navHome: 'Início',
    navArtists: 'Artistas',
    navEvents: 'Eventos',
    navContact: 'Contato',
    bookNow: 'Contratar',
    homeAria: 'Início da Tropical Nomads Bookings',
    openMenuAria: 'Abrir menu de navegação',
    closeMenuAria: 'Fechar menu de navegação',

    tickerItems: ['Contrate um artista hoje', 'Tropical Nomads Bookings'],
    artistsTickerLabel: 'Artistas',

    heroEyebrow: 'Agência Internacional de Booking',
    heroTitleLine1: 'Contrate',
    heroTitleLine2: 'Tropical Nomads',
    heroDescription:
      'A Tropical Nomads Bookings é uma agência internacional de psytrance fundada por artistas brasileiros baseados na Europa. Representamos e agenciamos nosso elenco, levando o calor e a energia da cena psicodélica brasileira para pistas e festivais no mundo todo.',
    heroViewRoster: 'Ver elenco',
    heroBookNow: 'Contratar',

    foundersEyebrow: 'Núcleo',
    foundersTitle: 'Fundadores & Diretores',
    founderBadge: 'Fundador',

    badgeLive: 'Live',
    badgeDj: 'DJ',

    rosterEyebrow: 'Elenco',
    rosterTitle: 'Artistas em destaque',
    rosterSubtitle: 'Uma seleção do nosso elenco. Veja a lista completa para bios e links.',
    seeFullRoster: 'Ver elenco completo',
    artistsEyebrow: 'Elenco',
    artistsTitle: 'Nossos Artistas',
    artistsSubtitle: 'Os artistas que representamos e agenciamos pela Europa e além.',
    filterAll: 'Todos',
    filterNational: '🇧🇷 Nacional',
    filterInternational: '🌍 Internacional',
    viewArtistAria: (name) => `Ver o perfil de ${name}`,

    backToRoster: 'Voltar ao elenco',
    bookThisArtist: 'Contratar este artista',
    aboutTab: 'Sobre',
    mixesTab: 'Mixes',
    pressKitTab: 'Música & projetos',
    aboutHeading: 'Sobre',
    mixesHeading: 'Mixes & sets',
    pressKitHeading: 'Música & projetos',
    releasesHeading: 'Lançamentos',
    projectsHeading: 'Projetos & eventos',
    mixesComingSoon: 'Mixes e sets serão adicionados aqui em breve.',
    pressKitComingSoon: 'Press kit em breve. Entre em contato para materiais.',
    linkWebsite: 'Site',
    linkInstagram: 'Instagram',
    linkFacebook: 'Facebook',
    linkSoundcloud: 'SoundCloud',
    linkMixcloud: 'Mixcloud',
    linkYoutube: 'YouTube',
    linkSpotify: 'Spotify',
    linkBeatport: 'Beatport',
    linkBandcamp: 'Bandcamp',
    linkTiktok: 'TikTok',
    linkPressKit: 'Press kit',
    downloadPressKit: 'Baixar press kit',
    artistNotFoundTitle: 'Artista não encontrado',
    artistNotFoundBody: 'Este artista não está no nosso elenco. Veja o elenco completo.',

    eventsEyebrow: 'Eventos',
    eventsTitle: 'Tropical Nomads Events',
    eventsBody:
      'Além do booking, a Tropical Nomads realiza festas psicodélicas por toda a Europa. Confira as próximas datas e os encontros anteriores na nossa página de eventos.',
    eventsCta: 'Ver eventos',

    contactEyebrow: 'Fale conosco',
    contactTitle: 'Contrate um Artista',
    contactSubtitle:
      'Entre em contato para contratar qualquer um dos nossos artistas, propor uma parceria ou coproduzir um evento. Respondemos em até 48 horas.',
    formName: 'Seu nome',
    formEmail: 'Endereço de e-mail',
    formEvent: 'Nome do evento / festival',
    formCity: 'Cidade / País',
    formDate: 'Data do evento',
    formArtist: 'Artista ou serviço solicitado',
    formMessage: 'Mensagem adicional...',
    formSubmit: 'Enviar pedido de booking',
    formNote: 'Isto abre seu aplicativo de e-mail com os detalhes preenchidos.',
    copyEmail: 'Copiar e-mail',
    copiedMsg: 'E-mail copiado',

    footerTagline: 'feito para a comunidade psicodélica.',

    notFoundTitle: 'Página não encontrada',
    notFoundBody: 'A página que você procura não existe.',
    backHome: 'Voltar ao início',

    stayConnected: 'Fique por dentro',
    stayConnectedSubtitle: 'Siga a Tropical Nomads e amigos nas nossas redes.',
    noSocialLinksTitle: 'Sem redes sociais',
    noSocialLinksBody: 'Os perfis sociais aparecerão aqui.',
    openLinkAria: (label) => `Abrir ${label}`,

    switchLanguageTo: (languageLabel) => `Mudar idioma para ${languageLabel}`,
  },
};
