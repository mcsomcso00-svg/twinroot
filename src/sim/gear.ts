// Items, loadouts and the numbers that come out of them.
import { ANCIENT,
  BASES, GROWTH, LEGEND_PERKS, LOOT, PERKS, RARE_PERKS, RARITY, SETS, STATS, UPGRADE, WEAPON_NAMES, type Base,
} from '../data/gear';
import { MOUNT_IDS, MOUNTS, SKINS, TITLES, type FeatId, type Goal } from '../data/joy';
import { LEGENDS, type LegendId } from '../data/secrets';
import { NODE_OF, SKILL } from '../data/skills';
import { ART, MASTERY } from '../data/arts';
import { FORKS, TALENTS } from '../data/talents';
import { SUITS } from '../data/suits';
import { BEAST_IDS, PATRONS } from '../data/tales';
import { GEM_IDS, GEM_SHARE, GEMS, SOCKETS, type GemId } from '../data/spoils';
import { FOOD_IDS, levelOf, RAISE, STABLE } from '../data/stable';
import { isArt, loreOf, masteryOf, talentsOf } from './ways';
import { WEAPON_GROWTH, WEAPON_KINDS, WEAPONS } from '../data/weapons';
import { BOSSES } from '../data/bosses';
import type { BossId, Build, Character, GearSlot, Hero, Item, Knack, Perk, Bar, CoreSkill, SetId, SkillId, Slot, Stat, WeaponKind } from './types';

const BASE = Object.fromEntries(BASES.map((b) => [b.id, b])) as Record<string, Base>;
export const GEAR_SLOTS: GearSlot[] = ['main', 'off', 'head', 'body', 'feet', 'charm', 'ring', 'relic'];
export const slotOf = (item: Item): Slot => (item.kind ? 'weapon' : BASE[item.base].slot);

export const plainWeapon = (kind: WeaponKind): Item => ({ id: 0, base: kind, kind, rarity: 0, level: 1, plus: 0, affixes: [] });
const plainGear = (base: string): Item => ({ id: 0, base, rarity: 0, level: 1, plus: 0, affixes: [] });

/** Everyone starts with one of each weapon, so the choice is open from the first minute. */
export function newHero(): Hero {
  const hero: Hero = {
    gear: { main: plainWeapon('sword'), off: plainWeapon('bow'), head: plainGear('leaf'), body: plainGear('tunic'), feet: plainGear('sandals'), charm: null, ring: null, relic: null },
    bag: WEAPON_KINDS.filter((k) => k !== 'sword' && k !== 'bow').map(plainWeapon),
    skills: {}, actives: [null, null, null], bars: {}, mastery: {}, ways: {}, forks: {}, talents: TALENTS.map(() => -1), essence: 0, ults: {}, nextItem: 1,
    kit: KIT, mounts: [], mount: null, gems: {}, stable: {}, food: {}, skin: 'plain', title: null, feats: {}, patron: null, dry: 0, unlucky: 0, missed: 0,
  };
  for (const item of [...Object.values(hero.gear), ...hero.bag]) if (item) item.id = hero.nextItem++;
  return hero;
}

/** Weapons that came into the world later, in the order they did. */
const NEW_ARMS: WeaponKind[][] = [['sabres', 'triple', 'quad'], ['tide', 'gale']];
/** Which set of starting weapons a hero has been given. */
const KIT = 2;

const pickFrom = <T>(random: () => number, list: readonly T[]) => list[Math.floor(random() * list.length)];

/** One random bonus of a kind the item does not have yet. */
function rollAffix(random: () => number, item: Item) {
  const pool = (Object.keys(STATS) as Stat[]).filter((s) => !item.affixes.some((a) => a.stat === s));
  const stat = pickFrom(random, pool);
  const { roll: [lo, hi], level: grow } = STATS[stat];
  item.affixes.push({ stat, value: Math.round(lo + (hi - lo) * random() + grow * (item.level - 1)) });
}

