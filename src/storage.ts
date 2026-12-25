import type { Palette } from './core/palette';
import { DEFAULT_SETTINGS, type Settings, restorePalette, restoreSettings } from './core/settings';
import type { LineColor } from './render';

export interface Version {
  id: string;
  name: string;
  settings: Settings;
}

export type Unit = 'studs' | 'cm' | 'in';

export interface Saved {
  settings: Settings;
  versions: Version[];
  /** Custom palettes, plus built-in ones whose colors have been toggled, by id. */
  palettes: Record<string, Palette>;
  lines: boolean;
  lineColor: LineColor;
  unit: Unit;
}

const KEY = 'lego-pictures-web:v1';

export function loadSaved(): Saved {
  let raw: Record<string, unknown> = {};
  try {
    raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {};
  } catch {
    // Blocked or corrupt storage: start fresh.
  }
  const palettes = Object.values(raw.palettes ?? {}).map(restorePalette).filter((p) => p !== null);
  return {
    settings: raw.settings ? restoreSettings(raw.settings) : DEFAULT_SETTINGS,
    versions: (Array.isArray(raw.versions) ? raw.versions : []).flatMap((v) =>
      typeof v?.id === 'string' && typeof v?.name === 'string' ? [{ id: v.id, name: v.name, settings: restoreSettings(v.settings) }] : [],
    ),
    palettes: Object.fromEntries(palettes.map((p) => [p.id, p])),
    lines: raw.lines !== false,
    lineColor: raw.lineColor === 'black' || raw.lineColor === 'white' ? raw.lineColor : 'auto',
    unit: raw.unit === 'cm' || raw.unit === 'in' ? raw.unit : 'studs',
  };
}

export function save(state: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Private browsing or full storage: the app still works, it just won't remember.
  }
}
