import { describe, expect, it } from 'vitest';
import { ARENA, ENEMIES, LEASH, PLAYER, REST_TIME, WAVES } from '../src/data/tuning';
import { WEAPONS, type Melee } from '../src/data/weapons';
import { plainWeapon } from '../src/sim/gear';
import { idleCommand, type Command } from '../src/sim/types';
import { World } from '../src/sim/world';
import { botCommand } from './bot';

const SWORD = WEAPONS.sword as Melee;
const cmd = (c: Partial<Command> = {}): Command => ({ ...idleCommand(), ...c });
const run = (w: World, seconds: number, a: Partial<Command> = {}, b: Partial<Command> = {}) => {
  for (let i = 0; i < Math.round(seconds * 60); i++) w.step([cmd(a), cmd(b)]);
};
const started = (players: (0 | 1)[] = [0, 1], seed = 1) => {
  const w = new World(seed);
  players.forEach((p) => w.join(p));
  w.step([cmd({ confirm: players.includes(0) }), cmd({ confirm: !players.includes(0) })]);
  return w;
};
/** A fight with nothing in it, so one thing can be tested at a time. */
const emptyFight = (players: (0 | 1)[] = [0, 1]) => {
  const w = started(players);
  (w as unknown as { queue: string[] }).queue = [];
  const dummy = w.addEnemy('stump', 60, 60);
  dummy.t = 1e9;
  w.players.forEach((p) => { p.invuln = 0; });
  w.events = [];
  return w;
};

describe('joining', () => {
  it('starts only when a joined player confirms', () => {
    const w = new World();
    w.step([cmd({ confirm: true }), cmd()]);
    expect(w.phase).toBe('lobby');
    w.join(0);
    w.step([cmd({ confirm: true }), cmd()]);
    expect(w.phase).toBe('fight');
  });

  it('lets player two drop in next to player one and out again mid-fight', () => {
    const w = started([0]);
    run(w, 1);
    w.join(1);
    const [a, b] = w.players;
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(60);
    expect(b.hp).toBeCloseTo(w.maxHp(b) * PLAYER.lateJoin, 0);
    w.leave(1);
    run(w, 0.2);
    expect(w.phase).toBe('fight');
  });

  it('does not heal a player who leaves and comes back', () => {
    const w = emptyFight();
    w.players[1].hp = 20;
    w.leave(1);
    w.join(1);
    expect(w.players[1].hp).toBe(20);
  });

  it('returns to the lobby when everyone leaves', () => {
    const w = started();
    w.leave(0);
    w.leave(1);
    expect(w.phase).toBe('lobby');
  });

  it('sends more enemies against two players', () => {
    const count = (w: World) => (w as unknown as { queue: string[] }).queue.length + w.enemies.length;
    expect(count(started([0, 1]))).toBeGreaterThan(count(started([0])));
  });
});

describe('fighting', () => {
  it('hits enemies in front of the sword, not behind', () => {
    const w = emptyFight();
    const p = w.players[0];
    p.x = 400; p.y = 240;
    const front = w.addEnemy('stump', 430, 240);
    const back = w.addEnemy('stump', 368, 240);
    [front, back].forEach((e) => { e.state = 'recover'; e.t = 99; });
    run(w, 0.25, { aim: 0, attack: true });
    expect(front.hp).toBe(ENEMIES.stump.hp - SWORD.damage[0]);
    expect(back.hp).toBe(ENEMIES.stump.hp);
  });

  it('chains three swings and hits harder on the third', () => {
    const w = emptyFight();
    run(w, 1, { aim: 0, attack: true });
    const combos = w.events.filter((e) => e.type === 'swing').map((e) => (e as { combo: number }).combo);
    expect(combos.slice(0, 3)).toEqual([0, 1, 2]);
  });

  it('fires every shooting weapon at one short press, with nothing to hold', () => {
    for (const kind of ['bow', 'staff', 'frost', 'storm', 'spirit'] as const) {
      const w = emptyFight();
      const [p] = w.players;
      p.hero.gear.main = plainWeapon(kind);
      w.refresh(p);
      w.step([cmd({ aim: 0, attack: true }), cmd()]);
      run(w, 0.1, { aim: 0 });
      expect(w.shots.length, kind).toBeGreaterThan(0);
      expect(w.shots.every((s) => s.owner === 0 && s.vx > 0), kind).toBe(true);
    }
  });

  it('bends shots towards an enemy that is a little beside the aim', () => {
    const w = emptyFight();
    const [p] = w.players;
    p.x = 300; p.y = 240;
    w.selectHand(0, 1);
    const e = w.addEnemy('stump', 480, 270);
    e.state = 'recover'; e.t = 99;
    w.step([cmd({ aim: 0, attack: true }), cmd()]);
    run(w, 0.8, { aim: 0 });
    expect(e.hp).toBeLessThan(e.maxHp);
  });

  it('spends stamina and refuses to attack when it runs out', () => {
    const w = emptyFight();
    w.players[0].stamina = SWORD.cost - 1;
    run(w, 1 / 60, { attack: true });
    expect(w.players[0].swing).toBe(0);
  });

  it('lets a dodge pass through an attack that would otherwise hurt', () => {
    const strike = (dodging: boolean) => {
      const w = emptyFight();
      const p = w.players[0];
      p.x = 400; p.y = 240;
      w.shots.push({ id: 999, owner: -1, x: 430, y: 240, px: 430, py: 240, vx: -200, vy: 0, damage: 11, life: 1, pierce: 0, hits: [] });
      w.step([cmd({ dodge: dodging, mx: 1 }), cmd()]);
      run(w, 0.2);
      return p.hp;
    };
    const full = started().players[0].hp;
    expect(strike(false)).toBe(full - 11);
    expect(strike(true)).toBe(full);
  });

  it('never hurts the other player', () => {
    const w = emptyFight();
    const [a, b] = w.players;
    a.x = 400; b.x = 420; a.y = b.y = 240;
    run(w, 1, { aim: 0, attack: true });
    expect(b.hp).toBe(w.maxHp(b));
  });

  it('warns before every enemy attack lands', () => {
    for (const kind of ['moss', 'thorn', 'stump', 'horn', 'wisp'] as const) {
      const w = emptyFight([0]);
      const p = w.players[0];
      p.x = 400; p.y = 240;
      w.addEnemy(kind, 440, 240);
      let warned = 0;
      const full = p.hp;
      for (let i = 0; i < 60 * 12 && p.hp === full; i++) {
        if (w.zones.length) warned += 1 / 60;
        w.step([cmd(), cmd()]);
      }
      expect(p.hp, kind).toBeLessThan(full);
      expect(warned, kind).toBeGreaterThan(0.45);
    }
  });
});

