// Raising mounts, and fighting from their saddles.
import { describe, expect, it } from 'vitest';
import { MOUNTS, type MountId } from '../src/data/joy';
import { FOOD_AT, FOOD_IDS, levelOf, RAISE, SADDLE, STABLE } from '../src/data/stable';
import { LANDS } from '../src/data/land';
import { WEAPONS } from '../src/data/weapons';
import { feed, gutsOf, mountLevel, moveName } from '../src/sim/mounts';
import { newHero, plainWeapon, readHero } from '../src/sim/gear';
import { OpenWorld } from '../src/sim/openworld';
import { idleCommand, type Command, type WeaponKind } from '../src/sim/types';

const IDS = Object.keys(MOUNTS) as MountId[];
const cmd = (c: Partial<Command> = {}): Command => ({ ...idleCommand(), ...c });
function rider(id: MountId, level = 1) {
  const w = new OpenWorld(5, null);
  w.join(0);
  w.step([cmd({ confirm: true }), cmd()]);
  const p = w.players[0];
  p.hero.mounts = [id]; p.hero.mount = id; p.hero.stable[id] = RAISE.steps[level - 1];
  w.refresh(p);
  w.enemies.length = 0;
  p.x = p.px = w.land.map.start.x; p.y = p.py = w.land.map.start.y;
  w.step([cmd({ ride: true }), cmd()]);
  const foe = (x = 40, y = 0) => { const e = w.addEnemy('moss', p.x + x, p.y + y); Object.assign(e, { state: 'move', awake: true, hp: 1e6, maxHp: 1e6, stun: 99 }); return e; };
  const go = (n: number, c: Partial<Command> = {}) => { for (let i = 0; i < n; i++) { p.hp = w.maxHp(p); p.mana = 999; for (const e of w.enemies) e.stun = 99; w.step([cmd(c), cmd()]); } };
  return { w, p, foe, go };
}

describe('raising', () => {
  it('has food in every land, and every food is loved by somebody', () => {
    expect(FOOD_AT).toHaveLength(LANDS.length);
    for (const f of FOOD_IDS) { expect(FOOD_AT).toContain(f); expect(IDS.some((id) => STABLE[id].loves === f)).toBe(true); }
  });
  it('gives every mount its own move', () => {
    expect(new Set(IDS.flatMap((id) => [STABLE[id].move.name, STABLE[id].grand])).size).toBe(IDS.length * 2);
    expect(new Set(IDS.map((id) => STABLE[id].move.about)).size).toBe(IDS.length);
  });
  it('eats what it loves first, and no more than the next level takes', () => {
    const h = newHero();
    expect(feed(h, 'snail')).toBe(0);
    h.mounts = ['snail']; h.food = { sweet: 50, meat: 50 };
    const bites = feed(h, 'snail');
    expect(mountLevel(h, 'snail')).toBe(2);
    expect(h.food).toEqual({ sweet: 50 - bites, meat: 50 });
    for (let i = 0; i < 40; i++) { h.food = { meat: 999 }; feed(h, 'snail'); }
    expect(mountLevel(h, 'snail')).toBe(RAISE.max);
    expect(moveName(h, 'snail')).toBe(STABLE.snail.grand);
    expect(feed(h, 'snail')).toBe(0);
  });
  it('is saved, and a save from before still opens', () => {
    const h = newHero();
    h.mounts = ['snail', 'bus']; h.mount = 'bus'; h.stable = { bus: 120 }; h.food = { shine: 7 };
    const back = readHero(JSON.parse(JSON.stringify(h)));
    expect([back.stable, back.food]).toEqual([h.stable, h.food]);
    const old = JSON.parse(JSON.stringify(h)); delete old.stable; delete old.food;
    expect(readHero(old)).toMatchObject({ mounts: ['snail', 'bus'], stable: {}, food: {} });
    expect(readHero({ ...old, stable: { duck: 50, bus: 'x' }, food: { junk: 5, meat: -4 } })).toMatchObject({ stable: {}, food: {} });
  });
  it('adds more with every level', () => {
    const sum = (n: number) => { const { p } = rider('dragon', n); return [p.build.power, p.build.perks.has(STABLE.dragon.perk)] as const; };
    const [one, three, ten] = [sum(1), sum(3), sum(10)];
    expect(three[0]).toBeGreaterThan(one[0]);
    expect(ten[0]).toBeGreaterThan(three[0]);
    expect([one[1], three[1]]).toEqual([false, true]);
  });
  it('is found on monsters, for both players', () => {
    const { w, p } = rider('snail');
    w.join(1);
    w.addPickup('food', p.x, p.y, 'greens');
    for (let i = 0; i < 90; i++) w.step([cmd(), cmd()]);
    expect(w.players.map((q) => q.hero.food.greens)).toEqual([1, 1]);
  });
  it('levels are in order', () => { RAISE.steps.forEach((n, i) => expect(levelOf(n)).toBe(i + 1)); });
});

