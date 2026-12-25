import { useEffect, useRef, useState } from 'react';
import { type RenderOptions, drawBricks, pictureAspect } from '../render';
import type { Built } from '../useBricks';

interface Props extends RenderOptions {
  built: Built;
  label: string;
  /** 1 fits the available space. */
  zoom?: number;
}

/** Draws at the exact device-pixel size it's shown, so brick lines stay crisp and even. */
export function BrickCanvas({ built, label, zoom = 1, lines, lineColor, currentRow }: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setBox({ width, height });
    });
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, []);

  const { grid, settings } = built;
  const aspect = pictureAspect(grid, settings.piece);
  const width = Math.floor(Math.min(box.width, box.height * aspect) * zoom);

  useEffect(() => {
    if (width > 0) drawBricks(canvas.current!, grid, settings.piece, width * devicePixelRatio, { lines, lineColor, currentRow });
  }, [grid, settings.piece, width, lines, lineColor, currentRow]);

  return (
    <div className="canvas-frame" ref={frame}>
      <div className="canvas-scroll" tabIndex={zoom > 1 ? 0 : undefined} role={zoom > 1 ? 'group' : undefined} aria-label={zoom > 1 ? 'Zoomed picture, scrollable' : undefined}>
        <canvas ref={canvas} role="img" aria-label={label} style={{ width, height: width / aspect }} />
      </div>
    </div>
  );
}
