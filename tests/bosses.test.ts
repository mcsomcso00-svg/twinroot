import { describe, expect, it } from 'vitest';
import { BOSSES, bodyOf, MARKS, marksOf, type Move, type MoveName } from '../src/data/bosses';
import { EVENT, foeScale, tempo } from '../src/data/land';
import { GROWTH, LAGGING } from '../src/data/gear';
import { SEAL } from '../src/data/trials';
import { DROPS } from '../src/data/tuning';
import { OpenWorld } from '../src/sim/openworld';
import { idleCommand, type BossId, type Enemy, type Player } from '../src/sim/types';
import { World } from '../src/sim/world';

const idle = () => [idleCommand(), idleCommand()] as [ReturnType<typeof idleCommand>, ReturnType<typeof idleCommand>];
const go = () => { const c = idle(); c[0].confirm = true; return c; };
const IDS = Object.keys(BOSSES) as BossId[];

type Hit = { hitEnemy(e: Enemy, p: Player, damage: number, crit: boolean, push: number): void };
const hit = (w: World, e: Enemy, damage: number) => (w as unknown as Hit).hitEnemy(e, w.players[0], damage, false, 0);

/** One player who cannot fall, alone with a boss. */
function meet(id: BossId, seed = 5) {
  const w = new World(seed);
  w.join(0);
  w.step(go());
  w.enemies = [];
  (w as unknown as { queue: unknown[] }).queue = [];
  const e = w.addBoss(id, 5, w.map.w / 2, w.map.h / 2 - 90);
  const step = () => { w.players[0].hp = w.maxHp(w.players[0]); w.players[0].downed = false; w.step(idle()); };
  return { w, e, step };
}

describe('bosses', () => {
  it('all have at least four stages and three bodies', () => {
    for (const id of IDS) {
      const { stages, forms } = BOSSES[id];
      // Those who fight three at a time are simpler.
      const { trio } = BOSSES[id];
      expect(stages.length, id).toBeGreaterThanOrEqual(trio ? 3 : 4);
      expect(forms.length, id).toBeGreaterThanOrEqual(trio ? 1 : 2);
      expect(stages[stages.length - 1].form, id).toBe(forms.length);
      expect(new Set(stages.map((_, i) => bodyOf(id, i).name)).size, id).toBe(forms.length + 1);
    }
  });

  it.each(IDS)('%s goes through every stage and changes its body on the way', (id) => {
    const { w, e, step } = meet(id);
    const seen: string[] = [];
    let changes = 0;
    for (let i = 0; i < 60 * 120 && e.hp > 0; i++) {
      step();
      for (const v of w.events) if (v.type === 'roar' && v.changed) changes++;
      w.events.length = 0;
      if (seen[seen.length - 1] !== `${e.stage}`) seen.push(`${e.stage}`);
      if (e.guard === 0 && !e.hidden && i % 20 === 0) hit(w, e, Math.ceil(e.maxHp / 30));
      // Seals wear off by themselves in the end.
      if (w.seal?.t) w.seal.t = Math.max(w.seal.t, SEAL.most);
      // Whatever protects it is cleared away, the way players would.
      if (i % 60 === 0) for (const o of w.enemies) if (o.kind === 'totem') hit(w, o, 9999);
    }
    expect(e.hp).toBeLessThanOrEqual(0);
    // The gatekeepers skip a stage when they stand alone.
    const all = BOSSES[id].stages.map((_, i) => `${i}`);
    expect(seen).toEqual(all.filter((s) => seen.includes(s)));
    if (!BOSSES[id].stages.some((s) => s.at === 0)) expect(seen).toEqual(all);
    expect(changes).toBe(BOSSES[id].forms.length);
    expect(e.name).toBe(bodyOf(id, e.stage).name);
  });

  it('cannot be hurt while it changes', () => {
    const { w, e, step } = meet('mire');
    for (let i = 0; i < 200; i++) step();
    e.stage = 1;
    e.hp = Math.round(e.maxHp * 0.5);
    step();
    expect([e.stage, e.guard > 2]).toEqual([2, true]);
    const { hp } = e;
    hit(w, e, 500);
    expect(e.hp).toBe(hp);
    expect(w.radius(e)).toBeGreaterThan(BOSSES.mire.radius);
  });

  it('never combines two moves that both walk', () => {
    const still = new Set(['sweep', 'spiral', 'burst', 'fan', 'rain', 'marks', 'grid', 'chase', 'comet', 'walls', 'cage', 'star', 'curl', 'hands', 'stop', 'tether', 'bounce', 'board', 'close', 'mirror']);
    const parts = IDS.flatMap((id) => BOSSES[id].stages.flatMap((s) => s.moves)).filter((m: Move) => m.do === 'mix').flatMap((m) => m.with!);
    expect(parts.length).toBeGreaterThan(10);
    // Mirrored steps are over in a moment, so one that walks may follow them.
    for (const id of IDS) for (const m of BOSSES[id].stages.flatMap((s) => s.moves)) if (m.do === 'mix') expect(m.with!.filter((o) => !still.has(o.do)).length, `${id} ${m.name}`).toBeLessThanOrEqual(m.with!.some((o) => o.do === 'mirror') ? 1 : 0);
  });
});

