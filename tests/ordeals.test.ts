import { describe, expect, it } from 'vitest';
import { BOSSES } from '../src/data/bosses';
import { BODY_PARTS, PASSIVE, PASSIVES, passivesOf, SIGN, STYLES, styleOf, type PassiveId, type StyleId } from '../src/data/ordeals';
import { newOrdeal } from '../src/sim/ordeal';
import { SIGNATURES } from '../src/sim/signatures';
import { idleCommand, type BossId, type Command, type Enemy, type Player } from '../src/sim/types';
import { World } from '../src/sim/world';

const IDS = Object.keys(BOSSES) as BossId[];
const idle = () => [idleCommand(), idleCommand()] as [Command, Command];
const go = () => { const c = idle(); c[0].confirm = true; return c; };

function meet(id: BossId, two = false, seed = 5) {
  const w = new World(seed);
  w.join(0);
  if (two) w.join(1);
  w.step(go());
  w.enemies = [];
  (w as unknown as { queue: unknown[] }).queue = [];
  const e = w.addBoss(id, 5, w.map.w / 2, w.map.h / 2 - 90);
  const heal = () => { for (const p of w.players) if (p.active) { p.hp = w.maxHp(p); p.downed = false; } };
  const step = (c = idle()) => { heal(); w.step(c); };
  for (let i = 0; i < 160; i++) step();
  w.events.length = 0;
  return { w, e, step };
}
const hit = (w: World, e: Enemy, by: Player, damage: number, more = {}) => w.strike(e, by, damage, { school: 'melee', dir: 0, sure: false, ...more });

describe('signatures', () => {
  it('every boss has one, with a name of its own and a way out', () => {
    expect(new Set(IDS.map((id) => SIGN[id].name)).size).toBe(IDS.length);
    for (const id of IDS) { expect(SIGNATURES[id], id).toBeTypeOf('function'); expect(SIGN[id].text.length, id).toBeGreaterThan(8); }
  });

  it.each(IDS)('%s uses its own one within a minute, and it ends', (id) => {
    const { w, e, step } = meet(id);
    let used = 0;
    for (let i = 0; i < 60 * 60 && used < 2; i++) {
      step();
      for (const v of w.events) if (v.type === 'cast' && v.name === SIGN[id].name) used++;
      w.events.length = 0;
      for (const o of [...w.players, ...w.enemies]) expect(Number.isFinite(o.x + o.y)).toBe(true);
    }
    expect(used).toBeGreaterThan(1);
    expect(e.hp).toBeGreaterThan(0);
  });

  it.each(IDS)('%s runs the same way twice', (id) => {
    const run = () => { const { w, e, step } = meet(id, true, 9); for (let i = 0; i < 1800; i++) { const c = idle(); c[0].mx = i % 120 < 60 ? 1 : -1; c[1].my = i % 90 < 45 ? 1 : -1; c[0].attack = i % 9 < 4; step(c); } return [e.x, e.y, e.hp, w.players[0].x, w.players[1].y, w.random()]; };
    expect(run()).toEqual(run());
  });
});

describe('falling over and breaking', () => {
  it('a boss falls over after enough damage, lies open, and gets up', () => {
    const { w, e, step } = meet('stump');
    let fell = 0;
    for (let i = 0; i < 900 && !fell; i++) { step(); if (i % 12 === 0 && e.guard === 0) hit(w, e, w.players[0], e.maxHp * 0.012); if (w.events.some((v) => v.type === 'twist' && v.name === '破防！')) fell = i; w.events.length = 0; }
    expect(fell).toBeGreaterThan(20);
    step();
    expect(e.open).toBeGreaterThan(3);
    const at = [e.x, e.y];
    for (let i = 0; i < 120; i++) step();
    expect(Math.hypot(e.x - at[0], e.y - at[1])).toBeLessThan(3);
    for (let i = 0; i < 240; i++) step();
    expect(e.furious).toBe(false);
  });

  it('breaks the side that is hit, and never uses those moves again', () => {
    for (const id of IDS) for (const part of BODY_PARTS[id]) {
      const known = BOSSES[id].stages.flatMap((s) => s.moves.flatMap((m) => [m.do, ...(m.with ?? []).map((o) => o.do)]));
      expect(part.stops.some((m) => known.includes(m)), `${id} ${part.name}`).toBe(true);
    }
    const { w, e } = meet('mire');
    const p = w.players[0];
    for (let i = 0; i < 60 && !e.lord!.gone[1]; i++) { e.guard = 0; e.shell = 0; e.dir = Math.atan2(e.y - p.y, e.x - p.x); hit(w, e, p, e.maxHp * 0.01); }
    expect(e.lord!.gone).toEqual([false, true]);
  });
});

