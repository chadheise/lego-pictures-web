import { MEASURES, type MeasureId, type MeasureParams, measureInfo } from './measures';
import { MERGERS, type MergerId } from './mergers';
import type { Palette } from './palette';
import { BUILT_IN_PALETTES } from './palettes';
import { SPLITTERS, type SplitterId } from './splitters';

/** Size in millimeters of one unit of the picture, as seen from the front. */
export const PIECES = {
  brick: { label: 'Bricks, side on', hint: 'A wall of stacked bricks seen from the side, 8 × 9.6 mm per unit.', noun: 'Brick', unitWidth: 8, unitHeight: 9.6 },
  plate: { label: 'Plates, side on', hint: 'Stacked plates, 8 × 3.2 mm per unit. Three times the vertical detail.', noun: 'Plate', unitWidth: 8, unitHeight: 3.2 },
  stud: { label: 'Mosaic, studs up', hint: 'Pieces laid flat on a baseplate, 8 × 8 mm per unit.', noun: 'Plate', unitWidth: 8, unitHeight: 8 },
} as const;

export type PieceId = keyof typeof PIECES;

export const BRICK_SIZES = [1, 2, 3, 4, 6, 8];
export const MAX_WIDTH = 400;
export const MAX_HEIGHT = 1200;

/** Everything that determines the output for a given image. Plain JSON, so it can be saved. */
export interface Settings {
  width: number;
  /** Rows, or null to follow the image's proportions. */
  height: number | null;
  fit: 'crop' | 'stretch';
  piece: PieceId;
  /** How many studs deep each piece is; affects part names only. */
  depth: 1 | 2;
  brickSizes: number[];
  splitter: SplitterId;
  measure: MeasureId;
  measureParams: MeasureParams;
  recenter: boolean;
  merger: MergerId;
  preColorTransform: boolean;
  /** Reproduce the Java app's sampling: whole-pixel cells, and each distinct color counted once. */
  classicSampling: boolean;
  brightness: number;
  contrast: number;
  saturation: number;
  greyscale: boolean;
  palette: Palette;
}

export const DEFAULT_SETTINGS: Settings = {
  width: 75,
  height: null,
  fit: 'crop',
  piece: 'brick',
  depth: 1,
  brickSizes: [1, 2, 3, 4],
  splitter: 'staggered',
  measure: 'redMean',
  measureParams: { boostRed: 0.25, boostGreen: 0.25, boostBlue: 0.25, threshold: 15 },
  recenter: false,
  merger: 'squaredAverage',
  preColorTransform: false,
  classicSampling: false,
  brightness: 0,
  contrast: 0,
  saturation: 0,
  greyscale: false,
  palette: BUILT_IN_PALETTES[0],
};

export const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** Rows needed for the picture to keep the image's proportions once built. */
export function naturalHeight(image: { width: number; height: number }, settings: Pick<Settings, 'width' | 'piece'>): number {
  const { unitWidth, unitHeight } = PIECES[settings.piece];
  return clamp(Math.round((image.height / image.width) * (unitWidth / unitHeight) * settings.width), 1, MAX_HEIGHT);
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export function restorePalette(raw: unknown): Palette | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.name !== 'string' || !Array.isArray(raw.colors)) return null;
  const colors = raw.colors.filter(isRecord).flatMap((c) =>
    typeof c.name === 'string' && Number.isInteger(c.color) && (c.color as number) >= 0 && (c.color as number) <= 0xffffff
      ? [{ name: c.name, color: c.color as number, enabled: c.enabled !== false }]
      : [],
  );
  return { id: raw.id, name: raw.name, builtIn: raw.builtIn === true, colors };
}

