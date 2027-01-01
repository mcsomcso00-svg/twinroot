// The extra that an element gives to an ultimate, see data/twists.ts. Runs right after it.
import { atan2, cos, hypot, sin } from './exact';
import type { Infusion } from '../data/ults';
import type { Twist } from '../data/twists';
import { STEP } from '../data/tuning';
import type { Element, Enemy, Shot, SkyKind } from './types';
import type { Point } from './map';
import type { Hand, Mark } from './ults';

const TAU = Math.PI * 2;
const dist = (a: Point, b: Point) => hypot(a.x - b.x, a.y - b.y);
const angleTo = (a: Point, b: Point) => atan2(b.y - a.y, b.x - a.x);
type Script = Generator<void, void, void>;

const SKY: Record<Infusion, SkyKind> = { none: 'light', fire: 'fire', ice: 'ice', storm: 'bolt', venom: 'slime', spirit: 'light', water: 'water', wind: 'petal' };
const SHOT: Record<Infusion, Shot['kind']> = { none: 'wave', fire: 'orb', ice: 'ice', storm: 'spark', venom: 'seed', spirit: 'spirit', water: 'drop', wind: 'gust' };
const ELEMENT: Partial<Record<Infusion, Element>> = { fire: 'fire', ice: 'ice', storm: 'storm', spirit: 'spirit', water: 'water', wind: 'wind' };

export function* wait(time: number, each?: (share: number) => void): Script {
  const n = Math.max(1, Math.round(time / STEP));
  for (let i = 1; i <= n; i++) { each?.(i / n); yield; }
}
/** Runs several scripts next to each other. */
export function* all(list: Script[]): Script {
  let running = list;
  while (running.length) {
    running = running.filter((s) => !s.next().done);
    yield;
  }
}
export function* later(time: number, run: Script): Script { yield* wait(time); yield* run; }

