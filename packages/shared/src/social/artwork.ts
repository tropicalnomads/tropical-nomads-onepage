import type { SocialArtFormat, SocialAssetType } from '../schema/social.ts';

// Amplify Hosting SSR accepts 6 MB, including the invocation envelope.
export const socialImageUploadLimit = 4_000_000;
export const socialImageSelectionLimit = 32_000_000;
export const socialAttachmentUploadLimit = 23_000_000;
export const socialAssetLimit = 40_000_000;
export const socialArtworkHeaderSize = 4096;

const unsupportedImageBrands = new Set(['avif', 'avis', 'jpeg', 'j2ki', 'j2is']);
const heifBrands = new Set(['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs', 'mif1', 'mif2', 'msf1', 'heif']);

function fourCC(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(...bytes.subarray(offset, offset + 4));
}

export function detectSocialArtwork(bytes: Uint8Array): SocialAssetType | 'image/heic' | undefined {
  if (bytes.length < 12) return undefined;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (fourCC(bytes, 0) === '\x89PNG' && fourCC(bytes, 4) === '\r\n\x1a\n') return 'image/png';
  if (fourCC(bytes, 0) === 'RIFF' && fourCC(bytes, 8) === 'WEBP') return 'image/webp';
  if (fourCC(bytes, 0) === '%PDF') return 'application/pdf';
  if (fourCC(bytes, 4) !== 'ftyp') return undefined;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const size = view.getUint32(0);
  const header = size === 1 ? 16 : 8;
  const end = size === 1 && bytes.length >= 16 ? Number(view.getBigUint64(8)) : size;
  if (end < header + 8 || end > Math.min(bytes.length, socialArtworkHeaderSize)) return undefined;
  const brands = [fourCC(bytes, header)];
  for (let offset = header + 8; offset + 4 <= end; offset += 4) brands.push(fourCC(bytes, offset));
  if (brands.some((brand) => unsupportedImageBrands.has(brand))) return undefined;
  if (brands.some((brand) => heifBrands.has(brand))) return 'image/heic';
  return brands.some((brand) => /^(?:isom|iso[2-9]|mp4[12]|avc1|M4V |dash|MSNV)$/.test(brand)) ? 'video/mp4' : undefined;
}

export function socialArtFormatAllows(format: SocialArtFormat, contentType: SocialAssetType): boolean {
  return format === 'motion' ? contentType === 'video/mp4' : contentType !== 'video/mp4';
}
