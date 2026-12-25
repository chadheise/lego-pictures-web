import { type Lab, type Rgb, blue, green, red, toLab } from './color';

/** How different two colors are. Some measures are asymmetric, so argument order matters. */
export type Measure = (image: Rgb, palette: Rgb) => number;

export interface MeasureParams {
  boostRed: number;
  boostGreen: number;
  boostBlue: number;
  threshold: number;
}

export interface MeasureInfo {
  label: string;
  hint: string;
  group: 'Recommended' | 'Perceptual' | 'Experimental';
  params?: (keyof MeasureParams)[];
  create: (params: MeasureParams) => Measure;
}

const hypot = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z);

const euclidean: Measure = (c, p) => hypot(red(c) - red(p), green(c) - green(p), blue(c) - blue(p));

/** The Java app's default. It weights by the image color's red only, rather than the pair's mean. */
const redMean: Measure = (c, p) => {
  const dr = red(c) - red(p);
  const dg = green(c) - green(p);
  const db = blue(c) - blue(p);
  const mean = red(c);
  return Math.sqrt((2 + mean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - mean) / 256) * db * db);
};

/** Wraps a Lab-space formula, remembering conversions because palette colors recur constantly. */
function labMeasure(distance: (a: Lab, b: Lab) => number): Measure {
  const cache = new Map<Rgb, Lab>();
  const lab = (c: Rgb) => {
    let value = cache.get(c);
    if (!value) cache.set(c, (value = toLab(c)));
    return value;
  };
  return (c, p) => distance(lab(c), lab(p));
}

const DEG = Math.PI / 180;

export function ciede2000(x: Lab, y: Lab): number {
  const meanC = (Math.hypot(x.a, x.b) + Math.hypot(y.a, y.b)) / 2;
  const G = 0.5 * (1 - Math.sqrt(meanC ** 7 / (meanC ** 7 + 25 ** 7)));
  const a1 = (1 + G) * x.a;
  const a2 = (1 + G) * y.a;
  const C1 = Math.hypot(a1, x.b);
  const C2 = Math.hypot(a2, y.b);
  const hue = (b: number, a: number) => (Math.atan2(b, a) + 2 * Math.PI) % (2 * Math.PI);
  const h1 = hue(x.b, a1);
  const h2 = hue(y.b, a2);
  const grey = C1 * C2 === 0;
  let dh = grey ? 0 : h2 - h1;
  if (dh > Math.PI) dh -= 2 * Math.PI;
  if (dh < -Math.PI) dh += 2 * Math.PI;
  let h = grey ? h1 + h2 : (h1 + h2) / 2;
  if (!grey && Math.abs(h1 - h2) > Math.PI) h += h1 + h2 < 2 * Math.PI ? Math.PI : -Math.PI;
  const dL = y.L - x.L;
  const dC = C2 - C1;
  const dH = 2 * Math.sqrt(C1 * C2) * Math.sin(dh / 2);
  const L = (x.L + y.L) / 2;
  const C = (C1 + C2) / 2;
  const T =
    1 - 0.17 * Math.cos(h - 30 * DEG) + 0.24 * Math.cos(2 * h) + 0.32 * Math.cos(3 * h + 6 * DEG) - 0.2 * Math.cos(4 * h - 63 * DEG);
  const SL = 1 + (0.015 * (L - 50) ** 2) / Math.sqrt(20 + (L - 50) ** 2);
  const SC = 1 + 0.045 * C;
  const SH = 1 + 0.015 * C * T;
  const RC = 2 * Math.sqrt(C ** 7 / (C ** 7 + 25 ** 7));
  const RT = -Math.sin(60 * DEG * Math.exp(-(((h - 275 * DEG) / (25 * DEG)) ** 2))) * RC;
  return Math.sqrt((dL / SL) ** 2 + (dC / SC) ** 2 + (dH / SH) ** 2 + RT * (dC / SC) * (dH / SH));
}

const weighted: Measure = (c, p) => {
  const r = red(c) - red(p);
  const g = green(c) - green(p);
  const b = blue(c) - blue(p);
  let rw = 1;
  let gw = 1;
  let bw = 1;
  if (r > g && r > b) {
    if (g > b) gw = 50;
    else bw = 50;
  } else if (g > r && g > b) {
    if (r > b) rw = 50;
    else bw = 50;
  } else if (b > r && b > g) {
    if (r > g) rw = 50;
    else gw = 50;
  }
  return Math.sqrt(rw * r * r + gw * g * g + bw * b * b);
};

const boost = (value: number, factor: number) => Math.trunc((255 - value) * factor + value);

const explodeAll = ({ boostRed, boostGreen, boostBlue }: MeasureParams): Measure => (c, p) => {
  const r = red(c);
  const g = green(c);
  const b = blue(c);
  if (b > r + 15 && b > g + 15) return hypot(r - red(p), g - green(p), 255 - blue(p));
  return hypot(boost(r, boostRed) - red(p), boost(g, boostGreen) - green(p), boost(b, boostBlue) - blue(p));
};

const explodeDominant = ({ boostRed, boostGreen, boostBlue, threshold: t }: MeasureParams): Measure => (c, p) => {
  const r = red(c);
  const g = green(c);
  const b = blue(c);
  const isRed = r > b + t && r > g + t;
  const isGreen = g > r + t && g > b + t;
  const isBlue = b > r + t && b > g + t;
  const single = isRed || isGreen || isBlue;
  const isYellow = !single && r > b + t && Math.abs(r - g) < t;
  const isAqua = !single && !isYellow && g > r + t && Math.abs(g - b) < t;
  return hypot(
    (isRed || isYellow ? boost(r, boostRed) : r) - red(p),
    (isGreen || isYellow || isAqua ? boost(g, boostGreen) : g) - green(p),
    (isBlue || isAqua ? boost(b, boostBlue) : b) - blue(p),
  );
};

