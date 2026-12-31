// What the usable skills do, and the things they leave in the world.
import { atan2, cos, hypot, sin } from './exact';
import {
  BLINK, CHAIN, CRY, FIREBALL, FLOWER, LEAP, METEOR, NODE_OF, NOVA, QUAKE, RAIN, RANK_POWER, SHIELD, SNARE, SPRITE, STONE, TREANT, VOLLEY, WHIRL, WIND,
} from '../data/skills';
import { LEASH, PLAYER, STEP } from '../data/tuning';
import { hollow, type Point } from './map';
import type { Ally, Enemy, Player, School, SkillId, Spell } from './types';
import type { World } from './world';

const dist = (a: Point, b: Point) => hypot(a.x - b.x, a.y - b.y);
const angleTo = (a: Point, b: Point) => atan2(b.y - a.y, b.x - a.x);

/** Which kind of damage a skill counts as. The last two branches use whatever the player is best at. */
function schoolOf(p: Player, id: SkillId): School {
  const branch = NODE_OF[id].branch;
  return branch === 0 ? 'melee' : branch === 1 ? 'ranged' : branch === 2 ? 'magic' : bestSchool(p);
}
const bestSchool = (p: Player) => (['melee', 'ranged', 'magic'] as const).reduce((a, b) => (p.build[b] > p.build[a] ? b : a));

/** Strength from ranks: 1 for the first, more for each one after it. */
export const rankPower = (p: Player, id: SkillId) => 1 + RANK_POWER * Math.max(0, (p.hero.skills[NODE_OF[id].id] ?? 1) - 1);
export const reach = (p: Player) => 1 + p.build.area / 100;

/** Hits every enemy in a circle with a skill. */
function blast(w: World, p: Player, id: SkillId, at: Point, r: number, damage: number, heavy = true, then?: (e: Enemy) => void) {
  const school = schoolOf(p, id);
  for (const e of [...w.enemies]) {
    if (w.untouchable(e) || dist(e, at) > r + w.radius(e)) continue;
    w.strike(e, p, damage, { school, heavy, dir: angleTo(at, e), skill: true });
    if (e.hp > 0) then?.(e);
  }
  w.smash(at.x, at.y, r, p.id);
}

/** Calls up a skill. `dir` is where the player wants to go, `spot` where they aim. */
export function useSkill(w: World, p: Player, id: SkillId, dir: number, spot: Point) {
  const power = rankPower(p, id);
  const wide = reach(p);
  const hit = (damage: number) => w.scaled(p, damage * power);
  const friends = (range: number) => w.players.filter((q) => q.active && !q.downed && dist(p, q) < range);
  switch (id) {
    case 'whirl': p.whirl = WHIRL.time; break;
    case 'leap': {
      const far = Math.min(LEAP.far, dist(p, spot));
      p.air = p.airTime = LEAP.time;
      p.thrown = { vx: cos(p.facing) * far / LEAP.time, vy: sin(p.facing) * far / LEAP.time };
      p.slam = { damage: hit(LEAP.damage), r: LEAP.r * wide };
      p.invuln = Math.max(p.invuln, LEAP.time);
      break;
    }
    case 'cry': for (const q of friends(CRY.range)) q.fury = CRY.time * power; break;
    case 'volley':
      for (let i = 0; i < VOLLEY.count; i++) {
        const turn = (i / (VOLLEY.count - 1) - 0.5) * VOLLEY.spread;
        w.addShot(p.id, p.x, p.y, p.facing + turn, VOLLEY.speed, hit(VOLLEY.damage), 2, { kind: 'seed', life: 0.8, school: 'ranged', skill: true });
      }
      break;
    case 'snare': {
      const far = Math.min(SNARE.throw, dist(p, spot));
      addSpell(w, p, 'snare', p.x + cos(p.facing) * far, p.y + sin(p.facing) * far, SNARE.r * wide, SNARE.time, hit(SNARE.damage));
      break;
    }
    case 'rain': addSpell(w, p, 'rain', spot.x, spot.y, RAIN.r * wide, RAIN.time, hit(RAIN.damage)); break;
    case 'fireball':
      w.addShot(p.id, p.x, p.y, p.facing, FIREBALL.speed, hit(FIREBALL.damage), 0, { kind: 'orb', r: 6, burst: FIREBALL.burst * wide, burn: true, heavy: true, school: 'magic', skill: true, home: 2 });
      break;
    case 'nova':
      w.events.push({ type: 'ice', x: p.x, y: p.y, r: NOVA.r * wide });
      blast(w, p, id, p, NOVA.r * wide, hit(NOVA.damage), true, (e) => w.freeze(e, NOVA.hold));
      break;
    case 'chain': {
      const points: Point[] = [{ x: p.x, y: p.y - 8 }];
      const done = new Set<number>();
      let at: Point = p;
      let damage = hit(CHAIN.damage);
      for (let i = 0; i < CHAIN.jumps; i++) {
        const next = w.nearestFoe(at, i ? CHAIN.reach * wide : 240, (e) => !done.has(e.id));
        if (!next) break;
        done.add(next.id);
        points.push({ x: next.x, y: next.y - 6 });
        w.strike(next, p, damage, { school: 'magic', heavy: i === 0, dir: angleTo(at, next), skill: true });
        damage *= CHAIN.fade;
        at = { x: next.x, y: next.y };
      }
      if (points.length === 1) points.push({ x: p.x + cos(p.facing) * 90, y: p.y + sin(p.facing) * 90 });
      w.events.push({ type: 'zap', points });
      break;
    }
    case 'blink': blink(w, p, dir, BLINK.far); blast(w, p, id, p, BLINK.r * wide, hit(BLINK.damage), false); break;
    case 'meteor': addSpell(w, p, 'meteor', spot.x, spot.y, METEOR.r * wide, METEOR.wait, hit(METEOR.damage)); break;
    case 'shield':
      for (const q of friends(SHIELD.range)) { q.shield = Math.round(w.maxHp(q) * SHIELD.share * power); q.shieldT = SHIELD.time; }
      break;
    case 'stone': p.stone = STONE.time * power; break;
    case 'quake':
      w.events.push({ type: 'slam', x: p.x, y: p.y, r: QUAKE.r * wide });
      blast(w, p, id, p, QUAKE.r * wide, hit(QUAKE.damage), true, (e) => w.daze(e, QUAKE.hold));
      break;
    case 'flower': w.blooms.push({ id: w.newId(), x: p.x, y: p.y, t: 0, owner: p.id }); break;
    case 'wind': for (const q of friends(WIND.range)) q.wind = WIND.time * power; break;
    case 'treant':
      w.allies = w.allies.filter((a) => a.kind !== 'treant' || a.owner !== p.id);
      w.allies.push({ id: w.newId(), kind: 'treant', owner: p.id, x: p.x + 16, y: p.y, px: p.x + 16, py: p.y, t: TREANT.time, cool: 0.4, swing: 0, dir: 0, power });
      break;
  }
}

