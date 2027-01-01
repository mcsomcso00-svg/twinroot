// The monsters that live in one land only. Each has a shape of attack and a reach that no other one has.
import { atan2, cos, hypot, sin } from './exact';
import { ENEMIES, STEP } from '../data/tuning';
import { isWild } from '../data/wilds';
import type { Enemy, Player, Shot, WildKind } from './types';
import type { Point } from './map';
import { SMALL_MINDS } from './small';
import type { World } from './world';

const TAU = Math.PI * 2;
const dist = (a: Point, b: Point) => hypot(a.x - b.x, a.y - b.y);
const angleTo = (a: Point, b: Point) => atan2(b.y - a.y, b.x - a.x);
const bend = (from: number, to: number) => atan2(sin(to - from), cos(to - from));
const towards = (from: number, to: number, most: number) => from + Math.max(-most, Math.min(most, bend(from, to)));

/** Strong ones and those from later journeys add one more step to what they do. */
const deft = (e: Enemy) => (e.level > 34 ? 1 : 0) + (e.size > 1 ? 1 : 0);
const hurt = (e: Enemy, share = 1) => Math.max(1, Math.round(ENEMIES[e.kind].damage * e.power * share));
const line = (w: World, e: Enemy, at: Point, angle: number, len: number, r: number, dur: number, share = 0, push = 140) =>
  w.zones.push({ owner: e.id, shape: 'line', x: at.x, y: at.y, r: r * (e.size > 1 ? 1.25 : 1), angle, len, t: 0, dur, ...(share ? { boom: { damage: hurt(e, share), push } } : {}) });
/** Where somebody will be if they go on like this. */
const ahead = (p: Player, time: number): Point => ({ x: p.x + ((p.x - p.px) / STEP) * time, y: p.y + ((p.y - p.py) / STEP) * time });
const back = (e: Enemy) => { if (e.state === 'recover' && e.t === 0) { e.state = 'move'; e.stage = 0; } };
const tired = (w: World, e: Enemy, open: number) => { const s = ENEMIES[e.kind]; e.open = open; w.rest(e, s.recover, s.cool); };
const ready = (w: World, e: Enemy, p: Point, far: number) => e.cool === 0 && dist(e, p) < far && w.sees(e, p);
const drag = (p: Player, to: Point, force: number) => { const a = angleTo(p, to); p.kx += cos(a) * force; p.ky += sin(a) * force; };
const near = (w: World) => w.players.filter((p) => p.active && !p.downed);

type Think = (w: World, e: Enemy, p: Player) => void;

