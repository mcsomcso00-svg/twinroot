// Where everything is. Maps are built from a fixed seed, so every player explores the same land.
import { atan2, cos, exp, hypot, sin, sq } from './exact';
import { ARENA, PLAYER } from '../data/tuning';
import { BIOME, DENS, EVENT, FEATURES, LANDS, RING, type LandPlan } from '../data/land';
import { Near } from './near';
import { hash, noise, rng } from './noise';
import { DECK, shapeLand, type Flow, type Style } from './shape';
import type { EnemyKind } from './types';

export const BIOMES = ['meadow', 'amber', 'marsh', 'slate', 'heart', 'dune', 'oasis', 'ruin', 'ash', 'frost', 'ember', 'timber', 'tide', 'coral', 'lunar', 'gloam', 'dark', 'blight', 'clock', 'rust', 'neon', 'cotton', 'comet', 'abyss'] as const;
export type Biome = (typeof BIOMES)[number];

export interface Point { x: number; y: number }
export type FluidKind = 'water' | 'lava' | 'pit';
export type PropKind = 'pot' | 'crate' | 'crystal' | 'bomb';
/** Gates and props can disappear while playing; index says which one it is. */
export interface Obstacle extends Point { r: number; kind: 'rock' | 'tree' | 'wall' | 'gate' | 'prop' | FluidKind; index?: number }
/** Holes in the ground: walkers stop at the edge, jumpers and shots pass over. */
export const hollow = (o: Obstacle) => o.kind === 'water' || o.kind === 'lava' || o.kind === 'pit';
export interface Decor extends Point { kind: 'rock' | 'tree' | 'wall'; biome: Biome; r: number; variant: number; flip: boolean }
/** Things to find that are not part of the main way. */
export type FeatureKind = 'bath' | 'fire' | 'well' | 'cage' | 'totem' | 'race' | 'bells' | 'dig' | 'spark' | 'tower' | 'smith' | 'folk' | 'house';
export interface Feature extends Point {
  kind: FeatureKind;
  /** The points of a race, or the two bells. */
  spots?: Point[];
  /** Someone to talk to. */
  name?: string;
  text?: string;
  variant: number;
}
export interface PackSpot extends Point { kinds: EnemyKind[]; level: number; /** A named leader. */ hunt?: string }

/** What the ground is like at one point. */
export interface Ground {
  /** How much of each biome is here, in BIOMES order, adding up to 1. */
  mix: number[];
  /** Bare earth from trampling: above 0 is worn. */
  worn: number;
  /** Distance to the shore: below 0 is water, lava or a chasm. */
  shore: number;
  fluid: FluidKind;
  /** Distance to the next solid mass: below 0 is inside it. */
  rock: number;
}

const CELL = 96;
/** Largest thing that is looked up around, so a neighbour in the next cell is never missed. */
const REACH = 40;

export class GameMap {
  obstacles: Obstacle[] = [];
  decor: Decor[] = [];
  private grid = new Map<number, Obstacle[]>();

  constructor(
    readonly w: number,
    readonly h: number,
    readonly margin: number,
    /** Extra ground drawn beyond the edges. */
    readonly pad: number,
    readonly start: Point,
    readonly ground: (x: number, y: number) => Ground,
    /** What kind of place it is, for whoever paints it. */
    readonly style: Style = 'plains',
  ) {}

  addObstacle(o: Obstacle) {
    this.obstacles.push(o);
    const reach = o.r + REACH;
    for (let cy = Math.floor((o.y - reach) / CELL); cy <= Math.floor((o.y + reach) / CELL); cy++) {
      for (let cx = Math.floor((o.x - reach) / CELL); cx <= Math.floor((o.x + reach) / CELL); cx++) {
        const key = cy * 4096 + cx;
        const list = this.grid.get(key);
        if (list) list.push(o);
        else this.grid.set(key, [o]);
      }
    }
  }

  /** Takes a tree or a rock away again, picture and all. */
  remove(o: Obstacle) {
    this.obstacles.splice(this.obstacles.indexOf(o), 1);
    for (const list of this.grid.values()) { const i = list.indexOf(o); if (i >= 0) list.splice(i, 1); }
    const i = this.decor.findIndex((d) => d.x === o.x && d.y === o.y);
    if (i >= 0) this.decor.splice(i, 1);
  }

  near(x: number, y: number): readonly Obstacle[] {
    return this.grid.get(Math.floor(y / CELL) * 4096 + Math.floor(x / CELL)) ?? [];
  }

  /** True when something of this radius fits here. */
  free(x: number, y: number, r: number): boolean {
    if (x < this.margin || y < this.margin || x > this.w - this.margin || y > this.h - this.margin) return false;
    return this.near(x, y).every((o) => hypot(o.x - x, o.y - y) >= o.r + r);
  }
}

const gap = (a: Point, b: Point) => hypot(a.x - b.x, a.y - b.y);

function edgeTrees(map: GameMap, rand: () => number, biomeAt: (p: Point) => Biome) {
  const { w, h, pad } = map;
  const add = (x: number, y: number) => map.decor.push({
    x, y, kind: 'tree', biome: biomeAt({ x, y }), r: 7, variant: Math.floor(rand() * 3), flip: rand() < 0.5,
  });
  const jitter = (n: number) => (rand() - 0.5) * 2 * n;
  for (let x = -pad; x <= w + pad; x += 40) {
    add(x + jitter(9), 10 + jitter(8));
    add(x + 20 + jitter(9), h + Math.max(pad, 14) + jitter(8));
  }
  for (let y = 40; y <= h + 20; y += 38) {
    add(-12 + jitter(8), y + jitter(8));
    add(w + 12 + jitter(8), y + jitter(8));
  }
}

