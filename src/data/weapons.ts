// How each kind of weapon handles. Times in seconds, distances in world units.
import type { Element, Shot, WeaponKind } from '../sim/types';

interface Common { name: string; about: string; cost: number; moveFactor: number; crit: number }
export interface Melee extends Common {
  type: 'melee';
  /** One entry per combo step. */
  time: number[];
  damage: number[];
  /** Part of each swing, from 0 to 1, during which it hits. */
  hits: [number, number];
  range: number;
  halfAngle: number;
  /** Combo steps that hit heavily: they push, stagger and shake. */
  heavy: number[];
  comboWindow: number;
  lunge: number;
}

/** Bows and staffs fire the moment the key goes down, and keep firing while it stays down. */
export interface Shooter extends Common {
  type: 'shoot';
  /** One entry per combo step. The last step is a stronger shot. */
  time: number[];
  damage: number[];
  comboWindow: number;
  speed: number;
  life: number;
  shot: NonNullable<Shot['kind']>;
  element?: Element;
  /** Bolts per shot, side by side. */
  count: number;
  spread: number;
  /** Blast radius of a normal and of the last shot. */
  burst: [number, number];
  pierce: [number, number];
  /** How fast shots turn towards enemies. */
  home: number;
  chain: number;
  /** Extra magic damage while it is held. */
  magic: number;
}

export const WEAPONS: Record<WeaponKind, Melee | Shooter> = {
  sword: {
    type: 'melee', name: '劍', about: '三連擊，攻守平均',
    time: [0.28, 0.28, 0.42], damage: [12, 12, 24], hits: [0.2, 0.55], range: 38, halfAngle: 1.2,
    heavy: [2], cost: 5, comboWindow: 0.45, moveFactor: 0.4, lunge: 55, crit: 0,
  },
  hammer: {
    type: 'melee', name: '巨錘', about: '又慢又重，每一下都是重擊',
    time: [0.6, 0.78], damage: [28, 46], hits: [0.42, 0.62], range: 45, halfAngle: 1.5,
    heavy: [0, 1], cost: 10, comboWindow: 0.6, moveFactor: 0.26, lunge: 45, crit: 0,
  },
  daggers: {
    type: 'melee', name: '雙匕首', about: '極快，閃避後的第一擊必定爆擊',
    time: [0.17, 0.17, 0.17, 0.3], damage: [8, 8, 8, 17], hits: [0.15, 0.7], range: 31, halfAngle: 1.05,
    heavy: [3], cost: 3, comboWindow: 0.4, moveFactor: 0.65, lunge: 48, crit: 12,
  },
  spear: {
    type: 'melee', name: '長槍', about: '刺得很遠，範圍很窄',
    time: [0.32, 0.32, 0.46], damage: [14, 14, 25], hits: [0.2, 0.6], range: 60, halfAngle: 0.38,
    heavy: [2], cost: 5, comboWindow: 0.45, moveFactor: 0.45, lunge: 40, crit: 0,
  },
  bow: {
    type: 'shoot', name: '弓', about: '按一下就射，第四箭又重又會貫穿',
    time: [0.34, 0.34, 0.34, 0.46], damage: [11, 11, 11, 24], comboWindow: 0.6, speed: 430, life: 0.85, shot: 'arrow',
    count: 1, spread: 0, burst: [0, 0], pierce: [0, 3], home: 2.4, chain: 0, magic: 0, cost: 4, moveFactor: 0.72, crit: 4,
  },
  staff: {
    type: 'shoot', name: '火杖', about: '火球會炸開，第三發更大並點燃敵人',
    time: [0.46, 0.46, 0.6], damage: [11, 11, 20], comboWindow: 0.7, speed: 285, life: 1.1, shot: 'orb', element: 'fire',
    count: 1, spread: 0, burst: [20, 36], pierce: [0, 0], home: 2.6, chain: 0, magic: 20, cost: 4, moveFactor: 0.7, crit: 0,
  },
  frost: {
    type: 'shoot', name: '冰杖', about: '冰錐會貫穿並讓敵人變慢，打久了會凍住',
    time: [0.36, 0.36, 0.36, 0.5], damage: [8, 8, 8, 7], comboWindow: 0.6, speed: 340, life: 0.8, shot: 'ice', element: 'ice',
    count: 1, spread: 0.2, burst: [0, 0], pierce: [1, 1], home: 2, chain: 0, magic: 20, cost: 4, moveFactor: 0.72, crit: 0,
  },
  storm: {
    type: 'shoot', name: '雷杖', about: '閃電命中後會跳到旁邊的敵人身上',
    time: [0.42, 0.42, 0.56], damage: [12, 12, 20], comboWindow: 0.65, speed: 560, life: 0.5, shot: 'spark', element: 'storm',
    count: 1, spread: 0, burst: [0, 0], pierce: [0, 0], home: 4, chain: 2, magic: 20, cost: 4, moveFactor: 0.7, crit: 6,
  },
  spirit: {
    type: 'shoot', name: '靈杖', about: '放出三顆會自己找敵人的靈光，傷害低但不用瞄準',
    time: [0.46, 0.46, 0.6], damage: [5, 5, 7], comboWindow: 0.65, speed: 235, life: 1.5, shot: 'spirit', element: 'spirit',
    count: 3, spread: 0.9, burst: [0, 0], pierce: [0, 0], home: 7.5, chain: 0, magic: 20, cost: 4, moveFactor: 0.8, crit: 0,
  },
};

export const WEAPON_KINDS = Object.keys(WEAPONS) as WeaponKind[];

/** Weapon damage grows with the item: level, rarity and upgrades. */
export const WEAPON_GROWTH = { level: 0.09, rarity: [1, 1.08, 1.18, 1.3, 1.45], plus: 0.05 };

export const BURN = { time: 3, every: 0.5, damage: 3 };
export const POISON = { time: 5, every: 0.5, damage: 2 };
/** Slowed enemies walk at this share of their speed. Enough cold in a short time freezes them. */
export const CHILL = { time: 2.6, slow: 0.5, boss: 0.82, full: 6, frozen: 1.3 };
export const CRIT = 1.7;