describe('in the saddle', () => {
  it.each(Object.keys(WEAPONS) as WeaponKind[])('%s works', (kind) => {
    const { w, p, foe, go } = rider('goat');
    p.hero.gear.main = plainWeapon(kind); w.refresh(p);
    const e = foe(28);
    for (let i = 0; i < 4; i++) { go(1, { attack: true }); go(50); }
    expect(p.riding).toBe(true);
    expect(e.hp).toBeLessThan(1e6);
    p.rage = 100;
    go(1, { ult: true }); go(120);
    expect(p.riding).toBe(true);
  });
  it('rams with dodge, without being hurt', () => {
    const { w, p, foe, go } = rider('snail');
    const e = foe(50);
    p.stamina = 99;
    go(1, { dodge: true, mx: 1 });
    expect(p.rush).toBeGreaterThan(0);
    const hp = p.hp;
    w.hurtPlayer(p, 50, e, 0);
    expect(p.hp).toBe(hp);
    go(20);
    expect(e.hp).toBeLessThan(1e6);
    expect([p.riding, p.rush]).toEqual([true, 0]);
  });
  it('hits harder after a run', () => {
    const blow = (run: number) => { const { p, foe, go, w } = rider('snail'); p.build.crit = -999; const e = foe(30); p.run = run; go(1, { attack: true }); go(12); void w; return 1e6 - e.hp; };
    expect(blow(SADDLE.run + 0.1)).toBeGreaterThan(blow(0) * 1.4);
  });
  it('throws its rider after some blows, and calms down with time', () => {
    const { w, p, go } = rider('snail');
    const hit = () => { p.invuln = 0; p.hp = w.maxHp(p); p.shield = 0; w.hurtPlayer(p, 10, { x: p.x + 9, y: p.y }, 0); };
    expect(p.guts).toBe(gutsOf(p.hero));
    hit();
    expect(p.guts).toBe(gutsOf(p.hero) - 1);
    go(SADDLE.back * 60 + 5);
    expect(p.guts).toBe(gutsOf(p.hero));
    for (let i = 0; i < SADDLE.guts; i++) { expect(p.riding).toBe(true); hit(); }
    expect(p.riding).toBe(false);
    go(1, { ride: true });
    expect(p.riding).toBe(false);
  });
  it('does not outrun a fight', () => {
    const { p, go } = rider('deer');
    const run = () => { const x = p.x; go(20, { mx: 1 }); return p.x - x; };
    const open = run();
    p.busy = 9;
    expect(run()).toBeLessThan(open * 0.8);
  });
  it('a jump ride needs level five for its special move', () => {
    const { p, go } = rider('duck', 4);
    go(1, { jump: true }); go(5); go(1, { jump: true });
    expect(p.trick).toBe(0);
  });
  it.each(IDS)('%s has a special move that hurts', (id) => {
    const hurt = (level: number) => {
      const { w, p, foe, go } = rider(id, level);
      p.facing = 0;
      const list = [foe(44), foe(70, 14), foe(90, -12), foe(-50, 10)];
      p.stamina = 99;
      go(1, { jump: true }); go(5);
      w.events.length = 0;
      go(1, { jump: true });
      expect(w.events.some((e) => e.type === 'trick' && e.name === moveName(p.hero, id))).toBe(true);
      expect(p.trick).toBeGreaterThan(5);
      go(300);
      expect(Number.isFinite(p.x + p.y)).toBe(true);
      expect(p.riding).toBe(true);
      return list.reduce((n, e) => n + 1e6 - e.hp, 0);
    };
    const five = hurt(5);
    expect(five).toBeGreaterThan(0);
    expect(hurt(10)).toBeGreaterThan(five * 1.15);
  });
});