describe('passives', () => {
  const under = (id: PassiveId, two = false) => { const m = meet('crown', two); m.w.ordeal = newOrdeal([id]); m.w.stageT = 0; return m; };
  const loss = (w: World, e: Enemy, by: Player, more = {}) => { e.guard = e.open = e.shell = 0; const before = e.hp; hit(w, e, by, 40, more); return before - e.hp; };

  it('grow with the difficulty and add one for two', () => {
    for (const key of ['0:1', '3:2', '9:3']) {
      expect([0, 1, 2, 3].map((n) => passivesOf(key, n, false).length)).toEqual([0, 1, 2, 3]);
      const both = passivesOf(key, 2, true);
      expect([both.length, both.filter((id) => PASSIVES[id].two).length]).toEqual([3, 1]);
      expect(passivesOf(key, 3, false).some((id) => PASSIVES[id].two)).toBe(false);
    }
  });
  it('the ward holds off one kind of damage at a time', () => {
    const { w, e } = under('ward');
    const p = w.players[0];
    p.build.crit = -100;
    w.phaseT = 1;
    const [a, b] = [loss(w, e, p, { school: 'melee' }), loss(w, e, p, { school: 'ranged' })];
    expect(a).toBeLessThan(b * 0.8);
    w.phaseT = PASSIVE.ward.every + 1;
    expect(loss(w, e, p, { school: 'melee' })).toBeGreaterThan(a);
  });
  it('armour comes back after a while', () => {
    const { w, e, step } = under('plate');
    for (let i = 0; i < 400 && !e.shell; i++) step();
    expect(e.shell).toBeGreaterThan(0);
    e.shell = 0;
    for (let i = 0; i < 60 * 10; i++) { step(); w.seal = null; }
    expect(e.lord!.plate).toBeGreaterThan(0);
  });
  it('a skill used three times in a row is sent back', () => {
    const { w, e } = under('copy');
    w.ordeal.casts[0] = { id: 'whirl', n: 3 };
    expect(loss(w, e, w.players[0], { skill: true })).toBe(0);
    w.ordeal.casts[0] = { id: 'nova', n: 1 };
    expect(loss(w, e, w.players[0], { skill: true })).toBeGreaterThan(0);
  });
  it('a debt costs health unless it is stepped on', () => {
    const { w, step } = under('debt');
    for (let i = 0; i < 60 * 31 && !w.ordeal.debts.length; i++) step();
    expect(w.ordeal.debts.length).toBe(1);
    Object.assign(w.players[0], { x: w.ordeal.debts[0].x, y: w.ordeal.debts[0].y });
    step();
    expect(w.ordeal.debts.length).toBe(0);
  });
  it('two players have to take turns', () => {
    const { w, e } = under('link', true);
    const [a, b] = w.players;
    a.build.crit = b.build.crit = -100;
    const first = loss(w, e, a);
    for (let i = 0; i < 20; i++) loss(w, e, a);
    expect(loss(w, e, a)).toBeLessThan(first * 0.75);
    loss(w, e, b);
    expect(loss(w, e, a)).toBeGreaterThan(first * 0.75);
  });
  it('a boss that swallows blows gives them back', () => {
    const { w, e } = under('rest');
    e.lord!.sponge = 2;
    expect(loss(w, e, w.players[0])).toBe(0);
    expect(e.lord!.soaked).toBe(1);
  });
});

describe('being swallowed', () => {
  it('ends by hitting wildly, or sooner with help', () => {
    const run = (mash: boolean, help: boolean) => {
      const { w, e, step } = meet('mire', true);
      const p = w.players[0];
      w.hold(p, e, 10, 4, 10);
      let t = 0;
      while (p.held && t < 400) { const c = idle(); c[0].attack = mash && t % 12 < 6; step(c); if (help && t % 15 === 0) { e.guard = 0; hit(w, e, w.players[1], 5); } t++; }
      return t;
    };
    const [alone, mash, help] = [run(false, false), run(true, false), run(true, true)];
    expect(alone).toBeGreaterThan(230);
    expect(mash).toBeLessThan(alone);
    expect(help).toBeLessThan(mash);
  });
});

describe('fighting again', () => {
  it('eight fights in a row are all different', () => {
    for (const key of ['0:0', '4:1', '9:3']) {
      expect(styleOf(key, 0)).toBe(null);
      expect(new Set([1, 2, 3, 4, 5, 6, 7, 8].map((n) => styleOf(key, n))).size).toBe(8);
    }
  });
  it.each(Object.keys(STYLES) as StyleId[])('%s works with every boss', (style) => {
    for (const id of IDS) {
      const { w, e, step } = meet(id);
      w.ordeal = newOrdeal([], style);
      for (let i = 0; i < 60 * 25; i++) { step(); w.events.length = 0; if (e.guard === 0 && i % 60 === 0) hit(w, e, w.players[0], e.maxHp * 0.02); }
      expect(w.enemies.length, id).toBeLessThan(30);
      expect(Number.isFinite(e.x), id).toBe(true);
    }
  });
});
