import { describe, expect, it } from 'vitest';
import { TRAIT_IDS, type TraitId } from '../src/data/traits';
import { ULT, ULTS } from '../src/data/ults';
import { WEAPON_KINDS } from '../src/data/weapons';
import { plainWeapon } from '../src/sim/gear';
import { bossKey, OpenWorld, readSave } from '../src/sim/openworld';
import { grant } from '../src/sim/traits';
import { ultName } from '../src/sim/ults';
import { idleCommand, type Command, type EnemyKind } from '../src/sim/types';
import { World } from '../src/sim/world';

const cmds = (a: Partial<Command> = {}) => [{ ...idleCommand(), ...a }, idleCommand()] as [Command, Command];

function room(seed = 4) {
  const w = new World(seed);
  w.join(0);
  w.step(cmds({ confirm: true }));
  w.enemies = [];
  (w as unknown as { queue: unknown[] }).queue = [];
  const add = (kind: EnemyKind, x: number, y: number) => { const e = w.addEnemy(kind, x, y); e.state = 'move'; return e; };
  // Somebody who never dies keeps the fight going.
  const keep = add('nest', 60, 60);
  keep.hp = keep.maxHp = 1e9;
  return { w, p: w.players[0], add };
}
const run = (w: World, seconds: number, c: Partial<Command> = {}) => { for (let i = 0; i < seconds * 60; i++) { w.players[0].hp = w.maxHp(w.players[0]); w.players[0].downed = false; w.step(cmds(c)); } };

describe('monsters with a trait', () => {
  it.each(TRAIT_IDS)('%s works without breaking anything', (id: TraitId) => {
    const { w, p, add } = room();
    const names = new Set<string>();
    for (let i = 0; i < 3; i++) { const e = add('moss', p.x + 60, p.y + i * 20); e.maxHp = e.hp = 400; grant(w, e, id); e.hp = 150; }
    for (let i = 0; i < 12; i++) { run(w, 1); for (const v of w.events) if (v.type === 'cast') names.add(v.name); w.events.length = 0; }
    for (const e of w.enemies) if (e.kind === 'moss') e.hp = 1;
    run(w, 6, { attack: true });
    for (const v of w.events) if (v.type === 'cast') names.add(v.name);
    if (!['swift', 'venom', 'leech', 'warden'].includes(id)) expect(names.size, id).toBeGreaterThan(0);
    expect(w.enemies.length).toBeLessThan(40);
  });

  it('gives nothing for the pieces of one that has split', () => {
    const { w, p, add } = room();
    const e = add('moss', p.x + 20, p.y);
    grant(w, e, 'split');
    e.hp = 1;
    run(w, 0.4, { attack: true });
    const parts = w.enemies.filter((o) => o.kin === e.id);
    expect(parts.length).toBe(2);
    expect(parts.every((o) => o.size < 1 && !o.traits.length)).toBe(true);
  });
});

describe('aiming without a mouse', () => {
  it('prefers whoever stands where the keys point', () => {
    const { w, p, add } = room();
    p.weapon = 'bow'; p.hero.gear.main = plainWeapon('bow');
    const near = add('sentry', p.x - 60, p.y);
    const far = add('sentry', p.x + 110, p.y);
    expect(w.prey(p, 280, null)!.id).toBe(near.id);
    expect(w.prey(p, 280, 0)!.id).toBe(far.id);
    // Nobody up there: running away still shoots at the one behind.
    expect(w.prey(p, 280, -Math.PI / 2)!.id).toBe(near.id);
  });

  it('goes through the targets with every press and then lets go', () => {
    const { w, p, add } = room();
    const a = add('sentry', p.x - 60, p.y);
    const b = add('sentry', p.x + 110, p.y);
    a.stun = b.stun = 99;
    const seen: number[] = [];
    for (let i = 0; i < 3; i++) { w.step(cmds({ lock: true })); seen.push(p.lock); if (p.lock >= 0) expect(w.prey(p, 280, 0)!.id).toBe(p.lock); }
    expect(seen.slice(0, 2)).toEqual([a.id, b.id]);
    w.step(cmds({ lock: true }));
    w.enemies = w.enemies.filter((e) => e !== a && e !== b);
    w.step(cmds());
    expect(p.lock).toBe(-1);
  });
});

