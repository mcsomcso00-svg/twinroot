// Keepsakes of bosses, gems, and changing one bonus.
import { describe, expect, it } from 'vitest';
import { BASES } from '../src/data/gear';
import { BOSSES } from '../src/data/bosses';
import { GEM_IDS, GEMS, KEEPSAKES, rerollCost, SPOIL } from '../src/data/spoils';
import { itemName, itemStats, keepsakeItem, keptBy, newHero, readHero, rollItem, socketsOf } from '../src/sim/gear';
import { ORDERS } from '../src/sim/orders';
import { spur } from '../src/sim/spoils';
import { OpenWorld } from '../src/sim/openworld';
import { idleCommand, type BossId, type Command } from '../src/sim/types';

const IDS = Object.keys(KEEPSAKES) as BossId[];
const cmd = (c: Partial<Command> = {}): Command => ({ ...idleCommand(), ...c });
function room(wear?: BossId) {
  const w = new OpenWorld(9, null);
  w.join(0);
  w.step([cmd({ confirm: true }), cmd()]);
  const p = w.players[0];
  w.enemies.length = 0;
  p.x = p.px = w.land.map.start.x; p.y = p.py = w.land.map.start.y;
  if (wear) { const item = { ...keepsakeItem(() => 0.5, wear, 5), id: 999 }; p.hero.gear[KEEPSAKES[wear].slot] = item; w.refresh(p); }
  const foe = (x = 40, y = 0, hp = 1e6) => { const e = w.addEnemy('moss', p.x + x, p.y + y); Object.assign(e, { state: 'move', awake: true, hp, maxHp: hp, stun: 99 }); return e; };
  const go = (n: number, c: Partial<Command> = {}) => { for (let i = 0; i < n; i++) { p.mana = p.stamina = 999; w.step([cmd(c), cmd()]); } };
  return { w, p, foe, go };
}

