// Small enemies that come in crowds, and a few that never fight fair.
import { atan2, cos, hypot, sin, sq } from './exact';
import { ATTACKS, ENEMIES, STEP } from '../data/tuning';
import type { Enemy, EnemyKind, Player } from './types';
import type { Point } from './map';
import type { World } from './world';

const TAU = Math.PI * 2;
const dist = (a: Point, b: Point) => hypot(a.x - b.x, a.y - b.y);
const angleTo = (a: Point, b: Point) => atan2(b.y - a.y, b.x - a.x);

type Think = (w: World, e: Enemy, p: Player) => void;

export const SMALL_MINDS: Partial<Record<EnemyKind, Think>> = {
  /** Scurries in a wavy line and bites. */
  mite(w, e, p) {
    const s = ENEMIES.mite;
    const a = ATTACKS.mite;
    if (e.state === 'move') {
      const gap = dist(e, p);
      w.walk(e, angleTo(e, p) + (gap > 40 ? sin(e.id * 1.7 + w.phaseT * 3) * 0.7 : 0));
      if (e.cool === 0 && gap < a.trigger) {
        [e.ax, e.ay] = [p.x, p.y];
        w.begin(e, 'wind', s.wind);
        w.warnCircle(e, e.ax, e.ay, a.radius * e.size, s.wind + a.leap);
      }
    } else if (e.state === 'wind' && e.t === 0) {
      [e.sx, e.sy] = [e.x, e.y];
      w.begin(e, 'leap', a.leap);
    } else if (e.state === 'leap') {
      const k = 1 - e.t / a.leap;
      e.x = e.sx + (e.ax - e.sx) * k;
      e.y = e.sy + (e.ay - e.sy) * k;
      if (e.t > 0) return;
      w.strikeCircle(e.ax, e.ay, a.radius * e.size, s.damage * e.power, 60);
      w.rest(e, s.recover, s.cool);
    } else if (e.state === 'recover' && e.t === 0) e.state = 'move';
  },

  /** Waddles close, swells up and pops. Popping it first hurts its friends instead. */
  puff(w, e, p) {
    const s = ENEMIES.puff;
    const a = ATTACKS.puff;
    if (e.state === 'move') {
      w.walk(e, angleTo(e, p));
      if (e.cool === 0 && dist(e, p) < a.trigger) {
        w.begin(e, 'wind', s.wind);
        w.warnCircle(e, e.x, e.y, a.radius * e.size, s.wind + STEP);
      }
    } else if (e.state === 'wind') {
      const zone = w.zones.find((z) => z.owner === e.id);
      if (zone) { zone.x = e.x; zone.y = e.y; }
      if (e.t > 0) return;
      w.events.push({ type: 'burst', x: e.x, y: e.y, r: a.radius * e.size });
      w.strikeCircle(e.x, e.y, a.radius * e.size, s.damage * e.power, 130);
      e.hp = 0;
      w.vanished(e);
    }
  },

  /** Flutters around and swoops through. */
  bat(w, e, p) {
    const s = ENEMIES.bat;
    const a = ATTACKS.bat;
    const gap = dist(e, p);
    const toward = angleTo(e, p);
    if (e.state === 'move') {
      w.walk(e, toward + (gap > 90 ? 0.4 : 1.4) * e.strafe + sin(w.phaseT * 5 + e.id) * 0.5);
      if (e.cool === 0 && gap < a.trigger) {
        e.dir = toward;
        w.begin(e, 'wind', s.wind);
        w.zones.push({ owner: e.id, shape: 'line', x: e.x, y: e.y, r: a.width, angle: e.dir, len: a.speed * a.swoop, t: 0, dur: s.wind + a.swoop });
      }
    } else if (e.state === 'wind') {
      const zone = w.zones.find((z) => z.owner === e.id);
      if (zone) { zone.x = e.x; zone.y = e.y; }
      if (e.t === 0) w.begin(e, 'leap', a.swoop);
    } else if (e.state === 'leap') {
      e.x += cos(e.dir) * a.speed * STEP;
      e.y += sin(e.dir) * a.speed * STEP;
      for (const q of w.players) if (dist(q, e) < a.width + 3) w.hurtPlayer(q, s.damage * e.power, e, 70);
      if (e.t === 0) { e.strafe = w.random() < 0.5 ? 1 : -1; w.rest(e, s.recover, s.cool); }
    } else if (e.state === 'recover' && e.t === 0) e.state = 'move';
  },

  /** Runs away with a full sack, and has to stop for breath. */
  thief(w, e, p) {
    const a = ATTACKS.thief;
    if (e.state === 'move') {
      if (dist(e, p) < a.sees) {
        w.events.push({ type: 'charge', x: e.x, y: e.y });
        e.dir = angleTo(p, e);
        w.begin(e, 'leap', a.run);
      }
    } else if (e.state === 'leap') {
      // Bends its way around whatever it runs into.
      const away = angleTo(p, e);
      const turn = atan2(sin(away - e.dir), cos(away - e.dir));
      const stuck = dist(e, { x: e.sx, y: e.sy }) < 0.7;
      if (stuck && e.skirt === 0) { e.skirt = 0.6; e.strafe = w.random() < 0.5 ? 1 : -1; }
      [e.sx, e.sy] = [e.x, e.y];
      e.dir += (e.skirt > 0 ? 4.5 * e.strafe : turn * 1.5) * STEP;
      const speed = ENEMIES.thief.speed * (e.chill > 0 ? 0.55 : 1) * STEP;
      e.x += cos(e.dir) * speed;
      e.y += sin(e.dir) * speed;
      if (e.t === 0) w.begin(e, 'recover', a.rest);
    } else if (e.state === 'recover' && e.t === 0) e.state = 'move';
  },

  /** Keeps hatching small ones until it is broken. */
  nest(w, e, p) {
    const a = ATTACKS.nest;
    if (e.state === 'move') {
      const brood = w.enemies.filter((o) => o.pack === e.pack && o.id !== e.id && o.kind === 'mite' && dist(o, e) < 260).length;
      if (e.cool === 0 && dist(e, p) < a.sees && brood < a.brood) w.begin(e, 'wind', ENEMIES.nest.wind);
    } else if (e.state === 'wind' && e.t === 0) {
      for (let i = 0; i < 2; i++) hatch(w, e, 'mite', w.random() * TAU, 20);
      w.rest(e, ENEMIES.nest.recover, ENEMIES.nest.cool);
    } else if (e.state === 'recover' && e.t === 0) e.state = 'move';
  },

  /** Spits fire where people stand and calls imps. */
  furnace(w, e, p) {
    const s = ENEMIES.furnace;
    const a = ATTACKS.furnace;
    if (e.state === 'move') {
      if (e.cool > 0 || dist(e, p) > a.sees) return;
      w.begin(e, 'wind', s.wind);
      e.stage = (e.stage + 1) % 3;
      if (e.stage === 0) return;
      const boom = { damage: Math.round(s.damage * e.power), push: 120, field: 'fire' as const };
      const count = e.stage === 1 ? 3 : 6;
      const from = w.random() * TAU;
      for (let i = 0; i < count; i++) {
        const turn = from + (i / count) * TAU;
        const far = e.stage === 1 ? 34 : 62;
        const at = e.stage === 1 ? p : e;
        w.warnCircle(e, at.x + cos(turn) * far, at.y + sin(turn) * far, a.radius, s.wind, { boom });
      }
    } else if (e.state === 'wind' && e.t === 0) {
      const imps = w.enemies.filter((o) => o.pack === e.pack && o.kind === 'imp').length;
      if (e.stage === 0) for (let i = imps; i < a.brood; i++) hatch(w, e, 'imp', w.random() * TAU, 34);
      w.rest(e, s.recover, s.cool);
    } else if (e.state === 'recover' && e.t === 0) e.state = 'move';
  },
};