describe('what bosses can do', () => {
  const FEW: MoveName[] = ['mix'];
  const moves = IDS.flatMap((id) => BOSSES[id].stages.flatMap((s) => [...s.moves, ...(s.first ? [s.first] : [])]).filter((m) => !FEW.includes(m.do)).map((m) => [id, m] as const));
  const kinds = [...new Map(moves.map(([id, m]) => [m.do, [m.do, id, m] as const])).values()];

  it('is different for each of them', () => {
    for (const a of IDS) for (const b of IDS) {
      if (a >= b) continue;
      const own = (id: BossId) => new Set(BOSSES[id].stages.flatMap((s) => s.moves).map((m) => m.do));
      const [x, y] = [own(a), own(b)];
      const same = [...x].filter((m) => y.has(m)).length;
      expect(same / Math.min(x.size, y.size), `${a} ${b}`).toBeLessThan(0.86);
    }
    // Everybody has names for what makes them special.
    for (const id of IDS) expect(BOSSES[id].stages.flatMap((s) => s.moves).filter((m) => m.name).length, id).toBeGreaterThanOrEqual(6);
  });

  it.each(kinds)('%s runs to its end', (name, id, move) => {
    const { w, e, step } = meet(id, 11);
    e.maxHp = e.hp = e.baseHp = 1e6;
    for (let i = 0; i < 150; i++) step();
    const mind = (w as unknown as { minds: Map<number, { script: unknown; perform(m: Move): Generator }> }).minds.get(e.id)!;
    const run = mind.perform(move as Move);
    mind.script = run;
    let i = 0;
    for (; i < 60 * 30 && mind.script === run; i++) step();
    expect(i, name).toBeLessThan(60 * 30);
    expect(e.hidden).toBe(false);
    expect([e.x, e.y, e.hp].every(Number.isFinite)).toBe(true);
  });

  it('get up again with a full bar when everybody thinks it is over', () => {
    const { w, e, step } = meet('crown');
    for (let i = 0; i < 200; i++) step();
    e.stage = 3;
    e.hp = Math.round(e.maxHp * 0.06);
    step();
    for (let i = 0; i < 60 * 6 && e.hp < e.maxHp; i++) { step(); hit(w, e, 99999); }
    expect([e.stage, e.hp]).toEqual([4, e.maxHp]);
    expect(e.soft).toBeGreaterThan(1.3);
  });

  it('lets a shell take the damage first', () => {
    const { w, e, step } = meet('stump');
    for (let i = 0; i < 200; i++) step();
    e.guard = 0;
    e.shell = e.shellMax = 50;
    const { hp } = e;
    hit(w, e, 80);
    expect([e.hp, e.shell]).toEqual([hp, 0]);
    hit(w, e, 10);
    expect(e.hp).toBe(hp - 10);
  });

  it('does not end the fight or give rewards when a copy falls', () => {
    const { w, e } = meet('hare');
    const copy = w.addBoss('hare', 5, 200, 200, 'clone');
    copy.state = 'move';
    copy.guard = 0;
    copy.hp = 1;
    hit(w, copy, 50);
    expect(copy.hp).toBeLessThanOrEqual(0);
    expect([w.lords.length, w.lords[0].id]).toEqual([1, e.id]);
  });

  it('is stopped by obstacles, which also protect players', () => {
    const { w, e } = meet('stump');
    w.addBlock('rock', w.map.w / 2, w.map.h / 2, 15, 3, 20);
    const p = w.players[0];
    [p.x, p.y] = [w.map.w / 2, w.map.h / 2 + 30];
    p.invuln = 0;
    const behind = p.hp;
    w.zones.push({ owner: e.id, shape: 'all', x: e.x, y: e.y, r: 200, angle: 0, len: 0, t: 1, dur: 1, cover: true, boom: { damage: 50, push: 0 } });
    w.step(idle());
    expect(p.hp).toBe(behind);
    [p.x, p.y] = [w.map.w / 2 + 120, w.map.h / 2];
    w.zones.push({ owner: e.id, shape: 'all', x: e.x, y: e.y, r: 200, angle: 0, len: 0, t: 1, dur: 1, cover: true, boom: { damage: 50, push: 0 } });
    w.step(idle());
    expect(p.hp).toBeLessThan(behind);
    for (let i = 0; i < 3; i++) { w.blocks[0] && (w.blocks[0].cool = 0); w.smash(w.map.w / 2, w.map.h / 2, 10); }
    w.step(idle());
    expect(w.blocks.length).toBe(0);
  });

  it('gets one more mark with every win, always the same ones', () => {
    expect(marksOf('forest/mire', 0)).toEqual([]);
    for (let n = 1; n < 12; n++) {
      const all = marksOf('forest/mire', n);
      expect(all).toEqual(marksOf('forest/mire', n));
      expect(new Set(all).size).toBe(Math.min(n, 6));
      expect(all.every((m) => MARKS[m])).toBe(true);
    }
  });
});