describe('falling and reviving', () => {
  const down = (w: World, id: 0 | 1) => {
    const p = w.players[id];
    p.hp = 1;
    p.invuln = 0;
    w.shots.push({ id: 900 + id, owner: -1, x: p.x, y: p.y, px: p.x, py: p.y, vx: 0, vy: 0, damage: 5, life: 1, pierce: 0, hits: [] });
    w.step([cmd(), cmd()]);
  };

  it('keeps the fight going while one player stands', () => {
    const w = emptyFight();
    down(w, 0);
    expect(w.players[0].downed).toBe(true);
    expect(w.phase).toBe('fight');
    down(w, 1);
    expect(w.phase).toBe('lost');
  });

  it('is lost at once when playing alone', () => {
    const w = emptyFight([0]);
    down(w, 0);
    expect(w.phase).toBe('lost');
  });

  it('revives a partner who is held next to for long enough', () => {
    const w = emptyFight();
    w.players[1].x = w.players[0].x + 15;
    down(w, 0);
    run(w, PLAYER.revive.time * 0.5, {}, { interact: true });
    expect(w.players[0].downed).toBe(true);
    run(w, PLAYER.revive.time * 0.6, {}, { interact: true });
    expect(w.players[0].downed).toBe(false);
    expect(w.players[0].hp).toBeCloseTo(w.maxHp(w.players[0]) * PLAYER.revive.share, 0);
    expect(w.players[1].stats.revives).toBe(1);
  });

  it('is lost if the last standing player leaves', () => {
    const w = emptyFight();
    down(w, 0);
    w.leave(1);
    expect(w.phase).toBe('lost');
  });
});

describe('shared screen', () => {
  it('never lets players separate further than the leash', () => {
    const w = emptyFight();
    run(w, 8, { mx: -1, my: -1 }, { mx: 1, my: 1 });
    const [a, b] = w.players;
    expect(Math.abs(a.x - b.x)).toBeLessThanOrEqual(LEASH.x + 5);
    expect(Math.abs(a.y - b.y)).toBeLessThanOrEqual(LEASH.y + 5);
    run(w, 1, { mx: 1 }, { mx: -1 });
    expect(Math.abs(a.x - b.x)).toBeLessThan(LEASH.x - 100);
  });
});

describe('whole runs', () => {
  const play = (players: (0 | 1)[], seed: number) => {
    const w = started(players, seed);
    let steps = 0;
    while ((w.phase === 'fight' || w.phase === 'rest') && steps < 60 * 600) {
      w.step([botCommand(w, 0), botCommand(w, 1)]);
      w.events = [];
      steps++;
      for (const o of [...w.players, ...w.enemies]) {
        if (!Number.isFinite(o.x + o.y) || o.x < 0 || o.y < 0 || o.x > ARENA.w || o.y > ARENA.h) {
          throw new Error(`something left the arena at step ${steps}`);
        }
      }
    }
    return { phase: w.phase, wave: w.wave, seconds: Math.round(steps / 60), hp: w.players.map((p) => Math.round(p.hp)), downs: w.players.map((p) => p.stats.downs) };
  };

  it('always finishes, and can be won together and alone', { timeout: 120000 }, () => {
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
    const coop = seeds.map((s) => play([0, 1], s));
    const solo = seeds.map((s) => play([0], s));
    console.table(coop);
    console.table(solo);
    for (const r of [...coop, ...solo]) expect(['won', 'lost']).toContain(r.phase);
    expect(coop.filter((r) => r.phase === 'won').length).toBeGreaterThanOrEqual(4);
    expect(solo.filter((r) => r.phase === 'won').length).toBeGreaterThanOrEqual(2);
    expect(coop.every((r) => r.phase !== 'won' || r.wave === WAVES.length)).toBe(true);
  });

  it('gives the same result for the same seed', { timeout: 60000 }, () => {
    expect(play([0, 1], 42)).toEqual(play([0, 1], 42));
  });

  it('rests between waves', () => {
    const w = emptyFight();
    w.enemies = [];
    w.step([cmd(), cmd()]);
    expect(w.phase).toBe('rest');
    run(w, REST_TIME + 0.1);
    expect(w.wave).toBe(2);
  });
});