describe('ultimates', () => {
  const all = WEAPON_KINDS.flatMap((k) => ([0, 1, 2] as const).map((n) => [ULTS[k][n].name, k, n] as const));

  it.each(all)('%s hits hard, ends, and starts the gauge again', (_name, kind, n) => {
    const { w, p, add } = room(9);
    p.hero.gear.main = plainWeapon(kind);
    p.hero.ults[kind] = n;
    w.refresh(p);
    const e = add('sentry', p.x + 70, p.y);
    e.hp = e.maxHp = 1e7;
    e.stun = 999;
    w.step(cmds({ ult: true }));
    expect(w.acts.length).toBe(0);
    p.rage = ULT.full;
    w.step(cmds({ ult: true }));
    expect(w.acts.length).toBe(1);
    run(w, 14);
    expect(w.acts.length).toBe(0);
    const dealt = e.maxHp - e.hp;
    console.log(kind, n, _name, dealt);
    expect(dealt).toBeGreaterThan(120);
    expect(p.rage).toBeLessThan(55);
  });

  it('is named after the elements of the loadout', () => {
    const { p } = room();
    expect(ultName(p)).toBe('千刃迴旋・刀刀見紅');
    p.build.perks.add('ember').add('static');
    expect(ultName(p)).toBe('千刃迴旋・火蓮・連環電閃');
    expect(ultName(p, true)).toBe('千刃迴旋・火蓮');
  });

  it('becomes something larger when both let go together', () => {
    const { w, p } = room();
    w.join(1);
    p.rage = w.players[1].rage = ULT.full;
    w.step([{ ...idleCommand(), ult: true }, idleCommand()]);
    w.step([idleCommand(), { ...idleCommand(), ult: true }]);
    expect(w.acts.map((a) => a.id)).toContain('duo');
  });
});

describe('going back to a boss', () => {
  const start = () => {
    const w = new OpenWorld(3, null);
    w.join(0);
    w.step(cmds({ confirm: true }));
    return w;
  };
  const beat = (w: OpenWorld) => {
    for (let i = 0; i < 60 * 50 && (w.phase !== 'explore' || w.party); i++) {
      w.players[0].hp = w.maxHp(w.players[0]);
      for (const e of w.enemies) { if (e.state !== 'spawn') { e.calls = 1; e.hp = 0; } }
      w.step(cmds());
    }
  };

  /** Setting out takes a moment. */
  const arrive = (w: OpenWorld) => { for (let i = 0; i < 60 && w.leaving; i++) w.step(cmds()); };

  it('is only possible after the first win, and harder every time', () => {
    const w = start();
    expect(w.visit(0, 0)).toBe(false);
    w.sites[0] = true;
    w.wins[bossKey(0, 0)] = 1;
    const bonus = { ...w.bonus };
    const levels: number[] = [];
    for (let n = 1; n < 4; n++) {
      const next = w.rival(0, 0);
      expect(next.marks.length).toBe(n);
      expect(w.visit(0, 0)).toBe(true);
      arrive(w);
      expect([w.phase, w.rematch, w.marks.size]).toEqual(['fight', true, n]);
      for (let i = 0; i < 240; i++) w.step(cmds());
      expect(w.lords[0].level).toBe(next.level);
      levels.push(next.level);
      beat(w);
      expect([w.phase, w.rematch, w.marks.size, w.winsAt(0, 0)]).toEqual(['explore', false, 0, n + 1]);
    }
    expect(levels[2]).toBeGreaterThan(levels[1]);
    expect(levels[1]).toBeGreaterThan(levels[0]);
    // Lasting strength only comes from the first time.
    expect(w.bonus).toEqual(bonus);
    expect(readSave(JSON.parse(JSON.stringify(w.save())))!.wins[bossKey(0, 0)]).toBe(4);
  }, 60000);

  it('travels to lands that are known, and nowhere else', () => {
    const w = start();
    expect(w.visit(2)).toBe(false);
    w.known = 2;
    w.wins[bossKey(2, 0)] = 1;
    w.unlocked = 0;
    expect(w.visit(2)).toBe(true);
    arrive(w);
    expect(w.landIndex).toBe(2);
    // The story there has not begun yet, but the old boss can be fought.
    expect(w.open(0)).toBe(false);
    expect(w.visit(2, 0)).toBe(true);
    arrive(w);
    expect(w.phase).toBe('fight');
    expect(w.visit(0)).toBe(false);
  }, 60000);

  it('knows from an old save who has been beaten', () => {
    const w = start();
    w.sites[0] = true;
    const old = { ...JSON.parse(JSON.stringify(w.save())), version: 4 };
    delete old.wins; delete old.known;
    const s = readSave(old)!;
    expect([s.version, s.wins[bossKey(0, 0)], s.known]).toEqual([7, 1, 0]);
    const again = readSave({ ...old, cycle: 1 })!;
    expect(again.known).toBe(7);
    expect(again.wins[bossKey(6, 0)]).toBe(1);
  });
});

describe('fair fights', () => {
  it('never lets one blow take everything', () => {
    const { w } = room();
    const p = w.players[0];
    Object.assign(p, { hp: w.maxHp(p), invuln: 0, shield: 0 });
    expect(w.hurtPlayer(p, 1e6, { x: p.x + 5, y: p.y }, 0)).toBe(true);
    expect(p.downed).toBe(false);
    expect(p.hp).toBeGreaterThan(w.maxHp(p) * 0.25);
  });

  it('opens the other ultimates of a weapon at their levels', () => {
    const { w } = room();
    w.level = ULT.from[1] - 1;
    expect(w.chooseUlt(0, 'bow', 1)).toBe(false);
    w.level = ULT.from[1];
    expect(w.chooseUlt(0, 'bow', 1)).toBe(true);
    expect(w.players[0].hero.ults.bow).toBe(1);
    expect(w.chooseUlt(0, 'bow', 2)).toBe(false);
    w.level = ULT.from[2];
    expect(w.chooseUlt(0, 'bow', 2)).toBe(true);
  });
});
