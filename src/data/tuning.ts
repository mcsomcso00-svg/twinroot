// Every number that affects how the game feels lives here, so balance changes never touch the rules.
// Distances are in world units (one unit = one art pixel), times in seconds.
import type { EnemyKind } from '../sim/types';

export const STEP = 1 / 60;

export const ARENA = {
  w: 800,
  h: 480,
  margin: 26,
  rocks: [
    { x: 215, y: 150, r: 20 },
    { x: 590, y: 335, r: 22 },
    { x: 560, y: 125, r: 15 },
    { x: 250, y: 350, r: 15 },
  ],
} as const;

/** How far apart two players may drift before the shared screen stops them. */
export const LEASH = { x: 600, y: 350, /** Seconds of pulling before the other player is brought along, and the same with enemies around. */ patience: 2.2, pressed: 5 };

export const PLAYER = {
  radius: 7,
  speed: 98,
  /** Together with the starting clothes this makes 170. */
  hp: 160,
  stamina: 113,
  staminaRegen: 46,
  staminaDelay: 0.4,
  /** Share of normal recovery while attacking or rolling. */
  staminaBusy: 0.4,
  mana: 100,
  manaRegen: 6,
  /** Mana from every hit with a weapon. */
  manaHit: 2,
  potions: 4,
  /** A potion heals this much, plus a share of full health, and refills part of the mana. */
  potionHeal: 45,
  potionShare: 0.3,
  potionMana: 0.5,
  hurtInvuln: 0.65,
  dodge: { cost: 20, time: 0.28, speed: 265, invuln: 0.3 },
  jump: { cost: 9, time: 0.62, speed: 1.2 },
  /** Share of full health lost by falling into water, lava or a chasm. */
  fall: 0.08,
  /** The most one blow may take, as a share of all health, so nobody falls from full health at once. */
  worst: 0.7,
  revive: { range: 30, time: 1.8, share: 0.4, invuln: 2 },
  /** A slot that joins for the first time in the middle of a fight has this share of full health. */
  lateJoin: 0.7,
  autoAimRange: 280,
  /** Shots bend towards an enemy this close to the line of aim, in radians. */
  assist: 0.24,
};

export interface EnemyStats {
  hp: number; radius: number; speed: number; damage: number;
  /** How far hits push it, 0 to 1. */
  push: number;
  /** Whether a heavy hit cancels its attack. */
  staggers: boolean;
  wind: number; recover: number; cool: number;
}

