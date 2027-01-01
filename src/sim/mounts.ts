// What grown mounts do in a fight: their own moves, and how they are fed.
import type { MountId } from '../data/joy';
import { STEP } from '../data/tuning';
import { FOOD_IDS, levelOf, RAISE, SADDLE, STABLE } from '../data/stable';
import { angleTo, cos, dist, sin } from './exact';
import type { Point } from './map';
import { ArtHand, line, runPlan, type Script } from './arts';
import { all, wait } from './twists';
import type { Enemy, Hero, Player } from './types';
import type { Infusion } from '../data/ults';
import type { World } from './world';

const TAU = Math.PI * 2;

export const mountLevel = (hero: Hero, id: MountId | null = hero.mount) => (id ? levelOf(hero.stable[id] ?? 0) : 0);
/** Seconds between two special moves. */
export const moveCool = (hero: Hero) => (hero.mount ? STABLE[hero.mount].move.cool * (mountLevel(hero) >= RAISE.grand ? SADDLE.grand.cool : 1) : 1);
export const moveName = (hero: Hero, id: MountId) => (mountLevel(hero, id) >= RAISE.grand ? STABLE[id].grand : STABLE[id].move.name);
export const gutsOf = (hero: Hero) => SADDLE.guts + Math.floor(mountLevel(hero) / 3) + (hero.mount === 'turtle' ? 3 : 0);

/** Eats until the next level, what it loves first. Says how many bites that took. */
export function feed(hero: Hero, id: MountId): number {
  if (!hero.mounts.includes(id)) return 0;
  const level = mountLevel(hero, id);
  if (level >= RAISE.max) return 0;
  const { loves } = STABLE[id];
  let bites = 0;
  for (const f of [loves, ...FOOD_IDS.filter((o) => o !== loves)]) {
    while ((hero.food[f] ?? 0) > 0 && mountLevel(hero, id) === level) {
      hero.food[f]!--;
      hero.stable[id] = (hero.stable[id] ?? 0) + (f === loves ? RAISE.loved : RAISE.bite);
      bites++;
    }
  }
  return bites;
}
/** How far it would get with everything in the bag. */
export const worthOf = (hero: Hero, id: MountId) => FOOD_IDS.reduce((n, f) => n + (hero.food[f] ?? 0) * (f === STABLE[id].loves ? RAISE.loved : RAISE.bite), 0);

type Plan = (h: ArtHand, k: number) => Script;
const near = (h: ArtHand, r = 220) => h.foe(h.p, r);
const nudge = (h: ArtHand, e: Enemy, speed: number) => h.shove(e, angleTo(h.p, e), speed);

