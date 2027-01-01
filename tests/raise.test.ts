import { describe, expect, it } from 'vitest';
import { RAISE, raiseCost, salvageValue } from '../src/data/gear';
import { buildOf, GEAR_SLOTS, itemStats, newHero, raise, readCharacter, rollItem, weaponPower } from '../src/sim/gear';
import { featureThing, useFeature } from '../src/sim/features';
import { OpenWorld } from '../src/sim/openworld';
import { carryOut } from '../src/sim/orders';
import type { Hero, Item } from '../src/sim/types';

let seed = 7;
const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

/** Somebody of level 40 whose things are all from level 30, the way it was reported. */
function dressed(level = 40, old = 30) {
  seed = 7;
  const w = new OpenWorld(3);
  w.join(0);
  w.level = level;
  const p = w.players[0];
  p.level = level;
  const { gear } = p.hero;
  for (const slot of GEAR_SLOTS) {
    const item = rollItem(random, old, 2, slot === 'main' || slot === 'off' ? 'weapon' : slot);
    (gear as Record<string, Item | null>)[slot] = { ...item, id: p.hero.nextItem++ };
  }
  w.refresh(p);
  p.hero.essence = 1e5;
  return { w, p };
}
const levels = (h: Hero) => GEAR_SLOTS.map((s) => h.gear[s]?.level);

describe('bringing old gear up to a level', () => {
  it('works for every one of the eight places, and for the bag', () => {
    const { w, p } = dressed();
    for (const slot of GEAR_SLOTS) {
      const item = p.hero.gear[slot]!;
      const before = { ...itemStats(item) };
      const power = weaponPower(item);
      const { essence } = p.hero;
      expect(carryOut(w, 0, 'raise', [item.id])).toBe(true);
      expect(item.level).toBe(40);
      expect(p.hero.essence).toBe(essence - raiseCost(30, 40));
      for (const [stat, v] of Object.entries(before)) expect(itemStats(item)[stat as 'hp']!).toBeGreaterThanOrEqual(v);
      if (item.kind) expect(weaponPower(item)).toBeGreaterThan(power);
      // There is nothing more to gain, so nothing is paid again.
      expect(carryOut(w, 0, 'raise', [item.id])).toBe(false);
    }
    const spare = p.hero.bag[0];
    expect(w.raise(0, spare.id)).toBe(true);
    expect(spare.level).toBe(40);
    expect(w.raise(0, 999999)).toBe(false);
  });

  it('ends at the same numbers in one step or in many', () => {
    for (let n = 0; n < 60; n++) {
      const one = rollItem(random, 5, 4);
      const many = structuredClone(one);
      raise(one, 60);
      for (let l = 6; l <= 60; l++) raise(many, l);
      expect(itemStats(many)).toEqual(itemStats(one));
      raise(one, 20);
      expect(one.level).toBe(60);
    }
  });

  it('does everything worn at once, the weapon in hand first when essence is short', () => {
    const { w, p } = dressed();
    p.hero.essence = raiseCost(30, 40);
    w.selectHand(0, 1);
    expect(w.raiseWorn(0)).toBe(1);
    expect(p.hero.gear.off.level).toBe(40);
    expect(p.hero.essence).toBe(0);
    expect(w.raiseWorn(0)).toBe(0);
    p.hero.essence = 1e5;
    expect(w.raiseWorn(0)).toBe(7);
    expect(levels(p.hero)).toEqual(GEAR_SLOTS.map(() => 40));
    expect(p.build.hp).toBe(buildOf(p.hero, p.hand).hp);
  });

  it('is cheaper at a smith, who takes care of all of it', () => {
    const { w, p } = dressed();
    const i = w.land.features.findIndex((f) => f.kind === 'smith');
    Object.assign(p, { x: w.land.features[i].x, y: w.land.features[i].y + 20 });
    expect(featureThing(w, p)).toBe(i);
    useFeature(w, p, i);
    expect(levels(p.hero)).toEqual(GEAR_SLOTS.map(() => 40));
    expect(1e5 - p.hero.essence).toBe(8 * raiseCost(30, 40, RAISE.smith));
    expect(raiseCost(30, 40, RAISE.smith)).toBeLessThan(raiseCost(30, 40));
  });

  it('never pays to raise something only to take it apart', () => {
    for (let from = 1; from < 120; from++) for (let to = from + 1; to <= 120; to++) for (const share of [1, RAISE.smith]) {
      expect(raiseCost(from, to, share)).toBeGreaterThanOrEqual(salvageValue(0, to, 0) - salvageValue(0, from, 0));
    }
  });

  it('survives a save and a visit to a friend', () => {
    const { w, p } = dressed(41);
    w.raiseWorn(0);
    const hero = JSON.parse(JSON.stringify(p.hero)) as Hero;
    const there = readCharacter({ hero, level: 41, xp: 0, sparks: 0 })!;
    for (const s of GEAR_SLOTS) expect(itemStats(there.hero.gear[s]!)).toEqual(itemStats(p.hero.gear[s]!));
    const odd = newHero();
    odd.gear.main.affixes = [{ stat: 'hp', value: NaN }];
    expect(readCharacter({ hero: odd, level: 3, xp: 0, sparks: 0 })!.hero.gear.main.affixes[0].value).toBe(0);
  });
});