export function rollItem(random: () => number, level: number, minRarity = 0, slot?: Slot, familiar: WeaponKind[] = [], luck = 0): Item {
  const pick = <T>(list: readonly T[]) => pickFrom(random, list);
  // Luck moves weight from plain things to better ones.
  const weights = LOOT.weights.map((w, i) => (i < minRarity ? 0 : i >= 2 ? w * (1 + luck / 100) : w));
  let roll = random() * weights.reduce((a, b) => a + b, 0);
  let rarity = weights.findIndex((w) => (roll -= w) < 0);
  if (rarity < 0) rarity = Math.max(3, minRarity);
  const weapon = slot ? slot === 'weapon' : random() < LOOT.weapons;
  const kind = weapon ? pick(familiar.length && random() < LOOT.familiar ? familiar : WEAPON_KINDS) : undefined;
  const base = kind ?? pick(BASES.filter((b) => !b.from && (!slot || b.slot === slot))).id;
  const item: Item = { id: 0, base, rarity: rarity as Item['rarity'], level, plus: 0, affixes: [] };
  if (kind) item.kind = kind;
  for (let i = 0; i < rarity; i++) rollAffix(random, item);
  const perks: Perk[] = [];
  if (rarity === 2 && random() < LOOT.rarePerk) perks.push(pick(RARE_PERKS));
  for (let i = 3; i <= rarity; i++) perks.push(pick(LEGEND_PERKS.filter((p) => !perks.includes(p) && p !== BASE[base]?.perk)));
  if (perks.length) item.perks = perks;
  if (!kind && rarity >= 2 && random() < LOOT.set) item.set = pick(Object.keys(SETS) as SetId[]);
  return item;
}

/** The one weapon of its name. */
export function legendItem(random: () => number, id: LegendId, level: number): Item {
  const { kind, perks } = LEGENDS[id];
  const item: Item = { id: 0, base: kind, kind, rarity: 4, level, plus: 0, affixes: [], perks: [...perks], legend: id };
  for (let i = 0; i < 4; i++) rollAffix(random, item);
  return item;
}

/** Treasure that a boss has kept for ages: as good as gear gets, with one bonus more. */
export function ancientItem(random: () => number, from: BossId, level: number, familiar: WeaponKind[], luck = 0): Item {
  const item: Item = { ...rollItem(random, level + ANCIENT.levels, 4, undefined, familiar, luck), from };
  for (let i = 0; i < ANCIENT.extra; i++) rollAffix(random, item);
  return item;
}
/** The one thing a boss leaves behind that nobody else has. */
export function keepsakeItem(random: () => number, from: BossId, level: number): Item {
  const item: Item = { id: 0, base: `k-${from}`, rarity: 4, level: level + 1, plus: 0, affixes: [] };
  for (let i = 0; i < 4; i++) rollAffix(random, item);
  return item;
}
/** Which boss a keepsake is from. */
export const keptBy = (item: Item): BossId | undefined => (item.kind ? undefined : BASE[item.base].from);
/** What friends of a boss would call it. */
const nick = (id: BossId) => BOSSES[id].name.split('・').pop()!;

/** Adds one upgrade. Some upgrades bring a new bonus. */
export function improve(item: Item, random: () => number) {
  item.plus++;
  if (item.plus % UPGRADE.bonusEvery === 0 && item.affixes.length < Object.keys(STATS).length) rollAffix(random, item);
}

/** Everything special about an item: what it always does, and what it was lucky to get. */
export const perksOf = (item: Item): Perk[] => {
  const own = item.kind ? undefined : BASE[item.base].perk;
  return own ? [own, ...(item.perks ?? [])] : item.perks ?? [];
};

