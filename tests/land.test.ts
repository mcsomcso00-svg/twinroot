import { describe, expect, it } from 'vitest';
import { BOSSES } from '../src/data/bosses';
import { CYCLE_LEVELS, LANDS, REWARD, RING } from '../src/data/land';
import { BIOMES, openLand } from '../src/sim/map';
import { OpenWorld, readSave } from '../src/sim/openworld';
import { idleCommand, type Command } from '../src/sim/types';
import { flowTo } from './paths';

const land = openLand(0);
const [forest] = LANDS;
const go = { ...idleCommand(), confirm: true };
const fresh = () => {
  const w = new OpenWorld(1);
  w.join(0);
  w.join(1);
  w.step([go, go]);
  return w;
};
const steps = (w: OpenWorld, n: number, c: Partial<Command> = {}) => { for (let i = 0; i < n; i++) w.step([{ ...idleCommand(), ...c }, { ...idleCommand(), ...c }]); };
const put = (w: OpenWorld, x: number, y: number) => w.players.forEach((p, i) => { p.x = p.px = x + i * 16; p.y = p.py = y; });
/** Skips every enemy until the current fight is over. */
const winFight = (w: OpenWorld) => {
  for (let i = 0; i < 60 * 140 && (w.trial || w.party); i++) {
    for (const p of w.players) p.hp = w.maxHp(p);
    for (const e of w.enemies) if (e.state !== 'spawn') e.hp = 0;
    steps(w, 1);
  }
};

describe.each(LANDS.map((plan, index) => ({ plan, index, name: plan.name })))('$name', ({ plan, index }) => {
  const l = openLand(index);
  it('can be walked from the camp to every place that matters', () => {
    const flow = flowTo(l.map, l.map.start);
    const below = (p: { x: number; y: number }) => ({ x: p.x, y: p.y + 30 });
    const places = [...plan.shrines.map(below), ...plan.altars.map(below), ...plan.gates.map(below), below(plan.merchant), ...plan.sites, ...l.chests.slice(0, plan.counts.chests), ...l.packs, ...l.vaults.flatMap((v) => v.plates)];
    for (const p of places) expect(flow.reach(p.x, p.y), `${p.x},${p.y}`).toBe(true);
  });

  it('is full of things', () => {
    expect(l.chests).toHaveLength(plan.counts.chests + plan.counts.vaults);
    expect(l.packs.length).toBeGreaterThan(25);
    expect(l.traps.length + l.springs.length + l.props.length).toBeGreaterThan(40);
    expect(l.map.decor.length).toBeGreaterThan(500);
    for (const hunt of plan.counts.hunts) expect(l.packs.some((p) => p.hunt === hunt), hunt).toBe(true);
  });
});

it('uses every region and every boss somewhere', () => {
  for (const b of BIOMES) expect(LANDS.some((l) => l.biomes[b]), b).toBe(true);
  const met = LANDS.flatMap((l) => l.sites.flatMap((s) => s.waves.flatMap((w) => w.bosses ?? [])));
  expect(new Set(met)).toEqual(new Set(Object.keys(BOSSES)));
});

