import { fail, finish, isRecord, ok, rejectSensitive, rejectUnknown, type ParseResult } from './result.ts';
import { parseEnum } from './values.ts';
import {
  contactsFromGoabaseList,
  contactsFromGoabaseParty,
  fillEmptyContact,
  instagramProfileUrl,
} from './bookings-contacts.ts';

export const bookingsDeskFields = ['version', 'parties', 'notes', 'tours', 'pitches', 'contactLeads'] as const;

export const sceneRelationships = ['ours', 'friend', 'imported'] as const;
export type SceneRelationship = (typeof sceneRelationships)[number];

export const storedRelationships = ['friend', 'imported'] as const;
export type StoredRelationship = (typeof storedRelationships)[number];

export const tourPrecisions = ['month', 'dates'] as const;
export type TourPrecision = (typeof tourPrecisions)[number];

export const tourAvailabilities = ['open', 'closed'] as const;
export type TourAvailability = (typeof tourAvailabilities)[number];

export const pitchStatuses = ['talking', 'booked', 'passed'] as const;
export type PitchStatus = (typeof pitchStatuses)[number];

export const europeanCountries = [
  ['AL', 'Albania'],
  ['AD', 'Andorra'],
  ['AT', 'Austria'],
  ['BY', 'Belarus'],
  ['BE', 'Belgium'],
  ['BA', 'Bosnia and Herzegovina'],
  ['BG', 'Bulgaria'],
  ['HR', 'Croatia'],
  ['CY', 'Cyprus'],
  ['CZ', 'Czech Republic'],
  ['DK', 'Denmark'],
  ['EE', 'Estonia'],
  ['FI', 'Finland'],
  ['FR', 'France'],
  ['DE', 'Germany'],
  ['GR', 'Greece'],
  ['HU', 'Hungary'],
  ['IS', 'Iceland'],
  ['IE', 'Ireland'],
  ['IT', 'Italy'],
  ['XK', 'Kosovo'],
  ['LV', 'Latvia'],
  ['LI', 'Liechtenstein'],
  ['LT', 'Lithuania'],
  ['LU', 'Luxembourg'],
  ['MT', 'Malta'],
  ['MD', 'Moldova'],
  ['MC', 'Monaco'],
  ['ME', 'Montenegro'],
  ['NL', 'Netherlands'],
  ['MK', 'North Macedonia'],
  ['NO', 'Norway'],
  ['PL', 'Poland'],
  ['PT', 'Portugal'],
  ['RO', 'Romania'],
  ['RU', 'Russia'],
  ['SM', 'San Marino'],
  ['RS', 'Serbia'],
  ['SK', 'Slovakia'],
  ['SI', 'Slovenia'],
  ['ES', 'Spain'],
  ['SE', 'Sweden'],
  ['CH', 'Switzerland'],
  ['UA', 'Ukraine'],
  ['GB', 'United Kingdom'],
  ['VA', 'Vatican City'],
] as const;

const countryAliases: Record<string, string> = {
  uk: 'GB',
  'united kingdom': 'GB',
  england: 'GB',
  scotland: 'GB',
  wales: 'GB',
  'northern ireland': 'GB',
  holland: 'NL',
  'the netherlands': 'NL',
  czechia: 'CZ',
  macedonia: 'MK',
  'russian federation': 'RU',
};

const worldCountryAliases: Record<string, string> = {
  ...countryAliases,
  usa: 'US',
  us: 'US',
  'u s': 'US',
  'u s a': 'US',
  'united states': 'US',
  'united states of america': 'US',
  brasil: 'BR',
  'south korea': 'KR',
  korea: 'KR',
  'north korea': 'KP',
};

const worldIsoCodes = [
  'AD', 'AE', 'AF', 'AG', 'AI', 'AL', 'AM', 'AO', 'AQ', 'AR', 'AS', 'AT', 'AU', 'AW', 'AX', 'AZ',
  'BA', 'BB', 'BD', 'BE', 'BF', 'BG', 'BH', 'BI', 'BJ', 'BL', 'BM', 'BN', 'BO', 'BQ', 'BR', 'BS', 'BT', 'BV', 'BW', 'BY', 'BZ',
  'CA', 'CC', 'CD', 'CF', 'CG', 'CH', 'CI', 'CK', 'CL', 'CM', 'CN', 'CO', 'CR', 'CU', 'CV', 'CW', 'CX', 'CY', 'CZ',
  'DE', 'DJ', 'DK', 'DM', 'DO', 'DZ',
  'EC', 'EE', 'EG', 'EH', 'ER', 'ES', 'ET',
  'FI', 'FJ', 'FK', 'FM', 'FO', 'FR',
  'GA', 'GB', 'GD', 'GE', 'GF', 'GG', 'GH', 'GI', 'GL', 'GM', 'GN', 'GP', 'GQ', 'GR', 'GS', 'GT', 'GU', 'GW', 'GY',
  'HK', 'HM', 'HN', 'HR', 'HT', 'HU',
  'ID', 'IE', 'IL', 'IM', 'IN', 'IO', 'IQ', 'IR', 'IS', 'IT',
  'JE', 'JM', 'JO', 'JP',
  'KE', 'KG', 'KH', 'KI', 'KM', 'KN', 'KP', 'KR', 'KW', 'KY', 'KZ',
  'LA', 'LB', 'LC', 'LI', 'LK', 'LR', 'LS', 'LT', 'LU', 'LV', 'LY',
  'MA', 'MC', 'MD', 'ME', 'MF', 'MG', 'MH', 'MK', 'ML', 'MM', 'MN', 'MO', 'MP', 'MQ', 'MR', 'MS', 'MT', 'MU', 'MV', 'MW', 'MX', 'MY', 'MZ',
  'NA', 'NC', 'NE', 'NF', 'NG', 'NI', 'NL', 'NO', 'NP', 'NR', 'NU', 'NZ',
  'OM',
  'PA', 'PE', 'PF', 'PG', 'PH', 'PK', 'PL', 'PM', 'PN', 'PR', 'PS', 'PT', 'PW', 'PY',
  'QA',
  'RE', 'RO', 'RS', 'RU', 'RW',
  'SA', 'SB', 'SC', 'SD', 'SE', 'SG', 'SH', 'SI', 'SJ', 'SK', 'SL', 'SM', 'SN', 'SO', 'SR', 'SS', 'ST', 'SV', 'SX', 'SY', 'SZ',
  'TC', 'TD', 'TF', 'TG', 'TH', 'TJ', 'TK', 'TL', 'TM', 'TN', 'TO', 'TR', 'TT', 'TV', 'TW', 'TZ',
  'UA', 'UG', 'UM', 'US', 'UY', 'UZ',
  'VA', 'VC', 'VE', 'VG', 'VI', 'VN', 'VU',
  'WF', 'WS',
  'XK',
  'YE', 'YT',
  'ZA', 'ZM', 'ZW',
] as const;

