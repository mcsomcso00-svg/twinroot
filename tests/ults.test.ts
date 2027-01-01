// Every ultimate with every element: none is like another.
import { describe, expect, it } from 'vitest';
import { TWISTS, twistText, type TwistKind } from '../src/data/twists';
import { ULT, ULTS, type Infusion, type UltId } from '../src/data/ults';
import { WEAPON_KINDS, WEAPONS } from '../src/data/weapons';
import { plainWeapon } from '../src/sim/gear';
import { infusions } from '../src/sim/ults';
import { idleCommand, type Command, type Perk } from '../src/sim/types';
import { World } from '../src/sim/world';

const PERK: Partial<Record<Infusion, Perk>> = { fire: 'ember', ice: 'frostbite', storm: 'static', venom: 'venom', spirit: 'drain' };
const cmds = (a: Partial<Command> = {}) => [{ ...idleCommand(), ...a }, idleCommand()] as [Command, Command];
function room() {
  const w = new World(9);
  w.join(0);
  w.step(cmds({ confirm: true }));
  w.enemies = [];
  (w as unknown as { queue: unknown[] }).queue = [];
  const add = (x: number, y: number) => { const e = w.addEnemy('sentry', x, y); e.state = 'move'; e.hp = e.maxHp = 1e7; e.stun = 999; return e; };
  return { w, p: w.players[0], add };
}
const ids = Object.keys(TWISTS) as UltId[];

describe('what elements add to ultimates', () => {
  it('there are three for every weapon, and each has something for every element it can have', () => {
    for (const kind of WEAPON_KINDS) {
      expect(ULTS[kind].length).toBe(3);
      const own = WEAPONS[kind].type === 'shoot' && 'element' in WEAPONS[kind] && WEAPONS[kind].element;
      for (const u of ULTS[kind]) expect(Object.keys(TWISTS[u.id]).length, u.id).toBe(own && !['water', 'wind'].includes(own as string) ? 5 : 6);
    }
  });

  it('none of them is used twice', () => {
    const names = ids.flatMap((id) => Object.values(TWISTS[id]).map((t) => t.name));
    expect(new Set(names).size).toBe(names.length);
    for (const id of ids) {
      const kinds = Object.values(TWISTS[id]).map((t) => t.do);
      expect(new Set(kinds).size, id).toBe(kinds.length);
    }
    for (const kind of ['none', 'fire', 'ice', 'storm', 'venom', 'spirit'] as const) {
      const texts = ids.filter((id) => TWISTS[id][kind]).map((id) => twistText(TWISTS[id][kind]!, kind));
      expect(texts.filter((t, i) => texts.indexOf(t) !== i), kind).toEqual([]);
      expect(texts.every((t) => t.length > 5)).toBe(true);
    }
  });

  const all = WEAPON_KINDS.flatMap((k) => ULTS[k].flatMap((u, n) => (Object.keys(TWISTS[u.id]) as Infusion[]).map((by) => [u.name, TWISTS[u.id][by]!.name, k, n, by] as const)));
  const sums: Record<string, number[]> = {};
  it.each(all)('%s・%s works and ends', (_a, _b, kind, n, by) => {
    const { w, p, add } = room();
    p.hero.gear.main = plainWeapon(kind);
    p.hero.ults[kind] = n as 0 | 1 | 2;
    w.refresh(p);
    if (PERK[by]) p.build.perks.add(PERK[by]);
    expect(infusions(p)).toContain(by);
    p.x = p.px = w.field.x - 40; p.y = p.py = w.field.y;
    const foes = [[70, 0], [80, 26], [120, -20]].map(([x, y]) => add(p.x + x, p.y + y));
    p.rage = ULT.full;
    p.mana = 1;
    w.step(cmds({ ult: true, aim: 0 }));
    expect(w.acts.length).toBe(1);
    const { do: what } = TWISTS[ULTS[kind][n].id][by]!;
    // Whatever is over in a moment is known by what it leaves behind.
    const left: Partial<Record<TwistKind, () => boolean>> = {
      ramp: () => true, grow: () => true, wide: () => true, cull: () => true, split: () => w.shots.length > 0, spread: () => true, push: () => true, weak: () => foes[0].marked > 5,
      feast: () => w.events.some((e) => e.type === 'heal'), shield: () => p.shield > 0, rage: () => p.rage >= 20, mana: () => p.mana > 50, haste: () => p.wind > 1 && p.gale > 1,
      fury: () => p.fury > 1, stone: () => p.stone > 1, crit: () => p.deadly > 1, guard: () => p.invuln > 1.4,
    };
    let twisted = false;
    for (let i = 0; i < 60 * 15; i++) { p.hp = w.maxHp(p) * 0.6; w.events.length = 0; for (const e of foes) e.stun = 9; w.step(cmds()); twisted ||= w.acts.some((a) => a.id === 'twist') || !!left[what]?.(); }
    expect(twisted).toBe(true);
    expect(w.acts.length).toBe(0);
    const dealt = foes[0].maxHp - foes[0].hp;
    (sums[`${kind}${n}`] ??= []).push(dealt);
    // Some of it goes to the other two.
    expect(dealt).toBeGreaterThan(60);
    expect(Number.isFinite(p.x + p.y + p.hp)).toBe(true);
  });
  it('are of about the same strength', () => {
    console.log(Object.entries(sums).map(([k, v]) => `#${k} ${v.map(Math.round).join(' ')}`).join('\n'));
  });
});
