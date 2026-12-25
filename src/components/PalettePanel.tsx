import { useState } from 'react';
import { type Rgb, parseHex, toHex } from '../core/color';
import type { ColorGrid } from '../core/grid';
import { type Palette, type PaletteColor, medianCut, paletteToCsv, parsePaletteCsv } from '../core/palette';
import { BUILT_IN_PALETTES } from '../core/palettes';
import { baseName, download } from '../output';
import { Field, FileButton, Icon, NumberInput, Select } from './ui';

interface Props {
  palette: Palette;
  saved: Record<string, Palette>;
  image: ColorGrid | null;
  /** How many pieces of each color the current picture uses. */
  usage: Map<Rgb, number>;
  onChange: (palette: Palette) => void;
  onDelete: (id: string) => void;
}

export function PalettePanel({ palette, saved, image, usage, onChange, onDelete }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [autoCount, setAutoCount] = useState(16);

  const custom = Object.values(saved).filter((p) => !p.builtIn);
  if (!palette.builtIn && !custom.some((p) => p.id === palette.id)) custom.push(palette);
  const options = Object.fromEntries([
    ...custom.map((p) => [p.id, { label: p.name || 'Untitled palette', group: 'Your palettes' }]),
    ...BUILT_IN_PALETTES.map((p) => [p.id, { label: p.name, group: 'Built in' }]),
  ]);

  const enabled = palette.colors.filter((c) => c.enabled).length;
  const setColors = (colors: PaletteColor[]) => onChange({ ...palette, colors });
  const setAll = (value: boolean) => setColors(palette.colors.map((c) => ({ ...c, enabled: value })));
  const patch = (index: number, change: Partial<PaletteColor>) =>
    setColors(palette.colors.map((c, i) => (i === index ? { ...c, ...change } : c)));
  const create = (name: string, colors: PaletteColor[]) => {
    setError(null);
    onChange({ id: crypto.randomUUID(), name, builtIn: false, colors });
  };

  async function importCsv(file: File) {
    try {
      create(file.name.replace(/\.csv$/i, ''), parsePaletteCsv(await file.text()));
    } catch (e) {
      setError(`Couldn’t import ${file.name}. ${(e as Error).message}`);
    }
  }

  function fromPhoto() {
    if (!image) return;
    // A regular sample of the pixels gives the same palette far faster.
    const step = Math.max(1, Math.floor(image.data.length / 40_000));
    const pixels = image.data.filter((_, i) => i % step === 0);
    create('Colors from photo', medianCut(pixels, autoCount).map((color) => ({ name: toHex(color), color, enabled: true })));
  }

  return (
    <>
      <Select
        label="Palette"
        options={options}
        value={palette.id}
        onChange={(id) => onChange(saved[id] ?? BUILT_IN_PALETTES.find((p) => p.id === id)!)}
      />

      {!palette.builtIn && (
        <Field label="Palette name">
          {(id) => <input id={id} type="text" value={palette.name} onChange={(e) => onChange({ ...palette, name: e.target.value })} />}
        </Field>
      )}

      <div className="row">
        <span className="grow">
          {enabled} of {palette.colors.length} colors on
        </span>
        <button type="button" className="quiet" onClick={() => setAll(true)}>All on</button>
        <button type="button" className="quiet" onClick={() => setAll(false)}>All off</button>
      </div>

      <ul className="colors">
        {palette.colors.map((c, i) => {
          const name = c.name || toHex(c.color);
          return (
            <li key={i} className={c.enabled ? '' : 'off'}>
              {palette.builtIn ? (
                <label>
                  <input type="checkbox" checked={c.enabled} onChange={(e) => patch(i, { enabled: e.target.checked })} />
                  <i className="swatch" style={{ background: toHex(c.color) }} />
                  <span className="grow">{name}</span>
                  <small>{(c.enabled && usage.get(c.color)?.toLocaleString()) || ''}</small>
                </label>
              ) : (
                <>
                  <input type="checkbox" aria-label={`Use ${name}`} checked={c.enabled} onChange={(e) => patch(i, { enabled: e.target.checked })} />
                  <input type="color" aria-label={`Color of ${name}`} value={toHex(c.color).toLowerCase()} onChange={(e) => patch(i, { color: parseHex(e.target.value)! })} />
                  <input type="text" aria-label="Color name" value={c.name} onChange={(e) => patch(i, { name: e.target.value })} />
                  <button type="button" className="quiet square" aria-label={`Remove ${name}`} onClick={() => setColors(palette.colors.filter((_, j) => j !== i))}>
                    <Icon name="trash" />
                  </button>
                </>
              )}
            </li>
          );
        })}
      </ul>

      {palette.builtIn ? (
        <div className="row">
          <button type="button" onClick={() => create(`${palette.name} (copy)`, palette.colors)}>Copy to edit colors</button>
          <button type="button" onClick={() => create('My palette', [{ name: 'White', color: 0xffffff, enabled: true }, { name: 'Black', color: 0, enabled: true }])}>New palette</button>
        </div>
      ) : (
        <div className="row">
          <button type="button" onClick={() => setColors([...palette.colors, { name: 'New color', color: 0x808080, enabled: true }])}>
            <Icon name="plus" /> Add color
          </button>
          <button type="button" onClick={() => onDelete(palette.id)}>Delete palette</button>
        </div>
      )}
      <div className="row">
        <FileButton accept=".csv,text/csv" onFile={importCsv}>Import CSV</FileButton>
        <button type="button" onClick={() => download(`${baseName(palette.name)}.csv`, paletteToCsv(palette.colors.filter((c) => c.enabled)), 'text/csv')}>Export CSV</button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row">
        <button type="button" onClick={fromPhoto} disabled={!image}>Pick colors from photo</button>
        <NumberInput aria-label="Number of colors to pick" value={autoCount} min={2} max={64} onChange={(v) => setAutoCount(Math.round(v))} />
      </div>
      <p className="hint">CSV files need a header row: “Name,HexColor” or “r,g,b”. Colors picked from a photo may not exist as real bricks.</p>
    </>
  );
}