const europeNameByIso = new Map<string, string>(europeanCountries);
const worldCountryNames: Record<string, string> = {
  AE: 'United Arab Emirates',
  AF: 'Afghanistan',
  AG: 'Antigua & Barbuda',
  AI: 'Anguilla',
  AM: 'Armenia',
  AO: 'Angola',
  AQ: 'Antarctica',
  AR: 'Argentina',
  AS: 'American Samoa',
  AU: 'Australia',
  AW: 'Aruba',
  AX: 'Åland Islands',
  AZ: 'Azerbaijan',
  BB: 'Barbados',
  BD: 'Bangladesh',
  BF: 'Burkina Faso',
  BH: 'Bahrain',
  BI: 'Burundi',
  BJ: 'Benin',
  BL: 'St. Barthélemy',
  BM: 'Bermuda',
  BN: 'Brunei',
  BO: 'Bolivia',
  BQ: 'Caribbean Netherlands',
  BR: 'Brazil',
  BS: 'Bahamas',
  BT: 'Bhutan',
  BV: 'Bouvet Island',
  BW: 'Botswana',
  BZ: 'Belize',
  CA: 'Canada',
  CC: 'Cocos (Keeling) Islands',
  CD: 'Congo - Kinshasa',
  CF: 'Central African Republic',
  CG: 'Congo - Brazzaville',
  CI: 'Côte d’Ivoire',
  CK: 'Cook Islands',
  CL: 'Chile',
  CM: 'Cameroon',
  CN: 'China',
  CO: 'Colombia',
  CR: 'Costa Rica',
  CU: 'Cuba',
  CV: 'Cape Verde',
  CW: 'Curaçao',
  CX: 'Christmas Island',
  DJ: 'Djibouti',
  DM: 'Dominica',
  DO: 'Dominican Republic',
  DZ: 'Algeria',
  EC: 'Ecuador',
  EG: 'Egypt',
  EH: 'Western Sahara',
  ER: 'Eritrea',
  ET: 'Ethiopia',
  FJ: 'Fiji',
  FK: 'Falkland Islands',
  FM: 'Micronesia',
  FO: 'Faroe Islands',
  GA: 'Gabon',
  GD: 'Grenada',
  GE: 'Georgia',
  GF: 'French Guiana',
  GG: 'Guernsey',
  GH: 'Ghana',
  GI: 'Gibraltar',
  GL: 'Greenland',
  GM: 'Gambia',
  GN: 'Guinea',
  GP: 'Guadeloupe',
  GQ: 'Equatorial Guinea',
  GS: 'South Georgia & South Sandwich Islands',
  GT: 'Guatemala',
  GU: 'Guam',
  GW: 'Guinea-Bissau',
  GY: 'Guyana',
  HK: 'Hong Kong SAR China',
  HM: 'Heard & McDonald Islands',
  HN: 'Honduras',
  HT: 'Haiti',
  ID: 'Indonesia',
  IL: 'Israel',
  IM: 'Isle of Man',
  IN: 'India',
  IO: 'British Indian Ocean Territory',
  IQ: 'Iraq',
  IR: 'Iran',
  JE: 'Jersey',
  JM: 'Jamaica',
  JO: 'Jordan',
  JP: 'Japan',
  KE: 'Kenya',
  KG: 'Kyrgyzstan',
  KH: 'Cambodia',
  KI: 'Kiribati',
  KM: 'Comoros',
  KN: 'St. Kitts & Nevis',
  KP: 'North Korea',
  KR: 'South Korea',
  KW: 'Kuwait',
  KY: 'Cayman Islands',
  KZ: 'Kazakhstan',
  LA: 'Laos',
  LB: 'Lebanon',
  LC: 'St. Lucia',
  LK: 'Sri Lanka',
  LR: 'Liberia',
  LS: 'Lesotho',
  LY: 'Libya',
  MA: 'Morocco',
  MF: 'St. Martin',
  MG: 'Madagascar',
  MH: 'Marshall Islands',
  ML: 'Mali',
  MM: 'Myanmar (Burma)',
  MN: 'Mongolia',
  MO: 'Macao SAR China',
  MP: 'Northern Mariana Islands',
  MQ: 'Martinique',
  MR: 'Mauritania',
  MS: 'Montserrat',
  MU: 'Mauritius',
  MV: 'Maldives',
  MW: 'Malawi',
  MX: 'Mexico',
  MY: 'Malaysia',
  MZ: 'Mozambique',
  NA: 'Namibia',
  NC: 'New Caledonia',
  NE: 'Niger',
  NF: 'Norfolk Island',
  NG: 'Nigeria',
  NI: 'Nicaragua',
  NP: 'Nepal',
  NR: 'Nauru',
  NU: 'Niue',
  NZ: 'New Zealand',
  OM: 'Oman',
  PA: 'Panama',
  PE: 'Peru',
  PF: 'French Polynesia',
  PG: 'Papua New Guinea',
  PH: 'Philippines',
  PK: 'Pakistan',
  PM: 'St. Pierre & Miquelon',
  PN: 'Pitcairn Islands',
  PR: 'Puerto Rico',
  PS: 'Palestinian Territories',
  PW: 'Palau',
  PY: 'Paraguay',
  QA: 'Qatar',
  RE: 'Réunion',
  RW: 'Rwanda',
  SA: 'Saudi Arabia',
  SB: 'Solomon Islands',
  SC: 'Seychelles',
  SD: 'Sudan',
  SG: 'Singapore',
  SH: 'St. Helena',
  SJ: 'Svalbard & Jan Mayen',
  SL: 'Sierra Leone',
  SN: 'Senegal',
  SO: 'Somalia',
  SR: 'Suriname',
  SS: 'South Sudan',
  ST: 'São Tomé & Príncipe',
  SV: 'El Salvador',
  SX: 'Sint Maarten',
  SY: 'Syria',
  SZ: 'Eswatini',
  TC: 'Turks & Caicos Islands',
  TD: 'Chad',
  TF: 'French Southern Territories',
  TG: 'Togo',
  TH: 'Thailand',
  TJ: 'Tajikistan',
  TK: 'Tokelau',
  TL: 'Timor-Leste',
  TM: 'Turkmenistan',
  TN: 'Tunisia',
  TO: 'Tonga',
  TR: 'Türkiye',
  TT: 'Trinidad & Tobago',
  TV: 'Tuvalu',
  TW: 'Taiwan',
  TZ: 'Tanzania',
  UG: 'Uganda',
  UM: 'U.S. Outlying Islands',
  US: 'United States',
  UY: 'Uruguay',
  UZ: 'Uzbekistan',
  VC: 'St. Vincent & Grenadines',
  VE: 'Venezuela',
  VG: 'British Virgin Islands',
  VI: 'U.S. Virgin Islands',
  VN: 'Vietnam',
  VU: 'Vanuatu',
  WF: 'Wallis & Futuna',
  WS: 'Samoa',
  YE: 'Yemen',
  YT: 'Mayotte',
  ZA: 'South Africa',
  ZM: 'Zambia',
  ZW: 'Zimbabwe',
};

