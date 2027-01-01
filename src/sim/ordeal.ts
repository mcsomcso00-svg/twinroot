// Passives, breaking parts and falling over: what goes on around a boss whatever move it is doing.
import { WAY } from '../data/arts';
import { atan2, cos, hypot, sin } from './exact';
import { BODY_PARTS, PART, PASSIVE, POISE, type PassiveId, type StyleId } from '../data/ordeals';
import { BOSSES } from '../data/bosses';
import { STEP } from '../data/tuning';
import type { Enemy, Player, School, SkillId } from './types';
import type { Hit, World } from './world';

type Spot = { x: number; y: number };
const dist = (a: Spot, b: Spot) => hypot(a.x - b.x, a.y - b.y);

/** What a boss remembers besides its health. */
export interface Lord {
  /** From 0 to 1, and how much damage a full bar takes. */
  poise: number; need: number; fallen: number;
  /** Set when it has just lost its balance. */
  fall: boolean;
  /** Damage taken from the front and from behind, and what has come off. */
  wounds: [number, number]; gone: [boolean, boolean];
  /** Seconds in which it swallows every hit, and how many it has swallowed. */
  sponge: number; soaked: number;
  /** Seconds until its armour is back. */
  plate: number;
  /** Who hit it last, and how often in a row. */
  by: number; row: number;
}
export const newLord = (hp: number): Lord => ({ poise: 0, need: hp * POISE.share, fallen: 0, fall: false, wounds: [0, 0], gone: [false, false], sponge: 0, soaked: 0, plate: 3, by: -1, row: 0 });

/** What is special about the present fight. */
export interface Ordeal { passives: PassiveId[]; style: StyleId | null; debts: { who: 0 | 1; x: number; y: number; t: number }[]; /** Hits since the last echo. */ hits: [number, number]; /** The same skill several times in a row. */ casts: [{ id: SkillId | null; n: number }, { id: SkillId | null; n: number }]; down: [boolean, boolean] }
export const newOrdeal = (passives: PassiveId[] = [], style: StyleId | null = null): Ordeal => ({ passives, style, debts: [], hits: [0, 0], casts: [{ id: null, n: 0 }, { id: null, n: 0 }], down: [false, false] });

export const under = (w: World, id: PassiveId) => w.ordeal.passives.includes(id);
const SCHOOLS: School[] = ['melee', 'ranged', 'magic'];
/** Which kind of damage is held off at the moment. */
export const warded = (w: World): School => SCHOOLS[Math.floor(w.phaseT / PASSIVE.ward.every) % 3];

/** Remembers which skill was used. Returns true when the boss has seen it too often. */
export function remember(w: World, p: Player, id: SkillId) {
  const c = w.ordeal.casts[p.id];
  c.n = c.id === id ? c.n + 1 : 1;
  c.id = id;
  if (under(w, 'copy') && c.n >= PASSIVE.copy && w.lords.length) w.events.push({ type: 'cast', x: w.lords[0].x, y: w.lords[0].y, enemy: w.lords[0].id, name: '這招看過了', colour: 0xff8a5a, boss: true });
}

