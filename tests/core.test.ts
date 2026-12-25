import { describe, expect, it } from 'vitest';
import { greyLevel, parseHex, toHex } from '../src/core/color';
import { type ColorGrid, gridFromRgba, toRuns } from '../src/core/grid';
import { instructionsDocument } from '../src/core/documents';
import { MEASURES, ciede2000, measureInfo, type MeasureId } from '../src/core/measures';
import { MERGERS } from '../src/core/mergers';
import { type Palette, activeColors, colorNames, csvCell, medianCut, paletteToCsv, parsePaletteCsv } from '../src/core/palette';
import { BUILT_IN_PALETTES } from '../src/core/palettes';
import { adjuster, buildBricks } from '../src/core/pipeline';
import { countParts, partsCsv, stripsOf, textReport } from '../src/core/report';
import { DEFAULT_SETTINGS, type Settings, differences, restoreSettings } from '../src/core/settings';
import { SPLITTERS, type SplitterId } from '../src/core/splitters';

const custom = (...colors: [string, number, boolean?][]): Palette => ({
  id: 'test', name: 'Test', builtIn: false, colors: colors.map(([name, color, enabled = true]) => ({ name, color, enabled })),
});

/** Deterministic noisy image with some flat areas. */
function testImage(width: number, height: number): ColorGrid {
  let seed = 7;
  const data = new Int32Array(width * height).map((_, i) => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return i % width < width / 3 ? 0x2050c0 : seed & 0xffffff;
  });
  return { width, height, data };
}

describe('colors and palettes', () => {
  it('reads hex in its common forms', () => {
    expect(['#FF8000', 'ff8000', '$FF8000', '#f80', 'nope', '#12345'].map(parseHex)).toEqual([0xff8000, 0xff8000, 0xff8000, 0xff8800, null, null]);
  });

  it('matches published CIEDE2000 reference values', () => {
    const lab = (L: number, a: number, b: number) => ({ L, a, b });
    expect(ciede2000(lab(50, 2.6772, -79.7751), lab(50, 0, -82.7485))).toBeCloseTo(2.0425, 4);
    expect(ciede2000(lab(50, 2.5, 0), lab(50, 0, -2.5))).toBeCloseTo(4.3065, 4);
    expect(ciede2000(lab(60.2574, -34.0099, 36.2677), lab(60.4626, -34.1751, 39.4387))).toBeCloseTo(1.2644, 4);
    expect(ciede2000(lab(2.0776, 0.0795, -1.135), lab(0.9033, -0.0636, -0.5514))).toBeCloseTo(0.9082, 4);
  });

  it('every measure gives a finite, non-negative distance', () => {
    const samples = [0, 0xffffff, 0x808080, 0xff0000, 0x00ff00, 0x0000ff, 0x123456, 0xfedcba];
    for (const id of Object.keys(MEASURES) as MeasureId[]) {
      const measure = measureInfo(id).create(DEFAULT_SETTINGS.measureParams);
      for (const a of samples) for (const b of samples) expect(measure(a, b), `${id} ${toHex(a)} ${toHex(b)}`).toBeGreaterThanOrEqual(0);
    }
  });

  it('merges by most common and median', () => {
    const measure = MEASURES.euclidean.create();
    expect(MERGERS.mode.merge([1, 5, 5, 9], measure)).toBe(5);
    expect(MERGERS.median.merge([0xffffff, 0x000000, 0x808080], measure)).toBe(0x808080);
  });

  it('reads both CSV layouts, in any column order', () => {
    expect(parsePaletteCsv('hex,NAME\r\n#102030,"Deep, blue"\r\n\r\n')).toEqual([{ name: 'Deep, blue', color: 0x102030, enabled: true }]);
    expect(parsePaletteCsv('r,g,b\n226,0,28')).toEqual([{ name: '#E2001C', color: 0xe2001c, enabled: true }]);
  });

  it('explains bad CSVs', () => {
    expect(() => parsePaletteCsv('foo,bar\n1,2')).toThrow('columns');
    expect(() => parsePaletteCsv('r,g,b\n1,2,3\n1,2,999')).toThrow('Line 3');
    expect(() => parsePaletteCsv('r,g,b\n')).toThrow('no colors');
  });

  it('round-trips palettes through CSV', () => {
    for (const { colors } of BUILT_IN_PALETTES) expect(parsePaletteCsv(paletteToCsv(colors))).toEqual(colors);
  });

  it('built-in palettes are well formed', () => {
    expect(new Set(BUILT_IN_PALETTES.map((p) => p.id)).size).toBe(BUILT_IN_PALETTES.length);
    for (const { colors } of BUILT_IN_PALETTES) for (const c of colors) expect(Number.isInteger(c.color) && c.name.length > 0).toBe(true);
  });

  it('ignores disabled colors and joins names that share a value', () => {
    const palette = custom(['Black', 0], ['Charcoal', 0], ['Red', 0xff0000, false]);
    expect(activeColors(palette)).toEqual([0]);
    expect(colorNames(palette)).toEqual(new Map([[0, 'Black / Charcoal']]));
  });

  it('median cut separates distinct colors and respects the limit', () => {
    expect(new Set(medianCut([0xff0000, 0xff0000, 0x0000ff, 0x00ff00], 4))).toEqual(new Set([0xff0000, 0x0000ff, 0x00ff00]));
    expect(medianCut(testImage(50, 50).data, 7)).toHaveLength(7);
    expect(medianCut([], 4)).toEqual([]);
  });
});

