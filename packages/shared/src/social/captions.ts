import type { Artist } from '../schema/catalog.ts';
import type { SocialExtra, SocialExtraKind, SocialPostType } from '../schema/social.ts';
import { captionLanguage, type HourPlace } from './hours.ts';

export interface CaptionParty {
  title: string;
  dateStart: string;
  dateEnd?: string;
  venueName?: string;
  city?: string;
  country?: string;
  isoCountry?: string;
  brand?: string;
}

export interface CaptionArtist {
  name: string;
  bio?: string;
  bioPt?: string;
  country?: string;
  isoCountry?: string;
  countryFlag?: string;
  genres?: readonly string[];
  instagram?: string;
  soundcloud?: string;
  releases?: { label: string; href: string }[];
  sets?: { label: string; href: string }[];
  links?: { pressKit?: string };
}

export interface CaptionLineupAct {
  name: string;
  startsAt?: string;
  stage?: string;
  genre?: string;
  country?: string;
  isoCountry?: string;
  countryFlag?: string;
  instagram?: string;
}

export interface CaptionInput {
  artist?: Pick<Artist, 'name' | 'bio' | 'bioPt' | 'country' | 'isoCountry' | 'genres' | 'instagram' | 'soundcloud' | 'releases' | 'sets' | 'links'> & { countryFlag?: string };
  party: CaptionParty;
  language?: 'en' | 'pt';
  track?: string;
  hour?: string;
  extraName?: string;
  extraKind?: SocialExtraKind;
  type?: SocialPostType;
  extras?: readonly Pick<SocialExtra, 'kind' | 'name'>[];
  lineup?: readonly CaptionLineupAct[];
  stages?: readonly string[];
}

function firstParagraph(value: string | undefined): string {
  const text = (value ?? '').trim();
  if (text === '') {
    return '';
  }
  return text.split(/\n\s*\n/)[0]?.replace(/\s+/g, ' ').trim() ?? '';
}

function fold(value: string): string {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
}

function unique(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const next: string[] = [];
  for (const value of values) {
    const trimmed = value.trim();
    const key = fold(trimmed);
    if (trimmed === '' || seen.has(key)) {
      continue;
    }
    seen.add(key);
    next.push(trimmed);
  }
  return next;
}

function flagEmoji(iso: string | undefined, fallback: string | undefined): string {
  const pictured = (fallback ?? '').trim();
  if (/\p{Extended_Pictographic}/u.test(pictured)) {
    return pictured;
  }
  const code = (iso ?? pictured).trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) {
    return '';
  }
  return String.fromCodePoint(...[...code].map((letter) => 0x1f1e6 + letter.charCodeAt(0) - 65));
}

