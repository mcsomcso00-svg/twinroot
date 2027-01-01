import { describe, expect, it } from 'vitest';
import { LOOT, UPGRADE } from '../src/data/gear';
import { BRANCHES, FLOWER, pointsAt, SKILLS } from '../src/data/skills';
import { WEAPON_KINDS, WEAPONS } from '../src/data/weapons';
import { buildOf, canLearn, itemName, newHero, readHero, perksOf, plainWeapon, rollItem, weaponPower } from '../src/sim/gear';
import { match, matchShare } from '../src/sim/teams';
import { arenaMap } from '../src/sim/map';
import { rng } from '../src/sim/noise';
import { idleCommand, type Command, type WeaponKind } from '../src/sim/types';
import { World } from '../src/sim/world';

const cmd = (c: Partial<Command> = {}): Command => ({ ...idleCommand(), ...c });
const run = (w: World, seconds: number, a: Partial<Command> = {}, b: Partial<Command> = {}) => {
  for (let i = 0; i < Math.round(seconds * 60); i++) w.step([cmd(a), cmd(b)]);
};
const field = (seed = 1) => {
  const w = new World(seed, arenaMap());
  w.join(0);
  w.join(1);
  w.step([cmd({ confirm: true }), cmd()]);
  (w as unknown as { queue: unknown[] }).queue = [];
  w.players[0].x = 400; w.players[0].y = 240;
  w.players[1].x = 400; w.players[1].y = 300;
  return w;
};
const target = (w: World, x: number, y = 240) => {
  const e = w.addEnemy('stump', x, y);
  e.state = 'recover'; e.t = 999; e.hp = e.maxHp = 5000;
  return e;
};
const wield = (w: World, kind: WeaponKind) => {
  const { hero } = w.players[0];
  let item = hero.bag.find((i) => i.kind === kind);
  if (!item && hero.gear.main.kind !== kind) hero.bag.push((item = { ...plainWeapon(kind), id: hero.nextItem++ }));
  if (item) w.equip(0, item.id);
  expect(w.players[0].weapon).toBe(kind);
};

describe('weapons', () => {
  it('lets a new player pick any plain weapon straight away', () => {
    for (const kind of ['hammer', 'daggers', 'spear', 'staff'] as const) wield(field(), kind);
    const hero = newHero();
    expect(new Set([hero.gear.main, hero.gear.off, ...hero.bag].map((i) => i.kind))).toEqual(new Set(WEAPON_KINDS));
  });

  it('all deal comparable damage over time', () => {
    const total = Object.fromEntries(WEAPON_KINDS.map((kind) => {
      const w = field();
      if (kind === 'bow') w.selectHand(0, 1);
      else wield(w, kind);
      const e = target(w, 432);
      for (let i = 0; i < 60 * 10; i++) {
        w.players[0].stamina = 100;
        e.x = 432; e.y = 240; e.kx = e.ky = 0;
        const p = w.players[0];
        p.x = 400; p.y = 240;
        w.step([cmd({ aim: 0, attack: true }), cmd()]);
      }
      // What it is made of may suit this one more or less.
      const gun = WEAPONS[kind];
      const even = gun.type === 'shoot' ? matchShare(match(e, gun.element)) : 1;
      return [kind, Math.round((5000 - e.hp) / 10 / even)];
    }));
    console.table(total);
    // Ranged weapons trade damage for safety.
    for (const kind of WEAPON_KINDS) {
      const melee = WEAPONS[kind].type === 'melee';
      expect(total[kind], kind).toBeGreaterThan(melee ? 38 : 22);
      expect(total[kind], kind).toBeLessThan(melee ? 75 : 52);
    }
  });

  it('spear reaches further than the sword but is narrow', () => {
    const w = field();
    wield(w, 'spear');
    const far = target(w, 465);
    const side = target(w, 400, 200);
    run(w, 0.3, { aim: 0, attack: true });
    expect(far.hp).toBeLessThan(5000);
    expect(side.hp).toBe(5000);
  });

  it('the third ball of fire bursts on several enemies and burns them', () => {
    const w = field();
    wield(w, 'staff');
    const a = target(w, 500);
    const b = target(w, 515, 262);
    run(w, 1.6, { aim: 0, attack: true });
    run(w, 0.8, { aim: 0 });
    expect(a.hp).toBeLessThan(5000);
    expect(b.hp).toBeLessThan(5000);
    const after = a.hp;
    run(w, 1);
    expect(a.hp).toBeLessThan(after);
  });

  it('daggers always crit right after a dodge', () => {
    const w = field();
    wield(w, 'daggers');
    const e = target(w, 440);
    w.step([cmd({ dodge: true, mx: 0.2, aim: 0 }), cmd()]);
    run(w, 0.4, { aim: 0 });
    w.players[0].x = 410; w.players[0].y = 240;
    w.events = [];
    run(w, 0.15, { aim: 0, attack: true });
    expect(w.events.find((x) => x.type === 'hit')).toMatchObject({ crit: true, enemy: e.id });
  });
});