const MINDS: Record<WildKind, Think> = {
  /** Digs in, follows from below and comes up under somebody's feet. */
  mole(w, e, p) {
    const s = ENEMIES.mole;
    if (e.state === 'move') {
      w.walk(e, angleTo(e, p), dist(e, p) < 50 ? -1 : 1);
      if (ready(w, e, p, 260)) { e.stage = 0; w.begin(e, 'wind', s.wind); }
    } else if (e.state === 'wind' && e.stage === 0 && e.t === 0) {
      e.hidden = true;
      w.begin(e, 'leap', 2.6);
    } else if (e.state === 'leap') {
      const go = (e.chill > 0 ? 80 : 138) * STEP;
      const a = angleTo(e, p);
      e.x += cos(a) * go;
      e.y += sin(a) * go;
      if (dist(e, p) > 9 && e.t > 0) return;
      e.stage++;
      w.begin(e, 'wind', 0.52);
      w.warnCircle(e, e.x, e.y, 27 * e.size, 0.52);
    } else if (e.state === 'wind' && e.t === 0) {
      e.hidden = false;
      const r = 27 * e.size;
      w.events.push({ type: 'slam', x: e.x, y: e.y, r });
      w.strikeCircle(e.x, e.y, r, hurt(e), 260);
      const from = w.random() * TAU;
      for (let i = 0; i < 6; i++) w.addShot(-1, e.x, e.y, from + (i / 6) * TAU, 150, hurt(e, 0.6), 0, { life: 0.7, kind: 'seed' });
      if (e.stage > deft(e)) { tired(w, e, 1.3); return; }
      e.hidden = true;
      w.begin(e, 'leap', 1.7);
    } else back(e);
  },

  /** Holds a wall in front of itself and everybody behind it. */
  shield(w, e, p) {
    const s = ENEMIES.shield;
    const to = angleTo(e, p);
    if (e.state === 'move') {
      e.dir = towards(e.dir, to, 1.9 * STEP);
      w.walk(e, e.dir);
      if (ready(w, e, p, 62) && Math.abs(bend(e.dir, to)) < 0.5) {
        w.begin(e, 'wind', s.wind);
        line(w, e, e, e.dir, 96, 19, s.wind + 0.12);
      }
    } else if (e.state === 'wind' && e.t === 0) w.begin(e, 'leap', 0.2);
    else if (e.state === 'leap') {
      e.x += cos(e.dir) * 330 * STEP;
      e.y += sin(e.dir) * 330 * STEP;
      for (const q of near(w)) if (dist(q, e) < 22 * e.size && Math.abs(bend(e.dir, angleTo(e, q))) < 1.3) w.hurtPlayer(q, hurt(e), e, 340);
      if (e.t === 0) tired(w, e, 1.1);
    } else back(e);
  },

  /** Rolls, comes back from walls and goes for somebody again. */
  roller(w, e, p) {
    const s = ENEMIES.roller;
    const aim = (spread: number) => {
      e.dir = angleTo(e, ahead(p, 0.25)) + (w.random() - 0.5) * spread;
      w.events.push({ type: 'charge', x: e.x, y: e.y });
    };
    if (e.state === 'move') {
      w.walk(e, angleTo(e, p), 0.8);
      if (!ready(w, e, p, 240)) return;
      e.stage = 0;
      aim(0);
      w.begin(e, 'wind', s.wind);
      line(w, e, e, e.dir, 210, 14, s.wind + 0.25);
    } else if (e.state === 'wind' && e.t === 0) {
      w.begin(e, 'leap', 1);
      [e.sx, e.sy] = [e.x, e.y];
    } else if (e.state === 'leap') {
      // Not where it should have got to: something stood in the way.
      const struck = dist(e, { x: e.sx, y: e.sy }) > 1.6;
      if (struck || e.t === 0) {
        e.stage++;
        if (struck) w.events.push({ type: 'slam', x: e.x, y: e.y, r: 20 });
        if (e.stage > 2 + deft(e)) { tired(w, e, 1.5); return; }
        aim(0.5);
        w.begin(e, 'leap', 0.95);
      }
      const go = (255 + e.stage * 38) * (e.chill > 0 ? 0.6 : 1) * STEP;
      e.x += cos(e.dir) * go;
      e.y += sin(e.dir) * go;
      [e.sx, e.sy] = [e.x, e.y];
      for (const q of near(w)) if (q.air === 0 && dist(q, e) < 15 * e.size) w.hurtPlayer(q, hurt(e), e, 220, true);
    } else back(e);
  },

  /** Jerks closer with three cuts, each from another side. Falls apart once and puts itself together again. */
  puppet(w, e, p) {
    const s = ENEMIES.puppet;
    if (e.stage === 9) {
      if (e.t > 0) return;
      // Nobody has broken the pieces.
      e.stage = 0;
      e.state = 'move';
      e.soft = 1;
      e.furious = true;
      e.cool = 0.5;
      w.mend(e, e.maxHp * 0.5 - e.hp);
      w.events.push({ type: 'shell', x: e.x, y: e.y, r: 18, broken: false });
      return;
    }
    if (e.state === 'move') {
      // Somebody pulls at its strings: it only moves now and then.
      if (sin(w.phaseT * 9 + e.id) > -0.2) w.walk(e, angleTo(e, p), 1.3);
      if (ready(w, e, p, 120)) { e.stage = 1; w.begin(e, 'recover', 0.05); }
    } else if (e.state === 'recover' && e.t === 0 && e.stage >= 1 && e.stage <= 3 + deft(e)) {
      const side = e.stage % 2 ? 1 : -1;
      e.dir = angleTo(e, p) + side * 0.5;
      const last = e.stage === 3 + deft(e);
      [e.ax, e.ay] = [e.x + cos(e.dir) * 46, e.y + sin(e.dir) * 46];
      w.begin(e, 'wind', last ? 0.6 : s.wind);
      if (last) w.warnCircle(e, e.ax, e.ay, 38 * e.size, 0.6 + 0.14);
      else line(w, e, { x: e.ax - cos(e.dir + side * 1.57) * 34, y: e.ay - sin(e.dir + side * 1.57) * 34 }, e.dir + side * 1.57, 68, 13, s.wind + 0.14, 0.8);
      [e.sx, e.sy] = [e.x, e.y];
    } else if (e.state === 'wind' && e.t === 0) w.begin(e, 'leap', 0.14);
    else if (e.state === 'leap') {
      const k = 1 - e.t / 0.14;
      e.x = e.sx + (e.ax - e.sx) * k;
      e.y = e.sy + (e.ay - e.sy) * k;
      if (e.t > 0) return;
      if (e.stage >= 3 + deft(e)) {
        w.events.push({ type: 'slam', x: e.x, y: e.y, r: 38 * e.size });
        w.strikeCircle(e.x, e.y, 38 * e.size, hurt(e, 1.2), 200);
        tired(w, e, 0.8);
        e.stage = 5;
      } else { e.stage++; w.begin(e, 'recover', 0.12); }
    } else back(e);
  },

  /** Throws a line, pulls in whoever it catches and bites. */
  angler(w, e, p) {
    const s = ENEMIES.angler;
    const gap = dist(e, p);
    if (e.state === 'move') {
      w.walk(e, angleTo(e, p) + (gap > 165 ? 0 : gap < 110 ? Math.PI : 1.5 * e.strafe), gap > 165 || gap < 110 ? 1 : 0.6);
      if (!ready(w, e, p, 205)) return;
      e.dir = angleTo(e, p);
      w.begin(e, 'wind', s.wind);
      line(w, e, e, e.dir, 205, 9, s.wind);
    } else if (e.state === 'wind' && e.t === 0) {
      let caught = false;
      for (const q of near(w)) {
        const off = bend(e.dir, angleTo(e, q));
        const far = dist(e, q);
        if (far > 205 || Math.abs(off) > 1 || Math.abs(sin(off)) * far > 11 || q.invuln > 0) continue;
        caught = true;
        w.ropes.push({ owner: e.id, who: q.id, x: e.x, y: e.y, t: 0, dur: 0.5, need: 999, damage: 0 });
        q.dodge = 0;
        drag(q, e, Math.max(0, far - 30) * 8.3);
      }
      w.events.push({ type: 'shoot', x: e.x, y: e.y, enemy: true, kind: 'arrow' });
      e.stage = caught ? 1 : 2;
      w.begin(e, 'leap', caught ? 0.62 : 0.3);
      if (caught) w.warnCircle(e, e.x + cos(e.dir) * 26, e.y + sin(e.dir) * 26, 36 * e.size, 0.62);
    } else if (e.state === 'leap' && e.t === 0) {
      if (e.stage === 1) {
        const at = { x: e.x + cos(e.dir) * 26, y: e.y + sin(e.dir) * 26 };
        w.events.push({ type: 'slam', ...at, r: 36 * e.size });
        w.strikeCircle(at.x, at.y, 36 * e.size, hurt(e, 1.7), 230);
      }
      tired(w, e, e.stage === 2 ? 1.1 : 0.4);
    } else back(e);
  },

  /** Swells up, sends spikes everywhere and flies off like a balloon. */
  puffer(w, e, p) {
    const s = ENEMIES.puffer;
    const r = 44 * e.size;
    if (e.state === 'move') {
      w.walk(e, angleTo(e, p) + sin(w.phaseT * 2 + e.id) * 0.6);
      const upset = e.hp < e.baseHp;
      if (e.cool > 0 || (dist(e, p) > 78 && !upset)) { e.baseHp = e.hp; return; }
      w.begin(e, 'wind', s.wind);
      e.soft = 0.4;
      w.warnCircle(e, e.x, e.y, r, s.wind + STEP);
    } else if (e.state === 'wind') {
      const z = w.zones.find((o) => o.owner === e.id);
      if (z) { z.x = e.x; z.y = e.y; }
      if (e.t > 0) return;
      e.soft = 1;
      w.events.push({ type: 'burst', x: e.x, y: e.y, r });
      w.strikeCircle(e.x, e.y, r, hurt(e), 240);
      for (let n = 0; n <= 1 + deft(e); n++) for (let i = 0; i < 10; i++) w.addShot(-1, e.x, e.y, (i / 10 + n * 0.05) * TAU, 175 - n * 45, hurt(e, 0.7), 0, { life: 1.3 + n * 0.4 });
      e.dir = angleTo(p, e) + (w.random() - 0.5);
      w.begin(e, 'leap', 0.7);
    } else if (e.state === 'leap') {
      // All the air goes out at once.
      e.dir += sin(w.phaseT * 20) * 9 * STEP;
      e.x += cos(e.dir) * 210 * STEP;
      e.y += sin(e.dir) * 210 * STEP;
      if (e.t === 0) { e.baseHp = 0; tired(w, e, 1.9); }
    } else { if (e.state === 'recover' && e.t === 0) e.baseHp = e.hp; back(e); }
  },

  /** Runs sideways and stings where somebody is going to be. */
  scorpion(w, e, p) {
    const gap = dist(e, p);
    if (e.state === 'move') {
      if (sin(w.phaseT * 1.3 + e.id) > 0.97) e.strafe = e.strafe === 1 ? -1 : 1;
      w.walk(e, angleTo(e, p) + (gap > 120 ? 0.5 : gap < 70 ? 2.6 : 1.57) * e.strafe);
      if (!ready(w, e, p, 150)) return;
      e.stage = 0;
      w.begin(e, 'wind', 0.3);
    } else if (e.state === 'wind' && e.t === 0) {
      const stings = 3 + deft(e);
      if (e.stage === stings) { w.begin(e, 'leap', 0.4); return; }
      const at = ahead(p, e.stage === stings - 1 ? 0.15 : 0.42);
      w.warnCircle(e, at.x, at.y, (e.stage === stings - 1 ? 26 : 17) * e.size, 0.52, { boom: { damage: hurt(e, e.stage === stings - 1 ? 1.2 : 0.8), push: 90, ...(e.stage === stings - 1 ? { field: 'slime' as const } : {}) } });
      e.stage++;
      w.begin(e, 'wind', 0.27);
    } else if (e.state === 'leap' && e.t === 0) tired(w, e, 0.7);
    else back(e);
  },

  /** Is suddenly there four times, all around. Only one of them is real. */
  mirage(w, e, p) {
    const s = ENEMIES.mirage;
    if (e.calls === 9) {
      // One made of air. It does what the others do, but nothing comes of it.
      if (e.state === 'move' || e.state === 'recover') { e.hp = 0; w.events.push({ type: 'charge', x: e.x, y: e.y }); return; }
      if (e.state === 'wind' && e.t === 0) w.begin(e, 'leap', 0.3);
      if (e.state === 'leap') { e.x += cos(e.dir) * 560 * STEP; e.y += sin(e.dir) * 560 * STEP; if (e.t === 0) e.state = 'move'; }
      return;
    }
    if (e.state === 'move') {
      w.walk(e, angleTo(e, p) + 0.9 * e.strafe);
      if (!ready(w, e, p, 210)) return;
      w.events.push({ type: 'charge', x: e.x, y: e.y });
      e.hidden = true;
      e.stage = 0;
      w.begin(e, 'leap', 0.45);
    } else if (e.state === 'leap' && e.stage === 0 && e.t === 0) {
      e.hidden = false;
      e.stage = 1;
      const all = 4 + deft(e);
      const from = w.random() * TAU;
      const mine = Math.floor(w.random() * all);
      for (let i = 0; i < all; i++) {
        const a = from + (i / all) * TAU;
        const at = { x: p.x + cos(a) * 92, y: p.y + sin(a) * 92 };
        const o = i === mine ? e : w.addEnemy('mirage', at.x, at.y);
        if (o !== e) Object.assign(o, { calls: 9, kin: e.id, hp: 1, maxHp: e.maxHp, level: e.level, power: 0, size: e.size, awake: true, target: e.target });
        o.x = o.px = at.x;
        o.y = o.py = at.y;
        o.dir = a + Math.PI;
        w.contain(o, w.radius(o));
        w.begin(o, 'wind', s.wind);
        line(w, o, o, o.dir, 175, 10, s.wind + 0.3);
        w.events.push({ type: 'charge', x: o.x, y: o.y });
      }
    } else if (e.state === 'wind' && e.t === 0) { w.begin(e, 'leap', 0.3); e.stage = 2; }
    else if (e.state === 'leap') {
      e.x += cos(e.dir) * 560 * STEP;
      e.y += sin(e.dir) * 560 * STEP;
      for (const q of near(w)) if (dist(q, e) < 13 * e.size) w.hurtPlayer(q, hurt(e), e, 130);
      if (e.t === 0) tired(w, e, 0.9);
    } else back(e);
  },

  /** Jumps out of sight. Only its shadow says where it will come down, harder every time. */
  bunny(w, e, p) {
    const s = ENEMIES.bunny;
    const up = 1.05;
    if (e.state === 'move') {
      e.z = Math.abs(sin(w.phaseT * 7 + e.id)) * 9;
      w.walk(e, angleTo(e, p) + 0.5 * e.strafe);
      if (ready(w, e, p, 250)) { e.stage = 0; w.begin(e, 'wind', s.wind); }
    } else if (e.state === 'wind' && e.t === 0) {
      w.events.push({ type: 'jump', x: e.x, y: e.y, player: p.id });
      w.begin(e, 'leap', up);
      w.warnCircle(e, p.x, p.y, (26 + e.stage * 8) * e.size, up, { follow: p.id });
    } else if (e.state === 'leap') {
      const k = 1 - e.t / up;
      e.z = k < 0.3 ? (k / 0.3) * 150 : k > 0.84 ? ((1 - k) / 0.16) * 150 : 150;
      e.hidden = k > 0.25 && k < 0.88;
      const z = w.zones.find((o) => o.owner === e.id);
      if (z && k > 0.3) { e.x = z.x; e.y = z.y; }
      if (e.t > 0) return;
      const r = (26 + e.stage * 8) * e.size;
      e.hidden = false;
      e.z = 0;
      w.events.push({ type: 'slam', x: e.x, y: e.y, r });
      w.strikeCircle(e.x, e.y, r, hurt(e), 210);
      w.addRing(e, e.x, e.y, 70 + e.stage * 34, hurt(e, 0.7), 150, 0);
      e.stage++;
      if (e.stage > 2 + deft(e)) tired(w, e, 1.3);
      else w.begin(e, 'wind', 0.36);
    } else back(e);
  },

  /** Throws back what comes from the front, and sends light around corners. */
  glass(w, e, p) {
    const s = ENEMIES.glass;
    const gap = dist(e, p);
    if (e.state === 'move') {
      e.dir = towards(e.dir, angleTo(e, p), 1.7 * STEP);
      w.walk(e, angleTo(e, p) + (gap < 90 ? Math.PI : gap > 190 ? 0 : 1.57 * e.strafe));
      if (!ready(w, e, p, 250)) return;
      w.begin(e, 'wind', s.wind);
      // Past somebody, and then back from behind.
      let at: Point = { x: e.x, y: e.y };
      let a = angleTo(e, p) + 0.42 * e.strafe;
      e.strafe = e.strafe === 1 ? -1 : 1;
      for (let i = 0; i < 4 + deft(e); i++) {
        const len = i ? 130 : gap * 0.75 + 20;
        line(w, e, at, a, len, 8, s.wind + i * 0.17, 1, 110);
        at = { x: at.x + cos(a) * len, y: at.y + sin(a) * len };
        a = angleTo(at, p);
      }
    } else if (e.state === 'wind' && e.t === 0) w.begin(e, 'leap', 0.75);
    else if (e.state === 'leap' && e.t === 0) w.rest(e, s.recover, s.cool);
    else back(e);
  },

  /** Throws lava high into the air and hides until it has come down. */
  turtle(w, e, p) {
    const s = ENEMIES.turtle;
    if (e.state === 'move') {
      e.soft = 1;
      w.walk(e, angleTo(e, p));
      if (ready(w, e, p, 270)) w.begin(e, 'wind', s.wind);
    } else if (e.state === 'wind' && e.t === 0) {
      const n = 5 + deft(e) * 2;
      for (let i = 0; i < n; i++) {
        const a = w.random() * TAU;
        const far = i ? 32 + w.random() * 62 : 0;
        w.warnCircle(e, p.x + cos(a) * far, p.y + sin(a) * far, 21 * e.size, 0.95 + i * 0.2, { sky: 'fire', boom: { damage: hurt(e), push: 90, field: 'fire' } });
        w.events.push({ type: 'shoot', x: e.x, y: e.y - 20, enemy: true, kind: 'orb' });
      }
      w.begin(e, 'leap', 2.3);
      e.soft = 0.12;
    } else if (e.state === 'leap') {
      // Cold keeps it from hiding.
      if (e.chill > 0) { e.soft = 1; tired(w, e, 2); return; }
      if (e.t > 0) return;
      e.soft = 1;
      if (near(w).some((q) => dist(q, e) < 80)) w.addRing(e, e.x, e.y, 105, hurt(e, 0.8), 130);
      tired(w, e, 1);
    } else back(e);
  },

  /** Lights itself and runs. Whoever hits it chooses where it goes off. */
  fuse(w, e, p) {
    const r = 50 * e.size;
    if (e.state === 'move') {
      w.walk(e, angleTo(e, p));
      if (!ready(w, e, p, 150)) return;
      w.events.push({ type: 'charge', x: e.x, y: e.y });
      w.begin(e, 'leap', 2.5);
      w.warnCircle(e, e.x, e.y, r, 2.5 + STEP * 2);
    } else if (e.state === 'leap') {
      w.walk(e, angleTo(e, p), e.t < 0.5 ? 0 : 1.75);
      const z = w.zones.find((o) => o.owner === e.id);
      if (z) { z.x = e.x; z.y = e.y; }
      if (e.t > 0) return;
      e.hp = 0;
      blast(w, e);
      w.vanished(e);
    } else e.state = 'move';
  },

  /** Cannot move while somebody looks at it. */
  stalker(w, e, p) {
    const s = ENEMIES.stalker;
    const seen = near(w).some((q) => dist(q, e) < 420 && Math.abs(bend(q.facing, angleTo(q, e))) < 0.95);
    if (e.state === 'move') {
      e.soft = seen ? 0.45 : 1;
      if (seen) {
        // It does not like to wait.
        e.bored = 0;
        e.heat += STEP;
        if (e.heat < 3.4 - deft(e) * 0.7 || e.cool > 0 || dist(e, p) > 300) return;
        w.events.push({ type: 'charge', x: e.x, y: e.y });
        e.heat = 0;
        e.hidden = true;
        w.begin(e, 'leap', 0.5);
        return;
      }
      e.heat = Math.max(0, e.heat - STEP);
      if (dist(e, p) > 24) w.walk(e, angleTo(e, p));
      if (e.cool > 0 || dist(e, p) > 34) return;
      strikeNext(w, e, p, s.wind);
    } else if (e.state === 'leap') {
      if (e.t > 0) return;
      // Behind somebody's back.
      e.hidden = false;
      e.x = e.px = p.x - cos(p.facing) * 40;
      e.y = e.py = p.y - sin(p.facing) * 40;
      w.contain(e, w.radius(e));
      w.events.push({ type: 'charge', x: e.x, y: e.y });
      strikeNext(w, e, p, 0.62);
    } else if (e.state === 'wind' && e.t === 0) {
      w.events.push({ type: 'slam', x: e.ax, y: e.ay, r: 30 * e.size });
      w.strikeCircle(e.ax, e.ay, 30 * e.size, hurt(e), 230);
      e.soft = 1;
      e.heat = 0;
      tired(w, e, 1.3);
    } else back(e);
  },

  /** Breathes in everything in front of it, and gives it back. */
  maw(w, e, p) {
    const s = ENEMIES.maw;
    if (e.state === 'move') {
      e.dir = towards(e.dir, angleTo(e, p), 2.2 * STEP);
      w.walk(e, e.dir);
      if (!ready(w, e, p, 185)) return;
      e.stage = 0;
      w.begin(e, 'wind', s.wind);
    } else if (e.state === 'wind' && e.stage === 0 && e.t === 0) w.begin(e, 'leap', 1.7);
    else if (e.state === 'leap') {
      e.dir = towards(e.dir, angleTo(e, p), 0.9 * STEP);
      for (const q of near(w)) {
        const gap = dist(e, q);
        if (gap > 215 || Math.abs(bend(e.dir, angleTo(e, q))) > 0.75) continue;
        if (q.dodge === 0) drag(q, e, 13);
        if (gap < 23 * e.size && w.hurtPlayer(q, hurt(e, 1.4), e, 320)) e.t = Math.min(e.t, 0.05);
      }
      if (e.t > 0) return;
      e.stage = 1;
      w.begin(e, 'wind', 0.45);
      const n = Math.min(17, 5 + deft(e) * 2 + e.calls);
      line(w, e, e, e.dir, 150, 12 + n, 0.45);
    } else if (e.state === 'wind' && e.t === 0) {
      const n = Math.min(17, 5 + deft(e) * 2 + e.calls);
      for (let i = 0; i < n; i++) w.addShot(-1, e.x, e.y, e.dir + (n > 1 ? i / (n - 1) - 0.5 : 0) * (0.5 + n * 0.05), 190 + (i % 2) * 45, hurt(e, 0.8), 0, { life: 1.7 });
      e.calls = 0;
      tired(w, e, 0.8);
    } else back(e);
  },

  /** Cuts through three times. The cuts only open later, in the same order. */
  hour(w, e, p) {
    const s = ENEMIES.hour;
    if (e.state === 'move') {
      const gap = dist(e, p);
      w.walk(e, angleTo(e, p) + (gap > 130 ? 0 : 1.5 * e.strafe));
      if (ready(w, e, p, 170)) { e.stage = 0; e.dir = angleTo(e, p); w.begin(e, 'wind', s.wind); }
    } else if (e.state === 'wind' && e.t === 0) {
      line(w, e, e, e.dir, 205, 12, 1.25, 1, 150);
      w.begin(e, 'leap', 0.24);
    } else if (e.state === 'leap') {
      e.x += cos(e.dir) * 840 * STEP;
      e.y += sin(e.dir) * 840 * STEP;
      if (e.t > 0) return;
      e.stage++;
      e.dir = angleTo(e, ahead(p, 0.3));
      if (e.stage > 2 + deft(e)) tired(w, e, 1.3);
      else w.begin(e, 'wind', 0.16);
    } else back(e);
  },

  /** A clock whose hand moves on one mark at a time. */
  dial(w, e, p) {
    const s = ENEMIES.dial;
    const beat = 0.3;
    if (e.state === 'move') {
      if (dist(e, p) > 90) w.walk(e, angleTo(e, p), sin(w.phaseT * 6 + e.id) > 0 ? 2 : 0);
      if (!ready(w, e, p, 170)) return;
      e.stage = 0;
      e.dir = angleTo(e, p) - 1.2 * e.strafe;
      w.begin(e, 'wind', s.wind);
      w.warnCircle(e, e.x, e.y, 22 * e.size, s.wind, { boom: { damage: hurt(e, 0.7), push: 200 } });
    } else if (e.state === 'wind' && e.t === 0) w.begin(e, 'leap', 0.01);
    else if (e.state === 'leap' && e.t === 0) {
      if (e.stage >= 12) {
        // And then it strikes the hour.
        for (let i = 0; i <= 1 + deft(e); i++) w.addRing(e, e.x, e.y, 190, hurt(e, 0.8), 130, 0.15 + i * 0.55);
        tired(w, e, 1.2);
        return;
      }
      const hands = e.level > 34 || e.size > 1 ? 2 : 1;
      for (let i = 0; i < hands; i++) line(w, e, e, e.dir + e.strafe * e.stage * (TAU / 12) + i * Math.PI, 165 * e.size, 14, 0.62, 1, 130);
      w.events.push({ type: 'tick', x: e.x, y: e.y, high: e.stage % 2 === 0 });
      e.stage++;
      w.begin(e, 'leap', beat);
    } else back(e);
  },

  /** Hangs above somebody, drops, and throws whoever it has caught. */
  claw(w, e, p) {
    const s = ENEMIES.claw;
    if (e.state === 'move') {
      e.z = 44;
      e.soft = 0.6;
      w.walk(e, angleTo(e, p), dist(e, p) < 14 ? 0 : 1);
      if (e.cool > 0 || dist(e, p) > 30) return;
      e.stage++;
      w.begin(e, 'wind', s.wind);
      w.warnCircle(e, e.x, e.y, 21 * e.size, s.wind, { follow: p.id });
    } else if (e.state === 'wind') {
      e.z = e.t < 0.12 ? (e.t / 0.12) * 44 : 44;
      const z = w.zones.find((o) => o.owner === e.id);
      if (z) { e.x = z.x; e.y = z.y; }
      if (e.t > 0) return;
      e.z = 0;
      e.soft = 1;
      const r = 21 * e.size;
      w.events.push({ type: 'slam', x: e.x, y: e.y, r });
      let caught = false;
      for (const q of near(w)) {
        if (dist(q, e) > r + 2 || !w.hurtPlayer(q, hurt(e, 0.7), e, 0) || q.downed) continue;
        caught = true;
        w.fling(q, w.random() * TAU, 215, 0.7);
      }
      if (!caught) for (let i = 0; i < 3 + deft(e); i++) w.addShot(-1, e.x, e.y, w.random() * TAU, 120, hurt(e, 0.6), 0, { life: 2.2, bounce: 0, turn: 0.8 });
      tired(w, e, caught ? 0.5 : 1.6);
    } else { if (e.state === 'recover' && e.t < 0.25) e.z = 44 * (1 - e.t / 0.25); back(e); }
  },

  /** Falls over, and the whole row with it. */
  tile(w, e, p) {
    const s = ENEMIES.tile;
    if (e.state === 'move') {
      w.walk(e, angleTo(e, p), sin(w.phaseT * 7 + e.id) > -0.3 ? 1.1 : 0);
      if (!ready(w, e, p, 230)) return;
      e.dir = angleTo(e, p);
      w.begin(e, 'wind', s.wind);
      const rows = deft(e) ? [-0.5, 0, 0.5] : [0];
      for (const turn of rows) for (let i = 0; i < 8; i++) {
        const a = e.dir + turn;
        const at = { x: e.x + cos(a) * (16 + i * 31), y: e.y + sin(a) * (16 + i * 31) };
        w.zones.push({ owner: e.id, shape: 'line', tile: true, x: at.x, y: at.y, r: 21, angle: a, len: 29, t: 0, dur: s.wind + 0.15 + i * 0.13, boom: { damage: hurt(e), push: 190 } });
      }
    } else if (e.state === 'wind' && e.t === 0) w.begin(e, 'leap', 1.15);
    else if (e.state === 'leap' && e.t === 0) tired(w, e, 1.5);
    else back(e);
  },

  /** Pulls in everybody and everything, and then lets go at once. */
  hole(w, e, p) {
    const s = ENEMIES.hole;
    const wide = 175;
    if (e.state === 'move') {
      w.walk(e, angleTo(e, p));
      if (!ready(w, e, p, 130)) return;
      w.begin(e, 'wind', s.wind);
      w.warnCircle(e, e.x, e.y, 62 * e.size, s.wind + 2);
    } else if (e.state === 'wind' && e.t === 0) w.begin(e, 'leap', 2);
    else if (e.state === 'leap') {
      for (const q of near(w)) {
        const gap = dist(q, e);
        if (gap < wide && gap > 8 && q.air === 0 && q.dodge === 0) drag(q, e, 9.5);
      }
      for (const o of w.enemies) if (o !== e && !o.boss && o.hp > 0 && !o.hidden && dist(o, e) < wide * 0.7 && dist(o, e) > 20) { const a = angleTo(o, e); o.x += cos(a) * 38 * STEP; o.y += sin(a) * 38 * STEP; }
      if (e.t > 0) return;
      const r = 62 * e.size;
      w.events.push({ type: 'slam', x: e.x, y: e.y, r });
      w.strikeCircle(e.x, e.y, r, hurt(e, 1.2), 330);
      const from = w.random() * TAU;
      for (let i = 0; i < 12 + deft(e) * 4; i++) w.addShot(-1, e.x, e.y, from + i * 0.55, 90 + i * 11, hurt(e, 0.6), 0, { life: 1.8, kind: 'star' });
      tired(w, e, 1.5);
    } else back(e);
  },

  /** Shoots into one gate, and it comes out of the other, behind somebody. */
  saucer(w, e, p) {
    const s = ENEMIES.saucer;
    const gap = dist(e, p);
    if (e.state === 'move') {
      w.walk(e, angleTo(e, p) + (gap < 110 ? 2.4 : gap > 200 ? 0.3 : 1.57) * e.strafe);
      if (!ready(w, e, p, 240)) return;
      e.stage = 0;
      e.dir = angleTo(e, p) + Math.PI + (w.random() - 0.5) * 1.6;
      [e.ax, e.ay] = [p.x - cos(e.dir) * 118, p.y - sin(e.dir) * 118];
      w.begin(e, 'wind', s.wind);
      const life = s.wind + 1.3;
      w.zones.push({ owner: e.id, shape: 'circle', look: 'portal', x: e.ax, y: e.ay, r: 15, angle: 0, len: 0, t: 0, dur: life });
      w.zones.push({ owner: e.id, shape: 'circle', look: 'portal', x: e.x + cos(angleTo(e, p)) * 24, y: e.y + sin(angleTo(e, p)) * 24, r: 12, angle: 0, len: 0, t: 0, dur: life });
    } else if (e.state === 'wind' && e.t === 0) w.begin(e, 'leap', 0.01);
    else if (e.state === 'leap' && e.t === 0) {
      if (e.stage >= 5 + deft(e) * 2) { tired(w, e, 0.8); return; }
      w.addShot(-1, e.ax, e.ay, angleTo({ x: e.ax, y: e.ay }, p), 200, hurt(e, 0.8), 0, { life: 1.6, kind: 'star' });
      e.stage++;
      w.begin(e, 'leap', 0.17);
    } else back(e);
  },
};
Object.assign(SMALL_MINDS, MINDS);