function worldCountryName(iso: string): string | undefined {
  return europeNameByIso.get(iso) ?? worldCountryNames[iso];
}

export const worldCountries: readonly (readonly [string, string])[] = worldIsoCodes
  .flatMap((iso) => {
    const name = worldCountryName(iso);
    return name ? [[iso, name] as const] : [];
  })
  .sort((left, right) => left[1].localeCompare(right[1], 'en'));

const countryByIso = new Map<string, string>(europeanCountries);
const isoByCountry = new Map<string, string>([
  ...europeanCountries.map(([iso, name]) => [fold(name), iso] as const),
  ...Object.entries(countryAliases),
]);
const worldByIso = new Map<string, string>(worldCountries);
const isoByWorldCountry = new Map<string, string>([
  ...worldCountries.map(([iso, name]) => [fold(name), iso] as const),
  ...Object.entries(worldCountryAliases),
]);

export interface SceneContact {
  name?: string;
  email?: string;
  instagram?: string;
  note?: string;
}

export interface StoredSceneParty {
  id: string;
  relationship: StoredRelationship;
  title: string;
  startsOn: string;
  endsOn: string;
  city: string;
  country: string;
  isoCountry: string;
  organizer?: string;
  contact?: SceneContact;
  sourceUrl?: string;
  goabaseId?: string;
}

export interface OursNote {
  catalogPartyId: string;
  contact?: SceneContact;
  note?: string;
}

export interface Tour {
  id: string;
  artistId: string;
  startsOn: string;
  endsOn: string;
  precision: TourPrecision;
  availability: TourAvailability;
  region: 'europe';
  note?: string;
}

export interface Pitch {
  id: string;
  tourId: string;
  scenePartyId: string;
  status: PitchStatus;
  note?: string;
}

export interface ContactLead {
  id: string;
  partyId: string;
  sourceUrl: string;
  email?: string;
  instagram?: string;
}

export interface BookingsDesk {
  version: number;
  parties: StoredSceneParty[];
  notes: OursNote[];
  tours: Tour[];
  pitches: Pitch[];
  contactLeads: ContactLead[];
}

export interface SceneParty {
  id: string;
  relationship: SceneRelationship;
  title: string;
  startsOn: string;
  endsOn: string;
  city: string;
  country: string;
  isoCountry: string;
  organizer?: string;
  contact?: SceneContact;
  sourceUrl?: string;
  goabaseId?: string;
  catalogPartyId?: string;
  lineupNames: string[];
}

export interface CatalogPartySource {
  id: string;
  title: string;
  dateStart: string;
  dateEnd?: string;
  city: string;
  country: string;
  isoCountry: string;
  organizer?: string;
  goabaseUrl?: string;
  partnerName?: string;
  partnerInstagram?: string;
  lineupNames: readonly string[];
}

export interface Suggestion {
  party: SceneParty;
  pitch?: Pitch;
}

export interface TourSuggestions {
  open: Suggestion[];
  booked: Suggestion[];
  passed: Suggestion[];
  alreadyPlaying: Suggestion[];
}

export interface BoardArtist {
  id: string;
  name: string;
  genres: readonly string[];
}

export interface BoardRow {
  artist: BoardArtist;
  tours: Tour[];
  labelStart: string;
  labelEnd: string;
}

export interface ArtistBoard {
  coming: BoardRow[];
  earlier: BoardRow[];
  undated: BoardArtist[];
}

const dayPattern = /^\d{4}-\d{2}-\d{2}$/;
const idPattern = /^[A-Za-z0-9_-]{1,80}$/;
const friendIdPattern = /^friend-[a-f0-9]{8,32}$/;
const goabaseIdPattern = /^\d{1,12}$/;

export function emptyBookingsDesk(): BookingsDesk {
  return { version: 1, parties: [], notes: [], tours: [], pitches: [], contactLeads: [] };
}

export function oursSceneId(catalogPartyId: string): string {
  return `ours-${catalogPartyId}`;
}

export function goabaseSceneId(goabaseId: string): string {
  return `goabase-${goabaseId}`;
}

export function foldName(value: string): string {
  return fold(value);
}

export function sameArtistName(left: string, right: string): boolean {
  const name = fold(left);
  return name !== '' && name === fold(right);
}

export function europeCode(isoCountry: string, country: string): string | undefined {
  const iso = isoCountry.trim().toUpperCase();
  if (iso === 'UK') {
    return 'GB';
  }
  if (countryByIso.has(iso)) {
    return iso;
  }
  const named = isoByCountry.get(fold(country));
  return named && countryByIso.has(named) ? named : undefined;
}

export function inEurope(isoCountry: string, country: string): boolean {
  return europeCode(isoCountry, country) !== undefined;
}

export function worldCode(isoCountry: string, country: string): string | undefined {
  const iso = isoCountry.trim().toUpperCase();
  if (iso === 'UK') {
    return 'GB';
  }
  if (worldByIso.has(iso)) {
    return iso;
  }
  return isoByWorldCountry.get(fold(country));
}

