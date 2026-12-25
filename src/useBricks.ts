import { useEffect, useRef, useState } from 'react';
import type { BrickGrid } from './core/grid';
import type { Settings } from './core/settings';
import type { SourceImage } from './image';
import type { WorkerRequest, WorkerResponse } from './worker';

const CACHE_SIZE = 12;

/** Runs conversions in one background worker, so the page stays responsive. */
class Engine {
  private worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  private waiting = new Map<number, { resolve: (grid: BrickGrid) => void; reject: (e: Error) => void }>();
  private cache = new Map<string, Promise<BrickGrid>>();
  private imageId = 0;
  private nextId = 1;

  constructor() {
    this.worker.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
      const waiter = this.waiting.get(data.id);
      this.waiting.delete(data.id);
      if ('grid' in data) waiter?.resolve(data.grid);
      else waiter?.reject(new Error(data.error));
    };
    this.worker.onerror = () => {
      for (const { reject } of this.waiting.values()) reject(new Error('Something went wrong while converting. Reload the page to try again.'));
      this.waiting.clear();
      this.cache.clear();
    };
  }

  build(image: SourceImage, settings: Settings): Promise<BrickGrid> {
    if (image.id !== this.imageId) {
      this.imageId = image.id;
      this.cache.clear();
      this.send({ image: image.grid });
    }
    const key = JSON.stringify(settings);
    let result = this.cache.get(key);
    if (!result) {
      const id = this.nextId++;
      result = new Promise<BrickGrid>((resolve, reject) => this.waiting.set(id, { resolve, reject }));
      this.send({ id, settings });
      result.catch(() => this.cache.delete(key));
      if (this.cache.size >= CACHE_SIZE) this.cache.delete(this.cache.keys().next().value!);
    }
    // Re-insert, so the least recently used entry is always first.
    this.cache.delete(key);
    this.cache.set(key, result);
    return result;
  }

  private send(request: WorkerRequest) {
    this.worker.postMessage(request);
  }
}

let engine: Engine | undefined;
let nextBuiltId = 1;

/** A finished conversion, together with exactly what it was made from. */
export interface Built {
  /** Different for every conversion. */
  id: number;
  image: SourceImage;
  settings: Settings;
  grid: BrickGrid;
}

/**
 * Keeps a conversion up to date. While one runs, further changes collapse into a single follow-up,
 * so dragging a slider never builds a backlog. The previous result stays available meanwhile.
 */
export function useBricks(image: SourceImage | null, settings: Settings | null) {
  const [built, setBuilt] = useState<Built | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const wanted = useRef<{ image: SourceImage; settings: Settings } | null>(null);
  const running = useRef(false);

  useEffect(() => {
    wanted.current = image && settings ? { image, settings } : null;
    async function run() {
      if (running.current) return;
      running.current = true;
      setBusy(true);
      while (wanted.current) {
        const job = wanted.current;
        try {
          const grid = await (engine ??= new Engine()).build(job.image, job.settings);
          setBuilt({ ...job, grid, id: nextBuiltId++ });
          setError(null);
        } catch (e) {
          setError((e as Error).message);
        }
        if (wanted.current === job) break;
      }
      running.current = false;
      setBusy(false);
    }
    if (wanted.current) void run();
  }, [image, settings]);

  return { built: image && settings ? built : null, error, busy };
}
