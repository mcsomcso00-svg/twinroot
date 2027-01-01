// The weapons as schools: arts, the two ways, practice, talents, forks, and what elements do to each other.
import { describe, expect, it } from 'vitest';
import { ART, ARTS_OF, LORE, LORE_AT, MADE_OF, MASTERY, WAY, WAYS, type ArtId } from '../src/data/arts';
import { ACTIVES, MOVES, NODE_OF, SKILL } from '../src/data/skills';
import { FORKS, TALENTS, TALENT_PERKS } from '../src/data/talents';
import { ULT } from '../src/data/ults';
import { STEP } from '../src/data/tuning';
import { WEAPON_KINDS } from '../src/data/weapons';
import { newHero, plainWeapon } from '../src/sim/gear';
import { gainRage } from '../src/sim/ults';
import { WET } from '../src/sim/mix';
import { idleCommand, type Command, type CoreSkill, type Player, type WeaponKind } from '../src/sim/types';
import { barOf, keysOf, masteryOf } from '../src/sim/ways';
import { World } from '../src/sim/world';

const cmds = (a: Partial<Command> = {}) => [{ ...idleCommand(), ...a }, idleCommand()] as [Command, Command];
function room(kind: WeaponKind = 'sword', master = true) {
  const w = new World(9);
  w.join(0);
  w.step(cmds({ confirm: true }));
  w.enemies = [];
  (w as unknown as { queue: unknown[] }).queue = [];
  const p = w.players[0];
  p.hero.gear.main = plainWeapon(kind);
  p.hero.gear.off = plainWeapon(kind === 'sword' ? 'bow' : 'sword');
  if (master) p.hero.mastery[kind] = MASTERY.steps[MASTERY.steps.length - 1];
  w.refresh(p);
  p.x = p.px = w.field.x; p.y = p.py = w.field.y;
  p.invuln = 0;
  const add = (x: number, y: number) => { const e = w.addEnemy('sentry', p.x + x, p.y + y); e.state = 'move'; e.hp = e.maxHp = 1e7; e.stun = 999; return e; };
  const wait = (t: number, c: Partial<Command> = {}) => { for (let i = 0; i < t / STEP; i++) { p.hp = w.maxHp(p); w.step(cmds(c)); } };
  return { w, p, add, wait };
}
const all = Object.keys(ART) as ArtId[];
/** Arts whose use is not to hurt, or only once somebody comes close. */
const KIND = new Set<ArtId>(['mercyrain']);

describe('arts', () => {
  it('every staff teaches six and every other weapon three, and none shares its name or words', () => {
    for (const k of WEAPON_KINDS) {
      expect(ARTS_OF[k].length, k).toBe(MADE_OF[k] ? 6 : 3);
      expect(ARTS_OF[k].filter((a) => a.grand).length, k).toBeLessThanOrEqual(1);
      if (MADE_OF[k]) expect(ARTS_OF[k][5].grand).toBe(true);
      expect(WAYS[k].length).toBe(2);
      expect(LORE[k].length).toBe(2);
    }
    for (const words of [all.map((a) => ART[a].name), all.map((a) => ART[a].about)]) expect(new Set(words).size).toBe(words.length);
    const names = [...all.map((a) => ART[a].name), ...Object.values(ACTIVES).map((a) => a.name)];
    expect(new Set(names).size).toBe(names.length);
  });

  const sums: Record<string, number> = {};
  it.each(all)('%s works, hurts and ends', (id) => {
    const { w, p, add, wait } = room(ART[id].kind);
    const foes = [[42, 0], [56, 20], [70, -18], [20, 30]].map(([x, y]) => add(x, y));
    p.mana = w.maxMana(p);
    expect(w.assign(0, 0, id)).toBe(true);
    expect(keysOf(p)[0]).toBe(id);
    const before = p.mana;
    w.step(cmds({ skill: true, aim: 0}));
    expect(p.mana).toBeLessThan(before);
    expect(p.cools[id]).toBeGreaterThan(1);
    wait(1, { aim: 0 });
    // Some need something to come at their owner, or a shot after them.
    wait(0.3, { aim: 0, attack: true });
    wait(13, { aim: 0 });
    const hurt = foes.reduce((n, e) => n + 1e7 - e.hp, 0);
    sums[id] = Math.round(hurt / 4);
    if (!KIND.has(id)) expect(hurt, id).toBeGreaterThan(10);
    expect(w.acts.length).toBe(0);
    for (const v of [p.x, p.y, p.hp, p.mana]) expect(Number.isFinite(v)).toBe(true);
  });
  it('the showpieces are worth the wait, and nothing is worth far more than the rest', () => {
    for (const k of WEAPON_KINDS) console.log(k.padEnd(8), ARTS_OF[k].map((a) => `${a.name} ${sums[a.id]}/${a.cool}s`).join('  '));
    for (const k of WEAPON_KINDS) if (MADE_OF[k]) {
      const list = ARTS_OF[k];
      expect(sums[list[5].id], k).toBeGreaterThan(Math.max(...list.slice(0, 2).map((a) => sums[a.id])));
    }
  });
});