export function tourWindow(tour: Pick<Tour, 'startsOn' | 'endsOn' | 'precision'>): { startsOn: string; endsOn: string } {
  if (tour.precision === 'dates') {
    return { startsOn: tour.startsOn, endsOn: tour.endsOn };
  }
  return { startsOn: monthStart(tour.startsOn), endsOn: monthEnd(tour.endsOn) };
}

export function rangesOverlap(leftStart: string, leftEnd: string, rightStart: string, rightEnd: string): boolean {
  return leftStart <= rightEnd && rightStart <= leftEnd;
}

export function dateWindow(from: string, to: string): { from: string; to: string } | undefined {
  if (!isIsoDate(from) || !isIsoDate(to) || from > to) {
    return undefined;
  }
  const span = Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
  if (span > 366) {
    return undefined;
  }
  return { from, to };
}

export function barSpan(startsOn: string, endsOn: string, year: number): { left: number; width: number } | undefined {
  if (!isIsoDate(startsOn) || !isIsoDate(endsOn) || !Number.isInteger(year)) {
    return undefined;
  }
  const days = leapYear(year) ? 366 : 365;
  const start = dayIndex(startsOn, year);
  const end = dayIndex(endsOn, year);
  if (end < 0 || start > days - 1) {
    return undefined;
  }
  const clipStart = Math.max(start, 0);
  const clipEnd = Math.min(end, days - 1);
  const left = (clipStart / days) * 100;
  const width = ((clipEnd - clipStart + 1) / days) * 100;
  return { left, width: Math.min(width, 100 - left) };
}

export function parseBookingsDesk(input: unknown): ParseResult<BookingsDesk> {
  const read = readObject(input);
  if (!read.ok) {
    return read;
  }
  const errors: string[] = [];
  rejectUnknown(read.value, bookingsDeskFields, errors);
  rejectSensitive(read.value, errors);
  const version = requireVersion(read.value.version, errors);
  const parties = parseList(read.value.parties, 'parties', parseStoredSceneParty, errors);
  const notes = parseList(read.value.notes, 'notes', parseOursNote, errors);
  const tours = parseList(read.value.tours, 'tours', parseTour, errors);
  const pitches = parseList(read.value.pitches, 'pitches', parsePitch, errors);
  const contactLeads = read.value.contactLeads === undefined ? [] : parseList(read.value.contactLeads, 'contactLeads', parseContactLead, errors);
  if (version === undefined || !parties || !notes || !tours || !pitches || !contactLeads) {
    return fail(errors);
  }
  if (new Set(parties.map((party) => party.id)).size !== parties.length) {
    errors.push('parties repeat an id');
  }
  if (new Set(parties.flatMap((party) => (party.goabaseId ? [party.goabaseId] : []))).size !== parties.filter((party) => party.goabaseId).length) {
    errors.push('parties repeat a goabase id');
  }
  if (new Set(notes.map((note) => note.catalogPartyId)).size !== notes.length) {
    errors.push('notes repeat a party');
  }
  if (new Set(tours.map((tour) => tour.id)).size !== tours.length) {
    errors.push('tours repeat an id');
  }
  const tourIds = new Set(tours.map((tour) => tour.id));
  const seenPitch = new Set<string>();
  for (const pitch of pitches) {
    if (!tourIds.has(pitch.tourId)) {
      errors.push('pitch tour is missing');
    }
    const key = `${pitch.tourId}\n${pitch.scenePartyId}`;
    if (seenPitch.has(key)) {
      errors.push('pitches repeat a party');
    }
    seenPitch.add(key);
  }
  const partyIds = new Set(parties.map((party) => party.id));
  if (new Set(contactLeads.map((lead) => lead.id)).size !== contactLeads.length) {
    errors.push('contactLeads repeat an id');
  }
  if (new Set(contactLeads.map((lead) => lead.partyId)).size !== contactLeads.length) {
    errors.push('contactLeads repeat a party');
  }
  for (const lead of contactLeads) {
    if (!partyIds.has(lead.partyId)) {
      errors.push('contact lead party is missing');
    }
  }
  return finish(errors, { version, parties, notes, tours, pitches, contactLeads });
}

export function parseStoredSceneParty(input: unknown): ParseResult<StoredSceneParty> {
  const read = readObject(input);
  if (!read.ok) {
    return read;
  }
  const errors: string[] = [];
  rejectUnknown(read.value, ['id', 'relationship', 'title', 'startsOn', 'endsOn', 'city', 'country', 'isoCountry', 'organizer', 'contact', 'sourceUrl', 'goabaseId'], errors);
  rejectSensitive(read.value, errors);
  const relationship = parseEnum(read.value.relationship, storedRelationships, 'relationship');
  if (!relationship.ok) {
    errors.push(...relationship.errors);
  }
  const id = cleanRequired(read.value.id, 'id', errors, 80);
  const title = cleanRequired(read.value.title, 'title', errors, 160);
  const startsOn = cleanDate(read.value.startsOn, 'startsOn', errors);
  const endsOn = cleanDate(read.value.endsOn, 'endsOn', errors);
  const city = cleanRequired(read.value.city, 'city', errors, 80);
  const country = cleanRequired(read.value.country, 'country', errors, 80);
  const isoCountry = cleanIso(read.value.isoCountry, country, errors);
  const organizer = cleanOptional(read.value, 'organizer', errors, 120);
  const contact = parseContact(read.value.contact, errors);
  const sourceUrl = cleanOptional(read.value, 'sourceUrl', errors, 300);
  const goabaseId = cleanOptional(read.value, 'goabaseId', errors, 12);
  if (startsOn && endsOn && startsOn > endsOn) {
    errors.push('endsOn is before startsOn');
  }
  if (relationship.ok && relationship.value === 'imported') {
    if (!goabaseId || !goabaseIdPattern.test(goabaseId)) {
      errors.push('goabaseId is required');
    } else if (id && id !== goabaseSceneId(goabaseId)) {
      errors.push('id does not match goabaseId');
    }
  }
  if (relationship.ok && relationship.value === 'friend') {
    if (goabaseId) {
      errors.push('goabaseId is not a field');
    }
    if (id && !friendIdPattern.test(id)) {
      errors.push('id is required');
    }
  }
  if (!relationship.ok || !id || !title || !startsOn || !endsOn || !city || !country || !isoCountry || contact === null) {
    return fail(errors);
  }
  const party: StoredSceneParty = { id, relationship: relationship.value, title, startsOn, endsOn, city, country, isoCountry };
  if (organizer) {
    party.organizer = organizer;
  }
  if (contact) {
    party.contact = contact;
  }
  if (sourceUrl) {
    party.sourceUrl = sourceUrl;
  }
  if (relationship.value === 'imported' && goabaseId) {
    party.goabaseId = goabaseId;
  }
  return finish(errors, party);
}

