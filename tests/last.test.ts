// The very last fight: three that stand or fall together, then all of them in one body.
import { describe, expect, it } from 'vitest';
import { BOSSES, TRIO } from '../src/data/bosses';
import { LANDS } from '../src/data/land';
import { OpenWorld, readSave } from '../src/sim/openworld';
import old6 from './fixtures/journey-v6.json';
import { BARKS, DOWNS, FALLS, HAWKER, JOKES, LAST_WORDS, OPENS, OWN_BARKS, TAUNTS, WAITS } from '../src/data/jokes';
import { itemName, readHero } from '../src/sim/gear';
import { MOUNT_IDS, type MountId } from '../src/data/joy';
import { idleCommand, type Command } from '../src/sim/types';
import type { Move } from '../src/data/bosses';
import type { Enemy } from '../src/sim/types';

const land = LANDS.length - 1;
const idle = () => [idleCommand(), idleCommand()] as const;
function start(two = false) {
  const w = new OpenWorld(5);
  w.join(0);
  if (two) w.join(1);
  const go = { ...idleCommand(), confirm: true };
  w.step([go, go]);
  w.unlocked = land;
  w.travel(land);
  w.level = 41;
  w.tasks.fill(true);
  w.sites.forEach((_, i) => { if (i < w.sites.length - 1) w.sites[i] = true; });
  return w;
}
const run = (w: OpenWorld, n: number, each?: () => void) => { for (let i = 0; i < n; i++) { for (const p of w.players) { p.hp = w.maxHp(p); p.invuln = 1; } each?.(); w.step([...idle()] as never); } };
const enter = (w: OpenWorld) => {
  const s = w.plan.sites[w.plan.sites.length - 1];
  w.players.forEach((p, i) => { p.x = p.px = s.x + i * 20; p.y = p.py = s.y + 60; });
  for (let i = 0; i < 60 * 30 && !w.lords.length; i++) run(w, 1, () => { for (const e of w.enemies) if (!e.boss && e.state !== 'spawn') e.hp = 0; });
  run(w, 200);
};
const lord = (w: OpenWorld, id: string) => w.lords.find((e) => e.boss === id)!;
const fell = (w: OpenWorld, e: Enemy) => {
  e.stage = BOSSES[e.boss!].stages.length - 1;
  e.guard = 0;
  e.shell = 0;
  e.hp = 5;
  w.seal = null;
  w.strike(e, w.players[0], 900, { school: 'none', dir: 0 });
};
const make = (w: OpenWorld, e: Enemy, move: Move) => {
  const m = (w as unknown as { minds: Map<number, { script: unknown; perform(m: Move): unknown }> }).minds.get(e.id)!;
  w.hush(e);
  e.guard = 0;
  m.script = m.perform(move);
};

describe('three at once', () => {
  it('help each other up, but not for ever', () => {
    const w = start();
    enter(w);
    expect(w.lords.map((e) => e.boss).sort()).toEqual(['green', 'red', 'white']);
    const red = lord(w, 'red');
    for (let i = 1; i <= TRIO.times; i++) {
      fell(w, red);
      expect(red.down).toBeGreaterThan(0);
      run(w, 60);
      expect(w.untouchable(red) || red.guard > 0).toBe(true);
      run(w, TRIO.wait * 60 + 150);
      expect([red.down, red.falls]).toEqual([0, i]);
      expect(red.hp).toBeGreaterThan(red.maxHp * 0.2);
    }
    fell(w, red);
    run(w, 5);
    expect(lord(w, 'red')).toBeUndefined();
    expect(w.lords.length).toBe(2);
  });

  it('all fall when the last one does, and come back as one', () => {
    const w = start();
    enter(w);
    for (const id of ['red', 'green', 'white']) fell(w, lord(w, id));
    run(w, 3);
    expect(w.lords.length).toBe(0);
    for (let i = 0; i < 600 && !w.lords.length; i++) run(w, 1);
    expect(w.lords.map((e) => e.boss)).toEqual(['triad']);
    // Losing now does not mean starting all over.
    w.players[0].hp = 0;
    w.reset();
    w.step([{ ...idleCommand(), confirm: true }, idleCommand()]);
    w.tasks.fill(true);
    enter(w);
    expect(w.lords.map((e) => e.boss)).toEqual(['triad']);
  });
});

