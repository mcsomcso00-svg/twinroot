// The ways of the weapons: one rule of its own for each kind, and a second one to choose instead. And the choices of every tenth level.
import { ARTS_OF, LORE, LORE_AT, MADE_OF, MASTERY, WAY, type ArtId, type Art, ART } from '../data/arts';
import { FORKS, TALENTS, type ForkKind } from '../data/talents';
import { NODE_OF, SKILL } from '../data/skills';
import { angleTo, cos, dist, sin } from './exact';
import type { Bar, CoreSkill, Enemy, Hero, Player, SkillId, WeaponKind } from './types';
import type { Hit, World } from './world';

/** Steps from 1 to 10. */
export function masteryOf(hero: Hero, kind: WeaponKind, level: number): number {
  const all = (hero.mastery[kind] ?? 0) + level * MASTERY.perLevel;
  return Math.min(MASTERY.max, MASTERY.steps.filter((s) => s <= all).length);
}
/** How far it is to the next step, from 0 to 1. */
export function masteryShare(hero: Hero, kind: WeaponKind, level: number): { have: number; need: number } {
  const all = (hero.mastery[kind] ?? 0) + level * MASTERY.perLevel;
  const step = masteryOf(hero, kind, level);
  if (step >= MASTERY.max) return { have: 1, need: 1 };
  return { have: all - MASTERY.steps[step - 1], need: MASTERY.steps[step] - MASTERY.steps[step - 1] };
}
export const isArt = (id: SkillId): id is ArtId => id in ART;
/** Arts of a weapon that somebody can use already. */
export const knownArts = (kind: WeaponKind, mastery: number): Art[] => ARTS_OF[kind].filter((a) => a.from <= mastery);
/** What a weapon teaches by itself. */
export const loreOf = (kind: WeaponKind, mastery: number) => LORE[kind].filter((_, i) => mastery >= LORE_AT[i]);

/** What the weapon itself puts on the keys. Staffs bring their first two spells along. */
const ownBar = (hero: Hero, kind: WeaponKind, arts: Art[]): Bar => hero.bars[kind] ?? (MADE_OF[kind] ? [arts[0]?.id ?? null, arts[1]?.id ?? null, null] : [null, null, null]);

/** What the three keys do with the weapon in hand. */
export function barOf(hero: Hero, kind: WeaponKind, mastery: number): Bar {
  const arts = knownArts(kind, mastery);
  const own = ownBar(hero, kind, arts);
  const bar = [0, 1, 2].map((n) => (own[n] && arts.some((a) => a.id === own[n]) ? own[n] : hero.actives[n])) as Bar;
  // A key that does nothing yet takes whatever the weapon still has.
  for (let n = 0; n < 3; n++) bar[n] ??= arts.find((a) => !bar.includes(a.id))?.id ?? null;
  return bar;
}
export const keysOf = (p: Player): Bar => barOf(p.hero, p.weapon, p.build.mastery);

/** Puts something on a key of the weapon in hand. What was there goes where the other one came from. */
export function putOn(p: Player, n: 0 | 1 | 2, id: SkillId): boolean {
  const { hero } = p;
  const arts = knownArts(p.weapon, p.build.mastery);
  if (isArt(id) ? !arts.some((a) => a.id === id) : !NODE_OF[id] || !hero.skills[NODE_OF[id].id]) return false;
  const before = keysOf(p);
  const own = [...ownBar(hero, p.weapon, arts)] as Bar;
  const put = (at: number, what: SkillId | null) => {
    if (what && isArt(what)) { own[at] = what; return; }
    own[at] = null;
    const twin = hero.actives.indexOf(what);
    if (twin >= 0) hero.actives[twin] = hero.actives[at];
    hero.actives[at] = what;
  };
  const from = before.indexOf(id);
  const old = before[n];
  put(n, id);
  if (from >= 0 && from !== n) put(from, old);
  hero.bars[p.weapon] = own;
  return true;
}

