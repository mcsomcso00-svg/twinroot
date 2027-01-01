// Keepsakes of bosses at work: each has a small version of the move of whoever it came from.
import { STEP } from '../data/tuning';
import { KEEPSAKES, type Spur } from '../data/spoils';
import { angleTo, cos, dist, sin } from './exact';
import { ArtHand, line, runPlan, type Script } from './arts';
import { wait } from './twists';
import type { BossId, Enemy, Player } from './types';
import { suitUp } from './suits';
import type { World } from './world';

const TAU = Math.PI * 2;
const INKY = 0x5a4a8a;
type Plan = (h: ArtHand, at: { x: number; y: number }) => Script;
const PLANS: Record<BossId, Plan> = {
  *mire(h) {
    const { p, w } = h;
    const m = h.mark('whirl', p.x, p.y, 110 * h.wide, 0, 0x8ad04a);
    yield* wait(0.5, (k) => { m.x = p.x; m.y = p.y; m.angle = -k * 5; h.pull(p, 130 * h.wide, 60); });
    h.boom(p, 70 * h.wide, 46);
    w.heal(p, w.maxHp(p) * 0.05);
  },
  *bloom(h) {
    const { p, w } = h;
    w.events.push({ type: 'burst', x: p.x, y: p.y - 10, r: 70 });
    for (const e of h.foes(p, 130 * h.wide)) { h.hit(e, 20, p); w.daze(e, 1.1); }
    yield* wait(0.1);
  },
  *stump(h) {
    const { p } = h;
    const [from, dir] = [{ x: p.x, y: p.y }, p.facing];
    for (let i = 1; i <= 3; i++) { h.slam(line(from, dir, i * 38), (24 + i * 5) * h.wide, 20 + i * 5); yield* wait(0.12); }
  },
  *crown(h) {
    const { p, w } = h;
    for (const r of [60, 95]) { h.slam(p, r * h.wide, 15); yield* wait(0.22); }
    p.stamina = Math.min(w.maxStamina(p), p.stamina + w.maxStamina(p) * 0.3);
  },
  *worm(h, at) {
    const marks = Array.from({ length: 10 }, () => h.mark('scale', at.x, at.y, 9, 0, 0xd8a860));
    yield* h.linger(at, 62 * h.wide, 0.9, 0.3, 15, (e) => h.shove(e, angleTo(e, at), 110), (t) => marks.forEach((m, i) => { const a = (i / 10) * TAU + t * 4; const r = (100 - t * 92) * h.wide; m.x = at.x + cos(a) * r; m.y = at.y + sin(a) * r; }));
    h.boom(at, 34 * h.wide, 22);
  },
  *sun(h) {
    const { p } = h;
    const marks = Array.from({ length: 6 }, (_, i) => h.mark('sun', p.x, p.y, 7 + i, 0, 0xffe08a));
    const struck = new Set<number>();
    const from = p.facing;
    yield* wait(0.9, (k) => {
      const a = from + k * TAU;
      marks.forEach((m, i) => { const at = line(p, a, 20 + i * 18 * h.wide); m.x = at.x; m.y = at.y; });
      for (const m of marks) for (const e of h.foes(m, 13)) if (!struck.has(e.id)) { struck.add(e.id); h.hit(e, 40, p, true); }
    });
  },
  *moon(h) {
    const { p } = h;
    for (let i = -1; i <= 1; i++) h.shot(p.facing + i * 0.6, 260, 20, { kind: 'orb', life: 1.1, home: 7 }, p, 2);
    yield* wait(0.05);
  },
  *forge(h) {
    const { p, w } = h;
    const e = h.foe(p, 220);
    if (!e) return;
    const m = h.mark('bomb', e.x, e.y - 30, 9, 0, 0xff8a3a);
    yield* wait(2, (k) => { m.x = e.x; m.y = e.y - w.radius(e) * 2 - 8; m.r = 8 + Math.abs(sin(k * k * 40)) * 4; });
    h.drip(m);
    h.boom(m, 74 * h.wide, 66);
  },
  *nameless(h) {
    const { p } = h;
    for (let i = 0; i < 10; i++) h.shot((i / 10) * TAU, 210, 13, { kind: 'orb', life: 1.6, home: 6 }, p);
    yield* wait(0.05);
  },
  *spider(h, at) {
    const list = h.foes(at, 150 * h.wide).slice(0, 5);
    const mid = { x: 0, y: 0 };
    for (const e of list) { mid.x += e.x / list.length; mid.y += e.y / list.length; }
    for (let i = 1; i < list.length; i++) h.w.events.push({ type: 'cut', x: list[i - 1].x, y: list[i - 1].y - 6, x2: list[i].x, y2: list[i].y - 6, colour: 0xf0f0ff });
    yield* wait(0.25);
    for (const e of list) { if (e.hp <= 0) continue; h.shove(e, angleTo(e, mid), dist(e, mid) * 5); h.hit(e, 26, mid); }
  },
  *kraken(h, at) {
    const pool = h.mark('pool', at.x, at.y, 46 * h.wide, 0, INKY);
    yield* h.linger(at, pool.r, 2.6, 0.5, 6, (e) => h.w.chill(e, 0.5));
    h.slam(at, 54 * h.wide, 30);
  },
  *hare(h, at) {
    for (const [r, d, t] of [[26, 15, 0.26], [26, 15, 0.26], [50, 42, 0]] as const) {
      const e = h.foe(at, 90);
      if (e) { at.x = e.x; at.y = e.y; }
      h.slam(at, r * h.wide, d);
      yield* wait(t);
    }
  },
  *tick(h) {
    const { p, w } = h;
    for (const id of Object.keys(p.cools) as (keyof Player['cools'])[]) p.cools[id] = Math.max(0, (p.cools[id] ?? 0) - 3);
    w.heal(p, w.maxHp(p) * 0.06);
    p.mana = Math.min(w.maxMana(p), p.mana + w.maxMana(p) * 0.15);
    const m = h.mark('ring', p.x, p.y, 10, 0, 0x9ad0ff);
    yield* wait(0.5, (k) => { m.x = p.x; m.y = p.y; m.r = 60 * (1 - k); });
  },
  *neon(h) {
    const { p, w } = h;
    const roll = Math.floor(w.random() * 4);
    w.events.push({ type: 'legend', x: p.x, y: p.y - 44, name: ['心　心　心', '星　星　星', '雷　雷　雷', '七　七　七'][roll], colour: 0xff7ae0 });
    yield* wait(0.3);
    if (roll === 0) for (const q of h.friends()) w.heal(q, w.maxHp(q) * 0.12);
    else if (roll === 1) for (let i = 0; i < 18; i++) h.shot((i / 18) * TAU, 260, 15, { kind: 'star', life: 1 }, p, 2);
    else if (roll === 2) for (const e of h.foes(p, 210).slice(0, 6)) { h.bolt(e, 28, 30); yield* wait(0.07); }
    else for (const e of h.foes(p, 210)) { h.hit(e, 16, p, true); w.daze(e, 2); }
  },
  *red(h, at) {
    const r = 30 * h.wide;
    const cut = (x: number, y: number, dir: number, len: number) => h.cut({ x: at.x + x, y: at.y + y }, dir, len, 0xff3a4a);
    cut(0, -r * 0.5, 0, r); cut(0, r * 0.35, 0, r); cut(-r, 0, Math.PI / 2, r * 0.45); cut(r, 0, Math.PI / 2, r * 0.45);
    yield* wait(0.14);
    cut(0, 0, Math.PI / 2, r * 1.6);
    h.blast(at, 46 * h.wide, 42, true);
  },
  *green(h) {
    const { p, w } = h;
    p.hero.essence += 2;
    for (let i = 0; i < 5; i++) { const e = h.foe(p, 260); h.shot((e ? angleTo(p, e) : p.facing) + h.random(1.4), 280, 14, { kind: 'star', life: 1.2, home: 8 }); yield* wait(0.06); }
    w.events.push({ type: 'essence', x: p.x, y: p.y, amount: 2 });
  },
  *white(h) {
    const { p, w } = h;
    w.shots = w.shots.filter((s) => s.owner >= 0 || dist(s, p) > 150);
    w.events.push({ type: 'burst', x: p.x, y: p.y, r: 150 });
    p.shield = Math.max(p.shield, w.maxHp(p) * 0.14);
    p.shieldT = Math.max(p.shieldT, 6);
    yield* wait(0.05);
  },
  *azure(h) {
    const { p, w } = h;
    const [from, dir] = [{ x: p.x, y: p.y }, p.facing];
    const marks = Array.from({ length: 7 }, (_, i) => h.mark('scale', p.x, p.y, 12 - i * 1.3, dir, 0x6ae8c0));
    const struck = new Set<number>();
    yield* wait(0.75, (k) => {
      marks.forEach((m, i) => { const at = line(line(from, dir, Math.max(0, k * 300 - i * 15)), dir + Math.PI / 2, sin(k * 9 - i * 0.5) * 20); m.x = at.x; m.y = at.y; });
      for (const e of h.foes(marks[0], 26 * h.wide)) if (!struck.has(e.id)) { struck.add(e.id); h.hit(e, 44, from, true); e.wet = 5; }
      if (Math.floor(k * 9) !== Math.floor((k - 1 / 45) * 9)) w.events.push({ type: 'fall-in', x: marks[3].x, y: marks[3].y, r: 20, dur: 0.01, sky: 'water' });
    });
  },
  *tiger(h, at) {
    for (let i = -1; i <= 1; i++) {
      const spot = { x: at.x + i * 42 * h.wide, y: at.y };
      const m = h.mark('blade', spot.x, spot.y - 110, 26, Math.PI / 2, 0xe8f0ff);
      yield* wait(0.14, (k) => { m.y = spot.y - 110 * (1 - k * k); });
      h.drip(m);
      h.slam(spot, 36 * h.wide, 26);
      for (const e of h.foes(spot, 36 * h.wide)) h.w.daze(e, 0.9);
    }
  },
  *scarlet(h) {
    const { p, w } = h;
    w.heal(p, w.maxHp(p) * 0.08);
    for (const r of [60, 100]) { h.boom(p, r * h.wide, 24); yield* wait(0.16); }
    for (let i = 0; i < 6; i++) h.shot((i / 6) * TAU, 240, 12, { kind: 'orb', life: 1.1, home: 6 }, p);
  },
  *deep(h) {
    const { p, w } = h;
    const [from, dir] = [{ x: p.x, y: p.y }, p.facing];
    for (const k of [1, 2]) {
      for (const way of [0, Math.PI]) {
        const at = line(from, dir + way, 46 * k);
        h.slam(at, 52 * h.wide, 18);
        w.events.push({ type: 'fall-in', x: at.x, y: at.y, r: 30, dur: 0.01, sky: 'water' });
        for (const e of h.foes(at, 52 * h.wide)) { e.wet = 6; h.shove(e, angleTo(from, e), 240); }
      }
      yield* wait(0.16);
    }
  },
  *qilin(h) {
    const { p } = h;
    yield* wait(0.3);
    const from = { x: p.x, y: p.y };
    const turn = p.facing;
    const marks = Array.from({ length: 6 }, (_, i) => { const at = line(from, turn + (i / 6) * TAU, 44 * h.wide); return h.mark('sun', at.x, at.y, 8, 0, 0xffe08a); });
    for (const m of marks) { yield* wait(0.07, (k) => { m.r = 8 + k * 6; }); h.drip(m); h.boom(m, 34 * h.wide, 20); }
  },
  *rover(h) {
    const { p } = h;
    for (let i = 0; i < 3; i++) {
      const e = h.foe(p, 240);
      const to = e ? { x: e.x, y: e.y } : line(p, p.facing + (i - 1) * 0.4, 110);
      const m = h.mark('bomb', p.x, p.y, 9, 0, [0xffc04a, 0xff6a3a, 0xc8d0e0][i]);
      const from = { x: p.x, y: p.y };
      yield* wait(0.34, (k) => { m.x = from.x + (to.x - from.x) * k; m.y = from.y + (to.y - from.y) * k - (1 - k) * Math.abs(sin(k * 9)) * 16; });
      h.drip(m);
      h.boom(m, 46 * h.wide, 30);
    }
  },
  *triad(h) {
    const { p } = h;
    p.rage = Math.min(100, p.rage + 20);
    yield* wait(0.5);
    for (const colour of [0xff4a4a, 0x4ad07a, 0xf0f0ff]) {
      const e = h.foe(p, 260);
      const at = e ? { x: e.x, y: e.y } : line(p, p.facing, 70);
      const m = h.mark('scale', at.x, at.y - 150, 22, Math.PI / 2, colour);
      yield* wait(0.3, (k) => { m.y = at.y - 150 * (1 - k * k); });
      h.drip(m);
      h.slam(at, 62 * h.wide, 48);
    }
  },
};

/** Tells what somebody wears that something has happened. */
export function spur(w: World, p: Player, on: Spur, e?: Enemy) {
  suitUp(w, p, on, e);
  for (const id of p.build.spoils) {
    const plan = KEEPSAKES[id];
    if (plan.on !== on) continue;
    const t = (p.spoils[id] ??= { n: 0, wait: 0 });
    if (t.wait > 0 || ++t.n < plan.n) continue;
    t.n = 0;
    t.wait = plan.cool;
    w.events.push({ type: 'spoil', player: p.id, boss: id });
    const at = e ? { x: e.x, y: e.y } : { x: p.x, y: p.y };
    runPlan(w, p, ['none'], (h) => PLANS[id](h, at));
  }
}
export function stepSpoils(w: World, p: Player) {
  for (const id of p.build.spoils) { const t = p.spoils[id]; if (t && t.wait > 0) t.wait = Math.max(0, t.wait - STEP); }
  p.suit.wait = Math.max(0, p.suit.wait - STEP);
  if ((p.build.spoils.includes('crown') || p.hero.skin === 'galaxy') && w.nearestFoe(p, 200)) spur(w, p, 'beat');
}