describe('exploring', () => {
  it('starts in the camp with nothing attacking', () => {
    const w = fresh();
    expect(w.phase).toBe('explore');
    steps(w, 60 * 20);
    expect(w.players[0].hp).toBe(w.maxHp(w.players[0]));
  });

  it('brings packs in near the players and removes them again', () => {
    const w = fresh();
    const spot = land.packs[0];
    put(w, spot.x + 300, spot.y);
    steps(w, 2);
    expect(w.enemies.some((e) => e.pack === 0)).toBe(true);
    put(w, spot.x + (spot.x > 1900 ? -1400 : 1400), spot.y);
    steps(w, 2);
    expect(w.enemies.some((e) => e.pack === 0)).toBe(false);
  });

  it('gives a shared upgrade once per chest', () => {
    const w = fresh();
    put(w, land.chests[0].x, land.chests[0].y);
    steps(w, 5);
    expect(w.chests[0]).toBe(true);
    expect(w.bonus.hp).toBe(REWARD.hp);
  });

  it('opens a vault when both stone plates are held down', () => {
    const w = fresh();
    const [v] = land.vaults;
    w.enemies = [];
    w.players.forEach((p, i) => { p.x = p.px = v.plates[i].x; p.y = p.py = v.plates[i].y; });
    steps(w, 1);
    expect(w.gone.has(v.gate[0])).toBe(true);
    expect(w.events.some((e) => e.type === 'vault')).toBe(true);
  });

  it('breaks crates and lets bombs hurt enemies', () => {
    const w = fresh();
    const index = land.props.findIndex((p) => p.kind === 'pot');
    const pot = land.props[index];
    put(w, pot.x - 26, pot.y);
    w.step([{ ...idleCommand(), attack: true, aim: 0 }, idleCommand()]);
    steps(w, 30);
    expect(w.broken.has(index)).toBe(true);
  });

  it('lets enemies that cannot reach anyone give up, so a shrine nearby works', () => {
    const w = fresh();
    const i = land.packs.findIndex((p) => p.kinds.length > 1);
    const spot = land.packs[i];
    put(w, spot.x + 100, spot.y);
    steps(w, 3);
    const pack = w.enemies.filter((e) => e.pack === i);
    expect(pack.length).toBeGreaterThan(1);
    expect(pack.every((e) => e.awake)).toBe(true);
    for (let n = 0; n < 60 * 8; n++) {
      // Held in place, as a river would.
      for (const e of pack) { e.x = spot.x; e.y = spot.y; e.state = 'move'; }
      for (const p of w.players) p.hp = w.maxHp(p);
      put(w, spot.x + 180, spot.y);
      steps(w, 1);
    }
    expect(pack.every((e) => !e.awake)).toBe(true);
  });

  it('returns to the last shrine after losing, keeping progress', () => {
    const w = fresh();
    const shrine = forest.shrines[2];
    put(w, shrine.x, shrine.y + 30);
    steps(w, 2);
    expect(w.respawn).toBe(2);
    w.players.forEach((p) => { p.downed = true; p.hp = 0; });
    w.leave(1);
    expect(w.phase).toBe('lost');
    steps(w, 70);
    w.step([go, idleCommand()]);
    expect(w.phase).toBe('explore');
    expect(Math.hypot(w.players[0].x - shrine.x, w.players[0].y - shrine.y)).toBeLessThan(70);
    expect(w.players[0].hp).toBe(w.maxHp(w.players[0]));
  });
});

describe('jumping', () => {
  it('clears a shockwave that hits anyone who stands still', () => {
    const run = (jump: boolean) => {
      const w = fresh();
      const [p] = w.players;
      // Away from the shrine, which heals.
      put(w, land.map.start.x + 130, land.map.start.y + 40);
      steps(w, 70);
      const e = w.addBoss('mire', 1, p.x - 120, p.y);
      // The owner is still rising from the ground, so only the ring can hurt.
      // Its openings point elsewhere.
      w.addRing(e, e.x, e.y, 200, 10, 200, undefined, Math.PI / 3);
      for (let i = 0; i < 90; i++) w.step([{ ...idleCommand(), jump: jump && w.rings.some((r) => p.x - r.x - r.r < 25) }, idleCommand()]);
      return w.maxHp(p) - p.hp;
    };
    expect(run(false)).toBeGreaterThan(0);
    expect(run(true)).toBe(0);
  });

  it('that ends in water costs some life and puts the player back', () => {
    const w = fresh();
    const water = land.map.obstacles.find((o) => o.kind === 'water' && o.r > 40)!;
    const [p] = w.players;
    put(w, land.map.start.x + 130, land.map.start.y + 40);
    const safe = { x: p.x, y: p.y };
    steps(w, 1);
    p.air = p.airTime = 1 / 60;
    p.x = water.x;
    p.y = water.y;
    steps(w, 3);
    expect(p.hp).toBeLessThan(w.maxHp(p));
    expect(Math.hypot(p.x - safe.x, p.y - safe.y)).toBeLessThan(5);
  });
});