export function itemName(item: Item): string {
  if (item.legend) return `${LEGENDS[item.legend].name}${item.plus ? ` +${item.plus}` : ''}`;
  const name = item.kind ? WEAPON_NAMES[item.kind][item.rarity] : BASE[item.base].name;
  const kept = keptBy(item);
  const lead = kept ? `${nick(kept)}的` : item.from ? `${nick(item.from)}的` : item.set ? `${SETS[item.set].name}・`
    : item.rarity >= 3 && !item.kind && item.perks ? `${PERKS[item.perks[0]].name}・`
      : item.rarity === 2 && item.affixes[0] ? STATS[item.affixes[0].stat].prefix
        : item.rarity === 1 && !item.kind ? '精製' : '';
  return `${lead}${name}${item.plus ? ` +${item.plus}` : ''}`;
}
export const itemAbout = (item: Item) => (item.legend ? LEGENDS[item.legend].about : item.from ? `${BOSSES[item.from].name}藏了很久很久的寶貝，上面還有牙印` : item.kind ? '' : BASE[item.base].about);
export const rarityName = (item: Item) => RARITY[item.rarity];

/** Damage multiplier of a weapon. */
export const weaponPower = (item: Item) =>
  (1 + WEAPON_GROWTH.level * (item.level - 1)) * WEAPON_GROWTH.rarity[item.rarity] * (1 + WEAPON_GROWTH.plus * item.plus);

/** The lowest and the highest level at which gear counts. */
export type Span = [number, number];
const middle = (stat: Stat, level: number) => (STATS[stat].roll[0] + STATS[stat].roll[1]) / 2 + STATS[stat].level * (level - 1);

/** The same item as if it had been found at another level. */
export function fit(item: Item, span?: Span): Item {
  const level = span ? Math.max(span[0], Math.min(span[1], item.level)) : item.level;
  if (level === item.level) return item;
  return { ...item, level, affixes: item.affixes.map((a) => ({ stat: a.stat, value: Math.max(1, Math.round((a.value * middle(a.stat, level)) / middle(a.stat, item.level))) })) };
}

/** Brings an item up to a level for good. The bonuses keep their fractions, so many small steps end where one big one does. */
export function raise(item: Item, level: number) {
  if (level <= item.level) return;
  for (const a of item.affixes) a.value *= middle(a.stat, level) / middle(a.stat, item.level);
  item.level = level;
}

/** What a gem adds to an item of a level. */
export const gemValue = (id: GemId, level: number) => Math.max(1, Math.round(middle(GEMS[id].stat, level) * GEM_SHARE));
export const socketsOf = (item: Item) => SOCKETS[item.rarity];
/** Changes one bonus into another one, which is never a bad one. */
export function reroll(item: Item, at: number, random: () => number) {
  const old = item.affixes[at];
  const pool = (Object.keys(STATS) as Stat[]).filter((s) => !item.affixes.some((a) => a.stat === s));
  const stat = pool.length ? pickFrom(random, pool) : old.stat;
  const { roll: [lo, hi], level: grow } = STATS[stat];
  item.affixes[at] = { stat, value: Math.round(lo + (hi - lo) * (0.4 + 0.6 * random()) + grow * (item.level - 1)) };
  item.rolls = (item.rolls ?? 0) + 1;
}

/** All stats an item gives, with level and upgrades included. */
export function itemStats(item: Item): Partial<Record<Stat, number>> {
  const out: Partial<Record<Stat, number>> = {};
  const plus = 1 + UPGRADE.stat * item.plus;
  if (!item.kind) {
    // Shares grow slowly with level, plain amounts quickly.
    for (const [stat, v] of Object.entries(BASE[item.base].stats) as [Stat, number][]) {
      out[stat] = v < 0 ? v : Math.round(v * (1 + (STATS[stat].percent ? 0.045 : 0.1) * (item.level - 1)) * plus);
    }
  }
  for (const a of item.affixes) out[a.stat] = (out[a.stat] ?? 0) + Math.round(a.value * plus + 1e-7);
  for (const g of item.gems ?? []) out[GEMS[g].stat] = (out[GEMS[g].stat] ?? 0) + gemValue(g, item.level);
  return out;
}

/** A rough single number for how good an item is, used to mark upgrades. */
export function itemScore(item: Item): number {
  const stats = Object.entries(itemStats(item)) as [Stat, number][];
  return stats.reduce((sum, [s, v]) => sum + v * STATS[s].worth, 0) + perksOf(item).length * 9 + (item.set ? 5 : 0) + (item.legend ? 14 : 0) + (keptBy(item) ? 14 : 0) + (item.kind ? (weaponPower(item) - 1) * 100 : 0);
}

