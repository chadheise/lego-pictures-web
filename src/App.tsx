import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BrickCanvas } from './components/BrickCanvas';
import { BuildSteps } from './components/BuildSteps';
import { Compare } from './components/Compare';
import { Controls } from './components/Controls';
import { PartsList } from './components/PartsList';
import { FileButton, Icon, Toggle } from './components/ui';
import { type DocumentInput, instructionsDocument, partsDocument, pictureDocument, standaloneHtml } from './core/documents';
import type { Palette } from './core/palette';
import { BUILT_IN_PALETTES } from './core/palettes';
import { builtSize, countParts, partsCsv, textReport } from './core/report';
import type { Settings } from './core/settings';
import { type SourceImage, loadFile, loadSample } from './image';
import { baseName, download, downloadCanvas, printHtml } from './output';
import { pictureCanvas } from './render';
import { type Saved, type Version, loadSaved, save } from './storage';
import { useBricks } from './useBricks';
import { useTheme } from './useTheme';

const TABS = { preview: 'Preview', compare: 'Compare', build: 'Instructions', parts: 'Parts list' } as const;
type Tab = keyof typeof TABS;
const ZOOMS = [1, 1.5, 2, 3, 4, 6];

export function App() {
  const [theme, toggleTheme] = useTheme();
  const [saved, setSaved] = useState(loadSaved);
  const [image, setImage] = useState<SourceImage | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('preview');
  const [zoom, setZoom] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const { settings, lines, lineColor, versions } = saved;
  const { built, error, busy } = useBricks(image, settings);
  const parts = useMemo(() => built && countParts(built.grid, built.settings.palette), [built]);
  const usage = useMemo(() => new Map(parts?.colors.map((c) => [c.color, c.total])), [parts]);

  useEffect(() => save(saved), [saved]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  // Only the most recent request may set the image, however long each one takes to decode.
  const latest = useRef(0);
  const open = useCallback(async (source: () => Promise<SourceImage>) => {
    const request = ++latest.current;
    setImageError(null);
    try {
      const next = await source();
      if (request !== latest.current) return URL.revokeObjectURL(next.url);
      setImage((previous) => {
        if (previous) URL.revokeObjectURL(previous.url);
        return next;
      });
    } catch (e) {
      if (request === latest.current) setImageError((e as Error).message);
    }
  }, []);
  const openFile = useCallback((file: File) => open(() => loadFile(file)), [open]);

  useEffect(() => {
    void open(loadSample);
    const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes('Files');
    const over = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      setDragging(true);
    };
    const leave = (e: DragEvent) => !e.relatedTarget && setDragging(false);
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer!.files[0];
      if (file) void openFile(file);
    };
    const paste = (e: ClipboardEvent) => {
      const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'));
      if (file) void openFile(file);
    };
    addEventListener('dragover', over);
    addEventListener('dragleave', leave);
    addEventListener('drop', drop);
    addEventListener('paste', paste);
    return () => {
      removeEventListener('dragover', over);
      removeEventListener('dragleave', leave);
      removeEventListener('drop', drop);
      removeEventListener('paste', paste);
    };
  }, [open, openFile]);

  const update = (patch: Partial<Saved>) => setSaved((s) => ({ ...s, ...patch }));
  const change = (patch: Partial<Settings>) => setSaved((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
  const usePalette = (palette: Palette) =>
    setSaved((s) => ({ ...s, palettes: { ...s.palettes, [palette.id]: palette }, settings: { ...s.settings, palette } }));
  const deletePalette = (id: string) =>
    setSaved((s) => {
      const { [id]: _deleted, ...palettes } = s.palettes;
      const fallback = palettes[BUILT_IN_PALETTES[0].id] ?? BUILT_IN_PALETTES[0];
      return { ...s, palettes, settings: { ...s.settings, palette: fallback } };
    });

  function saveVersion() {
    const highest = Math.max(0, ...versions.map((v) => Number(/^Version (\d+)$/.exec(v.name)?.[1] ?? 0)));
    const name = `Version ${highest + 1}`;
    update({ versions: [...versions, { id: crypto.randomUUID(), name, settings }] });
    setNotice(tab === 'compare' ? `Saved as ${name}.` : `Saved as ${name}. Change some settings, then open Compare.`);
  }
  function loadVersion(version: Version) {
    const { palette } = version.settings;
    setSaved((s) => ({ ...s, settings: version.settings, palettes: { ...s.palettes, [palette.id]: palette } }));
    setNotice(`Now using the settings from ${version.name}.`);
  }

  // Exports always describe the finished result on screen, never settings still being processed.
  const title = built?.image.name ?? '';
  const file = baseName(title);
  const picture = (withLines = lines, scale?: number) =>
    pictureCanvas(built!.grid, built!.settings.piece, { lines: withLines, lineColor }, scale);
  const documentInput = (): DocumentInput => ({
    title,
    grid: built!.grid,
    parts: parts!,
    settings: built!.settings,
    picture: picture(true, 8).toDataURL('image/png'),
  });
  const size = built && builtSize(built.grid, built.settings);
  const ready = built !== null && parts !== null;

  return (
    <div className="app">
      <header className="top">
        <img src="./favicon.svg" alt="" width="28" height="28" />
        <h1>Lego Pictures</h1>
        <FileButton accept="image/*" className="primary" onFile={openFile}>
          <Icon name="upload" /> Upload photo
        </FileButton>
        <button type="button" className="quiet square" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
        </button>
      </header>

      <nav className="tabs" aria-label="Views">
        {(Object.keys(TABS) as Tab[]).map((key) => (
          <button key={key} type="button" aria-current={tab === key ? 'page' : undefined} onClick={() => setTab(key)}>
            {TABS[key]}
          </button>
        ))}
      </nav>

      <main className={`view view-${tab}`}>
        <div className="toolbar">
          {(tab === 'preview' || tab === 'compare') && <Toggle label="Brick lines" checked={lines} onChange={(v) => update({ lines: v })} />}
          {tab === 'preview' && (
            <>
              <div className="zoom">
                <button type="button" className="quiet square" aria-label="Zoom out" disabled={zoom === 0} onClick={() => setZoom(zoom - 1)}><Icon name="minus" /></button>
                <button type="button" className="quiet square" aria-label="Zoom in" disabled={zoom === ZOOMS.length - 1} onClick={() => setZoom(zoom + 1)}><Icon name="plus" /></button>
              </div>
              <span className="spacer" />
              <button type="button" onClick={saveVersion}><Icon name="save" /> <span className="wide">Save version</span><span className="narrow">Save</span></button>
              <button type="button" disabled={!ready} onClick={() => downloadCanvas(`${file}-bricks${lines ? '' : '-no-lines'}.png`, picture())}><Icon name="download" /> PNG</button>
              <button type="button" disabled={!ready} onClick={() => printHtml(`${file}-bricks`, pictureDocument({ ...documentInput(), picture: picture().toDataURL('image/png') }))}><Icon name="print" /> Print</button>
            </>
          )}
          {tab === 'build' && (
            <>
              <span className="spacer" />
              <button type="button" disabled={!ready} onClick={() => download(`${file}-instructions.html`, standaloneHtml(`${file}-instructions`, instructionsDocument(documentInput())), 'text/html')}><Icon name="download" /> HTML</button>
              <button type="button" disabled={!ready} onClick={() => download(`${file}-instructions.txt`, textReport(built!.grid, parts!, built!.settings, title))}><Icon name="download" /> Text</button>
              <button type="button" disabled={!ready} onClick={() => printHtml(`${file}-instructions`, instructionsDocument(documentInput()))}><Icon name="print" /> Print</button>
            </>
          )}
          {tab === 'parts' && (
            <>
              <span className="spacer" />
              <button type="button" disabled={!ready} onClick={() => download(`${file}-parts.csv`, partsCsv(parts!, built!.settings), 'text/csv')}><Icon name="download" /> CSV</button>
              <button type="button" disabled={!ready} onClick={() => printHtml(`${file}-parts`, partsDocument(documentInput()))}><Icon name="print" /> Print</button>
            </>
          )}
        </div>

        {imageError && <p className="error" role="alert">{imageError}</p>}
        {error && <p className="error" role="alert">{error}</p>}

        {tab === 'preview' && (
          <div className="stage" aria-busy={busy}>
            {built && <BrickCanvas built={built} label={`${title} built from bricks`} zoom={ZOOMS[zoom]} lines={lines} lineColor={lineColor} />}
          </div>
        )}
        {tab === 'compare' && image && (
          <Compare image={image} settings={settings} versions={versions} lines={lines} lineColor={lineColor} onSave={saveVersion} onVersions={(v) => update({ versions: v })} onLoad={loadVersion} />
        )}
        {tab === 'build' && ready && <BuildSteps key={built.image.id} built={built} parts={parts} lineColor={lineColor} />}
        {tab === 'parts' && ready && <PartsList parts={parts} settings={built.settings} />}

        {tab !== 'compare' && (
          <p className="stats" aria-live="polite">
            {ready && size ? (
              <>
                <span>{built.grid.width} × {built.grid.height}</span>
                <span className={saved.unit === 'in' ? 'other-unit' : ''}>{size.metric}</span>
                <span className={saved.unit === 'in' ? '' : 'other-unit'}>{size.imperial}</span>
                <span>{parts.total.toLocaleString()} pieces</span>
                <span>{parts.colors.length} colors</span>
              </>
            ) : error || imageError ? null : 'Building your picture…'}
          </p>
        )}
      </main>

      <aside className={tab === 'preview' || tab === 'compare' ? 'settings' : 'settings desktop-only'} aria-label="Settings">
        <Controls image={image} saved={saved} usage={usage} onChange={change} onSaved={update} onPalette={usePalette} onDeletePalette={deletePalette} />
        <footer>
          Photos stay on your device. LEGO® is a trademark of the LEGO Group, which does not sponsor or endorse this site.
        </footer>
      </aside>

      {notice && <div className="notice" role="status">{notice}</div>}
      {dragging && <div className="drop">Drop a photo to use it</div>}
    </div>
  );
}
