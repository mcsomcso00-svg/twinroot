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
  /** Which hand or foot does each step. Without it every step is a swing of the one weapon. */
  moves?: Move[];
  /** Steps with a reach or a width of their own. */
  reach?: number[];
  arc?: number[];
}
/** `throw` kicks a blade away that comes back, `spin` hits all around. */
export type Move = 'right' | 'left' | 'both' | 'kick' | 'back' | 'throw' | 'spin';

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
  sabres: {
    type: 'melee', name: '雙刀', about: '左一刀、右一刀，最後兩刀一起落下',
    time: [0.24, 0.24, 0.24, 0.38], damage: [11, 11, 11, 24], hits: [0.18, 0.62], range: 36, halfAngle: 1.3,
    heavy: [3], cost: 4.5, comboWindow: 0.45, moveFactor: 0.52, lunge: 52, crit: 4,
    moves: ['right', 'left', 'right', 'both'],
  },
  triple: {
    type: 'melee', name: '三刀流', about: '雙手各一把，第三把用腳踢出去，會自己飛回來',
    time: [0.26, 0.26, 0.36, 0.5], damage: [11, 11, 18, 29], hits: [0.18, 0.62], range: 36, halfAngle: 1.25,
    heavy: [3], cost: 5.5, comboWindow: 0.5, moveFactor: 0.46, lunge: 48, crit: 3,
    moves: ['right', 'left', 'throw', 'spin'], reach: [36, 36, 92, 44], arc: [1.25, 1.25, 0.45, Math.PI],
  },
  quad: {
    type: 'melee', name: '四刀流', about: '手上兩把，腳上兩把，打起來像風車',
    time: [0.23, 0.23, 0.29, 0.29, 0.58], damage: [8, 8, 11, 11, 26], hits: [0.16, 0.66], range: 34, halfAngle: 1.2,
    heavy: [4], cost: 5, comboWindow: 0.5, moveFactor: 0.56, lunge: 56, crit: 3,
    moves: ['right', 'left', 'kick', 'back', 'spin'], reach: [34, 34, 40, 40, 50], arc: [1.2, 1.2, 1, 1, Math.PI],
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
  tide: {
    type: 'shoot', name: '水杖', about: '水泡把敵人打濕；第三發是大水球，炸開一圈',
    time: [0.44, 0.44, 0.58], damage: [10, 10, 18], comboWindow: 0.7, speed: 265, life: 1.15, shot: 'drop', element: 'water',
    count: 1, spread: 0, burst: [18, 34], pierce: [0, 0], home: 2.8, chain: 0, magic: 20, cost: 4, moveFactor: 0.74, crit: 0,
  },
  frost: {
    type: 'shoot', name: '冰杖', about: '冰錐讓敵人變慢，打久了會凍住；第四發貫穿',
    time: [0.38, 0.38, 0.38, 0.58], damage: [6.5, 6.5, 6.5, 4], comboWindow: 0.6, speed: 285, life: 0.8, shot: 'ice', element: 'ice',
    count: 1, spread: 0.2, burst: [0, 0], pierce: [0, 1], home: 0.6, chain: 0, magic: 20, cost: 4, moveFactor: 0.55, crit: 0,
  },
  storm: {
    type: 'shoot', name: '雷杖', about: '閃電命中後會跳到旁邊的敵人身上',
    time: [0.42, 0.42, 0.56], damage: [12, 12, 20], comboWindow: 0.65, speed: 560, life: 0.5, shot: 'spark', element: 'storm',
    count: 1, spread: 0, burst: [0, 0], pierce: [0, 0], home: 4, chain: 2, magic: 20, cost: 4, moveFactor: 0.7, crit: 6,
  },
  gale: {
    type: 'shoot', name: '風杖', about: '風刃又快又遠，貫穿好幾隻；第四發一次三把',
    time: [0.34, 0.34, 0.34, 0.48], damage: [9, 9, 9, 8], comboWindow: 0.6, speed: 430, life: 0.75, shot: 'gust', element: 'wind',
    count: 1, spread: 0.3, burst: [0, 0], pierce: [2, 3], home: 1.6, chain: 0, magic: 20, cost: 3.5, moveFactor: 0.82, crit: 4,
  },
  spirit: {
    type: 'shoot', name: '靈杖', about: '放出三顆會自己找敵人的靈光，傷害低但不用瞄準',
    time: [0.46, 0.46, 0.6], damage: [5, 5, 7], comboWindow: 0.65, speed: 235, life: 1.5, shot: 'spirit', element: 'spirit',
    count: 3, spread: 0.9, burst: [0, 0], pierce: [0, 0], home: 7.5, chain: 0, magic: 20, cost: 4, moveFactor: 0.8, crit: 0,
  },
};

export const WEAPON_KINDS = Object.keys(WEAPONS) as WeaponKind[];

/** Weapon damage grows with the item: level, rarity and upgrades. */
export const WEAPON_GROWTH = { level: 0.09, rarity: [1, 1.05, 1.1, 1.16, 1.23], plus: 0.035 };

/** Attack in the air: a flying kick, whatever is in the hands. Once for every jump. Blades on the feet make it hurt more. */
export const KICK = { time: 0.32, damage: 19, push: 330, r: 17, cost: 8, back: 10, daze: 0.35, edge: { triple: 1.2, quad: 1.5 } as Partial<Record<WeaponKind, number>> };

export const BURN = { time: 3, every: 0.5, damage: 3 };
export const POISON = { time: 5, every: 0.5, damage: 2 };
/** Slowed enemies walk at this share of their speed. Enough cold in a short time freezes them. */
export const CHILL = { time: 2.6, slow: 0.92, boss: 0.95, full: 16, frozen: 1 };
export const CRIT = 1.7;