/** How a finished skill goes on. */
export function forkOf(hero: Hero, id: SkillId): ForkKind | null {
  if (isArt(id)) return null;
  const node = NODE_OF[id as CoreSkill];
  if (!node || (hero.skills[node.id] ?? 0) < SKILL[node.id].ranks) return null;
  return FORKS[id as CoreSkill][hero.forks[id as CoreSkill] ?? 0].do;
}
/** Choices of every tenth level that are open and made. */
export const talentsOf = (hero: Hero, level: number) => TALENTS.flatMap((r, i) => (r.level <= level && hero.talents[i] >= 0 && r.of[hero.talents[i]] ? [r.of[hero.talents[i]]] : []));

const on = (p: Player, kind: WeaponKind, way: 0 | 1) => p.weapon === kind && p.build.way === way;

/** Faster hands and feet, from the way and not from gear. */
export function rush(p: Player): number {
  if (p.flowT <= 0) return 0;
  return on(p, 'sabres', 1) ? p.flow * WAY.flow : on(p, 'bow', 1) ? p.flow * WAY.rapid : 0;
}

/** What the way makes of a blow with the weapon itself, and what it counts. */
export function wayShare(w: World, e: Enemy, p: Player, hit: Hit): number {
  let share = 1;
  const { perks } = p.build;
  if (p.swapped > 0 && perks.has('swapper')) share *= 1.25;
  if (perks.has('still') && p.rooted >= 1) share *= 1.2;
  if (perks.has('roam') && p.rooted < 0.15) share *= 1.1;
  if (perks.has('glass')) share *= 1.2;
  const big = !!e.boss || !!e.name;
  if (big ? perks.has('headhunt') : perks.has('sweeper')) share *= big ? 1.14 : 1.3;
  if (p.build.way === 1 && hit.skill && hit.element && hit.element === MADE_OF[p.weapon]) share *= WAY.pure.more;
  if (hit.skill || hit.school === 'none') return share;
  const count = (most: number, time: number) => { p.flow = Math.min(most, p.flow + 1); p.flowT = time; };
  switch (p.weapon) {
    case 'sword':
      if (p.build.way === 0) break;
      share *= 1 + (p.flowT > 0 ? p.flow : 0) * WAY.streak;
      count(WAY.streakMax, 2);
      break;
    case 'daggers': {
      if (p.build.way === 1) break;
      if (p.flowOn !== e.id) { p.flowOn = e.id; p.flow = 0; }
      count(99, 4);
      if (p.flow < WAY.bleed.at) break;
      p.flow = 0;
      w.events.push({ type: 'burst', x: e.x, y: e.y, r: 20 });
      w.strike(e, p, w.scaled(p, WAY.bleed.damage), { school: 'melee', dir: hit.dir, skill: true });
      break;
    }
    case 'sabres':
      count(p.build.way === 1 ? WAY.flowMax : 99, 2);
      if (p.build.way === 1 || p.flow < WAY.cross.at) break;
      p.flow = 0;
      for (const s of [-1, 1]) {
        const a = p.facing + s * 0.8;
        const r = WAY.cross.r;
        w.events.push({ type: 'cut', x: e.x - cos(a) * r, y: e.y - sin(a) * r, x2: e.x + cos(a) * r, y2: e.y + sin(a) * r, colour: 0xfff0c0 });
      }
      for (const o of [...w.enemies]) if (!w.untouchable(o) && dist(o, e) < WAY.cross.r + w.radius(o)) w.strike(o, p, w.scaled(p, WAY.cross.damage), { school: 'melee', dir: angleTo(e, o), skill: true });
      break;
    case 'triple':
      if (p.build.way === 0) break;
      if (p.flowOn !== e.id) { p.flowOn = e.id; p.flow = 0; }
      count(99, 4);
      if (p.flow % 3 === 0) share *= WAY.third;
      break;
    case 'spear':
      if (p.build.way === 0 && dist(p, e) - w.radius(e) * 0.5 > 60 * WAY.tip.from) share *= WAY.tip.more;
      break;
    default:
  }
  return share;
}
/** Whether the way makes a blow critical for certain. */
export function waySure(p: Player): boolean {
  if (!on(p, 'daggers', 1) || p.flow <= 0 || p.flowT <= 0) return false;
  p.flow--;
  return true;
}
/** Small ones are easier to push around than anybody with a name. */
export const light = (e: Enemy) => !e.boss && e.size <= 1.3;
