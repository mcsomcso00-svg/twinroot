// The land at work: grass that burns, logs that roll, tides, storms, light, time, games and gates.
// Places are chosen from the seed of the land, so everybody finds them where everybody else does.
import { EVENT, HARD, LANDS, RING } from '../data/land';
import { BUBBLE, CRYSTAL, FLOAT, GAMES, GRASS, HOLE, ICED, LAND_SPOTS, LOG, PORTAL, SAND, STALL, TIDE, VOLCANO, type GameId, type SkyChange, type SpotKind } from '../data/lively';
import { PLAYER, STEP } from '../data/tuning';
import { crowd } from './features';
import { angleTo, cos, dist, hypot, sin } from './exact';
import { hollow, type Land, type Obstacle, type Point } from './map';
import { rng } from './noise';
import type { OpenWorld } from './openworld';
import type { Element, Player } from './types';

const TAU = Math.PI * 2;
/** Something to hit in a game, or a cup. */
export interface Target extends Point { t: number; /** Which hole, or what lies under the cup. */ k: number; up: boolean }
export interface LiveSpot extends Point {
  kind: SpotKind; r: number; a: number; len: number; group: number;
  /** Seconds it is at work, seconds it rests, and whatever it has to count. */
  on: number; rest: number; n: number; by: -1 | 0 | 1; way: 1 | -1;
  hits: number[]; list: Target[]; swaps: [number, number][];
}
export interface Pool extends Point { r: number; t: number; stone: boolean }
export interface Lively { time: number; spots: LiveSpot[]; pools: Pool[]; rocks: (Point & { t: number })[]; warp: [number, number]; told: Set<SpotKind>; zap: number }

const plans = new WeakMap<Land, LiveSpot[]>();
/** Places next to where packs live and where the trails lead, so each of them can be reached. */
function choose(land: Land): LiveSpot[] {
  const { plan, map } = land;
  const random = rng(plan.seed + 777);
  const out: LiveSpot[] = [];
  const index = LANDS.indexOf(plan);
  const pool = [...land.packs, ...land.trails.flat(), ...plan.roads.flat()];
  const far = (p: Point, list: readonly Point[], r: number) => list.every((o) => dist(o, p) > r);
  const wide = (p: Point, r: number) => { let ok = 0; for (let i = 0; i < 12; i++) if (map.free(p.x + cos((i / 12) * TAU) * r, p.y + sin((i / 12) * TAU) * r, 5)) ok++; return ok >= 8; };
  const calm = (p: Point, r: number) => far(p, plan.sites, RING.site + 60 + r) && far(p, plan.altars, RING.altar + 50 + r) && far(p, land.shrines, 170 + r) && far(p, land.tasks, 130 + r) && far(p, plan.gates, 110 + r)
    && far(p, land.features, 60 + r) && far(p, land.chests, 40 + r) && far(p, land.stands, 60 + r) && far(p, land.nooks, 70 + r) && far(p, land.vaults, 80 + r);
  const spot = (kind: SpotKind, p: Point, r: number, group: number): LiveSpot => ({ x: p.x, y: p.y, kind, r, a: random() * TAU, len: 0, group, on: 0, rest: 0, n: 0, by: -1, way: 1, hits: [], list: [], swaps: [] });
  for (const rule of LAND_SPOTS[index] ?? []) {
    const middles: Point[] = [];
    for (let tries = 0; tries < 2600 && middles.length < rule.groups; tries++) {
      const from = pool[Math.floor(random() * pool.length)];
      const p = { x: Math.round(from.x + (random() - 0.5) * 260), y: Math.round(from.y + (random() - 0.5) * 260) };
      // Later on it takes what it can get.
      const gap = tries < 1500 ? 380 : 230;
      if (Math.min(p.x, p.y, plan.w - p.x, plan.h - p.y) < 190 || !map.free(p.x, p.y, 20) || !calm(p, Math.min(rule.r, 60)) || !far(p, out, 150 + rule.r) || !far(p, middles, gap)) continue;
      if (rule.r > 30 && !wide(p, rule.r * 0.8)) continue;
      if (rule.kind === 'hole' && !far(p, land.bridges, rule.r + 70)) continue;
      const group = middles.length;
      const mine: LiveSpot[] = [];
      if (rule.kind === 'log') {
        // The longest free way through this place.
        let best = { len: 0, a: 0, back: 0 };
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI;
          const reach = (s: number) => { let d = 0; while (d < LOG.len / 2 && map.free(p.x + cos(a) * s * (d + 10), p.y + sin(a) * s * (d + 10), LOG.half - 9)) d += 10; return d; };
          const [fore, back] = [reach(1), reach(-1)];
          if (fore + back > best.len) best = { len: fore + back, a, back };
        }
        if (best.len < LOG.least) continue;
        mine.push({ ...spot('log', { x: p.x - cos(best.a) * best.back, y: p.y - sin(best.a) * best.back }, rule.r, group), a: best.a, len: best.len, rest: random() * LOG.wait });
      } else {
        const turn = random() * TAU;
        for (let i = 0; i < rule.each; i++) {
          const q = rule.each === 1 || (rule.kind === 'grass' && i === 0) ? p : { x: p.x + cos(turn + (i / (rule.each - (rule.kind === 'grass' ? 1 : 0))) * TAU) * rule.apart, y: p.y + sin(turn + (i / (rule.each - (rule.kind === 'grass' ? 1 : 0))) * TAU) * rule.apart * 0.8 };
          if (map.free(q.x, q.y, 14)) mine.push(spot(rule.kind, q, rule.r, group));
        }
        if (mine.length < (rule.kind === 'grass' ? 2 : rule.each)) continue;
      }
      if (rule.kind === 'bubble') mine[0].n = group % 3 === 2 ? 1 : 0;
      if (rule.kind === 'portal') mine[0].group = group >> 1;
      middles.push(p);
      out.push(...mine);
    }
    // A gate without another one leads nowhere.
    if (rule.kind === 'portal' && middles.length % 2) out.splice(out.length - 1, 1);
  }
  return out;
}
export function freshLively(land: Land): Lively {
  let plan = plans.get(land);
  if (!plan) plans.set(land, (plan = choose(land)));
  return { time: 0, spots: plan.map((s) => ({ ...s, hits: [], list: [], swaps: [] })), pools: [], rocks: [], warp: [0, 0], told: new Set(), zap: 0 };
}

