// Seals: at some stages nothing hurts a boss until the players have done something other than hitting it.
import { atan2, cos, hypot, sin } from './exact';
import { BOSS_SEALS, SEAL, SEALS, type SealKind } from '../data/trials';
import { bodyOf } from '../data/bosses';
import { ENEMIES, PLAYER, STEP } from '../data/tuning';
import { foeScale } from '../data/land';
import type { Enemy, Player } from './types';
import type { World } from './world';

type Point = { x: number; y: number };
const TAU = Math.PI * 2;
const dist = (a: Point, b: Point) => hypot(a.x - b.x, a.y - b.y);

export interface SealSpot extends Point { on: boolean; /** What is written on it. */ n: number; /** Direction it walks, or time left before it goes dark. */ v: number; by?: 0 | 1 }
export interface Seal {
  kind: SealKind; boss: number; t: number;
  spots: SealSpot[];
  /** How far it is solved, from 0 to 1. */
  done: number;
  step: number;
  /** For red and green light: seconds into the present round. */
  beat: number;
  healed: number;
}

/** What the lamp shows. */
export function lamp(s: Seal): 'green' | 'amber' | 'red' {
  return s.beat < SEAL.green ? 'green' : s.beat < SEAL.green + SEAL.amber ? 'amber' : 'red';
}

function scatter(w: World, n: number, from = 0.35, to = 0.8): SealSpot[] {
  const f = w.field;
  const turn = w.random() * TAU;
  return Array.from({ length: n }, (_, i) => {
    // Evenly around the ring, so that none is on top of another.
    const a = turn + (i / n) * TAU + (w.random() - 0.5) * (1.6 / n);
    const d = f.r * (from + w.random() * (to - from));
    return { x: f.x + cos(a) * d, y: f.y + sin(a) * d, on: false, n: 0, v: w.random() * TAU };
  });
}