describe('gear', () => {
  it('rolls valid items at every level and names them', () => {
    const random = rng(5);
    const count = [0, 0, 0, 0, 0];
    for (let i = 0; i < 4000; i++) {
      const item = rollItem(random, 1 + (i % 12));
      count[item.rarity]++;
      expect(item.affixes).toHaveLength(item.rarity);
      expect(itemName(item)).not.toMatch(/undefined|NaN/);
      if (!item.kind && item.rarity >= 3) expect(perksOf(item).length).toBeGreaterThan(0);
    }
    expect(count[0]).toBeGreaterThan(count[1]);
    expect(count[1]).toBeGreaterThan(count[2]);
    expect(count[3]).toBeGreaterThan(20);
    for (let i = 0; i < 200; i++) expect(rollItem(random, 3, 2).rarity).toBeGreaterThanOrEqual(2);
  });

  it('swaps worn items with the bag and never loses one', () => {
    const w = field();
    const { hero } = w.players[0];
    const all = () => [...hero.bag, ...Object.values(hero.gear)].filter(Boolean).map((i) => i!.id).sort();
    const helmet = { ...rollItem(rng(9), 5, 1, 'head'), id: hero.nextItem++ };
    hero.bag.push(helmet);
    const before = all();
    w.equip(0, helmet.id);
    expect(hero.gear.head?.id).toBe(helmet.id);
    expect(all()).toEqual(before);
    expect(w.equip(0, 9999)).toBe(false);
  });

  it('changing armour cannot be used to heal', () => {
    const w = field();
    const p = w.players[0];
    const plate = { id: 500, base: 'plate', rarity: 0 as const, level: 8, plus: 0, affixes: [] };
    const cloth = p.hero.gear.body!;
    p.hero.bag.push(plate);
    p.hp = 40;
    const share = p.hp / w.maxHp(p);
    for (let i = 0; i < 6; i++) w.equip(0, i % 2 ? cloth.id : plate.id);
    expect(p.hp / w.maxHp(p)).toBeCloseTo(share, 5);
  });

  it('salvages for essence and spends it on upgrades', () => {
    const w = field();
    const { hero } = w.players[0];
    expect(w.upgrade(0, hero.gear.main.id)).toBe(false);
    while (hero.bag.length) w.salvage(0, hero.bag[0].id);
    const power = weaponPower(hero.gear.main);
    expect(w.upgrade(0, hero.gear.main.id)).toBe(true);
    expect(weaponPower(hero.gear.main)).toBeGreaterThan(power);
    hero.essence = 1e6;
    for (let i = 0; i < 20; i++) w.upgrade(0, hero.gear.main.id);
    expect(hero.gear.main.plus).toBe(UPGRADE.max);
  });

  it('gives heroes from before the new staffs their own set, once', () => {
    const { actives: _none, ...old } = newHero();
    old.bag = old.bag.filter((i) => !['frost', 'storm', 'spirit'].includes(i.kind ?? ''));
    const back = readHero(old);
    expect(back.bag.map((i) => i.kind)).toEqual(expect.arrayContaining(['frost', 'storm', 'spirit']));
    expect(new Set(back.bag.map((i) => i.id)).size).toBe(back.bag.length);
    expect(readHero(JSON.parse(JSON.stringify(back))).bag).toHaveLength(back.bag.length);
  });

  it('repairs damaged saves instead of crashing', () => {
    expect(readHero(null).bag).toHaveLength(newHero().bag.length);
    expect(readHero({ gear: { main: { base: 'laser' } }, bag: 7 }).gear.main.kind).toBe('sword');
    const hero = newHero();
    hero.skills = { b1: 2, gone: 4 };
    hero.bag.push({ id: 7, base: 'nothing', rarity: 0, level: 1, plus: 0, affixes: [] });
    const back = readHero(JSON.parse(JSON.stringify(hero)));
    expect(back.skills).toEqual({ b1: 2 });
    expect(back.bag).toHaveLength(hero.bag.length - 1);
    expect(back.bag.every((i) => i.base !== 'nothing')).toBe(true);
    expect(LOOT.bag).toBeGreaterThan(10);
  });
});

