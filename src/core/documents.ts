import { toHex } from './color';
import type { BrickGrid } from './grid';
import { type Parts, builtSize, escapeHtml, groupRow, pieceName, stripSvg, stripsOf } from './report';
import type { Settings } from './settings';

/** Printable documents. The same markup is sent to the printer and saved as a standalone file. */
export interface DocumentInput {
  title: string;
  grid: BrickGrid;
  parts: Parts;
  settings: Settings;
  /** Data URL of the finished picture. */
  picture: string;
}

const swatch = (color: number) => `<i class="swatch" style="background:${toHex(color)}"></i>`;

const heading = (title: string, { grid, parts, settings }: DocumentInput) => {
  const size = builtSize(grid, settings);
  return `<h1>${escapeHtml(title)}</h1><p>${grid.width} studs × ${grid.height} rows · ${parts.total.toLocaleString('en-US')} pieces · ${parts.colors.length} colors · ${size.metric} (${size.imperial})</p>`;
};

const picture = ({ picture: src }: DocumentInput) => `<img class="picture" src="${src}" alt="The finished picture">`;

const partsTable = ({ parts, settings }: DocumentInput) => {
  const columnTotal = (size: number) => parts.colors.reduce((sum, c) => sum + (c.counts.get(size) ?? 0), 0);
  return `<table><thead><tr><th>Code</th><th>Color</th>${parts.sizes.map((s) => `<th class="n">${escapeHtml(pieceName(settings, s))}</th>`).join('')}<th class="n">Total</th></tr></thead><tbody>${parts.colors
    .map(
      (c) =>
        `<tr><td><b>${c.code}</b></td><td>${swatch(c.color)} ${escapeHtml(c.name)} <small>${toHex(c.color)}</small></td>${parts.sizes
          .map((s) => `<td class="n">${c.counts.get(s) ?? ''}</td>`)
          .join('')}<td class="n"><b>${c.total}</b></td></tr>`,
    )
    .join('')}</tbody><tfoot><tr><td></td><td>Total</td>${parts.sizes.map((s) => `<td class="n">${columnTotal(s)}</td>`).join('')}<td class="n">${parts.total}</td></tr></tfoot></table>`;
};

export const pictureDocument = (input: DocumentInput) => `<img class="picture full" src="${input.picture}" alt="The finished picture">`;

export const partsDocument = (input: DocumentInput) =>
  heading(`Parts list: ${input.title}`, input) + picture(input) + partsTable(input);

export function instructionsDocument(input: DocumentInput): string {
  const { grid, parts } = input;
  const rows = grid.rows.toReversed().map((row, i) => {
    const strips = stripsOf(row).map((strip) => {
      const last = strip.at(-1)!;
      return `<div class="strip"><span>${strip[0].x + 1}–${last.x + last.width}</span>${stripSvg(strip, parts)}</div>`;
    });
    const list = groupRow(row)
      .map((g) => {
        const { code } = parts.byColor.get(g.color)!;
        return `${g.count > 1 ? `${g.count}×` : ''}${code}${g.width}`;
      })
      .join(', ');
    return `<section><h3>Row ${i + 1}${i === 0 ? ' (bottom)' : i === grid.height - 1 ? ' (top)' : ''}</h3>${strips.join('')}<p class="list">${list}</p></section>`;
  });
  return (
    heading(`Building instructions: ${input.title}`, input) +
    picture(input) +
    `<p>Build from the bottom row up, placing each row left to right as you face the picture. Each piece shows its color code on top and its width in studs below. The line under each row repeats it as text: “3×A4” means three 4-wide pieces of color A.</p>` +
    `<h2>Color key and parts</h2>${partsTable(input)}<h2>Rows</h2>${rows.join('')}`
  );
}

export const DOCUMENT_CSS = `
.sheet { font: 10pt/1.4 system-ui, sans-serif; color: #000; background: #fff; }
.sheet h1 { font-size: 16pt; line-height: 1.2; margin: 0 0 4pt; }
.sheet h2 { font-size: 13pt; margin: 14pt 0 6pt; break-after: avoid; }
.sheet h3 { font-size: 10pt; margin: 0 0 2pt; }
.sheet p { margin: 0 0 8pt; }
.sheet .picture { display: block; max-width: 100%; max-height: 95mm; margin: 0 0 8pt; }
.sheet .picture.full { width: 100%; height: auto; max-height: 100vh; object-fit: contain; margin: 0; }
.sheet table { border-collapse: collapse; width: 100%; }
.sheet th, .sheet td { border-bottom: 0.5pt solid #bbb; padding: 3pt 5pt; text-align: left; }
.sheet thead { display: table-header-group; }
.sheet tfoot { display: table-row-group; font-weight: 700; }
.sheet tr, .sheet section { break-inside: avoid; }
.sheet .n { text-align: right; font-variant-numeric: tabular-nums; }
.sheet small { color: #555; }
.sheet .swatch { display: inline-block; width: 10pt; height: 10pt; border: 0.5pt solid #777; vertical-align: -1pt; }
.sheet section { margin: 0 0 9pt; }
.sheet .strip { display: flex; align-items: center; gap: 4pt; margin: 0 0 1.5pt; }
.sheet .strip span { flex: 0 0 34pt; font-size: 7pt; color: #555; text-align: right; }
.sheet .strip svg { flex: 1; min-width: 0; display: block; }
.sheet .list { margin: 1pt 0 0 38pt; font-size: 7.5pt; line-height: 1.3; color: #333; }
.sheet * { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
`;

export const standaloneHtml = (title: string, body: string) =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(title)}</title><style>body{margin:0 auto;max-width:210mm;padding:12mm;background:#fff}@media print{body{padding:0;max-width:none}}${DOCUMENT_CSS}</style></head><body class="sheet">${body}</body></html>`;