Object.assign(SMALL_MINDS, {
  /** Trembles, and then something climbs out. */
  egg(w, e) {
    if (e.state === 'recover') e.state = 'move';
    if (e.cool > 0) return;
    const owner = w.enemies.find((o) => o.id === e.kin);
    w.events.push({ type: 'burst', x: e.x, y: e.y, r: 20 });
    (e.brood ?? ['mite']).forEach((kind, i, all) => {
      const o = w.addEnemy(kind, e.x + cos((i / all.length) * TAU) * 12, e.y + sin((i / all.length) * TAU) * 12);
      const strong = e.size > 1;
      o.level = e.level;
      o.kin = owner?.id ?? e.id;
      o.power = e.power;
      o.hp = o.maxHp = Math.max(1, Math.round((ENEMIES[kind].hp * e.maxHp) / ENEMIES.egg.hp / (strong ? 1.1 : 1.3)));
      if (strong) o.size = 1.25;
    });
    e.hp = 0;
  },

  /** One kind heals its boss, one shields it, one shoots. */
  totem(w, e, p) {
    const owner = w.enemies.find((o) => o.id === e.kin && o.hp > 0);
    if (!owner) { e.hp = 0; return; }
    if (e.stage === 1) { owner.guard = Math.max(owner.guard, 0.1); return; }
    if (e.cool > 0) return;
    if (e.stage === 0) {
      e.cool = 1.4;
      w.events.push({ type: 'zap', points: [{ x: e.x, y: e.y - 18 }, { x: owner.x, y: owner.y - 12 }] });
      if (owner.hp > owner.maxHp * 0.03) w.mend(owner, Math.min(owner.maxHp * 0.007, Math.max(0, (owner.stage ? 0.75 : 1) * owner.maxHp - owner.hp)));
      return;
    }
    if (e.state === 'move') { w.begin(e, 'wind', ENEMIES.totem.wind); return; }
    if (e.state !== 'wind' || e.t > 0) { if (e.state === 'recover' && e.t === 0) e.state = 'move'; return; }
    for (const turn of [-0.24, 0, 0.24]) w.addShot(-1, e.x, e.y, angleTo(e, p) + turn, ATTACKS.totem.shotSpeed, Math.round(ENEMIES.totem.damage * e.power), 0, { life: 3, look: owner.boss });
    w.rest(e, ENEMIES.totem.recover, ENEMIES.totem.cool);
  },

  /** A limb that lies in wait and slams down along a line. */
  arm(w, e, p) {
    const s = ENEMIES.arm;
    const a = ATTACKS.arm;
    if (e.state === 'move') {
      e.dir = angleTo(e, p);
      if (e.cool > 0 || dist(e, p) > a.reach + 25) return;
      w.begin(e, 'wind', s.wind);
      w.zones.push({ owner: e.id, shape: 'line', x: e.x, y: e.y, r: a.width, angle: e.dir, len: a.reach, t: 0, dur: s.wind, boom: { damage: Math.round(s.damage * e.power), push: 170 } });
    } else if (e.state === 'wind' && e.t === 0) {
      w.begin(e, 'leap', 0.3);
    } else if (e.state === 'leap' && e.t === 0) w.rest(e, s.recover, s.cool);
    else if (e.state === 'recover' && e.t === 0) e.state = 'move';
  },
} satisfies Partial<Record<EnemyKind, Think>>);

/** A small one climbs out of a bigger thing, as strong as its parent. */
export function hatch(w: World, from: Enemy, kind: EnemyKind, dir: number, far: number): Enemy {
  const e = w.addEnemy(kind, from.x + cos(dir) * far, from.y + sin(dir) * far);
  const scale = from.maxHp / ENEMIES[from.kind].hp / (from.kind === 'nest' || from.kind === 'furnace' ? 1 : sq(from.size));
  e.hp = e.maxHp = Math.max(1, Math.round(e.maxHp * scale));
  e.power = from.power;
  e.level = from.level;
  e.pack = from.pack;
  e.homeX = from.homeX;
  e.homeY = from.homeY;
  e.t = 0.35;
  return e;
}