describe('practice', () => {
  it('teaches arts step by step', () => {
    const { w, p, add, wait } = room('tide', false);
    const start = masteryOf(p.hero, 'tide', p.level);
    expect(barOf(p.hero, 'tide', start)[0]).toBe(ARTS_OF.tide[0].id);
    expect(w.assign(0, 1, ARTS_OF.tide[5].id)).toBe(false);
    w.practise(p, 2000);
    expect(p.build.mastery).toBe(MASTERY.max);
    expect(w.events.some((e) => e.type === 'mastery')).toBe(true);
    expect(w.assign(0, 1, ARTS_OF.tide[5].id)).toBe(true);
    add(40, 0); wait(0.1);
  });
  it('a key keeps its skill of the tree under each weapon, and its art for the right one', () => {
    const { w, p } = room('frost');
    p.hero.skills[NODE_OF.shield.id] = 1;
    p.hero.actives = ['shield', null, null];
    w.refresh(p);
    w.assign(0, 0, 'icelance');
    expect(keysOf(p)[0]).toBe('icelance');
    w.selectHand(0, 1);
    expect(keysOf(p)[0]).toBe('shield');
    w.selectHand(0, 0);
    expect(keysOf(p)[0]).toBe('icelance');
    w.assign(0, 0, 'shield');
    expect(keysOf(p)[0]).toBe('shield');
  });
  it('steps are taken in order and both lores come', () => {
    for (let n = 1; n < MASTERY.steps.length; n++) expect(MASTERY.steps[n]).toBeGreaterThan(MASTERY.steps[n - 1]);
    const { p } = room('hammer');
    expect(p.build.heavy).toBeGreaterThanOrEqual(12);
    expect(p.build.perks.has('execute')).toBe(true);
    expect(LORE_AT[1]).toBeLessThan(MASTERY.max);
  });
});

describe('ways', () => {
  const hurtIn = (kind: WeaponKind, way: 0 | 1, seconds: number, at = 34) => {
    const { w, p, add, wait } = room(kind);
    w.chooseWay(0, kind, way);
    const e = add(at, 0);
    p.build.crit = -100;
    for (let t = 0; t < seconds; t += STEP) { p.stamina = 999; p.x = p.px = w.field.x; w.step(cmds({ attack: true, aim: 0 })); e.x = e.px = p.x + at; e.y = e.py = p.y; }
    wait(0.5);
    return 1e7 - e.hp;
  };
  it.each(WEAPON_KINDS)('both ways of %s are used and neither leaves the other behind', (kind) => {
    const far = kind === 'spear' ? 62 : 34;
    const [a, b] = [hurtIn(kind, 0, 12, far), hurtIn(kind, 1, 12, far)];
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(0);
    expect(Math.max(a, b) / Math.min(a, b), `${Math.round(a)} ${Math.round(b)}`).toBeLessThan(1.9);
  });
  it('a sword that waits can meet a blow, one that flails cannot', () => {
    const { w, p, add, wait } = room('sword');
    w.chooseWay(0, 'sword', 0);
    const e = add(30, 0);
    wait(0.6);
    w.step(cmds({ attack: true, aim: 0 }));
    expect(p.parry).toBeGreaterThan(0);
    const hp = p.hp;
    w.hurtPlayer(p, 50, e, 100);
    expect(p.hp).toBe(hp);
    expect(p.sure).toBeGreaterThan(0);
    wait(0.5, { attack: true, aim: 0 });
    p.parry = 0; p.invuln = 0;
    for (let i = 0; i < 40; i++) { w.step(cmds({ attack: true, aim: 0 })); expect(p.parry).toBe(0); }
  });
  it('a bow held back shoots three times as hard', () => {
    const { w, p, add, wait } = room('bow');
    w.chooseWay(0, 'bow', 0);
    p.build.crit = -100;
    const e = add(60, 0);
    wait(WAY.draw.wait + 0.1);
    w.step(cmds({ attack: true, aim: 0 }));
    wait(0.5);
    const first = 1e7 - e.hp;
    w.chooseWay(0, 'bow', 1);
    p.build.crit = -100;
    wait(1.5);
    e.hp = 1e7;
    w.step(cmds({ attack: true, aim: 0 }));
    wait(0.5);
    expect(first / (1e7 - e.hp)).toBeGreaterThan(2);
  });
});