/** How much of a hit gets through to a boss. 0 means that it is swallowed or sent back. */
export function ordealShare(w: World, e: Enemy, by: Player, hit: Hit): number {
  const lord = e.lord;
  if (!lord || !w.lords.length) return 1;
  let share = 1;
  if (lord.sponge > 0) {
    if (hit.school !== 'none') { lord.soaked++; w.events.push({ type: 'block', x: e.x, y: e.y - w.radius(e) }); }
    return 0;
  }
  if (under(w, 'copy') && hit.skill && w.ordeal.casts[by.id].n >= PASSIVE.copy) {
    if (by.pricked === 0) { by.pricked = 0.5; w.addShot(-1, e.x, e.y, atan2(by.y - e.y, by.x - e.x), 170, Math.round(BOSSES[e.boss!].damage * 0.7 * e.power), 0, { life: 3, look: e.boss }); }
    return 0;
  }
  if (under(w, 'ward') && hit.school === warded(w)) share *= PASSIVE.ward.share;
  if (under(w, 'link') && w.coop && w.players.every((p) => !p.active || !p.downed) && hit.school !== 'none') {
    lord.row = lord.by === by.id ? lord.row + 1 : 1;
    lord.by = by.id;
    if (lord.row > PASSIVE.link.hits) { share *= PASSIVE.link.share; if (lord.row % 8 === 0) w.events.push({ type: 'cast', x: e.x, y: e.y, enemy: e.id, name: '換人打！', colour: 0x9ad0ff, boss: true }); }
  }
  if (under(w, 'echo') && hit.school !== 'none' && ++w.ordeal.hits[by.id] >= PASSIVE.echo) {
    w.ordeal.hits[by.id] = 0;
    w.warnCircle(e, by.x, by.y, 30, 0.85, { boom: { damage: Math.round(BOSSES[e.boss!].damage * 0.8 * e.power), push: 120 } });
  }
  return share;
}
/** One blow never takes more than this. */
export const capped = (w: World, e: Enemy, damage: number) => (e.lord && under(w, 'cap') ? Math.min(damage, Math.ceil(e.baseHp * PASSIVE.cap)) : damage);

/** Counts damage that got through towards falling over and towards a part. */
export function shakeUp(w: World, e: Enemy, by: Player, damage: number, heavy: boolean, weak: boolean) {
  const { lord } = e;
  if (!lord || e.hp <= 0) return;
  if (e.open === 0 && !lord.fall) {
    lord.poise += (damage / lord.need) * (heavy ? POISE.heavy : 1) * (weak ? POISE.weak : 1) * (by.weapon === 'hammer' ? POISE.hammer * (by.build.way === 1 ? WAY.poise : 1) : 1);
    if (lord.poise >= 1) { topple(w, e); w.pressed(by); }
  }
  const side = cos(atan2(by.y - e.y, by.x - e.x) - e.dir) > 0 ? 0 : 1;
  lord.wounds[side] += damage;
  if (lord.gone[side] || lord.wounds[side] < e.baseHp * PART.share) return;
  lord.gone[side] = true;
  for (const p of w.players) if (p.active) w.feat(p, 'part');
  const part = BODY_PARTS[e.boss!][side];
  w.events.push({ type: 'twist', x: e.x, y: e.y, name: `打斷${part.name}！`, text: part.text }, { type: 'burst', x: e.x, y: e.y, r: 46 });
  e.open = Math.max(e.open, PART.open);
  w.shattered++;
  w.pressed(by);
}
function topple(w: World, e: Enemy) {
  const lord = e.lord!;
  lord.poise = 0;
  lord.fallen++;
  lord.need *= POISE.more;
  lord.fall = true;
  w.events.push({ type: 'twist', x: e.x, y: e.y, name: '破防！', text: '牠倒在地上，趁現在' }, { type: 'slam', x: e.x, y: e.y, r: 54 });
}

/** More pain for whoever is already in trouble, or far from the other one. */
export function woe(w: World, p: Player): number {
  if (w.phase !== 'fight' || !w.ordeal.passives.length || !w.lords.length) return 1;
  let more = 1;
  if (under(w, 'finish') && p.hp < w.maxHp(p) * PASSIVE.finish.below) more *= PASSIVE.finish.more;
  const mate = w.players[p.id ? 0 : 1];
  if (under(w, 'alone') && mate.active && !mate.downed && dist(p, mate) > PASSIVE.alone.far) more *= PASSIVE.alone.more;
  return more;
}

/** How much room there is left when the ring closes in. */
export function nooseOf(w: World): number | null {
  if (w.ordeal.style !== 'noose' || w.phase !== 'fight') return null;
  const e = w.lords[0];
  if (!e || e.state === 'spawn') return null;
  return w.field.r * (1 - 0.5 * Math.min(1, Math.max(0, (w.stageT - 6) / 50)));
}