export function sceneFromCatalog(source: CatalogPartySource, note?: OursNote, scope: 'europe' | 'worldwide' = 'europe'): SceneParty | undefined {
  const startsOn = source.dateStart.slice(0, 10);
  const endsOn = (source.dateEnd ?? source.dateStart).slice(0, 10);
  const europeanCode = europeCode(source.isoCountry, source.country);
  if ((!europeanCode && scope === 'europe') || !isIsoDate(startsOn) || !isIsoDate(endsOn) || startsOn > endsOn || source.title.trim() === '') {
    return undefined;
  }
  const isoCountry = europeanCode ?? source.isoCountry.trim().toUpperCase();
  const country = countryByIso.get(isoCountry) ?? source.country.trim();
  const partner = partnerContact(source.partnerName, source.partnerInstagram);
  const contact = mergeContact(note?.contact, partner);
  const party: SceneParty = {
    id: oursSceneId(source.id),
    relationship: 'ours',
    title: source.title.trim(),
    startsOn,
    endsOn,
    city: source.city.trim(),
    country,
    isoCountry,
    lineupNames: [...source.lineupNames],
    catalogPartyId: source.id,
  };
  if (source.organizer?.trim()) {
    party.organizer = source.organizer.trim();
  }
  if (contact) {
    party.contact = contact;
  }
  if (source.goabaseUrl?.trim()) {
    party.sourceUrl = source.goabaseUrl.trim();
    const goabaseId = goabaseIdFromUrl(party.sourceUrl);
    if (goabaseId) {
      party.goabaseId = goabaseId;
    }
  }
  if (note?.note?.trim()) {
    party.contact = { ...party.contact, note: note.note.trim() };
  }
  return party;
}

export function buildScene(catalog: readonly CatalogPartySource[], desk: BookingsDesk): SceneParty[] {
  const notes = new Map(desk.notes.map((note) => [note.catalogPartyId, note]));
  const ours = catalog.flatMap((source) => {
    const party = sceneFromCatalog(source, notes.get(source.id));
    return party ? [party] : [];
  });
  const stored = desk.parties.map(storedScene);
  return [...ours, ...stored].sort((left, right) => left.startsOn.localeCompare(right.startsOn) || left.title.localeCompare(right.title) || left.id.localeCompare(right.id));
}

export function goabaseIdFromUrl(url: string | undefined): string | undefined {
  if (!url) {
    return undefined;
  }
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || parsed.hostname.replace(/^www\./, '') !== 'goabase.net') {
      return undefined;
    }
    const parts = parsed.pathname.split('/').filter(Boolean);
    const last = parts[parts.length - 1] ?? '';
    return goabaseIdPattern.test(last) ? last : undefined;
  } catch {
    return undefined;
  }
}

export function collapseDuplicateParties(parties: readonly SceneParty[]): { parties: SceneParty[]; aliases: Map<string, string> } {
  const oursByGoabase = new Map<string, SceneParty>();
  const oursByUrl = new Map<string, SceneParty>();
  for (const party of parties) {
    if (party.relationship !== 'ours') {
      continue;
    }
    const goabaseId = party.goabaseId ?? goabaseIdFromUrl(party.sourceUrl);
    if (goabaseId) {
      oursByGoabase.set(goabaseId, party);
    }
    if (party.sourceUrl) {
      oursByUrl.set(party.sourceUrl, party);
    }
  }
  const aliases = new Map<string, string>();
  const merged = new Map<string, SceneParty>();
  for (const party of parties) {
    if (party.relationship !== 'imported') {
      continue;
    }
    const goabaseId = party.goabaseId ?? goabaseIdFromUrl(party.sourceUrl);
    const ours = (goabaseId ? oursByGoabase.get(goabaseId) : undefined) ?? (party.sourceUrl ? oursByUrl.get(party.sourceUrl) : undefined);
    if (!ours) {
      continue;
    }
    aliases.set(party.id, ours.id);
    merged.set(ours.id, mergeCollapsedParty(merged.get(ours.id) ?? ours, party));
  }
  return {
    parties: parties.flatMap((party) => {
      if (aliases.has(party.id)) {
        return [];
      }
      return [merged.get(party.id) ?? party];
    }),
    aliases,
  };
}

export function suggestForTour(tour: Tour, parties: readonly SceneParty[], pitches: readonly Pitch[], artistName: string): TourSuggestions {
  const collapsed = collapseDuplicateParties(parties);
  const window = tourWindow(tour);
  const forTour = pitches.filter((pitch) => pitch.tourId === tour.id);
  const pitchFor = new Map(forTour.map((pitch) => [collapsed.aliases.get(pitch.scenePartyId) ?? pitch.scenePartyId, pitch]));
  const open: Suggestion[] = [];
  const booked: Suggestion[] = [];
  const passed: Suggestion[] = [];
  const alreadyPlaying: Suggestion[] = [];
  for (const party of collapsed.parties) {
    const pitch = pitchFor.get(party.id);
    const playing = party.relationship === 'ours' && party.lineupNames.some((name) => sameArtistName(name, artistName));
    if (playing) {
      if (rangesOverlap(window.startsOn, window.endsOn, party.startsOn, party.endsOn)) {
        alreadyPlaying.push({ party, ...(pitch ? { pitch } : {}) });
      }
      continue;
    }
    if (pitch?.status === 'booked') {
      booked.push({ party, pitch });
    }
    if (!rangesOverlap(window.startsOn, window.endsOn, party.startsOn, party.endsOn) || !inEurope(party.isoCountry, party.country)) {
      continue;
    }
    if (pitch?.status === 'passed') {
      passed.push({ party, pitch });
      continue;
    }
    if (pitch?.status === 'booked') {
      continue;
    }
    open.push({ party, ...(pitch ? { pitch } : {}) });
  }
  open.sort(byRankThenDate);
  booked.sort((left, right) => left.party.startsOn.localeCompare(right.party.startsOn) || left.party.title.localeCompare(right.party.title));
  passed.sort((left, right) => left.party.startsOn.localeCompare(right.party.startsOn) || left.party.title.localeCompare(right.party.title));
  alreadyPlaying.sort((left, right) => left.party.startsOn.localeCompare(right.party.startsOn) || left.party.title.localeCompare(right.party.title));
  return { open, booked, passed, alreadyPlaying };
}