export const ENEMIES: Record<EnemyKind, EnemyStats> = {
  moss: { hp: 38, radius: 8, speed: 46, damage: 12, push: 1, staggers: true, wind: 0.5, recover: 0.6, cool: 1.1 },
  thorn: { hp: 30, radius: 7, speed: 40, damage: 11, push: 0.9, staggers: true, wind: 0.8, recover: 0.5, cool: 1.5 },
  stump: { hp: 140, radius: 13, speed: 30, damage: 28, push: 0.15, staggers: false, wind: 0.95, recover: 1.0, cool: 0.5 },
  horn: { hp: 78, radius: 10, speed: 42, damage: 19, push: 0.45, staggers: true, wind: 0.75, recover: 0.9, cool: 1.4 },
  wisp: { hp: 34, radius: 7, speed: 44, damage: 13, push: 1, staggers: true, wind: 0.95, recover: 0.6, cool: 1.7 },
  sentry: { hp: 115, radius: 12, speed: 30, damage: 17, push: 0.1, staggers: false, wind: 0.85, recover: 0.9, cool: 1.2 },
  shade: { hp: 52, radius: 8, speed: 66, damage: 13, push: 0.9, staggers: true, wind: 0.42, recover: 0.7, cool: 1.3 },
  mimic: { hp: 74, radius: 9, speed: 58, damage: 16, push: 0.8, staggers: true, wind: 0.5, recover: 0.7, cool: 0.9 },
  crab: { hp: 82, radius: 11, speed: 52, damage: 13, push: 0.4, staggers: true, wind: 0.65, recover: 0.6, cool: 1.5 },
  prism: { hp: 58, radius: 9, speed: 26, damage: 19, push: 0.3, staggers: false, wind: 1.15, recover: 0.7, cool: 1.6 },
  moth: { hp: 48, radius: 9, speed: 60, damage: 11, push: 1, staggers: true, wind: 0.7, recover: 0.6, cool: 1.8 },
  imp: { hp: 46, radius: 7, speed: 62, damage: 14, push: 1, staggers: true, wind: 0.5, recover: 0.5, cool: 1.5 },
  gaze: { hp: 78, radius: 10, speed: 40, damage: 15, push: 0.5, staggers: true, wind: 0.8, recover: 0.7, cool: 1.5 },
  cog: { hp: 88, radius: 10, speed: 40, damage: 16, push: 0.3, staggers: true, wind: 0.6, recover: 1.1, cool: 1.5 },
  sign: { hp: 80, radius: 11, speed: 30, damage: 15, push: 0.2, staggers: false, wind: 1.0, recover: 1.4, cool: 1.4 },
  ray: { hp: 76, radius: 11, speed: 58, damage: 15, push: 0.6, staggers: true, wind: 0.65, recover: 0.8, cool: 1.6 },
  // Two that live in each land and nowhere else.
  mole: { hp: 52, radius: 8, speed: 34, damage: 15, push: 0.8, staggers: true, wind: 0.45, recover: 1.5, cool: 0.9 },
  shield: { hp: 92, radius: 11, speed: 34, damage: 15, push: 0.15, staggers: false, wind: 0.6, recover: 1.1, cool: 1.3 },
  roller: { hp: 84, radius: 10, speed: 36, damage: 16, push: 0.4, staggers: true, wind: 0.7, recover: 1.5, cool: 1.2 },
  puppet: { hp: 54, radius: 8, speed: 62, damage: 12, push: 0.9, staggers: true, wind: 0.42, recover: 0.8, cool: 1.3 },
  angler: { hp: 78, radius: 11, speed: 40, damage: 13, push: 0.4, staggers: true, wind: 0.75, recover: 0.9, cool: 1.6 },
  puffer: { hp: 64, radius: 9, speed: 40, damage: 13, push: 0.9, staggers: false, wind: 0.95, recover: 1.9, cool: 0.9 },
  scorpion: { hp: 72, radius: 10, speed: 78, damage: 13, push: 0.5, staggers: true, wind: 0.5, recover: 0.8, cool: 1.5 },
  mirage: { hp: 60, radius: 8, speed: 50, damage: 15, push: 0.9, staggers: true, wind: 0.95, recover: 0.9, cool: 1.7 },
  bunny: { hp: 66, radius: 8, speed: 50, damage: 15, push: 0.9, staggers: true, wind: 0.4, recover: 1.4, cool: 1.3 },
  glass: { hp: 76, radius: 10, speed: 28, damage: 16, push: 0.3, staggers: false, wind: 0.95, recover: 0.8, cool: 1.7 },
  turtle: { hp: 120, radius: 13, speed: 20, damage: 14, push: 0.1, staggers: false, wind: 0.8, recover: 1.2, cool: 1.2 },
  fuse: { hp: 46, radius: 8, speed: 66, damage: 24, push: 3.4, staggers: false, wind: 0.5, recover: 0.4, cool: 0.4 },
  stalker: { hp: 96, radius: 10, speed: 205, damage: 22, push: 0.1, staggers: false, wind: 0.34, recover: 1.3, cool: 0.5 },
  maw: { hp: 105, radius: 12, speed: 36, damage: 14, push: 0.25, staggers: false, wind: 0.5, recover: 1.0, cool: 1.5 },
  hour: { hp: 74, radius: 9, speed: 52, damage: 17, push: 0.8, staggers: true, wind: 0.5, recover: 1.5, cool: 1.5 },
  dial: { hp: 110, radius: 12, speed: 22, damage: 15, push: 0.05, staggers: false, wind: 0.8, recover: 1.2, cool: 1.3 },
  claw: { hp: 90, radius: 11, speed: 74, damage: 17, push: 0.1, staggers: false, wind: 1.15, recover: 1.7, cool: 1.0 },
  tile: { hp: 88, radius: 11, speed: 32, damage: 18, push: 0.3, staggers: false, wind: 0.6, recover: 1.5, cool: 1.3 },
  hole: { hp: 92, radius: 10, speed: 34, damage: 21, push: 0.2, staggers: false, wind: 0.5, recover: 1.5, cool: 1.6 },
  saucer: { hp: 78, radius: 11, speed: 66, damage: 12, push: 0.6, staggers: true, wind: 0.9, recover: 0.9, cool: 1.6 },
  // Small ones that come in crowds.
  mite: { hp: 15, radius: 5, speed: 60, damage: 7, push: 1.2, staggers: true, wind: 0.42, recover: 0.5, cool: 1.0 },
  puff: { hp: 11, radius: 6, speed: 36, damage: 11, push: 1.3, staggers: true, wind: 0.75, recover: 0.5, cool: 0.4 },
  bat: { hp: 18, radius: 6, speed: 70, damage: 8, push: 1.2, staggers: true, wind: 0.5, recover: 0.6, cool: 1.6 },
  /** Never fights, only runs. */
  thief: { hp: 105, radius: 8, speed: 104, damage: 0, push: 0.5, staggers: false, wind: 1, recover: 1, cool: 1 },
  // These never move.
  nest: { hp: 95, radius: 13, speed: 0, damage: 0, push: 0, staggers: false, wind: 0.6, recover: 0.5, cool: 2.6 },
  furnace: { hp: 640, radius: 21, speed: 0, damage: 15, push: 0, staggers: false, wind: 1, recover: 0.6, cool: 2 },
  // Things a boss brings along. Their health is set by the boss.
  egg: { hp: 30, radius: 9, speed: 0, damage: 0, push: 0, staggers: false, wind: 0.5, recover: 0.5, cool: 1 },
  totem: { hp: 60, radius: 10, speed: 0, damage: 12, push: 0, staggers: false, wind: 0.9, recover: 0.6, cool: 1.6 },
  arm: { hp: 90, radius: 10, speed: 0, damage: 15, push: 0, staggers: false, wind: 0.85, recover: 0.8, cool: 1.1 },
  /** Bosses bring their own numbers. */
  boss: { hp: 1, radius: 24, speed: 45, damage: 20, push: 0, staggers: false, wind: 0.8, recover: 0.5, cool: 1 },
};

