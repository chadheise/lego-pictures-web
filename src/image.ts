import { type ColorGrid, gridFromRgba } from './core/grid';

export interface SourceImage {
  /** Distinguishes images in result caches. */
  id: number;
  name: string;
  url: string;
  grid: ColorGrid;
}

/** Enough detail for the widest picture allowed, while keeping phone photos quick to process. */
const MAX_SIDE = 1600;
let nextId = 1;

async function load(url: string, name: string): Promise<SourceImage> {
  const img = new Image();
  img.src = url;
  await img.decode();
  // SVGs without a size report 0.
  const naturalWidth = img.naturalWidth || 1000;
  const naturalHeight = img.naturalHeight || 1000;
  const scale = Math.min(1, MAX_SIDE / Math.max(naturalWidth, naturalHeight));
  const width = Math.max(1, Math.round(naturalWidth * scale));
  const height = Math.max(1, Math.round(naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);
  return { id: nextId++, name, url, grid: gridFromRgba(ctx.getImageData(0, 0, width, height).data, width, height) };
}

export async function loadFile(file: File): Promise<SourceImage> {
  const url = URL.createObjectURL(file);
  try {
    return await load(url, file.name || 'Pasted image');
  } catch {
    URL.revokeObjectURL(url);
    const heic = /\.hei[cf]$/i.test(file.name);
    throw new Error(
      heic
        ? 'This browser can’t open HEIC photos. Save the photo as a JPEG and try again.'
        : `“${file.name}” couldn’t be opened as an image. Try a JPEG, PNG or WebP file.`,
    );
  }
}

export const loadSample = () => load(`${import.meta.env.BASE_URL}sample.jpg`, 'Shrine (sample)');