export const gameOf = (s: LiveSpot): GameId => GAMES[s.group % GAMES.length];
/** Where a log is, and where a bubble has drifted to. */
export const logAt = (s: LiveSpot): Point => ({ x: s.x + cos(s.a) * s.n, y: s.y + sin(s.a) * s.n });
export const bubbleAt = (s: LiveSpot, time: number): Point => ({ x: s.x + cos(time * 0.4 + s.a) * BUBBLE.drift, y: s.y + sin(time * 0.4 + s.a) * BUBBLE.drift * 0.8 });
export const bitAt = (s: LiveSpot, i: number): Point => ({ x: s.x + cos(s.a + (i / FLOAT.bits) * TAU) * FLOAT.bitAt, y: s.y + sin(s.a + (i / FLOAT.bits) * TAU) * FLOAT.bitAt });
/** From 0, dry, to 1, full. */
export function tideAt(time: number): number {
  const t = time % (TIDE.low + TIDE.high + TIDE.turn * 2);
  if (t < TIDE.low) return 0;
  if (t < TIDE.low + TIDE.turn) return (t - TIDE.low) / TIDE.turn;
  if (t < TIDE.low + TIDE.turn + TIDE.high) return 1;
  return 1 - (t - TIDE.low - TIDE.turn - TIDE.high) / TIDE.turn;
}
const sandy = (time: number) => time % (SAND.calm + SAND.storm) >= SAND.calm;
export const stormAt = (w: OpenWorld) => w.landIndex === 3 && sandy(w.lively.time);
export const windAt = (time: number) => Math.floor(time / (SAND.calm + SAND.storm)) * 2.4 + 0.6;
const hot = (time: number) => time % (VOLCANO.calm + VOLCANO.erupt) >= VOLCANO.calm;
export const eruptsAt = (w: OpenWorld) => w.landIndex === 5 && hot(w.lively.time);

/** Whether somebody cannot be seen from far away. */
export function unseen(w: OpenWorld, p: Player): boolean {
  if (stormAt(w)) return true;
  return p.swing === 0 && p.shot === 0 && w.lively.spots.some((s) => s.kind === 'grass' && s.on === 0 && s.rest === 0 && dist(s, p) < s.r);
}
export const sightOf = (w: OpenWorld) => (stormAt(w) ? SAND.sight : GRASS.hide);
/** How much faster or slower the ground makes somebody. */
export function footing(w: OpenWorld, p: Player): number {
  if (w.landIndex !== 2 || p.air > 0 || p.riding) return 1;
  const s = w.lively.spots.find((o) => o.kind === 'shoal' && dist(o, p) < o.r);
  return !s ? 1 : s.on > 0 ? TIDE.skate : tideAt(w.lively.time) > 0.5 ? TIDE.wade : 1;
}
export const lightness = (w: OpenWorld, p: Player) => (w.landIndex === 4 && w.lively.spots.some((s) => s.kind === 'float' && dist(s, p) < s.r) ? FLOAT.leap : 1);

