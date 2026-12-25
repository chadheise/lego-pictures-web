import { type ReactNode, useId, useRef, useState } from 'react';

const ICONS = {
  upload: 'M12 16V4m0 0L7 9m5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3',
  download: 'M12 4v12m0 0-5-5m5 5 5-5M4 20h16',
  print: 'M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z',
  save: 'M6 3h12v18l-6-5-6 5z',
  sun: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10M12 1v2m0 18v2M4.2 4.2l1.4 1.4m12.8 12.8 1.4 1.4M1 12h2m18 0h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5m4-5v5',
  left: 'm15 5-7 7 7 7',
  right: 'm9 5 7 7-7 7',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
} as const;

export const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d={ICONS[name]} />
  </svg>
);

export function Section({ title, summary, open, children }: { title: string; summary?: string; open?: boolean; children: ReactNode }) {
  return (
    <details className="section" open={open}>
      <summary>
        <h2>{title}</h2>
        {summary && <span className="section-summary">{summary}</span>}
      </summary>
      <div className="section-body">{children}</div>
    </details>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children(id)}
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

export function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="toggle">
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        {label}
        {hint && <small>{hint}</small>}
      </span>
    </label>
  );
}

interface Choice {
  label: string;
  hint?: string;
  group?: string;
}

export function Select<K extends string>({ label, options, value, onChange }: { label: string; options: Record<K, Choice>; value: K; onChange: (v: K) => void }) {
  const entries = Object.entries(options) as [K, Choice][];
  const groups = [...new Set(entries.map(([, o]) => o.group))];
  const items = (group?: string) =>
    entries
      .filter(([, o]) => o.group === group)
      .map(([key, o]) => (
        <option key={key} value={key}>
          {o.label}
        </option>
      ));
  return (
    <Field label={label} hint={options[value].hint}>
      {(id) => (
        <select id={id} value={value} onChange={(e) => onChange(e.target.value as K)}>
          {groups.map((g) => (g ? <optgroup key={g} label={g}>{items(g)}</optgroup> : items()))}
        </select>
      )}
    </Field>
  );
}

export function Segmented<T extends string>({ label, options, value, onChange }: { label: string; options: [T, string][]; value: T; onChange: (v: T) => void }) {
  const name = useId();
  return (
    <fieldset className="segmented">
      <legend className="sr-only">{label}</legend>
      {options.map(([key, text]) => (
        <label key={key}>
          <input type="radio" name={name} checked={value === key} onChange={() => onChange(key)} />
          <span>{text}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** Lets people clear and retype freely; only valid numbers are passed on. */
export function NumberInput({ id, value, min, max, step = 1, onChange, ...rest }: { id?: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; 'aria-label'?: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      {...rest}
      id={id}
      type="number"
      inputMode="decimal"
      min={min}
      max={max}
      step={step}
      value={draft ?? value}
      onChange={(e) => {
        setDraft(e.target.value);
        const next = e.target.valueAsNumber;
        if (next >= min && next <= max) onChange(next);
      }}
      onBlur={(e) => {
        const next = e.target.valueAsNumber;
        if (Number.isFinite(next)) onChange(Math.min(max, Math.max(min, next)));
        setDraft(null);
      }}
    />
  );
}

export function Slider({ label, value, min, max, step = 1, format = String, onChange }: { label: string; value: number; min: number; max: number; step?: number; format?: (v: number) => string; onChange: (v: number) => void }) {
  return (
    <Field label={label}>
      {(id) => (
        <div className="slider">
          <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(e.target.valueAsNumber)} />
          <output htmlFor={id}>{format(value)}</output>
        </div>
      )}
    </Field>
  );
}

export function FileButton({ accept, className, onFile, children }: { accept: string; className?: string; onFile: (file: File) => void; children: ReactNode }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" className={className} onClick={() => input.current!.click()}>
        {children}
      </button>
      <input
        ref={input}
        type="file"
        accept={accept}
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ''; // So choosing the same file again still counts as a change.
          if (file) onFile(file);
        }}
      />
    </>
  );
}
