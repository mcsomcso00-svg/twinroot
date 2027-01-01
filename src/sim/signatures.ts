// The one move that every boss has for itself. Each of them asks for something else than stepping out of a circle.
import { atan2, cos, hypot, sin } from './exact';
import { PARTS } from '../data/bosses';
import { STEP } from '../data/tuning';
import type { BossMind } from './boss';
import type { BossId, Zone } from './types';

type Script = Generator<void, void, void>;
type Spot = { x: number; y: number };
const TAU = Math.PI * 2;
const dist = (a: Spot, b: Spot) => hypot(a.x - b.x, a.y - b.y);
const angleTo = (a: Spot, b: Spot) => atan2(b.y - a.y, b.x - a.x);
/** How far two directions are apart. */
const apart = (a: number, b: number) => Math.abs(atan2(sin(a - b), cos(a - b)));
const RAIN = { do: 'rain' } as const;

/** One half of the ring, seen from its middle. */
function half(m: BossMind, dir: number, time: number, boom?: Zone['boom']) {
  const f = m.w.field;
  m.lane(f.x + cos(dir) * f.r / 2 + sin(dir) * f.r, f.y + sin(dir) * f.r / 2 - cos(dir) * f.r, dir + Math.PI / 2, f.r * 2, f.r / 2 - 2, time, boom);
}