/** One of three sizes of reward. */
export function prize(w: OpenWorld, at: Point, size: 1 | 2 | 3, by?: Player) {
  const level = w.regionLevel(at);
  w.shower(at.x, at.y, size > 1 ? 1 : 0, 1, 1 + size * 2);
  if (w.random() < 0.2 + size * 0.15) w.snack(at);
  if (size > 1) w.dropForAll(at.x, at.y + 12, level, size - 1);
  for (const p of w.players) if (p.active && w.random() < size * 0.15 - 0.05) w.gem(p);
  for (const p of w.players) if (p.active && (!by || p === by)) w.feat(p, 'wild');
  w.events.push({ type: 'lively', what: 'prize', x: at.x, y: at.y, n: size });
}
const force = (w: OpenWorld, at: Point, n: number) => n * w.toughness(at).hp;
const sting = (w: OpenWorld, at: Point, n: number) => Math.round(n * w.toughness(at).damage * HARD[w.hard].damage);
const tell = (w: OpenWorld, what: string, at: Point, n = 0) => w.events.push({ type: 'lively', what, x: at.x, y: at.y, n });
const beat = (t: number, every: number) => Math.floor(t / every) !== Math.floor((t - STEP) / every);
const foesIn = (w: OpenWorld, at: Point, r: number) => w.enemies.filter((e) => !w.untouchable(e) && dist(e, at) < r + w.radius(e));
const grounded = (p: Player) => p.air === 0 && p.dodge === 0 && !p.downed;

// ---- every tick ----

export function stepLively(w: OpenWorld, here: Player[]) {
  const L = w.lively;
  const was = L.time;
  L.time += STEP;
  L.zap = Math.max(0, L.zap - STEP);
  melt(w);
  // Whoever wades along a shore is wet, and lightning likes that.
  if (beat(L.time, 0.25)) for (const e of w.enemies) if (e.awake && e.z === 0 && e.stand === undefined && w.map.near(e.x, e.y).some((o) => o.kind === 'water' && !w.iced.has(o) && dist(o, e) < o.r + w.radius(e) + 9)) e.wet = Math.max(e.wet, 0.6);
  sky(w, here, was);
  for (const s of L.spots) {
    s.rest = Math.max(0, s.rest - STEP);
    const near = here.some((p) => Math.abs(p.x - s.x) < 620 && Math.abs(p.y - s.y) < 620);
    if (!near) { if (s.kind === 'stall' && s.on > 0) { s.on = 0; s.list = []; s.rest = 5; } continue; }
    if (!L.told.has(s.kind) && here.some((p) => dist(p, s) < s.r + 110)) { L.told.add(s.kind); w.events.push({ type: 'hint', kind: s.kind }); }
    WORK[s.kind]?.(w, s, here);
  }
  stepPools(w, here);
}

function sky(w: OpenWorld, here: Player[], was: number) {
  const { time } = w.lively;
  const change = (what: SkyChange) => w.events.push({ type: 'sky', what });
  if (w.landIndex === 2) {
    const [a, b] = [tideAt(was), tideAt(time)];
    if (a === 0 && b > 0) change('tideUp');
    if (a > 0 && b === 0) { change('tideDown'); for (const s of w.lively.spots) if (s.kind === 'shoal') { s.n = 0; s.on = 0; } }
  }
  if (w.landIndex === 3) {
    const [a, b] = [sandy(was), sandy(time)];
    if (!a && b) change('storm');
    if (a && !b) {
      change('calm');
      // The wind uncovers a few of those nearby.
      const p = here[0];
      const list = w.lively.spots.filter((s) => s.kind === 'mound' && s.on === 0).sort((x, y) => dist(x, p) - dist(y, p) || x.x - y.x).slice(0, SAND.mounds);
      for (const s of list) { s.on = SAND.shown; s.n = 0; }
    }
    if (b) {
      const dir = windAt(time);
      for (const p of here) if (grounded(p) && !p.riding && !indoors(w, p)) { p.x += cos(dir) * SAND.wind * STEP; p.y += sin(dir) * SAND.wind * STEP; w.contain(p, PLAYER.radius); }
      for (const e of w.enemies) if (e.awake && e.z === 0 && e.kin < 0) { e.x += cos(dir) * SAND.wind * 0.7 * STEP; e.y += sin(dir) * SAND.wind * 0.7 * STEP; w.contain(e, 8); }
    }
  }
  if (w.landIndex === 5) {
    const [a, b] = [hot(was), hot(time)];
    if (!a && b) change('erupt');
    if (a && !b) change('quiet');
    if (b && beat(time, VOLCANO.every)) {
      const p = here[Math.floor(w.random() * here.length)];
      if (p.downed || indoors(w, p)) return;
      const at = { x: p.x + (w.random() - 0.5) * 2 * VOLCANO.spread, y: p.y + (w.random() - 0.5) * 2 * VOLCANO.spread * 0.8 };
      w.lively.rocks.push({ ...at, t: VOLCANO.warn });
      w.events.push({ type: 'fall-in', x: at.x, y: at.y, r: VOLCANO.r, dur: VOLCANO.warn, sky: 'fire' });
    }
  }
}
/** Around shrines and in villages the weather stays outside. */
const indoors = (w: OpenWorld, p: Point) => w.land.shrines.some((s) => dist(s, p) < 260);

