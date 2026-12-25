import { type Rgb, blue, green, inkOn, red, toHex } from './color';
import type { Brick, BrickGrid } from './grid';
import { type Palette, colorNames, csvCell } from './palette';
import { PIECES, type Settings, describeSettings } from './settings';

export interface PartColor {
  color: Rgb;
  name: string;
  /** Short label printed on bricks in the instructions: A, B … Z, AA … */
  code: string;
  /** Piece width to count. */
  counts: Map<number, number>;
  total: number;
}

export interface Parts {
  /** Most-used color first. */
  colors: PartColor[];
  byColor: Map<Rgb, PartColor>;
  /** Widths in use, ascending. */
  sizes: number[];
  total: number;
}

const codeFor = (i: number): string => (i < 26 ? '' : codeFor(Math.floor(i / 26) - 1)) + String.fromCharCode(65 + (i % 26));

export function countParts(grid: BrickGrid, palette: Palette): Parts {
  const names = colorNames(palette);
  const byColor = new Map<Rgb, PartColor>();
  for (const brick of grid.rows.flat()) {
    let entry = byColor.get(brick.color);
    if (!entry) {
      entry = { color: brick.color, name: names.get(brick.color) ?? toHex(brick.color), code: '', counts: new Map(), total: 0 };
      byColor.set(brick.color, entry);
    }
    entry.counts.set(brick.width, (entry.counts.get(brick.width) ?? 0) + 1);
    entry.total++;
  }
  const colors = [...byColor.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  colors.forEach((c, i) => (c.code = codeFor(i)));
  return {
    colors,
    byColor,
    sizes: [...new Set(colors.flatMap((c) => [...c.counts.keys()]))].sort((a, b) => a - b),
    total: colors.reduce((sum, c) => sum + c.total, 0),
  };
}

export const pieceDepth = (s: Settings) => (s.piece === 'stud' ? 1 : s.depth);
export const pieceName = (s: Settings, width: number) =>
  `${PIECES[s.piece].noun} ${Math.min(pieceDepth(s), width)} × ${Math.max(pieceDepth(s), width)}`;

export function builtSize(grid: BrickGrid, s: Settings) {
  const width = grid.width * PIECES[s.piece].unitWidth;
  const height = grid.height * PIECES[s.piece].unitHeight;
  const format = (mm: number, per: number) => (mm / per).toFixed(1);
  return {
    metric: `${format(width, 10)} × ${format(height, 10)} cm`,
    imperial: `${format(width, 25.4)} × ${format(height, 25.4)} in`,
  };
}

/** Bricks of one row, left to right, with neighbors that are identical grouped together. */
export function groupRow(row: Brick[]): { color: Rgb; width: number; count: number }[] {
  const groups: { color: Rgb; width: number; count: number }[] = [];
  for (const { color, width } of row) {
    const last = groups.at(-1);
    if (last?.color === color && last.width === width) last.count++;
    else groups.push({ color, width, count: 1 });
  }
  return groups;
}

export function partsCsv(parts: Parts, settings: Settings): string {
  const lines = [['Code', 'Color', 'Hex', 'Piece', 'Width (studs)', 'Quantity'].join(',')];
  for (const c of parts.colors) {
    for (const size of parts.sizes) {
      const count = c.counts.get(size);
      if (count) lines.push([c.code, c.name, toHex(c.color), pieceName(settings, size), size, count].map(csvCell).join(','));
    }
  }
  return lines.join('\n') + '\n';
}

/** Plain-text report in the same shape as the Java app's metadata file. */
export function textReport(grid: BrickGrid, parts: Parts, settings: Settings, imageName: string): string {
  const label = (b: Brick) => `${parts.byColor.get(b.color)!.name} [${b.width}]`;
  const out = [`input: ${imageName}`, ...describeSettings(settings).map(([k, v]) => `${k}: ${v}`)];
  out.push('', 'Brick Summary:', 'Color [Brick Width] Count');
  for (const c of parts.colors) {
    for (const size of parts.sizes) {
      const count = c.counts.get(size);
      if (count) out.push(`${c.name} ${toHex(c.color)} (${red(c.color)}, ${green(c.color)}, ${blue(c.color)}) [${size}] ${count}`);
    }
  }
  out.push(`Total number of bricks: ${parts.total}`, '', 'Brick table: ');
  for (const row of grid.rows) out.push(`|${row.map(label).join('|')}|`);
  out.push('', 'Bricks by row: ');
  grid.rows.toReversed().forEach((row, i) => out.push(`Row ${i + 1}:`, ...row.map(label), ''));
  return out.join('\n') + '\n';
}

export const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

/** Studs per printed line. Longer rows wrap, so one-stud bricks stay readable on paper. */
export const STRIP_STUDS = 40;

export function stripsOf(row: Brick[], limit = STRIP_STUDS): Brick[][] {
  const strips: Brick[][] = [];
  for (const brick of row) {
    const strip = strips.at(-1);
    if (strip && brick.x + brick.width - strip[0].x <= limit) strip.push(brick);
    else strips.push([brick]);
  }
  return strips;
}

/** A row segment drawn as labeled bricks: color code above, width in studs below. */
export function stripSvg(strip: Brick[], parts: Parts, limit = STRIP_STUDS): string {
  const start = strip[0].x;
  const end = strip.at(-1)!.x + strip.at(-1)!.width;
  const cells = strip.map(({ x, width, color }) => {
    const left = (x - start) * 10;
    const middle = left + width * 5;
    const { code } = parts.byColor.get(color)!;
    return (
      `<rect x="${left + 0.4}" y="0.4" width="${width * 10 - 0.8}" height="13.2" rx="0.8" fill="${toHex(color)}" stroke="#777" stroke-width="0.5"/>` +
      `<g fill="${inkOn(color)}" text-anchor="middle" font-family="sans-serif"><text x="${middle}" y="6.4" font-size="5.6" font-weight="700">${code}</text>` +
      `<text x="${middle}" y="11.8" font-size="4.6">${width}</text></g>`
    );
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${limit * 10} 14" role="img" aria-label="Studs ${start + 1} to ${end}">${cells.join('')}</svg>`;
}