/** `k` is how much wider everything is. */
const MOVES: Record<MountId, Plan> = {
  *snail(h, k) {
    const { p, w } = h;
    w.heal(p, w.maxHp(p) * 0.08 * k);
    yield* all([h.dash(p.facing, 190, 0.5, (e) => { h.hit(e, 34, p, true); w.daze(e, 1.2); nudge(h, e, 240); }, 30 * k), wait(0.5, (t) => { if (Math.floor(t * 14) % 2 === 0) w.events.push({ type: 'slip', x: p.x, y: p.y, r: 16 }); })]);
  },
  *goat(h, k) {
    const { p } = h;
    const m = h.mark('bell', p.x, p.y - 44, 20);
    for (let i = 0; i < 3; i++) {
      const r = (70 + i * 34) * k;
      h.w.events.push({ type: 'slam', x: p.x, y: p.y, r });
      for (const e of h.foes(p, r)) { h.hit(e, 20, p, i === 2); nudge(h, e, 320); }
      yield* wait(0.3, (t) => { m.x = p.x; m.y = p.y - 44; m.angle = (1 - t) * 0.9; });
    }
    h.drip(m);
  },
  *duck(h, k) {
    const { p, w } = h;
    p.air = p.airTime = 0.7; p.invuln = Math.max(p.invuln, 0.9);
    yield* wait(0.66);
    const r = 92 * k;
    h.slam(p, r, 58);
    for (const e of h.foes(p, r)) e.wet = 6;
    for (let i = 0; i < 8; i++) { const at = line(p, (i / 8) * TAU, 52 * k); w.events.push({ type: 'fall-in', x: at.x, y: at.y, r: 24, dur: 0.01, sky: 'water' }); }
  },
  *hare(h, k) {
    const { p, w } = h;
    for (let i = 0; i < 3; i++) {
      const e = near(h, 170);
      const at: Point = e ? { x: e.x, y: e.y } : line(p, p.facing, 60);
      const [dir, far] = [angleTo(p, at), Math.min(150, Math.max(0, dist(p, at) - 12))];
      p.air = p.airTime = 0.34;
      yield* h.dash(dir, far, 0.32);
      w.events.push({ type: 'jump', x: p.x, y: p.y, player: p.id });
      h.slam(p, (44 + i * 10) * k, 30 + i * 8);
    }
  },
  *pig(h, k) {
    const { p, w } = h;
    yield* wait(0.25);
    w.events.push({ type: 'slam', x: p.x, y: p.y, r: 40 });
    const n = Math.round(12 * k);
    for (let i = 0; i < n; i++) h.shot((i / n) * TAU, 250, 30, { kind: 'star', life: 1, r: 6, heavy: true }, p, 2);
    yield* wait(0.1);
  },
  *rhino(h, k) {
    const { p, w } = h;
    const dir = p.facing;
    yield* wait(0.2);
    yield* all([h.dash(dir, 270, 0.5, (e) => { h.hit(e, 64, p, true); h.shove(e, dir, 420); w.daze(e, 0.9); }, 34 * k), wait(0.5, () => w.smash(p.x, p.y, 34, p.id))]);
    h.slam(p, 60 * k, 20);
  },
  *fox(h, k) {
    const { p } = h;
    const lamps = Array.from({ length: 6 }, () => h.mark('blade', p.x, p.y, 10, 0, 0xffb04a));
    const at = { x: p.x, y: p.y };
    yield* h.linger(at, 62 * k, 2.4, 0.4, 9, undefined, (t) => {
      at.x = p.x; at.y = p.y;
      lamps.forEach((m, i) => { const a = t * 4 + (i / 6) * TAU; m.x = p.x + cos(a) * 46 * k; m.y = p.y + sin(a) * 40 * k - 6; m.angle = a + 1.5; });
    });
    h.marks.length = 0;
    for (const m of lamps) { const e = h.foe(m, 240); h.shot(e ? angleTo(m, e) : angleTo(p, m), 300, 22, { kind: 'orb', life: 1, home: 6, burst: 24 }, m); }
  },
  *dragon(h, k) {
    const { p, w } = h;
    for (let i = 0; i < 12; i++) {
      for (const s of [-0.24, 0, 0.24]) h.shot(p.facing + s + h.random(0.14), 250, 6.5, { kind: 'orb', life: 0.5 * k, r: 7, burn: true, burst: 12 }, line(p, p.facing, 18), 2);
      if (i % 4 === 0) w.events.push({ type: 'charge', x: p.x + cos(p.facing) * 20, y: p.y + sin(p.facing) * 20 });
      yield* wait(0.09);
    }
  },
  *turtle(h, k) {
    const { p, w } = h;
    yield* h.linger(p, 64 * k, 2.4, 0.3, 10, (e) => nudge(h, e, 130), () => {
      p.invuln = Math.max(p.invuln, 0.12);
      for (const s of w.shots) if (s.owner < 0 && dist(s, p) < 66 * k) { s.owner = p.id; s.vx = -s.vx; s.vy = -s.vy; s.damage = h.power * 16; s.hits = []; w.events.push({ type: 'guarded', x: s.x, y: s.y, player: p.id }); }
    });
  },
  *crab(h, k) {
    const { p, w } = h;
    for (const s of [-1, 1, 0]) {
      const at = line(p, p.facing + s * 0.5, 42);
      for (const a of s ? [p.facing + s * 1.1] : [p.facing + 0.9, p.facing - 0.9]) h.cut(at, a, 40 * k, 0xff8a4a);
      h.blast(at, (s ? 44 : 58) * k, s ? 26 : 44, !s);
      if (s) h.pull(line(p, p.facing, 50), 100 * k, 90);
      w.smash(at.x, at.y, 40, p.id);
      yield* wait(0.24);
    }
  },
  *panda(h, k) {
    const { p, w } = h;
    const dir = p.facing;
    yield* wait(0.35);
    for (let d = 24; d < 210 * k; d += 30) { const at = line(p, dir, d); w.events.push({ type: 'slam', x: at.x, y: at.y, r: 30 }); w.smash(at.x, at.y, 28, p.id); }
    for (const e of h.foes(p, 215 * k)) {
      const [dx, dy] = [e.x - p.x, e.y - p.y];
      if (dx * cos(dir) + dy * sin(dir) > -6 && Math.abs(dy * cos(dir) - dx * sin(dir)) < 30 * k + w.radius(e)) { h.hit(e, 62, p, true); w.daze(e, 1.1); }
    }
    p.mana = Math.min(w.maxMana(p), p.mana + w.maxMana(p) * 0.25);
  },
  *bus(h, k) {
    const { p, w } = h;
    for (const q of h.friends()) for (const id of Object.keys(q.cools) as (keyof Player['cools'])[]) q.cools[id] = Math.max(0, (q.cools[id] ?? 0) - 3);
    w.events.push({ type: 'charge', x: p.x, y: p.y });
    const dir = p.facing;
    yield* h.dash(dir, 320, 0.62, (e) => { h.hit(e, 56, p, true); h.shove(e, dir + (sin(angleTo(p, e) - dir) > 0 ? 1.1 : -1.1), 380); }, 36 * k);
  },
  *cat(h, k) {
    const { p, w } = h;
    for (let i = 0; i < Math.round(10 * k); i++) {
      const list = h.foes(p, 190);
      const e = list.length ? list[Math.floor(w.random() * list.length)] : null;
      const at = e ? { x: e.x, y: e.y } : line(p, w.random() * TAU, 30 + w.random() * 90);
      w.events.push({ type: 'fall-in', x: at.x, y: at.y, r: 26, dur: 0.01, sky: 'star' });
      h.blast(at, 30 * k, 22, true);
      yield* wait(0.1);
    }
  },
  *lion(h, k) {
    const { p, w } = h;
    const r = 150 * k;
    w.events.push({ type: 'slam', x: p.x, y: p.y, r });
    for (const e of h.foes(p, r)) { h.hit(e, 42, p, true); w.daze(e, 1.6); nudge(h, e, 240); }
    p.rage = Math.min(100, p.rage + 12);
    p.fury = Math.max(p.fury, 4);
    yield* wait(0.1);
  },
  *goose(h, k) {
    const { p, w } = h;
    for (const q of h.friends()) w.heal(q, w.maxHp(q) * 0.1 * k);
    p.air = p.airTime = 0.9;
    for (let i = 0; i < 7; i++) {
      for (const s of [-1, 1]) { const a = p.facing + s * (0.3 + i * 0.36); h.shot(a, 270, 17, { kind: 'orb', life: 0.75 * k, r: 7, burn: true, burst: 20 }, line(p, a, 14), 2); }
      yield* wait(0.08);
    }
  },
  *deer(h, k) {
    const { p, w } = h;
    for (let i = 0; i < Math.round(12 * k); i++) {
      const e = near(h, 280);
      h.shot(e ? angleTo(p, e) + h.random(1.6) : w.random() * TAU, 280, 21, { kind: 'star', life: 1.4, home: 8 }, { x: p.x, y: p.y - 10 }, 1);
      yield* wait(0.09);
    }
  },
  *loong(h, k) {
    const { p, w } = h;
    p.air = p.airTime = 1.1; p.invuln = Math.max(p.invuln, 1.1);
    for (let i = 0; i < 6; i++) { const e = near(h, 240); h.bolt(e ? { x: e.x, y: e.y } : line(p, w.random() * TAU, 50), 38 * k, 24); yield* wait(0.17); }
    const at = { x: p.x, y: p.y };
    const m = h.mark('rain', at.x, at.y, 80 * k, 0, 0x8ae8d0);
    yield* h.linger(at, 80 * k, 2, 0.5, 6, (e) => { e.wet = 5; }, (t) => { if (Math.floor(t * 2) !== Math.floor((t - STEP) * 2)) for (const q of h.friends(90 * k)) q.mana = Math.min(w.maxMana(q), q.mana + w.maxMana(q) * 0.07); });
    h.drip(m);
  },
  *tabby(h, k) {
    const { p, w } = h;
    const [from, dir] = [{ x: p.x, y: p.y }, p.facing];
    for (let i = 1; i <= 3; i++) {
      const at = line(from, dir, i * 56);
      const m = h.mark('cart', at.x, at.y - 130, 26, Math.PI / 2, 0xe8ecf4);
      yield* wait(0.16, (t) => { m.y = at.y - 130 * (1 - t * t); });
      h.drip(m);
      h.slam(at, 46 * k, 26 + i * 6);
      for (const e of h.foes(at, 46 * k)) w.daze(e, 1.2);
      w.smash(at.x, at.y, 40, p.id);
    }
  },
  *robin(h, k) {
    const { p, w } = h;
    for (const q of h.friends()) w.heal(q, w.maxHp(q) * 0.12 * k);
    const up = Array.from({ length: Math.round(10 * k) }, (_, i) => h.mark('lantern', p.x + cos(i * 2.4) * 40, p.y + sin(i * 2.4) * 30 - 10, 8, 0, 0xff6a3a));
    yield* wait(0.6, () => { for (const m of up) m.y -= 46 * STEP; });
    for (const m of up) { const e = h.foe(m, 280); h.drip(m); h.shot(e ? angleTo(m, e) : w.random() * TAU, 290, 19, { kind: 'orb', life: 1.3, home: 8, burst: 26, burn: true }, m); yield* wait(0.05); }
  },
  *mill(h, k) {
    const { p, w } = h;
    const m = h.mark('whirl', p.x, p.y, 84 * k, 0, 0xb8d0d0);
    yield* h.linger(p, 78 * k, 2.2, 0.28, 9, undefined, (t) => { m.x = p.x; m.y = p.y; m.angle = t * 6; p.invuln = Math.max(p.invuln, 0.1); h.pull(p, 130 * k, 26); });
    h.drip(m);
    for (const q of h.friends(200)) { q.shield = Math.max(q.shield, w.maxHp(q) * 0.16); q.shieldT = Math.max(q.shieldT, 7); }
  },
  *unicorn(h, k) {
    const { p, w } = h;
    const steps: Point[] = [];
    yield* all([h.dash(p.facing, 280, 0.64, (e) => h.hit(e, 30, p, true), 30 * k), wait(0.64, (t) => { if (steps.length < Math.floor(t * 8)) steps.push({ x: p.x, y: p.y }); })]);
    const marks = steps.map((o) => h.mark('pool', o.x, o.y, 12, 0, 0xffe08a));
    for (const m of marks) { h.drip(m); h.boom(m, 48 * k, 24); w.events.push({ type: 'fall-in', x: m.x, y: m.y, r: 20, dur: 0.01, sky: 'star' }); yield* wait(0.06); }
  },
  *cart(h, k) {
    const { p, w } = h;
    const [from, dir] = [{ x: p.x, y: p.y }, p.facing];
    yield* wait(0.15);
    for (let i = 1; i <= 4; i++) {
      const at = line(from, dir, i * 44);
      const r = (24 + i * 11) * k;
      w.events.push({ type: 'slam', x: at.x, y: at.y, r });
      for (const e of h.foes(at, r)) { h.hit(e, 16, from, true); w.daze(e, 0.8); nudge(h, e, 120); }
      for (const s of [-0.4, 0, 0.4]) h.shot(dir + s, 260, 8, { kind: 'orb', life: 0.6 * k, r: 6 }, at, 1);
      yield* wait(0.1);
    }
  },
};
const ELEMENT: Partial<Record<MountId, Infusion>> = { duck: 'water', fox: 'fire', dragon: 'fire', goose: 'fire', deer: 'spirit', goat: 'wind', lion: 'none', loong: 'storm', robin: 'fire', mill: 'water', unicorn: 'spirit' };

