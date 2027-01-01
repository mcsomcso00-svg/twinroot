import { describe, expect, it } from 'vitest';
import { LANDS } from '../src/data/land';
import { MOUNTS } from '../src/data/joy';
import { BEAST_IDS, CHAPTER_HOW, GRUDGES, PATRONS, RIDDLES, ROVER, TALE, TALES, type BeastId } from '../src/data/tales';
import { keptBy, newHero, readHero } from '../src/sim/gear';
import { OpenWorld, readSave } from '../src/sim/openworld';
import { ORDERS } from '../src/sim/orders';
import { clearings, found, isOut, roverAt, trail } from '../src/sim/tales';
import { idleCommand, type Command } from '../src/sim/types';

const idle = (): [Command, Command] => [idleCommand(), idleCommand()];
function start(land = 0, two = false, known = 9, seed = 3) {
  const w = new OpenWorld(seed);
  w.join(0);
  if (two) w.join(1);
  const c = idle();
  c[0].confirm = true;
  w.step(c);
  w.known = known;
  w.level = 60;
  for (const p of w.players) p.level = 60;
  if (land) w.travel(land);
  for (const id of BEAST_IDS) w.tales[id] = 0;
  return w;
}
const clear = (w: OpenWorld) => { w.enemies = []; for (const p of w.players) { p.hp = w.maxHp(p); p.stamina = 100; if (p.downed) w.raiseUp(p); } };
const put = (w: OpenWorld, i: number, x: number, y: number) => { const p = w.players[i]; p.x = p.px = p.safeX = x; p.y = p.py = p.safeY = y; };
/** Brings everybody to a chapter and begins it. */
function begin(w: OpenWorld, id: BeastId) {
  const f = found(w).find((o) => o.id === id)!;
  expect(f, `${id} waits somewhere`).toBeTruthy();
  w.players.forEach((p, i) => p.active && put(w, i, f.x + i * 20, f.y + 10));
  clear(w);
  const c = idle();
  c[0].interact = true;
  w.step(c);
  w.step(idle());
  return f;
}

describe('the old stories', () => {
  it('lead through several lands and end with a beast, and nothing is told twice', () => {
    for (const id of BEAST_IDS) {
      const { chapters, from } = TALES[id];
      expect(new Set(chapters.map((c) => c.land)).size).toBe(3);
      expect(chapters[2].kind).toBe('duel');
      for (const c of chapters) { expect(LANDS[c.land]).toBeTruthy(); expect(c.hint.length).toBeGreaterThan(8); expect(CHAPTER_HOW[c.kind]).toBeTruthy(); }
      expect(chapters[2].land).toBeLessThanOrEqual(from + 1);
    }
    const lines = BEAST_IDS.flatMap((id) => [TALES[id].rumour, TALES[id].name, ...TALES[id].chapters.flatMap((c) => [c.name, c.hint, c.done])]);
    expect(new Set(lines).size).toBe(lines.length);
    const grudges = GRUDGES.flat();
    expect(new Set(grudges).size).toBe(grudges.length);
    expect(new Set(RIDDLES.map((r) => r[0])).size).toBe(RIDDLES.length);
    for (const r of RIDDLES) expect(new Set(r).size, r[0]).toBe(4);
  });

  it.each(LANDS.map((l, i) => [l.name, i] as const))('%s has room for its chapters, always in the same place', (_, i) => {
    const w = start(i);
    const spots = clearings(w.land);
    expect(spots.length).toBeGreaterThanOrEqual(4);
    for (const s of spots) expect(w.map.free(s.x, s.y, 20)).toBe(true);
    expect(clearings(start(i, false, 9, 99).land)).toEqual(spots);
  });

  it('are only heard of when somebody has come far enough, one after the other', () => {
    const w = start(0, false, 0);
    w.tales = {};
    expect(BEAST_IDS.some((id) => isOut(w, id))).toBe(false);
    w.known = 3;
    for (let i = 0; i < 60 * 9; i++) { clear(w); w.step(idle()); }
    expect(Object.keys(w.tales)).toEqual(['azure']);
    expect(w.track).toBe('azure');
    w.gossip = 0;
    for (let i = 0; i < 60 * 9; i++) { clear(w); w.step(idle()); }
    expect(Object.keys(w.tales)).toEqual(['azure', 'tiger']);
    expect(isOut(w, 'qilin')).toBe(false);
  });

  it('an old save at the fourth land can still go back for the first ones', () => {
    const w = start(3, false, 3);
    const s = JSON.parse(JSON.stringify(w.save()));
    delete s.tales; delete s.track; delete s.rover;
    for (const h of s.heroes) delete h.patron;
    const again = new OpenWorld(8, readSave(s));
    expect(again.tales).toEqual({});
    again.join(0);
    const c = idle(); c[0].confirm = true;
    again.step(c);
    for (let i = 0; i < 60 * 9; i++) { clear(again); again.step(idle()); }
    expect(again.tales.azure).toBe(0);
    expect(trail(again)).toMatchObject({ land: 0, at: null });
    expect(again.visit(0)).toBe(true);
    for (let i = 0; i < 60; i++) again.step(idle());
    expect(again.landIndex).toBe(0);
    expect(trail(again)!.at).toBeTruthy();
  });
});

