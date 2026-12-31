// Paints ground away from the main thread, so walking into new land never stutters.
import { arenaMap, openGround, type GameMap } from '../sim/map';
import { CHUNK, paintChunk } from './ground';

let map: GameMap;
let index = -1;

self.onmessage = (e: MessageEvent<{ land?: number; cx?: number; cy?: number }>) => {
  const { land, cx, cy } = e.data;
  // The land is always generated the same way, so the worker can simply build its own copy.
  if (land !== undefined) {
    if (land === index) return;
    index = land;
    map = land < 0 ? arenaMap() : openGround(land);
  }
  if (cx === undefined || cy === undefined) return;
  const pix = paintChunk(map, cx * CHUNK, cy * CHUNK);
  (self as unknown as Worker).postMessage({ land: index, cx, cy, size: pix.w, data: pix.d.buffer }, [pix.d.buffer]);
};