function stepPools(w: OpenWorld, here: Player[]) {
  const L = w.lively;
  for (const r of L.rocks) {
    r.t -= STEP;
    if (r.t > 0) continue;
    w.events.push({ type: 'burst', x: r.x, y: r.y, r: VOLCANO.r });
    for (const p of here) if (dist(p, r) < VOLCANO.r) w.hurtPlayer(p, sting(w, r, VOLCANO.damage), r, 90, true);
    for (const e of foesIn(w, r, VOLCANO.r)) w.harm(e, force(w, r, VOLCANO.foe), 0, r);
    if (!w.map.near(r.x, r.y).some((o) => dist(o, r) < o.r + 8)) L.pools.push({ x: r.x, y: r.y, r: VOLCANO.pool, t: VOLCANO.lasts, stone: false });
  }
  if (L.rocks.length) L.rocks = L.rocks.filter((r) => r.t > 0);
  for (const o of L.pools) {
    o.t -= STEP;
    if (o.stone || !beat(o.t + 99, GRASS.every)) continue;
    for (const p of here) if (grounded(p) && !p.riding && dist(p, o) < o.r - 2) w.hurtPlayer(p, sting(w, o, VOLCANO.burn), o, 20, true);
    for (const e of foesIn(w, o, o.r - 6)) if (e.z === 0 && e.kind !== 'imp' && e.kind !== 'fuse' && e.kind !== 'turtle') w.harm(e, force(w, o, 5), 0, o);
  }
  if (L.pools.length) L.pools = L.pools.filter((o) => o.t > 0);
}

export function melt(w: OpenWorld) {
  if (!w.iced.size) return;
  for (const [o, t] of w.iced) {
    if (t > STEP) { w.iced.set(o, t - STEP); continue; }
    w.iced.delete(o);
    tell(w, 'melt', o, o.r);
  }
  for (const p of w.players) if (p.active && !p.downed) w.sink(p);
}