describe('chapters', () => {
  it('shade: staying under the cloud', () => {
    const w = start(0);
    begin(w, 'azure');
    expect(w.tale?.kind).toBe('shade');
    for (let i = 0; i < 60 * 25 && w.tale; i++) { clear(w); put(w, 0, w.tale.at.x, w.tale.at.y); w.step(idle()); }
    expect(w.tales.azure).toBe(1);
    expect(w.players[0].hero.feats.tale).toBe(1);
    expect(w.players[0].hero.bag.length + w.loot.length).toBeGreaterThan(0);
  });
  it.each([false, true])('lever: two at once, or one and a statue (two players: %s)', (two) => {
    const w = start(1, two);
    w.tales.azure = 1;
    begin(w, 'azure');
    for (let i = 0; i < 60 * 80 && w.tale; i++) {
      clear(w);
      const s = w.tale;
      if (two) { put(w, 0, s.spots[0].x, s.spots[0].y); put(w, 1, s.spots[1].x, s.spots[1].y); }
      // Alone: to one until the statue stands, then over to the other.
      else { const to = s.statue < 0 ? 0 : 1 - s.statue; put(w, 0, s.spots[to].x, s.spots[to].y); }
      w.step(idle());
    }
    expect(w.tales.azure).toBe(2);
  });
  it('catch: three times, and it gets away in between', () => {
    const w = start(0);
    begin(w, 'tiger');
    for (let i = 0; i < 60 * 60 && w.tale; i++) { clear(w); if (i % 90 === 89) put(w, 0, w.tale.at.x, w.tale.at.y); w.step(idle()); }
    expect(w.tales.tiger).toBe(1);
  });
  it('guard: nobody may reach the bed for long', () => {
    const w = start(3);
    w.tales.tiger = 1;
    begin(w, 'tiger');
    for (let i = 0; i < 60 * 50 && w.tale; i++) { clear(w); w.step(idle()); }
    expect(w.tales.tiger).toBe(2);
    w.tales.tiger = 1;
    w.tale = null;
    const f = begin(w, 'tiger');
    // Nobody helps: it is trampled, and can be tried again.
    for (let i = 0; i < 60 * 50 && w.tale; i++) { w.players[0].invuln = 1; put(w, 0, f.x + 200, f.y); w.step(idle()); }
    expect(w.tale).toBeNull();
    expect(w.tales.tiger).toBe(1);
  });
  it('feed: takes what is there, and gives it back when it is left', () => {
    const w = start(1);
    const p = w.players[0];
    p.hero.food.greens = 2;
    const f = begin(w, 'scarlet');
    const c = idle(); c[0].interact = true;
    for (let i = 0; i < 4; i++) { clear(w); w.step(c); w.step(idle()); }
    expect(w.tale?.count).toBe(2);
    w.dropTale();
    expect(p.hero.food.greens).toBe(2);
    p.hero.food.greens = 9;
    for (let i = 0; i < 12 && w.tales.scarlet === 0; i++) { clear(w); put(w, 0, f.x, f.y + 10); w.step(c); w.step(idle()); }
    expect(w.tales.scarlet).toBe(1);
    expect(p.hero.food.greens).toBe(3);
  });
  it('riddle: standing on the right answer three times, and a wrong one calls friends', () => {
    const w = start(3);
    w.tales.scarlet = 1;
    begin(w, 'scarlet');
    let wrong = 0;
    for (let i = 0; i < 60 * 90 && w.tale; i++) {
      const s = w.tale;
      const right = s.order.indexOf(0);
      const to = s.asked.length === 1 ? (right + 1) % 3 : right;
      clear(w);
      put(w, 0, s.spots[to].x, s.spots[to].y);
      w.step(idle());
      wrong = Math.max(wrong, w.enemies.length);
    }
    expect(wrong).toBeGreaterThan(2);
    expect(w.tales.scarlet).toBe(2);
  });
  it('push: the lid rolls home', () => {
    const w = start(2);
    begin(w, 'deep');
    const d0 = Math.hypot(w.tale!.at.x - w.tale!.x, w.tale!.at.y - w.tale!.y);
    expect(d0).toBeGreaterThan(70);
    for (let i = 0; i < 60 * 60 && w.tale; i++) {
      const s = w.tale;
      const gap = Math.hypot(s.x - s.at.x, s.y - s.at.y) || 1;
      clear(w);
      put(w, 0, s.at.x - ((s.x - s.at.x) / gap) * 25, s.at.y - ((s.y - s.at.y) / gap) * 25);
      w.step(idle());
    }
    expect(w.tales.deep).toBe(1);
  });
});

