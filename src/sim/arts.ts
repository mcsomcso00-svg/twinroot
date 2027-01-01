// What the arts of the weapons do, each as a small script, the same way ultimates run.
import { ART, MADE_OF, type ArtId } from '../data/arts';
import { STEP } from '../data/tuning';
import type { Infusion } from '../data/ults';
import { WEAPONS } from '../data/weapons';
import { angleTo, atan2, cos, dist, sin } from './exact';
import type { Point } from './map';
import { WET } from './mix';
import { addSpell } from './spells';
import { all, later, wait } from './twists';
import type { Enemy, Player, Shot } from './types';
import { Hand, infusions, timed, type Act, type Mark } from './ults';
import { light } from './ways';
import type { World } from './world';

const TAU = Math.PI * 2;
export type Script = Generator<void, void, void>;
const COLD = 0xa8e8ff;
const WHITE = 0xfff6e0;

/** Everything the scripts share, on top of what ultimates have. */
export class ArtHand extends Hand {
  /** Moves the player in a line and touches whoever is on the way once. */
  *dash(dir: number, far: number, time: number, each?: (e: Enemy) => void, r = 24): Script {
    const { w, p } = this;
    const done = new Set<number>();
    p.facing = dir;
    yield* wait(time, () => {
      p.invuln = Math.max(p.invuln, 0.18);
      p.x += cos(dir) * (far / time) * STEP;
      p.y += sin(dir) * (far / time) * STEP;
      w.contain(p, 7);
      if (each) for (const e of this.foes(p, r * this.wide)) if (!done.has(e.id)) { done.add(e.id); each(e); }
    });
  }
  /** Strikes everybody in a circle again and again while it lasts. */
  *linger(at: Point, r: number, time: number, every: number, damage: number, each?: (e: Enemy) => void, move?: (t: number) => void): Script {
    let beat = 0;
    for (let t = 0; t < time; t += STEP) {
      move?.(t);
      beat += STEP;
      if (beat >= every) {
        beat -= every;
        for (const e of this.foes(at, r)) { this.hit(e, damage, at); each?.(e); }
      }
      yield;
    }
  }
  /** Whoever is light moves, heavy ones only a little, bosses not at all. */
  shove(e: Enemy, dir: number, speed: number) {
    if (e.boss) return;
    const k = light(e) ? 1 : 0.4;
    e.kx += cos(dir) * speed * k;
    e.ky += sin(dir) * speed * k;
  }
  pull(at: Point, r: number, speed: number) { for (const e of this.foes(at, r)) if (dist(e, at) > 14) this.shove(e, angleTo(e, at), speed); }
  shot(dir: number, speed: number, damage: number, extra: Partial<Shot>, from: Point = this.p, pierce = 0) {
    const { w, p } = this;
    w.addShot(p.id, from.x, from.y, dir, speed, damage * this.power, pierce, { school: this.school, skill: true, element: this.kinds[0] === 'none' || this.kinds[0] === 'venom' ? undefined : this.kinds[0], burn: this.kinds[0] === 'fire', ...extra });
  }
  mark(shape: Mark['shape'], x: number, y: number, r: number, angle = 0, colour = this.colour): Mark {
    const m: Mark = { shape, x, y, r, angle, colour };
    this.marks.push(m);
    return m;
  }
  drip(m: Mark) { const at = this.marks.indexOf(m); if (at >= 0) this.marks.splice(at, 1); }
  friends(range = 400) { return this.w.players.filter((q) => q.active && !q.downed && dist(q, this.p) < range); }
  cut(from: Point, dir: number, len: number, colour = this.colour) {
    this.w.events.push({ type: 'cut', x: from.x - cos(dir) * len, y: from.y - sin(dir) * len, x2: from.x + cos(dir) * len, y2: from.y + sin(dir) * len, colour });
  }
  boom(at: Point, r: number, damage: number, heavy = true) { this.w.events.push({ type: 'burst', x: at.x, y: at.y, r }); this.blast(at, r, damage, heavy); }
  slam(at: Point, r: number, damage: number) { this.w.events.push({ type: 'slam', x: at.x, y: at.y, r }); this.blast(at, r, damage); }
  bolt(at: Point, r: number, damage: number) { this.w.events.push({ type: 'fall-in', x: at.x, y: at.y, r, dur: 0.01, sky: 'bolt' }); this.boom(at, r, damage); }
  /** Somebody to go for: near the place first, near the player otherwise. */
  foe(near: Point, range = 200) { return this.w.nearestFoe(near, range) ?? this.w.nearestFoe(this.p, range); }
  random(spread: number) { return (this.w.random() - 0.5) * spread; }
}

type Plan = (h: ArtHand, spot: Point) => Script;
export const line = (from: Point, dir: number, far: number): Point => ({ x: from.x + cos(dir) * far, y: from.y + sin(dir) * far });

