// Ultimates run as small scripts next to the player who used them, the same way bosses do their moves.
import { atan2, cos, hypot, sin } from './exact';
import { INFUSED_BY, INFUSIONS, ULT, ULTS, type Infusion, type Ult, type UltId } from '../data/ults';
import { POISON, WEAPONS } from '../data/weapons';
import { STEP } from '../data/tuning';
import { TWISTS } from '../data/twists';
import { match } from './teams';
import { WET } from './mix';
import { all, later, twistScript, wait } from './twists';
import type { Enemy, Hero, Player, School, SkyKind, WeaponKind } from './types';
import type { Point } from './map';
import type { World } from './world';

const TAU = Math.PI * 2;
const dist = (a: Point, b: Point) => hypot(a.x - b.x, a.y - b.y);
const angleTo = (a: Point, b: Point) => atan2(b.y - a.y, b.x - a.x);
type Script = Generator<void, void, void>;

/** Something of an ultimate that is drawn where it is. */
export interface Mark { shape: 'flame' | 'lizard' | 'wave' | 'rain' | 'bubble' | 'spout' | 'whirl' | 'snowfall' | 'coil' | 'cloud' | 'twister' | 'typhoon' | 'ring' | 'bell' | 'lantern' | 'ghost' | 'scale' | 'sun' | 'dark' | 'bomb'
  | 'ball' | 'pool' | 'blade' | 'hammer' | 'nail' | 'snow' | 'pole' | 'doll' | 'spear' | 'cart' | 'hero' | 'edge'; x: number; y: number; r: number; angle: number; colour: number }
/** One ultimate that is going on, or what its element adds afterwards. */
export interface Act { by: 0 | 1; id: UltId | 'duo' | 'twist' | 'art'; colour: number; t: number; at: Point; marks: Mark[]; run: Script; over?: boolean }

/** Elements of what a player holds and wears, at most two. */
export function infusions(p: Player): Infusion[] {
  const weapon = WEAPONS[p.weapon];
  const all: Infusion[] = weapon.type === 'shoot' && weapon.element ? [weapon.element] : [];
  for (const [perk, kind] of INFUSED_BY) if (p.build.perks.has(perk) && !all.includes(kind)) all.push(kind);
  return all.length ? all.slice(0, 2) : ['none'];
}

export const ultOf = (hero: Hero, weapon: WeaponKind): Ult => ULTS[weapon][hero.ults[weapon] ?? 0];
/** The ultimate with everything its elements add: 千刃迴旋・火蓮. */
export function ultName(p: Player, short = false) {
  const { id, name } = ultOf(p.hero, p.weapon);
  return [name, ...infusions(p).slice(0, short ? 1 : 2).map((i) => TWISTS[id][i]!.name)].join('・');
}

export function gainRage(w: World, p: Player, amount: number) {
  if (p.rage >= ULT.full && p.build.perks.has('spare') && p.spare < ULT.full && !p.downed) { p.spare = Math.min(ULT.full, p.spare + amount * 0.7); return; }
  if (p.rage >= ULT.full || p.downed || !p.active || w.acts.some((a) => a.by === p.id && a.id !== 'twist' && a.id !== 'art')) return;
  p.rage = Math.min(ULT.full, p.rage + amount);
  if (p.rage >= ULT.full) w.events.push({ type: 'ready', player: p.id });
}

