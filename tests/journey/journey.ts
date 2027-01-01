// Bots walk through a land, from its camp to its last boss and out of the far gate, dying and retrying like a player would.
import { expect, it } from 'vitest';
import { CHEST_REWARDS, CLEANSE, CYCLE_LEVELS, LANDS, REWARD } from '../../src/data/land';
import { newHero, rollItem } from '../../src/sim/gear';
import { openLand, type Point } from '../../src/sim/map';
import { OpenWorld, type Save } from '../../src/sim/openworld';
import { idleCommand, type Command } from '../../src/sim/types';
import { botCommand, manage } from '../bot';
import { flowTo } from '../paths';
import { handOf, notchOf } from '../../src/sim/quests';
import { CLOCK, STARFALL } from '../../src/data/land';

type Flow = ReturnType<typeof flowTo>;
const flows = new Map<string, Flow>();
/** Ways to one place are only worked out when somebody goes there. */
function way(land: number, to: Point): Flow {
  const key = `${land}:${to.x}:${to.y}`;
  let flow = flows.get(key);
  if (!flow) flows.set(key, (flow = flowTo(openLand(land).map, to)));
  return flow;
}

declare const process: { env: Record<string, string | undefined> };
/** Which playthrough to try: CYCLE=1 is the first new game plus. */
const CYCLE = Number(process.env.CYCLE ?? 0);
/** Level that players have when they first arrive in each land. */
const ARRIVE = [[1, 11, 17, 21, 25, 29, 33, 37, 40, 43], [46, 50, 54, 58, 62, 66, 70, 74, 78, 82], [86, 90, 94, 98, 102, 106, 110, 114, 118, 122]][CYCLE];
/** Chests opened in each land before moving on to its task. */
const CHESTS = 6;

/** A save like the one somebody would bring who has just cleared the lands before. */
export function arrival(land: number, seed: number): Save | null {
  if (!land && !CYCLE) return null;
  // Only the first land needs all of its roots.
  const roots = (land ? LANDS[0].sites.length + land - 1 : 0) + CYCLE * (LANDS[0].sites.length + LANDS.length - 1);
  const bonus = { hp: roots * CLEANSE.hp, stamina: 0, power: roots * CLEANSE.power, potions: 0 };
  for (let i = 0; i < (land + CYCLE * LANDS.length) * CHESTS; i++) {
    const reward = CHEST_REWARDS[i % CHEST_REWARDS.length];
    if (reward === 'potion') bonus.potions = Math.min(3, bonus.potions + 1);
    else bonus[reward] += REWARD[reward];
  }
  let n = seed;
  const random = () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646;
  const level = LANDS[land].sites[0].level - 2 + CYCLE * CYCLE_LEVELS;
  const rarity = 1 + CYCLE;
  const heroes = (['sword', 'bow'] as const).map((kind) => {
    const h = newHero();
    const main = rollItem(random, level, rarity, 'weapon', [kind]);
    Object.assign(h.gear, { main: { ...main, base: kind, kind }, off: h.gear.main, head: rollItem(random, level, rarity, 'head'), body: rollItem(random, level, rarity, 'body'), feet: rollItem(random, level, rarity, 'feet'), ring: rollItem(random, level, rarity, 'ring'), charm: rollItem(random, level, rarity, 'charm') });
    for (const item of Object.values(h.gear)) if (item) item.id = h.nextItem++;
    h.bag = [];
    return h;
  }) as Save['heroes'];
  const none = { kills: 0, damage: 0, revives: 0, downs: 0 };
  return { version: 7, wins: Object.fromEntries(CYCLE ? LANDS.flatMap((l) => l.sites.map((s) => [`${l.id}/${s.id}`, CYCLE])) : []), known: CYCLE ? LANDS.length - 1 : land, sparks: (land + CYCLE * LANDS.length) * 4, land, unlocked: land, cycle: CYCLE, lift: CYCLE * CYCLE_LEVELS, finished: false, hard: 1, places: [], bonus, time: 0, level: ARRIVE[land], xp: 0, heroes, stats: [none, { ...none }] };
}