export function stepOrdeal(w: World) {
  const o = w.ordeal;
  const e = w.lords[0];
  if (!e) return;
  const beat = (every: number) => Math.floor(w.phaseT / every) !== Math.floor((w.phaseT - STEP) / every);
  for (const l of w.lords) {
    const lord = l.lord;
    if (!lord) continue;
    lord.sponge = Math.max(0, lord.sponge - STEP);
    if (l.calm > 4 && lord.poise > 0) lord.poise = Math.max(0, lord.poise - (STEP * POISE.fade) / 100);
    if (under(w, 'plate') && l.shell === 0 && l.guard === 0 && (lord.plate -= STEP) <= 0) {
      l.shell = l.shellMax = Math.round(l.baseHp * PASSIVE.plate.share);
      lord.plate = PASSIVE.plate.back;
      w.events.push({ type: 'shell', x: l.x, y: l.y, r: w.radius(l), broken: false });
    }
    if (under(w, 'rest') && l.calm > PASSIVE.rest.wait && l.guard === 0 && beat(1)) w.mend(l, Math.min(l.maxHp * PASSIVE.rest.share, w.room(l)));
  }
  if (under(w, 'ward') && beat(PASSIVE.ward.every)) w.events.push({ type: 'cast', x: e.x, y: e.y, enemy: e.id, name: `結界換成擋${{ melee: '近戰', ranged: '遠攻', magic: '魔法', none: '' }[warded(w)]}`, colour: 0xa0c8ff, boss: true });
  w.players.forEach((p) => {
    const fell = p.active && p.downed;
    if (fell && !o.down[p.id] && under(w, 'night')) { w.mend(e, Math.min(e.maxHp * PASSIVE.night, w.room(e))); w.events.push({ type: 'cast', x: e.x, y: e.y, enemy: e.id, name: '收魂', colour: 0xb07aff, boss: true }); }
    o.down[p.id] = fell;
  });
  if (under(w, 'debt') && beat(PASSIVE.debt.every) && w.phaseT > 3 && e.guard === 0) for (const p of w.players) {
    if (!p.active || p.downed) continue;
    const a = w.random() * Math.PI * 2;
    const at = { x: p.x + cos(a) * 95, y: p.y + sin(a) * 95 };
    w.contain(at, 24);
    o.debts.push({ who: p.id, x: at.x, y: at.y, t: PASSIVE.debt.time });
  }
  for (const d of o.debts) {
    const p = w.players[d.who];
    d.t -= STEP;
    if (!p.active || p.downed) { d.t = -9; continue; }
    if (dist(p, d) < PASSIVE.debt.r) { d.t = -9; w.events.push({ type: 'plate', x: d.x, y: d.y }); }
    else if (d.t <= 0) { d.t = -9; w.drain(p, w.maxHp(p) * PASSIVE.debt.share); }
  }
  o.debts = o.debts.filter((d) => d.t > 0);
  const room = nooseOf(w);
  if (room !== null && beat(0.5)) for (const p of w.players) if (p.active && !p.downed && p.air === 0 && dist(p, w.field) > room) w.drain(p, w.maxHp(p) * 0.03);
  if (o.style === 'wind' && !w.drift && beat(8) && e.state !== 'spawn') {
    w.drift = { dir: Math.floor(w.random() * 8) * (Math.PI / 4), speed: 34, t: 6.5 };
    w.events.push({ type: 'cast', x: e.x, y: e.y, enemy: e.id, name: '風向變了', colour: 0xc0f0ff, boss: true });
  }
}
/** For the bar: how much of a part is left. */
export const partsOf = (e: Enemy) => (e.lord && e.boss ? BODY_PARTS[e.boss].map((p, i) => ({ name: p.name, left: e.lord!.gone[i] ? 0 : Math.max(0.05, 1 - e.lord!.wounds[i] / (e.baseHp * PART.share)) })) : []);