export const ATTACKS = {
  moss: { trigger: 78, leap: 0.34, radius: 18 },
  thorn: { near: 115, far: 170, range: 235, shotSpeed: 185 },
  stump: { trigger: 50, reach: 24, radius: 44 },
  horn: { trigger: 165, charge: 0.5, speed: 380, width: 11 },
  wisp: { near: 95, far: 150, range: 200, radius: 21 },
  sentry: { trigger: 105, reach: 150, speed: 150 },
  /** Runs straight, then turns like the hand of a clock. */
  cog: { trigger: 190, dash: 0.42, speed: 400, width: 11, times: 3 },
  sign: { len: 175, turn: 1.15 },
  ray: { trigger: 210, glide: 0.75, speed: 300, every: 0.15, radius: 21, wait: 0.75 },
  shade: { trigger: 95, dash: 0.2, speed: 470, width: 9, times: 3 },
  mite: { trigger: 46, leap: 0.24, radius: 12 },
  puff: { trigger: 30, radius: 27 },
  bat: { trigger: 130, swoop: 0.4, speed: 300, width: 8 },
  /** Runs when anyone is this close, for this long, and then has to catch its breath. */
  thief: { sees: 190, run: 2.6, rest: 1.5 },
  nest: { brood: 5, sees: 230 },
  furnace: { sees: 330, brood: 2, radius: 27 },
  arm: { reach: 105, width: 13 },
  totem: { shotSpeed: 125 },
  egg: { hatch: 7 },
};

export const WAVES: Partial<Record<EnemyKind, number>>[] = [
  { mite: 6, moss: 3 },
  { mite: 6, moss: 4, thorn: 3 },
  { puff: 6, moss: 3, thorn: 3, stump: 1, imp: 1 },
  { mite: 6, bat: 4, moss: 3, thorn: 3, stump: 1, horn: 2, crab: 1 },
  { mite: 6, puff: 4, bat: 4, moss: 3, thorn: 3, stump: 2, horn: 2, wisp: 2, shade: 1 },
];

/** Two players face this many times more enemies. */
export const COOP_COUNT = 1.7;
/** Enemy level of the first wave in the challenge room, and levels gained per wave. */
export const WAVE_LEVEL = 3;
export const WAVE_GROWTH = 1.2;
export const SPAWN_GAP = 0.28;
export const SPAWN_TIME = 0.8;
export const REST_TIME = 4;
/** Share of full health given back between waves. */
export const REST_HEAL = 0.3;

/** What beaten enemies leave behind. Small ones use the second number for essence. The bloom effect adds its share to hearts. */
export const DROPS = { heart: 0.05, /** From whatever a boss or another monster has called. */ called: 0.015, mana: 0.08, essence: [0.45, 0.22] } as const;
export const BLOOM = 0.06;
export const SMALL: EnemyKind[] = ['mite', 'puff', 'bat'];
/** Hearts give this much health plus a share, orbs this much mana, and both fly to whoever is close. */
export const PICKUP = { heal: 10, share: 0.05, mana: 22, life: 25, magnet: 58 };
/** A wave's openings: how many, and half their width in radians. */
export const WAVE = { gaps: 3, half: 0.36, speed: 118, wait: 0.55 };