export function boardArtists(artists: readonly BoardArtist[], tours: readonly Tour[], today: string, year: number): ArtistBoard {
  const yearStart = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;
  const byArtist = new Map<string, Tour[]>();
  for (const tour of tours) {
    const list = byArtist.get(tour.artistId) ?? [];
    list.push(tour);
    byArtist.set(tour.artistId, list);
  }
  const coming: BoardRow[] = [];
  const earlier: BoardRow[] = [];
  const undated: BoardArtist[] = [];
  for (const artist of artists) {
    const own = byArtist.get(artist.id) ?? [];
    const future = own
      .filter((tour) => tourWindow(tour).endsOn >= today)
      .sort((left, right) => tourWindow(left).startsOn.localeCompare(tourWindow(right).startsOn));
    const inYear = own
      .filter((tour) => rangesOverlap(tourWindow(tour).startsOn, tourWindow(tour).endsOn, yearStart, yearEnd))
      .sort((left, right) => tourWindow(left).startsOn.localeCompare(tourWindow(right).startsOn));
    if (future[0]) {
      const window = tourWindow(future[0]);
      coming.push({ artist, tours: inYear, labelStart: window.startsOn, labelEnd: window.endsOn });
    } else if (inYear[0]) {
      const window = tourWindow(inYear[0]);
      earlier.push({ artist, tours: inYear, labelStart: window.startsOn, labelEnd: window.endsOn });
    } else {
      undated.push(artist);
    }
  }
  coming.sort((left, right) => left.labelStart.localeCompare(right.labelStart) || left.artist.name.localeCompare(right.artist.name));
  earlier.sort((left, right) => left.labelStart.localeCompare(right.labelStart) || left.artist.name.localeCompare(right.artist.name));
  undated.sort((left, right) => left.name.localeCompare(right.name));
  return { coming, earlier, undated };
}

export function sceneFromGoabase(input: unknown): StoredSceneParty | undefined {
  if (!isRecord(input)) {
    return undefined;
  }
  const status = typeof input.nameStatus === 'string' ? input.nameStatus.trim().toLowerCase() : '';
  if (status === 'cancelled' || status === 'deleted') {
    return undefined;
  }
  const goabaseId = typeof input.id === 'number' || typeof input.id === 'string' ? String(input.id).trim() : '';
  if (!goabaseIdPattern.test(goabaseId)) {
    return undefined;
  }
  const title = typeof input.nameParty === 'string' ? input.nameParty.trim() : '';
  const startsOn = typeof input.dateStart === 'string' ? input.dateStart.slice(0, 10) : '';
  const endsOn = typeof input.dateEnd === 'string' && input.dateEnd.trim() !== '' ? input.dateEnd.slice(0, 10) : startsOn;
  const city = typeof input.nameTown === 'string' ? input.nameTown.trim() : '';
  const countryName = typeof input.nameCountry === 'string' ? input.nameCountry.trim() : '';
  const isoCountry = europeCode(typeof input.isoCountry === 'string' ? input.isoCountry : '', countryName);
  if (!isoCountry || title === '' || city === '' || !isIsoDate(startsOn) || !isIsoDate(endsOn) || startsOn > endsOn) {
    return undefined;
  }
  const party: StoredSceneParty = {
    id: goabaseSceneId(goabaseId),
    relationship: 'imported',
    title: title.slice(0, 160),
    startsOn,
    endsOn,
    city: city.slice(0, 80),
    country: countryByIso.get(isoCountry) ?? countryName.slice(0, 80),
    isoCountry,
    goabaseId,
  };
  const organizer = typeof input.nameOrganizer === 'string' ? input.nameOrganizer.trim() : '';
  if (organizer) {
    party.organizer = organizer.slice(0, 120);
  }
  const sourceUrl = typeof input.urlPartyHtml === 'string' ? input.urlPartyHtml.trim() : '';
  if (sourceUrl.startsWith('https://')) {
    party.sourceUrl = sourceUrl.slice(0, 300);
  }
  const found = fillEmptyContact(undefined, { ...contactsFromGoabaseList(input), ...contactsFromGoabaseParty(input) }, organizer ? organizer.slice(0, 120) : undefined);
  if (found) {
    party.contact = found;
  }
  return party;
}

export function goabasePage(input: unknown): unknown[] {
  if (!isRecord(input) || !Array.isArray(input.partylist)) {
    return [];
  }
  return input.partylist;
}

export function mergeImported(
  existing: readonly StoredSceneParty[],
  incoming: readonly StoredSceneParty[],
): { parties: StoredSceneParty[]; added: number; updated: number } {
  const friends = existing.filter((party) => party.relationship === 'friend');
  const imported = new Map(existing.filter((party) => party.goabaseId).map((party) => [party.goabaseId as string, party]));
  let added = 0;
  let updated = 0;
  for (const party of incoming) {
    if (!party.goabaseId) {
      continue;
    }
    const previous = imported.get(party.goabaseId);
    if (!previous) {
      imported.set(party.goabaseId, party);
      added += 1;
      continue;
    }
    const contact = mergeContact(previous.contact, party.contact);
    const next: StoredSceneParty = { ...party, id: previous.id, ...(contact ? { contact } : {}) };
    if (!contact) {
      delete next.contact;
    }
    imported.set(party.goabaseId, next);
    if (changedImport(previous, next)) {
      updated += 1;
    }
  }
  const parties = [...friends, ...[...imported.values()].sort((left, right) => (left.goabaseId ?? '').localeCompare(right.goabaseId ?? ''))];
  return { parties, added, updated };
}

export function directContact(party: Pick<SceneParty, 'contact'>): boolean {
  return Boolean(party.contact?.email || party.contact?.instagram);
}

