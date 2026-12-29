import assert from 'node:assert/strict';
import { it } from 'node:test';
import { detectSocialArtwork, socialArtFormatAllows } from '../src/social/artwork.ts';

function mediaBox(major: string, ...compatible: string[]): Buffer {
  const size = Buffer.alloc(4);
  size.writeUInt32BE(16 + compatible.length * 4);
  return Buffer.concat([size, Buffer.from(`ftyp${major}`), Buffer.alloc(4), Buffer.from(compatible.join(''))]);
}

it('recognizes image headers without a filename, extension or client MIME', () => {
  assert.equal(detectSocialArtwork(Buffer.from('ffd8ffe00000000000000000', 'hex')), 'image/jpeg');
  assert.equal(detectSocialArtwork(Buffer.from('89504e470d0a1a0a00000000', 'hex')), 'image/png');
  assert.equal(detectSocialArtwork(Buffer.from('RIFF0000WEBP')), 'image/webp');
  assert.equal(detectSocialArtwork(Buffer.from('%PDF-1.6....')), 'application/pdf');
  assert.equal(detectSocialArtwork(Buffer.from('<html>not an image</html>')), undefined);
  assert.equal(detectSocialArtwork(Buffer.alloc(0)), undefined);
});

it('distinguishes real MP4 brands from HEIF and other image containers', () => {
  assert.equal(detectSocialArtwork(mediaBox('mp42', 'isom')), 'video/mp4');
  assert.equal(detectSocialArtwork(mediaBox('heic', 'mif1')), 'image/heic');
  assert.equal(detectSocialArtwork(mediaBox('mif1', 'heix')), 'image/heic');
  assert.equal(detectSocialArtwork(mediaBox('isom', 'mif1', 'heic')), 'image/heic');
  assert.equal(detectSocialArtwork(mediaBox('mif1', 'avif', 'isom')), undefined);
  assert.equal(detectSocialArtwork(mediaBox('mp42').subarray(0, 15)), undefined);
  assert.equal(socialArtFormatAllows('motion', 'image/jpeg'), false);
  assert.equal(socialArtFormatAllows('post', 'video/mp4'), false);
});