const KNACKS: Knack[] = ['melee', 'ranged', 'shot', 'dodge', 'heavy', 'grace'];

/** `level` is how far the hero is: some choices open later, and it counts a little as practice. */
export function buildOf(hero: Hero, hand: 0 | 1, span?: Span, level = 1, riding = false): Build {
  const b = Object.fromEntries([...Object.keys(STATS), ...KNACKS].map((k) => [k, 0])) as unknown as Build;
  b.perks = new Set();
  const held = (hand ? hero.gear.off : hero.gear.main).kind!;
  b.mastery = masteryOf(hero, held, level);
  b.way = hero.ways[held] ?? 0;
  b.sets = {};
  b.spoils = [];
  const add = (stats: Partial<Record<string, number>>, times = 1) => {
    for (const [k, v] of Object.entries(stats)) (b as unknown as Record<string, number>)[k] += v! * times;
  };
  for (const slot of GEAR_SLOTS) {
    const item = hero.gear[slot];
    // Only the weapon in hand counts.
    if (!item || (slot === 'main' && hand === 1) || (slot === 'off' && hand === 0)) continue;
    add(itemStats(fit(item, span)));
    for (const perk of perksOf(item)) b.perks.add(perk);
    const kept = keptBy(item);
    if (kept) b.spoils.push(kept);
    if (item.set) b.sets[item.set] = (b.sets[item.set] ?? 0) + 1;
    const w = item.kind && WEAPONS[item.kind];
    if (w && w.type === 'shoot') b.magic += w.magic;
  }
  for (const [id, count] of Object.entries(b.sets) as [SetId, number][]) {
    if (count >= 2) add(SETS[id].two);
    if (count < 4) continue;
    add(SETS[id].fourStats);
    for (const perk of SETS[id].four) b.perks.add(perk);
  }
  for (const l of [...loreOf(held, b.mastery), ...talentsOf(hero, level)]) {
    if (l.stats) add(l.stats);
    if (l.perk) b.perks.add(l.perk);
  }
  if (b.mastery >= MASTERY.max) b.power += MASTERY.last;
  if (hero.title) add(TITLES[hero.title].gives);
  add(SUITS[hero.skin].gives);
  if (hero.patron) add(PATRONS[hero.patron].gives);
  if (hero.mount) {
    const n = levelOf(hero.stable[hero.mount] ?? 0);
    add(Object.fromEntries(Object.entries(MOUNTS[hero.mount].gives).map(([s, v]) => [s, Math.round(v * (1 + RAISE.gives * (n - 1)))])));
    if (n >= RAISE.late) add(STABLE[hero.mount].late);
    if (riding && n >= RAISE.perk) b.perks.add(STABLE[hero.mount].perk);
  }
  for (const [id, rank] of Object.entries(hero.skills)) {
    const node = SKILL[id];
    if (!node || !rank) continue;
    if (node.stats) add(node.stats, rank);
    if (node.perk) b.perks.add(node.perk);
  }
  b.armor = Math.min(65, b.armor);
  b.cool = Math.min(55, b.cool);
  b.speed = Math.min(45, b.speed);
  return b;
}

export const spentPoints = (hero: Hero) => Object.values(hero.skills).reduce((a, b) => a + b, 0);

/** Whether a skill can take another rank, ignoring points. */
export function canLearn(hero: Hero, id: string): boolean {
  const node = SKILL[id];
  return (hero.skills[id] ?? 0) < node.ranks && (!node.needs.length || node.needs.some((n) => hero.skills[n]));
}