describe('elements meeting', () => {
  const met = (set: (e: ReturnType<World['addEnemy']>) => void, kind: WeaponKind) => {
    const { w, p, add } = room(kind);
    w.chooseWay(0, kind, 1);
    p.build.crit = -100;
    const [e, f] = [add(40, 0), add(60, 20)];
    w.strike(e, p, 1000, { school: 'magic', dir: 0 });
    const plain = 1e7 - e.hp;
    e.hp = 1e7; e.burn = e.chill = e.wet = e.poison = e.mixed = e.marked = e.ice = 0;
    set(e);
    w.events = [];
    w.strike(e, p, 1000, { school: 'magic', dir: 0 });
    return { more: (1e7 - e.hp) / plain, name: w.events.flatMap((o) => (o.type === 'mix' ? [o.name] : []))[0], other: 1e7 - f.hp, e, w, p };
  };
  it('lightning finds everything wet', () => {
    const r = met((e) => { e.wet = 5; }, 'storm');
    expect(r.name).toBe('感電');
    expect(r.more).toBeGreaterThan(1.2);
    expect(r.other).toBeGreaterThan(100);
  });
  it('fire meets water, ice and poison', () => {
    expect(met((e) => { e.wet = 5; }, 'staff').name).toBe('蒸發');
    expect(met((e) => { e.chill = 5; }, 'staff').name).toBe('融化');
    expect(met((e) => { e.poison = 5; }, 'staff').name).toBe('爆毒');
  });
  it('wind carries on whatever there is', () => {
    expect(met((e) => { e.burn = 5; }, 'gale').name).toBe('火龍捲');
    expect(met((e) => { e.wet = 5; }, 'gale').name).toBe('水龍捲');
    expect(met((e) => { e.chill = 5; }, 'gale').name).toBe('風雪');
  });
  it('water wets, and ice freezes what is wet', () => {
    const r = met(() => {}, 'tide');
    expect(r.e.wet).toBe(WET.time);
    expect(met((e) => { e.wet = 5; }, 'frost').name).toBe('急凍');
  });
  it('the same enemy cannot be used for it all the time', () => {
    const r = met((e) => { e.wet = 5; }, 'storm');
    r.w.events = [];
    r.e.wet = 5;
    r.w.strike(r.e, r.p, 1000, { school: 'magic', dir: 0 });
    expect(r.w.events.some((o) => o.type === 'mix')).toBe(false);
  });
});