function strikeNext(w: World, e: Enemy, p: Player, time: number) {
  e.ax = (e.x + p.x) / 2;
  e.ay = (e.y + p.y) / 2;
  w.begin(e, 'wind', time);
  w.warnCircle(e, e.ax, e.ay, 30 * e.size, time);
}

/** Goes off and takes everybody along, whichever side they are on. */
function blast(w: World, e: Enemy) {
  const r = 50 * e.size;
  w.events.push({ type: 'slam', x: e.x, y: e.y, r });
  w.strikeCircle(e.x, e.y, r, hurt(e), 300);
  const by = w.players[e.burnBy];
  for (const o of [...w.enemies]) if (o.id !== e.id && !w.untouchable(o) && dist(o, e) < r + w.radius(o)) w.blow(o, by, Math.round(ENEMIES.fuse.hp * (e.maxHp / (ENEMIES.fuse.hp * e.size * e.size)) * 1.1), angleTo(e, o));
}

/** Whether one is in a shape that needs a picture of its own. */
export function odd(e: Enemy): boolean {
  switch (e.kind) {
    case 'puppet': return e.stage === 9;
    case 'puffer': return e.state === 'wind';
    case 'turtle': return e.state === 'leap';
    case 'roller': return e.state === 'leap';
    case 'maw': return e.state === 'leap';
    case 'tile': return e.state === 'recover';
    default: return false;
  }
}