type OldItem = Item & { perk?: Perk };
/** Repairs a loadout from a save, so old or damaged saves never break the game. */
export function readHero(raw: unknown): Hero {
  const fresh = newHero();
  const h = raw as (Partial<Hero> & { active?: SkillId | null }) | null | undefined;
  if (!h?.gear?.main || !h.gear.off || !Array.isArray(h.bag)) return fresh;
  const ok = (i: Item | null | undefined): i is Item => !!i && (i.kind ? WEAPON_KINDS.includes(i.kind) : !!BASE[i.base])
    && i.rarity in RARITY && Array.isArray(i.affixes) && i.affixes.every((a) => a.stat in STATS);
  /** Items used to have at most one special effect. */
  const mend = (i: Item): Item => {
    const { perk, ...item } = i as OldItem;
    const perks = [...(item.perks ?? []), ...(perk ? [perk] : [])].filter((p) => p in PERKS);
    delete item.perks;
    if (item.set && !SETS[item.set]) delete item.set;
    if (item.from && !BOSSES[item.from]) delete item.from;
    const gems = (Array.isArray(item.gems) ? item.gems : []).filter((g) => g in GEMS).slice(0, SOCKETS[item.rarity]);
    delete item.gems;
    if (gems.length) item.gems = gems;
    if (item.legend && LEGENDS[item.legend]?.kind !== item.kind) delete item.legend;
    return perks.length ? { ...item, perks } : item;
  };
  const wear = (slot: Exclude<GearSlot, 'main' | 'off'>) => { const i = h.gear![slot]; return ok(i) && slotOf(i) === slot ? mend(i) : null; };
  const hold = (slot: 'main' | 'off') => { const i = h.gear![slot]; return ok(i) && i.kind ? mend(i) : fresh.gear[slot]; };
  const skills: Record<string, number> = {};
  // Skills are taken over from the top of the tree down, so nothing hangs in the air.
  const wanted = Object.entries(h.skills ?? {}).filter(([id, n]) => SKILL[id] && n > 0).sort(([a], [b]) => SKILL[a].row - SKILL[b].row);
  for (const [id, n] of wanted) if (canLearn({ ...fresh, skills }, id)) skills[id] = Math.min(n, SKILL[id].ranks);
  const old = Array.isArray(h.actives) ? h.actives : [h.active ?? null];
  const actives = [0, 1, 2].map((i) => { const id = old[i] as CoreSkill | null; return id && NODE_OF[id] && skills[NODE_OF[id].id] ? id : null; }) as Hero['actives'];
  const bag = h.bag.filter(ok).map(mend).slice(0, LOOT.bag);
  let nextItem = h.nextItem ?? 1000;
  const ults = Object.fromEntries(Object.entries(h.ults ?? {}).filter(([k, n]) => WEAPON_KINDS.includes(k as Item['kind'] & string) && (n === 0 || n === 1 || n === 2)));
  // Heroes from before there were three skill slots never had these staffs; new ones start with them.
  if (!Array.isArray(h.actives)) {
    for (const kind of ['frost', 'storm', 'spirit'] as const) if (bag.length < LOOT.bag) bag.push({ ...plainWeapon(kind), id: nextItem++ });
  }
  // Whoever started before there were these gets a plain one of each.
  for (const kind of NEW_ARMS.slice(h.kit ?? 0).flat()) if (bag.length < LOOT.bag) bag.push({ ...plainWeapon(kind), id: nextItem++ });
  return {
    kit: KIT,
    gear: { main: hold('main'), off: hold('off'), head: wear('head'), body: wear('body'), feet: wear('feet'), charm: wear('charm'), ring: wear('ring'), relic: wear('relic') },
    bag, skills, actives, ...readArms(h), essence: h.essence ?? 0, ults, nextItem, ...readJoy(h),
  };
}