/** `share` is less than one for the second of two elements. */
export function* twistScript(h: Hand, twist: Twist, kind: Infusion, share: number, at: Point, marks: Mark[], again: (power: number) => Script): Script {
  const { w, p } = h;
  const { n } = twist;
  const colour = h.colourOf(kind);
  const friends = () => w.players.filter((q) => q.active && !q.downed);
  const alive = (e: Enemy) => e.hp > 0 && !w.untouchable(e);
  /** Whoever the ultimate has hit, or at least whoever is close. */
  const struck = () => { const list = [...h.struck].filter(alive); return list.length ? list : h.foes(p, 170); };
  const hit = (e: Enemy, damage: number, from: Point, heavy = false) => h.hitAs([kind], e, damage * share, from, heavy);
  const boom = (spot: Point, r: number, damage: number) => {
    if (kind === 'ice') w.events.push({ type: 'ice', x: spot.x, y: spot.y, r }); else w.events.push({ type: 'burst', x: spot.x, y: spot.y, r });
    for (const e of h.foes(spot, r)) hit(e, damage, spot);
  };
  const shot = (dir: number, speed: number, damage: number, extra: Partial<Shot>, from: Point = p) =>
    w.addShot(p.id, from.x, from.y, dir, speed, w.scaled(p, damage * share), extra.pierce ?? 0, { kind: SHOT[kind], school: h.school, skill: true, element: ELEMENT[kind], burn: kind === 'fire', toxic: kind === 'venom', ...extra });

  switch (twist.do) {
    // These have already done their work.
    case 'ramp': case 'grow': case 'wide': case 'cull': return;
    case 'ring':
      yield* all(Array.from({ length: n }, (_, i) => later(i * 0.03, (function* () {
        const a = p.facing + (i / n) * TAU;
        boom({ x: p.x + cos(a) * 58, y: p.y + sin(a) * 58 }, 36, 150 / n + 14);
        yield* wait(0.24);
        boom({ x: p.x + cos(a) * 108, y: p.y + sin(a) * 108 }, 36, 150 / n + 8);
      })())));
      return;
    case 'trail': {
      const list = h.path.length ? h.path : [at];
      const spots = Array.from({ length: n }, (_, i) => list[Math.floor((i / n) * list.length)]);
      for (const s of spots) marks.push({ shape: 'pool', x: s.x, y: s.y, r: 26, angle: 0, colour });
      yield* wait(0.5);
      for (const s of spots) { marks.shift(); boom(s, 40, 34); yield* wait(0.05); }
      return;
    }
    case 'rain':
      yield* all(Array.from({ length: n }, (_, i) => later(i * 0.1, (function* () {
        const list = struck();
        const e = list[i % Math.max(1, list.length)];
        const s = e ? { x: e.x, y: e.y } : { x: p.x + cos(i * 2.4) * 70, y: p.y + sin(i * 2.4) * 70 };
        w.events.push({ type: 'fall-in', x: s.x, y: s.y, r: 24, dur: 0.3, sky: SKY[kind] });
        yield* wait(0.3);
        boom(s, 28, 60 / n + 12);
      })())));
      return;
    case 'seek':
      for (let i = 0; i < n; i++) { shot(p.facing + ((i + 0.5) / n - 0.5) * 4.4, 185, 60 / n + 7, { life: 2.6, home: 8, r: 2 }); yield* wait(0.04); }
      return;
    case 'wave':
      for (let i = 0; i < n; i++) { shot(p.facing + (n > 1 ? (i / (n - 1) - 0.5) * 0.8 : 0), 270, 70 / n + 12, { kind: 'wave', life: 1.1, pierce: 99, r: 14 + 26 / n, heavy: true }); yield* wait(0.1); }
      return;
    case 'split':
      for (let i = 0; i < n; i++) shot(p.facing + (i / n) * TAU, 330, 26, { life: 0.8, pierce: 4, r: 3 });
      return;
    case 'mark':
      for (const e of struck()) marks.push({ shape: 'ball', x: e.x, y: e.y - 26, r: 5, angle: 0, colour });
      yield* wait(0.45);
      marks.length = 0;
      for (const e of struck()) { w.events.push({ type: 'burst', x: e.x, y: e.y, r: 30 }); hit(e, n * 2.4, p, true); }
      return;
    case 'pull': {
      const c = { x: p.x, y: p.y };
      w.events.push({ type: 'charge', x: c.x, y: c.y });
      yield* wait(0.4, () => {
        for (const e of h.foes(c, n)) if (!e.boss && e.stand === undefined && dist(e, c) > 30) { const a = angleTo(e, c); e.x += cos(a) * 190 * STEP; e.y += sin(a) * 190 * STEP; }
      });
      w.events.push({ type: 'slam', x: c.x, y: c.y, r: 74 });
      boom(c, 74, 40 + n * 0.2);
      return;
    }
    case 'push':
      w.events.push({ type: 'slam', x: p.x, y: p.y, r: 120 });
      for (const e of h.foes(p, 120)) {
        const a = angleTo(p, e);
        hit(e, 22 + n * 0.1, p, true);
        if (!e.boss && e.stand === undefined) { e.kx += cos(a) * n; e.ky += sin(a) * n; w.daze(e, 0.6); }
      }
      return;
    case 'post': {
      const c = { x: at.x, y: at.y };
      marks.push({ shape: 'pool', x: c.x, y: c.y, r: 70, angle: 0, colour }, { shape: 'ball', x: c.x, y: c.y - 20, r: 9, angle: 0, colour });
      const beats = Math.round(n / 0.5);
      for (let i = 0; i < beats; i++) {
        yield* wait(0.5);
        for (const e of h.foes(c, 74)) { if (kind === 'storm') w.events.push({ type: 'zap', points: [{ x: c.x, y: c.y - 20 }, { x: e.x, y: e.y - 6 }] }); hit(e, 80 / beats + 3, c); }
      }
      return;
    }
    case 'pools': {
      const list = struck();
      const spots = Array.from({ length: n }, (_, i) => {
        const e = list[i];
        const a = i * 2.4;
        return e ? { x: e.x, y: e.y } : { x: p.x + cos(a) * (30 + i * 11), y: p.y + sin(a) * (30 + i * 11) };
      });
      for (const s of spots) marks.push({ shape: 'pool', x: s.x, y: s.y, r: 34, angle: 0, colour });
      for (let i = 0; i < 7; i++) {
        yield* wait(0.5);
        const done = new Set<number>();
        for (const s of spots) for (const e of h.foes(s, 34)) if (!done.has(e.id)) { done.add(e.id); hit(e, 7 + n, s); }
      }
      return;
    }
    case 'orbit': {
      const last = new Map<number, number>();
      const balls = Array.from({ length: n }, () => { const m: Mark = { shape: 'ball', x: p.x, y: p.y, r: 7, angle: 0, colour }; marks.push(m); return m; });
      for (let t = 0; t < 3.4; t += STEP) {
        balls.forEach((m, i) => {
          const a = t * 4.2 + (i / n) * TAU;
          m.x = p.x + cos(a) * 54;
          m.y = p.y + sin(a) * 54;
          for (const e of h.foes(m, 13)) if (t - (last.get(e.id) ?? -1) > 0.34) { last.set(e.id, t); hit(e, 9 + n, m); }
        });
        yield;
      }
      return;
    }
    case 'chain': {
      let from: Point = p;
      let e: Enemy | null = struck().sort((a, b) => dist(a, p) - dist(b, p))[0] ?? null;
      for (let i = 0; i < n && e; i++) {
        w.events.push({ type: 'zap', points: [{ x: from.x, y: from.y - 8 }, { x: e.x, y: e.y - 6 }] });
        hit(e, 52 / n + 9, from);
        from = { x: e.x, y: e.y };
        const now: Enemy = e;
        // Alone, it goes on striking the same one.
        e = w.nearestFoe(from, 150, (o) => o !== now) ?? (alive(now) ? now : null);
        yield* wait(0.07);
      }
      return;
    }
    case 'echo':
      for (let i = 0; i < n; i++) {
        yield* wait(0.2);
        for (const e of struck()) {
          const a = i * 1.9 + 0.6;
          w.events.push({ type: 'cut', x: e.x - cos(a) * 34, y: e.y - sin(a) * 34, x2: e.x + cos(a) * 34, y2: e.y + sin(a) * 34, colour });
          hit(e, 40 / n + 9, p, i === n - 1);
        }
      }
      return;
    case 'again':
      yield* wait(0.3);
      yield* again(n / 100);
      return;
    case 'spread':
      for (const e of struck()) {
        w.events.push({ type: 'burst', x: e.x, y: e.y, r: 34 });
        for (const o of h.foes(e, n)) if (o !== e) { h.touch(kind, o); hit(o, 10, e); }
        hit(e, 30 + n * 0.2, p);
      }
      return;
    case 'freeze': {
      const list = struck();
      for (const e of list) { w.events.push({ type: 'ice', x: e.x, y: e.y, r: 20 }); w.freeze(e, n); }
      yield* wait(Math.min(1, n * 0.5));
      for (const e of list) if (alive(e)) { w.events.push({ type: 'ice', x: e.x, y: e.y, r: 32 }); hit(e, 34 + n * 9, p, true); }
      return;
    }
    case 'stun':
      yield* wait(0.15);
      for (const e of struck()) { w.events.push({ type: 'slam', x: e.x, y: e.y, r: 26 }); hit(e, 30 + n * 8, p, true); w.daze(e, n); }
      return;
    case 'weak':
      for (const e of struck()) { w.events.push({ type: 'burst', x: e.x, y: e.y, r: 24 }); e.marked = Math.max(e.marked, n * share); hit(e, 24, p); }
      return;
    case 'feast': {
      const count = Math.min(6, [...h.struck].reduce((sum, e) => sum + (e.boss ? 4 : 1), 0));
      for (const q of friends()) w.heal(q, w.maxHp(q) * (n / 100) * count * share);
      return;
    }
    case 'shield': for (const q of friends()) { q.shield = Math.max(q.shield, Math.round(w.maxHp(q) * (n / 100) * share)); q.shieldT = 9; } break;
    case 'rage': p.rage = Math.min(99, p.rage + n * share); break;
    case 'mana': p.mana = Math.min(w.maxMana(p), p.mana + w.maxMana(p) * (n / 100) * share); p.stamina = w.maxStamina(p); break;
    case 'haste': p.wind = Math.max(p.wind, n * share); p.gale = Math.max(p.gale, n * share); break;
    case 'fury': for (const q of friends()) q.fury = Math.max(q.fury, n * share); break;
    case 'stone': for (const q of friends()) q.stone = Math.max(q.stone, n * share); break;
    case 'crit': p.deadly = Math.max(p.deadly, n * share); break;
    case 'guard': for (const q of friends()) q.invuln = Math.max(q.invuln, n * share); break;
  }
  // Gifts are seen, even if they hurt nobody.
  for (const q of friends()) w.events.push({ type: 'burst', x: q.x, y: q.y, r: 22 });
}
