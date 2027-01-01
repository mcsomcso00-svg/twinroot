// What monsters only do together: a wall with archers behind it, one that throws another, and the like.
import { atan2, cos, hypot, sin } from './exact';
import { AFFINITY, ASPECTS, BOSS_ASPECTS, KIN, KIN_SHARE, type Aspect } from '../data/elements';
import type { Infusion } from '../data/ults';
import { ENEMIES, STEP } from '../data/tuning';
import type { Enemy, EnemyKind, Player } from './types';
import type { Point } from './map';
import type { World } from './world';

const TAU = Math.PI * 2;
const dist = (a: Point, b: Point) => hypot(a.x - b.x, a.y - b.y);
const angleTo = (a: Point, b: Point) => atan2(b.y - a.y, b.x - a.x);

/** What an enemy cannot stand, and what it hardly feels. */
export const aspectsOf = (e: Enemy): [Aspect, Aspect?] | null => {
  if (e.boss) { const all = BOSS_ASPECTS[e.boss]; return all[Math.min(e.stage, all.length - 1)]; }
  return ASPECTS[e.kind] ?? null;
};
export function match(e: Enemy, by: Infusion | undefined): -1 | 0 | 1 {
  if (!by || by === 'none') return 0;
  const mine = aspectsOf(e);
  const as = KIN[by] ?? by;
  return !mine ? 0 : mine[0] === as ? 1 : mine[1] === as ? -1 : 0;
}
export const matchShare = (m: -1 | 0 | 1, by?: Infusion) => { const share = by && KIN[by] ? KIN_SHARE : AFFINITY; return m === 1 ? share.weak : m === -1 ? share.strong : 1; };

/** Those who would rather stand behind somebody, and those who can be thrown. */
const SHY: EnemyKind[] = ['thorn', 'wisp', 'prism', 'moth', 'gaze', 'sentry', 'glass'];
const LIGHT: EnemyKind[] = ['mite', 'puff', 'fuse', 'puffer'];
const STRONG: EnemyKind[] = ['stump', 'sentry', 'shield', 'turtle', 'maw', 'crab', 'roller', 'cog', 'claw', 'imp', 'puppet'];

/** One of them on its way through the air. */
export interface Toss { id: number; x: number; y: number; tx: number; ty: number; t: number; dur: number }

const say = (w: World, e: Enemy, name: string) => w.events.push({ type: 'cast', x: e.x, y: e.y, enemy: e.id, name, colour: 0xffd060, boss: false });

/** Where somebody shy wants to go: behind a shield, seen from the player. */
export function cover(w: World, e: Enemy, p: Player): Point | null {
  if (e.state !== 'move' || e.size > 1 || !SHY.includes(e.kind)) return null;
  const wall = w.enemies.find((o) => o.kind === 'shield' && o.hp > 0 && o.awake && o.stun === 0 && dist(o, e) < 210);
  if (!wall || dist(wall, p) > 260) return null;
  const a = angleTo(p, wall);
  return { x: wall.x + cos(a) * 34 - sin(a) * (e.id % 3 - 1) * 18, y: wall.y + sin(a) * 34 + cos(a) * (e.id % 3 - 1) * 18 };
}

/** Everybody with a name of their own can do something more than the rest of their kind. */
function stepCaptains(w: World) {
  for (const e of w.enemies) {
    if (!e.name || e.boss || e.size <= 1 || !e.awake || e.hp <= 0 || e.stun > 0 || e.stand !== undefined || e.kind === 'totem' || e.kind === 'egg' || e.state === 'spawn') continue;
    const p = w.players[e.target];
    if (!p.active || p.downed || dist(p, e) > 260) continue;
    e.drill = (e.drill ?? 3) - STEP;
    if (e.drill > 0 || e.state !== 'move') continue;
    e.drill = 6.5 + w.random() * 3;
    const damage = Math.round(ENEMIES[e.kind].damage * e.power * 0.75);
    const near = w.enemies.filter((o) => o !== e && !o.boss && o.hp > 0 && o.awake && dist(o, e) < 190);
    const pick = Math.floor(w.random() * (near.length ? 4 : 3));
    if (pick === 0) {
      say(w, e, '天降正義');
      for (let i = 0; i < 5; i++) w.warnCircle(e, p.x + (i ? (w.random() - 0.5) * 150 : 0), p.y + (i ? (w.random() - 0.5) * 150 : 0), 25, 0.95 + i * 0.16, { sky: 'rock', boom: { damage, push: 120 } });
    } else if (pick === 1) {
      say(w, e, '震地三連');
      for (let i = 0; i < 3; i++) w.addRing(e, e.x, e.y, 190, damage, 125, 0.45 + i * 0.6);
    } else if (pick === 2) {
      say(w, e, '十字斬');
      const a = angleTo(e, p);
      for (let i = 0; i < 4; i++) w.zones.push({ owner: e.id, shape: 'line', x: e.x, y: e.y, r: 15, angle: a + (i * TAU) / 4, len: 190, t: 0, dur: 0.9, boom: { damage, push: 140 } });
    } else {
      say(w, e, '全部人上');
      for (const o of near) { o.cool = 0; o.furious = true; w.events.push({ type: 'charge', x: o.x, y: o.y }); }
    }
  }
}

