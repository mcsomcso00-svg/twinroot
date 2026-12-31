// Ultimates run as small scripts next to the player who used them, the same way bosses do their moves.
import { atan2, cos, hypot, sin } from './exact';
import { INFUSED_BY, INFUSIONS, ULT, ULTS, type Infusion, type Ult, type UltId } from '../data/ults';
import { POISON, WEAPONS } from '../data/weapons';
import { STEP } from '../data/tuning';
import type { Enemy, Hero, Player, School, SkyKind, WeaponKind } from './types';
import type { Point } from './map';
import type { World } from './world';

const TAU = Math.PI * 2;
const dist = (a: Point, b: Point) => hypot(a.x - b.x, a.y - b.y);
const angleTo = (a: Point, b: Point) => atan2(b.y - a.y, b.x - a.x);
type Script = Generator<void, void, void>;

/** One ultimate that is going on. */
export interface Act { by: 0 | 1; id: UltId | 'duo'; colour: number; t: number; at: Point; run: Script; over?: boolean }

/** Elements of what a player holds and wears, at most two. */
export function infusions(p: Player): Infusion[] {
  const weapon = WEAPONS[p.weapon];
  const all: Infusion[] = weapon.type === 'shoot' && weapon.element ? [weapon.element] : [];
  for (const [perk, kind] of INFUSED_BY) if (p.build.perks.has(perk) && !all.includes(kind)) all.push(kind);
  return all.length ? all.slice(0, 2) : ['none'];
}

export const ultOf = (hero: Hero, weapon: WeaponKind): Ult => ULTS[weapon][hero.ults[weapon] ?? 0];
export function ultName(p: Player) {
  const extra = infusions(p).filter((i) => i !== (WEAPONS[p.weapon] as { element?: string }).element).map((i) => INFUSIONS[i].name).join('');
  return (extra ? extra + '・' : '') + ultOf(p.hero, p.weapon).name;
}

export function gainRage(w: World, p: Player, amount: number) {
  if (p.rage >= ULT.full || p.downed || !p.active || w.acts.some((a) => a.by === p.id)) return;
  p.rage = Math.min(ULT.full, p.rage + amount);
  if (p.rage >= ULT.full) w.events.push({ type: 'ready', player: p.id });
}

export function castUlt(w: World, p: Player, aim: number | null, go: number | null) {
  if (p.rage < ULT.full || p.reviving || p.air > 0 || p.dodge > 0) return;
  p.rage = 0;
  p.swing = p.shot = 0;
  p.invuln = Math.max(p.invuln, 0.9);
  const foe = aim === null ? w.prey(p, 300, go) : w.nearestFoe(p, 300, (e) => Math.abs(atan2(sin(angleTo(p, e) - aim), cos(angleTo(p, e) - aim))) < 0.6) ?? w.nearestFoe(p, 220);
  p.facing = foe ? angleTo(p, foe) : aim ?? p.facing;
  const kinds = infusions(p);
  const { id } = ultOf(p.hero, p.weapon);
  const colour = INFUSIONS[kinds[0]].colour;
  w.events.push({ type: 'ult', player: p.id, name: ultName(p), colour, duo: false });
  const hand = new Hand(w, p, kinds);
  const mate = w.acts.find((a) => a.by !== p.id && a.t < ULT.duo && a.id !== 'duo');
  const act: Act = { by: p.id, id, colour, t: 0, at: { x: p.x, y: p.y }, run: null! };
  act.run = timed(act, SCRIPTS[id](hand, foe ? { x: foe.x, y: foe.y } : { x: p.x + cos(p.facing) * 100, y: p.y + sin(p.facing) * 100 }, act.at));
  w.acts.push(act);
  if (!mate) return;
  // Both let go at nearly the same time.
  const duo: Act = { by: p.id, id: 'duo', colour: 0xffffff, t: 0, at: { x: p.x, y: p.y }, run: null! };
  duo.run = timed(duo, together(hand, w.players[mate.by], duo.at));
  w.acts.push(duo);
  w.events.push({ type: 'ult', player: p.id, name: ULT.name, colour: 0xffffff, duo: true });
}

