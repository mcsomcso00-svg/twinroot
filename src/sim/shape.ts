// The bones of each land. Every element is built in its own way, so that no two lands can be walked alike:
// tree rings, a maze on the sea floor, dunes and a city, islands in the sky, plates on lava, and caves.
// Everything is first decided on a coarse grid and then turned into distances, which walls, holes and paint all share.
import { atan2, cos, hypot, sin } from './exact';
import { Near } from './near';
import { hash, noise, rng } from './noise';
import type { Bridge, FluidKind, Point } from './map';

export type Style = 'plains' | 'rings' | 'maze' | 'city' | 'islands' | 'plates' | 'caves' | 'gears' | 'market' | 'spiral';
/** Ground that moves whoever stands on it: a current along its direction, quicksand towards its middle. */
export interface Flow extends Point { kind: 'current' | 'quicksand'; r: number; dir: number }

export interface ShapePlan {
  style: Style; w: number; h: number; seed: number;
  /** Places that need open ground around them. */
  places: (Point & { r: number })[];
  /** Ways that have to exist, as they were sketched. */
  roads: Point[][];
  rivers: { kind: FluidKind; width: number; points: Point[] }[];
  lakes: [number, number, number][];
  fluidAt(p: Point): FluidKind;
}
export interface Shape {
  /** Sketched ways after they have been led along the open ground. */
  roads: Point[][];
  bridges: Bridge[];
  flows: Flow[];
  /** Distance to the next solid mass. Below 0 is inside it. */
  solid(x: number, y: number): number;
  /** Distance to the next hole or lake. Below 0 is inside it. */
  hole(x: number, y: number): number;
  roadGap(p: Point): number;
  /** Circles that together fill everything nobody can walk on. */
  fill: { x: number; y: number; r: number; hole: boolean }[];
  /** Where pieces of wall stand. */
  rim: Point[];
}

const TAU = Math.PI * 2;
/** Side of one square of the grid. */
export const CELL = 16;
const OPEN = 0;
const SOLID = 1;
const HOLE = 2;
/** Half the width of a bridge. */
export const DECK = 20;
const gap = (a: Point, b: Point) => hypot(a.x - b.x, a.y - b.y);

function segmentGap(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
}

/**
 * Distance from every square to the nearest marked one, in squares. Two sweeps with the steps of a knight and a king:
 * never more than two in a hundred off, and always a little too short rather than too long.
 */
function distances(marked: Uint8Array, w: number, h: number): Float32Array {
  const FAR = 1e6;
  const out = new Float32Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = marked[i] ? 0 : FAR;
  const A = 0.98;
  const B = 1.386;
  const C = 2.191;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? FAR : out[y * w + x]);
  for (let pass = 0; pass < 2; pass++) {
    const d = pass ? 1 : -1;
    for (let n = 0; n < h; n++) {
      const y = pass ? h - 1 - n : n;
      const calm = y > 1 && y < h - 2;
      for (let m = 0; m < w; m++) {
        const x = pass ? w - 1 - m : m;
        const i = y * w + x;
        let v = out[i];
        if (v === 0) continue;
        if (calm && x > 1 && x < w - 2) {
          const near = i + d * w;
          const next = near + d * w;
          let t = out[i + d] + A; if (t < v) v = t;
          t = out[near] + A; if (t < v) v = t;
          t = out[near - 1] + B; if (t < v) v = t;
          t = out[near + 1] + B; if (t < v) v = t;
          t = out[near - 2] + C; if (t < v) v = t;
          t = out[near + 2] + C; if (t < v) v = t;
          t = out[next - 1] + C; if (t < v) v = t;
          t = out[next + 1] + C; if (t < v) v = t;
        } else v = Math.min(v, at(x + d, y) + A, at(x, y + d) + A, at(x - 1, y + d) + B, at(x + 1, y + d) + B, at(x - 2, y + d) + C, at(x + 2, y + d) + C, at(x - 1, y + 2 * d) + C, at(x + 1, y + 2 * d) + C);
        out[i] = v;
      }
    }
  }
  return out;
}

