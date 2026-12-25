import { type Rgb, blue, green, parseHex, red, rgb, toHex } from './color';

export interface PaletteColor {
  name: string;
  color: Rgb;
  enabled: boolean;
}

export interface Palette {
  id: string;
  name: string;
  /** Built-in palettes only allow toggling; duplicate one to edit it. */
  builtIn: boolean;
  colors: PaletteColor[];
}

/** Distinct enabled colors. Entries that share a value (e.g. two blacks) count once. */
export const activeColors = (palette: Palette): Rgb[] => [
  ...new Set(palette.colors.filter((c) => c.enabled).map((c) => c.color)),
];

/** Names by color, joining the names of enabled entries that share one. */
export function colorNames(palette: Palette): Map<Rgb, string> {
  const names = new Map<Rgb, string>();
  for (const { name, color, enabled } of palette.colors) {
    if (!enabled) continue;
    const label = name || toHex(color);
    const existing = names.get(color);
    names.set(color, existing && existing !== label ? `${existing} / ${label}` : label);
  }
  return names;
}

export function parseCsvRow(line: string): string[] {
  const cells: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (ch === ',' && !quoted) {
      cells.push(cell.trim());
      cell = '';
    } else cell += ch;
  }
  cells.push(cell.trim());
  return cells;
}

/**
 * Reads the Java app's palette format. A header row names the columns:
 * name, hexColor (or hex), r/red, g/green, b/blue. Column order and case don't matter.
 */
export function parsePaletteCsv(text: string): PaletteColor[] {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const headers = parseCsvRow(lines[0] ?? '').map((h) => h.toLowerCase());
  const column = (...keys: string[]) => keys.map((k) => headers.indexOf(k)).find((i) => i >= 0) ?? -1;
  const hexAt = column('hexcolor', 'hex');
  const rgbAt = [column('red', 'r'), column('green', 'g'), column('blue', 'b')];
  const nameAt = column('name');
  if (hexAt < 0 && rgbAt.includes(-1)) {
    throw new Error('The first line must name the columns: “Name,HexColor” or “r,g,b”.');
  }
  const colors: PaletteColor[] = [];
  lines.slice(1).forEach((line, i) => {
    if (!line.trim()) return;
    const cells = parseCsvRow(line);
    let color = hexAt >= 0 ? parseHex(cells[hexAt] ?? '') : null;
    if (color === null && !rgbAt.includes(-1)) {
      const channels = rgbAt.map((at) => (/^\d{1,3}$/.test(cells[at] ?? '') ? Number(cells[at]) : NaN));
      if (channels.every((v) => v <= 255)) color = rgb(channels[0], channels[1], channels[2]);
    }
    if (color === null) throw new Error(`Line ${i + 2} doesn’t contain a valid color: “${line.trim()}”.`);
    colors.push({ name: (nameAt >= 0 && cells[nameAt]) || toHex(color), color, enabled: true });
  });
  if (!colors.length) throw new Error('The file has no colors in it.');
  return colors;
}

/** Quotes when needed, and defuses values a spreadsheet would run as a formula. */
export function csvCell(value: string | number): string {
  const text = typeof value === 'string' && /^[=+\-@\t]/.test(value) ? `'${value}` : String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export const paletteToCsv = (colors: PaletteColor[]) =>
  ['Name,HexColor', ...colors.map((c) => `${csvCell(c.name)},${toHex(c.color)}`)].join('\n') + '\n';

/**
 * Median cut: repeatedly halves the group of colors with the widest channel range, then averages
 * each group. Returns at most `count` colors.
 */
export function medianCut(colors: ArrayLike<Rgb>, count: number): Rgb[] {
  const channels = [red, green, blue];
  const spread = (group: Rgb[]) => {
    const ranges = channels.map((channel) => {
      let low = 255;
      let high = 0;
      for (const c of group) {
        low = Math.min(low, channel(c));
        high = Math.max(high, channel(c));
      }
      return high - low;
    });
    const range = Math.max(...ranges);
    return { range, channel: channels[ranges.indexOf(range)] };
  };
  const describe = (group: Rgb[]) => ({ group, ...spread(group) });
  let groups = colors.length ? [describe(Array.from(colors))] : [];
  while (groups.length < count) {
    const widest = groups.reduce((a, b) => (b.range > a.range ? b : a), groups[0]);
    if (!widest?.range) break;
    const sorted = widest.group.sort((a, b) => widest.channel(a) - widest.channel(b));
    const middle = sorted.length >> 1;
    groups = groups.filter((g) => g !== widest);
    groups.push(describe(sorted.slice(0, middle)), describe(sorted.slice(middle)));
  }
  return [
    ...new Set(
      groups.map(({ group }) => {
        const mean = (channel: (c: Rgb) => number) => Math.round(group.reduce((sum, c) => sum + channel(c), 0) / group.length);
        return rgb(mean(red), mean(green), mean(blue));
      }),
    ),
  ];
}