function* timed(act: Act, run: Script): Script {
  while (!run.next().done) { act.t += STEP; yield; }
}

function* wait(time: number, each?: (share: number) => void): Script {
  const n = Math.max(1, Math.round(time / STEP));
  for (let i = 1; i <= n; i++) { each?.(i / n); yield; }
}

/** Everything a script needs to hit things as its player. */
class Hand {
  readonly school: School;
  private power: number;
  constructor(readonly w: World, readonly p: Player, readonly kinds: Infusion[]) {
    const weapon = WEAPONS[p.weapon];
    this.school = weapon.type === 'melee' ? 'melee' : weapon.magic ? 'magic' : 'ranged';
    this.power = w.scaled(p, kinds[0] === 'none' ? 1.15 : 1);
  }
  get wide() { return 1 + this.p.build.area / 100; }

  hit(e: Enemy, damage: number, from: Point, heavy = false) {
    const { w, p } = this;
    if (w.untouchable(e)) return;
    w.strike(e, p, damage * this.power, { school: this.school, heavy, dir: angleTo(from, e), skill: true });
    if (e.hp <= 0) return;
    for (const kind of this.kinds) {
      if (kind === 'fire') w.ignite(e, p);
      else if (kind === 'ice') w.chill(e, 1.5);
      else if (kind === 'venom') { e.poison = POISON.time; e.poisonBy = p.id; }
      else if (kind === 'spirit') for (const q of w.players) { if (q.active && !q.downed) q.hp = Math.min(w.maxHp(q), q.hp + w.maxHp(q) * 0.004); }
      else if (kind === 'storm') {
        const next = w.nearestFoe(e, 90, (o) => o !== e);
        if (!next) continue;
        w.events.push({ type: 'zap', points: [{ x: e.x, y: e.y - 6 }, { x: next.x, y: next.y - 6 }] });
        w.strike(next, p, damage * this.power * 0.3, { school: 'none', dir: angleTo(e, next) });
      }
    }
  }

  blast(at: Point, r: number, damage: number, heavy = true) {
    for (const e of [...this.w.enemies]) if (dist(e, at) < r + this.w.radius(e)) this.hit(e, damage, at, heavy);
    this.w.smash(at.x, at.y, r, this.p.id);
  }

  /** Something comes down from the sky and strikes. */
  *drop(at: Point, r: number, damage: number, sky: SkyKind, time = 0.45): Script {
    this.w.events.push({ type: 'fall-in', x: at.x, y: at.y, r, dur: time, sky });
    yield* wait(time);
    this.w.events.push({ type: r > 45 ? 'slam' : 'burst', x: at.x, y: at.y, r });
    this.blast(at, r, damage);
  }

  foes(at: Point, range: number) {
    return this.w.enemies.filter((e) => !this.w.untouchable(e) && dist(e, at) < range + this.w.radius(e));
  }

  /** Moves the player there, but never through a wall. */
  jump(to: Point) {
    const { p, w } = this;
    const spot = { x: to.x, y: to.y };
    w.contain(spot, 7);
    if (!w.sees(p, spot)) return;
    [p.x, p.y] = [spot.x, spot.y];
    p.kx = p.ky = 0;
  }
}

/** Runs several scripts next to each other. */
function* all(list: Script[]): Script {
  let running = list;
  while (running.length) {
    running = running.filter((s) => !s.next().done);
    yield;
  }
}
function* later(time: number, run: Script): Script { yield* wait(time); yield* run; }

