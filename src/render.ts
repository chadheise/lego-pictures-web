import { type Rgb, blue, green, luma, red } from './core/color';
import type { BrickGrid } from './core/grid';
import { PIECES, type PieceId } from './core/settings';

export type LineColor = 'auto' | 'black' | 'white';

export interface RenderOptions {
  lines: boolean;
  lineColor: LineColor;
  /** Index into grid.rows. Rows above it are drawn faded, as not built yet. */
  currentRow?: number;
}

/** Mobile browsers refuse canvases much larger than this. */
const MAX_PIXELS = 16_000_000;

/** Lines contrast with their own brick, so seams show in both black and white areas. */
function autoLine(c: Rgb): string {
  const target = luma(c) > 70 ? 0 : 255;
  const mix = (v: number) => Math.round(v + (target - v) * 0.4);
  return `rgb(${mix(red(c))} ${mix(green(c))} ${mix(blue(c))})`;
}

export const pictureAspect = (grid: BrickGrid, piece: PieceId) =>
  (grid.width * PIECES[piece].unitWidth) / (grid.height * PIECES[piece].unitHeight);

/** Draws the picture `width` device pixels wide (or less, if that would be too big for a canvas). */
export function drawBricks(canvas: HTMLCanvasElement, grid: BrickGrid, piece: PieceId, width: number, options: RenderOptions) {
  const aspect = pictureAspect(grid, piece);
  const w = Math.max(1, Math.round(Math.min(width, Math.sqrt(MAX_PIXELS * aspect))));
  const h = Math.max(1, Math.round(w / aspect));
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const unitX = w / grid.width;
  const unitY = h / grid.height;
  const line = Math.max(1, Math.round(unitX / 10));
  const fill = (c: Rgb) => '#' + c.toString(16).padStart(6, '0');
  grid.rows.forEach((row, y) => {
    const top = Math.round(y * unitY);
    const bottom = Math.round((y + 1) * unitY);
    ctx.globalAlpha = options.currentRow !== undefined && y < options.currentRow ? 0.18 : 1;
    for (const brick of row) {
      const left = Math.round(brick.x * unitX);
      const right = Math.round((brick.x + brick.width) * unitX);
      ctx.fillStyle = fill(brick.color);
      ctx.fillRect(left, top, right - left, bottom - top);
      if (options.lines) {
        ctx.fillStyle = options.lineColor === 'auto' ? autoLine(brick.color) : options.lineColor;
        ctx.fillRect(left, bottom - line, right - left, line);
        ctx.fillRect(left, top, line, bottom - top);
      }
    }
  });
  ctx.globalAlpha = 1;
  if (options.currentRow !== undefined) {
    const stroke = Math.max(2, Math.round(w / 300));
    const top = Math.round(options.currentRow * unitY);
    ctx.lineWidth = stroke;
    for (const [color, inset] of [['#000', -stroke], ['#ffd400', 0]] as const) {
      ctx.strokeStyle = color;
      ctx.strokeRect(stroke / 2, top + inset - stroke / 2, w - stroke, unitY + stroke - inset * 2);
    }
  }
}

/** The picture at export quality: 20 pixels per stud when that fits. */
export function pictureCanvas(grid: BrickGrid, piece: PieceId, options: RenderOptions, pixelsPerStud = 20): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  drawBricks(canvas, grid, piece, grid.width * pixelsPerStud, options);
  return canvas;
}
