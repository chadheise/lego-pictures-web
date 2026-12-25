import type { Rgb } from '../core/color';
import { MEASURES, type MeasureParams, measureInfo } from '../core/measures';
import { MERGERS } from '../core/mergers';
import type { Palette } from '../core/palette';
import { BRICK_SIZES, DEFAULT_SETTINGS, MAX_HEIGHT, MAX_WIDTH, PIECES, type Settings, clamp, naturalHeight } from '../core/settings';
import { SPLITTERS } from '../core/splitters';
import type { SourceImage } from '../image';
import type { LineColor } from '../render';
import type { Saved, Unit } from '../storage';
import { PalettePanel } from './PalettePanel';
import { Field, NumberInput, Section, Segmented, Select, Slider, Toggle } from './ui';

const MM_PER: Record<Unit, number> = { studs: 0, cm: 10, in: 25.4 };
const PARAM_LABELS: Record<keyof MeasureParams, string> = {
  boostRed: 'Red boost',
  boostGreen: 'Green boost',
  boostBlue: 'Blue boost',
  threshold: 'Dominance threshold',
};
const percent = (v: number) => `${Math.round(v * 100)}%`;
const signed = (v: number) => (v > 0 ? `+${v}` : String(v));

interface Props {
  image: SourceImage | null;
  saved: Saved;
  usage: Map<Rgb, number>;
  onChange: (patch: Partial<Settings>) => void;
  onSaved: (patch: Partial<Saved>) => void;
  onPalette: (palette: Palette) => void;
  onDeletePalette: (id: string) => void;
}