function mergeCollapsedParty(ours: SceneParty, imported: SceneParty): SceneParty {
  const contact = mergeContact(ours.contact, imported.contact);
  return {
    ...ours,
    ...(ours.organizer || imported.organizer ? { organizer: ours.organizer ?? imported.organizer } : {}),
    ...(contact ? { contact } : {}),
    ...(ours.sourceUrl || imported.sourceUrl ? { sourceUrl: ours.sourceUrl ?? imported.sourceUrl } : {}),
    ...(ours.goabaseId || imported.goabaseId ? { goabaseId: ours.goabaseId ?? imported.goabaseId } : {}),
  };
}

function storedScene(party: StoredSceneParty): SceneParty {
  return {
    id: party.id,
    relationship: party.relationship,
    title: party.title,
    startsOn: party.startsOn,
    endsOn: party.endsOn,
    city: party.city,
    country: party.country,
    isoCountry: party.isoCountry,
    lineupNames: [],
    ...(party.organizer ? { organizer: party.organizer } : {}),
    ...(party.contact ? { contact: party.contact } : {}),
    ...(party.sourceUrl ? { sourceUrl: party.sourceUrl } : {}),
    ...(party.goabaseId ? { goabaseId: party.goabaseId } : {}),
  };
}

function byRankThenDate(left: Suggestion, right: Suggestion): number {
  const rank = suggestionRank(left.party) - suggestionRank(right.party);
  if (rank !== 0) {
    return rank;
  }
  return left.party.startsOn.localeCompare(right.party.startsOn) || left.party.title.localeCompare(right.party.title) || left.party.id.localeCompare(right.party.id);
}

function suggestionRank(party: SceneParty): number {
  switch (party.relationship) {
    case 'friend':
      return 0;
    case 'ours':
      return 1;
    case 'imported':
      return directContact(party) ? 2 : 3;
    default: {
      const unexpected: never = party.relationship;
      return unexpected;
    }
  }
}

function changedImport(previous: StoredSceneParty, next: StoredSceneParty): boolean {
  return (
    previous.title !== next.title ||
    previous.startsOn !== next.startsOn ||
    previous.endsOn !== next.endsOn ||
    previous.city !== next.city ||
    previous.country !== next.country ||
    previous.isoCountry !== next.isoCountry ||
    previous.organizer !== next.organizer ||
    previous.sourceUrl !== next.sourceUrl ||
    previous.contact?.email !== next.contact?.email ||
    previous.contact?.instagram !== next.contact?.instagram ||
    previous.contact?.name !== next.contact?.name
  );
}

function partnerContact(name: string | undefined, instagram: string | undefined): SceneContact | undefined {
  const contact: SceneContact = {};
  if (name?.trim()) {
    contact.name = name.trim();
  }
  const link = instagramProfileUrl(instagram ?? '') ?? (instagram?.trim().startsWith('https://www.instagram.com/') ? instagram.trim() : undefined);
  if (link) {
    contact.instagram = link;
  }
  return contact.name || contact.instagram ? contact : undefined;
}

function mergeContact(kept: SceneContact | undefined, incoming: SceneContact | undefined): SceneContact | undefined {
  const contact: SceneContact = {};
  const name = kept?.name || incoming?.name;
  const email = kept?.email || incoming?.email;
  const instagram = kept?.instagram || incoming?.instagram;
  const note = kept?.note || incoming?.note;
  if (name) {
    contact.name = name;
  }
  if (email) {
    contact.email = email;
  }
  if (instagram) {
    contact.instagram = instagram;
  }
  if (note) {
    contact.note = note;
  }
  return contact.name || contact.email || contact.instagram || contact.note ? contact : undefined;
}

function parseContactLead(input: unknown): ParseResult<ContactLead> {
  const read = readObject(input);
  if (!read.ok) {
    return read;
  }
  const errors: string[] = [];
  rejectUnknown(read.value, ['id', 'partyId', 'sourceUrl', 'email', 'instagram'], errors);
  rejectSensitive(read.value, errors);
  const id = cleanRequired(read.value.id, 'id', errors, 80);
  const partyId = cleanRequired(read.value.partyId, 'partyId', errors, 80);
  const sourceUrl = cleanRequired(read.value.sourceUrl, 'sourceUrl', errors, 300);
  const email = cleanOptional(read.value, 'email', errors, 254);
  const instagram = cleanOptional(read.value, 'instagram', errors, 200);
  if (id && !/^lead-[a-f0-9]{8,32}$/.test(id)) {
    errors.push('id is required');
  }
  if (partyId && !idPattern.test(partyId)) {
    errors.push('partyId is required');
  }
  if (sourceUrl && !sourceUrl.startsWith('https://')) {
    errors.push('sourceUrl is required');
  }
  if (email && (!email.includes('@') || email.includes(' '))) {
    errors.push('email is required');
  }
  if (instagram && !instagramProfileUrl(instagram)) {
    errors.push('instagram is required');
  }
  if (!email && !instagram) {
    errors.push('contact is required');
  }
  if (!id || !partyId || !sourceUrl || errors.length > 0) {
    return fail(errors);
  }
  return finish(errors, {
    id,
    partyId,
    sourceUrl,
    ...(email ? { email } : {}),
    ...(instagram ? { instagram: instagramProfileUrl(instagram) ?? instagram } : {}),
  });
}

function parseOursNote(input: unknown): ParseResult<OursNote> {
  const read = readObject(input);
  if (!read.ok) {
    return read;
  }
  const errors: string[] = [];
  rejectUnknown(read.value, ['catalogPartyId', 'contact', 'note'], errors);
  rejectSensitive(read.value, errors);
  const catalogPartyId = cleanRequired(read.value.catalogPartyId, 'catalogPartyId', errors, 80);
  if (catalogPartyId && !idPattern.test(catalogPartyId)) {
    errors.push('catalogPartyId is required');
  }
  const contact = parseContact(read.value.contact, errors);
  const note = cleanOptional(read.value, 'note', errors, 500);
  if (!catalogPartyId || contact === null || (!contact && !note)) {
    errors.push('note is required');
    return fail(errors);
  }
  return finish(errors, { catalogPartyId, ...(contact ? { contact } : {}), ...(note ? { note } : {}) });
}