const PLANS: Record<ArtId, Plan> = {
  // ---- sword ----
  *swallow(h, spot) {
    const { p } = h;
    const dir = p.facing;
    yield* h.dash(dir, Math.min(150, Math.max(60, dist(p, spot) + 26)), 0.16, (e) => { h.cut(e, dir + 0.7, 26); h.hit(e, 30, p, true); });
    yield* wait(0.1);
    p.facing = dir + Math.PI;
    h.cut(p, dir + 1.3, 46);
    h.blast(p, 50 * h.wide, 26);
  },
  *bladering(h) {
    const { p } = h;
    const blades = [0, 1, 2, 3].map(() => h.mark('blade', p.x, p.y, 13));
    const at = { x: p.x, y: p.y };
    yield* h.linger(at, 58 * h.wide, 5, 0.5, 9, undefined, (t) => {
      at.x = p.x; at.y = p.y;
      blades.forEach((b, i) => { const a = t * 4.6 + (i / 4) * TAU; b.x = p.x + cos(a) * 44 * h.wide; b.y = p.y + sin(a) * 44 * h.wide; b.angle = a + 1.5; });
    });
    h.marks.length = 0;
    for (let i = 0; i < 4; i++) { const foe = h.w.nearestFoe(blades[i], 220); h.shot(foe ? angleTo(blades[i], foe) : (i / 4) * TAU, 420, 16, { kind: 'wave', r: 6, life: 0.6 }, blades[i], 3); }
  },
  *tenfold(h, spot) {
    const rows: Script[] = [];
    for (let i = 0; i < 26; i++) rows.push(later(i * 0.075, (function* () {
      const mid = h.foe(spot) ?? spot;
      yield* h.drop({ x: mid.x + h.random(120), y: mid.y + h.random(96) }, 24 * h.wide, 13, 'sword', 0.3);
    })()));
    yield* all(rows);
    yield* h.drop(h.foe(spot) ?? spot, 92 * h.wide, 88, 'sword', 0.5);
  },
  // ---- hammer ----
  *hurl(h) {
    const { p, w } = h;
    const dir = p.facing;
    const m = h.mark('hammer', p.x, p.y, 16, 0, WHITE);
    for (const back of [false, true]) {
      const done = new Set<number>();
      const from = { x: m.x, y: m.y };
      const far = line(p, dir, 170);
      yield* wait(0.38, (k) => {
        const to = back ? p : far;
        const s = back ? k * k : 1 - (1 - k) * (1 - k);
        m.x = from.x + (to.x - from.x) * s; m.y = from.y + (to.y - from.y) * s; m.angle += 0.5;
        for (const e of h.foes(m, 24 * h.wide)) if (!done.has(e.id)) { done.add(e.id); h.hit(e, back ? 24 : 32, from, true); }
        w.smash(m.x, m.y, 20, p.id);
      });
    }
  },
  *furrow(h) {
    const { p, w } = h;
    const from = { x: p.x, y: p.y };
    const done = new Set<number>();
    for (let k = 1; k <= 8; k++) {
      const at = line(from, p.facing, k * 28);
      w.events.push({ type: 'fall-in', x: at.x, y: at.y, r: 26, dur: 0.01, sky: 'rock' }, { type: 'burst', x: at.x, y: at.y, r: 26 });
      for (const e of h.foes(at, 28 * h.wide)) if (!done.has(e.id)) { done.add(e.id); h.hit(e, 52, from, true); w.daze(e, 1.6); }
      w.smash(at.x, at.y, 26, p.id);
      yield* wait(0.06);
    }
  },
  *landslide(h) {
    const { p } = h;
    const from = { x: p.x, y: p.y };
    const rows: Script[] = [];
    for (let i = 0; i < 9; i++) rows.push(later(i * 0.22, (function* () {
      const at = line(line(from, p.facing, 30 + (i % 3) * 52 + i * 6), p.facing + Math.PI / 2, [0, -44, 44][i % 3]);
      yield* h.drop(at, (30 + i * 4) * h.wide, 34 + i * 5, 'rock', 0.4);
      for (const e of h.foes(at, 40)) h.w.daze(e, 0.9);
    })()));
    yield* all(rows);
  },
  // ---- daggers ----
  *fanknives(h) {
    for (let i = 0; i < 9; i++) h.shot(h.p.facing + (i - 4) * 0.13, 420, 9, { kind: 'arrow', life: 0.34 }, h.p, 1);
    yield* wait(0.05);
  },
  *smoke(h) {
    const { p, w } = h;
    for (let i = 0; i < 3; i++) w.events.push({ type: 'burst', x: p.x + h.random(20), y: p.y + h.random(16), r: 46 });
    for (const e of h.foes(p, 70)) { h.hit(e, 12, p); w.daze(e, 1); }
    p.invuln = Math.max(p.invuln, 1.3);
    p.gale = Math.max(p.gale, 2.4);
    p.deadly = Math.max(p.deadly, 2.2);
    yield* h.linger({ x: p.x, y: p.y }, 0, 1.3, 9, 0);
  },
  *thousand(h, spot) {
    const { p, w } = h;
    const c = h.foe(spot) ?? spot;
    for (let i = 0; i < 18; i++) {
      const a = i * 2.05;
      const mid = h.foe(c) ?? c;
      const from = line(mid, a, 74);
      const ghost = h.mark('hero', from.x, from.y, 8, a + Math.PI, i % 2 ? 0xb080ff : 0x8060d0);
      h.cut(mid, a, 74, 0xd0b0ff);
      for (const e of h.foes(mid, 44 * h.wide)) h.hit(e, 14, from, i % 4 === 3);
      if (i > 4) h.drip(h.marks[0]);
      ghost.angle = a;
      p.invuln = Math.max(p.invuln, 0.25);
      yield* wait(0.085);
    }
    h.marks.length = 0;
    if (w.nearestFoe(c, 90)) h.jump(c);
    h.slam(p, 70 * h.wide, 74);
  },
  // ---- sabres ----
  *spindash(h) {
    const { p } = h;
    const spin = h.mark('blade', p.x, p.y, 15);
    for (let i = 0; i < 2; i++) {
      const foe = h.foe(p, 180);
      yield* all([h.dash(i && foe ? angleTo(p, foe) : p.facing, 120, 0.26, (e) => { h.hit(e, 21, p, true); h.cut(e, h.w.random() * TAU, 24); }, 30), wait(0.26, () => { spin.x = p.x; spin.y = p.y - 4; spin.angle += 0.9; })]);
    }
  },
  *bladewind(h) {
    const { p } = h;
    const at = { x: p.x, y: p.y };
    let n = 0;
    const ring = h.mark('ring', p.x, p.y, 54 * h.wide, 0, WHITE);
    yield* h.linger(at, 54 * h.wide, 6, 0.3, 6.5, undefined, () => {
      at.x = ring.x = p.x; at.y = ring.y = p.y; ring.angle += 0.2;
      if (n++ % 9 === 0) { const a = n * 0.9; h.cut(line(p, a, 40 * h.wide), a + Math.PI / 2, 22, WHITE); }
    });
  },
  *twindragon(h) {
    const { p } = h;
    const from = { x: p.x, y: p.y };
    const dir = p.facing;
    const done = new Map<number, number>();
    const tails = [-1, 1].map((s) => ({ s, body: Array.from({ length: 9 }, (_, i) => h.mark('scale', from.x, from.y, 13 - i, 0, s > 0 ? 0xff8a5a : 0x6ac8ff)) }));
    for (let t = 0; t < 3; t += STEP) {
      for (const d of tails) {
        const along = t < 1.5 ? t / 1.5 : 2 - t / 1.5;
        const side = sin(t * 5.2) * 62 * d.s;
        const head = line(line(from, dir, 250 * along), dir + Math.PI / 2, side);
        for (let i = d.body.length - 1; i > 0; i--) { const a = d.body[i]; const b = d.body[i - 1]; a.x += (b.x - a.x) * 0.34; a.y += (b.y - a.y) * 0.34; }
        d.body[0].angle = angleTo(d.body[0], head);
        d.body[0].x = head.x; d.body[0].y = head.y;
        for (const e of h.foes(head, 32 * h.wide)) if (t - (done.get(e.id) ?? -1) > 0.24) { done.set(e.id, t); h.hit(e, 24, from, true); }
      }
      yield;
    }
    h.slam(from, 80 * h.wide, 46);
  },
  // ---- three blades ----
  *threethrow(h) {
    const { p } = h;
    const marks = [-0.35, 0, 0.35].map((turn) => ({ turn, m: h.mark('blade', p.x, p.y, 13) }));
    const dir = p.facing;
    for (const phase of [0, 1, 2]) {
      const done = new Set<number>();
      const from = marks.map(({ m }) => ({ x: m.x, y: m.y }));
      const o = { x: p.x, y: p.y };
      yield* wait([0.28, 0.45, 0.32][phase], (k) => marks.forEach(({ turn, m }, i) => {
        m.angle += 0.7;
        if (phase !== 1) { const to = phase ? p : line(o, dir + turn, 130); m.x = from[i].x + (to.x - from[i].x) * k; m.y = from[i].y + (to.y - from[i].y) * k; }
        for (const e of h.foes(m, 20 * h.wide)) if (!done.has(e.id)) { done.add(e.id); h.hit(e, 17, m, phase === 2); }
      }));
    }
  },
  *sheath(h) {
    const { p, w } = h;
    w.events.push({ type: 'charge', x: p.x, y: p.y });
    yield* wait(0.45, () => { p.invuln = Math.max(p.invuln, 0.12); });
    const from = { x: p.x, y: p.y };
    for (const e of h.foes(from, 128 * h.wide)) if (cos(angleTo(from, e) - p.facing) > 0.1) h.hit(e, 66, from, true);
    for (const k of [62, 92, 122]) h.cut(line(from, p.facing, k * 0.8), p.facing + Math.PI / 2, k * 0.8 * h.wide);
    for (let k = 20; k < 120; k += 30) w.smash(from.x + cos(p.facing) * k, from.y + sin(p.facing) * k, 30, p.id);
  },
  *midnight(h, spot) {
    const { p, w } = h;
    const c = h.foe(spot) ?? spot;
    const dark = h.mark('dark', c.x, c.y, 130 * h.wide);
    p.invuln = Math.max(p.invuln, 1.6);
    yield* wait(0.35);
    for (let i = 0; i < 12; i++) {
      for (const e of h.foes(dark, 130 * h.wide)) { h.cut(e, i * 1.1 + e.id, 36 + i * 2, WHITE); h.hit(e, i === 11 ? 90 : 16, line(e, i, 10), i === 11); }
      yield* wait(i === 10 ? 0.4 : 0.085);
    }
    h.marks.length = 0;
    w.events.push({ type: 'slam', x: c.x, y: c.y, r: 110 });
  },
  // ---- four blades ----
  *kickflurry(h) {
    const { p, w } = h;
    for (let i = 0; i < 6; i++) {
      const at = line(p, p.facing, 30);
      w.events.push({ type: 'kick', player: p.id, x: at.x + h.random(20), y: at.y + h.random(16), hit: true });
      for (const e of h.foes(at, 34 * h.wide)) { h.hit(e, i === 5 ? 18 : 7.5, p, i === 5); if (i === 5) w.daze(e, 1); }
      p.x += cos(p.facing) * 4; p.y += sin(p.facing) * 4; w.contain(p, 7);
      yield* wait(0.07);
    }
  },
  *top(h) {
    const { p } = h;
    const blades = [0, 1, 2, 3].map(() => h.mark('blade', p.x, p.y, 12));
    const at = { x: p.x, y: p.y };
    yield* h.linger(at, 46 * h.wide, 2.6, 0.2, 7, undefined, (t) => {
      at.x = p.x; at.y = p.y;
      p.invuln = Math.max(p.invuln, 0.06);
      h.pull(p, 130, 13);
      blades.forEach((b, i) => { const a = t * 15 + (i / 4) * TAU; b.x = p.x + cos(a) * 30; b.y = p.y + sin(a) * 24 - 6; b.angle = a + 1.5; });
    });
  },
  *eightarms(h) {
    const { p } = h;
    for (let ring = 0; ring < 5; ring++) {
      p.invuln = Math.max(p.invuln, 0.5);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + ring * 0.2;
        h.cut(line(p, a, (34 + ring * 16) * h.wide), a + Math.PI / 2, 20 + ring * 4);
      }
      h.blast(p, (54 + ring * 17) * h.wide, ring === 4 ? 78 : 36);
      yield* wait(0.24);
    }
    for (let i = 0; i < 8; i++) h.shot((i / 8) * TAU, 360, 26, { kind: 'wave', r: 10, life: 0.6, heavy: true }, p, 9);
  },
  // ---- spear ----
  *javelin(h) {
    h.shot(h.p.facing, 620, 50, { kind: 'wave', r: 7, life: 0.75, heavy: true }, h.p, 99);
    const from = { x: h.p.x, y: h.p.y };
    h.w.events.push({ type: 'cut', x: from.x, y: from.y, x2: from.x + cos(h.p.facing) * 200, y2: from.y + sin(h.p.facing) * 200, colour: WHITE });
    yield* wait(0.05);
  },
  *vault(h, spot) {
    const { p, w } = h;
    const far = Math.min(170, Math.max(80, dist(p, spot)));
    p.air = p.airTime = 0.55;
    p.thrown = { vx: (cos(p.facing) * far) / 0.55, vy: (sin(p.facing) * far) / 0.55 };
    p.invuln = Math.max(p.invuln, 0.6);
    w.events.push({ type: 'jump', x: p.x, y: p.y, player: p.id, spring: true });
    yield* wait(0.56);
    const at = { x: p.x, y: p.y };
    w.events.push({ type: 'fall-in', x: at.x, y: at.y, r: 30, dur: 0.01, sky: 'spear' });
    h.slam(at, 66 * h.wide, 50);
  },
  *dragonrise(h, spot) {
    const { w } = h;
    const c = { x: spot.x, y: spot.y };
    const body = Array.from({ length: 14 }, (_, i) => h.mark('scale', h.p.x, h.p.y, 16 - i * 0.8, 0, 0xffd76a));
    for (let pass = 0; pass < 6; pass++) {
      const foe = h.foe(c);
      const a = pass * 2.2;
      const mid = foe ?? c;
      const [from, to] = [line(mid, a, 130), line(mid, a + Math.PI, 130)];
      const done = new Set<number>();
      yield* wait(0.42, (k) => {
        for (let i = body.length - 1; i > 0; i--) { const [x, y] = [body[i - 1].x, body[i - 1].y]; body[i].x += (x - body[i].x) * 0.42; body[i].y += (y - body[i].y) * 0.42; }
        const head = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k };
        body[0].angle = a + Math.PI; body[0].x = head.x; body[0].y = head.y;
        for (const e of h.foes(head, 32 * h.wide)) if (!done.has(e.id)) { done.add(e.id); h.hit(e, 46, from, true); }
      });
      w.events.push({ type: 'burst', x: to.x, y: to.y, r: 30 });
    }
  },
  // ---- bow ----
  *bombarrow(h, spot) {
    const { w } = h;
    const foe = h.foe(spot, 260);
    const at = foe ? { x: foe.x, y: foe.y } : { ...spot };
    w.events.push({ type: 'cut', x: h.p.x, y: h.p.y - 8, x2: at.x, y2: at.y - 8, colour: WHITE });
    const m = h.mark('nail', at.x, at.y, 10, h.p.facing, 0xff5a3a);
    if (foe) h.hit(foe, 10, h.p);
    yield* wait(0.9, () => { if (foe && foe.hp > 0) { at.x = m.x = foe.x; at.y = m.y = foe.y; } });
    h.marks.length = 0;
    for (let i = 0; i < 5; i++) { h.boom({ x: at.x + h.random(44), y: at.y + h.random(36) }, 34 * h.wide, i === 4 ? 20 : 10, i === 4); yield* wait(0.07); }
  },
  *hopshot(h) {
    const { p, w } = h;
    const dir = p.facing;
    p.air = p.airTime = 0.4;
    p.thrown = { vx: -cos(dir) * 300, vy: -sin(dir) * 300 };
    p.invuln = Math.max(p.invuln, 0.4);
    w.events.push({ type: 'jump', x: p.x, y: p.y, player: p.id });
    for (let i = 0; i < 5; i++) { h.shot(dir + (i - 2) * 0.14, 440, 13, { kind: 'arrow', life: 0.8, home: 2 }, p, 1); yield* wait(0.05); }
  },
  *meteorarrows(h, spot) {
    for (let v = 0; v < 3; v++) {
      const rows: Script[] = [];
      for (let i = 0; i < 12; i++) rows.push(later(i * 0.045, (function* () { const c = h.foe(spot) ?? spot; yield* h.drop({ x: c.x + h.random(130), y: c.y + h.random(100) }, 24 * h.wide, 10, 'arrow', 0.26); })()));
      yield* all(rows);
    }
    yield* h.drop(h.foe(spot) ?? spot, 96 * h.wide, 105, 'spear', 0.7);
  },

  // ---- fire ----
  *firewall(h) {
    const { p, w } = h;
    const mid = line(p, p.facing, 62);
    const spots = [-2, -1, 0, 1, 2].map((i) => line(mid, p.facing + Math.PI / 2, i * 26 * h.wide));
    for (const s of spots) h.mark('flame', s.x, s.y, 20 * h.wide);
    yield* all(spots.map((s, i) => h.linger(s, 19 * h.wide, 5 + i * 0.01, 0.4, 5.5, (e) => w.ignite(e, p))));
  },
  *salamander(h, spot) {
    const { p } = h;
    yield* all([-1, 0, 1].map((side) => (function* (): Script {
      const m = h.mark('lizard', p.x, p.y, 9, p.facing + side * 0.8);
      for (let t = 0; t < 2.6; t += STEP) {
        const foe = h.foe(m, 260) ?? spot;
        const want = angleTo(m, foe);
        m.angle += Math.max(-0.09, Math.min(0.09, atan2(sin(want - m.angle), cos(want - m.angle))));
        m.x += cos(m.angle) * 150 * STEP; m.y += sin(m.angle) * 150 * STEP;
        if (t > 0.25 && h.foes(m, 9).length) break;
        yield;
      }
      h.drip(m);
      h.boom(m, 38 * h.wide, 24);
      addSpell(h.w, p, 'trail', m.x, m.y, 20, 1.8, h.power * 3);
    })()));
  },
  *backdraft(h) {
    const { p, w } = h;
    const at = { x: p.x, y: p.y };
    h.slam(at, 62 * h.wide, 40);
    for (let i = 0; i < 5; i++) addSpell(w, p, 'trail', at.x + cos(p.facing) * i * 26, at.y + sin(p.facing) * i * 26, 16, 2.6, h.power * 3.2);
    yield* h.dash(p.facing, 135, 0.2);
  },
  *magma(h) { h.p.coat = 7; h.p.coatKind = 'fire'; h.p.stone = Math.max(h.p.stone, 2); yield; },
  *fuse(h, spot) {
    const { w } = h;
    let foe = h.foe(spot, 230);
    const at = foe ? { x: foe.x, y: foe.y } : { ...spot };
    const m = h.mark('bomb', at.x, at.y - 30, 7);
    for (let i = 0; i < 4; i++) {
      yield* wait(0.42, () => { if (foe && foe.hp > 0) { at.x = foe.x; at.y = foe.y; } m.x = at.x; m.y = at.y - 30; });
      h.boom(at, (26 + i * 9) * h.wide, 12 + i * 7, i > 1);
      if (foe && foe.hp <= 0) foe = w.nearestFoe(at, 160) ?? foe;
    }
  },
  *doomsday(h, spot) {
    const rows: Script[] = [];
    for (let i = 0; i < 16; i++) rows.push(later(i * 0.14, (function* () {
      const c = i % 3 ? h.foe(spot, 260) ?? spot : spot;
      yield* h.drop({ x: c.x + h.random(i % 3 ? 50 : 300), y: c.y + h.random(i % 3 ? 40 : 220) }, 40 * h.wide, 23, 'fire', 0.45);
    })()));
    yield* all(rows);
    const c = h.foe(spot, 260) ?? spot;
    const sun = h.mark('sun', c.x, c.y - 150, 42);
    yield* wait(1, (k) => { sun.y = c.y - 150 * (1 - k * k); sun.r = 42 + k * 14; });
    h.marks.length = 0;
    h.slam(c, 125 * h.wide, 130);
    for (let i = 0; i < 6; i++) addSpell(h.w, h.p, 'trail', c.x + cos(i) * 56, c.y + sin(i) * 44, 26, 3, h.power * 4);
  },

  // ---- water ----
  *surge(h) {
    const { p } = h;
    const m = h.mark('wave', p.x, p.y, 48 * h.wide, p.facing);
    const from = { x: p.x, y: p.y };
    const done = new Set<number>();
    yield* wait(0.62, (k) => {
      const at = line(from, m.angle, 190 * k);
      m.x = at.x; m.y = at.y;
      for (const e of h.foes(m, 46 * h.wide)) { if (!done.has(e.id)) { done.add(e.id); h.hit(e, 28, from, true); } h.shove(e, m.angle, 34); }
    });
  },
  *mercyrain(h) {
    const { w, p } = h;
    const at = { x: p.x, y: p.y };
    const m = h.mark('rain', at.x, at.y, 88 * h.wide);
    let beat = 0;
    yield* h.linger(at, m.r, 5, 0.5, 4, (e) => { e.wet = WET.time; }, () => {
      beat += STEP;
      if (beat < 0.5) return;
      beat = 0;
      for (const q of h.friends()) if (dist(q, at) < m.r) w.heal(q, w.maxHp(q) * 0.014);
    });
  },
  *bubble(h, spot) {
    const { w } = h;
    const c = h.foe(spot, 240) ?? spot;
    const caught = h.foes(c, 44 * h.wide).slice(0, 4);
    if (!caught.length) { h.boom(c, 40, 20); return; }
    const marks = caught.map((e) => h.mark('bubble', e.x, e.y, w.radius(e) + 11));
    for (const e of caught) { h.hit(e, 14, h.p); w.daze(e, 3); }
    yield* h.linger(c, 0, 2.6, 9, 0, undefined, (t) => caught.forEach((e, i) => { if (!e.boss) e.z = Math.min(16, t * 24); marks[i].x = e.x; marks[i].y = e.y - e.z; }));
    h.marks.length = 0;
    for (const e of caught) { if (!e.boss) e.z = 0; if (e.hp > 0) { w.events.push({ type: 'burst', x: e.x, y: e.y, r: 34 }); h.hit(e, e.boss ? 46 : 62, h.p, true); } }
  },
  *geyser(h, spot) {
    yield* all([0, 1, 2, 3, 4, 5].map((i) => later(i * 0.16, (function* () {
      const foe = h.foe(spot, 240);
      const at = foe ? { x: foe.x + h.random(20), y: foe.y + h.random(14) } : line(spot, i * 2.4, i * 12);
      const m = h.mark('spout', at.x, at.y, 20 * h.wide);
      yield* wait(0.24);
      h.boom(at, 32 * h.wide, 17);
      yield* wait(0.3);
      h.drip(m);
    })())));
  },
  *abyss(h, spot) {
    const c = h.foe(spot, 240) ?? spot;
    const at = { x: c.x, y: c.y };
    const m = h.mark('whirl', at.x, at.y, 110 * h.wide);
    yield* h.linger(at, 110 * h.wide, 1.7, 0.28, 6, undefined, (t) => { h.pull(at, 130 * h.wide, 15); m.angle = t * 5; });
    for (const e of h.foes(at, 110 * h.wide)) h.hit(e, 30 + 30 * (1 - Math.min(1, dist(e, at) / 110)), at, true);
    h.w.events.push({ type: 'slam', x: at.x, y: at.y, r: 90 });
  },
  *deluge(h) {
    const { p, w } = h;
    for (let i = 0; i < 3; i++) {
      const foe = h.foe(p, 300);
      const dir = foe ? angleTo(p, foe) : p.facing + i;
      const from = line(p, dir, -230);
      const m = h.mark('wave', from.x, from.y, 150 * h.wide, dir);
      const done = new Set<number>();
      for (const q of h.friends()) { w.heal(q, w.maxHp(q) * 0.09); q.invuln = Math.max(q.invuln, 1); }
      yield* wait(1.05, (k) => {
        const at = line(from, dir, 520 * k);
        m.x = at.x; m.y = at.y;
        for (const e of w.enemies) {
          if (w.untouchable(e)) continue;
          const [dx, dy] = [e.x - at.x, e.y - at.y];
          const along = dx * cos(dir) + dy * sin(dir);
          if (Math.abs(along) > 26 + w.radius(e) || Math.abs(dy * cos(dir) - dx * sin(dir)) > 150 * h.wide) continue;
          if (!done.has(e.id)) { done.add(e.id); h.hit(e, 62 + i * 22, from, true); }
          h.shove(e, dir, 30);
        }
      });
      h.marks.length = 0;
    }
  },

  // ---- ice ----
  *icelance(h) { h.shot(h.p.facing, 460, 38, { kind: 'ice', r: 7, life: 0.8, heavy: true }, h.p, 3); yield* wait(0.05); },
  *shards(h) {
    const { p } = h;
    const n = 8;
    const bits = Array.from({ length: n }, () => h.mark('blade', p.x, p.y, 8, 0, COLD));
    const last = new Map<number, number>();
    yield* h.linger(p, 0, 4, 9, 0, undefined, (t) => bits.forEach((b, i) => {
      const a = t * 3.4 + (i / n) * TAU;
      b.x = p.x + cos(a) * 36 * h.wide; b.y = p.y + sin(a) * 32 * h.wide - 4; b.angle = a;
      for (const e of h.foes(b, 9)) if (t - (last.get(e.id) ?? -1) > 0.7) { last.set(e.id, t); h.hit(e, 11, p); }
    }));
    h.marks.length = 0;
    for (const b of bits) { const foe = h.foe(b, 200); h.shot(foe ? angleTo(b, foe) : angleTo(p, b), 380, 9, { kind: 'ice', life: 0.6 }, b, 1); }
  },
  *skate(h) {
    const { p, w } = h;
    yield* all([h.dash(p.facing, 190, 0.34, (e) => { h.hit(e, 28, p, true); if (e.hp > 0) w.freeze(e, 1.6); }, 32), wait(0.34, (k) => { if (Math.floor(k * 12) % 2 === 0) w.events.push({ type: 'ice', x: p.x, y: p.y, r: 26 }); })]);
  },
  *icecoat(h) {
    const { p, w } = h;
    p.coat = 8; p.coatKind = 'ice';
    p.shield = Math.max(p.shield, Math.round(w.maxHp(p) * 0.2)); p.shieldT = 8;
    w.events.push({ type: 'ice', x: p.x, y: p.y, r: 50 });
    h.blast(p, 50, 14);
    yield;
  },
  *blizzard(h, spot) {
    const { w } = h;
    const c = h.foe(spot, 240) ?? spot;
    const at = { x: c.x, y: c.y };
    h.mark('snowfall', at.x, at.y, 100 * h.wide);
    yield* h.linger(at, 100 * h.wide, 6, 0.4, 6, (e) => w.chill(e, 0.8));
  },
  *iceage(h, spot) {
    const { w, p } = h;
    for (const r of [90, 170, 250]) {
      w.events.push({ type: 'ice', x: p.x, y: p.y, r });
      for (const e of h.foes(p, r)) { h.hit(e, 24, p); if (e.hp > 0) w.freeze(e, 2.4); }
      yield* wait(0.2);
    }
    const c = h.foe(spot, 260) ?? spot;
    yield* h.drop(c, 130 * h.wide, 150, 'berg', 1);
    w.events.push({ type: 'ice', x: c.x, y: c.y, r: 150 });
    for (let i = 0; i < 14; i++) h.shot((i / 14) * TAU, 340, 20, { kind: 'ice', r: 3, life: 0.6 }, c, 3);
  },

  // ---- lightning ----
  *threebolts(h, spot) {
    for (let i = 0; i < 3; i++) { const c = h.foe(spot, 230) ?? spot; h.bolt(c, (24 + i * 10) * h.wide, 9 + i * 5); yield* wait(0.2); }
  },
  *tesla(h) {
    const { p, w } = h;
    const at = line(p, p.facing, 34);
    h.mark('coil', at.x, at.y, 12);
    yield* h.linger(at, 0, 7, 9, 0, undefined, (() => {
      let beat = 0.3;
      return () => {
        beat += STEP;
        if (beat < 0.62) return;
        beat = 0;
        for (const e of h.foes(at, 125 * h.wide).slice(0, 3)) { w.events.push({ type: 'zap', points: [{ x: at.x, y: at.y - 30 }, { x: e.x, y: e.y - 6 }] }); h.hit(e, 6, at); }
      };
    })());
  },
  *thunderstep(h) {
    const { p, w } = h;
    const from = { x: p.x, y: p.y };
    yield* h.dash(p.facing, 165, 0.13, (e) => { h.hit(e, 32, from, true); w.daze(e, 0.9); }, 28);
    w.events.push({ type: 'zap', points: [{ x: from.x, y: from.y - 8 }, { x: p.x, y: p.y - 8 }] });
    h.boom(p, 42 * h.wide, 16);
  },
  *railgun(h) {
    const { p, w } = h;
    const m = h.mark('edge', p.x, p.y, 20, p.facing);
    yield* wait(0.9, (k) => { m.x = p.x; m.y = p.y; m.angle = p.facing; m.r = 20 + k * 300; });
    h.marks.length = 0;
    const dir = p.facing;
    for (const s of [-7, 0, 7]) { const o = line(p, dir + Math.PI / 2, s); w.events.push({ type: 'cut', x: o.x, y: o.y - 8, x2: o.x + cos(dir) * 420, y2: o.y - 8 + sin(dir) * 420, colour: s ? 0xffe860 : 0xffffff }); }
    for (const e of [...w.enemies]) {
      const [dx, dy] = [e.x - p.x, e.y - p.y];
      const along = dx * cos(dir) + dy * sin(dir);
      if (along > -8 && along < 420 && Math.abs(dy * cos(dir) - dx * sin(dir)) < 20 * h.wide + w.radius(e)) h.hit(e, 74, p, true);
    }
    for (let d = 40; d < 420; d += 50) w.smash(p.x + cos(dir) * d, p.y + sin(dir) * d, 18, p.id);
    p.kx -= cos(dir) * 190; p.ky -= sin(dir) * 190;
  },
  *overload(h) { h.p.charged = 6; h.p.gale = Math.max(h.p.gale, 6); yield; },
  *judgement(h, spot) {
    const { p } = h;
    const cloud = h.mark('cloud', p.x, p.y - 120, 120);
    yield* wait(0.5);
    for (let i = 0; i < 20; i++) {
      const near = h.foes(p, 290);
      const e = near.length ? near[Math.floor(h.w.random() * near.length)] : null;
      cloud.x = p.x; cloud.y = p.y - 120;
      h.bolt(e ?? line(p, i * 2.4, 40 + i * 6), 30 * h.wide, 16);
      yield* wait(0.11);
    }
    yield* wait(0.3);
    const c = h.foe(spot, 290) ?? spot;
    for (let i = 0; i < 5; i++) h.bolt(line(c, (i / 5) * TAU, i ? 34 : 0), 60 * h.wide, 27);
    h.w.events.push({ type: 'slam', x: c.x, y: c.y, r: 110 });
  },

  // ---- wind ----
  *crescents(h) {
    for (const turn of [-0.3, 0, 0.3]) h.shot(h.p.facing + turn, 400, 13, { kind: 'gust', r: 5, life: 1.1, back: 760 }, h.p, 99);
    yield* wait(0.05);
  },
  *twister(h) {
    const { p } = h;
    const at = { x: p.x, y: p.y };
    const dir = p.facing;
    const m = h.mark('twister', at.x, at.y, 30 * h.wide);
    yield* h.linger(at, 46 * h.wide, 4, 0.3, 8, undefined, () => {
      const foe = h.w.nearestFoe(at, 130);
      const a = foe ? angleTo(at, foe) : dir;
      at.x += cos(a) * 62 * STEP; at.y += sin(a) * 62 * STEP;
      m.x = at.x; m.y = at.y;
      h.pull(at, 100 * h.wide, 12);
    });
  },
  *updraft(h) {
    const { w, p } = h;
    w.events.push({ type: 'burst', x: p.x, y: p.y, r: 54 });
    for (const e of h.foes(p, 66 * h.wide)) { h.hit(e, 22, p, true); h.shove(e, angleTo(p, e), 260); }
    for (const q of h.friends(200)) {
      q.air = q.airTime = 0.75;
      q.invuln = Math.max(q.invuln, 0.8);
      q.wind = Math.max(q.wind, 7);
      q.stamina = w.maxStamina(q);
      w.events.push({ type: 'jump', x: q.x, y: q.y, player: q.id, spring: true });
    }
    yield;
  },
  *windwall(h) {
    const { p, w } = h;
    const r = 64 * h.wide;
    const m = h.mark('ring', p.x, p.y, r);
    const at = { x: p.x, y: p.y };
    yield* h.linger(at, r, 4, 0.4, 5, (e) => h.shove(e, angleTo(p, e), 120), () => {
      at.x = m.x = p.x; at.y = m.y = p.y; m.angle += 0.16;
      for (const s of w.shots) if (s.owner === -1 && dist(s, p) < r + 6) { s.life = 0; w.events.push({ type: 'plate', x: s.x, y: s.y }); }
    });
  },
  *vacuum(h, spot) {
    const c = h.foe(spot, 240) ?? spot;
    const at = { x: c.x, y: c.y };
    const m = h.mark('whirl', at.x, at.y, 120 * h.wide);
    yield* wait(0.8, (k) => { h.pull(at, 160 * h.wide, 30); m.angle = -k * 9; m.r = 120 * h.wide * (1 - k * 0.6); });
    h.slam(at, 62 * h.wide, 66);
    for (const e of h.foes(at, 80)) h.shove(e, angleTo(at, e), 240);
  },
  *typhoon(h) {
    const { p } = h;
    const m = h.mark('typhoon', p.x, p.y, 60);
    let t0 = 0;
    const last = new Map<number, number>();
    yield* h.linger(p, 0, 5, 9, 0, undefined, (t) => {
      const r = Math.min(200, 60 + t * 70) * h.wide;
      m.x = p.x; m.y = p.y; m.r = r; m.angle += 0.12;
      p.invuln = Math.max(p.invuln, 0.1);
      for (const e of h.foes(p, r)) {
        if (!e.boss) { const a = angleTo(p, e); h.shove(e, a + 1.7, 16); }
        if (t - (last.get(e.id) ?? -1) > 0.45) { last.set(e.id, t); h.hit(e, 23, p); }
      }
      for (const s of h.w.shots) if (s.owner === -1 && dist(s, p) < r) s.life = 0;
      t0 = t;
    });
    if (t0 > 0) h.slam(p, 190 * h.wide, 70);
  },

  // ---- spirit ----
  *butterflies(h) {
    for (let i = 0; i < 8; i++) { h.shot(h.p.facing + (i - 3.5) * 0.45, 190, 8, { kind: 'spirit', life: 2.4, home: 9, r: 2 }); yield* wait(0.05); }
    for (const q of h.friends()) h.w.heal(q, h.w.maxHp(q) * 0.04);
  },
  *bell(h) {
    const { p, w } = h;
    const m = h.mark('bell', p.x, p.y - 34, 12);
    for (let i = 0; i < 3; i++) {
      const r = (60 + i * 26) * h.wide;
      m.angle = i % 2 ? 0.4 : -0.4;
      w.events.push({ type: 'ring', x: p.x, y: p.y });
      for (const e of h.foes(p, r)) { h.hit(e, 14 + i * 4, p, true); w.daze(e, 0.9); }
      yield* wait(0.55, () => { m.x = p.x; m.y = p.y - 34; });
    }
  },
  *paperdoll(h) {
    const { w } = h;
    const mates = h.friends();
    const full = mates.map((q) => { q.shield = Math.max(q.shield, Math.round(w.maxHp(q) * 0.2)); q.shieldT = 8; return h.mark('doll', q.x + 14, q.y, 12); });
    const gone = new Set<number>();
    yield* h.linger(h.p, 0, 7.9, 9, 0, undefined, (t) => mates.forEach((q, i) => {
      full[i].x = q.x + cos(t * 2.4) * 20; full[i].y = q.y + sin(t * 2.4) * 16;
      if (gone.has(i) || (q.shield > 0 && t < 7.8)) return;
      gone.add(i);
      h.drip(full[i]);
      h.boom(q, 62 * h.wide, 36);
    }));
  },
  *drainlink(h, spot) {
    const { p, w } = h;
    let foe = h.foe(spot, 230);
    let beat = 0;
    for (let t = 0; t < 3; t += STEP) {
      if (!foe || foe.hp <= 0 || dist(foe, p) > 260) foe = h.foe(p, 200);
      beat += STEP;
      if (foe && beat > 0.24) {
        beat = 0;
        w.events.push({ type: 'zap', points: [{ x: p.x, y: p.y - 8 }, { x: foe.x, y: foe.y - 6 }] });
        h.hit(foe, 7, p);
        w.heal(p, w.maxHp(p) * 0.011);
      }
      yield;
    }
  },
  *lantern(h) {
    const { p, w } = h;
    const at = { x: p.x, y: p.y };
    const m = h.mark('lantern', at.x, at.y, 82 * h.wide);
    let beat = 0;
    yield* h.linger(at, m.r, 8, 0.5, 5, undefined, () => {
      beat += STEP;
      if (beat < 0.5) return;
      beat = 0;
      for (const q of h.friends()) if (dist(q, at) < m.r) { w.heal(q, w.maxHp(q) * 0.018); q.mana = Math.min(w.maxMana(q), q.mana + 1.5); }
    });
  },
  *parade(h, spot) {
    const { p, w } = h;
    const c = { x: spot.x, y: spot.y };
    const dir = p.facing;
    const last = new Map<number, number>();
    const ghosts = Array.from({ length: 14 }, (_, i) => h.mark('ghost', p.x, p.y, 10 + (i % 3) * 2, 0, [0xc8f0e0, 0xe0d0ff, 0xffe0f0][i % 3]));
    for (let t = 0; t < 5.5; t += STEP) {
      ghosts.forEach((g, i) => {
        const row = (i % 2 ? 1 : -1) * (18 + (i % 4) * 16);
        const along = -210 + t * 120 - i * 26 + 110;
        const at = line(line(c, dir, along), dir + Math.PI / 2, row + sin(t * 4 + i) * 10);
        g.x = at.x; g.y = at.y;
        for (const e of h.foes(g, 20 * h.wide)) if (t - (last.get(e.id) ?? -1) > 0.16) { last.set(e.id, t); h.hit(e, 12, g); }
        for (const q of h.friends()) if (dist(q, g) < 16) w.heal(q, w.maxHp(q) * 0.0012);
      });
      yield;
    }
    h.slam(c, 110 * h.wide, 60);
  },
};

