// Route finding for tests: which way to walk from anywhere to one place, around trees, rocks and water.
import { PLAYER } from '../src/data/tuning';
import type { GameMap, Point } from '../src/sim/map';

const CELL = 12;

const known = new WeakMap<GameMap, Uint8Array>();

/** With a limit, only looks that many cells away from the goal. */
export function flowTo(map: GameMap, goal: Point, limit = Infinity) {
  const w = Math.ceil(map.w / CELL);
  const h = Math.ceil(map.h / CELL);
  const steps = new Int32Array(w * h).fill(-1);
  let blocked = known.get(map)!;
  if (!blocked) {
    known.set(map, (blocked = new Uint8Array(w * h)));
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) if (!map.free((x + 0.5) * CELL, (y + 0.5) * CELL, PLAYER.radius + 1)) blocked[y * w + x] = 1;
    }
  }
  const index = (x: number, y: number) => Math.floor(y / CELL) * w + Math.floor(x / CELL);
  const queue = new Int32Array(w * h + 1);
  let end = 1;
  queue[0] = index(goal.x, goal.y);
  steps[queue[0]] = 0;
  for (let i = 0; i < end; i++) {
    const at = queue[i];
    if (steps[at] >= limit) break;
    const x = at % w;
    // Maps are large and this runs often, so nothing is allocated in here.
    for (let side = 0; side < 4; side++) {
      if ((side === 0 && x === 0) || (side === 1 && x === w - 1)) continue;
      const next = side === 0 ? at - 1 : side === 1 ? at + 1 : side === 2 ? at - w : at + w;
      if (next < 0 || next >= w * h || steps[next] >= 0 || blocked[next]) continue;
      steps[next] = steps[at] + 1;
      queue[end++] = next;
    }
  }
  const nearby = (x: number, y: number) => {
    const cx = Math.floor(x / CELL);
    const cy = Math.floor(y / CELL);
    let best = -1;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (cx + dx < 0 || cy + dy < 0 || cx + dx >= w || cy + dy >= h) continue;
        const i = (cy + dy) * w + cx + dx;
        // Never cut the corner of something solid.
        if (dx && dy && !blocked[cy * w + cx] && (blocked[cy * w + cx + dx] || blocked[(cy + dy) * w + cx])) continue;
        if (steps[i] >= 0 && (best < 0 || steps[i] < steps[best])) best = i;
      }
    }
    return best;
  };
  return {
    reach: (x: number, y: number) => nearby(x, y) >= 0,
    /** Steps left to the goal. */
    left: (x: number, y: number) => steps[nearby(x, y)] ?? Infinity,
    /** Angle to walk next, or null when there is no way. */
    next(x: number, y: number): number | null {
      const i = nearby(x, y);
      if (i < 0) return null;
      return Math.atan2((Math.floor(i / w) + 0.5) * CELL - y, ((i % w) + 0.5) * CELL - x);
    },
  };
}