export function Controls({ image, saved, usage, onChange, onSaved, onPalette, onDeletePalette }: Props) {
  const s = saved.settings;
  const { unit } = saved;
  const piece = PIECES[s.piece];
  const autoRows = image ? naturalHeight(image.grid, s) : 1;
  const rows = s.height ?? autoRows;

  /** A dimension in the chosen unit. "Studs" means whole pieces, i.e. rows when measuring height. */
  const dimension = (label: string, count: number, unitMm: number, max: number, set: (n: number) => void) => {
    const scale = unit === 'studs' ? 1 : unitMm / MM_PER[unit];
    const round = (v: number) => Math.round(v * 10) / 10;
    return (
      <Field label={label}>
        {(id) => (
          <NumberInput id={id} value={round(count * scale)} min={round(scale)} max={round(max * scale)} step={unit === 'studs' ? 1 : 0.1} onChange={(v) => set(clamp(Math.round(v / scale), 1, max))} />
        )}
      </Field>
    );
  };

  return (
    <>
      <Section title="Size" summary={`${s.width} × ${rows}`} open>
        <Segmented label="Units" options={[['studs', 'Studs'], ['cm', 'cm'], ['in', 'Inches']]} value={unit} onChange={(u) => onSaved({ unit: u })} />
        <Slider label="Width in studs" value={s.width} min={8} max={200} onChange={(width) => onChange({ width })} />
        <div className="pair">
          {dimension(unit === 'studs' ? 'Width (studs)' : `Width (${unit})`, s.width, piece.unitWidth, MAX_WIDTH, (width) => onChange({ width }))}
          {dimension(unit === 'studs' ? 'Height (rows)' : `Height (${unit})`, rows, piece.unitHeight, MAX_HEIGHT, (height) => onChange({ height }))}
        </div>
        <Toggle label="Keep the photo’s proportions" checked={s.height === null} onChange={(keep) => onChange({ height: keep ? null : rows })} />
        {s.height !== null && (
          <Segmented label="How to fit the photo" options={[['crop', 'Crop to fit'], ['stretch', 'Stretch to fit']]} value={s.fit} onChange={(fit) => onChange({ fit })} />
        )}
      </Section>

      <Section title="Colors" summary={s.palette.name} open>
        <PalettePanel palette={s.palette} saved={saved.palettes} image={image?.grid ?? null} usage={usage} onChange={onPalette} onDelete={onDeletePalette} />
      </Section>

      <Section title="Bricks" summary={piece.label}>
        <Select label="Building style" options={PIECES} value={s.piece} onChange={(p) => onChange({ piece: p })} />
        <fieldset className="chips">
          <legend>Piece widths you have (studs)</legend>
          {BRICK_SIZES.map((size) => (
            <label key={size}>
              <input
                type="checkbox"
                checked={s.brickSizes.includes(size)}
                disabled={size === 1}
                onChange={(e) => onChange({ brickSizes: BRICK_SIZES.filter((b) => (b === size ? e.target.checked : s.brickSizes.includes(b))) })}
              />
              <span>{size}</span>
            </label>
          ))}
          <p className="hint">Width 1 is always on, because it fills any gap.</p>
        </fieldset>
        {s.piece !== 'stud' && (
          <Field label="Piece depth" hint="Changes the part names, not the picture. Two studs deep makes a sturdier wall.">
            {(id) => (
              <select id={id} value={s.depth} onChange={(e) => onChange({ depth: e.target.value === '2' ? 2 : 1 })}>
                <option value="1">1 stud (1 × 4)</option>
                <option value="2">2 studs (2 × 4)</option>
              </select>
            )}
          </Field>
        )}
        <Select label="Layout" options={SPLITTERS} value={s.splitter} onChange={(splitter) => onChange({ splitter })} />
        <Select<LineColor>
          label="Brick line color"
          options={{ auto: { label: 'Automatic', hint: 'Dark lines on light bricks and light lines on dark ones.' }, black: { label: 'Black' }, white: { label: 'White' } }}
          value={saved.lineColor}
          onChange={(lineColor) => onSaved({ lineColor })}
        />
      </Section>

      <Section title="Color matching" summary={measureInfo(s.measure).label}>
        <Select label="Matching method" options={MEASURES} value={s.measure} onChange={(measure) => onChange({ measure })} />
        {measureInfo(s.measure).params?.map((key) => (
          <Slider
            key={key}
            label={PARAM_LABELS[key]}
            value={s.measureParams[key]}
            min={0}
            max={key === 'threshold' ? 128 : 1}
            step={key === 'threshold' ? 1 : 0.05}
            format={key === 'threshold' ? String : percent}
            onChange={(v) => onChange({ measureParams: { ...s.measureParams, [key]: v } })}
          />
        ))}
        <Select label="Pixel blending" options={MERGERS} value={s.merger} onChange={(merger) => onChange({ merger })} />
        <Toggle label="Match colors before blending" hint="Matches every pixel first, then again per brick. Sometimes better, always slower." checked={s.preColorTransform} onChange={(preColorTransform) => onChange({ preColorTransform })} />
        <Toggle label="Spread across the whole palette" hint="More detail, less accurate colors." checked={s.recenter} onChange={(recenter) => onChange({ recenter })} />
        <Toggle label="Sample like the original app" hint="Matches the Java version exactly, including trimming the right and bottom edges." checked={s.classicSampling} onChange={(classicSampling) => onChange({ classicSampling })} />
      </Section>

      <Section title="Photo adjustments" summary={s.greyscale ? 'Grayscale' : undefined}>
        <Slider label="Brightness" value={s.brightness} min={-100} max={100} format={signed} onChange={(brightness) => onChange({ brightness })} />
        <Slider label="Contrast" value={s.contrast} min={-100} max={100} format={signed} onChange={(contrast) => onChange({ contrast })} />
        <Slider label="Saturation" value={s.saturation} min={-100} max={100} format={signed} onChange={(saturation) => onChange({ saturation })} />
        <Toggle label="Grayscale" checked={s.greyscale} onChange={(greyscale) => onChange({ greyscale })} />
      </Section>

      <button type="button" className="quiet reset" onClick={() => onChange({ ...DEFAULT_SETTINGS, palette: s.palette })}>
        Reset everything except the palette
      </button>
    </>
  );
}