export function castUlt(w: World, p: Player, aim: number | null, go: number | null) {
  if (p.rage < ULT.full || p.reviving || p.air > 0 || p.dodge > 0) return;
  p.rage = p.spare;
  p.spare = 0;
  if (p.build.perks.has('after')) p.free = 6;
  p.swing = p.shot = 0;
  p.invuln = Math.max(p.invuln, 0.9);
  const foe = aim === null ? w.prey(p, 300, go) : w.nearestFoe(p, 300, (e) => Math.abs(atan2(sin(angleTo(p, e) - aim), cos(angleTo(p, e) - aim))) < 0.6) ?? w.nearestFoe(p, 220);
  p.facing = foe ? angleTo(p, foe) : aim ?? p.facing;
  const kinds = infusions(p);
  const { id } = ultOf(p.hero, p.weapon);
  const colour = INFUSIONS[kinds[0]].colour;
  w.events.push({ type: 'ult', player: p.id, name: ultName(p), colour, duo: false });
  w.stir(p, 'ult');
  w.feat(p, 'ult');
  const hand = new Hand(w, p, kinds);
  const mate = w.acts.find((a) => a.by !== p.id && a.t < ULT.duo && a.id !== 'duo' && a.id !== 'twist' && a.id !== 'art');
  const act: Act = { by: p.id, id, colour, t: 0, at: { x: p.x, y: p.y }, marks: hand.marks, run: null! };
  const spot = foe ? { x: foe.x, y: foe.y } : { x: p.x + cos(p.facing) * 100, y: p.y + sin(p.facing) * 100 };
  act.run = timed(act, (function* () {
    yield* SCRIPTS[id](hand, spot, act.at);
    hand.marks.length = 0;
    if (p.downed) return;
    // The gauge fills again while these go on.
    kinds.forEach((kind, i) => {
      const at = { x: p.x, y: p.y };
      const more: Act = { by: p.id, id: 'twist', colour: INFUSIONS[kind].colour, t: 0, at, marks: [], run: null! };
      const again = (power: number) => { const ghost = new Hand(w, p, []); ghost.power *= power; return SCRIPTS[id](ghost, spot, at); };
      more.run = timed(more, twistScript(hand, TWISTS[id][kind]!, kind, i ? 0.6 : 1, at, more.marks, again));
      w.acts.push(more);
    });
  })());
  w.acts.push(act);
  if (!mate) return;
  // Both let go at nearly the same time.
  const duo: Act = { by: p.id, id: 'duo', colour: 0xffffff, t: 0, at: { x: p.x, y: p.y }, marks: [], run: null! };
  duo.run = timed(duo, together(hand, w.players[mate.by], duo.at));
  w.acts.push(duo);
  w.events.push({ type: 'ult', player: p.id, name: ULT.name, colour: 0xffffff, duo: true });
  for (const q of w.players) w.feat(q, 'duo');
}

export function* timed(act: Act, run: Script): Script {
  while (!run.next().done) { act.t += STEP; yield; }
}

/** Everything a script needs to hit things as its player. */
export class Hand {
  readonly school: School;
  power: number;
  /** Everybody it has hit so far, how often, and where. */
  readonly struck = new Set<Enemy>();
  readonly path: Point[] = [];
  readonly marks: Mark[] = [];
  private blows = 0;
  /** What an element changes while the ultimate runs. */
  private bonus = { ramp: 0, grow: 0, wide: 0, cull: 0 };
  /** `plain` is for everything that is not the ultimate itself. */
  constructor(readonly w: World, readonly p: Player, readonly kinds: Infusion[], plain = false) {
    const weapon = WEAPONS[p.weapon];
    this.school = weapon.type === 'melee' ? 'melee' : weapon.magic ? 'magic' : 'ranged';
    this.power = w.scaled(p, kinds[0] === 'none' ? 1.1 : 1);
    if (plain) { this.power = w.scaled(p, w.surge); return; }
    const { id } = ultOf(p.hero, p.weapon);
    kinds.forEach((kind, i) => {
      const { do: what, n } = TWISTS[id][kind]!;
      if (what === 'ramp' || what === 'grow' || what === 'wide' || what === 'cull') this.bonus[what] = i ? n * 0.6 : n;
    });
  }
  get wide() { return 1 + (this.p.build.area + this.bonus.wide) / 100; }
  colourOf(kind: Infusion) { return INFUSIONS[kind].colour; }
  /** The colour of the first element. */
  get colour() { return INFUSIONS[this.kinds[0] ?? 'none'].colour; }

  hit(e: Enemy, damage: number, from: Point, heavy = false) {
    if (this.w.untouchable(e)) return;
    this.struck.add(e);
    if (this.blows % 3 === 0 && this.path.length < 60) this.path.push({ x: e.x, y: e.y });
    const { ramp, grow, cull } = this.bonus;
    damage *= (1 + Math.min(0.6, (ramp / 100) * this.blows)) * (1 + Math.min(0.75, (grow / 100) * (this.struck.size - 1))) * (e.hp < e.maxHp * (cull / 100) ? 2 : 1);
    this.blows++;
    this.hitAs(this.kinds, e, damage, from, heavy);
  }

