import { type Rgb, blue, green, red, rgb } from './color';
import type { Measure } from './measures';

/** Combines all the pixels behind one brick unit into a single color. Never called with no pixels. */
export type Merger = (colors: Rgb[], measure: Measure) => Rgb;

function meanOf(colors: Rgb[], encode: (v: number) => number, decode: (v: number) => number): Rgb {
  let r = 0;
  let g = 0;
  let b = 0;
  for (const c of colors) {
    r += encode(red(c));
    g += encode(green(c));
    b += encode(blue(c));
  }
  const channel = (sum: number) => Math.floor(decode(Math.floor(sum / colors.length)));
  return rgb(channel(r), channel(g), channel(b));
}

const mode: Merger = (colors) => {
  const counts = new Map<Rgb, number>();
  let best = colors[0];
  for (const c of colors) {
    const n = (counts.get(c) ?? 0) + 1;
    counts.set(c, n);
    if (n > counts.get(best)!) best = c;
  }
  return best;
};

/** The middle color when ordered by distance from black. */
const median: Merger = (colors, measure) => {
  const keyed = colors.map((c) => [measure(0, c), c] as const).sort((x, y) => x[0] - y[0]);
  return keyed[keyed.length >> 1][1];
};

export const MERGERS = {
  squaredAverage: { label: 'Squared average', hint: 'Keeps bright details bright. The original app’s default.', merge: (c) => meanOf(c, (v) => v * v, Math.sqrt) },
  average: { label: 'Average', hint: 'Simple mean of the pixels. Slightly darker and softer.', merge: (c) => meanOf(c, (v) => v, (v) => v) },
  median: { label: 'Median', hint: 'The middle pixel. Ignores outliers and keeps edges crisp.', merge: median },
  mode: { label: 'Most common', hint: 'The most frequent pixel. Best for logos and flat art.', merge: mode },
} satisfies Record<string, { label: string; hint: string; merge: Merger }>;

export type MergerId = keyof typeof MERGERS;