/** One of several that is only made of air. */
export const unreal = (e: Enemy) => e.kind === 'mirage' && e.calls === 9;

/** Share of a hit that reaches one of these, from where it comes. Nothing at all means that it was stopped. */
export function front(w: World, e: Enemy, dir: number, burn: boolean): number {
  if (!isWild(e.kind) || burn) return 1;
  const ahead = cos(dir - e.dir);
  if (e.kind === 'shield' && (e.state === 'move' || e.state === 'wind') && e.stun === 0 && e.chill === 0 && ahead < -0.3) return 0;
  if (e.kind === 'maw' && ahead > 0.3) return 1.7;
  if (unreal(e)) {
    e.hp = 0;
    w.events.push({ type: 'charge', x: e.x, y: e.y }, { type: 'say', x: e.x, y: e.y - 26, text: '假的', who: -1 });
    return -1;
  }
  return 1;
}

/** Whether a shot does not get through: it is thrown back or eaten. */
export function caught(w: World, e: Enemy, s: Shot): boolean {
  const ahead = cos(atan2(s.vy, s.vx) - e.dir);
  if (e.kind === 'glass' && e.stun === 0 && e.state !== 'recover' && ahead < -0.25 && !s.burst) {
    const p = w.players[s.owner === 1 ? 1 : 0];
    w.addShot(-1, e.x, e.y, angleTo(e, p), 230, hurt(e, 0.7), 0, { life: 1.5, kind: s.kind });
    w.events.push({ type: 'block', x: e.x, y: e.y - 8 });
    return true;
  }
  if (e.kind === 'maw' && e.state === 'leap' && ahead < 0) {
    e.calls = Math.min(12, e.calls + 1);
    w.events.push({ type: 'block', x: e.x, y: e.y - 18 });
    return true;
  }
  return false;
}

