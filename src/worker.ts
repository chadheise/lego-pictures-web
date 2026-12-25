import type { BrickGrid, ColorGrid } from './core/grid';
import { buildBricks } from './core/pipeline';
import type { Settings } from './core/settings';

export type WorkerRequest = { image: ColorGrid } | { id: number; settings: Settings };
export type WorkerResponse = { id: number; grid: BrickGrid } | { id: number; error: string };

let image: ColorGrid | undefined;

self.onmessage = ({ data }: MessageEvent<WorkerRequest>) => {
  if ('image' in data) {
    image = data.image;
    return;
  }
  let response: WorkerResponse;
  try {
    response = { id: data.id, grid: buildBricks(image!, data.settings) };
  } catch (error) {
    response = { id: data.id, error: error instanceof Error ? error.message : String(error) };
  }
  self.postMessage(response);
};