export function journey(land: number, players: (0 | 1)[], seed: number, reaction: number, hard = 1, limit = 30) {
  const w = new OpenWorld(seed, arrival(land, seed));
  w.hard = hard;
  players.forEach((p) => w.join(p));
  let goalNow: unknown;
  const go: Command = { ...idleCommand(), confirm: true };
  w.step([go, go]);
  const lost: Record<string, number> = {};
  const took: string[] = [];
  let steps = 0;
  let from = 0;
  let where = '';
  const fights: Record<string, number> = {};
  let began = 0;
  /** Health lost to each boss, in whole bars per player, and the lowest point. */
  const pain: Record<string, [number, number]> = {};
  const before = [0, 0];
  let toMate: Flow | null = null;
  let prize: Point | null = null;
  let back: Flow | null = null;
  // Anyone who gets nowhere for a while, such as across a river from an enemy, simply walks on.
  const anchor = [{ x: 0, y: 0, t: 0 }, { x: 0, y: 0, t: 0 }];
  const march = [0, 0];
  const tries = [0, 0];
  /** When each last hurt something. Whoever keeps shooting at a rock walks around it. */
  const useful = [{ at: 0, damage: 0 }, { at: 0, damage: 0 }];
  const hunt = [0, 0];
  /** How often that went on for too long. Every other time the way is what matters, such as when they shoot from across the water. */
  const vain = [0, 0];
  /** Seconds spent fighting on the way, against bosses, riding, and knocked back to a camp. */
  const spent = { fight: 0, boss: 0, ride: 0, walk: 0 };
  const chase: [Flow | null, Flow | null] = [null, null];
  for (; steps < 60 * 60 * limit && w.phase !== 'won' && w.landIndex === land; steps++) {
    for (const e of w.events) if (e.type === 'task') took.push(`t${((steps - from) / 3600).toFixed(1)}/L${w.level}`);
    for (const e of w.events) if (e.type === 'cleanse') { took.push(`${((steps - from) / 3600).toFixed(1)}/L${w.level}`); from = steps; }
    w.events.length = 0;
    if (w.phase === 'lost') {
      if (w.phaseT < 1e-9) lost[where] = (lost[where] ?? 0) + 1;
      w.step([go, go]);
      continue;
    }
    const boss = w.enemies.find((e) => e.boss);
    if (!boss) began = steps;
    else fights[boss.boss!] = Math.round((steps - began) / 60);
    where = boss ? `${boss.boss}${boss.stage}` : w.trial ? w.trial.name : `land${w.landIndex}`;
    // Somebody who has fallen into a corner without a way out uses the map, like a player would.
    if (steps % 600 === 0 && Math.max(...tries) >= 6 && w.home()) tries.fill(0);
    if (steps % 120 === 0) players.forEach((id) => manage(w, id));
    const lead = w.players.find((p) => p.active && !p.downed)!;
    // Nowhere left to go: the last root is healed and everybody dances.
    if (w.phase === 'explore' && !w.goal) { w.step([idleCommand(), idleCommand()]); continue; }
    let goal: Point = lead;
    if (w.phase === 'explore') {
      const next = w.goal!;
      goal = next;
      const { shrines } = w.land;
      const close = shrines.map((s, i) => ({ i, d: Math.hypot(s.x - next.x, s.y - next.y) })).sort((a, b) => a.d - b.d)[0].i;
      const open = w.land.chests.slice(0, w.plan.counts.chests).filter((_, i) => !w.chests[i]);
      if (next.act === 'gate') goal = { x: next.x, y: next.y + 30 };
      else if (next.act === 'fight' && !w.shrines[close]) goal = { x: shrines[close].x, y: shrines[close].y + 34 };
      else if (w.chests.filter(Boolean).length < CHESTS && open.length && !w.quest.carry) {
        // Stays with one chest, or two at the same distance would be swapped for ever.
        if (!prize || !open.includes(prize)) prize = open.reduce((a, b) => (Math.hypot(a.x - lead.x, a.y - lead.y) < Math.hypot(b.x - lead.x, b.y - lead.y) ? a : b));
        goal = prize;
      }
      // The hare moves; its place on the map does not.
      else if (next.act === 'catch') goal = w.land.tasks[w.quest.sky >= 0 ? w.quest.sky : w.tasks.indexOf(false)];
      else if (next.act !== 'fight') goal = w.land.tasks.concat(w.land.home, w.quest.lights).find((t) => Math.hypot(t.x - next.x, t.y - next.y) < 1) ?? next;
    }
    goalNow = [goal.x, goal.y, tries, march.map((m) => m - steps), hunt.map((m) => m - steps)];
    let flow = w.phase === 'explore' ? way(w.landIndex, goal) : null;
    // Pulling in two directions leads nowhere: every other try, the first player goes back to the second.
    if (players.length > 1 && flow && march[0] > steps && tries[0] % 2) {
      if (!back || steps % 240 === 0) back = flowTo(w.map, w.players[1], Infinity);
      flow = back;
    } else back = null;
    // The second player finds a way to the first, so the pair never splits around a lake.
    if (players.length > 1 && w.phase === 'explore' && steps % 30 === 0) toMate = flowTo(w.map, w.players[0], march[1] > steps || steps % 300 === 0 ? Infinity : 90);
    if (w.phase === 'explore') players.forEach((id) => {
      const p = w.players[id];
      const a = anchor[id];
      const u = useful[id];
      const { damage } = p.stats;
      const busy = w.enemies.some((e) => e.awake && Math.hypot(e.x - p.x, e.y - p.y) < 420);
      if (damage !== u.damage || !busy) Object.assign(u, { at: steps, damage });
      else if (steps - u.at > 60 * 15) { u.at = steps; if (vain[id]++ % 2) march[id] = steps + 60 * 25; else hunt[id] = steps + 60 * 10; }
      if (Math.hypot(p.x - a.x, p.y - a.y) > 60 || p.downed) Object.assign(a, { x: p.x, y: p.y, t: steps });
      else if (steps - a.t > 60 * 7) { tries[id]++; a.t = steps; for (const q of players) march[q] = steps + 60 * Math.min(30, 6 * tries[id]); }
    });
    const cmds = ([0, 1] as const).map((id) => {
      const p = w.players[id];
      const c = botCommand(w, id, reaction);
      const marching = march[id] > steps;
      if (!p.active || p.downed || w.phase !== 'explore' || (!marching && hunt[id] <= steps && (c.attack || c.mx || c.my || c.interact))) return c;
      // Nobody runs in circles with one point of health for ever: at some point it is all or nothing.
      if (hunt[id] > steps) {
        const prey = w.enemies.filter((e) => e.awake && !e.hidden).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
        const turn = prey && (chase[id] = !chase[id] || steps % 60 === 0 ? flowTo(w.map, prey, Infinity) : chase[id])!.next(p.x, p.y);
        if (prey && turn !== null && turn !== undefined) {
          c.mx = Math.cos(turn);
          c.my = Math.sin(turn);
          if (Math.hypot(prey.x - p.x, prey.y - p.y) < 45) { c.aim = Math.atan2(prey.y - p.y, prey.x - p.x); c.attack = steps % 12 < 3; }
          return c;
        }
      }
      const mate = w.players[id === 0 ? 1 : 0];
      const apart = mate.active ? Math.hypot(mate.x - p.x, mate.y - p.y) : 0;
      if (id === 0 && apart > 140 && !marching) return c;
      const head = (turn: number | null | undefined) => { if (turn !== null && turn !== undefined) { c.mx = Math.cos(turn); c.my = Math.sin(turn); } };
      if (id === 1 && mate.active) {
        if (apart >= 40) head(toMate?.next(p.x, p.y));
        return c;
      }
      const thing = w.thing(p);
      const mark = w.goal!;
      if (w.plan.quest.kind === 'stars' && w.quest.sky < 0 && thing?.kind === 'task') { c.interact = steps % 20 === 0; return c; }
      // A clock wants to be stopped at the right moment, and stars want to be caught.
      if (w.plan.quest.kind === 'clocks' && thing?.kind === 'task') {
        const off = handOf(w, thing.index) - notchOf(w, thing.index);
        c.interact = Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < CLOCK.near * 0.8;
        return c;
      }
      if (w.quest.sky >= 0 && Math.hypot(w.land.tasks[w.quest.sky].x - p.x, w.land.tasks[w.quest.sky].y - p.y) < STARFALL.leave - 40) {
        const star = w.quest.falls.filter((f) => f.good).sort((a, b) => b.t - a.t)[0] ?? w.land.tasks[w.quest.sky];
        if (Math.hypot(star.x - p.x, star.y - p.y) > 8) head(Math.atan2(star.y - p.y, star.x - p.x));
        return c;
      }
      c.interact = steps % 20 === 0 && ((thing?.kind === 'gate' && mark.act === 'gate') || (thing?.kind === 'task' && (mark.act !== 'touch' || (!mark.hint && Math.hypot(mark.x - thing.x, mark.y - thing.y) < 1))));
      // Whoever has found a mount uses it on the road.
      if (!p.riding && steps % 40 === 0 && w.canRide(p) && !w.enemies.some((e) => e.awake && Math.hypot(e.x - p.x, e.y - p.y) < 300)) c.ride = true;
      const turn = flow!.next(p.x, p.y);
      // Wedged between a wall and some crates: tries every side in turn.
      head(turn ?? Math.atan2(goal.y - p.y, goal.x - p.x) + (tries[id] % 4) * (Math.PI / 2));
      // Shut in by a crate or a narrow gap: hit it, or hop across.
      if (turn === null || marching) { c.aim = Math.atan2(c.my, c.mx); c.attack = steps % 50 < 3; c.jump = turn === null && steps % 90 === 0; }
      return c;
    }) as [Command, Command];
    players.forEach((id) => { before[id] = w.players[id].hp; });
    spent[boss ? 'boss' : w.enemies.some((e) => e.awake && Math.hypot(e.x - lead.x, e.y - lead.y) < 300) ? 'fight' : lead.riding ? 'ride' : 'walk'] += 1 / 3600;
    w.step(cmds);
    if (boss) players.forEach((id) => {
      const p = w.players[id];
      const row = (pain[boss.boss!] ??= [0, 1]);
      row[0] += Math.max(0, before[id] - p.hp) / w.maxHp(p) / players.length;
      row[1] = Math.min(row[1], p.hp / w.maxHp(p));
    });
  }
  const won = w.phase === 'won' || w.landIndex === land + 1;
  return {
    spent: Object.entries(spent).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', '), won, minutes: +(steps / 3600).toFixed(1), level: w.level, hp: Math.max(...players.map((id) => w.maxHp(w.players[id]))), lost: JSON.stringify(lost).replace(/"/g, ''), took: took.join(' '), fights: Object.entries(fights).map(([k, v]) => `${k}:${v}s/-${(pain[k]?.[0] ?? 0).toFixed(1)}/${Math.round((pain[k]?.[1] ?? 0) * 100)}%`).join(' '),
    stuckAt: won ? '' : JSON.stringify([w.landIndex, w.players.map((p) => [p.x, p.y, p.hp, p.stamina].map(Math.round)), w.enemies.filter((e) => e.awake).map((e) => [e.boss ?? e.kind, e.state, Math.round(e.x), Math.round(e.y), e.hp]).slice(0, 5), w.phase, w.goal, goalNow, w.players[0].stats.damage]),
  };
}

export function checkLand(land: number, skill: 'careful' | 'average') {
  // The first land has four roots that all have to be healed, and in the last one every light is carried a long way.
  const limit = land === 0 || land === 6 || land > 8 ? 42 : 32;
  it.each([['sword', [0]], ['bow', [1]], ['together', [0, 1]]] as [string, (0 | 1)[]][])(`${LANDS[land].name}, ${skill}: %s gets through`, { timeout: 200000 }, (name, players) => {
    const row = journey(land, players, 31, skill === 'careful' ? 0.25 : 0.4, 1, limit);
    console.log(`#${CYCLE ? `+${CYCLE} ` : ''}${land} ${skill} ${name}: ${row.won ? 'ok' : 'STUCK'} ${row.minutes}min L${row.level} hp${row.hp} lost${row.lost} took ${row.took} spent[${row.spent}] fights[${row.fights}] ${row.stuckAt}`);
    expect(row.won, row.stuckAt).toBe(true);
  });
}
