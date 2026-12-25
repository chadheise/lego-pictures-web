import { useState } from 'react';
import { countParts } from '../core/report';
import { type Settings, differences } from '../core/settings';
import type { SourceImage } from '../image';
import type { LineColor } from '../render';
import type { Version } from '../storage';
import { useBricks } from '../useBricks';
import { BrickCanvas } from './BrickCanvas';
import { Icon } from './ui';

const LIVE = 'live';
const PHOTO = 'photo';

interface Props {
  image: SourceImage;
  settings: Settings;
  versions: Version[];
  lines: boolean;
  lineColor: LineColor;
  onSave: () => void;
  onVersions: (versions: Version[]) => void;
  onLoad: (version: Version) => void;
}

export function Compare({ image, settings, versions, lines, lineColor, onSave, onVersions, onLoad }: Props) {
  const [chosen, setChosen] = useState<[string | null, string]>([null, LIVE]);
  const exists = (id: string | null) => id === LIVE || id === PHOTO || versions.some((v) => v.id === id);
  // Until someone chooses, the left side shows the newest saved version, or the photo if none.
  const left = exists(chosen[0]) ? chosen[0]! : (versions.at(-1)?.id ?? PHOTO);
  const right = exists(chosen[1]) ? chosen[1] : LIVE;

  const settingsFor = (id: string) => (id === LIVE ? settings : (versions.find((v) => v.id === id)?.settings ?? null));
  const a = settingsFor(left);
  const b = settingsFor(right);
  const changes = a && b ? differences(a, b) : null;

  const side = (id: string, value: Settings | null, set: (id: string) => void, name: string) => (
    <div className="side">
      <select aria-label={name} value={id} onChange={(e) => set(e.target.value)}>
        <option value={LIVE}>Current settings</option>
        <option value={PHOTO}>Original photo</option>
        {versions.map((v) => (
          <option key={v.id} value={v.id}>{v.name}</option>
        ))}
      </select>
      {value ? <Side image={image} settings={value} lines={lines} lineColor={lineColor} /> : (
        <>
          <div className="stage"><img className="photo" src={image.url} alt="Original photo" /></div>
          <p className="stats">{image.name}</p>
        </>
      )}
    </div>
  );

  return (
    <>
      <div className="sides">
        {side(left, a, (id) => setChosen([id, right]), 'Left side')}
        {side(right, b, (id) => setChosen([left, id]), 'Right side')}
      </div>
      <div className="compare-details">
        <section>
          <div className="row">
            <h2 className="grow">Saved versions</h2>
            <button type="button" className="primary" onClick={onSave}><Icon name="save" /> Save current</button>
          </div>
          {versions.length === 0 ? (
            <p className="hint">Save the current settings, then keep changing them. The saved version stays on the left while your changes show on the right.</p>
          ) : (
            <ul className="versions">
              {versions.map((v) => (
                <li key={v.id}>
                  <input type="text" aria-label="Version name" value={v.name} onChange={(e) => onVersions(versions.map((o) => (o.id === v.id ? { ...o, name: e.target.value } : o)))} />
                  <button type="button" onClick={() => onLoad(v)} aria-label={`Use settings from ${v.name}`}>Use</button>
                  <button type="button" className="quiet square" aria-label={`Delete ${v.name}`} onClick={() => onVersions(versions.filter((o) => o.id !== v.id))}>
                    <Icon name="trash" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
        {changes && (
          <section>
            <h2>What’s different</h2>
            {changes.length === 0 ? <p className="hint">Both sides use the same settings.</p> : (
              <table>
                <thead><tr><th>Setting</th><th>Left</th><th>Right</th></tr></thead>
                <tbody>
                  {changes.map((c) => (
                    <tr key={c.label}><th scope="row">{c.label}</th><td>{c.a}</td><td>{c.b}</td></tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        )}
      </div>
    </>
  );
}

function Side({ image, settings, lines, lineColor }: { image: SourceImage; settings: Settings; lines: boolean; lineColor: LineColor }) {
  const { built, error, busy } = useBricks(image, settings);
  const parts = built && countParts(built.grid, built.settings.palette);
  return (
    <>
      <div className="stage" aria-busy={busy}>
        {error ? <p className="error" role="alert">{error}</p> : built && <BrickCanvas built={built} label="Brick picture" lines={lines} lineColor={lineColor} />}
      </div>
      <p className="stats">{parts ? `${parts.total.toLocaleString()} pieces, ${parts.colors.length} colors` : '\u00a0'}</p>
    </>
  );
}
