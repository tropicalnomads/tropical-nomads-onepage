import { generalSocialPartyId, socialAccountHandle, type SocialArtFormat, type SocialPost } from 'tropical-nomads-shared';

export interface ExportAsset {
  format: SocialArtFormat;
  contentType: string;
  bytes: Uint8Array;
  version: number;
}

export interface ExportFile {
  name: string;
  bytes: Uint8Array;
}

const crcTable = Uint32Array.from({ length: 256 }, (_, index) => {
  let crc = index;
  for (let bit = 0; bit < 8; bit += 1) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  return crc >>> 0;
});

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function extensionFor(contentType: string): string {
  switch (contentType) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'video/mp4':
      return 'mp4';
    case 'application/pdf':
      return 'pdf';
    default:
      return 'bin';
  }
}

export function exportSlug(name: string): string {
  return name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'post';
}

function handles(values: readonly string[]): string[] {
  return values.map((value) => socialAccountHandle(value)).filter((value) => value !== '');
}

function tags(caption: string): string[] {
  return [...new Set(caption.match(/#[\p{L}\p{N}_]+/gu) ?? [])];
}

export function artworkFileName(format: SocialArtFormat, contentType: string): string {
  return `${format}.${extensionFor(contentType)}`;
}

export function postExportFiles(post: SocialPost, assets: readonly ExportAsset[], partyTitle?: string, folder = ''): ExportFile[] {
  const prefix = folder ? `${folder.replace(/\/+$/, '')}/` : '';
  const filesMeta = Object.fromEntries(assets.map((asset) => [asset.format, `${prefix}${artworkFileName(asset.format, asset.contentType)}`]));
  const party = post.partyId === generalSocialPartyId ? 'General' : (partyTitle || post.partyId);
  const payload = {
    id: post.id,
    name: post.name,
    party,
    partyId: post.partyId,
    scheduledOn: post.scheduledOn,
    hour: post.hour,
    timezone: post.timezone,
    format: post.kind,
    category: post.type,
    accounts: handles(post.accounts),
    collabAccounts: handles(post.collabAccounts),
    channels: post.channels,
    description: post.caption,
    descriptionAlt: post.captionAlt ?? '',
    track: post.track ?? '',
    tags: tags(post.caption),
    artwork: filesMeta,
  };
  const markdown = [
    `# ${post.name}`,
    '',
    'Post this with the description below and attach the artwork files in this pack.',
    '',
    `- Party: ${party}`,
    `- Date: ${post.scheduledOn} ${post.hour} ${post.timezone}`,
    `- Format: ${post.kind}`,
    `- Category: ${post.type}`,
    `- Posting account: ${payload.accounts.join(', ') || 'none'}`,
    `- Collab accounts: ${payload.collabAccounts.join(', ') || 'none'}`,
    `- Channels: ${post.channels.join(', ')}`,
    payload.track ? `- Suggested track: ${payload.track}` : '',
    payload.tags.length ? `- Tags: ${payload.tags.join(' ')}` : '',
    '',
    '## Description',
    '',
    post.caption || '(no description saved)',
    post.captionAlt ? ['', '## Second-language description', '', post.captionAlt].join('\n') : '',
    '',
    '## Artwork',
    '',
    assets.length ? assets.map((asset) => `- ${artworkFileName(asset.format, asset.contentType)} (${asset.format}, v${asset.version})`).join('\n') : '- No artwork uploaded yet.',
    '',
  ].filter((line) => line !== '').join('\n');

  const encoder = new TextEncoder();
  return [
    { name: `${prefix}post.md`, bytes: encoder.encode(`${markdown}\n`) },
    { name: `${prefix}post.json`, bytes: encoder.encode(`${JSON.stringify(payload, null, 2)}\n`) },
    ...assets.map((asset) => ({ name: `${prefix}${artworkFileName(asset.format, asset.contentType)}`, bytes: asset.bytes })),
  ];
}

export function buildPostExport(post: SocialPost, assets: readonly ExportAsset[], partyTitle?: string): {
  zipName: string;
  files: ExportFile[];
} {
  return {
    zipName: `${exportSlug(post.name)}.zip`,
    files: postExportFiles(post, assets, partyTitle),
  };
}

export function campaignPostFolder(post: SocialPost, index: number): string {
  return `posts/${String(index + 1).padStart(2, '0')}-${post.scheduledOn}-${exportSlug(post.name)}`;
}

export function buildPartyExport(
  partyTitle: string,
  posts: readonly { post: SocialPost; assets: readonly ExportAsset[] }[],
): { zipName: string; files: ExportFile[] } {
  const ordered = [...posts].sort((left, right) =>
    left.post.scheduledOn.localeCompare(right.post.scheduledOn) || left.post.hour.localeCompare(right.post.hour) || left.post.name.localeCompare(right.post.name));
  const encoder = new TextEncoder();
  const schedule = ordered.map(({ post, assets }, index) => {
    const folder = campaignPostFolder(post, index);
    return {
      folder,
      id: post.id,
      name: post.name,
      scheduledOn: post.scheduledOn,
      hour: post.hour,
      timezone: post.timezone,
      format: post.kind,
      status: post.status,
      description: post.caption,
      artwork: assets.map((asset) => `${folder}/${artworkFileName(asset.format, asset.contentType)}`),
    };
  });
  const markdown = [
    `# ${partyTitle}`,
    '',
    'Schedule every post below in date order. Each folder has the description and artwork for that post.',
    '',
    ...schedule.flatMap((item, index) => [
      `## ${index + 1}. ${item.scheduledOn} ${item.hour} · ${item.name}`,
      '',
      `- Folder: ${item.folder}`,
      `- Format: ${item.format}`,
      `- Status: ${item.status}`,
      item.artwork.length ? `- Artwork: ${item.artwork.join(', ')}` : '- Artwork: none uploaded yet',
      '',
      item.description || '(no description saved)',
      '',
    ]),
  ].join('\n');
  return {
    zipName: `${exportSlug(partyTitle)}-social.zip`,
    files: [
      { name: 'campaign.md', bytes: encoder.encode(`${markdown}\n`) },
      { name: 'campaign.json', bytes: encoder.encode(`${JSON.stringify({ party: partyTitle, posts: schedule }, null, 2)}\n`) },
      ...ordered.flatMap(({ post, assets }, index) => postExportFiles(post, assets, partyTitle, campaignPostFolder(post, index))),
    ],
  };
}

function dosDateTime(date = new Date()): { time: number; date: number } {
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
    date: ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

function u16(value: number): Uint8Array {
  return Uint8Array.of(value & 0xff, (value >>> 8) & 0xff);
}

function u32(value: number): Uint8Array {
  return Uint8Array.of(value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff);
}

function concat(parts: readonly Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

export function zipStore(files: readonly ExportFile[]): Uint8Array {
  const encoder = new TextEncoder();
  const stamp = dosDateTime();
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;
  for (const file of files) {
    const name = encoder.encode(file.name);
    const crc = crc32(file.bytes);
    const local = concat([
      u32(0x04034b50), u16(20), u16(0), u16(0), u16(stamp.time), u16(stamp.date),
      u32(crc), u32(file.bytes.length), u32(file.bytes.length), u16(name.length), u16(0),
      name, file.bytes,
    ]);
    locals.push(local);
    centrals.push(concat([
      u32(0x02014b50), u16(20), u16(20), u16(0), u16(0), u16(stamp.time), u16(stamp.date),
      u32(crc), u32(file.bytes.length), u32(file.bytes.length), u16(name.length), u16(0), u16(0),
      u16(0), u16(0), u32(0), u32(offset), name,
    ]));
    offset += local.length;
  }
  const central = concat(centrals);
  return concat([
    ...locals,
    central,
    u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length),
    u32(central.length), u32(offset), u16(0),
  ]);
}