type Work = (w: OpenWorld, s: LiveSpot, here: Player[]) => void;
const WORK: Partial<Record<SpotKind, Work>> = {
  grass(w, s, here) {
    if (s.on === 0) return;
    const before = s.on;
    s.on = Math.max(0, s.on - STEP);
    const gone = GRASS.burn - s.on;
    if (beat(s.on + 99, GRASS.every)) {
      for (const e of foesIn(w, s, s.r)) { w.harm(e, force(w, s, GRASS.damage), s.by === 1 ? 1 : 0, s); if (e.hp > 0) w.ignite(e, w.players[s.by === 1 ? 1 : 0]); }
      for (const p of here) if (grounded(p) && dist(p, s) < s.r - 6) w.hurtPlayer(p, sting(w, s, 5), s, 30, true);
    }
    if (gone >= GRASS.spread && GRASS.burn - before < GRASS.spread) for (const o of w.lively.spots) if (o !== s && dist(o, s) < GRASS.reach) light(w, o, s.by);
    if (s.on === 0) {
      s.rest = GRASS.grow;
      tell(w, 'burnt', s);
      if (w.random() < GRASS.gift) prize(w, s, 1);
    }
  },
  log(w, s, here) {
    if (s.on === 0) {
      if (s.rest <= LOG.warn && s.rest + STEP > LOG.warn) tell(w, 'creak', logAt(s));
      if (s.rest === 0) { s.on = LOG.speed; s.hits = []; s.by = -1; }
      return;
    }
    s.n += s.way * s.on * STEP;
    const at = logAt(s);
    const touches = (o: Point, r: number) => { const [dx, dy] = [o.x - at.x, o.y - at.y]; return Math.abs(dx * cos(s.a) + dy * sin(s.a)) < s.r + r && Math.abs(dy * cos(s.a) - dx * sin(s.a)) < LOG.half + r * 0.5; };
    if (s.by === -1) for (const p of here) if (grounded(p) && !s.hits.includes(-1 - p.id) && touches(p, 5)) { s.hits.push(-1 - p.id); if (w.hurtPlayer(p, sting(w, s, LOG.damage), { x: at.x - cos(s.a) * s.way * 9, y: at.y - sin(s.a) * s.way * 9 }, 260, true)) tell(w, 'bonk', at); }
    for (const e of w.enemies) if (!w.untouchable(e) && e.z === 0 && !s.hits.includes(e.id) && touches(e, w.radius(e))) {
      s.hits.push(e.id);
      w.harm(e, force(w, s, s.by === -1 ? LOG.foe : LOG.mine), s.by === 1 ? 1 : 0, { x: at.x - cos(s.a) * s.way * 9, y: at.y - sin(s.a) * s.way * 9 });
      if (e.hp > 0) w.daze(e, 0.6);
      tell(w, 'bonk', at);
      if (s.by !== -1) w.feat(w.players[s.by], 'wild');
    }
    if (s.n > 0 && s.n < s.len) return;
    s.n = Math.max(0, Math.min(s.len, s.n));
    s.on = 0;
    s.way = s.n > 0 ? -1 : 1;
    s.rest = LOG.wait;
    tell(w, 'thud', at);
  },
  shoal(w, s, here) {
    const level = tideAt(w.lively.time);
    s.on = Math.max(0, s.on - STEP);
    if (level > 0.5) { if (beat(w.lively.time, 0.25)) for (const e of foesIn(w, s, s.r - 8)) if (e.z === 0) e.wet = Math.max(e.wet, 1); return; }
    const p = level === 0 && s.n === 0 ? here.find((q) => grounded(q) && dist(q, s) < 18) : undefined;
    if (!p) return;
    s.n = 1;
    tell(w, 'clam', s);
    prize(w, s, 1, p);
  },
  mound(w, s, here) {
    if (s.on === 0) return;
    s.on = Math.max(0, s.on - STEP);
    const p = here.find((q) => grounded(q) && !q.riding && dist(q, s) < s.r);
    if (!p) { s.n = Math.max(0, s.n - STEP); return; }
    s.n += STEP;
    if (beat(s.n, 0.2)) tell(w, 'scrape', s);
    if (s.n < SAND.dig) return;
    s.on = s.n = 0;
    w.feat(p, 'dig');
    if (w.random() < SAND.trouble) { w.raid(s, crowd(w, s, 6), w.regionLevel(s) + EVENT.levels, 60); tell(w, 'trouble', s); } else prize(w, s, 2, p);
  },
  float(w, s, here) {
    if (beat(w.lively.time, 0.4)) for (const e of foesIn(w, s, s.r - 8)) { e.marked = Math.max(e.marked, 0.6); w.chill(e, 0.5); }
    if (s.rest > 0) return;
    for (const p of here) if (p.air > 0) for (let i = 0; i < FLOAT.bits; i++) {
      const at = bitAt(s, i);
      if (s.n & (1 << i) || dist(at, p) > 17) continue;
      s.n |= 1 << i;
      tell(w, 'bit', at, i);
      if (s.n !== (1 << FLOAT.bits) - 1) continue;
      s.n = 0;
      s.rest = FLOAT.rest;
      prize(w, s, 2, p);
      return;
    }
  },
  crystal(w, s) {
    if (s.on === 0) return;
    s.on = Math.max(0, s.on - STEP);
    if (beat(w.lively.time, 0.25)) for (const e of foesIn(w, s, CRYSTAL.r)) e.marked = Math.max(e.marked, 0.5);
  },
  bubble(w, s, here) {
    const at = bubbleAt(s, w.lively.time);
    if (s.n === 0) {
      for (const o of w.shots) if (o.owner === -1 && dist(o, at) < s.r) { o.x -= o.vx * STEP * (1 - BUBBLE.slow); o.y -= o.vy * STEP * (1 - BUBBLE.slow); }
      if (beat(w.lively.time, 0.4)) for (const e of foesIn(w, at, s.r - 6)) w.chill(e, 0.5);
    }
    for (const p of here) {
      if (dist(p, at) > s.r || p.downed) continue;
      if (s.n === 0) for (const id of Object.keys(p.cools) as (keyof Player['cools'])[]) p.cools[id] = Math.max(0, (p.cools[id] ?? 0) - BUBBLE.cool * STEP);
      else if (w.nearestFoe(p, 220, (e) => e.awake)) p.rage = Math.min(100, p.rage + BUBBLE.rage * STEP);
    }
  },
  stall: stepStall,
  portal(w, s, here) {
    const { warp, spots } = w.lively;
    for (const p of here) {
      if (spots.indexOf(s) === spots.findIndex((o) => o.kind === 'portal')) warp[p.id] = Math.max(0, warp[p.id] - STEP);
      if (p.downed || warp[p.id] > 0 || dist(p, s) > s.r) continue;
      const other = spots.find((o) => o !== s && o.kind === 'portal' && o.group === s.group);
      if (!other) return;
      w.events.push({ type: 'warp', x: s.x, y: s.y, x2: other.x, y2: other.y });
      for (const q of here) {
        if (q !== p && (q.downed || dist(q, s) > PORTAL.along)) continue;
        q.x = q.px = other.x + (q.id ? 14 : -14);
        q.y = q.py = other.y + 24;
        q.air = 0; q.thrown = null; q.afloat = false;
        q.invuln = Math.max(q.invuln, 0.7);
        warp[q.id] = PORTAL.again;
        w.contain(q, PLAYER.radius);
        q.safeX = q.x; q.safeY = q.y;
      }
      w.feat(p, 'wild');
      return;
    }
  },
  hole(w, s, here) {
    if (s.rest > 0) return;
    const drag = (o: Point, speed: number) => { const d = dist(o, s); const go = Math.min(d, speed * (1.25 - d / s.r) * STEP); const a = angleTo(o, s); o.x += cos(a) * go; o.y += sin(a) * go; };
    for (const p of here) {
      if (!grounded(p) || dist(p, s) > s.r) continue;
      drag(p, HOLE.pull);
      w.contain(p, PLAYER.radius);
      if (dist(p, s) > HOLE.core || !beat(w.lively.time, HOLE.every)) continue;
      w.hurtPlayer(p, sting(w, s, HOLE.hurt), s, 0, true);
      w.fling(p, angleTo(s, p) + 0.4, 250, 0.55);
      tell(w, 'spit', s);
    }
    for (const e of [...w.enemies]) {
      if (w.untouchable(e) || e.boss || e.kin >= 0 || e.kind === 'hole' || dist(e, s) > s.r) continue;
      drag(e, HOLE.foe);
      if (dist(e, s) > HOLE.core + w.radius(e) || !beat(w.lively.time, HOLE.every)) continue;
      w.harm(e, e.maxHp * HOLE.bite * (e.name ? 0.3 : 1), here[0].id, s);
      tell(w, 'chew', s);
      if (e.hp > 0 || ++s.n < HOLE.meals) continue;
      s.n = 0;
      s.rest = HOLE.rest;
      prize(w, s, 2);
      return;
    }
  },
};