function parseTour(input: unknown): ParseResult<Tour> {
  const read = readObject(input);
  if (!read.ok) {
    return read;
  }
  const errors: string[] = [];
  rejectUnknown(read.value, ['id', 'artistId', 'startsOn', 'endsOn', 'precision', 'availability', 'region', 'note'], errors);
  rejectSensitive(read.value, errors);
  const id = cleanRequired(read.value.id, 'id', errors, 80);
  const artistId = cleanRequired(read.value.artistId, 'artistId', errors, 80);
  const startsOn = cleanDate(read.value.startsOn, 'startsOn', errors);
  const endsOn = cleanDate(read.value.endsOn, 'endsOn', errors);
  const precision = parseEnum(read.value.precision, tourPrecisions, 'precision');
  const availability = parseEnum(read.value.availability, tourAvailabilities, 'availability');
  const region = parseEnum(read.value.region, ['europe'] as const, 'region');
  const rawNote = read.value.note;
  const note = typeof rawNote === 'string' ? rawNote.trim().replace(/\r\n/g, '\n') : undefined;
  if (rawNote !== undefined && (!note || note.length > 500 || /[\u0000-\u0008\u000b-\u001f]/.test(note))) {
    errors.push('note is invalid');
  }
  if (!precision.ok) {
    errors.push(...precision.errors);
  }
  if (!availability.ok) {
    errors.push(...availability.errors);
  }
  if (!region.ok) {
    errors.push(...region.errors);
  }
  if (id && !/^tour-[a-f0-9]{8,32}$/.test(id)) {
    errors.push('id is required');
  }
  if (artistId && !idPattern.test(artistId)) {
    errors.push('artistId is required');
  }
  if (startsOn && endsOn && startsOn > endsOn) {
    errors.push('endsOn is before startsOn');
  }
  if (!id || !artistId || !startsOn || !endsOn || !precision.ok || !availability.ok || !region.ok) {
    return fail(errors);
  }
  return finish(errors, {
    id,
    artistId,
    startsOn,
    endsOn,
    precision: precision.value,
    availability: availability.value,
    region: 'europe',
    ...(note ? { note } : {}),
  });
}

function parsePitch(input: unknown): ParseResult<Pitch> {
  const read = readObject(input);
  if (!read.ok) {
    return read;
  }
  const errors: string[] = [];
  rejectUnknown(read.value, ['id', 'tourId', 'scenePartyId', 'status', 'note'], errors);
  rejectSensitive(read.value, errors);
  const id = cleanRequired(read.value.id, 'id', errors, 80);
  const tourId = cleanRequired(read.value.tourId, 'tourId', errors, 80);
  const scenePartyId = cleanRequired(read.value.scenePartyId, 'scenePartyId', errors, 96);
  const status = parseEnum(read.value.status, pitchStatuses, 'status');
  const note = cleanOptional(read.value, 'note', errors, 500);
  if (!status.ok) {
    errors.push(...status.errors);
  }
  if (id && !/^pitch-[a-f0-9]{8,32}$/.test(id)) {
    errors.push('id is required');
  }
  if (!id || !tourId || !scenePartyId || !status.ok) {
    return fail(errors);
  }
  return finish(errors, { id, tourId, scenePartyId, status: status.value, ...(note ? { note } : {}) });
}

function parseContact(value: unknown, errors: string[]): SceneContact | undefined | null {
  if (value === undefined) {
    return undefined;
  }
  if (!isRecord(value)) {
    errors.push('contact must be an object');
    return null;
  }
  rejectUnknown(value, ['name', 'email', 'instagram', 'note'], errors);
  const name = cleanOptional(value, 'name', errors, 120);
  const email = cleanOptional(value, 'email', errors, 254);
  const instagram = cleanOptional(value, 'instagram', errors, 200);
  const note = cleanOptional(value, 'note', errors, 500);
  if (email && (!email.includes('@') || email.includes(' '))) {
    errors.push('email is required');
  }
  if (!name && !email && !instagram && !note) {
    errors.push('contact is required');
    return null;
  }
  return { ...(name ? { name } : {}), ...(email ? { email } : {}), ...(instagram ? { instagram } : {}), ...(note ? { note } : {}) };
}

function parseList<T>(value: unknown, field: string, parse: (input: unknown) => ParseResult<T>, errors: string[]): T[] | undefined {
  if (!Array.isArray(value)) {
    errors.push(`${field} must be a list`);
    return undefined;
  }
  const items: T[] = [];
  for (const item of value) {
    const parsed = parse(item);
    if (!parsed.ok) {
      errors.push(...parsed.errors.map((error) => `${field} ${error}`));
      continue;
    }
    items.push(parsed.value);
  }
  return errors.length > 0 ? undefined : items;
}

function readObject(input: unknown): ParseResult<Record<string, unknown>> {
  if (!isRecord(input)) {
    return fail('record must be an object');
  }
  return ok(input);
}

function requireVersion(value: unknown, errors: string[]): number | undefined {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    errors.push('version is required');
    return undefined;
  }
  return value;
}

function cleanRequired(value: unknown, field: string, errors: string[], max: number): string | undefined {
  if (typeof value !== 'string') {
    errors.push(`${field} is required`);
    return undefined;
  }
  const text = value.trim();
  if (text === '' || text.length > max || /[\u0000-\u001f]/.test(text)) {
    errors.push(`${field} is required`);
    return undefined;
  }
  return text;
}

function cleanOptional(record: Record<string, unknown>, field: string, errors: string[], max: number): string | undefined {
  if (!(field in record) || record[field] === undefined) {
    return undefined;
  }
  return cleanRequired(record[field], field, errors, max);
}

function cleanDate(value: unknown, field: string, errors: string[]): string | undefined {
  const text = cleanRequired(value, field, errors, 10);
  if (text && !isIsoDate(text)) {
    errors.push(`${field} is required`);
    return undefined;
  }
  return text;
}

function cleanIso(value: unknown, country: string | undefined, errors: string[]): string | undefined {
  const raw = typeof value === 'string' ? value : '';
  const iso = worldCode(raw, country ?? '');
  if (!iso) {
    errors.push('isoCountry is required');
    return undefined;
  }
  return iso;
}

function isIsoDate(value: string): boolean {
  if (!dayPattern.test(value)) {
    return false;
  }
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function monthStart(iso: string): string {
  return `${iso.slice(0, 7)}-01`;
}

function monthEnd(iso: string): string {
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7));
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${iso.slice(0, 7)}-${String(last).padStart(2, '0')}`;
}

function dayIndex(iso: string, year: number): number {
  return Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.UTC(year, 0, 1)) / 86_400_000);
}

function leapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function fold(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}