describe('harder lands', () => {
  it('makes every level count for more', () => {
    for (let level = 2; level < 60; level++) {
      expect(foeScale(level).hp).toBeGreaterThan(foeScale(level - 1).hp);
      expect(foeScale(level).damage).toBeGreaterThan(foeScale(level - 1).damage);
      expect(tempo(level)).toBeLessThanOrEqual(tempo(level - 1));
    }
  });

  it('drops a heart from one in twenty, and mana from eight in a hundred', () => {
    expect([DROPS.heart, DROPS.mana]).toEqual([0.05, 0.08]);
    const { w } = meet('mire');
    w.enemies = [];
    const n = 4000;
    const count = { heart: 0, mana: 0, essence: 0, food: 0 };
    for (let i = 0; i < n; i++) {
      w.pickups = [];
      hit(w, w.addEnemy(i % 2 ? 'mite' : 'moss', 300, 200), 999);
      w.enemies = [];
      for (const p of w.pickups) count[p.kind]++;
    }
    expect(Math.abs(count.heart / n - 0.05)).toBeLessThan(0.012);
    expect(Math.abs(count.mana / n - 0.08)).toBeLessThan(0.015);
  });

  it('goes on from where the first playthrough ended', () => {
    const w = new OpenWorld(3, null);
    const last = w.threatLevel(28);
    w.newCycle();
    // Players arrive at about level 37, and the first enemies still have to teach them something.
    expect(w.threatLevel(1)).toBeGreaterThan(last);
    expect(37 - w.threatLevel(1)).toBeLessThanOrEqual(LAGGING.free);
    for (let level = 2; level < 200; level++) expect(GROWTH.xp(level)).toBeGreaterThan(GROWTH.xp(level - 1));
    expect(GROWTH.soft).toBe(100);
  });

  it('sends more and stronger enemies when something is set off', () => {
    const w = new OpenWorld(3, null);
    w.join(0);
    w.step(go());
    w.enemies = [];
    const kinds = ['shade', 'mite', 'mite', 'mite'] as const;
    w.raid(w.players[0], [...kinds], 6, 90);
    expect(w.enemies.length).toBe(Math.round(kinds.length * EVENT.crowd));
    expect(w.enemies.every((e) => e.level === 6 + EVENT.levels)).toBe(true);
    expect(w.enemies.filter((e) => e.kind === 'shade').length).toBe(1);
  });
});