// ---- games at the market ----

/** The five places where a head can come up. */
export const moleAt = (s: LiveSpot, k: number): Point => ({ x: s.x + (k - 2) * 30, y: s.y + 52 + (k % 2) * 24 });
export const cupX = (s: LiveSpot, i: number) => s.x + (i - 1) * 36;
function stepStall(w: OpenWorld, s: LiveSpot, here: Player[]) {
  const game = gameOf(s);
  if (s.on === 0) {
    const p = s.rest === 0 ? here.find((q) => grounded(q) && !q.riding && hypot(q.x - s.x, q.y - s.y - 34) < 15) : undefined;
    s.n = p ? s.n + STEP : 0;
    if (!p || s.n < STALL.start) return;
    Object.assign(s, { on: game === 'cups' ? STALL.show + STALL.swaps * STALL.swap + STALL.think : STALL.pops * STALL.every + 1.6, n: 0, by: p.id, hits: [], list: [], swaps: [] });
    if (game === 'cups') {
      const right = Math.floor(w.random() * 3);
      s.list = [0, 1, 2].map((i) => ({ x: cupX(s, i), y: s.y + 62, t: 0, k: i === right ? 1 : 0, up: true }));
      for (let i = 0; i < STALL.swaps; i++) { const a = Math.floor(w.random() * 3); s.swaps.push([a, (a + 1 + Math.floor(w.random() * 2)) % 3]); }
    }
    w.events.push({ type: 'game', game, state: 'start', x: s.x, y: s.y, score: 0 });
    return;
  }
  s.on = Math.max(0, s.on - STEP);
  if (game === 'cups') {
    const t = STALL.show + STALL.swaps * STALL.swap + STALL.think - s.on;
    const turn = (t - STALL.show) / STALL.swap;
    for (const c of s.list) c.up = t < STALL.show - 0.25;
    if (turn >= 0 && turn < STALL.swaps) {
      // Two cups trade places; the list keeps the cups, `hits` remembers who stands where.
      const i = Math.floor(turn);
      if (!s.hits.length) s.hits = [0, 1, 2];
      const [a, b] = s.swaps[i];
      const k = turn - i;
      const [ca, cb] = [s.list[s.hits[a]], s.list[s.hits[b]]];
      const ease = k * k * (3 - 2 * k);
      ca.x = cupX(s, a) + (cupX(s, b) - cupX(s, a)) * ease;
      cb.x = cupX(s, b) + (cupX(s, a) - cupX(s, b)) * ease;
      ca.y = s.y + 62 + sin(k * Math.PI) * 11;
      cb.y = s.y + 62 - sin(k * Math.PI) * 11;
      if (Math.floor(turn + STEP / STALL.swap) > i) { ca.x = cupX(s, b); cb.x = cupX(s, a); ca.y = cb.y = s.y + 62; [s.hits[a], s.hits[b]] = [s.hits[b], s.hits[a]]; }
    }
    if (s.on === 0) finish(w, s, 0);
    return;
  }
  const t = STALL.pops * STALL.every + 1.6 - s.on;
  const n = Math.floor(t / STALL.every);
  if (n !== Math.floor((t - STEP) / STALL.every) && n <= STALL.pops) {
    if (game === 'mole') { const k = Math.floor(w.random() * 5); const at = moleAt(s, k); if (!s.list.some((o) => o.k === k)) s.list.push({ ...at, t: STALL.up, k, up: true }); else s.list.push({ ...moleAt(s, (k + 2) % 5), t: STALL.up, k: (k + 2) % 5, up: true }); }
    else s.list.push({ x: s.x + (w.random() - 0.5) * 150, y: s.y + 104, t: 3, k: n % 4, up: true });
  }
  for (const o of s.list) { o.t -= STEP; if (game === 'balloon') { o.y -= 36 * STEP; o.x += sin(o.t * 3 + o.k) * 14 * STEP; } }
  if (s.list.length) s.list = s.list.filter((o) => o.t > 0);
  if (s.on === 0) finish(w, s, s.n >= STALL.need[2] ? 3 : s.n >= STALL.need[1] ? 2 : s.n >= STALL.need[0] ? 1 : 0);
}
function finish(w: OpenWorld, s: LiveSpot, size: 0 | 1 | 2 | 3) {
  const p = w.players[s.by === 1 ? 1 : 0];
  w.events.push({ type: 'game', game: gameOf(s), state: size ? 'won' : 'lost', x: s.x, y: s.y, score: s.n });
  w.feat(p, 'play');
  Object.assign(s, { on: 0, n: 0, rest: STALL.rest, list: [], hits: [], swaps: [], by: -1 });
  if (size) prize(w, { x: s.x, y: s.y + 40 }, size, p); else w.shower(s.x, s.y + 40, 0, 1, 1);
}

