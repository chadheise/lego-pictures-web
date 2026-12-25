import { type Rgb, blue, green, red, rgb } from './color';
import { type BrickGrid, type ColorGrid, mapColors, toRuns } from './grid';
import { measureInfo, paletteMatcher, recentered } from './measures';
import { MERGERS } from './mergers';
import { activeColors } from './palette';
import { PIECES, type Settings, clamp, naturalHeight } from './settings';
import { SPLITTERS } from './splitters';

/** Brightness, contrast, saturation (each -100 to 100) and greyscale, or null when all are neutral. */
export function adjuster(s: Pick<Settings, 'brightness' | 'contrast' | 'saturation' | 'greyscale'>): ((c: Rgb) => Rgb) | null {
  if (!s.brightness && !s.contrast && !s.saturation && !s.greyscale) return null;
  const contrast = s.contrast >= 0 ? 1 + s.contrast / 50 : 1 + s.contrast / 100;
  const saturation = s.greyscale ? 0 : s.saturation >= 0 ? 1 + s.saturation / 50 : 1 + s.saturation / 100;
  const offset = s.brightness * 1.28;
  return (c) => {
    const grey = 0.2126 * red(c) + 0.7152 * green(c) + 0.0722 * blue(c);
    const apply = (v: number) => clamp(Math.round((grey + (v - grey) * saturation - 128) * contrast + 128 + offset), 0, 255);
    return rgb(apply(red(c)), apply(green(c)), apply(blue(c)));
  };
}

function cropToAspect(image: ColorGrid, aspect: number): ColorGrid {
  const width = clamp(Math.round(image.height * aspect), 1, image.width);
  const height = clamp(Math.round(image.width / aspect), 1, image.height);
  if (width === image.width && height === image.height) return image;
  const left = (image.width - width) >> 1;
  const top = (image.height - height) >> 1;
  const data = new Int32Array(width * height);
  for (let y = 0; y < height; y++) {
    const start = (top + y) * image.width + left;
    data.set(image.data.subarray(start, start + width), y * width);
  }
  return { width, height, data };
}

/** Shrinks the image to one color per brick unit. */
function sample(image: ColorGrid, width: number, height: number, classic: boolean, merge: (colors: Rgb[]) => Rgb): ColorGrid {
  // Classic cells are whole pixels, which drops a strip at the right and bottom when the image
  // doesn't divide evenly. It can't work when the image is smaller than the grid.
  const wholePixels = classic && image.width >= width && image.height >= height;
  const edges = (pixels: number, cells: number) => {
    // Multiplying before dividing keeps this exact, so the last cell always reaches the edge.
    const start = (cell: number) => (wholePixels ? cell * Math.floor(pixels / cells) : Math.floor((cell * pixels) / cells));
    return (cell: number) => [start(cell), Math.max(start(cell) + 1, start(cell + 1))];
  };
  const columns = edges(image.width, width);
  const rows = edges(image.height, height);
  const data = new Int32Array(width * height);
  for (let y = 0; y < height; y++) {
    const [top, bottom] = rows(y);
    for (let x = 0; x < width; x++) {
      const [left, right] = columns(x);
      const colors: Rgb[] = [];
      for (let py = top; py < bottom; py++) {
        for (let px = left; px < right; px++) colors.push(image.data[py * image.width + px]);
      }
      data[y * width + x] = merge(classic ? [...new Set(colors)] : colors);
    }
  }
  return { width, height, data };
}

/** The whole conversion: image in, wall of bricks out. */
export function buildBricks(source: ColorGrid, settings: Settings): BrickGrid {
  const palette = activeColors(settings.palette);
  if (!palette.length) throw new Error('Turn on at least one color.');
  const { unitWidth, unitHeight } = PIECES[settings.piece];
  const width = settings.width;
  const height = settings.height ?? naturalHeight(source, settings);

  let image = source;
  if (settings.height !== null && settings.fit === 'crop') {
    image = cropToAspect(image, (width * unitWidth) / (height * unitHeight));
  }
  const adjust = adjuster(settings);
  if (adjust) image = mapColors(image, adjust);

  const measure = measureInfo(settings.measure).create(settings.measureParams);
  if (settings.preColorTransform) image = mapColors(image, paletteMatcher(palette, measure));

  const { merge } = MERGERS[settings.merger];
  const cells = sample(image, width, height, settings.classicSampling, (colors) => merge(colors, measure));
  const matching = settings.recenter ? recentered(measure, palette, cells.data) : measure;
  const matched = mapColors(cells, paletteMatcher(palette, matching));

  return SPLITTERS[settings.splitter].split(toRuns(matched), settings.brickSizes);
}
