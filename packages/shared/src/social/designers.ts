export const socialDesignerRoster = [
  { key: 'fln', name: 'FLN', usernames: ['fln', 'filipefln', 'filipe.fln'], names: ['fln', 'filipe', 'filipe fln', 'filipe jhonattan'] },
  { key: 'julio', name: 'Júlio', usernames: ['juliolpiva', 'juliolp757'], names: ['julio', 'julio lp', 'julio locatelli', 'julio locatelli piva'] },
  { key: 'shivaion', name: 'Shivaion', usernames: ['shivaion', 'shivaionmusic'], names: ['shivaion', 'shiva', 'shivaion music'] },
  { key: 'vinius', name: 'Vinius', usernames: ['vinius', 'viniusdj'], names: ['vinius'] },
  { key: 'blazing', name: "Blazin'g", usernames: ['blazing', 'blazin', 'blazing13', 'blazin_g'], names: ["blazin'g", 'blazing', 'blazin g', 'guilherme vieira'] },
] as const;

export type SocialDesignerKey = (typeof socialDesignerRoster)[number]['key'];

export interface SocialDesignerIdentity {
  username: string;
  email?: string;
  displayName?: string;
  givenName: string;
  familyName: string;
}

function fold(value: string): string {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
}

function tokens(profile: SocialDesignerIdentity): string[] {
  const email = fold(profile.email ?? '');
  const local = email.includes('@') ? email.slice(0, email.indexOf('@')) : email;
  return [
    fold(profile.username),
    fold(profile.displayName ?? ''),
    fold(`${profile.givenName} ${profile.familyName}`),
    fold(profile.givenName),
    local,
  ].filter((value) => value !== '');
}

export function matchSocialDesignerKey(profile: SocialDesignerIdentity): SocialDesignerKey | undefined {
  const values = tokens(profile);
  for (const person of socialDesignerRoster) {
    if (person.usernames.some((username) => values.includes(username)) || person.names.some((name) => values.includes(name))) {
      return person.key;
    }
  }
  return undefined;
}

export function socialDesignerName(key: SocialDesignerKey): string {
  switch (key) {
    case 'fln':
      return 'FLN';
    case 'julio':
      return 'Júlio';
    case 'shivaion':
      return 'Shivaion';
    case 'vinius':
      return 'Vinius';
    case 'blazing':
      return "Blazin'g";
    default: {
      const unexpected: never = key;
      return unexpected;
    }
  }
}

export function pendingSocialDesignerId(key: SocialDesignerKey): string {
  return `pending:${key}`;
}