/** The special move of the mount somebody sits on. */
export function mountMove(w: World, p: Player) {
  const { hero } = p;
  const id = hero.mount!;
  const level = mountLevel(hero);
  const grand = level >= RAISE.grand;
  p.trick = moveCool(hero);
  w.events.push({ type: 'trick', player: p.id, mount: id, name: moveName(hero, id) });
  runPlan(w, p, [ELEMENT[id] ?? 'none'], (h) => {
    h.power *= (1 + RAISE.power * (level - RAISE.move)) * (grand ? SADDLE.grand.power : 1);
    return MOVES[id](h, h.wide * (grand ? SADDLE.grand.wide : 1));
  });
}

/** Ramming somebody: fast, and nobody can touch the rider for a moment. */
export function stepRush(w: World, p: Player) {
  p.rush = Math.max(0, p.rush - STEP);
  for (const e of [...w.enemies]) {
    if (w.untouchable(e) || p.rammed.includes(e.id) || dist(e, p) > SADDLE.rush.r + w.radius(e)) continue;
    p.rammed.push(e.id);
    w.strike(e, p, w.scaled(p, SADDLE.rush.damage * (1 + RAISE.power * (mountLevel(p.hero) - 1))), { school: 'melee', heavy: true, dir: p.rushDir, skill: true });
  }
  w.smash(p.x, p.y, 20, p.id);
}
