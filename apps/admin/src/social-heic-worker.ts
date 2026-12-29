import { heicTo } from 'heic-to/next';

self.onmessage = async ({ data }: MessageEvent<Blob>) => {
  try {
    const bitmap = await heicTo({ blob: data, type: 'bitmap' });
    self.postMessage(bitmap, { transfer: [bitmap] });
  } catch {
    self.postMessage(null);
  }
};