// ---- what people do to it ----

/** A blow lands here. */
export function poke(w: OpenWorld, x: number, y: number, r: number, by: 0 | 1) {
  const L = w.lively;
  const at = { x, y };
  for (const s of L.spots) {
    if (Math.abs(s.x - x) > 420 || Math.abs(s.y - y) > 420) continue;
    if (s.kind === 'crystal' && dist(s, at) < r + s.r) shine(w, s, by);
    if (s.kind === 'log' && s.by === -1) {
      const o = logAt(s);
      if (dist(o, at) > r + LOG.half) continue;
      const p = w.players[by];
      const way = (o.x - p.x) * cos(s.a) + (o.y - p.y) * sin(s.a) >= 0 ? 1 : -1;
      // At the end of its way it can only go back.
      s.way = s.n <= 0 ? 1 : s.n >= s.len ? -1 : way;
      s.on = LOG.kicked;
      s.by = by;
      s.hits = [];
      s.rest = 0;
      tell(w, 'kicked', o);
    }
    if (s.kind === 'stall' && s.on > 0) {
      const game = gameOf(s);
      if (game === 'cups') {
        if (s.on > STALL.think) continue;
        const cup = s.list.find((c) => dist(c, at) < r + 9);
        if (!cup) continue;
        cup.up = true;
        tell(w, cup.k ? 'pop' : 'miss', cup);
        finish(w, s, cup.k ? (w.random() < 0.3 ? 3 : 2) : 0);
        continue;
      }
      for (const o of s.list) if (o.up && dist(o, at) < r + 11) { o.up = false; o.t = Math.min(o.t, 0.12); s.n++; tell(w, 'pop', o, s.n); }
    }
  }
  const stone = L.pools.find((o) => o.stone && dist(o, at) < r + o.r);
  if (stone) { stone.t = 0; tell(w, 'crack', stone); w.shower(stone.x, stone.y, 0, 0, 2); if (w.random() < 0.1) w.gem(w.players[by]); w.feat(w.players[by], 'wild'); }
}