export function shapeLand(plan: ShapePlan): Shape {
  const { style, seed, places } = plan;
  const W = Math.ceil(plan.w / CELL);
  const H = Math.ceil(plan.h / CELL);
  const rand = rng(seed + 77);
  const grid = new Uint8Array(W * H);
  const mid = (i: number): Point => ({ x: ((i % W) + 0.5) * CELL, y: (Math.floor(i / W) + 0.5) * CELL });
  const index = (p: Point) => Math.max(0, Math.min(H - 1, Math.floor(p.y / CELL))) * W + Math.max(0, Math.min(W - 1, Math.floor(p.x / CELL)));
  const paint = (what: number, at: (p: Point, i: number) => boolean) => { for (let i = 0; i < grid.length; i++) if (at(mid(i), i)) grid[i] = what; };
  const disc = (p: Point, r: number, what = OPEN) => {
    for (let y = Math.max(0, Math.floor((p.y - r) / CELL)); y <= Math.min(H - 1, (p.y + r) / CELL); y++) {
      for (let x = Math.max(0, Math.floor((p.x - r) / CELL)); x <= Math.min(W - 1, (p.x + r) / CELL); x++) {
        if (hypot((x + 0.5) * CELL - p.x, (y + 0.5) * CELL - p.y) < r) grid[y * W + x] = what;
      }
    }
  };
  const strip = (a: Point, b: Point, r: number, what = OPEN) => {
    const n = Math.max(1, Math.ceil(gap(a, b) / (CELL * 0.7)));
    for (let k = 0; k <= n; k++) disc({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n }, r, what);
  };
  const box = (x: number, y: number, w: number, h: number, what: number) => {
    for (let j = Math.max(0, Math.round(y / CELL)); j < Math.min(H, Math.round((y + h) / CELL)); j++) for (let i = Math.max(0, Math.round(x / CELL)); i < Math.min(W, Math.round((x + w) / CELL)); i++) grid[j * W + i] = what;
  };
  const away = (p: Point, extra: number) => places.every((s) => gap(s, p) > s.r + extra);
  const flows: Flow[] = [];
  const spans: [Point, Point][] = [];
  const edge = (p: Point) => Math.min(p.x, p.y, plan.w - p.x, plan.h - p.y);

  /** Which islands get a bridge: enough to reach every one, and some more so there is a choice. */
  const linkIsles = (isles: { x: number; y: number; r: number }[]): [Point, Point][] => {
    const pairsOf: { a: (typeof isles)[number]; b: (typeof isles)[number]; far: number }[] = [];
    isles.forEach((a, i) => { for (let k = i + 1; k < isles.length; k++) { const b = isles[k]; const far = gap(a, b) - a.r - b.r; if (far < 520) pairsOf.push({ a, b, far }); } });
    pairsOf.sort((a, b) => a.far - b.far);
    const group = new Map(isles.map((s, i) => [s, i]));
    const linked: [Point, Point][] = [];
    for (const { a, b, far } of pairsOf) {
      const [ga, gb] = [group.get(a)!, group.get(b)!];
      if (ga === gb && far >= 190) continue;
      const close = (p: Point) => Math.abs(p.x - a.x) < 1500 && Math.abs(p.y - a.y) < 1500;
      const free = !linked.some(([p, q]) => close(p) && crosses(a, b, p, q)) && isles.every((s) => s === a || s === b || !close(s) || segmentGap(s, a, b) > s.r * 0.9);
      if (ga === gb ? !(free && rand() < 0.36) : !free && far < 400) continue;
      linked.push([a, b]);
      if (ga !== gb) for (const [s, g] of group) if (g === gb) group.set(s, ga);
    }
    return linked;
  };

  // ---- one way of building for each land ----

  if (style === 'rings') {
    // The inside of a trunk: halls that bend around the heart, one for every hundred years.
    const c = { x: plan.w * 0.5, y: plan.h * 0.5 };
    const flat = plan.w / plan.h;
    const bend = noise(seed + 1, 520);
    const HALL = 292;
    const across = (p: Point) => hypot((p.x - c.x) / flat, p.y - c.y) + (bend(p.x, p.y) - 0.5) * 150;
    const outer = plan.h * 0.56;
    const out = new Float32Array(W * H);
    for (let i = 0; i < out.length; i++) out[i] = across(mid(i));
    paint(SOLID, (_, i) => out[i] > outer);
    for (let ring = 1; ring * HALL < outer; ring++) {
      const doors = Array.from({ length: 2 + Math.floor(ring * 0.9) }, () => rand() * TAU);
      const wet = ring % 4 === 3;
      for (let i = 0; i < out.length; i++) {
        const d = Math.abs(out[i] - ring * HALL);
        if (d > (wet ? 38 : 15)) continue;
        const p = mid(i);
        const a = atan2((p.y - c.y) * flat, p.x - c.x);
        if (wet || !doors.some((t) => Math.abs(atan2(sin(a - t), cos(a - t))) * ring * HALL < 58)) grid[i] = wet ? HOLE : SOLID;
      }
      // Cracks run outward and part the halls into rooms.
      for (let k = 0; k < 2 + ring; k++) {
        const t = rand() * TAU;
        const door = 60 + rand() * (HALL - 120);
        const split = rand() < 0.3;
        for (let d = 16; d < HALL; d += 8) {
          if (Math.abs(d - door) < 48 && !split) continue;
          const far = ring * HALL + d;
          if (split && d > HALL * 0.55) continue;
          disc({ x: c.x + cos(t) * far * flat, y: c.y + sin(t) * far }, 15, SOLID);
        }
      }
    }
  } else if (style === 'maze') {
    const size = 264;
    const thick = 34;
    const nx = Math.floor(plan.w / size);
    const ny = Math.floor(plan.h / size);
    const [ox, oy] = [(plan.w - nx * size) / 2, (plan.h - ny * size) / 2];
    // right[c] and down[c] tell whether the way out of a square is open.
    const right = new Uint8Array(nx * ny);
    const down = new Uint8Array(nx * ny);
    const seen = new Uint8Array(nx * ny);
    const stack = [0];
    seen[0] = 1;
    while (stack.length) {
      const at = stack[stack.length - 1];
      const [x, y] = [at % nx, Math.floor(at / nx)];
      const next = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).filter(([dx, dy]) => x + dx >= 0 && y + dy >= 0 && x + dx < nx && y + dy < ny && !seen[(y + dy) * nx + x + dx]);
      if (!next.length) { stack.pop(); continue; }
      const [dx, dy] = next[Math.floor(rand() * next.length)];
      const to = (y + dy) * nx + x + dx;
      if (dx) right[Math.min(at, to)] = 1; else down[Math.min(at, to)] = 1;
      seen[to] = 1;
      stack.push(to);
    }
    // A maze with only one way through is no fun with friends: some walls fall, and some are trenches to look across.
    const sort = (open: number) => (open || rand() < 0.2 ? OPEN : rand() < 0.22 ? HOLE : SOLID);
    paint(SOLID, (p) => edge(p) < Math.min(ox, oy) + thick);
    for (let y = 0; y < ny; y++) {
      for (let x = 0; x < nx; x++) {
        const [px, py] = [ox + x * size, oy + y * size];
        if (x + 1 < nx) { const s = sort(right[y * nx + x]); if (s) box(px + size - thick, py - thick, thick * 2, size + thick * 2, s); }
        if (y + 1 < ny) { const s = sort(down[y * nx + x]); if (s) box(px - thick, py + size - thick, size + thick * 2, thick * 2, s); }
      }
    }
    // Large chambers here and there, with a pillar of coral in some.
    for (let k = 0; k < 26; k++) {
      const p = { x: ox + size * (1 + Math.floor(rand() * (nx - 2)) + 0.5), y: oy + size * (1 + Math.floor(rand() * (ny - 2)) + 0.5) };
      disc(p, 176 + rand() * 80);
      if (k % 3 === 0) disc(p, 46, k % 2 ? HOLE : SOLID);
    }
    // Round off the corners, so that it looks grown and not built.
    const lump = noise(seed + 2, 62);
    const old = grid.slice();
    for (let i = 0; i < grid.length; i++) {
      const p = mid(i);
      const from = index({ x: p.x + (lump(p.x, p.y) - 0.5) * 74, y: p.y + (lump(p.y + 500, p.x) - 0.5) * 74 });
      grid[i] = edge(p) < 40 ? SOLID : old[from];
    }
    for (let k = 0; k < 900 && flows.length < 46; k++) {
      const x = 1 + Math.floor(rand() * (nx - 2));
      const y = 1 + Math.floor(rand() * (ny - 2));
      const flat = !!right[y * nx + x];
      if (!flat && !down[y * nx + x]) continue;
      const p = { x: ox + (x + 0.5) * size, y: oy + (y + 0.5) * size };
      if (!away(p, 160) || flows.some((f) => gap(f, p) < size * 1.6)) continue;
      const dir = (flat ? 0 : Math.PI / 2) + (rand() < 0.5 ? Math.PI : 0);
      for (const s of [0, 1, 2]) flows.push({ x: p.x + cos(dir) * s * 86, y: p.y + sin(dir) * s * 86, r: 58, dir, kind: 'current' });
    }
  } else if (style === 'city') {
    // West: dunes, all bent by the same wind. East: streets and roofless houses.
    const wall = plan.w * 0.5;
    const drift = noise(seed + 1, 700);
    const border = (y: number) => wall + (drift(0, y) - 0.5) * 520;
    for (let k = 0; k < 900; k++) {
      const p = { x: rand() * wall * 1.1, y: 120 + rand() * (plan.h - 240) };
      if (p.x > border(p.y) - 170 || !away(p, 110)) continue;
      const r = 90 + rand() * 170;
      if (spans.some(([q]) => Math.abs(q.x - p.x) < 330 && Math.abs(q.y - p.y) < 210)) continue;
      spans.push([p, p]);
      for (let a = -1.15; a <= 1.15; a += 0.04) disc({ x: p.x + cos(a) * r, y: p.y + sin(a) * r * 0.85 }, 11 + 15 * cos(a * 1.3), SOLID);
      if (k % 3 === 0 && away(p, 160)) flows.push({ x: p.x - 20, y: p.y, r: Math.min(80, r * 0.5), dir: 0, kind: 'quicksand' });
    }
    spans.length = 0;
    const street = 112;
    let row = 0;
    for (let y = 110; y < plan.h - 200; row++) {
      const tall = 208 + Math.floor(hash(row, 1, seed) * 3) * 48;
      let col = 0;
      for (let x = Math.round(wall - 300); x < plan.w - 160; col++) {
        const wide = 224 + Math.floor(hash(row, col + 9, seed) * 4) * 64;
        const c = { x: x + wide / 2, y: y + tall / 2 };
        const kind = hash(col, row, seed + 3);
        if (x > border(c.y) + 60 && x + wide < plan.w - 70 && y + tall < plan.h - 70 && kind > 0.12) {
          if (kind > 0.9) box(x + 40, y + 40, wide - 80, tall - 80, HOLE);
          else {
            box(x, y, wide, tall, SOLID);
            box(x + 16, y + 16, wide - 32, tall - 32, OPEN);
            // A wall inside, with a door, and doors to two streets.
            if (wide > 300) { box(c.x - 8, y, 16, tall, SOLID); box(c.x - 8, y + tall * 0.3, 16, 80, OPEN); }
            const doors = [[c.x - wide * 0.27, y - 8], [c.x + wide * 0.2, y + tall - 24], [x - 8, c.y - 20], [x + wide - 24, c.y - 10]];
            const first = Math.floor(hash(col, row, seed + 4) * 4);
            for (const n of [first, (first + 1 + Math.floor(hash(col, row, seed + 5) * 2)) % 4]) box(doors[n][0], doors[n][1], n < 2 ? 80 : 32, n < 2 ? 32 : 80, OPEN);
            // Part of it has fallen down.
            if (kind < 0.5) disc({ x: x + (hash(col, row, seed + 6) < 0.5 ? 0 : wide), y: y + (hash(col, row, seed + 7) < 0.5 ? 0 : tall) }, 60 + kind * 90);
          }
        }
        x += wide + street;
      }
      y += tall + street;
    }
  } else if (style === 'islands') {
    const isles = places.map((p) => ({ x: p.x, y: p.y, r: p.r + 74 }));
    // The largest one is less than this from its middle to its shore, with the gap to the next.
    const AROUND = 460;
    const around = new Near<(typeof isles)[number]>(AROUND);
    for (const s of isles) around.add(s, AROUND);
    for (let k = 0; k < 5200; k++) {
      const p = { x: 200 + rand() * (plan.w - 400), y: 200 + rand() * (plan.h - 400), r: k < 900 ? 210 + rand() * 170 : 105 + rand() * 90 };
      if (!isles.slice(0, places.length).every((q) => gap(p, q) > p.r + q.r + 62) || !around.at(p).every((q) => gap(p, q) > p.r + q.r + 62)) continue;
      isles.push(p);
      around.add(p, p.r + AROUND);
    }
    const ragged = noise(seed + 1, 130);
    paint(HOLE, () => true);
    for (const s of isles) {
      const lean = rand() * TAU;
      const far = s.r * 1.25;
      for (let y = Math.max(0, Math.floor((s.y - far) / CELL)); y <= Math.min(H - 1, (s.y + far) / CELL); y++) for (let x = Math.max(0, Math.floor((s.x - far) / CELL)); x <= Math.min(W - 1, (s.x + far) / CELL); x++) {
        const p = mid(y * W + x);
        const d = gap(p, s);
        if (d > far) continue;
        const a = atan2(p.y - s.y, p.x - s.x);
        if (d < s.r * (1 + cos((a - lean) * 2) * 0.1) + (ragged(p.x, p.y) - 0.62) * 90) grid[y * W + x] = OPEN;
      }
    }
    for (const s of places) disc(s, s.r + 10);
    // Bridges of light: enough to reach every island, and some more so there is a choice.
    spans.push(...linkIsles(isles));
  } else if (style === 'plates') {
    // Cooled rock floats on what is below. The mountain in the middle is still awake.
    const size = 430;
    const seeds: Point[] = [];
    for (let y = -1; y <= plan.h / size + 1; y++) for (let x = -1; x <= plan.w / size + 1; x++) seeds.push({ x: (x + 0.12 + hash(x, y, seed) * 0.76) * size, y: (y + 0.12 + hash(x, y, seed + 1) * 0.76) * size });
    const cols = Math.floor(plan.w / size + 1) + 2;
    const crack = noise(seed + 2, 90);
    paint(HOLE, (p) => {
      const q = { x: p.x + (crack(p.x, p.y) - 0.5) * 90, y: p.y + (crack(p.y + 900, p.x) - 0.5) * 90 };
      const [cx, cy] = [Math.floor(q.x / size) + 1, Math.floor(q.y / size) + 1];
      let [a, b, na, nb] = [1e9, 1e9, 0, 0];
      for (let j = cy - 1; j <= cy + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) {
        const n = j * cols + i;
        if (i < 0 || i >= cols || !seeds[n]) continue;
        const d = gap(q, seeds[n]);
        if (d < a) { b = a; nb = na; a = d; na = n; } else if (d < b) { b = d; nb = n; }
      }
      const [lo, hi] = [Math.min(na, nb), Math.max(na, nb)];
      const width = 20 + hash(lo, hi, seed + 3) * 52;
      // Between some plates the rock has never broken.
      if (hash(lo, hi, seed + 4) < 0.34) return false;
      return b - a < width;
    });
    const peak = { x: plan.w * 0.5, y: plan.h * 0.46 };
    const ridge = noise(seed + 5, 150);
    // Walls of rock run down the mountain like the folds of a cloak.
    paint(SOLID, (p) => {
      const d = gap(p, peak);
      if (d > 1250 || d < 330) return false;
      const a = atan2(p.y - peak.y, p.x - peak.x) + d * 0.00085 + (ridge(p.x, p.y) - 0.5) * 0.24;
      const fold = Math.abs(sin(a * 4.5));
      return fold * d < 46 && ridge(p.y, p.x) > 0.34;
    });
    paint(SOLID, (p) => { const d = gap(p, peak) + (ridge(p.x, p.y) - 0.5) * 120; return d > 262 && d < 330; });
    disc(peak, 232);
    disc(peak, 176, HOLE);
    // Two ways up to the crater.
    for (const a of [0.5, 0.5 + Math.PI]) strip({ x: peak.x + cos(a) * 200, y: peak.y + sin(a) * 200 }, { x: peak.x + cos(a) * 420, y: peak.y + sin(a) * 420 }, 50);
    for (let k = 0; k < 240; k++) {
      const p = { x: rand() * plan.w, y: rand() * plan.h };
      if (gap(p, peak) > 1300 && away(p, 150)) { const r = 34 + rand() * 60; for (let i = 0; i < 4; i++) disc({ x: p.x + (rand() - 0.5) * r * 2, y: p.y + (rand() - 0.5) * r }, r * (0.45 + rand() * 0.4), SOLID); }
    }
  } else if (style === 'caves') {
    // Every square looks at its neighbours a few times: what is left are caves.
    const step = 3;
    const [cw, ch] = [Math.ceil(W / step), Math.ceil(H / step)];
    const wide = noise(seed + 1, 640);
    let rock = Uint8Array.from({ length: cw * ch }, (_, i) => { const p = { x: (i % cw) * step * CELL, y: Math.floor(i / cw) * step * CELL }; return rand() < 0.42 + wide(p.x, p.y) * 0.2 ? 1 : 0; });
    for (let round = 0; round < 6; round++) {
      rock = rock.map((_, i) => {
        const [x, y] = [i % cw, Math.floor(i / cw)];
        let n = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) n += x + dx < 0 || y + dy < 0 || x + dx >= cw || y + dy >= ch ? 1 : rock[(y + dy) * cw + x + dx];
        return n >= 5 ? 1 : 0;
      });
    }
    const lump = noise(seed + 2, 70);
    paint(SOLID, (p) => {
      const q = { x: p.x + (lump(p.x, p.y) - 0.5) * 80, y: p.y + (lump(p.y + 300, p.x) - 0.5) * 80 };
      const i = Math.min(ch - 1, Math.max(0, Math.floor(q.y / CELL / step))) * cw + Math.min(cw - 1, Math.max(0, Math.floor(q.x / CELL / step)));
      return edge(p) < 50 || rock[i] === 1;
    });
  } else if (style === 'gears') {
    // Wheels of brass hang over the works of a clock. The large ones have spokes, and some still turn.
    const isles = places.map((p) => ({ x: p.x, y: p.y, r: p.r + 60, wheel: 0 }));
    const AROUND = 700;
    const around = new Near<(typeof isles)[number]>(AROUND);
    for (const s of isles) around.add(s, AROUND);
    for (let k = 0; k < 6400; k++) {
      const p = { x: 180 + rand() * (plan.w - 360), y: 180 + rand() * (plan.h - 360), r: k < 1500 ? 310 + rand() * 210 : 110 + rand() * 90, wheel: 0 };
      if (!around.at(p).every((q) => gap(p, q) > p.r + q.r + 46)) continue;
      if (p.r > 300) p.wheel = 1 + Math.floor(rand() * 3);
      isles.push(p);
      around.add(p, AROUND);
    }
    paint(HOLE, () => true);
    for (const s of isles) {
      const teeth = Math.max(8, Math.round((s.r * TAU) / 104));
      const turn = rand() * TAU;
      const spokes = 5 + Math.floor(rand() * 3);
      const far = s.r + 30;
      for (let y = Math.max(0, Math.floor((s.y - far) / CELL)); y <= Math.min(H - 1, (s.y + far) / CELL); y++) for (let x = Math.max(0, Math.floor((s.x - far) / CELL)); x <= Math.min(W - 1, (s.x + far) / CELL); x++) {
        const p = mid(y * W + x);
        const d = gap(p, s);
        const a = atan2(p.y - s.y, p.x - s.x) + turn;
        if (d > s.r + (sin(a * teeth) > 0 ? 14 : -14)) continue;
        // Between the spokes one can look down.
        const cut = s.wheel === 1 && d > s.r * 0.4 && d < s.r * 0.72 && Math.abs(sin((a * spokes) / 2)) * d * (2 / spokes) > 40;
        grid[y * W + x] = cut ? HOLE : s.wheel && d < s.r * 0.13 ? SOLID : OPEN;
      }
      if (s.wheel !== 2 || flows.length > 130) continue;
      // This one turns, and takes along whoever stands on it.
      const way = rand() < 0.5 ? 1 : -1;
      const n = Math.floor((s.r * 0.62 * TAU) / 104);
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU; flows.push({ x: s.x + cos(a) * s.r * 0.62, y: s.y + sin(a) * s.r * 0.62, r: 58, dir: a + (way * Math.PI) / 2, kind: 'current' }); }
    }
    spans.push(...linkIsles(isles));
  } else if (style === 'market') {
    // Streets that somebody has dreamt: every corner is nearly a right angle, and the harbour runs through the middle.
    let row = 0;
    for (let y = 70; y < plan.h - 120; row++) {
      const tall = 128 + Math.floor(hash(row, 1, seed) * 4) * 32;
      let col = 0;
      for (let x = 40 + hash(row, 2, seed) * 200; x < plan.w - 60; col++) {
        const wide = 208 + Math.floor(hash(row, col + 9, seed) * 6) * 48;
        const kind = hash(col, row, seed + 3);
        if (kind > 0.93) box(x + 24, y + 16, wide - 48, tall - 32, HOLE);
        else if (kind > 0.2) {
          box(x, y, wide, tall, SOLID);
          // An alley right through, or a yard behind the shops.
          if (kind > 0.78) box(x + wide * 0.4, y, 56, tall, OPEN);
          else if (kind > 0.6 && wide > 300 && tall > 150) { box(x + 40, y + 36, wide - 80, tall - 72, OPEN); box(x + wide * 0.5 - 28, kind > 0.69 ? y : y + tall - 48, 56, 48, OPEN); }
        }
        x += wide + 80 + Math.floor(hash(row, col, seed + 5) * 3) * 16;
      }
      // Every third street is a wide one, with stalls down its middle.
      const broad = row % 3 === 1;
      if (broad) for (let x = 120; x < plan.w - 160; x += 152) if (hash(row, x, seed + 6) < 0.62) box(x, y + tall + 92, 80, 32, SOLID);
      y += tall + (broad ? 216 : 104);
    }
    const lean = noise(seed + 1, 560);
    const old = grid.slice();
    for (let i = 0; i < grid.length; i++) {
      const p = mid(i);
      const from = index({ x: p.x + (lean(p.x, p.y) - 0.5) * 420, y: p.y + (lean(p.y + 900, p.x) - 0.5) * 420 });
      grid[i] = edge(p) < 40 ? SOLID : old[from];
    }
    const tide = noise(seed + 2, 420);
    paint(HOLE, (p) => Math.abs(p.y - plan.h * 0.56 - sin((p.x / plan.w) * 5) * 260 - (tide(p.x, 0) - 0.5) * 420) < 96);
  } else if (style === 'spiral') {
    // Three arms of stardust turn into the middle. Nothing is between them but night.
    const c = { x: plan.w * 0.5, y: plan.h * 0.5 };
    const flat = plan.w / plan.h;
    const APART = 940;
    const twist = TAU / 3 / APART;
    const ragged = noise(seed + 1, 170);
    const lumps = noise(seed + 2, 120);
    /** How far it is to the middle of the nearest arm. */
    const off = (p: Point) => {
      const [dx, dy] = [(p.x - c.x) / flat, p.y - c.y];
      const d = hypot(dx, dy);
      const a = atan2(dy, dx) / twist + d;
      const n = a / APART;
      return Math.abs(n - Math.round(n)) * APART;
    };
    const near = new Float32Array(W * H);
    for (let i = 0; i < near.length; i++) near[i] = off(mid(i));
    paint(HOLE, () => true);
    paint(OPEN, (p, i) => edge(p) > 60 && near[i] < 178 + (ragged(p.x, p.y) - 0.5) * 190);
    paint(SOLID, (p, i) => grid[i] === OPEN && near[i] < 120 && lumps(p.x, p.y) > 0.71);
    for (let k = 0; k < 900; k++) {
      const p = { x: 120 + rand() * (plan.w - 240), y: 120 + rand() * (plan.h - 240) };
      const r = 60 + rand() * 70;
      if (off(p) > 270 + r && away(p, r)) disc(p, r);
    }
    // Shortcuts from one arm to the next.
    for (let k = 0; k < 400 && spans.length < 22; k++) {
      const a = rand() * TAU;
      const d = 620 + rand() * (plan.h * 0.5 - 900);
      const at = (e: number): Point => ({ x: c.x + cos(a) * e * flat, y: c.y + sin(a) * e });
      const home = d - (atan2(sin(a), cos(a)) / twist + d - Math.round((a / twist + d) / APART) * APART);
      const [p, q] = [at(home), at(home + APART)];
      if (off(p) > 30 || off(q) > 30 || edge(p) < 160 || edge(q) < 160 || spans.some(([s]) => gap(s, p) < 700)) continue;
      spans.push([p, q]);
    }
  }

  // ---- rivers, lakes and the places people go to ----

  if (style === 'rings' || style === 'city') {
    for (const r of plan.rivers) for (let i = 1; i < r.points.length; i++) strip(r.points[i - 1], r.points[i], r.width + 8, HOLE);
    for (const [x, y, r] of plan.lakes) if (away({ x, y }, r + 40)) disc({ x, y }, r, HOLE);
  }
  if (style === 'caves') {
    const pool = noise(seed + 4, 260);
    const depth = distances(grid, W, H);
    paint(HOLE, (p, i) => grid[i] === OPEN && depth[i] * CELL > 74 && pool(p.x, p.y) > 0.66);
  }
  const ragged = noise(seed + 6, 60);
  for (const s of places) {
    for (let y = Math.max(0, Math.floor((s.y - s.r * 1.2) / CELL)); y < Math.min(H, (s.y + s.r * 1.2) / CELL); y++) {
      for (let x = Math.max(0, Math.floor((s.x - s.r * 1.2) / CELL)); x < Math.min(W, (s.x + s.r * 1.2) / CELL); x++) {
        const p = mid(y * W + x);
        if (gap(p, s) < s.r + (ragged(p.x, p.y) - 0.35) * 40) grid[y * W + x] = OPEN;
      }
    }
  }

  // ---- bridges and ways ----

  const bridges: Bridge[] = [];
  const decks: [Point, Point][] = [];
  const deckAt = new Uint8Array(W * H);
  /** Which planks are anywhere near, by place. */
  const deckNet = new Map<number, [Point, Point][]>();
  const NET = 256;
  const planksBy = (x: number, y: number): readonly [Point, Point][] => deckNet.get(Math.floor(y / NET) * 65536 + Math.floor(x / NET)) ?? [];
  /** Lays planks across the hole between two points on firm ground. */
  const span = (a: Point, b: Point) => {
    const far = gap(a, b);
    const at = (t: number) => ({ x: a.x + ((b.x - a.x) * t) / far, y: a.y + ((b.y - a.y) * t) / far });
    let from = -1;
    for (let t = 0; t <= far; t += 4) {
      const hole = grid[index(at(t))] === HOLE;
      if (hole && from < 0) from = t;
      if ((hole && t + 4 <= far) || from < 0) continue;
      const [p, q] = [at(Math.max(0, from - 20)), at(Math.min(far, t + 20))];
      const len = Math.round(gap(p, q));
      bridges.push({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, angle: atan2(q.y - p.y, q.x - p.x), len });
      const planks: [Point, Point] = [p, q];
      decks.push(planks);
      for (let y = Math.floor((Math.min(p.y, q.y) - 210) / NET); y <= Math.floor((Math.max(p.y, q.y) + 210) / NET); y++) for (let x = Math.floor((Math.min(p.x, q.x) - 210) / NET); x <= Math.floor((Math.max(p.x, q.x) + 210) / NET); x++) {
        const list = deckNet.get(y * 65536 + x);
        if (list) list.push(planks); else deckNet.set(y * 65536 + x, [planks]);
      }
      for (let k = 0; k <= len; k += 6) {
        const c = index({ x: p.x + ((q.x - p.x) * k) / len, y: p.y + ((q.y - p.y) * k) / len });
        deckAt[c] = 1;
      }
      from = -1;
    }
  };
  for (const [a, b] of spans) span(a, b);

  // Ways are led along open ground on a grid twice as coarse. Breaking through costs a lot, so it happens rarely.
  const S = 2;
  const [rw, rh] = [Math.ceil(W / S), Math.ceil(H / S)];
  const used = new Uint8Array(rw * rh);
  const wander = noise(seed + 8, 150);
  const roadAt = new Uint8Array(W * H);
  const cost = (c: number) => {
    const [x, y] = [c % rw, Math.floor(c / rw)];
    let [solid, hole, deck] = [0, 0, 0];
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const n = Math.min(H - 1, y * S + j) * W + Math.min(W - 1, x * S + i);
      if (deckAt[n]) deck++;
      else if (grid[n] === SOLID) solid++;
      else if (grid[n] === HOLE) hole++;
    }
    const border = x < 3 || y < 3 || x > rw - 4 || y > rh - 4 ? 30 : 0;
    if (deck) return 0.7;
    return (used[c] ? 0.45 : 0.8 + wander(x * 32, y * 32) * 0.9) + (solid ? 5 + solid * 3 : 0) + (hole ? 5 + hole * 3 : 0) + border;
  };
  const costs = new Float32Array(rw * rh);
  /** Works out again what walking costs, everywhere or only around a new way. */
  const price = (line?: Point[]) => {
    if (!line) { for (let i = 0; i < costs.length; i++) costs[i] = cost(i); return; }
    for (const p of line) {
      const c = cellOf(p);
      const [x, y] = [c % rw, Math.floor(c / rw)];
      for (let j = Math.max(0, y - 3); j <= Math.min(rh - 1, y + 3); j++) for (let i = Math.max(0, x - 3); i <= Math.min(rw - 1, x + 3); i++) costs[j * rw + i] = cost(j * rw + i);
    }
  };
  const cellOf = (p: Point) => Math.min(rh - 1, Math.floor(p.y / CELL / S)) * rw + Math.min(rw - 1, Math.floor(p.x / CELL / S));
  const centre = (c: number): Point => ({ x: ((c % rw) + 0.5) * CELL * S, y: (Math.floor(c / rw) + 0.5) * CELL * S });
  const roads: Point[][] = [];
  const best = new Float32Array(rw * rh).fill(1e9);
  const back = new Int32Array(rw * rh);
  const touched: number[] = [];
  /** The cheapest way from a point to another, or to the nearest way there already is. */
  const lead = (from: Point, to: Point | null) => {
    const start = cellOf(from);
    const goal = to ? cellOf(to) : -1;
    for (const c of touched) best[c] = 1e9;
    touched.length = 0;
    const heap = new Heap();
    best[start] = 0;
    touched.push(start);
    // A guess makes the search head for the goal. The way it finds is good, not perfect, and that is how paths are.
    const [gx, gy] = [goal % rw, Math.floor(goal / rw)];
    const hope = (c: number) => {
      if (goal < 0) return 0;
      const [dx, dy] = [Math.abs((c % rw) - gx), Math.abs(Math.floor(c / rw) - gy)];
      return (Math.max(dx, dy) + 0.42 * Math.min(dx, dy)) * 0.95;
    };
    heap.push(start, 0);
    let end = -1;
    for (let c = heap.pop(); c >= 0; c = heap.pop()) {
      if (c === goal || (goal < 0 && used[c])) { end = c; break; }
      const [x, y] = [c % rw, Math.floor(c / rw)];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dy) || x + dx < 1 || y + dy < 1 || x + dx >= rw - 1 || y + dy >= rh - 1) continue;
        const n = (y + dy) * rw + x + dx;
        const total = best[c] + costs[n] * (dx && dy ? 1.42 : 1);
        if (total >= best[n]) continue;
        if (best[n] === 1e9) touched.push(n);
        best[n] = total;
        back[n] = c;
        heap.push(n, total + hope(n));
      }
    }
    if (end < 0) return [];
    const cells: number[] = [];
    for (let c = end; c !== start; c = back[c]) cells.push(c);
    cells.push(start);
    cells.reverse();
    const line = [from, ...cells.slice(1, -1).map(centre), to ?? centre(end)];
    // Holes on the way get a bridge or, on lava, a causeway. Walls get a doorway.
    let dry = 0;
    for (let i = 1; i < line.length; i++) {
      const wet = grid[index(line[i])] === HOLE && !planksBy(line[i].x, line[i].y).some(([a, b]) => segmentGap(line[i], a, b) < 26);
      if (wet && i < line.length - 1) continue;
      if (i - dry > 1) {
        if (style === 'plates') for (let k = dry + 1; k <= i; k++) strip(line[k - 1], line[k], 46);
        else span(line[dry], line[i]);
      }
      dry = i;
    }
    for (let i = 1; i < line.length; i++) {
      const n = Math.ceil(gap(line[i - 1], line[i]) / 10);
      for (let k = 0; k <= n; k++) {
        const p = { x: line[i - 1].x + ((line[i].x - line[i - 1].x) * k) / n, y: line[i - 1].y + ((line[i].y - line[i - 1].y) * k) / n };
        for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
          if (hypot(dx, dy) > 2.9) continue;
          const c = index({ x: p.x + dx * CELL, y: p.y + dy * CELL });
          if (grid[c] === SOLID) grid[c] = OPEN;
        }
        roadAt[index(p)] = 1;
      }
    }
    // Along the edge of a hole a way needs firm ground too, except where planks lie.
    for (const p of line) if (!planksBy(p.x, p.y).some(([a, b]) => segmentGap(p, a, b) < 40)) {
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const c = index({ x: p.x + dx * CELL, y: p.y + dy * CELL }); if (hypot(dx, dy) < 2.3 && grid[c] === HOLE) grid[c] = OPEN; }
    }
    for (const c of cells) used[c] = 1;
    roads.push(line.filter((_, i) => i % 3 === 0 || i === line.length - 1));
    price(line);
    return line;
  };
  price();
  for (const road of plan.roads) for (let i = 1; i < road.length; i++) lead(road[i - 1], road[i]);
  for (const s of places) if (!used[cellOf(s)]) lead(s, null);

  // Pockets nobody can get to are joined when they are worth it, and filled up when they are not.
  const firm = (n: number) => n >= 0 && n < grid.length && (grid[n] === OPEN || deckAt[n] === 1);
  /** Room enough to walk through, not just a crack. */
  const roomy = (n: number) => firm(n) && (deckAt[n] === 1 || (firm(n - 1) && firm(n + 1) && firm(n - W) && firm(n + W)));
  const spread = (from: number, seen: Uint8Array) => {
    const list = [from];
    seen[from] = 1;
    for (let i = 0; i < list.length; i++) {
      const [x, y] = [list[i] % W, Math.floor(list[i] / W)];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const n = list[i] + dy * W + dx;
        if (x + dx < 0 || y + dy < 0 || x + dx >= W || y + dy >= H || seen[n] || !(deckAt[list[i]] ? firm(n) : roomy(n))) continue;
        seen[n] = 1;
        list.push(n);
      }
    }
    return list;
  };
  const seen = new Uint8Array(W * H);
  spread(index(places[0]), seen);
  const tried = new Uint8Array(W * H);
  for (let i = 0; i < grid.length; i++) {
    if (seen[i] || tried[i] || !roomy(i)) continue;
    const pocket = spread(i, tried);
    if (pocket.length > 60) {
      // What the new way has opened belongs to the rest from now on.
      for (const p of lead(mid(pocket[pocket.length >> 1]), null)) if (!seen[index(p)] && firm(index(p))) spread(index(p), seen);
      if (!seen[i]) spread(i, seen);
    } else for (const c of pocket) for (const n of [c, c - 1, c + 1, c - W, c + W]) if (grid[n] === OPEN) grid[n] = style === 'plates' || style === 'islands' || style === 'gears' || style === 'spiral' ? HOLE : SOLID;
  }

  // ---- distances ----

  const signed = (what: number): Float32Array => {
    const [here, rest] = [new Uint8Array(grid.length), new Uint8Array(grid.length)];
    for (let i = 0; i < grid.length; i++) { if (grid[i] === what) here[i] = 1; else rest[i] = 1; }
    const inside = distances(rest, W, H);
    const out = distances(here, W, H);
    for (let i = 0; i < out.length; i++) out[i] = (out[i] > 0 ? Math.min(out[i], 90) - 0.5 : 0.5 - Math.min(inside[i], 90)) * CELL;
    return out;
  };
  const read = (field: Float32Array) => (x: number, y: number) => {
    const fx = Math.max(0, Math.min(W - 1.001, x / CELL - 0.5));
    const fy = Math.max(0, Math.min(H - 1.001, y / CELL - 0.5));
    const [i, j] = [fx | 0, fy | 0];
    const [tx, ty] = [fx - i, fy - j];
    const a = j * W + i;
    const b = j + 1 < H ? a + W : a;
    return (field[a] * (1 - tx) + field[a + 1] * tx) * (1 - ty) + (field[b] * (1 - tx) + field[b + 1] * tx) * ty;
  };
  const solidField = signed(SOLID);
  const holeField = signed(HOLE);
  const deckNear = distances(deckAt, W, H);
  const solid = read(solidField);
  const plainHole = read(holeField);
  /** Planks make their own firm ground. */
  const onDeck = (x: number, y: number) => {
    if (deckNear[index({ x, y })] * CELL > 200) return -999;
    let near = 999;
    for (const [a, b] of planksBy(x, y)) near = Math.min(near, segmentGap({ x, y }, a, b));
    return DECK + 3 - near;
  };
  const roadNear = distances(roadAt, W, H);
  for (let i = 0; i < roadNear.length; i++) roadNear[i] = roadNear[i] * CELL;
  const roadGap = read(roadNear);

  const fill: Shape['fill'] = [];
  const pack = (field: Float32Array, hole: boolean) => {
    const order: number[] = [];
    const depth = new Float32Array(W * H);
    for (let i = 0; i < field.length; i++) {
      if (field[i] >= 0) continue;
      const p = mid(i);
      depth[i] = hole ? Math.min(-field[i], -onDeck(p.x, p.y) + 2) : -field[i];
      if (depth[i] > 5) order.push(i);
    }
    order.sort((a, b) => depth[b] - depth[a]);
    const covered = new Uint8Array(W * H);
    for (const i of order) {
      if (covered[i]) continue;
      const p = mid(i);
      const r = Math.min(150, depth[i] + 3);
      fill.push({ ...p, r, hole });
      const n = Math.ceil(r / CELL);
      const [cx, cy] = [i % W, Math.floor(i / W)];
      for (let y = Math.max(0, cy - n); y <= Math.min(H - 1, cy + n); y++) for (let x = Math.max(0, cx - n); x <= Math.min(W - 1, cx + n); x++) if (hypot(x - cx, y - cy) * CELL < r - 4) covered[y * W + x] = 1;
    }
  };
  pack(solidField, false);
  pack(holeField, true);

  // Pieces of wall stand all along the edge of whatever is solid.
  const rim: Point[] = [];
  const taken = new Map<number, Point[]>();
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] !== SOLID) continue;
    const x = i % W;
    const edgeCell = (x > 0 && grid[i - 1] !== SOLID) || (x < W - 1 && grid[i + 1] !== SOLID) || (i >= W && grid[i - W] !== SOLID) || (i + W < grid.length && grid[i + W] !== SOLID);
    if (!edgeCell) continue;
    const p = mid(i);
    const key = Math.floor(p.y / 32) * 4096 + Math.floor(p.x / 32);
    let close = false;
    for (const d of [-4097, -4096, -4095, -1, 0, 1, 4095, 4096, 4097]) if (taken.get(key + d)?.some((q) => gap(p, q) < 15.5)) close = true;
    if (close) continue;
    rim.push(p);
    const list = taken.get(key);
    if (list) list.push(p); else taken.set(key, [p]);
  }
  return {
    roads, bridges, fill, rim, solid, roadGap: (p) => roadGap(p.x, p.y),
    flows: flows.filter((f) => solid(f.x, f.y) > 30 && plainHole(f.x, f.y) > 40 && places.every((s) => gap(s, f) > s.r + 20)),
    hole: (x, y) => Math.max(plainHole(x, y), onDeck(x, y)),
  };
}

function crosses(a: Point, b: Point, c: Point, d: Point): boolean {
  if (a === c || a === d || b === c || b === d) return false;
  const side = (p: Point, q: Point, r: Point) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
}

/** Hands back the cheapest entry first. */
class Heap {
  private ids: number[] = [];
  private keys: number[] = [];
  push(id: number, key: number) {
    const { ids, keys } = this;
    let i = ids.length;
    ids.push(id);
    keys.push(key);
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (keys[up] <= key) break;
      ids[i] = ids[up]; keys[i] = keys[up];
      i = up;
    }
    ids[i] = id; keys[i] = key;
  }

  pop(): number {
    const { ids, keys } = this;
    if (!ids.length) return -1;
    const top = ids[0];
    const id = ids.pop()!;
    const key = keys.pop()!;
    const n = ids.length;
    if (!n) return top;
    let i = 0;
    for (;;) {
      let k = i * 2 + 1;
      if (k >= n) break;
      if (k + 1 < n && keys[k + 1] < keys[k]) k++;
      if (keys[k] >= key) break;
      ids[i] = ids[k]; keys[i] = keys[k];
      i = k;
    }
    ids[i] = id; keys[i] = key;
    return top;
  }
}
