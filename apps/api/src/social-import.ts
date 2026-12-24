import {
  artistIdFromName,
  defaultInstagramPages,
  partyTimezone,
  socialMediumForKind,
  splitCsvLine,
  type Production,
  type SocialPost,
  type SocialPostKind,
  type SocialPostType,
} from 'tropical-nomads-shared';

function fold(value: string): string {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
}

function isoDate(value: string): string | undefined {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value.trim());
  if (!match) {
    return undefined;
  }
  return `${match[3]}-${match[2]?.padStart(2, '0')}-${match[1]?.padStart(2, '0')}`;
}

function kindOf(tipo: string): SocialPostKind {
  const value = fold(tipo);
  if (/\b(carrossel|carousel|carrousel)\b/.test(value)) return 'carousel';
  if (value.includes('story')) return 'story';
  if (value.includes('reel') || value.includes('humanizado')) return 'reel';
  return 'feed';
}

function typeOf(name: string, tipo: string): SocialPostType {
  const value = fold(`${name} ${tipo}`);
  if (value.includes('save the date')) return 'save_the_date';
  if (value.includes('flyer')) return 'flyer';
  if (value.includes('lineup') || value.includes('line up')) return 'lineup';
  if (value.includes('sorteio') || value.includes('raffle')) return value.includes('result') ? 'raffle_result' : 'raffle';
  if (value.includes('tbt')) return 'tbt';
  if (value.includes('aftermovie') || value.includes('after movie')) return 'aftermovie';
  if (value.includes('amanha') || value.includes('tomorrow')) return 'tomorrow';
  if (value.includes('hoje') || value.includes('today')) return 'today';
  if (value.includes('obrigado') || value.includes('thank')) return 'thank_you';
  if (value.includes('3 days') || value.includes('3 dias')) return 'days_3';
  if (value.includes('timeline')) return 'timeline';
  if (fold(tipo).includes('story')) return 'custom';
  return 'artist';
}

function namesMatch(partyName: string, production: Production): boolean {
  const needle = fold(partyName);
  const title = fold(production.title);
  if (needle === '' || title === '') {
    return false;
  }
  return title.includes(needle) || needle.includes(title);
}

function partyEventDate(partyName: string, postDate: string): string | undefined {
  const match = /(\d{1,2})\/(\d{1,2})/.exec(partyName);
  if (!match) {
    return undefined;
  }
  return `${postDate.slice(0, 4)}-${match[2]?.padStart(2, '0')}-${match[1]?.padStart(2, '0')}`;
}

function cityMatch(partyName: string, production: Production): boolean {
  const city = fold(production.city);
  return city !== '' && fold(partyName).includes(city);
}

function matchProduction(productions: readonly Production[], partyName: string, date: string): Production | undefined {
  const needle = fold(partyName);
  if (needle === '') {
    return undefined;
  }
  const eventDate = partyEventDate(partyName, date);
  const onEventDate = eventDate ? productions.filter((item) => item.dateStart.slice(0, 10) === eventDate) : [];
  if (onEventDate.length === 1) {
    return onEventDate[0];
  }
  if (onEventDate.length > 1) {
    return onEventDate.find((item) => cityMatch(partyName, item)) ?? onEventDate.find((item) => namesMatch(partyName, item));
  }
  const onPostDate = productions.filter((item) => item.dateStart.slice(0, 10) === date);
  return (
    onPostDate.find((item) => namesMatch(partyName, item) || cityMatch(partyName, item)) ??
    productions.find((item) => namesMatch(partyName, item))
  );
}

export function parseOverviewInstagram(csv: string, productions: readonly Production[]): SocialPost[] {
  const lines = csv.split(/\r?\n/).filter((line) => line.trim() !== '');
  const posts: SocialPost[] = [];
  for (const line of lines) {
    const cells = splitCsvLine(line);
    const date = isoDate(cells[1] ?? '');
    const tipo = cells[3] ?? '';
    const designer = cells[4] ?? '';
    const posted = fold(cells[6] ?? '') === 'sim';
    const account = cells[7] ?? '';
    const partyName = cells[8] ?? '';
    const name = cells[9] ?? '';
    const caption = cells[10] ?? '';
    const track = cells[11] ?? '';
    const traffic = cells[12] ?? '';
    const likesRaw = cells[13] ?? '';
    if (!date || name.trim() === '' || fold(name) === 'nome') {
      continue;
    }
    const production = matchProduction(productions, partyName, date);
    const partyId = production?.partyId ?? production?.id ?? artistIdFromName(partyName || 'geral');
    const pages = defaultInstagramPages({
      title: production?.title ?? partyName,
      city: production?.city,
      brand: production?.brand,
    });
    const likes = Number(likesRaw.replace(/[^\d]/g, ''));
    const type = typeOf(name, tipo);
    const kind = kindOf(tipo);
    const id = `import-${date}-${artistIdFromName(`${partyName}-${name}`)}-${posts.length}`.slice(0, 80);
    posts.push({
      id,
      version: 1,
      partyId,
      ...(production ? { productionId: production.id } : {}),
      brand: account || pages[0]?.handle || '@tropicalnomads.events',
      accounts: [account || pages[0]?.handle || '@tropicalnomads.events'],
      collabAccounts: [],
      type,
      kind,
      medium: socialMediumForKind(kind),
      name,
      ...(type === 'artist' ? { artistName: name } : {}),
      scheduledOn: date,
      hour: kind === 'story' ? '19:00' : '18:00',
      timezone: partyTimezone({ timezone: undefined, country: production?.city === 'Dublin' ? 'Ireland' : undefined }),
      caption,
      ...(track ? { track } : {}),
      status: posted ? 'posted' : 'planned',
      designer: designer || 'FLN',
      artDueOn: date,
      reviewDueOn: date,
      imported: true,
      ...(traffic ? { traffic } : {}),
      ...(Number.isFinite(likes) && likes > 0 ? { likes } : {}),
      channels: ['instagram', 'facebook'],
      createdAt: `${date}T00:00:00.000Z`,
      updatedAt: `${date}T00:00:00.000Z`,
    });
  }
  return posts;
}
