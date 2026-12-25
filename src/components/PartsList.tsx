import { toHex } from '../core/color';
import { type Parts, pieceName } from '../core/report';
import { PIECES, type Settings } from '../core/settings';

export function PartsList({ parts, settings }: { parts: Parts; settings: Settings }) {
  return (
    <div className="table-scroll" tabIndex={0} role="group" aria-label="Parts list">
      <table className="parts">
        <thead>
          <tr>
            <th>{PIECES[settings.piece].noun} color</th>
            {parts.sizes.map((s) => <th key={s} className="n">{pieceName(settings, s).replace(/^\w+ /, '')}</th>)}
            <th className="n">Total</th>
          </tr>
        </thead>
        <tbody>
          {parts.colors.map((c) => (
            <tr key={c.color}>
              <th scope="row"><div><i className="swatch" style={{ background: toHex(c.color) }} /> <span>{c.name}<small>{c.code} · {toHex(c.color)}</small></span></div></th>
              {parts.sizes.map((s) => <td key={s} className="n">{c.counts.get(s)?.toLocaleString() ?? ''}</td>)}
              <td className="n"><b>{c.total.toLocaleString()}</b></td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Total</th>
            {parts.sizes.map((s) => <td key={s} className="n">{parts.colors.reduce((sum, c) => sum + (c.counts.get(s) ?? 0), 0).toLocaleString()}</td>)}
            <td className="n">{parts.total.toLocaleString()}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
