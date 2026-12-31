import { describe, expect, it } from 'vitest';
import { GROWTH, VISIT } from '../src/data/gear';
import { buildOf, fit, newHero, readCharacter, rollItem } from '../src/sim/gear';
import { rng } from '../src/sim/noise';
import { cameHome, OpenWorld, readSave } from '../src/sim/openworld';
import type { Character } from '../src/sim/types';

const bring = (level: number): Character => {
  const hero = newHero();
  const random = rng(3);
  for (const slot of ['head', 'body', 'feet', 'charm'] as const) hero.gear[slot] = { ...rollItem(random, level, 2, slot), id: hero.nextItem++ };
  hero.gear.main.level = level;
  return JSON.parse(JSON.stringify({ hero, level, xp: 5, sparks: 7 })) as Character;
};
const at = (level: number) => {
  const w = new OpenWorld(4);
  w.level = level;
  w.join(0);
  return w;
};

describe('a friend with their own hero', () => {
  it('fights close to the level of the host, from above and from below', () => {
    const w = at(20);
    const strength = (level: number) => { w.welcome(bring(level)); w.join(1); const p = w.players[1]; const s = [w.maxHp(p), w.edge(p)]; w.farewell(); return s; };
    const [low, same, high] = [strength(1), strength(20), strength(80)];
    for (const i of [0, 1]) {
      expect(high[i]).toBeGreaterThan(same[i]);
      expect(high[i]).toBeLessThan(same[i] * 1.25);
      expect(low[i]).toBeGreaterThan(same[i] * 0.75);
    }
  });

  it('keeps the level and gear it came with, and leaves the usual second player alone', () => {
    const w = at(20);
    const usual = w.players[1].hero;
    w.welcome(bring(40));
    w.join(1);
    expect([w.level, w.players[1].level, w.players[1].hero.gear.main.level]).toEqual([20, 40, 40]);
    const save = w.save();
    expect(save.level).toBe(20);
    expect(save.heroes[1]).toBe(usual);
    w.farewell();
    expect(w.players[1]).toMatchObject({ level: 20, visitor: false, active: false });
    expect(w.players[1].hero).toBe(usual);
  });

  it('teaches both, each on their own way up', () => {
    const w = at(20);
    w.welcome(bring(40));
    w.join(1);
    w.gainXp(GROWTH.xp(20) + 1);
    expect([w.level, w.players[1].level]).toEqual([21, 40]);
    expect(w.players[1].xp).toBeGreaterThan(5);
    for (let i = 0; i < 20; i++) w.gainXp(500);
    expect(w.players[1].level).toBeGreaterThan(40);
    expect(w.might(w.players[1])).toBe(w.level + VISIT.above);
  });

  it('two at one device still rise together', () => {
    const w = at(1);
    w.gainXp(5000);
    expect(w.level).toBeGreaterThan(5);
    expect([w.players[1].level, w.players[1].xp]).toEqual([w.level, w.xp]);
    expect(w.events.filter((e) => e.type === 'level').every((e) => e.type === 'level' && e.player === null)).toBe(true);
  });

  it('finds things that suit its own level', () => {
    const w = at(20);
    w.welcome(bring(40));
    w.join(1);
    w.dropForAll(100, 100, 21, 2);
    expect(w.loot.map((l) => l.item.level)).toEqual([21, 41]);
  });

  it('stays the same through a start over, and comes home into its own journey', () => {
    const w = at(20);
    w.welcome(bring(40));
    w.join(1);
    w.reset();
    expect(w.players[1]).toMatchObject({ level: 40, visitor: true, sparks: 7 });
    const own = at(39).save();
    const home = readSave(JSON.parse(JSON.stringify(cameHome(own, w.character(1)))))!;
    expect([home.level, home.xp, home.sparks, home.land]).toEqual([40, 5, 7, own.land]);
    expect(new OpenWorld(1, home).players[0].hero.gear.main.level).toBe(40);
  });

  it('is read the same twice, and nonsense does not get in', () => {
    const c = bring(33);
    const once = readCharacter(c)!;
    expect(readCharacter(JSON.parse(JSON.stringify(once)))).toEqual(once);
    expect(readCharacter(null)).toBeNull();
    expect(readCharacter({ hero: 3 })).toBeNull();
    const odd = readCharacter({ hero: { ...c.hero, essence: 'much', bag: [{ ...c.hero.bag[0], level: 'x' }] }, level: 1e99, xp: -4 })!;
    expect(odd).toMatchObject({ level: 9999, xp: 0, sparks: 0 });
    expect(odd.hero.essence).toBe(0);
  });

  it('changes gear only outside its span', () => {
    const item = rollItem(rng(9), 40, 3, 'body');
    expect(fit(item, [30, 50])).toBe(item);
    const small = fit(item, [1, 10]);
    expect(small.level).toBe(10);
    small.affixes.forEach((a, i) => expect(a.value).toBeLessThanOrEqual(item.affixes[i].value));
    expect(buildOf(newHero(), 0, [1, 1])).toEqual(buildOf(newHero(), 0));
  });
});