export const SIGNATURES: Record<BossId, (m: BossMind) => Script> = {
  /** Breathes in, and whoever is in front of its mouth ends up inside. */
  *mire(m) {
    const { e, w } = m;
    e.dir = angleTo(e, m.target);
    const reach = 165;
    const time = Math.max(1.15, m.quick(1.35));
    m.lane(e.x, e.y, e.dir, reach, 36, time);
    m.wind(time);
    const ahead = (p: Spot) => { const a = angleTo(e, p) - e.dir; const d = dist(e, p); return d * cos(a) > 0 && d * cos(a) < reach && Math.abs(d * sin(a)) < 38; };
    yield* m.wait(time, () => {
      for (const p of m.people) {
        if (p.dodge > 0 || !ahead(p)) continue;
        const a = angleTo(p, e);
        p.x += cos(a) * 52 * STEP;
        p.y += sin(a) * 52 * STEP;
      }
    });
    e.state = 'leap';
    const eaten = m.people.filter((p) => p.invuln === 0 && ahead(p) && dist(p, e) < w.radius(e) + 78);
    for (const p of eaten) w.hold(p, e, w.coop ? 13 : 9, 4.5, Math.round(m.hurt(0.9)));
    if (!eaten.length) { m.call('撲空'); e.state = 'recover'; e.t = e.open = 2; yield* m.wait(2); return; }
    yield* m.wait(4.6, () => { if (m.people.some((p) => p.held)) m.stroll(); });
  },

  /** All eyes open. Whoever still looks when they close is hurt. */
  *bloom(m) {
    const { e, w } = m;
    for (let i = 0; i < (e.stage > 1 ? 2 : 1); i++) {
      const time = Math.max(1.7, m.quick(2.1));
      m.wind(time);
      w.zones.push({ owner: e.id, shape: 'circle', x: e.x, y: e.y, r: w.radius(e), angle: 0, len: 0, t: 0, dur: time, look: 'gaze' });
      yield* m.wait(time);
      e.state = 'leap';
      w.events.push({ type: 'burst', x: e.x, y: e.y, r: 90 });
      for (const p of m.people) {
        if (apart(p.facing, angleTo(p, e)) > 1.35) continue;
        if (w.hurtPlayer(p, m.hurt(1.45), e, 60)) w.hold(p, null, 4, 1.1, 0);
      }
      yield* m.wait(0.7);
    }
  },

  /** Tears up everything but the place it stands on, and then just that. */
  *stump(m) {
    const { e, w } = m;
    const time = Math.max(1.7, m.quick(2));
    m.wind(time);
    m.everywhere(time, 1.35, { safe: [{ x: e.x, y: e.y, r: w.radius(e) + 46 }] });
    yield* m.wait(time);
    e.state = 'leap';
    const next = Math.max(0.95, m.quick(1.15));
    m.mark(e.x, e.y, w.radius(e) + 88, next, { do: 'pound' }, 1.2);
    yield* m.wait(next + 0.5);
  },

  *crown(m) {
    const { e, w } = m;
    m.wind(0.8);
    yield* m.wait(0.8);
    e.state = 'leap';
    for (let i = 0; i < 3; i++) {
      for (const pause of [0.64, 1.2 - i * 0.12]) {
        w.addRing(e, e.x, e.y, w.field.r * 1.9, m.hurt(0.75), 142, 0.28);
        w.events.push({ type: 'tick', x: e.x, y: e.y, high: pause < 0.7 });
        yield* m.wait(pause);
      }
    }
    w.addRing(e, w.field.x, w.field.y, w.field.r + 6, m.hurt(0.8), -130, 0.3);
    yield* m.wait(1.2);
  },

  /** Runs around everybody in a spiral. */
  *worm(m) {
    const { e, w } = m;
    const f = w.field;
    const from = angleTo(f, m.target) + Math.PI;
    const way = w.random() < 0.5 ? 1 : -1;
    const time = m.quick(0.95);
    m.wind(0.5);
    yield* m.wait(0.5);
    e.state = 'leap';
    let a = from;
    for (let r = f.r - 16; r > 46; r -= (44 * 36) / (TAU * r)) {
      a += (way * 36) / r;
      const at = { x: f.x + cos(a) * r, y: f.y + sin(a) * r };
      m.mark(at.x, at.y, 24, time, RAIN, 0.9);
      e.x = at.x;
      e.y = at.y;
      yield* m.wait(0.05);
    }
    yield* m.wait(time);
    for (let i = 0; i < 14; i++) m.shoot(e.x, e.y, (i / 14) * TAU, 130, 0.6);
    e.state = 'recover';
    e.t = e.open = 1.6;
    yield* m.wait(1.6);
  },

  /** The shade of a sundial: a safe place that walks around while the light beats. */
  *sun(m) {
    const { e, w } = m;
    const f = w.field;
    const way = w.random() < 0.5 ? 1 : -1;
    let a = angleTo(f, m.target);
    const far = Math.min(100, f.r * 0.5);
    const shade = { x: f.x + cos(a) * far, y: f.y + sin(a) * far, r: w.coop ? 44 : 37 };
    let first = true;
    for (let i = 0; i < 6; i++) {
      const time = first ? Math.max(1.9, m.quick(2.1)) : 0.95;
      m.wind(time);
      m.everywhere(time, 1.1, { safe: [shade] });
      const walk = first ? 0 : 0.74 * way;
      yield* m.wait(time, () => { a += walk * STEP; shade.x = f.x + cos(a) * far; shade.y = f.y + sin(a) * far; });
      first = false;
      e.state = 'leap';
    }
    yield* m.wait(0.6);
  },

  /** Shows how the moon will change, and then it does. */
  *moon(m) {
    const { e, w } = m;
    const f = w.field;
    const boom = { damage: Math.round(m.hurt(1.1)), push: 80 };
    const all: ((time: number, b?: Zone['boom']) => void)[] = [
      (t, b) => half(m, 0, t, b), (t, b) => half(m, Math.PI, t, b), (t, b) => half(m, Math.PI / 2, t, b), (t, b) => half(m, -Math.PI / 2, t, b),
      (t, b) => { w.zones.push({ owner: e.id, shape: 'circle', x: f.x, y: f.y, r: f.r * 0.62, angle: 0, len: 0, t: 0, dur: t, boom: b }); },
      (t, b) => { w.zones.push({ owner: e.id, shape: 'all', x: f.x, y: f.y, r: f.r, angle: 0, len: 0, t: 0, dur: t, boom: b, safe: [{ x: f.x, y: f.y, r: f.r * 0.45 }] }); },
    ];
    const order: number[] = [];
    while (order.length < (e.stage > 1 ? 4 : 3)) { const n = Math.floor(w.random() * all.length); if (n !== order[order.length - 1]) order.push(n); }
    m.wind(order.length * 0.7);
    for (const n of order) { all[n](0.5); w.events.push({ type: 'tick', x: e.x, y: e.y, high: false }); yield* m.wait(0.7); }
    yield* m.wait(0.5);
    for (const n of order) { const time = Math.max(0.9, m.quick(1.05)); m.wind(time); all[n](time, boom); yield* m.wait(time + 0.12); }
    e.state = 'recover';
    yield* m.wait(0.6);
  },

  /** A glowing crown on somebody's head. It has to be brought back before it bursts. */
  *forge(m) {
    const { e, w } = m;
    m.wind(0.7);
    yield* m.wait(0.7);
    e.state = 'leap';
    const time = 5.2;
    let who = m.target;
    const zone: Zone = { owner: e.id, shape: 'circle', x: who.x, y: who.y, r: 62, angle: 0, len: 0, t: 0, dur: time, follow: who.id, look: 'crown' };
    w.zones.push(zone);
    let lock = 0.9;
    for (let t = 0; t < time; t += STEP) {
      lock -= STEP;
      const mate = w.players[who.id ? 0 : 1];
      if (lock <= 0 && mate.active && !mate.downed && dist(mate, who) < 26) { who = mate; zone.follow = who.id; lock = 0.9; w.events.push({ type: 'plate', x: who.x, y: who.y }); }
      if (t > 0.6) w.walk(e, angleTo(who, e), 0.55);
      if (Math.floor(t / 1.1) !== Math.floor((t - STEP) / 1.1) && t > 0.5) for (let i = -1; i < 2; i++) m.shoot(e.x, e.y, angleTo(e, who) + i * 0.35, 140, 0.5);
      yield;
    }
    w.events.push({ type: 'slam', x: who.x, y: who.y, r: 62 });
    if (!who.downed && dist(who, e) < w.radius(e) + 62) {
      m.call('燙到自己了');
      e.hp = Math.max(Math.round(e.maxHp * (m.nextAt + 0.002)), Math.round(e.hp - e.maxHp * 0.03), 1);
      e.state = 'recover';
      e.t = e.open = 4;
      yield* m.wait(4);
      return;
    }
    w.strikeCircle(who.x, who.y, 62, m.hurt(1.6), 220);
    yield* m.wait(0.6);
  },

  /** A thread right across the ring, back and forth. It is pulled tight in the order it was laid. */
  *spider(m) {
    const { e, w } = m;
    const f = w.field;
    const n = e.stage > 1 ? 10 : 8;
    m.wind(1.2);
    let a = w.random() * TAU;
    let at = { x: f.x + cos(a) * f.r, y: f.y + sin(a) * f.r };
    for (let i = 0; i < n; i++) {
      a += Math.PI + (w.random() - 0.5) * 1.5;
      const to = { x: f.x + cos(a) * f.r, y: f.y + sin(a) * f.r };
      m.lane(at.x, at.y, angleTo(at, to), dist(at, to), 19, 1.5 + i * 0.16, { damage: Math.round(m.hurt(0.95)), push: 60, field: i % 3 ? undefined : 'slime' });
      w.events.push({ type: 'tick', x: to.x, y: to.y, high: !!(i % 2) });
      at = to;
      yield* m.wait(0.13);
    }
    yield* m.wait(1.5 + n * 0.05);
    e.state = 'leap';
    yield* m.wait(0.5);
  },

  /** The water turns, and everybody with it. */
  *kraken(m) {
    const { e, w } = m;
    const f = w.field;
    const way = w.random() < 0.5 ? 1 : -1;
    m.wind(0.9);
    yield* m.wait(0.9);
    e.state = 'leap';
    let beat = 0;
    for (let t = 0; t < 5.6; t += STEP) {
      for (const p of m.people) {
        if (p.air > 0 || p.dodge > 0) continue;
        const a = angleTo(f, p);
        const [s, pull] = [62 * STEP, 15 * STEP];
        p.x += -sin(a) * s * way - cos(a) * pull;
        p.y += cos(a) * s * way - sin(a) * pull;
        w.contain(p, 7);
      }
      if (Math.floor(t / 1.2) !== Math.floor((t - STEP) / 1.2)) {
        const from = angleTo(f, m.target) + way * (beat++ % 2 ? 1.1 : 0.55);
        for (let i = 0; i < 3; i++) m.lane(f.x, f.y, from + (i / 3) * TAU, f.r, 20, 1, { damage: Math.round(m.hurt(0.95)), push: 90 });
      }
      yield;
    }
    yield* m.wait(1);
  },

  /** Twice where somebody stands, and the third one shakes the ground. */
  *hare(m) {
    const { e, w } = m;
    for (let i = 0; i < 3; i++) {
      const beat = [0.66, 0.56, 0.48][i];
      for (let k = 0; k < 2; k++) {
        for (const p of m.people) m.mark(p.x, p.y, 36, beat + 0.14, RAIN, 1, { sky: 'mallet' });
        w.events.push({ type: 'tick', x: e.x, y: e.y, high: false });
        m.wind(beat);
        yield* m.wait(beat);
      }
      e.state = 'leap';
      w.events.push({ type: 'tick', x: e.x, y: e.y, high: true });
      for (const p of m.people) w.addRing(e, p.x + cos(p.facing) * 70, p.y + sin(p.facing) * 70, w.field.r * 1.6, m.hurt(0.8), 190, 0.26);
      yield* m.wait(beat + 0.75);
    }
  },

  /** Swallows every blow for a while, and gives them all back. */
  *nameless(m) {
    const { e, w } = m;
    const lord = e.lord;
    if (!lord) return;
    m.wind(0.9);
    yield* m.wait(0.9);
    lord.sponge = 4;
    lord.soaked = 0;
    e.state = 'recover';
    e.t = 4;
    yield* m.wait(4);
    lord.sponge = 0;
    if (lord.soaked < 4) {
      m.call('沒東西可以還');
      e.t = e.open = 4;
      yield* m.wait(4);
      return;
    }
    e.state = 'leap';
    const n = Math.min(42, 8 + Math.round(lord.soaked * 1.2));
    const turn = w.random() * TAU;
    for (let i = 0; i < n; i++) {
      m.shoot(e.x, e.y, turn + i * 0.62, 110 + (i % 3) * 26, 0.6, { life: 4, seek: i % 4 ? 0 : 0.9 });
      yield* m.wait(0.045);
    }
    yield* m.wait(0.7);
  },

  /** Everybody will be back where they stand now. */
  *tick(m) {
    const { e, w } = m;
    const spots = m.people.map((p) => ({ p, x: p.x, y: p.y }));
    m.wind(0.6);
    for (const s of spots) w.zones.push({ owner: e.id, shape: 'circle', x: s.x, y: s.y, r: 15, angle: 0, len: 0, t: 0, dur: 2.9, look: 'portal' });
    yield* m.wait(0.6);
    e.state = 'leap';
    for (let i = 0; i < 3; i++) { w.events.push({ type: 'tick', x: e.x, y: e.y, high: !!(i % 2) }); for (let k = -2; k < 3; k++) m.shoot(e.x, e.y, angleTo(e, m.target) + k * 0.3, 150, 0.55); yield* m.wait(0.5); }
    for (const s of spots) m.mark(s.x, s.y, 48, 1.72, RAIN, 1.3);
    yield* m.wait(0.8);
    for (const { p, x, y } of spots) {
      if (!p.active || p.downed) continue;
      w.events.push({ type: 'charge', x: p.x, y: p.y }, { type: 'charge', x, y });
      [p.x, p.y] = [p.px, p.py] = [x, y];
      [p.safeX, p.safeY] = [x, y];
      p.air = p.dodge = 0;
      p.thrown = null;
    }
    yield* m.wait(1.5);
  },

  /** Three wheels, and nobody knows what comes up. */
  *neon(m) {
    const { e, w } = m;
    const names = ['雨', '星', '心', '七'];
    const got = [0, 0, 0, 0];
    m.wind(2.1);
    for (let i = 0; i < 3; i++) {
      const n = Math.floor(w.random() * 4);
      got[n]++;
      m.call(`【 ${names[n]} 】`);
      w.events.push({ type: 'tick', x: e.x, y: e.y, high: i === 2 });
      yield* m.wait(0.7);
    }
    if (Math.max(...got) === 3) m.call('三條！！！');
    e.state = 'leap';
    if (got[2]) for (const p of m.people) w.heal(p, w.maxHp(p) * 0.09 * got[2]);
    for (let i = 0; i < got[1] * 2; i++) { for (let k = 0; k < 13; k++) m.shoot(e.x, e.y, ((k + (i % 2) / 2) / 13) * TAU, 130, 0.6, { bounce: got[1] > 1 ? 1 : 0, life: 4 }); yield* m.wait(0.5); }
    for (let i = 0; i < got[0] * 5; i++) { const p = m.people[i % Math.max(1, m.people.length)]; if (!p) return; const at = i % 2 ? m.place(p, 100) : p; m.mark(at.x, at.y, 27, 0.95, RAIN, 0.85, { sky: 'star' }); yield* m.wait(0.2); }
    yield* m.wait(0.5);
    if (got[3]) { e.state = 'recover'; e.t = e.open = 1.6 * got[3]; yield* m.wait(1.6 * got[3]); }
  },

  /** Writes its own name under everybody's feet. */
  *red(m) {
    const { e } = m;
    for (let i = 0; i < 2 + (e.stage > 1 ? 1 : 0); i++) {
      const time = Math.max(1, m.quick(1.25));
      m.wind(time);
      const boom = { damage: Math.round(m.hurt(1)), push: 60 };
      for (const p of m.people) {
        const [x, y] = [p.x, p.y];
        for (const dy of [-34, 34]) m.lane(x - 68, y + dy, 0, 136, 9, time, boom);
        for (const dx of [-62, 62]) m.lane(x + dx, y - 34, Math.PI / 2, 68, 9, time, boom);
        m.lane(x, y - 92, Math.PI / 2, 184, 10, time, boom);
      }
      yield* m.wait(time);
      e.state = 'leap';
      yield* m.wait(0.35);
    }
  },

  /** Money on the ground that should not stay there. */
  *green(m) {
    const { e, w } = m;
    m.wind(0.6);
    yield* m.wait(0.6);
    const time = 5.5;
    const coins = Array.from({ length: w.coop ? 7 : 5 }, () => {
      const at = m.place();
      const z: Zone = { owner: e.id, shape: 'circle', x: at.x, y: at.y, r: 13, angle: 0, len: 0, t: 0, dur: time, look: 'coin' };
      w.zones.push(z);
      return z;
    });
    for (let t = 0; t < time - 0.05; t += STEP) {
      m.stroll();
      for (const z of coins) if (z.t < z.dur && w.players.some((p) => p.active && !p.downed && dist(p, z) < z.r + 9)) { z.t = z.dur; z.r = 0; w.events.push({ type: 'plate', x: z.x, y: z.y }); }
      if (coins.every((z) => z.r === 0)) break;
      yield;
    }
    const left = coins.filter((z) => z.r > 0);
    if (!left.length) { m.call('清數了'); e.state = 'recover'; e.t = e.open = 3; yield* m.wait(3); return; }
    for (const z of left) { m.mark(z.x, z.y, 66, 0.7, RAIN, 1.1); for (let i = 0; i < 6; i++) m.shoot(z.x, z.y, (i / 6) * TAU, 120, 0.5, { life: 1.8 }); }
    yield* m.wait(1);
  },

  /** Wipes the whole ring clean, strip by strip, and back again. */
  *white(m) {
    const { e, w } = m;
    const f = w.field;
    const n = 6;
    const dir = Math.floor(w.random() * 4) * (Math.PI / 2);
    const wide = (f.r * 2) / n;
    for (const way of [1, -1]) {
      m.wind(1);
      for (let i = 0; i < n; i++) {
        const s = way * (-f.r + (i + 0.5) * wide);
        const long = Math.sqrt(Math.max(0, f.r * f.r - s * s));
        m.lane(f.x + cos(dir) * s + sin(dir) * long, f.y + sin(dir) * s - cos(dir) * long, dir + Math.PI / 2, long * 2, wide / 2 - 1, 1.15, { damage: Math.round(m.hurt(1)), push: 40 });
        yield* m.wait(0.27);
      }
      e.state = 'leap';
      yield* m.wait(0.75);
    }
  },

  /** Flies across the ring again and again. What it has flown over goes off a moment later. */
  *azure(m) {
    const { e, w } = m;
    const f = w.field;
    m.wind(0.8);
    yield* m.wait(0.8);
    e.state = 'leap';
    const passes = e.stage > 1 ? 4 : 3;
    for (let i = 0; i < passes; i++) {
      const dir = angleTo(f, m.target) + Math.PI + (w.random() - 0.5) * 0.9;
      const bend = (w.random() < 0.5 ? 1 : -1) * f.r * 0.34;
      const time = 0.95;
      let next = 0;
      e.dir = dir + Math.PI;
      yield* m.wait(time, (k) => {
        const along = f.r * (1 - 2 * k);
        const side = sin(k * TAU) * bend;
        e.x = f.x + cos(dir) * along * 0.94 - sin(dir) * side;
        e.y = f.y + sin(dir) * along * 0.94 + cos(dir) * side;
        if (k < next) return;
        next += 0.1;
        m.mark(e.x, e.y, 31, 0.9, RAIN, 0.95, { sky: 'water' });
      });
      yield* m.wait(0.18);
    }
    e.state = 'recover';
    e.t = e.open = 1.4;
    yield* m.wait(1.4);
  },

  /** Shutters come down one after the other, and one of them is stuck. */
  *tiger(m) {
    const { e, w } = m;
    const f = w.field;
    const n = 6;
    const wide = (f.r * 2) / n;
    let last = -1;
    for (let i = 0; i < (e.stage > 1 ? 4 : 3); i++) {
      const across = i % 2 === 1;
      let gap = Math.floor(w.random() * (n - 2)) + 1;
      if (gap === last) gap = gap === n - 2 ? 1 : gap + 1;
      last = gap;
      const time = Math.max(1.35, m.quick(1.6)) + (w.coop ? 0.15 : 0);
      m.wind(time);
      for (let k = 0; k < n; k++) {
        if (k === gap) continue;
        const at = -f.r + wide * (k + 0.5);
        m.lane(across ? f.x - f.r : f.x + at, across ? f.y + at : f.y - f.r, across ? 0 : Math.PI / 2, f.r * 2, wide / 2 - 1, time + k * 0.05, { damage: Math.round(m.hurt(1.05)), push: 40 });
        w.events.push({ type: 'tick', x: e.x, y: e.y, high: false });
        yield* m.wait(0.05);
      }
      yield* m.wait(time + 0.1);
      e.state = 'leap';
      yield* m.wait(0.25);
    }
  },

  /** One wing, then the other. Near the end both of them almost at once. */
  *scarlet(m) {
    const { e, w } = m;
    const f = w.field;
    yield* m.wait(0.3, () => w.walk(e, angleTo(e, f), 1.4));
    const beats = e.stage > 1 ? 7 : 6;
    let side = w.random() < 0.5 ? 1 : -1;
    for (let i = 0; i < beats; i++) {
      // Twice the same one now and then, so that counting does not help.
      if (w.random() < 0.72) side = -side;
      const time = Math.max(0.72, m.quick(1.25 - i * 0.07));
      m.wind(time);
      half(m, side > 0 ? 0 : Math.PI, time, { damage: Math.round(m.hurt(0.95)), push: 70, field: i === beats - 1 ? 'fire' : undefined });
      yield* m.wait(time + 0.08);
      e.state = 'leap';
      for (let k = 0; k < 5; k++) m.shoot(e.x, e.y, (side > 0 ? 0 : Math.PI) + (k - 2) * 0.42, 150, 0.5);
    }
    yield* m.wait(0.6);
  },

  /** Waves from it and from the other side of the ring at once. They meet half way. */
  *deep(m) {
    const { e, w } = m;
    const f = w.field;
    m.wind(0.9);
    yield* m.wait(0.9);
    e.state = 'leap';
    const a = angleTo(f, e);
    const far = Math.max(70, dist(f, e));
    const snake = { x: f.x - cos(a) * far, y: f.y - sin(a) * far };
    for (let i = 0; i < (e.stage > 1 ? 5 : 4); i++) {
      for (const at of [e, snake]) {
        w.addRing(e, at.x, at.y, f.r * 1.35, m.hurt(0.75), 128 + i * 9, 0.27);
        w.events.push({ type: 'slam', x: at.x, y: at.y, r: 44 });
      }
      yield* m.wait(1.5 - i * 0.1);
      // The snake bites at whoever waits next to it.
      m.mark(snake.x, snake.y, 54, 0.8, RAIN, 1, { sky: 'ice' });
    }
    yield* m.wait(0.9);
  },

  /** Wherever somebody has walked a flower opens, and it does not stay small. */
  *qilin(m) {
    const { e, w } = m;
    const time = e.stage > 2 ? 6 : 5;
    m.wind(0.5);
    yield* m.wait(0.5);
    let beat = 0;
    for (let t = 0; t < time; t += STEP) {
      w.walk(e, angleTo(e, w.field), 0.7);
      if (t >= beat) {
        beat += 0.3;
        for (const p of m.people) if (!p.downed) m.mark(p.x, p.y, 25, 0.95, RAIN, 0.85, { sky: 'star' });
        w.events.push({ type: 'tick', x: e.x, y: e.y, high: Math.round(t / 0.3) % 4 === 0 });
      }
      yield;
    }
    e.state = 'leap';
    for (const p of m.people) for (let i = 0; i < 6; i++) m.lane(p.x, p.y, (i / 6) * Math.PI, 150, 9, 1, { damage: Math.round(m.hurt(0.8)), push: 30 });
    yield* m.wait(1.5);
  },

  /** Runs for it with the whole cart, and hits every wall on the way. */
  *rover(m) {
    const { e, w } = m;
    const f = w.field;
    const edge = f.r - w.radius(e) - 4;
    for (let i = 0; i < (e.stage > 1 ? 7 : 5); i++) {
      const aim = angleTo(e, m.target) + (w.random() - 0.5) * 0.5;
      // How far it is to the wall in this direction.
      const [dx, dy] = [e.x - f.x, e.y - f.y];
      const b = dx * cos(aim) + dy * sin(aim);
      const far = Math.max(40, -b + Math.sqrt(Math.max(0, b * b - (dx * dx + dy * dy) + edge * edge)));
      const time = Math.max(0.42, m.quick(i ? 0.55 : 0.95));
      e.dir = aim;
      m.lane(e.x, e.y, aim, far, w.radius(e) + 5, time);
      m.wind(time);
      yield* m.wait(time);
      e.state = 'leap';
      const from = { x: e.x, y: e.y };
      const hit = new Set<number>();
      let drop = 0.3;
      yield* m.wait(far / 430, (k) => {
        e.x = from.x + cos(aim) * far * k;
        e.y = from.y + sin(aim) * far * k;
        for (const p of m.people) if (!hit.has(p.id) && p.air === 0 && dist(p, e) < w.radius(e) + 11) { hit.add(p.id); w.hurtPlayer(p, m.hurt(1.1), e, 200); }
        if (k > drop) { drop += 0.34; m.mark(e.x, e.y, 24, 1.1, RAIN, 0.8, { sky: 'anvil' }); }
      });
      w.events.push({ type: 'slam', x: e.x, y: e.y, r: 50 });
      for (let k = 0; k < 7; k++) m.shoot(e.x, e.y, aim + Math.PI + (k - 3) * 0.34, 140, 0.5);
      yield* m.wait(0.12);
    }
    m.call('翻車');
    e.state = 'recover';
    e.t = e.open = 3.4;
    yield* m.wait(3.4);
  },

  /** Three heads call out three tiles, and then they play them. */
  *triad(m) {
    const { e, w } = m;
    const order = PARTS.map((id) => id);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(w.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    m.wind(order.length * 0.75);
    for (const id of order) { m.call({ red: '中', green: '發', white: '白' }[id as 'red' | 'green' | 'white']); w.events.push({ type: 'tick', x: e.x, y: e.y, high: id === 'red' }); yield* m.wait(0.75); }
    for (const id of order) {
      const time = Math.max(1.25, m.quick(1.45));
      m.wind(time);
      if (id === 'red') { w.addRing(e, e.x, e.y, w.field.r * 1.9, m.hurt(0.9), 175, 0.5); yield* m.wait(time); }
      else if (id === 'green') { m.mark(e.x, e.y, w.radius(e) + 92, time, RAIN, 1.2); yield* m.wait(time); }
      else { m.everywhere(time, 1.2, { safe: [{ x: e.x, y: e.y, r: w.radius(e) + 44 }] }); yield* m.wait(time); }
      yield* m.wait(0.2);
    }
  },
};