/** Rebuilds settings from stored JSON, falling back to the default for anything missing or invalid. */
export function restoreSettings(raw: unknown): Settings {
  const d = DEFAULT_SETTINGS;
  if (!isRecord(raw)) return d;
  const number = (v: unknown, fallback: number, low: number, high: number) =>
    typeof v === 'number' && Number.isFinite(v) ? clamp(v, low, high) : fallback;
  const oneOf = <T extends string>(v: unknown, options: object, fallback: T): T =>
    typeof v === 'string' && Object.hasOwn(options, v) ? (v as T) : fallback;
  const flag = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);
  const params = isRecord(raw.measureParams) ? raw.measureParams : {};
  const sizes = Array.isArray(raw.brickSizes) ? BRICK_SIZES.filter((s) => s === 1 || (raw.brickSizes as unknown[]).includes(s)) : d.brickSizes;
  return {
    width: Math.round(number(raw.width, d.width, 1, MAX_WIDTH)),
    height: raw.height === null ? null : Math.round(number(raw.height, 0, 0, MAX_HEIGHT)) || null,
    fit: raw.fit === 'stretch' ? 'stretch' : 'crop',
    piece: oneOf(raw.piece, PIECES, d.piece),
    depth: raw.depth === 2 ? 2 : 1,
    brickSizes: sizes,
    splitter: oneOf(raw.splitter, SPLITTERS, d.splitter),
    measure: oneOf(raw.measure, MEASURES, d.measure),
    measureParams: {
      boostRed: number(params.boostRed, d.measureParams.boostRed, 0, 1),
      boostGreen: number(params.boostGreen, d.measureParams.boostGreen, 0, 1),
      boostBlue: number(params.boostBlue, d.measureParams.boostBlue, 0, 1),
      threshold: number(params.threshold, d.measureParams.threshold, 0, 128),
    },
    recenter: flag(raw.recenter, d.recenter),
    merger: oneOf(raw.merger, MERGERS, d.merger),
    preColorTransform: flag(raw.preColorTransform, d.preColorTransform),
    classicSampling: flag(raw.classicSampling, d.classicSampling),
    brightness: number(raw.brightness, 0, -100, 100),
    contrast: number(raw.contrast, 0, -100, 100),
    saturation: number(raw.saturation, 0, -100, 100),
    greyscale: flag(raw.greyscale, d.greyscale),
    palette: restorePalette(raw.palette) ?? d.palette,
  };
}

const onOff = (v: boolean) => (v ? 'On' : 'Off');
const signed = (v: number) => (v > 0 ? `+${v}` : String(v));

/** Settings as label and value pairs, in display order. */
export function describeSettings(s: Settings): [string, string][] {
  const { colors, name } = s.palette;
  const params = measureInfo(s.measure).params;
  return [
    ['Width', `${s.width} studs`],
    ['Height', s.height === null ? 'Automatic' : `${s.height} rows (${s.fit})`],
    ['Building style', PIECES[s.piece].label],
    ['Piece widths', s.brickSizes.join(', ')],
    ['Piece depth', String(s.depth)],
    ['Brick layout', SPLITTERS[s.splitter].label],
    ['Palette', `${name}, ${colors.filter((c) => c.enabled).length} of ${colors.length} colors`],
    ['Color matching', measureInfo(s.measure).label],
    ...(params
      ? [['Boost', params.map((p) => s.measureParams[p]).join(' / ')] as [string, string]]
      : []),
    ['Pixel blending', MERGERS[s.merger].label],
    ['Spread across palette', onOff(s.recenter)],
    ['Match colors first', onOff(s.preColorTransform)],
    ['Original app sampling', onOff(s.classicSampling)],
    ['Brightness', signed(s.brightness)],
    ['Contrast', signed(s.contrast)],
    ['Saturation', signed(s.saturation)],
    ['Grayscale', onOff(s.greyscale)],
  ];
}

export function differences(a: Settings, b: Settings): { label: string; a: string; b: string }[] {
  const left = new Map(describeSettings(a));
  const right = new Map(describeSettings(b));
  const rows = [...new Set([...left.keys(), ...right.keys()])]
    .map((label) => ({ label, a: left.get(label) ?? '–', b: right.get(label) ?? '–' }))
    .filter((row) => row.a !== row.b);
  const signature = (s: Settings) => JSON.stringify(s.palette.colors.filter((c) => c.enabled));
  if (!rows.some((r) => r.label === 'Palette') && signature(a) !== signature(b)) {
    rows.push({ label: 'Palette', a: 'Different colors', b: 'Different colors' });
  }
  return rows;
}