function shuffle<T>(w: World, list: T[]) {
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(w.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  return list;
}

/** Closes the seal that belongs to the stage this boss has just reached, if there is one. */
export function closeSeal(w: World, e: Enemy) {
  let kind = e.boss && BOSS_SEALS[e.boss][e.stage];
  if (!kind || w.seal || e.role) return;
  // What stands still cannot be led anywhere.
  if (kind === 'lure' && bodyOf(e.boss!, e.stage).rooted) kind = 'plates';
  const n = SEALS[kind].n[w.players.filter((p) => p.active && !p.downed).length > 1 ? 1 : 0];
  const s: Seal = { kind, boss: e.id, t: 0, spots: [], done: 0, step: 0, beat: 0, healed: 0 };
  if (kind === 'plates' || kind === 'together' || kind === 'lights') s.spots = scatter(w, n);
  if (kind === 'order' || kind === 'memory') {
    s.spots = scatter(w, n);
    shuffle(w, s.spots.map((_, i) => i)).forEach((at, i) => { s.spots[at].n = i + 1; });
  }
  if (kind === 'lure') s.spots = scatter(w, 1, 0.45, 0.62);
  if (kind === 'ring') s.spots = scatter(w, 1, 0.2, 0.5);
  if (kind === 'carry') s.spots = scatter(w, n, 0.62, 0.85);
  if (kind === 'pillars') for (const at of scatter(w, n, 0.45, 0.8)) {
    const o = w.addEnemy('totem', at.x, at.y);
    o.name = '封印柱';
    o.stage = 1;
    o.kin = e.id;
    o.level = e.level;
    o.hp = o.maxHp = Math.round(ENEMIES.totem.hp * 1.1 * foeScale(e.level).hp * (n > 3 ? 1.4 : 1));
  }
  w.seal = s;
  w.events.push({ type: 'seal', state: 'start', x: e.x, y: e.y, name: SEALS[kind].name, text: SEALS[kind].text });
}

function solve(w: World, e: Enemy, late: boolean) {
  w.seal = null;
  e.guard = 0;
  for (const o of w.enemies) if (o.kind === 'totem' && o.kin === e.id && o.name === '封印柱') o.hp = Math.min(o.hp, 0);
  if (!late) {
    e.open = SEAL.open;
    for (const p of w.players) if (p.active) {
      w.feat(p, 'seal');
      if (!p.downed) w.heal(p, w.maxHp(p) * SEAL.reward);
    }
  }
  w.events.push({ type: 'seal', state: late ? 'late' : 'done', x: e.x, y: e.y, name: late ? '封印自己鬆開了' : '封印破了！', text: late ? '' : '趁現在，傷害 +50%，生命回復兩成' });
}

export function stepSeal(w: World) {
  const s = w.seal;
  if (!s) return;
  const e = w.enemies.find((o) => o.id === s.boss);
  if (!e || e.hp <= 0 || w.phase !== 'fight') { w.seal = null; return; }
  // The boss first shows its new stage.
  if (e.guard > 0.5) return;
  s.t += STEP;
  e.guard = Math.max(e.guard, 0.2);
  if (s.healed < SEAL.gain && Math.floor(s.t) !== Math.floor(s.t - STEP)) {
    s.healed += SEAL.heal;
    w.mend(e, Math.min(e.maxHp * SEAL.heal, w.room(e)));
  }
  const up = w.players.filter((p) => p.active && !p.downed);
  const say = (state: 'step' | 'wrong', at: Point, text = '') => w.events.push({ type: 'seal', state, x: at.x, y: at.y, name: '', text });
  const lit = () => { s.done = s.spots.filter((o) => o.on).length / s.spots.length; };
  const on = (p: Player, o: Point, r: number) => p.air === 0 && dist(p, o) < r;
  switch (s.kind) {
    case 'plates':
      for (const o of s.spots) if (!o.on && up.some((p) => on(p, o, SEAL.plate + 4))) { o.on = true; say('step', o); }
      lit();
      break;
    case 'together':
      for (const o of s.spots) {
        o.v = o.on ? o.v - STEP : 0;
        if (up.some((p) => on(p, o, SEAL.plate + 4))) { if (!o.on) say('step', o); o.on = true; o.v = SEAL.stay; } else if (o.v <= 0) o.on = false;
      }
      lit();
      break;
    case 'order': case 'memory':
      for (const o of s.spots) {
        const p = up.find((q) => on(q, o, SEAL.plate));
        if (!p || o.on) continue;
        // Numbers have to be read before anybody can step on them.
        if (s.kind === 'memory' && s.beat < 3) continue;
        if (o.n === s.step + 1) { o.on = true; s.step++; say('step', o); continue; }
        // Standing on the wrong one counts once, not all the time.
        if (o.by === p.id) continue;
        s.spots.forEach((q) => { q.on = false; });
        o.by = p.id;
        s.step = s.beat = 0;
        say('wrong', o, '順序錯了');
      }
      for (const o of s.spots) if (o.by !== undefined && dist(w.players[o.by], o) > SEAL.plate + 8) o.by = undefined;
      s.beat += STEP;
      lit();
      break;
    case 'pillars': {
      const left = w.enemies.filter((o) => o.kin === e.id && o.name === '封印柱' && o.hp > 0).length;
      const all = SEALS.pillars.n[up.length > 1 ? 1 : 0];
      s.done = Math.max(s.done, 1 - left / all);
      if (left > 0) s.done = Math.min(s.done, 0.99);
      break;
    }
    case 'lure': {
      const [o] = s.spots;
      const inside = dist(e, o) < SEAL.lure && !e.hidden && e.z < 4;
      s.done = Math.max(0, Math.min(1, s.done + (inside ? STEP / 1.1 : -STEP / 4)));
      break;
    }
    case 'lights': {
      const f = w.field;
      for (const o of s.spots) {
        if (o.on) continue;
        const near = up.reduce<Player | null>((a, p) => (!a || dist(p, o) < dist(a, o) ? p : a), null);
        // They run from whoever comes close, but not as fast as people walk.
        const flee = near && dist(near, o) < 85;
        const dir = flee ? atan2(o.y - near.y, o.x - near.x) : o.v;
        const speed = flee ? PLAYER.speed * 0.62 : 34;
        o.x += cos(dir) * speed * STEP;
        o.y += sin(dir) * speed * STEP;
        const far = dist(o, f);
        if (far > f.r * 0.86) {
          o.x = f.x + ((o.x - f.x) / far) * f.r * 0.86;
          o.y = f.y + ((o.y - f.y) / far) * f.r * 0.86;
          o.v = atan2(f.y - o.y, f.x - o.x) + (w.random() - 0.5);
        }
        if (up.some((p) => dist(p, o) < SEAL.light + 6)) { o.on = true; say('step', o); }
      }
      lit();
      break;
    }
    case 'ring': {
      const [o] = s.spots;
      const f = w.field;
      const a = s.t * 0.42 + o.v;
      const to = { x: f.x + cos(a) * f.r * 0.52, y: f.y + sin(a * 1.7) * f.r * 0.5 };
      const gap = dist(o, to);
      const go = Math.min(gap, 58 * STEP);
      if (gap > 0.01) { o.x += ((to.x - o.x) / gap) * go; o.y += ((to.y - o.y) / gap) * go; }
      const inside = up.filter((p) => dist(p, o) < SEAL.ring).length;
      s.done = Math.max(0, Math.min(1, s.done + (inside ? (STEP / SEALS.ring.n[0]) * (inside > 1 ? 1.4 : 1) : -STEP / 14)));
      break;
    }
    case 'evade':
      // The hits themselves are counted where they are dodged.
      s.done = Math.min(1, s.step / SEALS.evade.n[up.length > 1 ? 1 : 0]);
      break;
    case 'freeze': {
      const before = lamp(s);
      s.beat += STEP;
      const now = lamp(s);
      if (now === 'red') {
        for (const p of up) {
          if (!p.moving && p.dodge === 0 && p.air === 0) continue;
          w.events.push({ type: 'zap', points: [{ x: p.x + 6, y: p.y - 90 }, { x: p.x, y: p.y }] });
          w.drain(p, w.maxHp(p) * 0.12);
          p.kx = p.ky = 0;
          s.beat = 0;
          say('wrong', p, '你動了！');
          break;
        }
      }
      if (before === 'red' && s.beat >= SEAL.green + SEAL.amber + SEAL.red) {
        s.beat = 0;
        s.step++;
        say('step', e);
      }
      s.done = s.step / SEALS.freeze.n[0];
      break;
    }
    case 'carry':
      for (const o of s.spots) {
        if (o.on) continue;
        const p = o.by === undefined ? undefined : w.players[o.by];
        if (p && (!p.active || p.downed)) { o.by = undefined; continue; }
        if (!p) {
          const taker = up.find((q) => dist(q, o) < SEAL.light + 6 && !s.spots.some((x) => !x.on && x.by === q.id));
          if (taker) { o.by = taker.id; say('step', o); }
          continue;
        }
        o.x = p.x;
        o.y = p.y - 20;
        if (e.hidden || dist(p, e) > w.radius(e) + 24) continue;
        o.on = true;
        o.by = undefined;
        w.events.push({ type: 'burst', x: e.x, y: e.y, r: 30 });
        say('step', e);
      }
      lit();
      break;
  }
  if (s.done >= 1) solve(w, e, false);
  else if (s.t > SEAL.most) solve(w, e, true);
}