/** The single-screen room used for wave challenges and combat tests. */
export function arenaMap(): GameMap {
  const { w, h } = ARENA;
  const patch = noise(3, 95);
  const map = new GameMap(w, h, ARENA.margin, 56, { x: w / 2, y: h / 2 }, (x, y) => ({
    mix: BIOMES.map((b) => (b === 'meadow' ? 1 : 0)),
    worn: 1 - hypot((x - w / 2) / (w * 0.4), (y - h / 2) / (h * 0.38)) + (patch(x * 1.7 + 400, y * 1.7) - 0.5) * 1.1,
    shore: 999, fluid: 'water', rock: 999,
  }));
  ARENA.rocks.forEach((r, i) => {
    map.addObstacle({ ...r, kind: 'rock' });
    map.decor.push({ ...r, kind: 'rock', biome: 'meadow', variant: i % 3, flip: false });
  });
  edgeTrees(map, rng(5), () => 'meadow');
  return map;
}

export interface Bridge extends Point { angle: number; len: number }
export interface Trap extends Point { /** Seconds its beat is shifted by. */ phase: number; fire: boolean }
export interface Prop extends Point { kind: PropKind }
export interface Vault extends Point { chest: number; plates: [Point, Point]; gate: Obstacle[] }

export interface Land {
  plan: LandPlan;
  map: GameMap;
  packs: PackSpot[];
  /** Open ones first, then one inside each vault. */
  chests: Point[];
  vaults: Vault[];
  traps: Trap[];
  props: Prop[];
  springs: Point[];
  bridges: Bridge[];
  /** All shrines, with the ones in villages at the end. */
  shrines: (Point & { name: string })[];
  features: Feature[];
  /** Places of the land's task, moved to where people can stand. */
  tasks: Point[];
  home: Point;
  /** Where the merchant may put up the stall, and the three hidden places nobody talks about openly. */
  stands: Point[];
  nooks: Point[];
  /** The way to each place of the task from the one before, ending at the last root. */
  trails: Point[][];
  /** Ground that moves whoever stands on it. */
  flows: Flow[];
  biomeAt(p: Point): Biome;
}

function segmentGap(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  return hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
}

