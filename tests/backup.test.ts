import { beforeEach, describe, expect, it, vi } from 'vitest';
// Written by the version that was on the website before heroes travelled: two people who had played together, level 23.
import old from './fixtures/journey-v5.json';
import { idleCommand } from '../src/sim/types';
import { OpenWorld } from '../src/sim/openworld';
import { readCharacter } from '../src/sim/gear';

const store = new Map<string, string>();
const box = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); }, removeItem: (k: string) => { store.delete(k); } };
vi.stubGlobal('localStorage', box);
vi.stubGlobal('sessionStorage', { ...box, getItem: () => null, setItem: () => {} });
vi.stubGlobal('location', { search: '' });
const save = await import('../src/save');
const KEY = 'twinroot-land';
const raw = JSON.stringify(old);
beforeEach(() => { store.clear(); save.choose(0); });

describe('a journey from the website before the big update', () => {
  it('goes on where it was, for both players', () => {
    store.set(KEY, raw);
    const s = save.loadGame()!;
    const w = new OpenWorld(3, s);
    w.join(0); w.join(1);
    w.step([{ ...idleCommand(), confirm: true }, idleCommand()]);
    expect([w.level, w.sparks, w.landIndex, w.unlocked]).toEqual([23, 9, 2, 2]);
    expect(w.tasks[0]).toBe(true);
    expect(s.places[0]!.sites.every(Boolean)).toBe(true);
    w.players.forEach((p, i) => {
      const was = old.heroes[i];
      expect(p.hero.gear.main).toMatchObject({ kind: was.gear.main.kind, level: was.gear.main.level, plus: was.gear.main.plus, rarity: was.gear.main.rarity });
      expect(p.hero.gear.ring).toMatchObject({ level: 21 });
      for (const item of was.bag) expect(p.hero.bag.some((o) => o.id === item.id && o.level === item.level)).toBe(true);
      expect(p.hero.essence).toBe(700 + i);
    });
    // The very file from before is kept as well.
    expect(store.get(`${KEY}-old`)).toBe(raw);
  });

  it('gives a friend their hero back, who then goes home with it', () => {
    const host = new OpenWorld(3, JSON.parse(JSON.stringify((store.set(KEY, raw), save.loadGame()))));
    host.join(0);
    const hero = readCharacter(JSON.parse(JSON.stringify(host.character(1))))!;
    expect(hero.level).toBe(23);
    expect(hero.hero.gear.main).toMatchObject({ kind: 'frost', plus: 6 });
    host.welcome(hero);
    host.join(1);
    expect(host.players[1].level).toBe(23);
    host.farewell();
    // Whoever sits next to the host still has theirs.
    expect(host.save().heroes[1].gear.main.kind).toBe('frost');
    expect(host.level).toBe(23);
  });
});

describe('a copy in a file', () => {
  it('brings all characters back, also from an old file, and can be undone', () => {
    store.set(`${KEY}-2`, raw);
    const file = JSON.stringify(save.backup());
    store.clear();
    store.set(KEY, raw);
    store.set(`${KEY}-3`, raw);
    const before = save.loadGame(0)!.level;
    const b = save.readBackup(file)!;
    b.saves[1]!.level = 40;
    expect(save.restore(b)).toBe(true);
    expect([0, 1, 2].map((n) => save.loadGame(n)?.level)).toEqual([before, 40, 23]);
    expect(save.canUndo()).toBe(true);
    expect(save.undoRestore()).toBe(true);
    expect([0, 1, 2].map((n) => save.loadGame(n)?.level)).toEqual([before, undefined, 23]);
    expect(save.canUndo()).toBe(false);
  });

  it('refuses anything else and changes nothing', () => {
    for (const bad of ['', '{}', 'hello', '{"game":"twinroot","saves":[]}', '{"game":"twinroot","saves":[{"version":6}]}', '{"game":"other","saves":[1]}']) expect(save.readBackup(bad), bad).toBe(null);
  });
});
