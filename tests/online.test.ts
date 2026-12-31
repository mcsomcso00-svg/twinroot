import { describe, expect, it } from 'vitest';
import { STEP } from '../src/data/tuning';
import { fingerprint, Lockstep, pack, unpack, type Message } from '../src/net/lockstep';
import { OpenWorld } from '../src/sim/openworld';
import { idleCommand, type Command } from '../src/sim/types';
import { botCommand } from './bot';
import { arrival } from './journey/journey';

/** Two devices with a slow, uneven line between them. */
function pair(land = 0, lag = 0.07) {
  let time = 0;
  const line: { at: number; to: 0 | 1; text: string }[] = [];
  const last = [0, 0];
  const starts = [0, 0];
  const apart = [0, 0];
  // The guest was in the middle of something else.
  const worlds = [new OpenWorld(5, arrival(land, 5)), new OpenWorld(99, arrival(1, 7))];
  worlds[1].join(0);
  for (let i = 0; i < 300; i++) worlds[1].step([{ ...idleCommand(), mx: 1, confirm: true }, idleCommand()]);
  let wobble = 0;
  const sides = ([0, 1] as const).map((me) => new Lockstep(worlds[me], me, (m: Message) => {
    wobble = (wobble * 7 + 3) % 11;
    // Messages arrive late but in order.
    const at = Math.max(last[me], time + lag + wobble * 0.004);
    last[me] = at;
    line.push({ at, to: me ? 0 : 1, text: JSON.stringify(m) });
  }, { now: () => time * 1000, seed: () => 1234, started: () => { starts[me]++; }, apart: () => { apart[me]++; } }));
  const run = (seconds: number, ask: (me: 0 | 1) => Command, rate: [number, number] = [60, 60]) => {
    const next = [time, time];
    for (const end = time + seconds; time < end; time += 1 / 240) {
      for (let i = 0; i < line.length; i++) if (line[i].at <= time) { const [m] = line.splice(i--, 1); sides[m.to].receive(JSON.parse(m.text) as Message); }
      for (const me of [0, 1] as const) if (time >= next[me]) {
        next[me] += 1 / rate[me];
        sides[me].frame(1 / rate[me], () => ask(me), () => {});
        worlds[me].events.length = 0;
      }
    }
  };
  return { sides, worlds, run, starts, apart };
}

describe('playing on two devices', () => {
  it('keeps commands the same after sending', () => {
    const c: Command = { ...idleCommand(), mx: 0.7071, my: -1, aim: -3.14159, attack: true, ult: true, lock: true };
    const once = unpack(pack(c));
    expect(once).toEqual({ ...c, mx: 45 / 64, aim: -3.142 });
    expect(unpack(JSON.parse(JSON.stringify(pack(once))))).toEqual(once);
    expect(unpack('nonsense')).toEqual(idleCommand());
    expect(unpack([1e99, Number.NaN, 'x', {}]).mx).toBe(1);
  });

  it.each([[0, [60, 60]], [3, [60, 30]], [6, [144, 60]]] as [number, [number, number]][])('gives both the same world in land %i', { timeout: 60000 }, (land, rate) => {
    const { sides, worlds, run, starts, apart } = pair(land);
    sides[0].start();
    run(40, (me) => botCommand(worlds[me], me, 0.4), rate);
    expect(starts).toEqual([1, 1]);
    expect(apart).toEqual([0, 0]);
    expect(sides[0].tick).toBeGreaterThan(60 * 37);
    expect(Math.abs(sides[0].tick - sides[1].tick)).toBeLessThan(25);
    // Let the slower one catch up with exactly as many steps.
    const [a, b] = sides[0].tick < sides[1].tick ? [0, 1] : [1, 0];
    for (let i = 0; i < 400 && sides[a].tick < sides[b].tick; i++) run(1 / 240, () => idleCommand());
    expect(worlds.every((w) => w.players.every((p) => p.active))).toBe(true);
  });

  it.each([4, 60])('keeps both the same with a guest of level %i, also after starting over', { timeout: 60000 }, (level) => {
    const { sides, worlds, run, apart } = pair(2);
    const own = worlds[1].character(0);
    sides[0].start(JSON.parse(JSON.stringify({ ...own, level, xp: 3 })) as typeof own);
    run(25, (me) => botCommand(worlds[me], me, 0.4));
    expect(apart).toEqual([0, 0]);
    expect(worlds.map((w) => w.players[1].visitor)).toEqual([true, true]);
    expect(worlds[1].players[1].level).toBeGreaterThanOrEqual(level);
    const before = worlds[0].character(1);
    const had = [before.level, before.xp, before.hero.bag.length];
    sides[0].start();
    run(0.5, () => idleCommand());
    const after = worlds[1].character(1);
    expect([after.level, after.xp, after.hero.bag.length]).toEqual(had);
    // The host's own second player is still there.
    expect(worlds[0].save().heroes[1].gear.main.id).toBeDefined();
    expect(worlds[0].save().level).toBe(worlds[0].level);
  });

  it('carries out orders on both sides and answers the one who gave them', () => {
    const { sides, worlds, run } = pair();
    sides[0].start();
    run(1, () => idleCommand());
    let said: unknown = null;
    const id = worlds[1].players[1].hero.bag[0].id;
    sides[1].give(1, 'equip', [id], (r) => { said = r; });
    // Nobody can give orders for the other player, whatever they claim.
    sides[1].give(0, 'tidy', []);
    run(1, () => idleCommand());
    expect(said).toBe(true);
    for (const w of worlds) expect(w.players[1].hero.gear.main.id).toBe(id);
    expect(worlds[0].players[0].hero).toEqual(worlds[1].players[0].hero);
    expect(worlds[0].players[1].hero).toEqual(worlds[1].players[1].hero);
  });

  it('notices when the worlds differ and starts again from the host', () => {
    const { sides, worlds, run, starts, apart } = pair();
    sides[0].start();
    run(2, () => idleCommand());
    worlds[1].players[0].x += 3;
    run(4, () => idleCommand());
    expect(apart[0]).toBe(1);
    expect(starts).toEqual([2, 2]);
    expect(worlds[0].players[0].x).toBe(worlds[1].players[0].x);
  });

  it('waits for the other side instead of running away', () => {
    const { sides, worlds, run } = pair();
    sides[0].start();
    run(1, () => idleCommand());
    const at = sides[0].tick;
    for (let i = 0; i < 300; i++) sides[0].frame(STEP, () => idleCommand(), () => {});
    expect(sides[0].tick - at).toBeLessThan(40);
    expect(sides[0].waited).toBeGreaterThan(3);
    expect(fingerprint(worlds[0])).not.toBe(0);
  });
});