export function stepTeams(w: World) {
  stepCaptains(w);
  for (const o of w.tosses) {
    o.t += STEP;
    const e = w.enemies.find((q) => q.id === o.id);
    if (!e || e.hp <= 0) { o.t = o.dur; continue; }
    const k = Math.min(1, o.t / o.dur);
    e.x = o.x + (o.tx - o.x) * k;
    e.y = o.y + (o.ty - o.y) * k;
    w.contain(e, w.radius(e), true);
    e.z = sin(k * Math.PI) * 62;
    e.stun = Math.max(e.stun, 0.05);
    if (k < 1) continue;
    e.z = 0;
    e.cool = 0;
    w.contain(e, w.radius(e));
    const r = e.kind === 'mite' ? 18 : 30;
    w.events.push({ type: 'slam', x: e.x, y: e.y, r });
    w.strikeCircle(e.x, e.y, r, ENEMIES[e.kind].damage * e.power, 190);
    if (e.kind === 'puff') { e.hp = 0; w.vanished(e); }
  }
  w.tosses = w.tosses.filter((o) => o.t < o.dur);
  w.teamwork -= STEP;
  if (w.teamwork > 0 || w.lords.length) return;
  w.teamwork = 0.5;
  const people = w.players.filter((p) => p.active && !p.downed);
  for (const p of people) {
    const here = w.enemies.filter((e) => e.awake && e.hp > 0 && !e.boss && e.stand === undefined && !e.hidden && e.stun === 0 && e.state === 'move' && dist(e, p) < 230);
    if (here.length < 2 || !together(w, here, p)) continue;
    w.teamwork = 5.5 + w.random() * 4;
    return;
  }
}

/** Looks for something this group can do together. */
function together(w: World, here: Enemy[], p: Player): boolean {
  const some = (kind: EnemyKind) => here.filter((e) => e.kind === kind);
  // Three of one family in a row: all of them at once, from three sides.
  const tiles = some('tile');
  if (tiles.length >= 3) {
    const from = w.random() * TAU;
    tiles.slice(0, 3).forEach((e, i) => { const a = from + (i / 3) * TAU; w.tosses.push({ id: e.id, x: e.x, y: e.y, tx: p.x + cos(a) * 105, ty: p.y + sin(a) * 105, t: 0, dur: 0.7 }); });
    say(w, tiles[0], '碰！');
    return true;
  }
  // A clock winds up whoever runs on springs.
  const clock = some('dial')[0];
  const wound = here.filter((e) => e.kind === 'cog' || e.kind === 'hour' || (e.kind === 'mite' && !!clock));
  if (clock && wound.length && !wound.some((e) => e.furious)) {
    for (const e of wound) { e.furious = true; e.cool = 0; w.events.push({ type: 'charge', x: e.x, y: e.y }); }
    say(w, clock, '上鏈');
    return true;
  }
  // Somebody strong throws somebody light.
  const arm = here.find((e) => STRONG.includes(e.kind) && dist(e, p) > 70);
  const ball = arm && here.filter((e) => LIGHT.includes(e.kind) && e.size <= 1 && dist(e, arm) < 95).sort((a, b) => LIGHT.indexOf(b.kind) - LIGHT.indexOf(a.kind))[0];
  if (arm && ball && w.sees(arm, p)) {
    const dur = 0.95;
    const at = { x: p.x + ((p.x - p.px) / STEP) * 0.3, y: p.y + ((p.y - p.py) / STEP) * 0.3 };
    w.zones.push({ owner: ball.id, shape: 'circle', x: at.x, y: at.y, r: ball.kind === 'mite' ? 18 : 30, angle: 0, len: 0, t: 0, dur });
    w.contain(at, 16);
    w.tosses.push({ id: ball.id, x: arm.x, y: arm.y, tx: at.x, ty: at.y, t: 0, dur });
    arm.cool = Math.max(arm.cool, 0.8);
    say(w, arm, '投球！');
    return true;
  }
  // A cloud of wings comes down all at once.
  const bats = some('bat');
  if (bats.length >= 3) {
    bats.forEach((e, i) => { const a = (i / bats.length) * TAU; w.tosses.push({ id: e.id, x: e.x, y: e.y, tx: p.x + cos(a) * 62, ty: p.y + sin(a) * 62, t: 0, dur: 0.6 + i * 0.05 }); });
    say(w, bats[0], '圍住佢');
    return true;
  }
  // Two lanterns or two mirrors look at the same place.
  const shy = here.filter((e) => SHY.includes(e.kind) && e.cool > 0.2);
  if (shy.length >= 2 && shy.length === here.filter((e) => SHY.includes(e.kind)).length) {
    for (const e of shy) e.cool = 0.15;
    say(w, shy[0], '一齊嚟');
    return true;
  }
  return false;
}