export function addSpell(w: World, p: Player, kind: Spell['kind'], x: number, y: number, r: number, dur: number, damage: number) {
  w.spells.push({ id: w.newId(), kind, owner: p.id, x, y, r, t: 0, dur, damage });
}

/** Jumps through space: over water and past enemies, never through walls or out of reach of the other player. */
function blink(w: World, p: Player, dir: number, far: number) {
  const mate = w.players[p.id === 0 ? 1 : 0];
  let best: Point = { x: p.x, y: p.y };
  for (let d = 6; d <= far; d += 6) {
    const x = p.x + cos(dir) * d;
    const y = p.y + sin(dir) * d;
    const near = w.map.near(x, y).filter((o) => !w.gone.has(o) && dist(o, { x, y }) < o.r + PLAYER.radius);
    if (near.some((o) => !hollow(o))) break;
    if (mate.active && (Math.abs(x - mate.x) > LEASH.x || Math.abs(y - mate.y) > LEASH.y)) break;
    if (!near.length) best = { x, y };
  }
  p.x = p.px = best.x;
  p.y = p.py = best.y;
  p.invuln = Math.max(p.invuln, 0.3);
  w.contain(p, PLAYER.radius);
}

export function stepSpells(w: World) {
  for (const s of w.spells) {
    const p = w.players[s.owner];
    w.actAs(s.owner);
    const before = s.t;
    s.t += STEP;
    const inside = () => w.enemies.filter((e) => !w.untouchable(e) && dist(e, s) < s.r + w.radius(e));
    if (s.kind === 'rain') {
      if (Math.floor(before / RAIN.every) === Math.floor(s.t / RAIN.every)) continue;
      for (const e of inside()) w.strike(e, p, s.damage, { school: 'ranged', dir: angleTo(s, e), skill: true });
      w.smash(s.x, s.y, s.r, s.owner);
    } else if (s.kind === 'snare') {
      // It needs a moment to open, and closes on the first one to walk in.
      if (s.t < 0.35 || !w.enemies.some((e) => !w.untouchable(e) && e.z === 0 && dist(e, s) < 14 + w.radius(e))) continue;
      s.t = s.dur;
      w.events.push({ type: 'burst', x: s.x, y: s.y, r: s.r });
      for (const e of inside()) {
        w.strike(e, p, s.damage, { school: 'ranged', heavy: true, dir: angleTo(e, s), skill: true });
        if (e.hp <= 0) continue;
        e.marked = 6;
        w.daze(e, SNARE.hold);
      }
    } else if (s.kind === 'meteor') {
      if (s.t < s.dur) continue;
      w.events.push({ type: 'slam', x: s.x, y: s.y, r: s.r });
      const small = s.r < 45;
      for (const e of inside()) {
        w.strike(e, p, s.damage, { school: small ? 'none' : 'magic', heavy: true, dir: angleTo(s, e), skill: true });
        if (e.hp > 0) w.ignite(e, p);
      }
      w.smash(s.x, s.y, s.r, s.owner);
    } else if (Math.floor(before / 0.3) !== Math.floor(s.t / 0.3)) {
      for (const e of inside()) { w.ignite(e, p); w.strike(e, p, s.damage, { school: 'none', dir: angleTo(s, e) }); }
    }
  }
  w.actAs(-1);
  w.spells = w.spells.filter((s) => s.t < s.dur);
}