describe('the one made of three', () => {
  const meet = (two = false) => {
    const w = start(two);
    enter(w);
    for (const id of ['red', 'green', 'white']) fell(w, lord(w, id));
    for (let i = 0; i < 600 && !w.lords.length; i++) run(w, 1);
    run(w, 170);
    return { w, e: lord(w, 'triad') };
  };

  it('comes apart, and lies open when all of its parts are beaten', () => {
    const { w, e } = meet();
    make(w, e, { do: 'split' });
    run(w, 130);
    const parts = w.enemies.filter((o) => o.role === 'twin');
    expect(parts.map((o) => o.boss).sort()).toEqual(['green', 'red', 'white']);
    expect(e.hidden).toBe(true);
    const before = e.hp;
    for (const o of parts) o.hp = 0;
    run(w, 5);
    expect(e.hidden).toBe(false);
    expect(e.open).toBeGreaterThan(3);
    expect(e.hp).toBeLessThan(before);
  });

  it('heals when they are left alone', () => {
    const { w, e } = meet();
    e.hp = Math.round(e.maxHp * 0.95);
    const before = e.hp;
    make(w, e, { do: 'split', time: 3 });
    run(w, 60 * 5);
    expect(e.hidden).toBe(false);
    expect(e.hp).toBeGreaterThan(before);
    expect(w.enemies.some((o) => o.role === 'twin')).toBe(false);
  });

  it('ties people up until they tear themselves loose', () => {
    const { w, e } = meet();
    const [p] = w.players;
    make(w, e, { do: 'tether', n: 1 });
    w.step([...idle()] as never);
    expect(w.ropes.length).toBe(1);
    const f = w.field;
    const far = p.x > f.x ? -170 : 170;
    p.x += far;
    w.step([...idle()] as never);
    w.step([...idle()] as never);
    expect(w.ropes.length).toBe(0);
    make(w, e, { do: 'tether', n: 1 });
    let lost = 0;
    for (let i = 0; i < 60 * 4; i++) { p.hp = w.maxHp(p); p.invuln = 0; w.shots.length = 0; w.step([...idle()] as never); lost = Math.max(lost, w.maxHp(p) - p.hp); }
    expect(lost).toBeGreaterThan(10);
  });

  it('turns every step around for a while', () => {
    const { w } = meet();
    const [p] = w.players;
    w.mirror = 1;
    const from = p.x;
    for (let i = 0; i < 20; i++) { p.invuln = 1; w.step([{ ...idleCommand(), mx: 1 }, idleCommand()]); }
    expect(p.x).toBeLessThan(from - 10);
    for (let i = 0; i < 50; i++) { p.invuln = 1; w.step([...idle()] as never); }
    expect(w.mirror).toBe(0);
  });

  it('gives the golden deer to everybody who was there', () => {
    const { w, e } = meet(true);
    fell(w, e);
    run(w, 5);
    expect(w.finished).toBe(true);
    for (const p of w.players) expect(p.hero.mounts).toContain('deer');
    // The last fight always gives treasure from long ago, one piece each.
    const old = w.loot.filter((l) => l.item.from);
    expect(old.map((l) => l.owner).sort()).toEqual([0, 1]);
    for (const { item } of old) { expect([item.rarity, item.affixes.length, item.perks!.length]).toEqual([4, 5, 2]); expect(itemName(item)).toContain('的'); }
  });
});

describe('treasure from long ago', () => {
  it('comes at the latest after a few bosses, and is still there after loading', () => {
    const w = start();
    const [p] = w.players;
    w.travel(0);
    const gaps: number[] = [];
    let since = 0;
    for (let n = 0; n < 60; n++) {
      w.loot.length = 0;
      (w as unknown as { treasure(b: string[], at: object, level: number, wins: number, sure: boolean): void }).treasure(['mire'], { x: p.x, y: p.y }, 10, 0, false);
      since++;
      if (w.loot.length) { expect(w.loot[0].item.from).toBe('mire'); gaps.push(since); since = 0; } else expect(p.hero.unlucky).toBe(since);
    }
    expect(Math.max(...gaps)).toBeLessThanOrEqual(10);
    expect(gaps.length).toBeGreaterThan(10);
    const item = { ...w.loot.concat()[0]?.item };
    if (item.id !== undefined) { p.hero.bag = [item as never]; expect(readHero(JSON.parse(JSON.stringify(p.hero))).bag[0].from).toBe('mire'); }
    p.hero.unlucky = 3;
    expect(readSave(JSON.parse(JSON.stringify(w.save())))!.heroes[0].unlucky).toBe(3);
  });
});