describe('keepsakes', () => {
  it('has one of every boss, all different', () => {
    expect(IDS.sort()).toEqual((Object.keys(BOSSES) as BossId[]).sort());
    for (const k of ['name', 'about', 'move', 'text'] as const) expect(new Set(IDS.map((id) => KEEPSAKES[id][k])).size).toBe(IDS.length);
    expect(new Set(BASES.map((b) => b.id)).size).toBe(BASES.length);
  });
  it('never lies around by itself', () => {
    let n = 1;
    const random = () => (n = (n * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 4000; i++) expect(keptBy(rollItem(random, 20))).toBeUndefined();
  });
  it.each(IDS)('%s does what it promises', (id) => {
    const { w, p, foe, go } = room(id);
    const plan = KEEPSAKES[id];
    const list = [foe(36), foe(60, 20), foe(-40, 20), foe(50, -25), foe(20, 40)];
    const start = list.reduce((s, e) => s + e.hp, 0);
    const seen: string[] = [];
    const watch = () => { for (const e of w.events) if (e.type === 'spoil') seen.push(e.boss); w.events.length = 0; };
    p.shield = 0;
    let harm = 0;
    for (let i = 0; i < plan.n && !seen.length; i++) {
      const before = list.reduce((s, e) => s + e.hp, 0);
      if (plan.on === 'hit' || plan.on === 'crit') w.strike(list[0], p, 5, { school: 'melee', dir: 0, sure: plan.on === 'crit' });
      if (plan.on === 'kill') w.strike(foe(200, 90, 1), p, 99, { school: 'melee', dir: 0 });
      if (plan.on === 'skill') spur(w, p, 'skill');
      if (plan.on === 'dodge') { go(1, { dodge: true }); go(45); }
      if (plan.on === 'jump') { go(1, { jump: true }); go(60); }
      if (plan.on === 'hurt') { p.invuln = 0; p.hp = w.maxHp(p); w.hurtPlayer(p, 5, list[0], 0); }
      if (plan.on === 'ult') { p.rage = 100; go(1, { ult: true }); }
      if (plan.on === 'beat') go(5);
      if (plan.on === 'hit' || plan.on === 'crit') harm += before - list.reduce((s, e) => s + e.hp, 0);
      watch();
    }
    expect(seen).toContain(id);
    for (let i = 0; i < 200; i++) { for (const e of list) e.stun = 99; go(1); watch(); }
    const end = list.reduce((s, e) => s + e.hp, 0);
    if (!['tick', 'white', 'neon'].includes(id)) expect(start - end).toBeGreaterThan(harm + 1);
    expect(w.acts).toHaveLength(0);
  });
  it('rests between two times', () => {
    const { w, p, foe, go } = room('forge');
    foe();
    const hurt = () => { p.invuln = 0; p.hp = w.maxHp(p); w.events.length = 0; w.hurtPlayer(p, 5, { x: p.x, y: p.y }, 0); return w.events.some((e) => e.type === 'spoil'); };
    expect(hurt()).toBe(true);
    expect(hurt()).toBe(false);
    for (let i = 0; i < KEEPSAKES.forge.cool * 60 + 2; i++) go(1);
    expect(hurt()).toBe(true);
  });
  it('comes at the latest after a few wins, and never twice', () => {
    const { w, p } = room();
    const after = () => (w as unknown as { keepsake(b: BossId[], at: object, l: number, n: number): void }).keepsake(['mire'], { x: p.x, y: p.y }, 5, 0);
    const found = () => w.loot.filter((d) => keptBy(d.item) === 'mire').length;
    for (let i = 0; i <= SPOIL.sure && !found(); i++) after();
    expect(found()).toBe(1);
    expect(Object.values(p.hero.gems).reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
    p.hero.bag.push(w.loot.find((d) => keptBy(d.item))!.item);
    for (let i = 0; i < 20; i++) after();
    expect(found()).toBe(1);
  });
});

describe('the workshop', () => {
  const ready = () => { const r = room(); const { p } = r; p.hero.gear.body = { ...rollItem(() => 0.3, 12, 4, 'body'), id: 500 }; r.w.refresh(p); return r; };
  it('sets gems, and gives the oldest back when full', () => {
    const { w, p } = ready();
    const item = p.hero.gear.body!;
    expect(ORDERS.gem(w, 0, 'body', 'ruby')).toBe(false);
    p.hero.gems = { ruby: 1, pearl: 2 };
    const power = p.build.power;
    expect(ORDERS.gem(w, 0, 'body', 'ruby')).toBe(true);
    expect(p.build.power).toBeGreaterThan(power);
    for (let i = 0; i < socketsOf(item); i++) expect(ORDERS.gem(w, 0, 'body', 'pearl')).toBe(true);
    expect(item.gems).toEqual(Array(socketsOf(item)).fill('pearl'));
    expect(p.hero.gems).toEqual({ ruby: 1 });
    expect(ORDERS.gem(w, 0, 'body', 'junk' as never)).toBe(false);
  });
  it('gives gems back when something is taken apart', () => {
    const { w, p } = ready();
    p.hero.bag.push({ ...rollItem(() => 0.3, 12, 4, 'body'), id: 777, gems: ['jade', 'jade'] });
    w.salvage(0, 777);
    expect(p.hero.gems.jade).toBe(2);
  });
  it('changes one bonus for essence, dearer every time', () => {
    const { w, p } = ready();
    const item = p.hero.gear.body!;
    p.hero.essence = 0;
    expect(ORDERS.reroll(w, 0, 'body', 0)).toBe(false);
    p.hero.essence = 5000;
    const old = item.affixes.map((a) => a.stat);
    expect(ORDERS.reroll(w, 0, 'body', 1)).toBe(true);
    expect(item.affixes[1].stat).not.toBe(old[1]);
    expect(item.affixes.filter((_, i) => i !== 1).map((a) => a.stat)).toEqual(old.filter((_, i) => i !== 1));
    expect(new Set(item.affixes.map((a) => a.stat)).size).toBe(item.affixes.length);
    expect(5000 - p.hero.essence).toBe(rerollCost(4, item.level, 0));
    expect(rerollCost(4, 12, 1)).toBeGreaterThan(rerollCost(4, 12, 0));
    expect(ORDERS.reroll(w, 0, 'body', 99)).toBe(false);
  });
  it('is saved, and nonsense is dropped', () => {
    const h = newHero();
    h.gear.charm = { ...keepsakeItem(() => 0.4, 'kraken', 9), id: 300, gems: ['ruby'] };
    h.gems = { opal: 3 };
    const back = readHero(JSON.parse(JSON.stringify(h)));
    expect(back.gear.charm).toEqual(h.gear.charm);
    expect(back.gems).toEqual({ opal: 3 });
    const bad = JSON.parse(JSON.stringify(h));
    bad.gear.charm.gems = ['ruby', 'junk', 'ruby', 'ruby'];
    bad.gems = { opal: -3, junk: 9 };
    expect(readHero(bad).gear.charm!.gems).toEqual(['ruby', 'ruby']);
    expect(readHero(bad).gems).toEqual({});
    expect(itemName(h.gear.charm)).toContain('墨囊吊墜');
  });
  it('every gem adds something of its own', () => {
    expect(new Set(GEM_IDS.map((g) => GEMS[g].stat)).size).toBe(GEM_IDS.length);
    for (const g of GEM_IDS) { const plain = { ...rollItem(() => 0.3, 12, 4, 'body'), id: 1, affixes: [] }; const s = GEMS[g].stat; expect(itemStats({ ...plain, gems: [g] })[s]! - (itemStats(plain)[s] ?? 0)).toBeGreaterThan(0); }
  });
});