describe('brick layout', () => {
  const image = testImage(120, 90);
  const palette = BUILT_IN_PALETTES.find((p) => p.id === 'lego-simple')!;

  for (const splitter of Object.keys(SPLITTERS) as SplitterId[]) {
    for (const brickSizes of [[1], [1, 2, 4], [1, 2, 3, 4], [1, 3], [1, 2, 3, 4, 6, 8]]) {
      it(`${splitter} with widths ${brickSizes} fills every row, using only those widths and the same colors`, () => {
        const make = (s: Partial<Settings>) => buildBricks(image, { ...DEFAULT_SETTINGS, width: 40, palette, brickSizes, splitter, ...s });
        const grid = make({});
        const pixels = (g: typeof grid) => g.rows.map((r) => r.flatMap((b) => Array(b.width).fill(b.color)));
        expect(pixels(grid)).toEqual(pixels(make({ brickSizes: [1] })));
        for (const row of grid.rows) {
          let x = 0;
          for (const brick of row) {
            expect(brick.x).toBe(x);
            expect(brickSizes).toContain(brick.width);
            x += brick.width;
          }
          expect(x).toBe(40);
        }
      });
    }
  }

  it('staggering layouts avoid stacked seams on a flat wall', () => {
    const wall = toRuns({ width: 40, height: 12, data: new Int32Array(480) });
    const stacked = (id: SplitterId) => {
      const { rows } = SPLITTERS[id].split(wall, [1, 2, 3, 4]);
      return rows.slice(1).flatMap((row, i) => row.slice(1).filter((b) => rows[i].some((a) => a.x === b.x))).length;
    };
    expect(stacked('simple')).toBeGreaterThan(90);
    expect(stacked('staggered')).toBe(0);
    expect(stacked('runningBond')).toBe(0);
  });
});

describe('pipeline', () => {
  const palette = custom(['Black', 0], ['White', 0xffffff], ['Red', 0xff0000]);
  const base: Settings = { ...DEFAULT_SETTINGS, palette, width: 20 };

  it('keeps proportions for each building style', () => {
    const image = testImage(200, 120);
    const height = (piece: Settings['piece']) => buildBricks(image, { ...base, piece }).height;
    expect([height('brick'), height('plate'), height('stud')]).toEqual([10, 30, 12]);
  });

  it('crops or stretches to a custom height', () => {
    // Red on the left and right edges, white in the middle.
    const image: ColorGrid = { width: 90, height: 30, data: new Int32Array(2700).map((_, i) => (i % 90 < 30 || i % 90 >= 60 ? 0xff0000 : 0xffffff)) };
    const reds = (fit: Settings['fit']) => buildBricks(image, { ...base, piece: 'stud', width: 30, height: 30, fit }).rows.flat().some((b) => b.color === 0xff0000);
    expect(reds('crop')).toBe(false);
    expect(reds('stretch')).toBe(true);
  });

  it('handles images smaller than the grid', () => {
    const grid = buildBricks({ width: 1, height: 1, data: new Int32Array([0xff0000]) }, base);
    expect(grid.rows.flat().every((b) => b.color === 0xff0000)).toBe(true);
  });

  it('uses the last column when the size divides unevenly in floating point', () => {
    // 61 / 7 * 7 is slightly under 61.
    const image: ColorGrid = { width: 61, height: 61, data: new Int32Array(61 * 61).map((_, i) => (i % 61 === 60 ? 0xffffff : 0)) };
    const last = (width: number) => buildBricks(image, { ...base, palette: custom(['Black', 0], ['Dark', 0x101010]), width, merger: 'average' }).rows[0].at(-1)!.color;
    expect(last(7)).toBe(0x101010);
  });

  it('greyscale keeps the brightness of colors', () => {
    expect([0xff0000, 0x00ff00, 0x0000ff].map(greyLevel)).toEqual([127, 220, 76]);
    for (let v = 0; v < 256; v++) expect(greyLevel(v * 0x010101)).toBe(v);
    const convert = adjuster({ brightness: 0, contrast: 0, saturation: 0, greyscale: true })!;
    expect(convert(0xff0000)).toBe(0x7f7f7f);
  });

  it('greyscale removes color', () => {
    const red: ColorGrid = { width: 40, height: 40, data: new Int32Array(1600).fill(0xff0000) };
    expect(buildBricks(red, { ...base, greyscale: true }).rows[0][0].color).toBe(0);
  });

  it('recentering spreads a low-contrast image over the palette', () => {
    const dim: ColorGrid = { width: 40, height: 40, data: new Int32Array(1600).map((_, i) => (i % 40 < 20 ? 0x202020 : 0x404040)) };
    const used = (recenter: boolean) => new Set(buildBricks(dim, { ...base, recenter }).rows.flat().map((b) => b.color)).size;
    expect([used(false), used(true)]).toEqual([1, 2]);
  });

  it('refuses an empty palette', () => {
    expect(() => buildBricks(testImage(10, 10), { ...base, palette: custom() })).toThrow('at least one color');
  });

  it('puts transparency on white', () => {
    expect([...gridFromRgba([255, 0, 0, 0, 0, 0, 0, 255], 2, 1).data]).toEqual([0xffffff, 0]);
  });
});

