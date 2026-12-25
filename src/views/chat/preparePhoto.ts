import type { PreparedPhoto } from '@api/handlers/chatSource';

export const MAX_PHOTO_MB = 10;

const MAX_SIDE = 2048;
const QUALITY = 0.85;
const TYPES: Record<string, PreparedPhoto['extension']> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export const PHOTO_TYPES = Object.keys(TYPES).join(',');

export type PhotoProblem = 'type' | 'size' | 'broken';

/** Makes a photo ready to send: at most 2048px on its longer side, and without the place it was taken. */
export async function preparePhoto(file: File): Promise<PreparedPhoto | PhotoProblem> {
  if (!TYPES[file.type]) return 'type';
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return 'broken';
  }

  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  // An animation would lose its movement on a canvas.
  if (file.type === 'image/gif') {
    bitmap.close();
    return file.size > MAX_PHOTO_MB * 1024 ** 2 ? 'size' : { blob: file, extension: 'gif', width, height, alt: '' };
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  // Drawing it again drops the camera's metadata, its location included.
  const type = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, QUALITY));
  if (!blob || !TYPES[blob.type]) return 'broken';
  return blob.size > MAX_PHOTO_MB * 1024 ** 2 ? 'size' : { blob, extension: TYPES[blob.type], width, height, alt: '' };
}
