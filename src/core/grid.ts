import type { Rgb } from './color';

export interface ColorGrid {
  width: number;
  height: number;
  /** Row-major packed colors. */
  data: Int32Array;
}

export interface Brick {
  color: Rgb;
  /** Left edge, in studs. */
  x: number;
  width: number;
}

/** Rows run top to bottom; bricks in a row run left to right and exactly fill it. */
export interface BrickGrid {
  width: number;
  height: number;
  rows: Brick[][];
}

export function mapColors(grid: ColorGrid, transform: (c: Rgb) => Rgb): ColorGrid {
  return { ...grid, data: grid.data.map(transform) };
}

/** RGBA bytes to a grid, compositing transparency over white. */
export function gridFromRgba(rgba: ArrayLike<number>, width: number, height: number): ColorGrid {
  const data = new Int32Array(width * height);
  for (let i = 0, p = 0; i < data.length; i++, p += 4) {
    const a = rgba[p + 3] / 255;
    const over = (v: number) => Math.round(v * a + 255 * (1 - a));
    data[i] = a === 1 ? (rgba[p] << 16) | (rgba[p + 1] << 8) | rgba[p + 2] : (over(rgba[p]) << 16) | (over(rgba[p + 1]) << 8) | over(rgba[p + 2]);
  }
  return { width, height, data };
}

/** Joins neighboring same-color units into runs, ignoring what bricks really exist. */
export function toRuns(grid: ColorGrid): BrickGrid {
  const rows: Brick[][] = [];
  for (let y = 0; y < grid.height; y++) {
    const row: Brick[] = [];
    for (let x = 0; x < grid.width; x++) {
      const color = grid.data[y * grid.width + x];
      const last = row.at(-1);
      if (last?.color === color) last.width++;
      else row.push({ color, x, width: 1 });
    }
    rows.push(row);
  }
  return { width: grid.width, height: grid.height, rows };
}
