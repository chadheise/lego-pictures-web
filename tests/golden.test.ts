import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { gridFromRgba } from '../src/core/grid';
import type { Palette } from '../src/core/palette';
import { BUILT_IN_PALETTES } from '../src/core/palettes';
import { buildBricks } from '../src/core/pipeline';
import { DEFAULT_SETTINGS, type Settings } from '../src/core/settings';

// Produced by running the Java algorithm classes on shrine-small.png.
const golden: Record<string, string[]> = JSON.parse(readFileSync('tests/fixtures/java-golden.json', 'utf8'));
const png = PNG.sync.read(readFileSync('tests/fixtures/shrine-small.png'));
const image = gridFromRgba(png.data, png.width, png.height);

/**
 * When two palette colors are equally close, Java keeps the last in HashSet order and this app the
 * first in the list. Listing the palette in reverse HashSet order makes ties resolve the same way.
 */
function palette(id: string): Palette {
  const found = BUILT_IN_PALETTES.find((p) => p.id === id)!;
  let capacity = 16;
  while (found.colors.length > capacity * 0.75) capacity *= 2;
  const bucket = (color: number) => {
    const hash = 0xff000000 | color;
    return (hash ^ (hash >>> 16)) & (capacity - 1);
  };
  return { ...found, colors: found.colors.toSorted((a, b) => bucket(a.color) - bucket(b.color)).reverse() };
}

const lego = { width: 40, palette: palette('lego-classic') };
const shrine = { width: 50, palette: palette('shrine') };
const cases: Record<string, Partial<Settings>> = {
  redMean: shrine,
  'redMean-pre': { ...shrine, preColorTransform: true },
  'redMean-lego': { ...lego, width: 75 },
  average: { ...shrine, width: 40, merger: 'average' },
  euclidean: { ...lego, measure: 'euclidean' },
  weighted: { ...lego, measure: 'weighted' },
  exploding: { ...lego, measure: 'exploding' },
  exploding2: { ...lego, measure: 'explodingDominant' },
  ratio: { ...lego, measure: 'ratio' },
  max: { ...lego, measure: 'dominantChannel' },
  max2: { ...lego, measure: 'topTwoChannels' },
  packed: { ...lego, measure: 'packed' },
  squared: { ...lego, measure: 'squared' },
  labEuclidean: { ...lego, measure: 'labEuclidean' },
  labTaxiCab: { ...lego, measure: 'labTaxiCab' },
  ciede2000: { ...lego, measure: 'ciede2000' },
  recentered: { ...lego, recenter: true },
  'recentered-exploding': { ...lego, recenter: true, measure: 'exploding' },
  splitter1: { ...shrine, width: 75, splitter: 'runningBond' },
  simpleSplitter: { ...shrine, width: 75, splitter: 'simple' },
};

describe('matches the Java app brick for brick', () => {
  it.each(Object.entries(cases))('%s', (name, overrides) => {
    const { rows } = buildBricks(image, { ...DEFAULT_SETTINGS, classicSampling: true, ...overrides });
    expect(rows.map((row) => row.map((b) => `${b.color.toString(16).padStart(6, '0')}:${b.width}`).join(' '))).toEqual(golden[name]);
  });
});