  /** A blow with these elements. */
  hitAs(kinds: Infusion[], e: Enemy, damage: number, from: Point, heavy = false) {
    const { w, p } = this;
    if (w.untouchable(e)) return;
    w.strike(e, p, damage * this.power, { school: this.school, heavy, dir: angleTo(from, e), skill: true, element: kinds.find((k) => match(e, k) === 1) ?? kinds[0] });
    if (e.hp <= 0) return;
    for (const kind of kinds) {
      this.touch(kind, e);
      if (kind === 'spirit') for (const q of w.players) { if (q.active && !q.downed) q.hp = Math.min(w.maxHp(q), q.hp + w.maxHp(q) * 0.004); }
      else if (kind === 'storm') {
        const next = w.nearestFoe(e, 90, (o) => o !== e);
        if (!next) continue;
        w.events.push({ type: 'zap', points: [{ x: e.x, y: e.y - 6 }, { x: next.x, y: next.y - 6 }] });
        w.strike(next, p, damage * this.power * 0.3, { school: 'none', dir: angleTo(e, next), element: 'storm' });
      }
    }
  }

  /** What an element leaves on whoever it touches. */
  touch(kind: Infusion, e: Enemy) {
    if (kind === 'fire') this.w.ignite(e, this.p);
    else if (kind === 'ice') this.w.chill(e, 1.5);
    else if (kind === 'venom') { e.poison = POISON.time; e.poisonBy = this.p.id; }
    else if (kind === 'water') e.wet = WET.time;
    else if (kind === 'wind' && !e.boss) { const a = angleTo(this.p, e); e.kx += cos(a) * 60; e.ky += sin(a) * 60; }
  }