/** What somebody has learned about weapons, and their choices. */
function readArms(h: Partial<Hero>): Pick<Hero, 'bars' | 'mastery' | 'ways' | 'forks' | 'talents'> {
  const out: Pick<Hero, 'bars' | 'mastery' | 'ways' | 'forks' | 'talents'> = { bars: {}, mastery: {}, ways: {}, forks: {}, talents: TALENTS.map(() => -1) };
  for (const kind of WEAPON_KINDS) {
    const bar = h.bars?.[kind];
    if (Array.isArray(bar)) out.bars[kind] = [0, 1, 2].map((n) => { const id = bar[n]; return id && isArt(id) && ART[id].kind === kind ? id : null; }) as Bar;
    const n = count(h.mastery?.[kind], 0, 1e6);
    if (n) out.mastery[kind] = n;
    if (h.ways?.[kind] === 1) out.ways[kind] = 1;
  }
  for (const id of Object.keys(FORKS) as CoreSkill[]) if (h.forks?.[id] === 1) out.forks[id] = 1;
  if (Array.isArray(h.talents)) out.talents = TALENTS.map((_, i) => { const n = h.talents![i]; return n === 0 || n === 1 || n === 2 ? n : -1; });
  return out;
}

/** Mounts, outfit, title and what they come from. Nothing is worn that has not been earned. */
function readJoy(h: Partial<Hero>): Pick<Hero, 'mounts' | 'mount' | 'gems' | 'stable' | 'food' | 'skin' | 'title' | 'feats' | 'patron' | 'dry' | 'unlucky' | 'missed'> {
  const mounts = MOUNT_IDS.filter((m) => Array.isArray(h.mounts) && h.mounts.includes(m));
  const feats: Hero['feats'] = {};
  for (const [k, v] of Object.entries(h.feats ?? {})) if (typeof v === 'number' && Number.isFinite(v) && v > 0) feats[k as FeatId] = Math.min(1e7, v);
  const own = { feats };
  return {
    mounts, feats,
    patron: BEAST_IDS.find((b) => b === h.patron && (feats[b] ?? 0) > 0) ?? null,
    gems: Object.fromEntries(GEM_IDS.flatMap((g) => { const n = count(h.gems?.[g], 0, 9999); return n ? [[g, n]] : []; })),
    stable: Object.fromEntries(mounts.flatMap((m) => { const n = Number(h.stable?.[m]); return n > 0 ? [[m, Math.min(RAISE.steps[RAISE.max - 1] + 50, n)]] : []; })),
    food: Object.fromEntries(FOOD_IDS.flatMap((f) => { const n = count(h.food?.[f], 0, 9999); return n ? [[f, n]] : []; })),
    dry: count(h.dry, 0, 99), unlucky: count(h.unlucky, 0, 99), missed: count(h.missed, 0, 99),
    mount: h.mount && mounts.includes(h.mount) ? h.mount : mounts[0] ?? null,
    skin: h.skin && SKINS[h.skin] && earned(own, SKINS[h.skin].need) ? h.skin : 'plain',
    title: h.title && TITLES[h.title] && earned(own, TITLES[h.title].need) ? h.title : null,
  };
}
/** Whether a hero has done something often enough. */
export const earned = (h: Pick<Hero, 'feats'>, need?: Goal) => !need || (h.feats[need.feat] ?? 0) >= need.n;

const count = (v: unknown, least: number, most: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(least, Math.min(most, Math.floor(v))) : least);

/** Reads a hero that came over the network. Null when there is none in it. */
export function readCharacter(raw: unknown): Character | null {
  const c = raw as Partial<Character> | null | undefined;
  if (!c || typeof c !== 'object' || !c.hero || typeof c.hero !== 'object') return null;
  let hero: Hero;
  try { hero = readHero(c.hero); } catch { return null; }
  for (const item of [...Object.values(hero.gear), ...hero.bag]) {
    if (!item) continue;
    item.level = count(item.level, 1, 9999);
    item.plus = count(item.plus, 0, UPGRADE.max);
    for (const a of item.affixes) a.value = Number.isFinite(a.value) ? Math.max(0, Math.min(99999, a.value)) : 0;
  }
  hero.essence = count(hero.essence, 0, 1e9);
  hero.nextItem = count(hero.nextItem, 1, 1e9);
  const level = count(c.level, 1, 9999);
  return { hero, level, xp: typeof c.xp === 'number' && c.xp >= 0 && c.xp < GROWTH.xp(level) ? c.xp : 0, sparks: count(c.sparks, 0, 99999) };
}