/** Starts an art. `spot` is where its user aims. */
export function useArt(w: World, p: Player, id: ArtId, spot: Point) {
  const made = MADE_OF[ART[id].kind];
  runPlan(w, p, made ? [made] : infusions(p), (h) => PLANS[id](h, { ...spot }));
}

/** Runs a script of somebody until it ends. */
export function runPlan(w: World, p: Player, kinds: Infusion[], plan: (h: ArtHand) => Script) {
  const h = new ArtHand(w, p, kinds, true);
  const act: Act = { by: p.id, id: 'art', colour: h.colour, t: 0, at: { x: p.x, y: p.y }, marks: h.marks, run: null! };
  act.run = timed(act, plan(h));
  w.acts.push(act);
}

/** What somebody wears or holds for a while: a coat that burns, lightning in the hands. */
export function stepCoats(w: World, p: Player) {
  const beat = (left: number, every: number) => Math.floor(left / every) !== Math.floor((left + STEP) / every);
  if (p.coat > 0 && p.coatKind === 'fire' && beat(p.coat, 0.5)) {
    const h = new Hand(w, p, ['fire'], true);
    for (const e of h.foes(p, 54 * h.wide)) h.hit(e, 6.5, p);
  }
  if (p.charged > 0 && beat(p.charged, 0.9)) {
    const h = new Hand(w, p, ['none'], true);
    for (const e of h.foes(p, 130 * h.wide).slice(0, 3)) {
      w.events.push({ type: 'zap', points: [{ x: p.x, y: p.y - 14 }, { x: e.x, y: e.y - 6 }] });
      w.strike(e, p, h.power * 10, { school: WEAPONS[p.weapon].type === 'melee' ? 'melee' : 'magic', dir: angleTo(p, e), skill: true, element: 'storm' });
    }
  }
}
