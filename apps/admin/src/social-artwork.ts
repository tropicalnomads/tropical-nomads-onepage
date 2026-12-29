import { detectSocialArtwork, socialArtFormatAllows, socialArtworkHeaderSize, socialAttachmentUploadLimit, socialImageSelectionLimit, socialImageUploadLimit, type SocialArtFormat } from 'tropical-nomads-shared';

type PreparationError = 'invalid' | 'too-large' | 'unreadable' | 'heic';
export type ArtworkPreparation = { file: File } | { error: PreparationError };

export const socialImageAccept = 'image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf,.jpg,.jpeg,.png,.webp,.heic,.heif,.pdf';
export const socialMotionAccept = 'video/mp4,.mp4';

function decodeImage(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = url;
  }).finally(() => URL.revokeObjectURL(url));
}

function decodeHeic(blob: Blob): Promise<ImageBitmap> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./social-heic-worker.ts', import.meta.url), { type: 'module' });
    const timeout = window.setTimeout(() => {
      worker.terminate();
      reject(new Error('HEIF decoding timed out'));
    }, 30_000);
    const finish = (bitmap?: ImageBitmap) => {
      window.clearTimeout(timeout);
      worker.terminate();
      if (bitmap) resolve(bitmap);
      else reject(new Error('HEIF decoding failed'));
    };
    worker.onmessage = ({ data }: MessageEvent<ImageBitmap | null>) => finish(data ?? undefined);
    worker.onerror = () => finish();
    worker.postMessage(blob);
  });
}

async function resizeImage(image: HTMLImageElement | ImageBitmap, mime: 'image/jpeg' | 'image/png'): Promise<Blob | undefined> {
  const width = 'naturalWidth' in image ? image.naturalWidth : image.width;
  const height = 'naturalHeight' in image ? image.naturalHeight : image.height;
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!width || !height || !context) return undefined;
  try {
    let scale = Math.min(1, 2560 / Math.max(width, height));
    for (let attempt = 0; attempt < 4; attempt += 1) {
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, 0.88));
      if (blob?.type === mime && blob.size > 0 && blob.size <= socialImageUploadLimit) return blob;
      scale *= 0.75;
    }
    return undefined;
  } finally {
    // Drop the backing surface promptly on memory-constrained Safari.
    canvas.width = canvas.height = 1;
  }
}

export async function prepareSocialArtwork(selected: File, format: SocialArtFormat): Promise<ArtworkPreparation> {
  if (!selected.size) return { error: 'invalid' };
  if (selected.size > socialImageSelectionLimit) return { error: 'too-large' };
  const type = detectSocialArtwork(new Uint8Array(await selected.slice(0, socialArtworkHeaderSize).arrayBuffer()));
  if (!type || (type === 'image/heic' ? format === 'motion' : !socialArtFormatAllows(format, type))) return { error: 'invalid' };
  const typed = new File([selected], selected.name, { type });
  if (type === 'application/pdf' || type === 'video/mp4') {
    return selected.size <= socialAttachmentUploadLimit ? { file: typed } : { error: 'too-large' };
  }

  let bitmap: ImageBitmap | undefined;
  try {
    const image = await decodeImage(typed).catch((error: unknown) => {
      if (type !== 'image/heic') throw error;
      return decodeHeic(typed).then((decoded) => {
        bitmap = decoded;
        return decoded;
      });
    });
    if (type !== 'image/heic' && selected.size <= socialImageUploadLimit) return { file: typed };
    const target = type === 'image/jpeg' || type === 'image/heic' ? 'image/jpeg' : 'image/png';
    const resized = await resizeImage(image, target);
    if (!resized) return { error: 'too-large' };
    const extension = target === 'image/jpeg' ? 'jpg' : 'png';
    return { file: new File([resized], `${selected.name.replace(/\.[^.]+$/, '')}.${extension}`, { type: target }) };
  } catch {
    return { error: type === 'image/heic' ? 'heic' : 'unreadable' };
  } finally {
    bitmap?.close();
  }
}