describe('reports', () => {
  const palette = custom(['=Black <b>', 0], ['White, bright', 0xffffff]);
  const settings: Settings = { ...DEFAULT_SETTINGS, palette, width: 100, depth: 2 };
  const grid = buildBricks(testImage(300, 200), settings);
  const parts = countParts(grid, palette);

  it('counts add up across every output', () => {
    const bricks = grid.rows.flat().length;
    expect(parts.total).toBe(bricks);
    const csvTotal = partsCsv(parts, settings).trim().split('\n').slice(1).reduce((sum, line) => sum + Number(line.split(',').at(-1)), 0);
    expect(csvTotal).toBe(bricks);
    const text = textReport(grid, parts, settings, 'x.jpg');
    expect(text).toContain(`Total number of bricks: ${bricks}`);
    expect(text.split('Bricks by row:')[1].match(/\[\d\]/g)).toHaveLength(bricks);
    const html = instructionsDocument({ title: 'x', grid, parts, settings, picture: '' });
    expect(html.match(/<rect /g)).toHaveLength(bricks);
    expect(html.match(/<section>/g)).toHaveLength(grid.height);
    expect(html).not.toContain('<b> ');
  });

  it('wraps long rows without splitting bricks', () => {
    for (const row of grid.rows) {
      expect(stripsOf(row).flat()).toEqual(row);
      for (const strip of stripsOf(row)) expect(strip.at(-1)!.x + strip.at(-1)!.width - strip[0].x).toBeLessThanOrEqual(40);
    }
  });

  it('escapes CSV cells and formulas', () => {
    expect([csvCell('a,b'), csvCell('=1+1'), csvCell('say "hi"'), csvCell(-3)]).toEqual(['"a,b"', "'=1+1", '"say ""hi"""', '-3']);
  });
});

describe('saved settings', () => {
  it('survive a JSON round trip', () => {
    const settings: Settings = { ...DEFAULT_SETTINGS, height: 30, measure: 'ciede2000', brickSizes: [1, 6], palette: custom(['A', 1, false]) };
    expect(restoreSettings(JSON.parse(JSON.stringify(settings)))).toEqual(settings);
  });

  it('fall back when stored data is damaged', () => {
    expect(restoreSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(restoreSettings({ width: 'x', measure: 'toString', brickSizes: 4, palette: { id: 1 }, height: null })).toEqual(DEFAULT_SETTINGS);
    expect(restoreSettings({ width: 1e9 }).width).toBe(400);
  });

  it('list what changed', () => {
    expect(differences(DEFAULT_SETTINGS, DEFAULT_SETTINGS)).toEqual([]);
    expect(differences(DEFAULT_SETTINGS, { ...DEFAULT_SETTINGS, width: 50 })).toEqual([{ label: 'Width', a: '75 studs', b: '50 studs' }]);
  });
});