  blast(at: Point, r: number, damage: number, heavy = true) {
    for (const e of [...this.w.enemies]) if (dist(e, at) < r + this.w.radius(e)) this.hit(e, damage, at, heavy);
    this.w.smash(at.x, at.y, r, this.p.id);
    for (const el of this.kinds) if (el !== 'none' && el !== 'venom') this.w.soil(at.x, at.y, r, el, this.p.id);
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
        w.events.push({ type: 'cut', x: from.x, y: from.y, x2: to.x, y2: to.y, colour: h.colour });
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
    const colour = h.colour;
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
    const colour = h.colour;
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
    const colour = h.colour;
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
    const colour = h.colour;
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
    const colour = h.colour;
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
      h.blast(p, 36 * h.wide, i === 11 ? 46 : 20, i % 3 === 2);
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
      w.events.push({ type: 'cut', x: from.x, y: from.y, x2: p.x, y2: p.y, colour: h.colour });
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
      for (const e of h.foes(p, r)) { h.hit(e, 19, p, true); if (e.hp > 0) w.freeze(e, 0.45); }
      yield* wait(0.22);
    }
    yield* wait(0.45);
    // The ice bursts.
    w.events.push({ type: 'ice', x: p.x, y: p.y, r: 230 });
    for (const e of h.foes(p, 230)) h.hit(e, 38, p, true);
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
  *flood(h) {
    const { w, p } = h;
    const at = { x: p.x, y: p.y };
    for (let i = 0; i < 3; i++) {
      const far = (110 + i * 55) * h.wide;
      const done = new Set<number>();
      const marks = Array.from({ length: 10 }, () => { const m: Mark = { shape: 'wave', x: at.x, y: at.y, r: 30 + i * 8, angle: 0, colour: h.colour }; h.marks.push(m); return m; });
      w.events.push({ type: 'slam', x: at.x, y: at.y, r: 46 });
      yield* wait(0.55, (k) => {
        marks.forEach((m, n) => { const a = (n / 10) * TAU + i * 0.3; m.angle = a; m.x = at.x + cos(a) * far * k; m.y = at.y + sin(a) * far * k; });
        for (const e of h.foes(at, far * k)) if (!done.has(e.id)) { done.add(e.id); h.hit(e, 46 + i * 14, at, true); }
      });
      h.marks.length = 0;
    }
  },
  *maelstrom(h, spot) {
    const { w } = h;
    const foe = w.nearestFoe(spot, 150) ?? spot;
    const at = { x: foe.x, y: foe.y };
    const m: Mark = { shape: 'whirl', x: at.x, y: at.y, r: 118 * h.wide, angle: 0, colour: h.colour };
    h.marks.push(m);
    for (let i = 0; i < 15; i++) {
      for (const e of h.foes(at, m.r)) { h.hit(e, i === 14 ? 52 : 11, at, i === 14); if (!e.boss) { const a = angleTo(e, at); e.kx += cos(a) * 120; e.ky += sin(a) * 120; } }
      yield* wait(0.24, () => { m.angle += 0.13; });
    }
    h.marks.length = 0;
    w.events.push({ type: 'slam', x: at.x, y: at.y, r: 90 });
  },
  *dragonrain(h, spot) {
    const { w } = h;
    yield* all(Array.from({ length: 12 }, (_, i) => later(i * 0.17, (function* () {
      const foe = w.nearestFoe(spot, 210) ?? spot;
      const at = { x: foe.x + (w.random() - 0.5) * 36, y: foe.y + (w.random() - 0.5) * 28 };
      const m: Mark = { shape: 'spout', x: at.x, y: at.y, r: 30 * h.wide, angle: 0, colour: h.colour };
      h.marks.push(m);
      yield* wait(0.22);
      w.events.push({ type: 'burst', x: at.x, y: at.y, r: m.r });
      h.blast(at, 40 * h.wide, 27);
      yield* wait(0.4);
      h.marks.splice(h.marks.indexOf(m), 1);
    })())));
  },
  *tornadoes(h) {
    const { p } = h;
    const list = [0, 1, 2].map((i) => { const a = p.facing + (i - 1) * 0.9; const m: Mark = { shape: 'twister', x: p.x + cos(a) * 30, y: p.y + sin(a) * 30, r: 30 * h.wide, angle: a, colour: h.colour }; h.marks.push(m); return m; });
    const last = new Map<number, number>();
    for (let t = 0; t < 4.5; t += STEP) {
      list.forEach((m, i) => {
        const near = h.foes(m, 260).sort((a, b) => dist(a, m) - dist(b, m));
        const foe = near[i % Math.max(1, near.length)];
        if (foe && dist(foe, m) > 8) m.angle = angleTo(m, foe);
        m.x += cos(m.angle) * 95 * STEP; m.y += sin(m.angle) * 95 * STEP;
        for (const e of h.foes(m, 40 * h.wide)) if (t - (last.get(e.id) ?? -1) > 0.2) { last.set(e.id, t); h.hit(e, 13, m); }
      });
      yield;
    }
  },
  *sickles(h) {
    const { w, p } = h;
    for (let i = 0; i < 20; i++) {
      p.invuln = Math.max(p.invuln, 0.2);
      const near = h.foes(p, 150 * h.wide);
      const e = near.length ? near[Math.floor(w.random() * near.length)] : null;
      const at = e ?? { x: p.x + cos(i * 2.4) * 60, y: p.y + sin(i * 2.4) * 60 };
      const a = w.random() * TAU;
      const far = 34 + (i % 4) * 6;
      w.events.push({ type: 'cut', x: at.x - cos(a) * far, y: at.y - sin(a) * far, x2: at.x + cos(a) * far, y2: at.y + sin(a) * far, colour: h.colour });
      h.blast(at, 36 * h.wide, i === 19 ? 40 : 14, i % 5 === 4);
      yield* wait(0.08);
    }
  },
  *eye(h, _spot, at) {
    const { w, p } = h;
    const m: Mark = { shape: 'typhoon', x: p.x, y: p.y, r: 60, angle: 0, colour: h.colour };
    h.marks.push(m);
    let beat = 0;
    for (let t = 0; t < 2.6; t += STEP) {
      [at.x, at.y] = [m.x, m.y] = [p.x, p.y];
      m.r = (70 + t * 40) * h.wide; m.angle += 0.12;
      p.invuln = Math.max(p.invuln, 0.15);
      beat += STEP;
      const hits = beat > 0.3;
      if (hits) beat = 0;
      for (const e of h.foes(p, 190 * h.wide)) {
        if (!e.boss && dist(e, p) > 40) { const a = angleTo(e, p) + 0.9; e.kx += cos(a) * 15; e.ky += sin(a) * 15; }
        if (hits && dist(e, p) < m.r + w.radius(e)) h.hit(e, 13, p);
      }
      yield;
    }
    h.marks.length = 0;
    w.events.push({ type: 'slam', x: p.x, y: p.y, r: 150 * h.wide });
    for (const e of h.foes(p, 160 * h.wide)) { h.hit(e, 92, p, true); if (!e.boss) { const a = angleTo(p, e); e.kx += cos(a) * 420; e.ky += sin(a) * 420; } }
  },
  *verdict(h) {
    const { w, p } = h;
    p.invuln = Math.max(p.invuln, 1.5);
    const edge: Mark = { shape: 'edge', x: p.x, y: p.y, r: 0, angle: p.facing, colour: h.colour };
    h.marks.push(edge);
    w.events.push({ type: 'charge', x: p.x, y: p.y });
    yield* wait(0.95, (k) => { edge.x = p.x; edge.y = p.y; edge.r = k * 60; edge.angle = p.facing; });
    h.marks.length = 0;
    const [cx, sx] = [cos(p.facing), sin(p.facing)];
    const half = 30 * h.wide;
    w.events.push({ type: 'swing', player: p.id, combo: 2, weapon: 'sword' });
    for (const s of [-1, 0, 1]) w.events.push({ type: 'cut', x: p.x - sx * s * half * 0.6, y: p.y + cx * s * half * 0.6, x2: p.x + cx * 330, y2: p.y + sx * 330, colour: h.colour });
    for (let d = 20; d < 330; d += 34) {
      const c = { x: p.x + cx * d, y: p.y + sx * d };
      w.events.push({ type: 'burst', x: c.x, y: c.y, r: 24 });
      w.smash(c.x, c.y, half, p.id);
    }
    for (const e of [...w.enemies]) {
      const along = (e.x - p.x) * cx + (e.y - p.y) * sx;
      if (along > -14 && along < 330 && Math.abs((e.y - p.y) * cx - (e.x - p.x) * sx) < half + w.radius(e)) { h.hit(e, 235, p, true); w.daze(e, 1); }
    }
    yield* wait(0.3);
  },
  *whirl(h) {
    const { w, p } = h;
    const head: Mark = { shape: 'hammer', x: p.x, y: p.y, r: 14, angle: 0, colour: h.colour };
    h.marks.push(head);
    const r = 62 * h.wide;
    let beat = 0;
    for (let t = 0; t < 2.6; t += STEP) {
      p.invuln = Math.max(p.invuln, 0.2);
      const a = t * (6 + t * 4);
      const far = (30 + Math.min(1, t) * 26) * h.wide;
      [head.x, head.y, head.angle] = [p.x + cos(a) * far, p.y + sin(a) * far, a];
      for (const e of h.foes(p, 130)) if (!e.boss && e.stand === undefined && dist(e, p) > 34) { const b = angleTo(e, p); e.x += cos(b) * 80 * STEP; e.y += sin(b) * 80 * STEP; }
      beat += STEP;
      if (beat > 0.2) { beat = 0; h.blast(p, r, 15, false); }
      yield;
    }
    // Lets go of it.
    const foe = w.nearestFoe(p, 260);
    const dir = foe ? angleTo(p, foe) : p.facing;
    p.facing = dir;
    const done = new Set<number>();
    yield* wait(0.55, () => {
      head.x += cos(dir) * 480 * STEP;
      head.y += sin(dir) * 480 * STEP;
      head.angle += 0.5;
      for (const e of h.foes(head, 26 * h.wide)) if (!done.has(e.id)) { done.add(e.id); h.hit(e, 92, p, true); }
    });
    w.events.push({ type: 'slam', x: head.x, y: head.y, r: 56 });
    h.blast(head, 56, 30);
  },
  *nails(h, spot) {
    const { w, p } = h;
    const pins: { e: Enemy | null; m: Mark; a: number }[] = [];
    for (let i = 0; i < 8; i++) {
      const near = h.foes(p, 240).sort((a, b) => dist(a, spot) - dist(b, spot));
      const e = near[i % Math.min(4, Math.max(1, near.length))] ?? null;
      const a = i * 2.4;
      const to = e ?? { x: spot.x + cos(a) * 30, y: spot.y + sin(a) * 30 };
      const m: Mark = { shape: 'nail', x: p.x, y: p.y, r: 9, angle: angleTo(p, to), colour: h.colour };
      const from = { x: p.x, y: p.y };
      h.marks.push(m);
      yield* wait(0.08, (k) => { m.x = from.x + (to.x - from.x) * k; m.y = from.y + (to.y - from.y) * k; });
      if (e) h.hit(e, 12, p);
      pins.push({ e, m, a });
    }
    const stick = () => { for (const { e, m, a } of pins) if (e && e.hp > 0) { m.x = e.x + cos(a) * 9; m.y = e.y - 8 + sin(a) * 7; } };
    for (let i = 0; i < 3; i++) { w.events.push({ type: 'plate', x: spot.x, y: spot.y }); yield* wait(0.26, stick); }
    h.marks.length = 0;
    for (const { m } of pins) { w.events.push({ type: 'burst', x: m.x, y: m.y, r: 38 }); h.blast(m, 38 * h.wide, 22); }
  },
  *moons(h) {
    const { w, p } = h;
    const from = { x: p.x, y: p.y };
    const dir = p.facing;
    const pair = [-1, 1].map((side) => ({ side, last: new Map<number, number>(), m: { shape: 'blade', x: p.x, y: p.y, r: 17, angle: 0, colour: h.colour } as Mark }));
    h.marks.push(...pair.map((o) => o.m));
    for (let round = 0; round < 2; round++) {
      let t = 0;
      yield* wait(1.05, (k) => {
        t += STEP;
        for (const { side, m, last } of pair) {
          // Out on one side, back on the other.
          const a = k * TAU;
          const along = (1 - cos(a)) * (72 + round * 22) * h.wide;
          const off = sin(a * 2) * side * (46 + round * 16) * h.wide;
          const home = round ? p : { x: from.x + (p.x - from.x) * k, y: from.y + (p.y - from.y) * k };
          m.x = home.x + cos(dir) * along - sin(dir) * off;
          m.y = home.y + sin(dir) * along + cos(dir) * off;
          m.angle += 0.55;
          for (const e of h.foes(m, 24 * h.wide)) if (t - (last.get(e.id) ?? -1) > 0.16) { last.set(e.id, t); h.hit(e, 30, m); }
        }
      });
      for (const { last } of pair) last.clear();
    }
    w.events.push({ type: 'swing', player: p.id, combo: 3, weapon: 'sabres' });
    h.blast(p, 58 * h.wide, 42);
  },
  *steps(h, spot) {
    const { w, p } = h;
    // A triangle with the prey in its middle.
    const from = angleTo(spot, p);
    const r = 82 * h.wide;
    const corners = [0, 1, 2, 0].map((i) => ({ x: spot.x + cos(from + (i / 3) * TAU) * r, y: spot.y + sin(from + (i / 3) * TAU) * r }));
    h.jump(corners[0]);
    for (let i = 1; i < 4; i++) {
      const start = { x: p.x, y: p.y };
      const to = corners[i];
      p.facing = angleTo(start, to);
      const done = new Set<number>();
      yield* wait(0.17, (k) => {
        p.invuln = Math.max(p.invuln, 0.5);
        const next = { x: start.x + (to.x - start.x) * k, y: start.y + (to.y - start.y) * k };
        h.jump(next);
        for (const e of h.foes(p, 26)) if (!done.has(e.id)) { done.add(e.id); h.hit(e, 30, start); }
      });
      w.events.push({ type: 'cut', x: start.x, y: start.y, x2: p.x, y2: p.y, colour: h.colour });
      yield* wait(0.1);
    }
    yield* wait(0.22);
    w.events.push({ type: 'slam', x: spot.x, y: spot.y, r: r * 0.8 });
    for (let i = 0; i < 3; i++) { const a = i * 1.05; w.events.push({ type: 'cut', x: spot.x - cos(a) * r, y: spot.y - sin(a) * r, x2: spot.x + cos(a) * r, y2: spot.y + sin(a) * r, colour: h.colour }); }
    for (const e of h.foes(spot, r * 0.8)) { h.hit(e, 205, spot, true); w.daze(e, 0.8); }
  },
  *kicks(h, spot) {
    const { w, p } = h;
    const shades = [0, 1, 2, 3].map((i): Mark => ({ shape: 'hero', x: p.x, y: p.y, r: i, angle: 0, colour: h.colour }));
    h.marks.push(...shades);
    let mid: Point = spot;
    for (let i = 0; i < 16; i++) {
      p.invuln = Math.max(p.invuln, 0.3);
      const prey = w.nearestFoe(mid, 150);
      if (prey) mid = { x: prey.x, y: prey.y };
      const c = mid;
      const m = shades[i % 4];
      const a = i * 2.2;
      const to = { x: c.x + cos(a) * 14, y: c.y + sin(a) * 14 };
      shades.forEach((o, k) => { if (o !== m) { const b = (k / 4) * TAU + i * 0.25; o.x = c.x + cos(b) * 62; o.y = c.y + sin(b) * 62; o.angle = angleTo(o, c); } });
      const start = { x: m.x, y: m.y };
      m.angle = angleTo(start, to);
      yield* wait(0.12, (k) => { m.x = start.x + (to.x - start.x) * k; m.y = start.y + (to.y - start.y) * k; });
      w.events.push({ type: 'kick', player: p.id, x: to.x, y: to.y, hit: i % 2 === 0 });
      for (const e of h.foes(to, 34 * h.wide)) h.hit(e, i === 15 ? 58 : 18, start, i % 4 === 3);
    }
  },
  *anchor(h, spot, at) {
    const { w } = h;
    [at.x, at.y] = [spot.x, spot.y];
    yield* h.drop(spot, 60 * h.wide, 70, 'spear', 0.55);
    h.marks.push({ shape: 'spear', x: spot.x, y: spot.y, r: 1, angle: 0, colour: h.colour });
    for (let i = 0; i < 6; i++) {
      yield* wait(0.5);
      const r = (62 + i * 12) * h.wide;
      w.events.push({ type: i === 5 ? 'slam' : 'burst', x: spot.x, y: spot.y, r });
      for (const e of h.foes(spot, r)) { h.hit(e, i === 5 ? 56 : 20, spot, i === 5); w.daze(e, 0.45); }
      w.smash(spot.x, spot.y, r, h.p.id);
    }
  },
  *crossbow(h, _spot, at) {
    const { w, p } = h;
    [at.x, at.y] = [p.x + cos(p.facing) * 22, p.y + sin(p.facing) * 22];
    const cart: Mark = { shape: 'cart', x: at.x, y: at.y, r: 1, angle: p.facing, colour: h.colour };
    h.marks.push(cart);
    for (let i = 0; i < 25; i++) {
      const foe = w.nearestFoe(at, 300);
      if (foe) cart.angle = angleTo(at, foe);
      if (foe) {
        w.events.push({ type: 'shoot', x: at.x, y: at.y, enemy: false, kind: 'arrow' }, { type: 'cut', x: at.x, y: at.y - 10, x2: foe.x, y2: foe.y - 5, colour: h.colour });
        for (const e of h.foes(foe, 14)) h.hit(e, i % 5 === 4 ? 19 : 9, at, i % 5 === 4);
      }
      yield* wait(0.2);
    }
  },
  *procession(h, spot) {
    const { p } = h;
    const dir = angleTo(p, spot);
    const from = { x: p.x, y: p.y };
    const rows: Script[] = [];
    for (let k = 0; k < 12; k++) {
      const far = 34 + k * 24;
      const off = (k % 2 ? 1 : -1) * 20;
      rows.push(later(k * 0.13, h.drop({ x: from.x + cos(dir) * far - sin(dir) * off, y: from.y + sin(dir) * far + cos(dir) * off }, 42 * h.wide, 22, 'fire', 0.42)));
    }
    yield* all(rows);
  },
  *snowball(h, _spot, at) {
    const { w, p } = h;
    const ball: Mark = { shape: 'snow', x: p.x, y: p.y, r: 10, angle: 0, colour: 0xe8f8ff };
    h.marks.push(ball);
    const last = new Map<number, number>();
    let dir = p.facing;
    for (let t = 0; t < 2.3; t += STEP) {
      const foe = w.nearestFoe(ball, 200, (e) => !last.has(e.id)) ?? w.nearestFoe(ball, 200);
      if (foe) { const turn = angleTo(ball, foe) - dir; dir += atan2(sin(turn), cos(turn)) * 0.05; }
      ball.x += cos(dir) * 150 * STEP;
      ball.y += sin(dir) * 150 * STEP;
      ball.angle += 0.12;
      ball.r = (10 + t * 11) * h.wide;
      [at.x, at.y] = [ball.x, ball.y];
      for (const e of h.foes(ball, ball.r)) if (t - (last.get(e.id) ?? -1) > 0.32) {
        last.set(e.id, t);
        h.hit(e, 15 + t * 9, ball);
        if (!e.boss && e.stand === undefined) { e.kx += cos(dir) * 120; e.ky += sin(dir) * 120; }
      }
      yield;
    }
    h.marks.length = 0;
    w.events.push({ type: 'ice', x: ball.x, y: ball.y, r: 88 }, { type: 'slam', x: ball.x, y: ball.y, r: 70 });
    for (const e of h.foes(ball, 88 * h.wide)) { h.hit(e, 78, ball, true); w.freeze(e, 1.6); }
  },
  *cage(h, spot, at) {
    const { w } = h;
    [at.x, at.y] = [spot.x, spot.y];
    const posts = Array.from({ length: 6 }, (_, i): Mark => ({ shape: 'pole', x: spot.x, y: spot.y, r: i, angle: (i / 6) * TAU, colour: h.colour }));
    h.marks.push(...posts);
    const place = (r: number) => { for (const m of posts) { m.x = spot.x + cos(m.angle) * r; m.y = spot.y + sin(m.angle) * r; } };
    const wide = 88 * h.wide;
    place(wide);
    for (let i = 0; i < 9; i++) {
      const [a, b] = [posts[i % 6], posts[(i * 2 + 3) % 6]];
      w.events.push({ type: 'zap', points: [{ x: a.x, y: a.y - 22 }, { x: spot.x, y: spot.y - 6 }, { x: b.x, y: b.y - 22 }] });
      for (const e of h.foes(spot, wide)) h.hit(e, 11, a);
      yield* wait(0.24);
    }
    // It closes, and takes everybody inside along.
    yield* wait(0.5, (k) => {
      place(wide * (1 - k * 0.85));
      for (const e of h.foes(spot, wide)) if (!e.boss && e.stand === undefined && dist(e, spot) > wide * (1 - k * 0.85)) { const a = angleTo(e, spot); e.x += cos(a) * 170 * STEP; e.y += sin(a) * 170 * STEP; }
    });
    h.marks.length = 0;
    w.events.push({ type: 'fall-in', x: spot.x, y: spot.y, r: 60, dur: 0.01, sky: 'bolt' }, { type: 'slam', x: spot.x, y: spot.y, r: 70 });
    h.blast(spot, 70 * h.wide, 78);
  },
  *dolls(h) {
    const { w, p } = h;
    const list = Array.from({ length: 8 }, (_, i): Mark => ({ shape: 'doll', x: p.x, y: p.y, r: i, angle: 0, colour: h.colour }));
    h.marks.push(...list);
    const last = new Map<number, number>();
    for (let t = 0; t < 4; t += STEP) {
      list.forEach((m, i) => {
        const a = t * 2.8 + (i / 8) * TAU;
        const r = (50 + sin(t * 3 + i) * 14) * h.wide;
        [m.x, m.y, m.angle] = [p.x + cos(a) * r, p.y + sin(a) * r, a];
        for (const e of h.foes(m, 18)) if (t - (last.get(e.id) ?? -1) > 0.3) {
          last.set(e.id, t);
          h.hit(e, 15, m);
          for (const q of w.players) if (q.active && !q.downed) w.heal(q, w.maxHp(q) * 0.012);
        }
      });
      yield;
    }
    // They end with a flight of their own.
    for (const m of list) w.addShot(p.id, m.x, m.y, m.angle, 220, w.scaled(p, 26), 0, { kind: 'spirit', life: 2.4, home: 9, school: 'magic', skill: true, element: 'spirit', r: 2 });
    h.marks.length = 0;
    yield* wait(0.4);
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