function light(w: OpenWorld, s: LiveSpot, by: -1 | 0 | 1) {
  if (s.kind !== 'grass' || s.on > 0 || s.rest > 0) return;
  s.on = GRASS.burn;
  s.by = by;
  tell(w, 'ignite', s);
}
function shine(w: OpenWorld, s: LiveSpot, by: 0 | 1) {
  if (s.rest > 0) return;
  if (s.on === 0) { tell(w, 'lit', s); for (const e of foesIn(w, s, CRYSTAL.r)) w.daze(e, CRYSTAL.daze); }
  s.on = CRYSTAL.lit;
  const all = w.lively.spots.filter((o) => o.kind === 'crystal' && o.group === s.group);
  if (all.some((o) => o.on === 0)) return;
  for (const o of all) { o.on = 3; o.rest = CRYSTAL.rest; }
  prize(w, { x: all.reduce((n, o) => n + o.x, 0) / all.length, y: all.reduce((n, o) => n + o.y, 0) / all.length }, 2, w.players[by]);
}

/** An element touches the ground here. */
export function affect(w: OpenWorld, x: number, y: number, r: number, el: Element, by: 0 | 1) {
  const L = w.lively;
  const at = { x, y };
  const p = w.players[by];
  const near = (kind: SpotKind) => L.spots.filter((s) => s.kind === kind && dist(s, at) < s.r + r);
  if (el === 'ice') {
    let fresh: Obstacle | null = null;
    for (const o of w.map.near(x, y)) {
      if (!hollow(o) || o.kind === 'pit' || dist(o, at) > o.r + r) continue;
      if (!w.iced.has(o)) fresh = o;
      w.iced.set(o, ICED);
    }
    if (fresh) { tell(w, 'freeze', at, r); if (L.zap === 0) { w.feat(p, 'wild'); L.zap = 1.5; } }
    for (const o of L.pools) if (!o.stone && dist(o, at) < o.r + r) { o.stone = true; o.t = VOLCANO.stone; tell(w, 'stone', o); }
    if (tideAt(L.time) > 0.5) for (const s of near('shoal')) { if (s.on === 0) { tell(w, 'freeze', s, s.r); for (const e of foesIn(w, s, s.r - 8)) w.freeze(e, 1.2); w.feat(p, 'wild'); } s.on = TIDE.ice; }
  }
  if (el === 'ice' || el === 'water') for (const s of near('grass')) if (s.on > 0) { s.on = 0; s.rest = 20; tell(w, 'steam', s); }
  if (el === 'fire') {
    for (const s of near('grass')) if (s.on === 0 && s.rest === 0) { light(w, s, by); w.feat(p, 'wild'); }
    for (const [o] of w.iced) if (dist(o, at) < o.r + r) w.iced.set(o, STEP);
  }
  if (el === 'wind') for (const s of near('grass')) if (s.on > 0) for (const o of L.spots) if (o.kind === 'grass' && dist(o, s) < 190) light(w, o, by);
  if (el === 'spirit') for (const s of near('crystal')) shine(w, s, by);
  if (el === 'storm' && w.landIndex === 2 && L.zap === 0 && tideAt(L.time) > 0.5) for (const s of near('shoal')) {
    const all = foesIn(w, s, s.r - 6);
    if (!all.length) continue;
    L.zap = TIDE.again;
    w.events.push({ type: 'zap', points: [at, ...all.slice(0, 7).map((e) => ({ x: e.x, y: e.y - 6 }))] });
    for (const e of all) w.strike(e, p, w.scaled(p, TIDE.zap), { school: 'none', dir: angleTo(s, e), element: 'storm', skill: true });
    w.feat(p, 'wild');
  }
}
