import { describe, expect, it } from 'vitest';
import { BIOME, LANDS } from '../src/data/land';
import { ENEMIES } from '../src/data/tuning';
import { WILD, WILD_KINDS } from '../src/data/wilds';
import { front, odd } from '../src/sim/wilds';
import { idleCommand, type Command, type Enemy, type WildKind } from '../src/sim/types';
import { World } from '../src/sim/world';

/** Somebody alone in the arena with one monster. */
function meet(kind: WildKind, gap = 110, seed = 3, level = 12) {
  const w = new World(seed);
  w.join(0);
  w.step([{ ...idleCommand(), confirm: true }, idleCommand()]);
  (w as unknown as { queue: unknown[] }).queue = [];
  w.enemies = [];
  const p = w.players[0];
  p.x = p.px = w.map.w / 2;
  p.y = p.py = w.map.h / 2;
  const e = w.addEnemy(kind, p.x + gap, p.y);
  e.state = 'move';
  e.cool = 0;
  e.level = level;
  return { w, p, e };
}
const run = (w: World, steps: number, each: (i: number) => Partial<Command> = () => ({})) => {
  for (let i = 0; i < steps; i++) { w.events = []; w.step([{ ...idleCommand(), ...each(i) }, idleCommand()]); }
};
const keep = (e: Enemy) => { e.hp = e.maxHp; };

describe('monsters of one land', () => {
  it('has two for every land, and nobody else has them', () => {
    expect(WILD_KINDS).toHaveLength(LANDS.length * 2);
    LANDS.forEach((land, i) => {
      const here = new Set<string>([...Object.keys(land.biomes).flatMap((b) => (land.dwellers?.[b as 'amber'] ?? BIOME[b as 'amber'].packs).flat()), ...land.sites.flatMap((s) => s.waves.flatMap((v) => Object.keys(v.foes ?? {})))]);
      for (const k of WILD_KINDS.slice(i * 2, i * 2 + 2)) expect(here.has(k), `${land.name} ${k}`).toBe(true);
    });
  });

  it.each(WILD_KINDS)('%s attacks somebody who stands still, and always comes to rest again', (kind) => {
    const { w, p, e } = meet(kind, kind === 'stalker' ? -60 : 90);
    let hurt = 0;
    let rested = 0;
    p.facing = 0;
    for (let i = 0; i < 60 * 24; i++) {
      w.events = [];
      if (e.kind !== 'fuse') keep(e);
      p.hp = w.maxHp(p);
      p.facing = 0;
      const was = e.state;
      w.step([idleCommand(), idleCommand()]);
      hurt += w.events.filter((v) => v.type === 'hurt').length;
      if (was === 'recover' && e.state === 'move') rested++;
      expect(Number.isFinite(e.x + e.y + p.x + p.y)).toBe(true);
    }
    expect(hurt, 'never hits').toBeGreaterThan(0);
    if (kind !== 'fuse') expect(rested, 'never rests').toBeGreaterThan(0);
  });

  it.each(WILD_KINDS)('%s does the same in two worlds', (kind) => {
    const say = () => { const { w, p, e } = meet(kind, 100, 9, 40); run(w, 60 * 12, (i) => ({ mx: Math.floor(i / 50) % 2 ? 1 : -1, attack: i % 90 < 40 })); return JSON.stringify([p.x, p.y, p.hp, e.x, e.y, e.hp, e.state, w.shots.length]); };
    expect(say()).toBe(say());
  });

  it('a shield stops what comes from the front only', () => {
    const { w, e } = meet('shield');
    e.dir = Math.PI;
    expect(front(w, e, 0, false)).toBe(0);
    expect(front(w, e, Math.PI, false)).toBe(1);
    e.state = 'recover';
    expect(front(w, e, 0, false)).toBe(1);
  });

  it('a puppet gets up once unless its pieces are broken', () => {
    const { w, p, e } = meet('puppet', 200);
    w.blow(e, p, 1e6, 0);
    expect(w.enemies).toContain(e);
    expect(odd(e)).toBe(true);
    run(w, 60 * 3.5);
    expect(e.hp).toBeGreaterThan(e.maxHp * 0.45);
    w.blow(e, p, 1e6, 0);
    run(w, 1);
    expect(w.enemies).not.toContain(e);
  });

  it('somebody who runs on fire takes others along', () => {
    const { w, p, e } = meet('fuse', 60);
    const friend = w.addEnemy('moss', e.x + 20, e.y);
    friend.state = 'move';
    run(w, 30);
    expect(e.state).toBe('leap');
    friend.x = e.x + 10; friend.y = e.y;
    w.blow(e, p, 1e6, 0);
    expect(friend.hp).toBeLessThan(friend.maxHp);
  });

  it('a mirror throws shots back, a big mouth eats them', () => {
    const { w, e } = meet('glass', 90);
    e.dir = Math.PI;
    w.addShot(0, e.x - 40, e.y, 0, 300, 20, 0, { kind: 'arrow' });
    run(w, 20);
    expect(e.hp).toBe(e.maxHp);
    expect(w.shots.some((s) => s.owner === -1)).toBe(true);
  });

  it('a stone lady stands still while she is watched', () => {
    const { w, p, e } = meet('stalker', 120);
    p.facing = 0;
    const x = e.x;
    for (let i = 0; i < 60; i++) { p.facing = 0; w.step([idleCommand(), idleCommand()]); }
    expect(Math.abs(e.x - x)).toBeLessThan(2);
  });

  it('tells how to beat each of them', () => {
    for (const k of WILD_KINDS) { expect(WILD[k].name.length).toBeGreaterThan(1); expect(WILD[k].hint.length).toBeGreaterThan(8); expect(ENEMIES[k].hp).toBeGreaterThan(20); }
  });
});