describe('skill tree', () => {
  it('can be filled completely, one step at a time, and still has somewhere to put points', () => {
    const hero = newHero();
    const deep = SKILLS.filter((s) => s.ranks > 99);
    expect(deep).toHaveLength(BRANCHES.length);
    let left = SKILLS.reduce((a, s) => a + (s.ranks > 99 ? 0 : s.ranks), 0);
    for (let guard = 0; left > 0 && guard < 400; guard++) {
      const next = SKILLS.find((s) => s.ranks < 100 && canLearn(hero, s.id));
      if (!next) break;
      hero.skills[next.id] = (hero.skills[next.id] ?? 0) + 1;
      left--;
    }
    expect(left).toBe(0);
    expect(buildOf(hero, 0).perks.size).toBeGreaterThan(12);
    expect(deep.every((s) => canLearn(hero, s.id))).toBe(true);
  });

  it('needs points and the skill above, and gives points back', () => {
    const w = field();
    const p = w.players[0];
    expect(w.learn(0, 'b1')).toBe(false);
    w.level = 4;
    expect(w.learn(0, 'b2')).toBe(false);
    expect(w.learn(0, 'b1')).toBe(true);
    expect(w.learn(0, 'b2')).toBe(true);
    expect(p.hero.actives[0]).toBe('whirl');
    expect(w.points(p)).toBe(pointsAt(4) - 2);
    expect(w.points(w.players[1])).toBe(pointsAt(4));
    w.respec(0);
    expect(w.points(p)).toBe(pointsAt(4));
    expect(p.hero.actives).toEqual([null, null, null]);
  });

  it('whirlwind hits all around and then cools down', () => {
    const w = field();
    w.players[0].hero.actives[0] = 'whirl';
    const [a, b] = [target(w, 430), target(w, 370)];
    w.step([cmd({ skill: true }), cmd()]);
    run(w, 1);
    expect(a.hp).toBeLessThan(5000 - 30);
    expect(b.hp).toBeLessThan(5000 - 30);
    expect(w.players[0].cools.whirl).toBeGreaterThan(2);
    const hp = a.hp;
    w.step([cmd({ skill: true }), cmd()]);
    run(w, 0.5);
    expect(a.hp).toBe(hp);
  });

  it('the flower heals both players who stay close', () => {
    const w = field();
    target(w, 100);
    w.players[0].hero.actives[0] = 'flower';
    w.players[1].y = 262;
    w.players.forEach((p) => { p.hp = 20; });
    w.step([cmd({ skill: true }), cmd()]);
    run(w, FLOWER.time + 0.2);
    for (const p of w.players) expect(p.hp).toBeGreaterThan(50);
    expect(w.blooms).toHaveLength(0);
  });

  it('survives one lethal hit when unyielding is learned', () => {
    const w = field();
    target(w, 100);
    const p = w.players[0];
    p.hero.skills = { r6: 1 };
    w.refresh(p);
    const shoot = () => {
      p.hp = 10; p.invuln = 0;
      w.shots.push({ id: 1, owner: -1, x: p.x, y: p.y, px: p.x, py: p.y, vx: 0, vy: 0, damage: 60, life: 1, pierce: 0, hits: [] });
      w.step([cmd(), cmd()]);
    };
    shoot();
    expect(p.downed).toBe(false);
    expect(p.hp).toBeGreaterThan(0);
    shoot();
    expect(p.downed).toBe(true);
  });
});
