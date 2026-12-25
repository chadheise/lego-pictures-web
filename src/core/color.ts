/** Colors are packed 0xRRGGBB integers: cheap to compare, hash and move between threads. */
export type Rgb = number;

export const red = (c: Rgb) => (c >> 16) & 255;
export const green = (c: Rgb) => (c >> 8) & 255;
export const blue = (c: Rgb) => c & 255;
export const rgb = (r: number, g: number, b: number): Rgb => (r << 16) | (g << 8) | b;

export const toHex = (c: Rgb) => '#' + c.toString(16).padStart(6, '0').toUpperCase();

/** Accepts #RRGGBB, RRGGBB, #RGB (and a stray "$" for "#", which appears in one source palette). */
export function parseHex(text: string): Rgb | null {
  const digits = text.trim().replace(/^(#|\$|0x)/i, '');
  if (/^[0-9a-f]{6}$/i.test(digits)) return parseInt(digits, 16);
  if (/^[0-9a-f]{3}$/i.test(digits)) return parseInt([...digits].map((d) => d + d).join(''), 16);
  return null;
}

/** Quick estimate of brightness, 0 to 255, for choosing contrasting ink. Use `greyLevel` for pictures. */
export const luma = (c: Rgb) => 0.2126 * red(c) + 0.7152 * green(c) + 0.0722 * blue(c);

/** Black or white, whichever reads better on top of the color. */
export const inkOn = (c: Rgb) => (luma(c) > 140 ? '#000' : '#fff');

export interface Lab {
  L: number;
  a: number;
  b: number;
}

const linear = (v: number) => (v <= 10 ? v / 3294.6 : ((v + 14.025) / 269.025) ** 2.4);
/**
 * The gray, 0 to 255, that looks as bright as the color. The weights only hold for linear light, so
 * this undoes the sRGB gamma curve first and reapplies it after.
 */
export function greyLevel(c: Rgb): number {
  const y = linear(red(c)) * 0.21264934272065283 + linear(green(c)) * 0.7151691357059038 + linear(blue(c)) * 0.07218152157344333;
  return Math.round(y <= 0.0031306684425006 ? 3294.6 * y : 269.025 * y ** (1 / 2.4) - 14.025);
}

const labCurve = (v: number) => (v > 216 / 24389 ? Math.cbrt(v) : ((v * 24389) / 27 + 16) / 116);

/** sRGB to CIE L*a*b* with the D65 white point. */
export function toLab(c: Rgb): Lab {
  const r = linear(red(c));
  const g = linear(green(c));
  const b = linear(blue(c));
  const fx = labCurve((r * 0.4124108464885388 + g * 0.3575845678529519 + b * 0.18045380393360833) / 0.9504492182750991);
  const fy = labCurve(r * 0.21264934272065283 + g * 0.7151691357059038 + b * 0.07218152157344333);
  const fz = labCurve((r * 0.019331758429150258 + g * 0.11919485595098397 + b * 0.9503900340503373) / 1.0889166484304715);
  return { L: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
}