/** Where two segments cross, if they do. */
function crossing(a: Point, b: Point, c: Point, d: Point): Point | null {
  const den = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x);
  if (Math.abs(den) < 1e-6) return null;
  const t = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / den;
  const u = ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / den;
  return t < 0 || t > 1 || u < 0 || u > 1 ? null : { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

const pairs = (line: Point[]) => line.slice(1).map((p, i) => [line[i], p] as [Point, Point]);
const made = new Map<number, Land>();
/** Lands are only built once. Nothing changes them afterwards, so they can be shared. */
export function openLand(index = 0): Land {
  let land = made.get(index);
  if (land) return land;
  made.set(index, (land = buildLand(LANDS[index])));
  // Large lands take a lot of memory, so on phones and in browsers only the last few stay.
  if (typeof document !== 'undefined') for (const old of made.keys()) if (made.size > 2 && old !== index) made.delete(old);
  return land;
}

/** Only what the ground looks like, for whoever paints it. Much less work than the whole land. */
export const openGround = (index: number): GameMap => buildLand(LANDS[index], true).map;

function buildLand(plan: LandPlan, bare = false): Land {
  const { w, h, seed, counts, style } = plan;
  const plains = style === 'plains';
  const rand = rng(seed);
  const warpX = noise(seed + 21, 420);
  const warpY = noise(seed + 22, 420);
  const bend = noise(seed + 23, 120);
  const rough = noise(seed + 24, 34);
  const forest = noise(seed + 25, 210);
  /** Lakes by place. Further than this from the shore, nobody asks how far it is. */
  const FAR = 420;
  const lakes = new Near<Obstacle>(400);
  const sketch = plan.roads.flatMap(pairs);
  const rivers = plan.rivers.flatMap((r) => pairs(r.points).map(([a, b]) => ({ a, b, kind: r.kind, width: r.width })));
  const here = BIOMES.map((b, i) => ({ i, spots: plan.biomes[b] ?? [] })).filter((b) => b.spots.length);

  const mixAt = (x: number, y: number): number[] => {
    const px = x + (warpX(x, y) - 0.5) * 620;
    const py = y + (warpY(x, y) - 0.5) * 620;
    const gaps = here.map((b) => Math.min(...b.spots.map((c) => hypot(c.x - px, c.y - py))));
    const best = Math.min(...gaps);
    const weights = gaps.map((g) => exp((best - g) / 38));
    const sum = weights.reduce((a, b) => a + b, 0);
    const out = BIOMES.map(() => 0);
    here.forEach((b, i) => { out[b.i] = weights[i] / sum; });
    return out;
  };
  // Asked for all the time, so the answer is worked out once for every small square.
  const PATCH = 48;
  const patchW = Math.ceil(w / PATCH) + 4;
  const patches = new Int8Array(patchW * (Math.ceil(h / PATCH) + 4)).fill(-1);
  const biomeAt = (p: Point): Biome => {
    const [cx, cy] = [Math.max(0, Math.min(patchW - 1, Math.floor(p.x / PATCH) + 2)), Math.max(0, Math.floor(p.y / PATCH) + 2)];
    const at = Math.min(patches.length - 1, cy * patchW + cx);
    if (patches[at] >= 0) return BIOMES[patches[at]];
    const [x, y] = [(cx - 1.5) * PATCH, (cy - 1.5) * PATCH];
    const px = x + (warpX(x, y) - 0.5) * 620;
    const py = y + (warpY(x, y) - 0.5) * 620;
    let best = Infinity;
    for (const b of here) for (const c of b.spots) { const d = sq(c.x - px) + sq(c.y - py); if (d < best) { best = d; patches[at] = b.i; } }
    return BIOMES[patches[at]];
  };

  // Villages stand along the roads, far from other shrines.
  const shrines: (Point & { name: string })[] = plan.shrines.map(({ x, y, name }) => ({ x, y, name }));
  const sidestep = (p: Point, from: Point, to: Point, off: number) => {
    const a = atan2(to.y - from.y, to.x - from.x) + Math.PI / 2;
    return { x: p.x + cos(a) * off, y: p.y + sin(a) * off };
  };
  for (const { name } of plan.villages) {
    let best: Point | null = null;
    let score = 0;
    for (const [a, b] of sketch) {
      for (const t of [0.3, 0.4, 0.5, 0.6, 0.7]) {
        const p = sidestep({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, a, b, 60);
        const near = Math.min(...shrines.map((s) => gap(p, s)), ...plan.sites.map((s) => gap(p, s) - 100), ...plan.altars.map((s) => gap(p, s) + 150), ...plan.gates.map((s) => gap(p, s) + 200));
        const wet = rivers.some((r) => segmentGap(p, r.a, r.b) < r.width + 190) || plan.lakes.some(([x, y, r]) => hypot(x - p.x, y - p.y) < r + 170);
        if (!wet && near > score && p.x > 260 && p.y > 260 && p.x < w - 260 && p.y < h - 260) { best = p; score = near; }
      }
    }
    if (best) shrines.push({ ...best, name });
  }
  const villages = shrines.slice(plan.shrines.length);
  const tasks: Point[] = plan.quest.spots.map((s) => ({ ...s }));
  let home: Point = plan.quest.home ?? plan.shrines[0];

  const places: (Point & { r: number })[] = [
    ...plan.sites.map((s) => ({ x: s.x, y: s.y, r: 170 })),
    ...plan.altars.map((s) => ({ x: s.x, y: s.y, r: 110 })),
    ...plan.shrines.map((s, i) => ({ x: s.x, y: s.y, r: i === 0 ? 105 : 34 })),
    ...villages.map((s) => ({ x: s.x, y: s.y, r: 130 })),
    ...tasks.map((s) => ({ x: s.x, y: s.y, r: 70 })),
    ...plan.gates.map((s) => ({ x: s.x, y: s.y, r: 40 })), ...(plan.quest.kind === 'sheep' ? [{ x: home.x, y: home.y, r: 100 }] : []),
  ];
  /** What fills the holes of this land. */
  const fluidAt = (p: Point): FluidKind => (style === 'plates' ? (biomeAt(p) === 'frost' ? 'water' : 'lava')
    : style === 'caves' ? (biomeAt(p) === 'blight' ? 'water' : 'pit') : (style === 'city' && biomeAt(p) === 'oasis') || style === 'market' ? 'water' : 'pit');
  const near = plan.shrines[0];
  const shape = plains ? null : shapeLand({
    style, w, h, seed, roads: plan.roads, rivers: plan.rivers, lakes: plan.lakes, fluidAt,
    places: [
      { x: near.x, y: near.y, r: 215 }, ...plan.shrines.slice(1).map((s) => ({ x: s.x, y: s.y, r: 150 })),
      ...plan.sites.map((s) => ({ x: s.x, y: s.y, r: RING.site + 34 })), ...plan.altars.map((s) => ({ x: s.x, y: s.y, r: RING.altar + 30 })),
      ...villages.map((s) => ({ x: s.x, y: s.y, r: 185 })), ...tasks.map((s) => ({ x: s.x, y: s.y, r: 112 })), ...plan.gates.map((s) => ({ x: s.x, y: s.y, r: 76 })), ...(plan.quest.kind === 'sheep' ? [{ x: home.x, y: home.y, r: 190 }] : []),
    ],
  });
  const roadGap = shape ? shape.roadGap : (p: Point) => Math.min(...sketch.map(([a, b]) => segmentGap(p, a, b)));
  const shoreAt = (x: number, y: number): { shore: number; fluid: FluidKind } => {
    if (shape) { const shore = shape.hole(x, y); return { shore, fluid: shore < 40 ? fluidAt({ x, y }) : 'pit' }; }
    let shore = FAR;
    let fluid: FluidKind = 'water';
    for (const l of lakes.at({ x, y })) shore = Math.min(shore, hypot(l.x - x, l.y - y) - l.r);
    for (const r of rivers) {
      const d = segmentGap({ x, y }, r.a, r.b) - r.width;
      if (d < shore) { shore = d; fluid = r.kind; }
    }
    return { shore, fluid };
  };
  const map: GameMap = new GameMap(w, h, 44, 0, { x: plan.shrines[0].x, y: plan.shrines[0].y + 34 }, (x, y) => {
    const p = { x: x + (bend(x, y) - 0.5) * 46, y: y + (bend(y + 900, x) - 0.5) * 46 };
    let worn = 1 - roadGap(p) / 19;
    for (const s of places) worn = Math.max(worn, (1 - gap(p, s) / (s.r * 1.25)) * 2);
    const { shore, fluid } = shoreAt(x, y);
    return { mix: mixAt(x, y), worn: worn + (rough(x, y) - 0.5) * 0.9, shore: shore + (rough(x + 77, y) - 0.5) * 10, fluid, rock: shape ? shape.solid(x, y) : 999 };
  }, style);

  /** Keeps clear of everything people walk to. */
  const clear = (p: Point, site: number, shrine: number, other = shrine) =>
    plan.sites.every((s) => gap(p, s) > site) && plan.altars.every((s) => gap(p, s) > Math.min(site, RING.altar + 30))
    && plan.shrines.every((s) => gap(p, s) > shrine) && villages.every((s) => gap(p, s) > Math.max(shrine, 190)) && tasks.every((s) => gap(p, s) > Math.min(site, 130)) && [...plan.gates, ...plan.stones, plan.merchant].every((s) => gap(p, s) > Math.min(other, 70));
  const anywhere = (): Point => ({ x: 70 + rand() * (w - 140), y: 70 + rand() * (h - 140) });

  // Water first, because everything else keeps away from it.
  const addLake = (x: number, y: number, r: number) => {
    const p = { x, y };
    if (roadGap(p) < r + 34 || !clear(p, r + 280, r + 90)) return;
    const lake: Obstacle = { x, y, r, kind: 'water' };
    lakes.add(lake, r + FAR);
    map.addObstacle(lake);
  };
  if (plains) for (const [x, y, r] of plan.lakes) addLake(x, y, r);
  if (plan.biomes.marsh) {
    for (let i = 0; i < 270; i++) {
      const p = anywhere();
      if (biomeAt(p) !== 'marsh') continue;
      const r = 24 + rand() * 30;
      addLake(p.x, p.y, r);
      addLake(p.x + r * 0.9, p.y + (rand() - 0.5) * r, r * 0.75);
    }
  }
  if (bare) return { map } as Land;
  const bridges: Bridge[] = [];
  /** Rails keep walkers on the planks. */
  const rails = ({ x, y, angle, len }: Bridge, kind: FluidKind) => {
    for (let t = -len / 2; t <= len / 2; t += 9) {
      for (const side of [-1, 1]) map.addObstacle({ x: x + cos(angle) * t - sin(angle) * side * (DECK + 7), y: y + sin(angle) * t + cos(angle) * side * (DECK + 7), r: 6, kind });
    }
  };
  if (shape) {
    for (const f of shape.fill) map.addObstacle({ x: f.x, y: f.y, r: f.r, kind: f.hole ? fluidAt(f) : 'wall' });
    for (const b of shape.bridges) { bridges.push(b); rails(b, 'pit'); }
    for (const p of shape.rim) {
      const biome = biomeAt(p);
      const off = BIOME[biome].wobble ? 5 : 0;
      map.addObstacle({ ...p, r: 10, kind: 'wall' });
      map.decor.push({ x: p.x + (rand() - 0.5) * off, y: p.y + (rand() - 0.5) * off, r: 10, kind: 'wall', biome, variant: Math.floor(rand() * 4), flip: rand() < 0.5 });
    }
  }
  if (plains) for (const { a, b, kind, width } of rivers) {
    for (const [c, d] of sketch) {
      const spot = crossing(a, b, c, d);
      if (!spot) continue;
      const angle = atan2(d.y - c.y, d.x - c.x);
      const slant = Math.max(0.45, Math.abs(sin(angle - atan2(b.y - a.y, b.x - a.x))));
      const len = Math.round((width * 2) / slant + 34);
      bridges.push({ ...spot, angle, len });
      rails(bridges[bridges.length - 1], kind);
    }
    const len = gap(a, b);
    for (let t = 0; t <= len; t += width * 0.6) {
      const p = { x: a.x + ((b.x - a.x) * t) / len, y: a.y + ((b.y - a.y) * t) / len };
      if (roadGap(p) > width + DECK) map.addObstacle({ ...p, r: width, kind });
    }
  }

  // Three huts around each village shrine, with the smith, a fire and people between them.
  const features: Feature[] = [];
  villages.forEach((v, n) => {
    const plots: Point[] = [];
    for (const a of [-2.3, -0.85, 2.55, -1.57, 3.1, 0.1, -2.7, -0.4, 0.75, 2.2]) {
      const p = { x: v.x + cos(a) * 128, y: v.y + sin(a) * 104 };
      if (plots.length < 3 && roadGap(p) > 46 && plots.every((q) => gap(p, q) > 84)) plots.push(p);
    }
    plots.forEach((p, i) => {
      features.push({ ...p, kind: 'house', variant: (n + i) % 3 });
      for (const off of [-17, 0, 17]) map.addObstacle({ x: p.x + off, y: p.y - 4, r: 13, kind: 'rock' });
    });
    // The others find a place that is not in front of a door.
    const stand = (a: number, r: number): Point => {
      for (let k = 0; k < 12; k++) {
        const p = { x: v.x + cos(a + k * 0.5) * r, y: v.y + sin(a + k * 0.5) * r * 0.85 };
        if (plots.every((q) => gap(p, q) > 48) && features.every((f) => f.kind === 'house' || gap(p, f) > 44)) return p;
      }
      return { x: v.x + cos(a) * r, y: v.y + sin(a) * r };
    };
    features.push({ ...stand(0.5, 100), kind: 'smith', variant: n });
    features.push({ ...stand(1.6, 86), kind: 'fire', variant: n });
    plan.villages[n].folk.forEach((f, i) => features.push({ ...stand(i ? -0.9 : 2.7, 66), kind: 'folk', variant: n * 2 + i, ...f }));
  });

  /** Both ends of every bridge stay open. */
  const crossings = new Near<Bridge>(400);
  for (const b of bridges) crossings.add(b, 400);
  const offBridge = (p: Point, r: number) => plains || crossings.at(p).every((b) => Math.abs(b.x - p.x) > 400 || Math.abs(b.y - p.y) > 400
    || [-1, 1].every((s) => hypot(b.x + cos(b.angle) * s * b.len * 0.5 - p.x, b.y + sin(b.angle) * s * b.len * 0.5 - p.y) > r + 44));
  const roomFor = (p: Point, r: number) => map.near(p.x, p.y).every((o) => gap(p, o) > o.r + r);

  // On open ground only a few old walls are left, mostly between the rocks. Roads always pass.
  const bendX = noise(seed + 31, 150);
  const bendY = noise(seed + 32, 150);
  const size = plan.room;
  if (plains) for (let cy = 0; cy <= h / size; cy++) {
    for (let cx = 0; cx <= w / size; cx++) {
      for (const along of [0, 1]) {
        const chance = hash(cx, cy, seed + 40 + along);
        const door = size * (0.22 + hash(cx, cy, seed + 42 + along) * 0.56);
        for (let t = 0; t < size; t += 16) {
          if (Math.abs(t - door) < 34) continue;
          const base = { x: cx * size + (along ? 0 : t), y: cy * size + (along ? t : 0) };
          const biome = biomeAt(base);
          const rules = BIOME[biome];
          if (chance > rules.walls * (biome === 'slate' ? 0.6 : 0.16)) continue;
          const p = { x: base.x + (bendX(base.x, base.y) - 0.5) * 2 * rules.wobble, y: base.y + (bendY(base.x, base.y) - 0.5) * 2 * rules.wobble };
          if (p.x < 30 || p.y < 40 || p.x > w - 30 || p.y > h - 30) continue;
          if (roadGap(p) < 48 || !clear(p, RING.site + 25, 120) || shoreAt(p.x, p.y).shore < 14) continue;
          map.addObstacle({ ...p, r: 10, kind: 'wall' });
          map.decor.push({ ...p, r: 10, kind: 'wall', biome, variant: Math.floor(rand() * 4), flip: rand() < 0.5 });
        }
      }
    }
  }

  // Little closed rooms with a chest inside. Two stone plates open the door.
  const vaults: Vault[] = [];
  // Some islands have no bridge, and nobody should see a room there that cannot be opened.
  const before = flood(map, 12, PLAYER.radius + 1);
  const early = before.reach;
  const open = (p: Point, r: number) => {
    for (let i = 0; i < 40; i++) if (!map.free(p.x + cos(i) * r * (i % 4) / 3, p.y + sin(i) * r * (i % 4) / 3, 16)) return false;
    return shoreAt(p.x, p.y).shore > r + 10;
  };
  for (let i = 0; i < 20000 && vaults.length < counts.vaults; i++) {
    const p = anywhere();
    if (roadGap(p) < (plains ? 130 : 96) || !clear(p, 400, 250) || vaults.some((v) => gap(v, p) < 700) || !open(p, 105) || [-94, -74, -54, 54, 74, 94].some((x) => [50, 62, 82].some((y) => !early({ x: p.x + x, y: p.y + y })))) continue;
    const biome = biomeAt(p);
    const gate: Obstacle[] = [];
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * Math.PI * 2 + Math.PI / 2;
      const spot = { x: p.x + cos(a) * 47, y: p.y + sin(a) * 42 };
      const door = k <= 1 || k === 17;
      const o: Obstacle = { ...spot, r: 10, kind: door ? 'gate' : 'wall', index: door ? vaults.length : undefined };
      map.addObstacle(o);
      if (door) gate.push(o);
      else map.decor.push({ ...spot, r: 10, kind: 'wall', biome, variant: k % 4, flip: k % 2 === 0 });
    }
    vaults.push({ ...p, chest: -1, gate, plates: [{ x: p.x - 74, y: p.y + 62 }, { x: p.x + 74, y: p.y + 62 }] });
  }
  const offVault = (p: Point, r: number) => vaults.every((v) => gap(v, p) > r);

  for (let i = 0; i < 5200; i++) {
    const p = anywhere();
    const biome = biomeAt(p);
    if (rand() > BIOME[biome].rocks) continue;
    const r = 11 + rand() * 13;
    if (roadGap(p) < r + 26 || !clear(p, 290, 90) || !offVault(p, 135) || !roomFor(p, r + 16) || !offBridge(p, r) || shoreAt(p.x, p.y).shore < r + 14) continue;
    map.addObstacle({ ...p, r, kind: 'rock' });
    map.decor.push({ ...p, r, kind: 'rock', biome, variant: Math.floor(rand() * 3), flip: rand() < 0.5 });
  }
  for (let i = 0; i < 46000; i++) {
    const p = anywhere();
    const biome = biomeAt(p);
    // Out in the open, trees keep together in groves with wide meadows between them.
    const thick = plains ? Math.max(0, forest(p.x, p.y) - 0.54) * 9 : Math.max(0, forest(p.x, p.y) - 0.28) * 1.5;
    if (rand() > BIOME[biome].trees * thick) continue;
    if (roadGap(p) < 34 || !clear(p, 290, 80) || !offVault(p, 130) || gap(p, plan.shrines[0]) < 170 || !roomFor(p, 24) || !offBridge(p, 6) || shoreAt(p.x, p.y).shore < 14) continue;
    map.addObstacle({ ...p, r: 6, kind: 'tree' });
    map.decor.push({ ...p, r: 6, kind: 'tree', biome, variant: Math.floor(rand() * 3), flip: rand() < 0.5 });
  }
  if (plains || style === 'city' || style === 'plates') edgeTrees(map, rand, biomeAt);

  const props: Prop[] = [];
  const addProp = (p: Point, kind: PropKind) => {
    if (roadGap(p) < 34 || !clear(p, 300, 70) || !offVault(p, 120) || !map.free(p.x, p.y, 26) || !offBridge(p, 10) || shoreAt(p.x, p.y).shore < 20) return;
    map.addObstacle({ ...p, r: 7, kind: 'prop', index: props.length });
    props.push({ ...p, kind });
  };
  for (let i = 0; i < 14000 && props.length < counts.props; i++) {
    const p = anywhere();
    // Mostly in small groups, often against a wall.
    if (rand() < 0.6 && !map.near(p.x, p.y).some((o) => o.kind === 'wall' && gap(o, p) < 40)) continue;
    const kind: PropKind = rand() < 0.5 ? 'pot' : rand() < 0.6 ? 'crate' : 'crystal';
    for (let k = 0; k < 1 + rand() * 3; k++) addProp({ x: p.x + (rand() - 0.5) * 44, y: p.y + (rand() - 0.5) * 36 }, kind);
  }
  // Trees and rocks may have closed the only way to a room. Then those in the way go again.
  const now = flood(map, 12, PLAYER.radius + 1);
  for (const v of vaults) {
    if (v.plates.every(now.reach)) continue;
    const inWay = new Set<Obstacle>();
    for (const at of v.plates) for (const p of before.path(at, map.start, 1500)) {
      if (now.reach(p)) break;
      for (const o of map.near(p.x, p.y)) if ((o.kind === 'tree' || o.kind === 'rock') && gap(o, p) < o.r + 30) inWay.add(o);
    }
    inWay.forEach((o) => map.remove(o));
  }
  const plain = props.length;
  for (let i = 0; i < 10000 && props.length < plain + counts.bombs; i++) addProp(anywhere(), 'bomb');

  // Everything from here on must be somewhere people can walk to.
  const walk = flood(map);
  const reach = walk.reach;
  const traps: Trap[] = [];
  for (let i = 0; i < 20000 && traps.length < counts.traps; i++) {
    const p = anywhere();
    const biome = biomeAt(p);
    if (['meadow', 'marsh', 'oasis', 'amber', 'dune', 'tide'].includes(biome) || !clear(p, 300, 150, 60)) continue;
    const across = rand() < 0.5;
    const beat = rand() * 3;
    for (let k = 0; k < 2 + rand() * 3; k++) {
      const q = { x: p.x + (across ? k * 38 : 0), y: p.y + (across ? 0 : k * 38) };
      if (map.free(q.x, q.y, 14) && shoreAt(q.x, q.y).shore > 20 && offVault(q, 130) && clear(q, 300, 120, 60) && !traps.some((t) => gap(t, q) < 34)) traps.push({ ...q, phase: beat + k * 0.35, fire: biome === 'ember' || biome === 'ash' || biome === 'blight' });
    }
  }
  const springs: Point[] = [];
  for (let i = 0; i < 20000 && springs.length < counts.springs; i++) {
    const p = anywhere();
    const { shore } = shoreAt(p.x, p.y);
    if (shore < 22 || shore > (style === 'maze' || style === 'rings' ? 9999 : 60) || roadGap(p) < (plains ? 90 : 60) || !map.free(p.x, p.y, 16) || !clear(p, 300, 120) || springs.some((s) => gap(s, p) < 420) || (!plains && !reach(p))) continue;
    springs.push(p);
  }

  const packs: PackSpot[] = [];
  const tight = plan.style === 'maze' || plan.style === 'caves' ? DENS.narrow : 1;
  const dens = new Near<PackSpot>(DENS.road * tight);
  for (let i = 0; i < 12000; i++) {
    const p = anywhere();
    if (!map.free(p.x, p.y, 20) || !clear(p, 420, 250) || gap(p, plan.shrines[0]) < 440 || !offVault(p, 150)) continue;
    // Roads are for travelling. Whoever wants a fight leaves them.
    if (dens.within(p, (roadGap(p) < DENS.verge ? DENS.road : DENS.wild) * tight) || !reach(p)) continue;
    const biome = biomeAt(p);
    const { packs: choices, level } = BIOME[biome];
    // Most packs bring a crowd of small ones. Some are nothing but small ones.
    const { crowd } = BIOME[biome];
    const small = (n: number) => Array.from({ length: n }, () => crowd[Math.floor(rand() * crowd.length)]);
    const luck = rand();
    const lead = choices[Math.floor(rand() * choices.length)];
    const kinds: EnemyKind[] = luck < 0.05 ? ['thief', ...small(2)]
      : luck < 0.13 ? ['nest', 'mite', 'mite', 'mite', 'mite']
        : luck < 0.28 ? small(10 + Math.floor(rand() * 5))
          // A few are two packs at once, for whoever is looking for trouble.
          : luck < 0.4 ? [...lead, ...choices[Math.floor(rand() * choices.length)], ...small(5)]
            : [...lead, ...small(4 + Math.floor(rand() * 4))];
    const pack = { ...p, kinds, level };
    packs.push(pack);
    dens.add(pack);
  }
  const chests: Point[] = [];
  for (let i = 0; i < 20000 && chests.length < counts.chests; i++) {
    const p = anywhere();
    if (!map.free(p.x, p.y, 16) || roadGap(p) < (plains ? 170 : 90) || !clear(p, 330, 240) || !offVault(p, 200) || !reach(p)) continue;
    if (chests.some((q) => gap(p, q) < (plains ? 480 : 420))) continue;
    chests.push(p);
  }
  for (const v of vaults) { v.chest = chests.length; chests.push({ x: v.x, y: v.y }); }

  // Task places move to where someone can stand.
  const settle = (p: Point): Point => {
    for (let r = 0; r < 400; r += 12) {
      for (let k = 0; k < 16; k++) {
        const q = { x: p.x + cos((k / 16) * Math.PI * 2) * r, y: p.y + sin((k / 16) * Math.PI * 2) * r };
        if (map.free(q.x, q.y, 26) && reach(q)) return q;
      }
    }
    return p;
  };
  tasks.forEach((t, i) => { tasks[i] = settle(t); });
  home = settle(home);
  const last = plan.sites[plan.sites.length - 1];
  const trails = tasks.length ? [...tasks, last].map((to, i) => walk.path(i ? tasks[i - 1] : map.start, to)) : [];

  // Everything else worth a detour.
  for (const kind of ['totem', 'tower', 'race', 'bells', 'cage', 'bath', 'well', 'fire', 'spark', 'dig'] as const) {
    const { count, r } = FEATURES[kind];
    const small = r < 20;
    let left = count;
    for (let i = 0; i < 9000 && left > 0; i++) {
      const p = anywhere();
      if (!map.free(p.x, p.y, r) || roadGap(p) < (small ? 110 : 75) * (plains ? 1 : 0.6) || roadGap(p) > (small ? 9999 : 700) || !clear(p, 340, small ? 220 : 330, 120) || !offVault(p, 190) || !reach(p)) continue;
      if (features.some((f) => gap(f, p) < (small ? (f.kind === kind ? 420 : 130) : f.kind === kind ? 1100 : 330)) || shoreAt(p.x, p.y).shore < r + 16 || chests.some((c) => gap(c, p) < 90)) continue;
      const f: Feature = { ...p, kind, variant: Math.floor(rand() * 4) };
      if (kind === 'bells') {
        const a = rand() * Math.PI;
        f.spots = [-1, 1].map((s) => settle({ x: p.x + cos(a) * s * 62, y: p.y + sin(a) * s * 50 }));
      }
      if (kind === 'race') {
        // The course follows ground that can be walked.
        const goal = { x: p.x + cos(i) * 850, y: p.y + sin(i) * 850 };
        if (!map.free(goal.x, goal.y, 12) || !reach(goal)) continue;
        const way = walk.path(p, goal, 130);
        const every = Math.round(150 / 28);
        f.spots = way.filter((_, k) => k > 0 && k % every === 0).slice(0, 7);
        if (f.spots.length < 7) continue;
      }
      features.push(f);
      left--;
    }
  }
  // Packs do not sleep where people do something else.
  const quiet = features.filter((f) => ['race', 'bells', 'bath', 'fire', 'totem', 'well'].includes(f.kind));
  const guard = features.filter((f) => f.kind === 'cage');
  const kept = packs.filter((p) => quiet.every((f) => gap(f, p) > 190) && guard.every((f) => gap(f, p) > 260));
  // Named hunts lead some of the packs, far from each other.
  counts.hunts.forEach((name, i) => {
    const led = kept.filter((p) => p.hunt);
    const pick = kept.filter((p) => !p.hunt && !['mite', 'puff', 'bat', 'thief', 'nest'].includes(p.kinds[0]) && roadGap(p) > (plains ? 120 : 50) && led.every((q) => gap(p, q) > 900));
    const p = pick[Math.floor(hash(i, 3, seed) * pick.length)];
    if (p) { p.hunt = name; p.level += 2; }
  });

  // Every cage has its own guards.
  for (const f of guard) {
    const biome = biomeAt(f);
    const { packs: choices, level, crowd } = BIOME[biome];
    kept.push({ x: f.x, y: f.y + 40, kinds: [...choices[Math.floor(rand() * choices.length)], ...choices[Math.floor(rand() * choices.length)], ...Array.from({ length: 6 }, (_, i) => crowd[i % crowd.length])], level: level + EVENT.levels });
  }
  // A last look with the true width of a player: whatever hides behind too narrow a gap moves to the nearest open spot.
  const sure = flood(map, 12, PLAYER.radius + 1);
  const free = (p: Point) => {
    for (let r = 0; r < 1400 && !sure.reach(p); r += 12) {
      for (let k = 0; k < 16; k++) {
        const q = { x: p.x + cos((k / 16) * Math.PI * 2) * r, y: p.y + sin((k / 16) * Math.PI * 2) * r };
        if (sure.reach(q) && map.free(q.x, q.y, 14) && offVault(q, 120)) { p.x = q.x; p.y = q.y; break; }
      }
    }
  };
  kept.forEach(free);
  chests.slice(0, chests.length - vaults.length).forEach(free);
  features.forEach((f) => { if (!['house', 'smith', 'folk'].includes(f.kind)) { free(f); f.spots?.forEach(free); } });
  // Stalls stand beside a road, far from the start and from each other. Hidden places are as far from any road as possible.
  const stands: Point[] = [];
  for (let i = 0; i < 20000 && stands.length < 10; i++) {
    const p = anywhere();
    const off = roadGap(p);
    if (off < (plains ? 60 : 34) || off > 150 || gap(p, map.start) < 1000 || !map.free(p.x, p.y, 24) || !clear(p, 420, 420) || !offVault(p, 190) || stands.some((q) => gap(p, q) < 1000) || features.some((f) => gap(f, p) < 150) || kept.some((q) => q.hunt && gap(q, p) < 420) || !sure.reach(p)) continue;
    stands.push(p);
  }
  // Nobody opens a shop next to a nest.
  for (let i = kept.length - 1; i >= 0; i--) if (!kept[i].hunt && stands.some((s) => gap(kept[i], s) < 340)) kept.splice(i, 1);
  const nooks: Point[] = [];
  for (let i = 0; i < 20000 && nooks.length < 3; i++) {
    const p = anywhere();
    // After many tries it becomes less picky.
    if (roadGap(p) < Math.max(60, 420 - i / 60) || gap(p, map.start) < 1500 || !map.free(p.x, p.y, 30) || !clear(p, 450, 420) || !offVault(p, 190) || nooks.some((q) => gap(p, q) < 1500) || [...features, ...chests].some((f) => gap(f, p) < 150) || !sure.reach(p)) continue;
    nooks.push(p);
  }
  return { plan, map, stands, nooks, flows: shape?.flows ?? [], packs: kept, chests, vaults, traps, props, springs, bridges, shrines, features, tasks, home, trails, biomeAt };
}

/** Squares whose middle something of this radius cannot stand on. */
export function blockedGrid(map: GameMap, cell: number, width: number): Uint8Array {
  const w = Math.ceil(map.w / cell);
  const h = Math.ceil(map.h / cell);
  const out = new Uint8Array(w * h);
  const edge = Math.max(0, Math.ceil(map.margin / cell - 0.5));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (y < edge || x < edge || (y + 0.5) * cell > map.h - map.margin || (x + 0.5) * cell > map.w - map.margin) out[y * w + x] = 1;
  for (const o of map.obstacles) {
    const r = o.r + width;
    for (let y = Math.max(0, Math.ceil((o.y - r) / cell - 0.5)); y <= Math.min(h - 1, (o.y + r) / cell - 0.5); y++) {
      const dy = (y + 0.5) * cell - o.y;
      const half = Math.sqrt(Math.max(0, r * r - dy * dy));
      const to = Math.min(w - 1, Math.floor((o.x + half) / cell - 0.5));
      for (let x = Math.max(0, Math.ceil((o.x - half) / cell - 0.5)); x <= to; x++) out[y * w + x] = 1;
    }
  }
  return out;
}

/** Tells which places can be reached on foot from the start, and how to walk between them. */
export function flood(map: GameMap, cell = 14, width = 8): { reach: (p: Point) => boolean; path: (from: Point, to: Point, most?: number) => Point[] } {
  const w = Math.ceil(map.w / cell);
  const h = Math.ceil(map.h / cell);
  const blocked = blockedGrid(map, cell, width);
  // 1 can be reached, 0 not.
  const seen = new Uint8Array(w * h);
  const at = (p: Point) => Math.floor(p.y / cell) * w + Math.floor(p.x / cell);
  const queue = new Int32Array(w * h);
  let end = 1;
  queue[0] = at(map.start);
  seen[queue[0]] = 1;
  for (let i = 0; i < end; i++) {
    const c = queue[i];
    // The border is always blocked, so no square looks across it.
    for (let k = 0; k < 4; k++) {
      const next = k === 0 ? c - 1 : k === 1 ? c + 1 : k === 2 ? c - w : c + w;
      if (seen[next] || blocked[next]) continue;
      seen[next] = 1;
      queue[end++] = next;
    }
  }
  const steps = [-1, 1, -w, w, -w - 1, -w + 1, w - 1, w + 1];
  const back = new Int32Array(w * h).fill(-1);
  /** Every second square on the shortest way, unless it is longer than allowed. */
  const path = (from: Point, to: Point, most = Infinity): Point[] => {
    const start = at(from);
    const goal = at(to);
    if (to.x < 0 || to.y < 0 || to.x > map.w || to.y > map.h) return [];
    const list = queue;
    let last = 1;
    list[0] = start;
    back[start] = start;
    let ring = 1;
    let deep = 0;
    for (let i = 0; i < last && back[goal] < 0; i++) {
      if (i === ring) { ring = last; if (++deep > most) break; }
      for (const d of steps) {
        const next = list[i] + d;
        if (next < 0 || next >= w * h || back[next] >= 0 || (seen[next] !== 1 && next !== goal)) continue;
        // No squeezing through corners.
        if (Math.abs(d) !== 1 && Math.abs(d) !== w && (seen[list[i] + (d > 0 ? w : -w)] !== 1 || seen[list[i] + (Math.abs(d) === w - 1 ? -1 : 1) * Math.sign(d)] !== 1)) continue;
        back[next] = list[i];
        list[last++] = next;
      }
    }
    const out: Point[] = [];
    if (back[goal] >= 0) for (let c = goal; c !== start; c = back[c]) out.push({ x: ((c % w) + 0.5) * cell, y: (Math.floor(c / w) + 0.5) * cell });
    for (let i = 0; i < last; i++) back[list[i]] = -1;
    return out.reverse().filter((_, i) => i % 2 === 0);
  };
  return { reach: (p) => seen[at(p)] === 1, path };
}