describe('roots', () => {
  it('points beginners to the easiest one, or to one close by', () => {
    const w = fresh();
    expect(w.goal?.name).toBe(forest.sites[0].name);
    put(w, forest.sites[2].x - 400, forest.sites[2].y);
    expect(w.goal?.index).toBe(2);
  });

  it('wait for both players, then close the ring', () => {
    const w = fresh();
    const s = forest.sites[0];
    w.players[0].x = s.x + 60; w.players[0].y = s.y;
    w.players[1].x = s.x + 330; w.players[1].y = s.y;
    steps(w, 2);
    expect(w.phase).toBe('explore');
    put(w, s.x + 60, s.y);
    steps(w, 2);
    expect(w.phase).toBe('fight');
    steps(w, 300, { mx: 1 });
    expect(Math.hypot(w.players[0].x - s.x, w.players[0].y - s.y)).toBeLessThanOrEqual(RING.site);
  });

  it('keep the last one closed until the others are cleansed', () => {
    const w = fresh();
    const last = forest.sites.length - 1;
    expect(w.open(last)).toBe(false);
    w.sites = [true, true, true, false];
    expect(w.open(last)).toBe(true);
  });
});

describe('the way through', () => {
  it('stays shut until every root of the land is cleansed, then leads on and back', () => {
    const w = fresh();
    const [gate] = forest.gates;
    put(w, gate.x, gate.y + 30);
    steps(w, 1);
    w.enemies = [];
    steps(w, 1, { interact: true });
    expect(w.landIndex).toBe(0);
    w.sites = w.sites.map(() => true);
    steps(w, 1);
    w.enemies = [];
    steps(w, 1, { interact: true });
    steps(w, 30);
    expect(w.landIndex).toBe(1);
    w.travel(0);
    expect(w.landIndex).toBe(0);
    expect(w.cleansed).toBe(forest.sites.length);
  });

  it('ends with the last boss, shows the score, and can start again harder', () => {
    const w = fresh();
    w.unlocked = LANDS.length - 1;
    w.travel(LANDS.length - 1);
    w.sites = w.sites.map((_, i) => i < w.sites.length - 1);
    w.tasks.fill(true);
    const s = w.plan.sites[w.sites.length - 1];
    put(w, s.x + 60, s.y);
    steps(w, 2);
    expect(w.phase).toBe('fight');
    winFight(w);
    expect(w.phase).toBe('won');
    expect(w.finished).toBe(true);
    expect(w.tally().sites).toBe(w.sites.length);

    const { level } = w;
    const { gear } = w.players[0].hero;
    w.newCycle();
    expect([w.phase, w.landIndex, w.cycle, w.finished, w.cleansed]).toEqual(['explore', 0, 1, false, 0]);
    expect(w.level).toBe(level);
    expect(w.players[0].hero.gear).toEqual(gear);
    put(w, land.packs[0].x + 300, land.packs[0].y);
    steps(w, 2);
    const foe = w.enemies.find((e) => e.pack === 0)!;
    expect(foe.level).toBe(land.packs[0].level + CYCLE_LEVELS);
  });
});

describe('saving', () => {
  it('restores progress in every land', () => {
    const w = fresh();
    put(w, land.chests[0].x, land.chests[0].y);
    steps(w, 5);
    w.sites[1] = true;
    w.travel(1);
    w.hard = 2;
    const copy = new OpenWorld(1, readSave(JSON.parse(JSON.stringify(w.save()))));
    expect(copy.save()).toEqual(w.save());
    expect(copy.players[0].hp).toBe(copy.maxHp(copy.players[0]));
    copy.travel(0);
    expect(copy.chests[0]).toBe(true);
    expect(copy.sites[1]).toBe(true);
  });

  it('brings heroes over from the first version of the land', () => {
    const { heroes } = fresh().save();
    heroes[0].essence = 77;
    const save = readSave({ version: 2, shrines: [], chests: [], sites: [true, true, true, true], explored: [], time: 500, level: 14, xp: 3, heroes })!;
    const w = new OpenWorld(1, save);
    expect([w.level, w.landIndex, w.unlocked, w.cleansed]).toEqual([14, 0, 1, 0]);
    expect(w.players[0].hero.essence).toBe(77);
    expect(w.gateOpen(0)).toBe(true);
    expect(readSave({ version: 9 })).toBeNull();
  });
});
