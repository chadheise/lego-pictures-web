import { useState } from 'react';
import { toHex } from '../core/color';
import { type Parts, groupRow, pieceName, stripSvg, stripsOf } from '../core/report';
import type { LineColor } from '../render';
import type { Built } from '../useBricks';
import { BrickCanvas } from './BrickCanvas';
import { Icon, NumberInput } from './ui';

/** One row at a time, from the bottom up, for following along on a phone or tablet. */
export function BuildSteps({ built, parts, lineColor }: { built: Built; parts: Parts; lineColor: LineColor }) {
  const { grid, settings } = built;
  const [wanted, setStep] = useState(1);
  const step = Math.min(wanted, grid.height);
  const rowIndex = grid.height - step;
  const row = grid.rows[rowIndex];
  return (
    <div className="build">
      <div className="stage">
        <BrickCanvas built={built} label={`Picture with row ${step} highlighted`} lines lineColor={lineColor} currentRow={rowIndex} />
      </div>
      <div className="stepper">
        <button type="button" onClick={() => setStep(step - 1)} disabled={step === 1}><Icon name="left" /> Back</button>
        <label>
          Row <NumberInput value={step} min={1} max={grid.height} onChange={(v) => setStep(Math.round(v))} /> of {grid.height}
        </label>
        <button type="button" className="primary" onClick={() => setStep(step + 1)} disabled={step === grid.height}>Next <Icon name="right" /></button>
      </div>
      <p className="hint">Row 1 is the bottom. Place pieces left to right as you face the picture.</p>
      <div className="strips">
        {stripsOf(row, 20).map((strip) => (
          <div key={strip[0].x} dangerouslySetInnerHTML={{ __html: stripSvg(strip, parts, 20) }} />
        ))}
      </div>
      <ol className="steps" key={`${built.id}-${step}`}>
        {groupRow(row).map((g, i) => {
          const part = parts.byColor.get(g.color)!;
          return (
            <li key={i}>
              <label>
                <input type="checkbox" />
                <i className="swatch" style={{ background: toHex(g.color) }} />
                <span className="grow"><b>{part.code}</b> {part.name}</span>
                <span>{pieceName(settings, g.width)}{g.count > 1 && ` (${g.count} pieces)`}</span>
              </label>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