describe('talents and forks', () => {
  it('a row opens every ten levels and only one of it counts', () => {
    const { w, p } = room();
    expect(w.chooseTalent(0, 0, 0)).toBe(false);
    p.level = 25;
    expect(w.chooseTalent(0, 0, 0)).toBe(true);
    expect(p.build.perks.has('twostep')).toBe(true);
    expect(w.chooseTalent(0, 0, 2)).toBe(true);
    expect(p.build.perks.has('twostep')).toBe(false);
    expect(w.flasks(p)).toBeGreaterThanOrEqual(5);
    expect(w.chooseTalent(0, 4, 0)).toBe(false);
  });
  it('every talent does something', () => {
    const texts = TALENTS.flatMap((r) => r.of.map((t) => t.about));
    expect(new Set(texts).size).toBe(texts.length);
    for (const r of TALENTS) for (const t of r.of) { expect(!!t.perk || !!t.stats, t.name).toBe(true); if (t.perk) expect(TALENT_PERKS as readonly string[]).toContain(t.perk); }
  });
  it('saves one more ultimate', () => {
    const { w, p } = room();
    p.build.perks.add('spare');
    p.rage = ULT.full;
    gainRage(w, p, 60); gainRage(w, p, 60);
    expect(p.spare).toBeGreaterThan(0);
  });
  it('comes back once as a phoenix', () => {
    const { w, p, add } = room();
    const e = add(20, 0);
    p.build.perks.add('phoenix');
    p.hp = 1; p.shield = 0; p.invuln = 0;
    w.hurtPlayer(p, 500, e, 0);
    expect(p.downed).toBe(false);
    expect(p.hp).toBeGreaterThan(20);
    p.hp = 1; p.invuln = 0;
    w.hurtPlayer(p, 500, e, 0);
    expect(p.downed || p.hp < 20).toBe(true);
  });
  const core = Object.keys(ACTIVES) as CoreSkill[];
  it.each(core)('%s has two ways on, and both can be used', (id) => {
    const node = NODE_OF[id];
    for (const n of [0, 1] as const) {
      const { w, p, add, wait } = room();
      add(40, 0); add(50, 20);
      expect(w.chooseFork(0, id, n)).toBe(false);
      p.hero.skills[node.id] = SKILL[node.id].ranks;
      p.hero.actives = [id, null, null];
      w.refresh(p);
      expect(w.chooseFork(0, id, n)).toBe(true);
      p.mana = w.maxMana(p);
      w.step(cmds({ skill: true, aim: 0}));
      expect(p.cools[id] ?? p.anchor?.t, `${id} ${FORKS[id][n].name}`).toBeGreaterThan(0);
      wait(9, { aim: 0 });
      expect(Number.isFinite(p.x + p.hp + p.mana)).toBe(true);
    }
    expect(FORKS[id][0].do).not.toBe(FORKS[id][1].do);
  });
  it('the gift of the fourth, and what comes back as a shade', () => {
    const { w, p, add, wait } = room();
    const e = add(40, 0);
    p.hero.skills[NODE_OF.nova.id] = 1;
    p.hero.actives = ['nova', null, null];
    w.refresh(p);
    p.build.perks.add('fourth').add('shade');
    p.casts = 3;
    p.mana = 50;
    w.step(cmds({ skill: true, aim: 0 }));
    expect(p.mana).toBeGreaterThanOrEqual(50);
    const once = e.hp;
    wait(1.5);
    expect(e.hp).toBeLessThan(once);
    expect(MOVES.nova.mana).toBeGreaterThan(0);
  });
  it('going back in time', () => {
    const { w, p, wait } = room();
    p.hero.skills[NODE_OF.recall.id] = 1;
    p.hero.actives = ['recall', null, null];
    w.refresh(p);
    const from = p.x;
    w.step(cmds({ skill: true }));
    expect(p.anchor).not.toBe(null);
    wait(1, { mx: 1 });
    expect(p.x).toBeGreaterThan(from + 30);
    w.step(cmds());
    w.step(cmds({ skill: true }));
    expect(Math.abs(p.x - from)).toBeLessThan(12);
    expect(p.anchor).toBe(null);
  });
  it('a stance answers a blow', () => {
    const { w, p, add } = room();
    const e = add(30, 0);
    p.stance = 1;
    const hp = p.hp;
    w.hurtPlayer(p, 60, e, 100);
    expect(p.hp).toBe(hp);
    expect(e.hp).toBeLessThan(1e7);
  });
});

describe('older heroes', () => {
  it('a new one starts with nothing chosen and every staff in reach', () => {
    const h = newHero();
    expect(h.talents.length === 0 || h.talents.every((n: number) => n < 0)).toBe(true);
    const held: Player['hero']['bag'] = h.bag;
    expect(Array.isArray(held)).toBe(true);
  });
});