describe('journeys from before there were ten lands', () => {
  const load = (which: keyof typeof old6) => { const w = new OpenWorld(3); w.become(readSave(JSON.parse(JSON.stringify(old6[which]))), 3); return w; };
  it('goes on in the middle, with everything that was done', () => {
    const w = load('mid');
    expect([w.landIndex, w.level, w.unlocked]).toEqual([4, 34, 4]);
    expect(old6.mid.places.map((p) => p?.sites)).toEqual(w.save().places.slice(0, 7).map((p) => p?.sites));
    // The staffs of water and wind came later and were put in.
    expect(w.players[0].hero.bag.length - 2).toBe(old6.mid.heroes[0].bag.length);
  });
  it('opens the eighth land for whoever had finished, and keeps later rounds as hard as they were', () => {
    for (const which of ['done', 'again'] as const) {
      const w = load(which);
      expect(w.unlocked).toBe(7);
      w.travel(7);
      run(w, 30);
      expect([w.landIndex, w.level]).toEqual([7, old6[which].level]);
      expect(w.threatLevel(10)).toBe(which === 'again' ? 42 : 10);
      const again = readSave(JSON.parse(JSON.stringify(w.save())))!;
      expect([again.land, again.lift]).toEqual([7, which === 'again' ? 32 : 0]);
    }
  });
});

describe('jokes', () => {
  it('has plenty for everybody, none twice and none too long for a bubble', () => {
    const lists = [JOKES, BARKS, LAST_WORDS, FALLS, DOWNS, OPENS, HAWKER, WAITS, ...Object.values(TAUNTS), ...Object.values(OWN_BARKS)];
    for (const list of lists) { expect(new Set(list).size).toBe(list.length); for (const line of list) expect(line.length).toBeLessThan(40); }
    for (const own of Object.values(TAUNTS)) expect(own.length).toBeGreaterThanOrEqual(16);
    expect(BARKS.length).toBeGreaterThanOrEqual(64);
  });
});

describe('the newer mounts', () => {
  const ride = (id: MountId) => {
    const w = start();
    const [p] = w.players;
    p.hero.mounts = [id]; p.hero.mount = id;
    w.refresh(p);
    p.x = p.px = w.land.map.start.x; p.y = p.py = w.land.map.start.y;
    w.enemies.length = 0;
    p.riding = true;
    const go = (seconds: number, c: Partial<Command> = {}, foe = false) => { for (let i = 0; i < seconds * 60; i++) { p.riding = true; if (foe) for (const e of w.enemies) { e.stun = 9; e.x = p.x + 40; e.y = p.y; } w.step([{ ...idleCommand(), ...c }, idleCommand()]); } };
    const foe = () => { const e = w.addEnemy('moss', p.x + 40, p.y); Object.assign(e, { state: 'move', awake: true, hp: 1e5, maxHp: 1e5, stun: 9 }); return e; };
    return { w, p, go, foe };
  };
  it('add something for whoever has chosen them', () => {
    for (const id of MOUNT_IDS) {
      const { p, w } = ride(id);
      const had = { ...p.build };
      p.hero.mount = null; w.refresh(p);
      expect(had, id).not.toEqual({ ...p.build });
    }
  });
  it('a turtle halves what hits it and stays under its rider', () => {
    const lost = (['turtle', 'snail'] as const).map((id) => { const { w, p } = ride(id); w.step([idleCommand(), idleCommand()]); p.riding = true; p.invuln = 0; p.hp = 200; p.guts = id === 'turtle' ? 6 : 1; w.hurtPlayer(p, 60, { x: p.x + 9, y: p.y }, 0); return [200 - p.hp, p.riding]; });
    expect(lost[0][1]).toBe(true);
    expect(lost[1][1]).toBe(false);
    expect(lost[0][0] as number).toBeLessThan((lost[1][0] as number) * 0.62);
  });
  it('a crab, a lion and a deer look after enemies by themselves', () => {
    for (const id of ['crab', 'lion', 'deer'] as const) { const { go, foe } = ride(id); const e = foe(); go(6, { mx: id === 'deer' ? 0.3 : 0 }, true); expect(e.hp, id).toBeLessThan(1e5); }
  });
  it('a panda eats while it stands, and a cat finds something on the way', () => {
    const { w, p, go } = ride('panda');
    p.hp = 100; go(2); expect(p.hp).toBeGreaterThan(100 + w.maxHp(p) * 0.06);
    const cat = ride('cat');
    const had = cat.p.hero.essence;
    cat.go(16, { mx: 0.4 });
    expect(cat.p.hero.essence + cat.w.pickups.filter((k) => k.kind === 'essence').length).toBeGreaterThan(had);
  });
});
