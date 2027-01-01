// The one trick of every outfit.
import { SUITS } from '../data/suits';
import type { SkinId } from '../data/joy';
import type { Spur } from '../data/spoils';
import { ArtHand, line, runPlan, type Script } from './arts';
import { angleTo, dist, sin } from './exact';
import { wait } from './twists';
import type { Infusion } from '../data/ults';
import type { Enemy, Player } from './types';
import type { World } from './world';

const TAU = Math.PI * 2;
/** What it is made of decides how it mixes with other elements. */
const MADE: Partial<Record<SkinId, Infusion>> = { bunny: 'ice', egg: 'fire', lion: 'fire', neon: 'storm', cake: 'fire', flame: 'fire', moon: 'spirit', steamer: 'storm', lantern: 'fire', well: 'water', jade: 'spirit' };
const PLANS: Record<SkinId, (h: ArtHand, at: { x: number; y: number }) => Script> = {
  *plain(h) {
    const { p, w } = h;
    w.heal(p, w.maxHp(p) * 0.03);
    p.stamina = Math.min(w.maxStamina(p), p.stamina + w.maxStamina(p) * 0.5);
    yield* wait(0.05);
  },
  *bunny(h) {
    const at = line(h.p, h.p.facing, 22);
    const m = h.mark('bomb', at.x, at.y - 60, 11, 0, 0xffc8dc);
    yield* wait(0.3, (k) => { m.y = at.y - 60 * (1 - k * k); });
    h.drip(m);
    h.slam(at, 62 * h.wide, 22);
    for (const e of h.foes(at, 62 * h.wide)) h.w.chill(e, 4);
  },
  *bubble(h) {
    const { p } = h;
    for (let i = 0; i < 8; i++) { h.shot(p.facing + (i - 3.5) * 0.16, 270, 10, { kind: 'orb', life: 1.2, home: 5 }, p); yield* wait(0.04); }
  },
  *egg(h, at) {
    const pool = h.mark('pool', at.x, at.y, 52 * h.wide, 0, 0xffd24a);
    yield* wait(3, (k) => {
      const t = k * 3;
      pool.r = 52 * h.wide * Math.min(1, t * 5) * (k > 0.85 ? (1 - k) / 0.15 : 1);
      if (Math.floor(t * 2) === Math.floor((t - 1 / 60) * 2)) return;
      for (const e of h.foes(at, pool.r)) h.hit(e, 9, at);
      for (const q of h.friends()) if (dist(q, at) < pool.r) h.w.heal(q, h.w.maxHp(q) * 0.02);
    });
  },
  *shrimp(h) {
    const { p, w } = h;
    p.shield = Math.max(p.shield, w.maxHp(p) * 0.1);
    p.shieldT = Math.max(p.shieldT, 5);
    const m = h.mark('ring', p.x, p.y, 34, 0, 0xffe8e8);
    yield* wait(0.35, (k) => { m.x = p.x; m.y = p.y; m.r = 34 - k * 20; });
  },
  *lion(h) {
    const { p } = h;
    const [from, dir] = [{ x: p.x, y: p.y }, p.facing];
    for (let i = 1; i <= 7; i++) { const at = line(from, dir + (i % 2 ? 0.16 : -0.16), i * 24); h.boom(at, 24 * h.wide, 13); yield* wait(0.06); }
  },
  *neon(h, at) {
    let from = { x: at.x, y: at.y };
    const lit = new Set<number>();
    for (let i = 0; i < 5; i++) {
      const e = h.foes(from, 150).filter((o) => !lit.has(o.id)).sort((a, b) => dist(a, from) - dist(b, from) || a.id - b.id)[0];
      if (!e) return;
      lit.add(e.id);
      h.w.events.push({ type: 'cut', x: from.x, y: from.y - 8, x2: e.x, y2: e.y - 8, colour: i % 2 ? 0x3affe8 : 0xff4ac8 });
      h.hit(e, 18, from);
      from = { x: e.x, y: e.y };
      yield* wait(0.07);
    }
  },
  *cake(h) {
    const { p, w } = h;
    const spots = Array.from({ length: 5 }, (_, i) => line(p, p.facing + (i / 5) * TAU, 72));
    const marks = spots.map((o) => h.mark('bomb', o.x, o.y - 8, 7, 0, 0xffb8d8));
    yield* wait(1.2, (k) => marks.forEach((m, i) => { m.r = 6 + Math.abs(sin(k * 14 + i)) * 3; }));
    marks.forEach((m) => h.drip(m));
    for (const o of spots) h.boom(o, 46 * h.wide, 26);
    for (const q of h.friends()) w.heal(q, w.maxHp(q) * 0.08);
  },
  *flame(h) {
    const { p } = h;
    const dir = p.facing;
    const struck = new Set<number>();
    for (let i = 1; i <= 4; i++) {
      const at = line(p, dir, i * 26);
      h.w.events.push({ type: 'burst', x: at.x, y: at.y, r: (12 + i * 7) * h.wide });
      for (const e of h.foes(at, (12 + i * 8) * h.wide)) if (!struck.has(e.id)) { struck.add(e.id); h.hit(e, 34, p, true); }
      yield* wait(0.06);
    }
  },
  *peacock(h) {
    const { p } = h;
    for (let i = -4; i <= 4; i++) h.shot(p.facing + i * 0.17, 330, 13, { kind: 'wave', life: 0.7 }, p, 9);
    yield* wait(0.05);
  },
  *moon(h) {
    const { p } = h;
    for (let i = 0; i < 9; i++) { h.shot(p.facing + Math.PI + (i - 4) * 0.32, 230, 12, { kind: 'spirit', life: 1.7, home: 8 }, p); yield* wait(0.03); }
  },
  *galaxy(h) {
    const e = h.foe(h.p, 260);
    if (!e) return;
    const at = { x: e.x, y: e.y };
    const m = h.mark('sun', at.x + 90, at.y - 170, 9, 0, 0xffe8ff);
    yield* wait(0.5, (k) => { m.x = at.x + 90 * (1 - k); m.y = at.y - 170 * (1 - k); });
    h.drip(m);
    h.boom(at, 50 * h.wide, 34);
  },
  *steamer(h) {
    const { p } = h;
    const [from, dir] = [{ x: p.x, y: p.y }, p.facing];
    for (let i = 1; i <= 4; i++) { h.bolt(line(from, dir, i * 40), 34 * h.wide, 20); yield* wait(0.08); }
  },
  *shutter(h, at) {
    const spot = h.foe(at, 120) ?? at;
    const m = h.mark('cart', spot.x, spot.y - 150, 26, Math.PI / 2, 0xe8ecf4);
    yield* wait(0.24, (k) => { m.y = spot.y - 150 * (1 - k * k); });
    h.drip(m);
    h.slam(spot, 58 * h.wide, 36);
    for (const e of h.foes(spot, 58 * h.wide)) h.w.daze(e, 1);
  },
  *lantern(h) {
    const { p, w } = h;
    const up = [-1, 0, 1].map((s) => h.mark('lantern', p.x + s * 26, p.y - 30, 9, 0, 0xff5a3a));
    for (const q of h.friends()) w.heal(q, w.maxHp(q) * 0.03);
    yield* wait(0.5, (k) => up.forEach((m, i) => { m.x = p.x + (i - 1) * 26; m.y = p.y - 30 - k * 14; }));
    for (const m of up) { const e = h.foe(m, 260); h.shot(e ? angleTo(m, e) : p.facing, 290, 18, { kind: 'orb', life: 1.1, home: 7, burst: 26, burn: true }, m); }
    h.marks.length = 0;
  },
  *well(h) {
    const { p, w } = h;
    const r = 88 * h.wide;
    w.events.push({ type: 'slam', x: p.x, y: p.y, r });
    for (const e of h.foes(p, r)) { h.hit(e, 20, p, true); h.shove(e, angleTo(p, e), 380); }
    p.shield = Math.max(p.shield, w.maxHp(p) * 0.12);
    p.shieldT = Math.max(p.shieldT, 6);
    yield* wait(0.05);
  },
  *jade(h) {
    const { p } = h;
    const steps = [];
    for (let i = 0; i < 5; i++) { steps.push(h.mark('pool', p.x, p.y, 13, 0, 0xffe08a)); yield* wait(0.13); }
    for (const m of steps) { h.drip(m); h.boom(m, 42 * h.wide, 20); yield* wait(0.07); }
  },
  *hawker(h) {
    const { p, w } = h;
    const [from, dir] = [line(p, p.facing + Math.PI, 60), p.facing];
    const m = h.mark('cart', from.x, from.y, 20, dir, 0xffb04a);
    const struck = new Set<number>();
    yield* wait(0.6, (k) => {
      const at = line(from, dir, k * 290);
      m.x = at.x; m.y = at.y;
      for (const e of h.foes(at, 30 * h.wide)) if (!struck.has(e.id)) { struck.add(e.id); h.hit(e, 30, p, true); h.shove(e, dir, 300); }
    });
    if (struck.size) for (let i = 0; i < 2; i++) w.addPickup('essence', m.x, m.y);
    h.drip(m);
  },
  *weather(h) {
    const { p, w } = h;
    const now = Math.floor(w.stageT / 7 + p.gait) % 3;
    if (now === 0) { const at = h.foe(p, 220) ?? p; const m = h.mark('sun', at.x, at.y - 70, 13, 0, 0xffd24a); const spot = { x: at.x, y: at.y }; yield* h.linger(spot, 56 * h.wide, 1.5, 0.3, 7, undefined, (t) => { m.r = 13 + sin(t * 9) * 2; }); h.drip(m); }
    else if (now === 1) { const m = h.mark('rain', p.x, p.y, 70, 0, 0x6ac0ff); yield* h.linger(p, 78 * h.wide, 1.5, 0.5, 5, (e) => { e.wet = 5; }, () => { m.x = p.x; m.y = p.y; }); h.drip(m); for (const q of h.friends(160)) w.heal(q, w.maxHp(q) * 0.04); }
    else for (let i = 0; i < 3; i++) { const list = h.foes(p, 230); const e = list[Math.floor(w.random() * list.length)]; if (e) h.bolt({ x: e.x, y: e.y }, 36 * h.wide, 20); yield* wait(0.18); }
  },
  *arcade(h) {
    const { p, w } = h;
    const e = h.foes(p, 240).sort((a, b) => a.hp - b.hp || a.id - b.id)[0];
    if (!e) return;
    const m = h.mark('coil', e.x, e.y - 150, 16, 0, 0xa06aff);
    yield* wait(0.45, (k) => { m.x = e.x; m.y = e.y - 150 * (1 - k); });
    h.hit(e, 52, p, true);
    w.daze(e, 0.8);
    yield* wait(0.3, (k) => { m.y = e.y - 150 * k; });
    h.drip(m);
  },
};

/** Tells an outfit what has happened to whoever wears it. */
export function suitUp(w: World, p: Player, on: Spur, e?: Enemy) {
  const { skin } = p.hero;
  const suit = SUITS[skin];
  const t = p.suit;
  if (suit.on !== on || t.wait > 0 || ++t.n < suit.n) return;
  t.n = 0;
  t.wait = suit.cool;
  w.events.push({ type: 'suit', player: p.id, skin });
  const at = e ? { x: e.x, y: e.y } : { x: p.x, y: p.y };
  runPlan(w, p, [MADE[skin] ?? 'none'], (h) => PLANS[skin](h, at));
}