const SCRIPTS: Record<UltId, (h: Hand, spot: Point, at: Point) => Script> = {
  *blades(h) {
    const { w, p } = h;
    for (let i = 0; i < 12; i++) {
      p.invuln = Math.max(p.invuln, 0.35);
      const near = h.foes(p, 170);
      if (near.length) {
        const e = near[Math.floor(w.random() * near.length)];
        const a = w.random() * TAU;
        const from = { x: e.x + cos(a) * 40, y: e.y + sin(a) * 40 };
        const to = { x: e.x - cos(a) * 40, y: e.y - sin(a) * 40 };
        w.events.push({ type: 'cut', x: from.x, y: from.y, x2: to.x, y2: to.y, colour: INFUSIONS[h.kinds[0]].colour });
        for (const o of h.foes(e, 26)) h.hit(o, o === e ? 17 : 9, from, i === 11);
        h.jump(to);
      }
      yield* wait(0.085);
    }
    w.events.push({ type: 'slam', x: p.x, y: p.y, r: 60 });
    h.blast(p, 60 * h.wide, 36);
  },
  *rift(h) {
    const { w, p } = h;
    for (let i = 0; i < 3; i++) {
      const dir = p.facing + [0, -0.22, 0.22][i];
      w.events.push({ type: 'swing', player: p.id, combo: i, weapon: 'sword' });
      w.addShot(p.id, p.x, p.y, dir, 330, w.scaled(p, [56, 56, 80][i]), 99, { kind: 'wave', r: 26 * h.wide, life: 0.95, school: 'melee', heavy: true, skill: true, element: elementOf(h), burn: h.kinds.includes('fire') });
      for (const e of h.foes(p, 45)) h.hit(e, 14, p);
      yield* wait(0.24);
    }
  },
  *skyfall(h, spot) {
    const { w, p } = h;
    p.invuln = Math.max(p.invuln, 1.6);
    const from = { x: p.x, y: p.y };
    const far = Math.min(1, 170 / Math.max(1, dist(p, spot)));
    p.air = p.airTime = 1;
    w.events.push({ type: 'jump', x: p.x, y: p.y, player: p.id, spring: true });
    yield* wait(0.9, (k) => {
      p.x = from.x + (spot.x - from.x) * far * k;
      p.y = from.y + (spot.y - from.y) * far * k;
      w.contain(p, 7, true);
    });
    const at = { x: p.x, y: p.y };
    for (const [i, r] of [62, 98, 138].entries()) {
      w.events.push({ type: 'slam', x: at.x, y: at.y, r: r * h.wide });
      for (const e of h.foes(at, r * h.wide)) { h.hit(e, [96, 44, 30][i], at, true); w.daze(e, 1.2); }
      w.smash(at.x, at.y, r, p.id);
      yield* wait(0.28);
    }
  },
  *faults(h) {
    const { p, w } = h;
    const from = { x: p.x, y: p.y };
    for (let k = 1; k <= 9; k++) {
      for (const turn of [-0.32, 0, 0.32]) {
        const at = { x: from.x + cos(p.facing + turn) * k * 30, y: from.y + sin(p.facing + turn) * k * 30 };
        w.events.push({ type: 'fall-in', x: at.x, y: at.y, r: 24, dur: 0.01, sky: 'rock' }, { type: 'burst', x: at.x, y: at.y, r: 24 });
        for (const e of h.foes(at, 24 * h.wide)) { h.hit(e, 23, from, true); w.daze(e, 0.7); }
        w.smash(at.x, at.y, 24, p.id);
      }
      yield* wait(0.07);
    }
  },
  *shadow(h, spot) {
    const { w, p } = h;
    let prey: Enemy | null = w.nearestFoe(spot, 120);
    for (let i = 0; i < 10; i++) {
      p.invuln = Math.max(p.invuln, 0.35);
      if (!prey || w.untouchable(prey)) prey = w.nearestFoe(p, 200);
      if (prey) {
        const a = (i * 2.4) % TAU;
        const far = w.radius(prey) + 18;
        const to = { x: prey.x + cos(a) * far, y: prey.y + sin(a) * far };
        w.events.push({ type: 'cut', x: p.x, y: p.y, x2: prey.x, y2: prey.y, colour: 0xc8a0ff });
        h.jump(to);
        p.facing = angleTo(p, prey);
        h.hit(prey, i === 9 ? 60 : 22, p, i === 9);
      }
      yield* wait(0.09);
    }
  },
  *fans(h) {
    const { w, p } = h;
    for (let v = 0; v < 3; v++) {
      for (let i = 0; i < 18; i++) w.addShot(p.id, p.x, p.y, ((i + v / 3) / 18) * TAU, 360, w.scaled(p, 40), 3, { kind: 'arrow', life: 0.55, school: 'melee', skill: true, element: elementOf(h) });
      for (const e of h.foes(p, 40)) h.hit(e, 20, p);
      yield* wait(0.3);
    }
  },
  *cross(h) {
    const { w, p } = h;
    const colour = INFUSIONS[h.kinds[0]].colour;
    const [dx, dy] = [cos(p.facing), sin(p.facing)];
    const from = { x: p.x, y: p.y };
    for (let i = 1; i <= 4; i++) {
      p.invuln = Math.max(p.invuln, 0.3);
      const at = { x: from.x + dx * i * 52, y: from.y + dy * i * 52 };
      const r = (40 + i * 6) * h.wide;
      for (const s of [-1, 1]) {
        const a = p.facing + s * 0.8;
        w.events.push({ type: 'cut', x: at.x - cos(a) * r, y: at.y - sin(a) * r, x2: at.x + cos(a) * r, y2: at.y + sin(a) * r, colour });
      }
      w.events.push({ type: 'swing', player: p.id, combo: 3, weapon: 'sabres' });
      h.blast(at, r, i === 4 ? 100 : 74);
      yield* wait(0.16);
    }
  },
  *dance(h) {
    const { w, p } = h;
    const colour = INFUSIONS[h.kinds[0]].colour;
    for (let i = 0; i < 14; i++) {
      p.invuln = Math.max(p.invuln, 0.3);
      const foe = w.nearestFoe(p, 220);
      if (foe) p.facing = angleTo(p, foe);
      const r = 54 * h.wide;
      const a = i * 2.3;
      w.events.push({ type: 'cut', x: p.x - cos(a) * r, y: p.y - sin(a) * r, x2: p.x + cos(a) * r, y2: p.y + sin(a) * r, colour });
      h.blast(p, r, i === 13 ? 46 : 14, i === 13);
      yield* wait(0.1, () => {
        if (foe && dist(p, foe) < w.radius(foe) + 16) return;
        p.x += cos(p.facing) * 150 * STEP;
        p.y += sin(p.facing) * 150 * STEP;
        w.contain(p, 7);
      });
    }
  },
  *gate(h) {
    const { w, p } = h;
    const colour = INFUSIONS[h.kinds[0]].colour;
    const from = { x: p.x, y: p.y };
    const turns = [-0.34, 0, 0.34];
    // The sheath closes first, and only then the cuts open.
    w.events.push({ type: 'charge', x: p.x, y: p.y });
    p.invuln = Math.max(p.invuln, 1.1);
    yield* wait(0.42);
    for (const turn of turns) {
      const a = p.facing + turn;
      const to = { x: from.x + cos(a) * 270, y: from.y + sin(a) * 270 };
      w.events.push({ type: 'cut', x: from.x, y: from.y, x2: to.x, y2: to.y, colour }, { type: 'swing', player: p.id, combo: 3, weapon: 'triple' });
      for (const e of h.foes(from, 270)) {
        const gap = dist(from, e);
        const b = angleTo(from, e) - a;
        if (cos(b) > 0 && Math.abs(sin(b)) * gap < 24 * h.wide + w.radius(e)) h.hit(e, 74, from, true);
      }
      for (let k = 1; k < 8; k++) w.smash(from.x + cos(a) * k * 34, from.y + sin(a) * k * 34, 20, p.id);
      yield* wait(0.14);
    }
  },
  *orbit(h) {
    const { w, p } = h;
    const colour = INFUSIONS[h.kinds[0]].colour;
    const spot = (i: number, t: number) => { const a = t * 0.62 + (i / 3) * TAU; const r = (34 + t * 3.6) * h.wide; return { x: p.x + cos(a) * r, y: p.y + sin(a) * r }; };
    for (let t = 0; t < 24; t++) {
      p.invuln = Math.max(p.invuln, 0.2);
      for (let i = 0; i < 3; i++) {
        const [a, b] = [spot(i, t), spot(i, t + 1)];
        w.events.push({ type: 'cut', x: a.x, y: a.y, x2: b.x, y2: b.y, colour });
        h.blast(b, 26 * h.wide, 21, t % 8 === 7);
      }
      yield* wait(0.1);
    }
  },
  *wheel(h) {
    const { w, p } = h;
    const colour = INFUSIONS[h.kinds[0]].colour;
    for (let i = 0; i < 12; i++) {
      const foe = w.nearestFoe(p, 260);
      // Rolls over whoever is there and turns back for the next.
      if (foe && dist(p, foe) > 26) p.facing = angleTo(p, foe);
      const from = { x: p.x, y: p.y };
      yield* wait(0.13, () => {
        p.invuln = Math.max(p.invuln, 0.3);
        p.x += cos(p.facing) * 300 * STEP;
        p.y += sin(p.facing) * 300 * STEP;
        w.contain(p, 7);
      });
      w.events.push({ type: 'cut', x: from.x, y: from.y - 14, x2: p.x, y2: p.y + 6, colour }, { type: 'kick', player: p.id, x: p.x, y: p.y, hit: i % 3 === 0 });
      h.blast(p, 36 * h.wide, i === 11 ? 50 : 23, i % 3 === 2);
    }
  },
  *lotus(h) {
    const { w, p } = h;
    p.invuln = Math.max(p.invuln, 1.7);
    p.air = p.airTime = 1.3;
    const at = { x: p.x, y: p.y };
    w.events.push({ type: 'jump', x: p.x, y: p.y, player: p.id, spring: true });
    const rows: Script[] = [];
    for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 4 + ring * 4; i++) {
      const a = (i / (4 + ring * 4)) * TAU + ring * 0.4;
      const r = [36, 78, 120][ring] * h.wide;
      rows.push(later(0.2 + ring * 0.24, h.drop({ x: at.x + cos(a) * r, y: at.y + sin(a) * r }, 27 * h.wide, 34, 'spear', 0.34)));
    }
    yield* all([...rows, wait(1.3)]);
    w.events.push({ type: 'slam', x: p.x, y: p.y, r: 92 * h.wide });
    h.blast(p, 92 * h.wide, 78);
  },
  *dragon(h) {
    const { w, p } = h;
    for (let i = 0; i < 3; i++) {
      const foe = w.nearestFoe(p, 260);
      if (foe) p.facing = angleTo(p, foe);
      const from = { x: p.x, y: p.y };
      const dir = p.facing;
      const done = new Set<number>();
      w.events.push({ type: 'charge', x: p.x, y: p.y });
      yield* wait(0.24, () => {
        p.invuln = Math.max(p.invuln, 0.3);
        p.x += cos(dir) * 640 * STEP;
        p.y += sin(dir) * 640 * STEP;
        w.contain(p, 7);
        for (const e of h.foes(p, 24 * h.wide)) if (!done.has(e.id)) { done.add(e.id); h.hit(e, 52, from, true); }
      });
      w.events.push({ type: 'cut', x: from.x, y: from.y, x2: p.x, y2: p.y, colour: INFUSIONS[h.kinds[0]].colour });
      yield* wait(0.12);
    }
  },
  *forest(h, spot) {
    const dir = angleTo(h.p, spot);
    const rows: Script[] = [];
    for (let k = 0; k < 6; k++) for (const side of [-1, 0, 1]) {
      const far = 30 + k * 34;
      const at = { x: h.p.x + cos(dir) * far - sin(dir) * side * 36, y: h.p.y + sin(dir) * far + cos(dir) * side * 36 };
      rows.push(later(k * 0.12, h.drop(at, 27 * h.wide, 33, 'spear', 0.3)));
    }
    yield* all(rows);
  },
  *arrows(h, spot) {
    const { w } = h;
    const rows: Script[] = [];
    for (let i = 0; i < 30; i++) rows.push(later(i * 0.09, (function* () {
      const foe = w.nearestFoe(spot, 170);
      const mid = foe ?? spot;
      yield* h.drop({ x: mid.x + (w.random() - 0.5) * 90, y: mid.y + (w.random() - 0.5) * 70 }, 23 * h.wide, 11, 'arrow', 0.28);
    })()));
    yield* all(rows);
  },
  *sunshot(h) {
    const { w, p } = h;
    yield* wait(0.35);
    const [cx, sx] = [cos(p.facing), sin(p.facing)];
    const to = { x: p.x + cx * 420, y: p.y + sx * 420 };
    w.events.push({ type: 'cut', x: p.x, y: p.y, x2: to.x, y2: to.y, colour: 0xffe080 }, { type: 'slam', x: p.x, y: p.y, r: 30 });
    for (const e of [...w.enemies]) {
      const along = (e.x - p.x) * cx + (e.y - p.y) * sx;
      if (along > -10 && along < 420 && Math.abs((e.y - p.y) * cx - (e.x - p.x) * sx) < 18 + w.radius(e)) h.hit(e, 210, p, true);
    }
    for (let d = 30; d < 420; d += 45) w.events.push({ type: 'burst', x: p.x + cx * d, y: p.y + sx * d, r: 22 });
    p.kx -= cx * 220;
    p.ky -= sx * 220;
  },
  *sunfall(h, spot) {
    const { w, p } = h;
    yield* h.drop(spot, 105 * h.wide, 165, 'fire', 1);
    for (let i = 0; i < 5; i++) {
      yield* wait(0.45);
      const a = (i / 5) * TAU;
      w.events.push({ type: 'burst', x: spot.x + cos(a) * 50, y: spot.y + sin(a) * 50, r: 34 });
      for (const e of h.foes(spot, 100)) { w.ignite(e, p); h.hit(e, 11, spot); }
    }
  },
  *serpent(h, _spot, at) {
    const { p } = h;
    const last = new Map<number, number>();
    for (let t = 0; t < 4.2; t += STEP) {
      [at.x, at.y] = [p.x, p.y];
      for (let k = 0; k < 3; k++) {
        const a = t * 4.4 - k * 0.3;
        const r = 46 + sin(t * 2.2) * 24;
        const head = { x: p.x + cos(a) * r, y: p.y + sin(a) * r };
        for (const e of h.foes(head, 20 * h.wide)) if (t - (last.get(e.id) ?? -1) > 0.3) { last.set(e.id, t); h.hit(e, 38, p); }
      }
      yield;
    }
  },
  *zero(h) {
    const { w, p } = h;
    for (const r of [80, 150, 230]) {
      w.events.push({ type: 'ice', x: p.x, y: p.y, r });
      for (const e of h.foes(p, r)) { h.hit(e, 40, p, true); if (e.hp > 0) w.freeze(e, 1.8); }
      yield* wait(0.22);
    }
    yield* wait(0.9);
    // The ice bursts.
    w.events.push({ type: 'ice', x: p.x, y: p.y, r: 230 });
    for (const e of h.foes(p, 230)) h.hit(e, 60, p, true);
  },
  *icicles(h, spot) {
    const rows: Script[] = [];
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4;
      const r = 14 * Math.sqrt(i) * 1.7;
      rows.push(later(i * 0.09, h.drop({ x: spot.x + cos(a) * r, y: spot.y + sin(a) * r }, 32 * h.wide, 33, 'ice', 0.4)));
    }
    yield* all(rows);
    for (const e of h.foes(spot, 100)) h.w.freeze(e, 2.5);
  },
  *wrath(h) {
    const { w, p } = h;
    for (let i = 0; i < 14; i++) {
      const near = h.foes(p, 260).sort((a, b) => b.hp - a.hp);
      const e = near[i % Math.min(4, Math.max(1, near.length))];
      if (e) {
        w.events.push({ type: 'fall-in', x: e.x, y: e.y, r: 26, dur: 0.01, sky: 'bolt' }, { type: 'burst', x: e.x, y: e.y, r: 26 });
        for (const o of h.foes(e, 26)) h.hit(o, o === e ? 17 : 11, p, i % 4 === 3);
      }
      yield* wait(0.13);
    }
  },
  *orb(h, _spot, at) {
    const { w, p } = h;
    const dir = p.facing;
    let beat = 0;
    for (let t = 0; t < 4.4; t += STEP) {
      at.x += cos(dir) * 48 * STEP;
      at.y += sin(dir) * 48 * STEP;
      beat += STEP;
      if (beat > 0.24) {
        beat = 0;
        for (const e of h.foes(at, 105 * h.wide).slice(0, 4)) {
          w.events.push({ type: 'zap', points: [{ x: at.x, y: at.y - 14 }, { x: e.x, y: e.y - 6 }] });
          h.hit(e, 13, at);
        }
      }
      yield;
    }
    w.events.push({ type: 'slam', x: at.x, y: at.y, r: 60 });
    h.blast(at, 60, 50);
  },
  *souls(h) {
    const { w, p } = h;
    for (let i = 0; i < 18; i++) {
      w.addShot(p.id, p.x, p.y, p.facing + (i - 8.5) * 0.35, 170, w.scaled(p, 17), 0, { kind: 'spirit', life: 2.6, home: 8, school: 'magic', skill: true, element: 'spirit', r: 2 });
      for (const q of w.players) if (q.active && !q.downed && i % 3 === 0) w.heal(q, w.maxHp(q) * 0.03);
      yield* wait(0.07);
    }
  },
  *grove(h, _spot, at) {
    const { w } = h;
    for (let i = 0; i < 12; i++) {
      w.events.push({ type: 'ice', x: at.x, y: at.y, r: 90 * h.wide });
      for (const e of h.foes(at, 95 * h.wide)) h.hit(e, 19, at);
      for (const q of w.players) if (q.active && !q.downed && dist(q, at) < 95 * h.wide) w.heal(q, w.maxHp(q) * 0.03);
      yield* wait(0.5);
    }
  },
};

const elementOf = (h: Hand) => { const k = h.kinds.find((i) => i !== 'none' && i !== 'venom'); return k as Exclude<Infusion, 'none' | 'venom'> | undefined; };

/** Two roots answer each other: a bolt between the players, then stars over everything. */
function* together(h: Hand, mate: Player, at: Point): Script {
  const { w, p } = h;
  for (let i = 0; i < 4; i++) {
    w.events.push({ type: 'cut', x: p.x, y: p.y, x2: mate.x, y2: mate.y, colour: 0xffffff });
    for (const q of [p, mate]) q.invuln = Math.max(q.invuln, 0.5);
    yield* wait(0.12);
  }
  [at.x, at.y] = [(p.x + mate.x) / 2, (p.y + mate.y) / 2];
  const rows: Script[] = [];
  for (let i = 0; i < 14; i++) rows.push(later(i * 0.1, (function* () {
    const near = h.foes(at, 260);
    const e = near[Math.floor(w.random() * near.length)] ?? at;
    yield* h.drop({ x: e.x, y: e.y }, 46, 34, 'star', 0.4);
  })()));
  yield* all(rows);
}