function instagramHandle(value: string | undefined): string {
  const raw = (value ?? '').trim();
  if (raw === '') {
    return '';
  }
  const fromUrl = /instagram\.com\/([^/?#]+)/i.exec(raw)?.[1];
  const handle = (fromUrl ?? raw).replace(/^@/, '').replace(/\/$/, '');
  return handle === '' ? '' : `@${handle}`;
}

function ordinal(day: number): string {
  const teen = day % 100;
  if (teen >= 11 && teen <= 13) {
    return `${day}th`;
  }
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
}

function eventDate(iso: string, language: 'en' | 'pt', withWeekday: boolean): string {
  const date = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return iso.slice(0, 10);
  }
  if (language === 'pt') {
    return new Intl.DateTimeFormat('pt-PT', {
      ...(withWeekday ? { weekday: 'long' as const } : {}),
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(date);
  }
  const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: 'UTC' }).format(date);
  const month = new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' }).format(date);
  const day = ordinal(date.getUTCDate());
  return withWeekday ? `${weekday}, ${day} ${month} ${date.getUTCFullYear()}` : `${month} ${day}, ${date.getUTCFullYear()}`;
}

function clock(value: string | undefined): string {
  return /(\d{2}:\d{2})/.exec(value ?? '')?.[1] ?? '';
}

function genreLabel(genre: string): string {
  const key = fold(genre);
  if (key === 'progressive' || key === 'progressive psy' || key === 'progressive psytrance') {
    return 'Progressive Psy';
  }
  if (key === 'full-on' || key === 'full on' || key === 'fullon' || key === 'full-on groove') {
    return key === 'full-on groove' ? 'Full-On Groove' : 'Full-On';
  }
  if (key === 'night' || key === 'night psy' || key === 'night psytrance') {
    return 'Night Psytrance';
  }
  return genre.trim();
}

function extraLine(kind: SocialExtraKind, name: string, language: 'en' | 'pt'): string {
  switch (kind) {
    case 'body_painting':
      return '🎨 Body Painting';
    case 'decor':
      return language === 'pt' ? '🌌 Decoração psicadélica' : '🌌 Psychedelic Decorations';
    case 'vj':
    case 'audiovisual':
      return language === 'pt' ? '🎥 VJ e visuais psicadélicos' : '🎥 VJ & Psychedelic Visuals';
    case 'shop':
    case 'afterparty':
    case 'lot_change':
    case 'custom':
      return name.trim() === '' ? '' : `✨ ${name.trim()}`;
    default: {
      const unexpected: never = kind;
      return unexpected;
    }
  }
}

function extraHeadline(kind: SocialExtraKind | undefined, name: string, language: 'en' | 'pt'): string {
  const label = name.trim() || (language === 'pt' ? 'Experiência extra' : 'Special experience');
  if (kind === 'body_painting') {
    return language === 'pt' ? `🎨 BODY PAINTING — ${label} 🎨` : `🎨 BODY PAINTING by ${label} 🎨`;
  }
  return `✨ ${label.toUpperCase()} ✨`;
}

function hashtags(party: CaptionParty): string {
  return unique([
    'psytrance',
    'trance',
    party.city ?? '',
    party.country ?? '',
    fold(party.title).includes('tropical nomads') || fold(party.brand ?? '').includes('nomads') ? 'tropicalnomads' : '',
    fold(party.title).includes('groove') || fold(party.brand ?? '').includes('groove') ? 'tropicalgroove' : '',
    'music',
  ]).map((tag) => `#${tag.replace(/\s+/g, '')}`).join(' ');
}

function countryFromCity(city: string | undefined): { country?: string; isoCountry?: string } {
  switch (fold(city ?? '')) {
    case 'dublin':
      return { country: 'Ireland', isoCountry: 'IE' };
    case 'amsterdam':
      return { country: 'Netherlands', isoCountry: 'NL' };
    case 'athens':
      return { country: 'Greece', isoCountry: 'GR' };
    case 'berlin':
      return { country: 'Germany', isoCountry: 'DE' };
    case 'lisbon':
    case 'lisboa':
      return { country: 'Portugal', isoCountry: 'PT' };
    case 'london':
      return { country: 'United Kingdom', isoCountry: 'GB' };
    default:
      return {};
  }
}

function facts(input: CaptionInput, language: 'en' | 'pt', withWeekday: boolean): string {
  const venue = [input.party.venueName, input.party.city].filter((part) => part && part.trim() !== '').join(', ');
  const sounds = unique([
    ...(input.lineup ?? []).flatMap((act) => (act.genre ?? '').split(/[·,]/).map(genreLabel)),
    ...((input.lineup ?? []).length === 0 ? (input.artist?.genres ?? []).map(genreLabel) : []),
  ]);
  const extras = (input.extras ?? []).map((extra) => extraLine(extra.kind, extra.name, language)).filter((line) => line !== '');
  const stages = unique(input.stages ?? []);
  const start = clock(input.party.dateStart) || clock(input.lineup?.[0]?.startsAt);
  const end = clock(input.party.dateEnd);
  return [
    `🗓️ ${eventDate(input.party.dateStart, language, withWeekday)}${start && !withWeekday ? ` · ${start}` : ''}`,
    start && end ? (language === 'pt' ? `⏰ ${start} às ${end}` : `⏰ ${start} to ${end}`) : '',
    venue ? `📍 ${venue}` : '',
    stages.length > 1 ? (language === 'pt' ? `👽 ${stages.length} pistas` : `👽 ${stages.length} Areas`) : '',
    sounds.length ? `🌀 ${sounds.join(' • ')}` : '',
    ...extras,
    language === 'pt' ? '⚠️ CAPACIDADE LIMITADA' : '⚠️ LIMITED CAPACITY',
    language === 'pt' ? '🎟️ Bilhetes no link da bio!' : '🎟️ Tickets via the link in bio!',
  ].filter((line) => line !== '').join('\n');
}

function artistBlurb(artist: CaptionArtist | undefined, language: 'en' | 'pt'): string {
  if (!artist) {
    return '';
  }
  const bio = language === 'pt' ? firstParagraph(artist.bioPt) || firstParagraph(artist.bio) : firstParagraph(artist.bio) || firstParagraph(artist.bioPt);
  if (bio) {
    return bio;
  }
  const genres = unique((artist.genres ?? []).map(genreLabel));
  const origin = artist.country?.trim() || '';
  const sound = genres.length === 1 ? genres[0] : `${genres.slice(0, -1).join(', ')} and ${genres.at(-1)}`;
  if (genres.length && origin) {
    return language === 'pt'
      ? `${artist.name} chega com ${genres.join(', ')} desde ${origin}.`
      : `${artist.name} brings ${sound} from ${origin}.`;
  }
  if (genres.length) {
    return language === 'pt' ? `${artist.name} chega com ${genres.join(', ')}.` : `${artist.name} brings ${sound} to the dancefloor.`;
  }
  return '';
}

function lineupBlock(lineup: readonly CaptionLineupAct[], timetable: boolean): string {
  return lineup.map((act) => {
    const flag = flagEmoji(act.isoCountry, act.countryFlag);
    const handle = instagramHandle(act.instagram);
    const time = timetable ? clock(act.startsAt) : '';
    return [flag, time, act.name, handle].filter((part) => part !== '').join(' ');
  }).join('\n');
}

function intro(input: CaptionInput, language: 'en' | 'pt'): string[] {
  const title = input.party.title.trim().toUpperCase();
  const type = input.type ?? (input.artist ? 'artist' : 'custom');
  const extraName = input.extraName?.trim() || input.artist?.name || '';
  switch (type) {
    case 'flyer':
    case 'save_the_date':
      return language === 'pt'
        ? [`🌴🌀 ${title} 🌀🌴`, 'Mais um encontro psicadélico, mais uma pista e mais uma noite para ligar a tribo através do PsyTrance. 🕉️💚']
        : [`🌴🌀 ${title} 🌀🌴`, 'One more gathering, one more dancefloor, and one more night to connect through the power of PsyTrance. 🕉️💚'];
    case 'artist': {
      const name = input.artist?.name ?? extraName;
      return [`🌪️ ${name} 🌪️`, artistBlurb(input.artist, language)].filter((line) => line !== '');
    }
    case 'lineup':
    case 'timeline': {
      const count = input.lineup?.length ?? 0;
      const timetable = type === 'timeline' || (input.lineup ?? []).some((act) => clock(act.startsAt) !== '');
      if (timetable) {
        return language === 'pt'
          ? [`🌀 ${title}, HORÁRIO OFICIAL 👽`, 'A viagem está marcada. Guarda o horário e vem para a pista.']
          : [`🌀 ${title}, OFFICIAL TIMETABLE 👽`, 'The journey is set. Save the timetable and see you on the dancefloor.'];
      }
      return language === 'pt'
        ? [`🔥 ${title} 👽`, count ? `O lineup completo já está fechado, com ${count} artistas prontos para a viagem.` : 'O lineup completo já está fechado.']
        : [`🔥 ${title} 👽`, count ? `Here’s the full lineup, with ${count} artists ready to take you on a musical journey.` : 'Here’s the full lineup for the night.'];
    }
    case 'extra':
      return [
        extraHeadline(input.extraKind, extraName, language),
        language === 'pt'
          ? `Nesta edição, a noite também conta com ${extraName || 'uma experiência extra'}, a somar cor, expressão e atmosfera psicadélica.`
          : `For this edition, the night will also feature ${extraName || 'a special experience'}, adding an extra layer of colour, expression and psychedelic atmosphere.`,
      ];
    case 'tickets':
    case 'lot':
      return language === 'pt'
        ? [`🎟️ ${title} 🎟️`, 'Os bilhetes já estão disponíveis. A capacidade é limitada, por isso garante o teu lugar cedo.']
        : [`🎟️ ${title} 🎟️`, 'Tickets are live. Capacity is limited, so secure your place early and join the tribe on the dancefloor.'];
    case 'countdown':
    case 'days_3':
      return language === 'pt'
        ? [`⏳ ${title} ⏳`, type === 'days_3' ? 'Faltam 3 dias. A pista está quase a abrir.' : 'A contagem começou. Prepara a tribo.']
        : [`⏳ ${title} ⏳`, type === 'days_3' ? '3 days to go. The dancefloor is almost open.' : 'The countdown is on. Gather your tribe.'];
    case 'tomorrow':
      return language === 'pt'
        ? [`🌙 É AMANHÃ — ${title} 🌙`, 'Amanhã a tribo encontra-se na pista.']
        : [`🌙 TOMORROW — ${title} 🌙`, 'Tomorrow the tribe meets on the dancefloor.'];
    case 'today':
      return language === 'pt'
        ? [`🔥 É HOJE — ${title} 🔥`, 'Hoje é o dia. Traz a tua energia e vem dançar.']
        : [`🔥 TODAY — ${title} 🔥`, 'Tonight is the night. Bring your energy and let’s dance.'];
    case 'thank_you':
      return language === 'pt'
        ? [`🖤 OBRIGADO — ${title} 🖤`, 'Obrigado a toda a tribo por mais uma noite inesquecível.']
        : [`🖤 THANK YOU — ${title} 🖤`, 'Thank you to the whole tribe for another unforgettable night.'];
    case 'aftermovie':
      return language === 'pt'
        ? [`🎥 AFTERMOVIE — ${title} 🎥`, 'Revive a noite e sente outra vez a energia da pista.']
        : [`🎥 AFTERMOVIE — ${title} 🎥`, 'Relive the night and feel the dancefloor energy one more time.'];
    case 'raffle':
      return language === 'pt'
        ? [`🎁 SORTEIO — ${title} 🎁`, 'Vamos oferecer bilhetes. Segue as instruções no post e boa sorte.']
        : [`🎁 RAFFLE — ${title} 🎁`, 'We’re giving tickets away. Follow the post instructions and good luck.'];
    case 'raffle_result':
      return language === 'pt'
        ? ['🏆 RESULTADO DO SORTEIO 🏆', 'O vencedor já está escolhido. Parabéns e vemo-nos na pista.']
        : ['🏆 RAFFLE RESULT 🏆', 'The winner is in. Congratulations, and see you on the dancefloor.'];
    case 'artist_call':
      return language === 'pt'
        ? [`📣 ${title} 📣`, 'Artistas, esta é a chamada. Junta-te à viagem.']
        : [`📣 ${title} 📣`, 'Artists, this is the call. Join the journey.'];
    case 'setup_bts':
      return language === 'pt'
        ? [`🛠️ BASTIDORES — ${title} 🛠️`, 'A montagem já começou. A noite está a ganhar forma.']
        : [`🛠️ BEHIND THE SCENES — ${title} 🛠️`, 'Setup is underway. The night is taking shape.'];
    case 'experience':
    case 'practical':
      return language === 'pt'
        ? [`ℹ️ ${extraName || title}`, 'Tudo o que precisas de saber para esta edição.']
        : [`ℹ️ ${extraName || title}`, 'Everything you need to know for this edition.'];
    case 'tbt':
      return language === 'pt'
        ? ['📸 TBT 📸', 'Um olhar atrás para a última viagem da tribo.']
        : ['📸 TBT 📸', 'A look back at the tribe’s last journey.'];
    case 'bookings':
    case 'custom':
      return [`✨ ${(extraName || input.party.title).toUpperCase()} ✨`];
    default: {
      const unexpected: never = type;
      return unexpected;
    }
  }
}

export function suggestedTrack(artist: CaptionInput['artist']): string {
  const release = artist?.releases?.find((item) => item.label.trim() !== '');
  if (release) {
    return release.label;
  }
  const set = artist?.sets?.find((item) => item.label.trim() !== '');
  return set?.label ?? '';
}

export function isLegacyGeneratedCaption(caption: string): boolean {
  const text = caption.trim();
  if (text === '') {
    return true;
  }
  return /Limited capacity\. Tickets in(?: bio)?\.?$/m.test(text)
    || /Pick a track for this post\./.test(text)
    || /Suggested track:/.test(text)
    || /Ingressos na bio\.?/.test(text)
    || /Escolha uma faixa para este post\./.test(text)
    || /Sugestão de faixa:/.test(text)
    || /#psytrance #tropicalnomads\s*$/.test(text);
}

export function buildCaption(input: CaptionInput): { caption: string; language: 'en' | 'pt'; track: string; pressKit?: string; missingKit: boolean } {
  const inferred = countryFromCity(input.party.city);
  const party = {
    ...input.party,
    ...(input.party.country ? {} : inferred.country ? { country: inferred.country } : {}),
    ...(input.party.isoCountry ? {} : inferred.isoCountry ? { isoCountry: inferred.isoCountry } : {}),
  };
  const place: HourPlace = { country: party.country, isoCountry: party.isoCountry };
  const language = input.language ?? captionLanguage(place);
  const artist = input.artist;
  const track = (input.track ?? suggestedTrack(artist)).trim();
  const pressKit = artist?.links?.pressKit?.trim();
  const missingKit = Boolean(artist) && !pressKit;
  const type = input.type ?? (artist ? 'artist' : 'custom');
  const filled = { ...input, party, type };
  const timetable = type === 'timeline' || (type === 'lineup' && (input.lineup ?? []).some((act) => clock(act.startsAt) !== ''));
  const blocks = [
    ...intro(filled, language),
    type === 'lineup' || type === 'timeline' ? lineupBlock(input.lineup ?? [], timetable) : '',
    facts(filled, language, type === 'lineup' || type === 'timeline' || type === 'today' || type === 'tomorrow'),
    language === 'pt'
      ? 'Traz a tua tribo, traz a tua energia, e vemo-nos na pista. 🌴🖤'
      : 'Bring your tribe, bring your energy, and let’s make this night one to remember. 🌴🖤',
    hashtags(party),
  ].filter((block) => block !== '');
  return { caption: blocks.join('\n\n'), language, track, ...(pressKit ? { pressKit } : {}), missingKit };
}