describe('sacred beasts', () => {
  it.each(BEAST_IDS)('%s is won over, comes along and brings what it promised', (id) => {
    const land = TALES[id].chapters[2].land;
    const w = start(land);
    for (const o of BEAST_IDS) w.tales[o] = o === id ? 2 : 3;
    begin(w, id);
    expect(w.phase).toBe('fight');
    for (let i = 0; i < 60 * 6 && !w.lords.length; i++) { const p = w.players[0]; p.hp = w.maxHp(p); w.step(idle()); }
    expect(w.lords[0]?.boss).toBe(id);
    for (let i = 0; i < 60 * 90 && w.phase === 'fight'; i++) { const p = w.players[0]; p.hp = w.maxHp(p); p.downed = false; for (const e of w.lords) { e.guard = 0; e.hp = Math.min(e.hp, 1); w.seal = null; w.strike(e, p, 9999, { school: 'melee', heavy: false, dir: 0 }); } w.step(idle()); }
    expect(w.phase).toBe('explore');
    const { hero } = w.players[0];
    expect(w.tales[id]).toBe(3);
    expect(hero.feats[id]).toBe(1);
    expect(hero.patron).toBe(id);
    expect(hero.mounts.some((m) => !MOUNTS[m].weight)).toBe(true);
    expect([...hero.bag, ...w.loot.map((l) => l.item)].some((i) => keptBy(i) === id)).toBe(true);
    for (let i = 0; i < 60 * 12; i++) { clear(w); w.step(idle()); }
    // It can be met again, and is stronger then.
    expect(found(w).some((f) => f.id === id)).toBe(true);
    expect(w.quarry(id).wins).toBe(1);
  });
  it.each(BEAST_IDS)('%s joins in with an ultimate', (id) => {
    const w = start(0);
    const [p] = w.players;
    p.hero.feats[id] = 1;
    expect(ORDERS.patron(w, 0, id)).toBe(true);
    for (const [stat, v] of Object.entries(PATRONS[id].gives)) expect(p.build[stat as 'power'], stat).toBeGreaterThanOrEqual(v as number);
    clear(w);
    put(w, 0, w.land.shrines[0].x, w.land.shrines[0].y + 300);
    const e = w.settleEnemy('moss', p.x + 60, p.y, 200);
    e.stun = 99;
    p.rage = 100;
    const hp = e.hp;
    w.events.length = 0;
    let seen = false;
    for (let i = 0; i < 240; i++) { const c = idle(); if (i === 1) c[0].ult = true; p.hp = w.maxHp(p); e.stun = 99; w.step(c); seen ||= w.events.some((o) => o.type === 'patron'); }
    expect(seen).toBe(true);
    expect(e.hp).toBeLessThan(hp);
    expect(ORDERS.patron(w, 0, id === 'azure' ? 'tiger' : 'azure')).toBe(false);
    expect(readHero(JSON.parse(JSON.stringify(p.hero))).patron).toBe(id);
  });
  it('a beast that was never met does not come along', () => {
    expect(readHero({ ...newHero(), patron: 'azure' }).patron).toBeNull();
  });
});

describe('the one with the cart', () => {
  it('moves around, remembers, and is somewhere else after a beating', () => {
    const w = start(1);
    const seen = new Set<string>();
    for (let n = 0; n < 40; n++) { w.time = n * ROVER.stay + 5; const at = roverAt(w); seen.add(at ? `${at.x}` : 'away'); }
    expect(seen.size).toBeGreaterThan(3);
    expect(seen.has('away')).toBe(true);
    let n = 0;
    do w.time = ++n * ROVER.stay + 5; while (!roverAt(w));
    const at = roverAt(w)!;
    put(w, 0, at.x, at.y + 12);
    clear(w);
    const c = idle(); c[0].interact = true;
    w.step(c);
    expect(w.lair?.id).toBe('rover');
    for (let i = 0; i < 60 * 90 && w.phase === 'fight'; i++) { const p = w.players[0]; p.hp = w.maxHp(p); for (const e of w.lords) { e.guard = 0; e.hp = Math.min(e.hp, 1); w.seal = null; w.strike(e, p, 9999, { school: 'melee', heavy: false, dir: 0 }); } w.step(idle()); }
    expect(w.phase).toBe('explore');
    expect(w.wins['road/rover']).toBe(1);
    expect(roverAt(w)).toBeNull();
    const again = new OpenWorld(1, readSave(JSON.parse(JSON.stringify(w.save()))));
    expect(again.rover.last).toBe(0);
    expect(again.wins['road/rover']).toBe(1);
  });
});

it('two devices see the same chapter', () => {
  const run = () => {
    const w = start(0, true);
    begin(w, 'azure');
    const c = idle();
    for (let i = 0; i < 60 * 16; i++) { c[0].mx = Math.sign(Math.round(w.tale ? w.tale.at.x - w.players[0].x : 0)); c[0].my = Math.sign(Math.round(w.tale ? w.tale.at.y - w.players[0].y : 0)); c[1].attack = i % 20 === 0; w.step(c); }
    return JSON.stringify([w.players.map((p) => [p.x, p.y, p.hp]), w.enemies.map((e) => [e.x, e.y, e.hp]), w.tale?.at, w.tales]);
  };
  expect(run()).toBe(run());
});
void TALE;
