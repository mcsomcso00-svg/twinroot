// What hurts whom most. Every monster has one thing it cannot stand, and most have one it hardly feels.
import type { BossId, EnemyKind } from '../sim/types';
import type { Infusion } from './ults';

export type Aspect = Exclude<Infusion, 'none'>;
/** How much of a hit gets through: what it cannot stand, and what it hardly feels. */
export const AFFINITY = { weak: 1.5, strong: 0.6 };

/** First what it cannot stand, then what it hardly feels. */
export const ASPECTS: Partial<Record<EnemyKind, [Aspect, Aspect?]>> = {
  moss: ['fire', 'venom'], thorn: ['fire', 'venom'], stump: ['fire', 'storm'], horn: ['ice', 'venom'], wisp: ['ice', 'fire'], sentry: ['storm', 'venom'], shade: ['spirit', 'ice'], mimic: ['fire', 'spirit'],
  crab: ['storm', 'ice'], prism: ['ice', 'fire'], moth: ['fire', 'spirit'], imp: ['ice', 'fire'], gaze: ['spirit', 'venom'], cog: ['storm', 'venom'], sign: ['storm', 'spirit'], ray: ['venom', 'storm'],
  mite: ['fire'], puff: ['storm'], bat: ['storm'], thief: ['ice'], nest: ['fire'], furnace: ['ice', 'fire'],
  mole: ['ice', 'venom'], shield: ['fire', 'storm'], roller: ['fire', 'storm'], puppet: ['fire', 'venom'], angler: ['storm', 'ice'], puffer: ['storm', 'venom'],
  scorpion: ['ice', 'venom'], mirage: ['spirit', 'fire'], bunny: ['venom', 'ice'], glass: ['storm', 'spirit'], turtle: ['ice', 'fire'], fuse: ['ice', 'fire'],
  stalker: ['spirit', 'venom'], maw: ['venom', 'spirit'], hour: ['storm', 'venom'], dial: ['storm', 'venom'], claw: ['storm', 'venom'], tile: ['venom', 'ice'], hole: ['spirit', 'storm'], saucer: ['storm', 'spirit'],
};
/** Water works a little where ice works, and wind where lightning does. */
export const KIN: Partial<Record<Infusion, Aspect>> = { water: 'ice', wind: 'storm' };
export const KIN_SHARE = { weak: 1.28, strong: 0.78 };
/** Bosses change this with every stage, so one element alone does not carry anybody through. */
export const BOSS_ASPECTS: Record<BossId, [Aspect, Aspect][]> = {
  mire: [['ice', 'venom'], ['fire', 'venom'], ['storm', 'ice']],
  bloom: [['fire', 'venom'], ['ice', 'spirit'], ['fire', 'storm']],
  stump: [['fire', 'storm'], ['venom', 'ice'], ['fire', 'spirit']],
  crown: [['spirit', 'storm'], ['fire', 'venom'], ['ice', 'fire'], ['venom', 'spirit']],
  spider: [['fire', 'venom'], ['storm', 'ice'], ['ice', 'venom']],
  kraken: [['storm', 'ice'], ['fire', 'ice'], ['venom', 'storm']],
  worm: [['ice', 'fire'], ['venom', 'storm'], ['spirit', 'ice']],
  sun: [['ice', 'fire'], ['spirit', 'fire'], ['venom', 'fire']],
  moon: [['fire', 'ice'], ['storm', 'ice'], ['venom', 'ice']],
  hare: [['venom', 'spirit'], ['fire', 'ice'], ['storm', 'venom']],
  forge: [['ice', 'fire'], ['storm', 'fire'], ['ice', 'venom']],
  nameless: [['spirit', 'venom'], ['fire', 'ice'], ['storm', 'fire'], ['venom', 'storm'], ['spirit', 'ice']],
  tick: [['storm', 'venom'], ['ice', 'storm'], ['venom', 'ice']],
  neon: [['storm', 'spirit'], ['venom', 'fire'], ['ice', 'storm']],
  red: [['ice', 'fire'], ['storm', 'fire']],
  green: [['fire', 'venom'], ['ice', 'venom']],
  white: [['venom', 'spirit'], ['fire', 'ice']],
  azure: [['storm', 'ice'], ['venom', 'fire'], ['ice', 'spirit']],
  tiger: [['fire', 'spirit'], ['venom', 'storm'], ['ice', 'fire']],
  scarlet: [['ice', 'fire'], ['storm', 'venom'], ['spirit', 'fire']],
  deep: [['storm', 'ice'], ['fire', 'venom'], ['spirit', 'ice']],
  qilin: [['venom', 'spirit'], ['storm', 'ice'], ['fire', 'storm']],
  rover: [['fire', 'venom'], ['ice', 'spirit'], ['storm', 'fire']],
  triad: [['spirit', 'fire'], ['venom', 'ice'], ['storm', 'spirit'], ['fire', 'venom'], ['ice', 'storm']],
};
/** For a small sign next to a level. */
export const ASPECT_SIGN: Record<Aspect, string> = { fire: '火', ice: '冰', storm: '雷', venom: '毒', spirit: '靈', water: '水', wind: '風' };
