// Everything the screens can change in the world, by name. When two devices play together, an order is
// carried out by both of them at the same step, so nothing else may change the world from outside.
import type { BeastId } from '../data/bosses';
import { HARD } from '../data/land';
import type { MountId, SkinId, TitleId } from '../data/joy';
import type { GemId } from '../data/spoils';
import type { CoreSkill, SkillId, WeaponKind } from './types';
import { GEAR_SLOTS, itemScore, slotOf } from './gear';
import { OpenWorld } from './openworld';
import type { GearSlot, Item, Player } from './types';
import type { World } from './world';

/** Whether an item from the bag beats what is worn. Weapons are only compared with one of the same kind. */
export function beats(p: Player, item: Item): boolean {
  const { gear } = p.hero;
  const slot = slotOf(item);
  const worn = slot === 'weapon' ? [gear.main, gear.off].find((g) => g.kind === item.kind) : gear[slot];
  return slot === 'weapon' ? !!worn && itemScore(item) > itemScore(worn) + 1 : !worn || itemScore(item) > itemScore(worn) + 1;
}

/** Plain things of the bag that nobody would miss. */
export const spareItems = (p: Player) => p.hero.bag.filter((i) => i.rarity < 2 && !beats(p, i));

type Slot = 0 | 1;
const open = (w: World) => (w instanceof OpenWorld ? w : null);

export const ORDERS = {
  learn: (w: World, id: Slot, skill: string) => w.learn(id, skill),
  /** Which sacred beast comes along, and which old story is followed. */
  patron: (w: World, id: Slot, beast: BeastId | null) => w instanceof OpenWorld && w.pickPatron(id, beast),
  track: (w: World, _id: Slot, beast: BeastId | null) => w instanceof OpenWorld && w.follow(beast),
  respec: (w: World, id: Slot) => { w.respec(id); return true; },
  ult: (w: World, id: Slot, kind: WeaponKind, n: 0 | 1 | 2) => w.chooseUlt(id, kind, n),
  /** The way a kind of weapon is used, how a finished skill goes on, and the choices of every tenth level. */
  way: (w: World, id: Slot, kind: WeaponKind, n: 0 | 1) => w.chooseWay(id, kind, n),
  fork: (w: World, id: Slot, skill: CoreSkill, n: 0 | 1) => w.chooseFork(id, skill, n),
  talent: (w: World, id: Slot, row: number, n: 0 | 1 | 2) => w.chooseTalent(id, row, n),
  hand: (w: World, id: Slot, hand: 0 | 1) => { w.selectHand(id, hand); return true; },
  equip: (w: World, id: Slot, item: number) => w.equip(id, item),
  salvage: (w: World, id: Slot, item: number) => w.salvage(id, item),
  upgrade: (w: World, id: Slot, item: number) => w.upgrade(id, item),
  raise: (w: World, id: Slot, item: number) => w.raise(id, item),
  gem: (w: World, id: Slot, slot: GearSlot, gem: GemId) => w.setGem(id, slot, gem),
  reroll: (w: World, id: Slot, slot: GearSlot, at: number) => w.reroll(id, slot, at),
  raiseWorn: (w: World, id: Slot) => w.raiseWorn(id),
  assign: (w: World, id: Slot, slot: 0 | 1 | 2, skill: SkillId) => w.assign(id, slot, skill),
  /** Puts on everything that beats what is worn, and says how many things that were. */
  best: (w: World, id: Slot) => {
    const p = w.players[id];
    const { hand } = p;
    let n = 0;
    for (let guard = 0; guard < 40; guard++) {
      const item = p.hero.bag.filter((i) => beats(p, i)).sort((a, b) => itemScore(b) - itemScore(a))[0];
      if (!item) break;
      if (item.kind) w.selectHand(id, p.hero.gear.main.kind === item.kind ? 0 : 1);
      w.equip(id, item.id);
      n++;
    }
    w.selectHand(id, hand);
    return n;
  },
  /** Takes the plain things apart. Says how many, and for how much essence. */
  clear: (w: World, id: Slot): [number, number] => {
    const p = w.players[id];
    const list = spareItems(p);
    const before = p.hero.essence;
    for (const i of list) w.salvage(id, i.id);
    return [list.length, p.hero.essence - before];
  },
  tidy: (w: World, id: Slot) => {
    const order = (i: Item) => GEAR_SLOTS.indexOf(i.kind ? 'main' : (slotOf(i) as GearSlot)) * 1e6 - itemScore(i);
    w.players[id].hero.bag.sort((a, b) => order(a) - order(b));
    return true;
  },
  skin: (w: World, id: Slot, skin: SkinId) => !!open(w)?.wearSkin(id, skin),
  title: (w: World, id: Slot, title: TitleId | null) => !!open(w)?.wearTitle(id, title),
  feed: (w: World, id: Slot, mount: MountId) => open(w)?.feedMount(id, mount) ?? 0,
  mount: (w: World, id: Slot, mount: MountId) => !!open(w)?.pickMount(id, mount),
  /** Asks for a duel or says yes to one. With `no` the question is taken back, by either of them. */
  duel: (w: World, id: Slot, no = false) => !!(no ? open(w)?.decline(id) : open(w)?.challenge(id)),
  warp: (w: World, id: Slot, to: number) => !!open(w)?.warp(to, id),
  visit: (w: World, _id: Slot, land: number, site: number) => !!open(w)?.visit(land, site),
  hard: (w: World, _id: Slot, n: number) => { if (HARD[n]) w.hard = n; return true; },
  onward: (w: World) => { open(w)?.onward(); return true; },
  newCycle: (w: World) => { const o = open(w); if (!o?.finished) return false; o.depart(0, -1, true); return true; },
  reset: (w: World) => { w.reset(); return true; },
};

export type OrderName = keyof typeof ORDERS;
type Rest<F> = F extends (w: World, id: Slot, ...rest: infer A) => unknown ? A : never;
export type OrderArgs<K extends OrderName> = Rest<(typeof ORDERS)[K]>;
export type OrderResult<K extends OrderName> = ReturnType<(typeof ORDERS)[K]>;
/** Hands an order over. The answer comes at once when playing on one device, and a moment later when playing on two. */
export type Give = <K extends OrderName>(id: Slot, name: K, args: OrderArgs<K>, then?: (result: OrderResult<K>) => void) => void;

/** Carries out an order. Anything odd that arrives over the network must not break the game. */
export function carryOut(w: World, id: Slot, name: string, args: unknown[]): unknown {
  if (!Object.hasOwn(ORDERS, name)) return false;
  return (ORDERS[name as OrderName] as (w: World, id: Slot, ...rest: unknown[]) => unknown)(w, id, ...args);
}