/** Shots bend towards a small black hole while it pulls. */
export function bendShots(w: World) {
  for (const e of w.enemies) {
    if (e.kind !== 'hole' || e.state !== 'leap') continue;
    for (const s of w.shots) {
      const gap = dist(s, e);
      if (gap > 170 || gap < 4) continue;
      const speed = hypot(s.vx, s.vy);
      const a = towards(atan2(s.vy, s.vx), angleTo(s, e), (1 - gap / 170) * 7 * STEP);
      s.vx = cos(a) * speed;
      s.vy = sin(a) * speed;
    }
  }
}

/** What happens instead of falling. Returns whether it stays. */
export function outlives(w: World, e: Enemy): boolean {
  if (e.kind !== 'puppet' || e.calls > 0 || e.kin >= 0) return false;
  e.calls = 1;
  e.stage = 9;
  e.hp = Math.max(1, Math.round(e.maxHp * 0.22));
  e.burn = e.poison = 0;
  e.stun = 0;
  w.zones = w.zones.filter((z) => z.owner !== e.id);
  w.begin(e, 'recover', 3.2);
  w.events.push({ type: 'wall', x: e.x, y: e.y, r: 12, kind: 'root', gone: true });
  return true;
}

/** The last thing some of them do. */
export function parting(w: World, e: Enemy, by: Player) {
  if (e.kind !== 'fuse' || e.state !== 'leap') return;
  e.burnBy = by.id;
  blast(w, e);
}