const ratio: Measure = (c, p) => {
  const [r1, g1, b1] = [red(c) || 1, green(c) || 1, blue(c) || 1];
  const [r2, g2, b2] = [red(p) || 1, green(p) || 1, blue(p) || 1];
  return hypot(r1 / g1 - r2 / g2, r1 / b1 - r2 / b2, g1 / b1 - g2 / b2);
};

const dominantChannel: Measure = (c, p) => {
  const r = red(c);
  const g = green(c);
  const b = blue(c);
  if (r > g && r > b) return Math.abs(red(p) - r);
  if (g > r && g > b) return Math.abs(green(p) - g);
  return Math.abs(blue(p) - b);
};

const topTwoChannels: Measure = (c, p) => {
  const r = red(c);
  const g = green(c);
  const b = blue(c);
  if (r < g && r < b) return Math.hypot(g - green(p), b - blue(p));
  if (g < r && g < b) return Math.hypot(r - red(p), b - blue(p));
  if (b < r && b < g) return Math.hypot(r - red(p), g - green(p));
  return Math.SQRT2;
};

/** The Java version takes the root of a possibly negative sum; absolute differences keep it defined. */
const squared: Measure = (c, p) =>
  Math.sqrt(
    Math.abs(red(c) ** 2 - red(p) ** 2) + Math.abs(green(c) ** 2 - green(p) ** 2) + Math.abs(blue(c) ** 2 - blue(p) ** 2),
  );

const BOOSTS: (keyof MeasureParams)[] = ['boostRed', 'boostGreen', 'boostBlue'];

/** Registry of color-matching strategies. Adding an entry here also adds it to the UI. */
export const MEASURES = {
  redMean: { label: 'Redmean', hint: 'Fast and close to how eyes see. The original app’s default.', group: 'Recommended', create: () => redMean },
  ciede2000: { label: 'CIEDE2000', hint: 'The most accurate model of perceived difference. Slower.', group: 'Recommended', create: () => labMeasure(ciede2000) },
  labEuclidean: { label: 'Lab distance', hint: 'Straight-line distance in a perceptual color space.', group: 'Perceptual', create: () => labMeasure((x, y) => hypot(x.L - y.L, x.a - y.a, x.b - y.b)) },
  labTaxiCab: { label: 'Lab, lightness first', hint: 'Like Lab distance, but punishes brightness errors more.', group: 'Perceptual', create: () => labMeasure((x, y) => Math.hypot(x.a - y.a, x.b - y.b) + Math.abs(x.L - y.L)) },
  euclidean: { label: 'RGB distance', hint: 'Plain straight-line distance between RGB values.', group: 'Perceptual', create: () => euclidean },
  weighted: { label: 'Weighted RGB', hint: 'Penalizes whichever channel is off by a middling amount.', group: 'Experimental', create: () => weighted },
  squared: { label: 'Squared RGB', hint: 'Compares squared channels, so bright areas matter more.', group: 'Experimental', create: () => squared },
  exploding: { label: 'Boosted channels', hint: 'Brightens each channel before matching. Good for dull photos.', group: 'Experimental', params: BOOSTS, create: explodeAll },
  explodingDominant: { label: 'Boosted dominant hue', hint: 'Brightens only the channels that dominate a color.', group: 'Experimental', params: [...BOOSTS, 'threshold'], create: explodeDominant },
  ratio: { label: 'Channel ratios', hint: 'Matches hue and ignores brightness.', group: 'Experimental', create: () => ratio },
  dominantChannel: { label: 'Strongest channel', hint: 'Matches only the strongest of red, green and blue.', group: 'Experimental', create: () => dominantChannel },
  topTwoChannels: { label: 'Strongest two channels', hint: 'Ignores the weakest of red, green and blue.', group: 'Experimental', create: () => topTwoChannels },
  packed: { label: 'Packed integer', hint: 'Compares raw RGB numbers. Mostly sorts by red; expect surprises.', group: 'Experimental', create: () => (c, p) => Math.abs(c - p) },
} satisfies Record<string, MeasureInfo>;

export type MeasureId = keyof typeof MEASURES;
export const measureInfo = (id: MeasureId): MeasureInfo => MEASURES[id];

/**
 * Compares image colors to the image color nearest each palette entry instead of the entry itself.
 * This spreads the picture over the whole palette: more detail, less color accuracy.
 */
export function recentered(measure: Measure, palette: Rgb[], image: ArrayLike<Rgb>): Measure {
  const candidates = [...new Set(Array.from(image))];
  const proxies = new Map(palette.map((p) => [p, candidates.length ? nearest(p, candidates, measure) : p]));
  return (c, p) => measure(c, proxies.get(p)!);
}

export function nearest(color: Rgb, options: Rgb[], measure: Measure): Rgb {
  let best = options[0];
  let bestDistance = Infinity;
  for (const option of options) {
    const distance = measure(color, option);
    if (distance < bestDistance) {
      best = option;
      bestDistance = distance;
    }
  }
  return best;
}

/** Nearest-color lookup that remembers every answer; photos repeat colors heavily. */
export function paletteMatcher(palette: Rgb[], measure: Measure): (color: Rgb) => Rgb {
  const cache = new Map<Rgb, Rgb>();
  return (color) => {
    let match = cache.get(color);
    if (match === undefined) cache.set(color, (match = nearest(color, palette, measure)));
    return match;
  };
}