export function stepAllies(w: World) {
  for (const p of w.players) {
    const has = w.allies.some((a) => a.kind === 'sprite' && a.owner === p.id);
    if (p.active && (p.build.perks.has('sprite') || w.guest > 0) && !has) {
      w.allies.push({ id: w.newId(), kind: 'sprite', owner: p.id, x: p.x, y: p.y, px: p.x, py: p.y, t: 1, cool: 1, swing: 0, dir: 0, power: 1 });
    }
  }
  for (const a of w.allies) {
    const p = w.players[a.owner];
    w.actAs(a.owner);
    a.px = a.x;
    a.py = a.y;
    a.cool = Math.max(0, a.cool - STEP);
    a.swing = Math.max(0, a.swing - STEP);
    if (a.kind === 'sprite') stepSprite(w, a, p);
    else stepTreant(w, a, p);
  }
  w.actAs(-1);
  w.allies = w.allies.filter((a) => a.t > 0);
}

function stepSprite(w: World, a: Ally, p: Player) {
  if (!p.active || (!p.build.perks.has('sprite') && w.guest <= 0)) { a.t = 0; return; }
  a.dir += STEP * 1.8;
  const to = { x: p.x + cos(a.dir) * 18, y: p.y - 16 + sin(a.dir * 1.6) * 5 };
  a.x += (to.x - a.x) * 0.12;
  a.y += (to.y - a.y) * 0.12;
  if (a.cool > 0 || p.downed) return;
  const foe = w.nearestFoe(p, 190);
  if (!foe) return;
  a.cool = SPRITE.every;
  w.addShot(p.id, a.x, a.y, angleTo(a, foe), 260, w.scaled(p, SPRITE.damage), 0, { kind: 'spirit', life: 1.1, home: 7, school: bestSchool(p), skill: true });
}

function stepTreant(w: World, a: Ally, p: Player) {
  a.t -= STEP;
  const foe = p.active ? w.nearestFoe(p, 260) : null;
  const goal: Point = foe ?? p;
  const near = foe ? w.radius(foe) + 14 : 34;
  const gap = dist(a, goal);
  if (gap > near) {
    a.dir = angleTo(a, goal);
    const speed = TREANT.speed * (gap > 200 ? 2 : 1);
    a.x += cos(a.dir) * speed * STEP;
    a.y += sin(a.dir) * speed * STEP;
    w.contain(a, 8, true);
  } else if (foe && a.cool === 0) {
    a.cool = TREANT.every;
    a.swing = 0.25;
    a.dir = angleTo(a, foe);
    for (const e of [...w.enemies]) {
      if (!w.untouchable(e) && dist(e, a) < w.radius(e) + 26) w.strike(e, p, w.scaled(p, TREANT.damage * a.power), { school: bestSchool(p), heavy: true, dir: angleTo(a, e), skill: true });
    }
  }
}

/** Health over time from flowers. */
export function stepBlooms(w: World) {
  for (const b of w.blooms) {
    const beat = Math.floor(b.t / FLOWER.every);
    b.t += STEP;
    if (Math.floor(b.t / FLOWER.every) === beat) continue;
    const by = w.players[b.owner];
    for (const p of w.players) {
      if (p.active && !p.downed && dist(p, b) <= FLOWER.range * reach(by)) w.heal(p, w.maxHp(p) * FLOWER.heal * rankPower(by, 'flower'));
    }
  }
  w.blooms = w.blooms.filter((b) => b.t < FLOWER.time);
}
