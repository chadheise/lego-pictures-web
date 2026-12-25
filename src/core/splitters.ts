import type { Brick, BrickGrid } from './grid';

/**
 * Cuts same-color runs into real bricks. `sizes` holds the brick widths available; it always
 * includes 1, so any run can be filled.
 */
export type Splitter = (runs: BrickGrid, sizes: number[]) => BrickGrid;

const descending = (sizes: number[]) => [...new Set([1, ...sizes])].sort((a, b) => b - a);
const largestFit = (sizes: number[], room: number) => sizes.find((s) => s <= room)!;

/** Positions where one brick ends and the next begins. */
const seamsOf = (row: Brick[] | undefined) => new Set((row ?? []).slice(1).map((b) => b.x));

/** Biggest bricks first, left to right, ignoring the rows around. */
const simple: Splitter = (runs, available) => {
  const sizes = descending(available);
  return {
    ...runs,
    rows: runs.rows.map((row) =>
      row.flatMap((run) => {
        const bricks: Brick[] = [];
        for (let x = run.x; x < run.x + run.width; ) {
          const width = largestFit(sizes, run.x + run.width - x);
          bricks.push({ color: run.color, x, width });
          x += width;
        }
        return bricks;
      }),
    ),
  };
};

/**
 * Port of the Java app's BrickGridSplitter2: avoids stacking seams on the finished row above or on
 * the color changes in the row below, preferring wide bricks, then half-width ones that land seams
 * mid-brick.
 */
const staggered: Splitter = (runs, available) => {
  const sizes = descending(available);
  const max = sizes[0];
  const half = largestFit(sizes, Math.max(1, max >> 1));
  const preference = [...new Set([max, half, ...sizes])];
  const rows: Brick[][] = [];
  runs.rows.forEach((row, y) => {
    const above = seamsOf(rows[y - 1]);
    const below = seamsOf(runs.rows[y + 1]);
    const blocked = (x: number) => x === runs.width - 1 || above.has(x) || below.has(x);
    const out: Brick[] = [];
    for (const run of row) {
      const end = run.x + run.width;
      let x = run.x;
      while (x < end) {
        const room = end - x;
        if (sizes.includes(room)) {
          out.push({ color: run.color, x, width: room });
          break;
        }
        const width = preference.find((s) => s < room && !blocked(x + s)) ?? largestFit(sizes, room);
        const previous = out.at(-1);
        // Choosing 2 before 3 can leave a 2 beside a 1; a single 3 is stronger.
        if (width === 1 && x > run.x && previous?.width === 2 && sizes.includes(3)) previous.width = 3;
        else out.push({ color: run.color, x, width });
        x += width;
      }
    }
    rows.push(out);
  });
  return { ...runs, rows };
};

/**
 * Running bond: aims every seam at the middle of the brick above, counting the picture's left edge
 * as a seam. Port of the Java app's BrickGridSplitter1.
 */
const runningBond: Splitter = (runs, available) => {
  const sizes = descending(available);
  const half = Math.max(1, sizes[0] >> 1);
  const rows: Brick[][] = [];
  runs.rows.forEach((row, y) => {
    const above = seamsOf(rows[y - 1]);
    const out: Brick[] = [];
    for (const run of row) {
      for (let x = run.x; x < run.x + run.width; ) {
        const room = run.x + run.width - x;
        const fits = sizes.filter((s) => s <= room);
        const clear = (s: number) => s === room || !above.has(x + s);
        const width =
          (y > 0 ? fits.find((s) => clear(s) && (x + s === half || above.has(x + s - half))) : undefined) ?? fits.find(clear) ?? fits[0];
        out.push({ color: run.color, x, width });
        x += width;
      }
    }
    rows.push(out);
  });
  return { ...runs, rows };
};

export const SPLITTERS = {
  staggered: { label: 'Staggered', hint: 'Avoids lining up seams between rows, so the wall holds together. The original app’s default.', split: staggered },
  runningBond: { label: 'Running bond', hint: 'Aims each seam at the middle of the brick below, like masonry.', split: runningBond },
  simple: { label: 'Fewest bricks', hint: 'Uses the widest bricks and ignores seams. Weaker unless glued or backed.', split: simple },
} satisfies Record<string, { label: string; hint: string; split: Splitter }>;

export type SplitterId = keyof typeof SPLITTERS;
