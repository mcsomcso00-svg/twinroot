// Shared shapes for the game rules. Nothing in src/sim may import Phaser or touch the DOM.
import type { ArtId } from '../data/arts';
import type { BeastId } from '../data/bosses';
import type { Reward } from '../data/land';
import type { FoodId } from '../data/stable';
import type { GemId } from '../data/spoils';
import type { FeatId, MountId, SkinId, TitleId } from '../data/joy';
import type { GameId, SkyChange, SpotKind } from '../data/lively';
import type { LegendId } from '../data/secrets';
import type { TraitId } from '../data/traits';
import type { Lord } from './ordeal';
import type { Biome, FeatureKind, PropKind } from './map';

/** What one player is asking for during one simulation step. */
export interface Command {
  mx: number;
  my: number;
  /** Aim angle in radians, or null to let the game pick the nearest target. */
  aim: number | null;
  /** Held. */
  attack: boolean;
  /** Held. */
  interact: boolean;
  /** Pressed this step. */
  dodge: boolean;
  jump: boolean;
  swap: boolean;
  potion: boolean;
  confirm: boolean;
  /** One for each of the three skill slots. */
  skill: boolean;
  skill2: boolean;
  skill3: boolean;
  /** The large one, once its gauge is full. */
  ult: boolean;
  /** Picks somebody to aim at, or the next one. */
  lock: boolean;
  /** Gets on or off the mount. */
  ride: boolean;
}

export const idleCommand = (): Command => ({
  mx: 0, my: 0, aim: null, attack: false, interact: false,
  dodge: false, jump: false, swap: false, potion: false, confirm: false, skill: false, skill2: false, skill3: false, ult: false, lock: false, ride: false,
});

export type WeaponKind = 'sword' | 'hammer' | 'daggers' | 'sabres' | 'triple' | 'quad' | 'spear' | 'bow' | 'staff' | 'tide' | 'frost' | 'storm' | 'gale' | 'spirit';
/** The ones that live in one land only, each with a way of fighting of its own. */
export type WildKind = 'mole' | 'shield' | 'roller' | 'puppet' | 'angler' | 'puffer' | 'scorpion' | 'mirage' | 'bunny' | 'glass'
  | 'turtle' | 'fuse' | 'stalker' | 'maw' | 'hour' | 'dial' | 'claw' | 'tile' | 'hole' | 'saucer';
export type EnemyKind = 'moss' | 'thorn' | 'stump' | 'horn' | 'wisp' | 'sentry' | 'shade' | 'mimic' | 'crab' | 'prism' | 'moth' | 'imp' | 'gaze' | 'cog' | 'sign' | 'ray'
  | WildKind | 'mite' | 'puff' | 'bat' | 'thief' | 'nest' | 'furnace' | 'egg' | 'totem' | 'arm' | 'boss';
export type BossId = 'mire' | 'bloom' | 'stump' | 'crown' | 'worm' | 'sun' | 'moon' | 'forge' | 'nameless' | 'spider' | 'kraken' | 'hare' | 'tick' | 'neon' | 'red' | 'green' | 'white' | 'triad'
  /** Sacred beasts and somebody who is never in the same place twice. */
  | 'azure' | 'tiger' | 'scarlet' | 'deep' | 'qilin' | 'rover';
export type FieldKind = 'slime' | 'fire' | 'sand' | 'void' | 'ice' | 'ink';
/** What a falling strike looks like on its way down. */
export type SkyKind = 'slime' | 'petal' | 'rock' | 'root' | 'sand' | 'fire' | 'light' | 'anvil' | 'web' | 'ice' | 'mallet' | 'star' | 'bolt' | 'blood' | 'arrow' | 'spear' | 'water' | 'sword' | 'berg';
/** Obstacles that appear in a fight. */
export type BlockKind = 'rock' | 'thorn' | 'bone' | 'anvil' | 'web' | 'ice' | 'moon' | 'root' | 'coral';
export type Slot = 'weapon' | 'head' | 'body' | 'feet' | 'charm' | 'ring' | 'relic';
export type GearSlot = 'main' | 'off' | 'head' | 'body' | 'feet' | 'charm' | 'ring' | 'relic';
export type Stat = 'power' | 'magic' | 'hp' | 'armor' | 'crit' | 'critdmg' | 'haste' | 'speed' | 'stamina' | 'mana' | 'regen' | 'leech' | 'heal' | 'cool' | 'area' | 'luck';
/** Bonuses that only the skill tree gives. */
export type Knack = 'melee' | 'ranged' | 'shot' | 'dodge' | 'heavy' | 'grace';
export type Perk = 'ember' | 'thorns' | 'bloom' | 'gale' | 'wave' | 'execute' | 'pierce' | 'twin' | 'kin' | 'last'
  | 'frostbite' | 'static' | 'venom' | 'ward' | 'riposte' | 'rage' | 'drain' | 'spree' | 'frostskin' | 'starfall' | 'echo' | 'siphon'
  | 'overflow' | 'aegis' | 'split' | 'hunted' | 'stomp' | 'regrow' | 'trail' | 'bond' | 'medic' | 'sprite'
  // Only from the choices at every tenth level.
  | 'twostep' | 'bang' | 'glutton' | 'spare' | 'after' | 'prologue' | 'fourth' | 'still' | 'roam' | 'press' | 'headhunt' | 'sweeper'
  | 'dodgeshield' | 'slowtime' | 'rewind' | 'resonance' | 'glass' | 'swapper' | 'memory' | 'phoenix' | 'shade';
/** Skills of the tree. */
export type CoreSkill = 'whirl' | 'leap' | 'cry' | 'volley' | 'snare' | 'rain' | 'fireball' | 'nova' | 'chain' | 'blink' | 'meteor'
  | 'shield' | 'stone' | 'quake' | 'flower' | 'wind' | 'treant' | 'stance' | 'turret' | 'slow' | 'taunt' | 'recall';
/** Whatever can lie on a key: a skill of the tree, or an art of the weapon. */
export type SkillId = CoreSkill | ArtId;
/** What lies on the three keys. */
export type Bar = [SkillId | null, SkillId | null, SkillId | null];
export type SetId = 'flame' | 'tide' | 'rock' | 'wind' | 'twin' | 'night';
/** Which bonus a hit gets. */
export type School = 'melee' | 'ranged' | 'magic' | 'none';
export type Element = 'fire' | 'water' | 'ice' | 'storm' | 'wind' | 'spirit';

export interface Item {
  id: number;
  base: string;
  /** Set for weapons. */
  kind?: WeaponKind;
  rarity: 0 | 1 | 2 | 3 | 4;
  level: number;
  /** Times upgraded. */
  plus: number;
  affixes: { stat: Stat; value: number }[];
  perks?: Perk[];
  /** Pieces of one set help each other. */
  set?: SetId;
  /** The only one of its name, from a hidden quest. */
  legend?: LegendId;
  /** The boss that kept it, for treasure from long ago. */
  from?: BossId;
  /** What has been set into it, and how often a bonus was changed. */
  gems?: GemId[];
  rolls?: number;
}

/** What a player owns and has learned. This is what gets saved. */
export interface Hero {
  gear: { main: Item; off: Item } & Record<'head' | 'body' | 'feet' | 'charm' | 'ring' | 'relic', Item | null>;
  bag: Item[];
  /** Ranks by skill id. */
  skills: Record<string, number>;
  /** What the three skill keys do. */
  actives: Bar;
  /** The same for a weapon whose own arts are on the keys. Empty places fall back to the ones above. */
  bars: Partial<Record<WeaponKind, Bar>>;
  /** Practice with each weapon, the way it is used, how finished skills go on, and the choices of every tenth level. */
  mastery: Partial<Record<WeaponKind, number>>;
  ways: Partial<Record<WeaponKind, 0 | 1>>;
  forks: Partial<Record<CoreSkill, 0 | 1>>;
  talents: number[];
  essence: number;
  /** Which of its two ultimates each kind of weapon uses. */
  ults: Partial<Record<WeaponKind, 0 | 1 | 2>>;
  nextItem: number;
  /** Which set of starting weapons this hero has been given. */
  kit: number;
  /** Mounts found so far, and the one that comes when called. */
  mounts: MountId[];
  mount: MountId | null;
  /** What each mount has eaten and learned so far, and the food in the bag. */
  gems: Partial<Record<GemId, number>>;
  stable: Partial<Record<MountId, number>>; food: Partial<Record<FoodId, number>>;
  /** What it looks like on top of its gear. */
  skin: SkinId;
  title: TitleId | null;
  /** How often it has done things. Outfits and titles come from these. */
  feats: Partial<Record<FeatId, number>>;
  /** The sacred beast that comes along. */
  patron: BeastId | null;
  /** Chests opened since the last mount, and bosses beaten since the last treasure from long ago. */
  dry: number;
  unlucky: number;
  /** Bosses in a row that kept their own treasure. */
  missed: number;
}

/** What someone takes along to a friend, and home again. */
export interface Character { hero: Hero; level: number; xp: number; sparks: number }

/** Totals from gear and skills. Percent values are whole numbers. */
export interface Build extends Record<Stat | Knack, number> {
  perks: Set<Perk>;
  /** How well the weapon in hand is known, and the way it is used. */
  mastery: number;
  way: 0 | 1;
  /** Pieces worn of each set. */
  sets: Partial<Record<SetId, number>>;
  /** Keepsakes of bosses that are worn. */
  spoils: BossId[];
}
export type Phase = 'lobby' | 'explore' | 'fight' | 'rest' | 'won' | 'lost';

export interface Stats { kills: number; damage: number; revives: number; downs: number }

export interface Player {
  id: 0 | 1;
  active: boolean;
  /** True once this slot has taken part in the current run, so rejoining does not heal. */
  played: boolean;
  x: number; y: number;
  /** Position at the start of the step, for smooth drawing. */
  px: number; py: number;
  kx: number; ky: number;
  facing: number;
  moving: boolean;
  /** The way the player last wanted to walk. */
  heading: number;
  hp: number;
  stamina: number;
  staminaWait: number;
  mana: number;
  potions: number;
  /** The enemy chosen to aim at, or -1. */
  lock: number;
  /** How full the gauge of the ultimate is, from 0 to 100. */
  rage: number;
  hero: Hero;
  /** Two at one device rise together. A visitor has a level of their own. */
  level: number;
  xp: number;
  /** Star dew collected in all playthroughs. */
  sparks: number;
  /** A friend from another device, here with a hero from their own journey. */
  visitor: boolean;
  build: Build;
  /** Which of the two weapons is held. */
  hand: 0 | 1;
  weapon: WeaponKind;
  /** Seconds until each skill can be used again. */
  cools: Partial<Record<SkillId, number>>;
  /** Time left on spells that help. */
  fury: number; stone: number; wind: number;
  /** More of the same: a stance that answers blows, a coat of fire, ice or blades, lightning in the hands, and skills for free. */
  stance: number; coat: number; coatKind: 'fire' | 'ice' | 'blade'; charged: number; free: number;
  /** What the way of the weapon counts, what it was counted on, and how long it lasts. */
  flow: number; flowT: number; flowOn: number;
  /** Seconds since the last attack, and since the last step. */
  idle: number; rooted: number;
  /** Skills used, a second ultimate in store, time after changing weapons, and until the next rebirth. */
  casts: number; spare: number; swapped: number; phoenix: number;
  /** Time left to roll again for free, and to meet a blow with the sword. Rolls so far, and the last one that slipped past something. */
  again: number; parry: number; rolls: number; rolled: number;
  /** A place and a health to go back to. */
  anchor: { x: number; y: number; hp: number; t: number } | null;
  /** Damage a shield still soaks up, and how long it lasts. */
  shield: number; shieldT: number;
  /** Seconds until the protective perk is ready again. */
  ward: number;
  /** Kills in a row, and how long the streak lasts. */
  spree: number; spreeT: number;
  /** Hits counted towards a falling star, and towards the gift of a legendary weapon. */
  stars: number;
  count: number;
  /** Time left in which the next hit is sure to be a critical one. */
  sure: number;
  /** Time left in which every hit is a critical one. */
  deadly: number;
  /** An attack asked for a moment too early. */
  eager: number; pressing: boolean;
  /** Set while a skill throws the player, and what happens on landing. */
  slam: { damage: number; r: number } | null;
  /** Time left in a whirlwind. */
  whirl: number;
  /** Time left in which attacks are faster, or certain to be critical, after a dodge. */
  gale: number;
  ambush: number;
  /** Seconds until a lethal hit can be survived again. */
  saver: number;
  /** Time left in the current swing, 0 when not swinging. */
  swing: number;
  swingDur: number;
  combo: number;
  comboWait: number;
  swingHits: number[];
  /** Seconds left of a flying kick, and whether this jump has had one. */
  kick: number; kicked: boolean;
  /** Time left until the next shot, and how long that wait is. */
  shot: number; shotDur: number;
  dodge: number;
  dodgeDir: number;
  invuln: number;
  /** Time left in the air, and how long this jump lasts. */
  air: number;
  airTime: number;
  /** Set while a spring mushroom throws the player. */
  thrown: { vx: number; vy: number } | null;
  /** Last firm ground, to return to after a fall. */
  safeX: number; safeY: number;
  /** True while the interact key is held, so one press does one thing. */
  using: boolean;
  downed: boolean;
  /** Sitting on the mount, and seconds until that is possible again. */
  riding: boolean; shaken: number;
  /** In the saddle: how many blows the mount still takes and when it has calmed down, how long it has run, the ram and who was rammed, the wait for its special move, and seconds since the last blow. */
  guts: number; gutsT: number; run: number; lance: boolean; rush: number; rushDir: number; rammed: number[]; trick: number; busy: number;
  /** How far each keepsake is, and how long it still rests. */
  spoils: Partial<Record<BossId, { n: number; wait: number }>>;
  /** The same for the trick of an outfit. */
  suit: { n: number; wait: number };
  /** Seconds of silence after a line of a title, and which one it was. */
  hush: number; line: number;
  /** Over water or a chasm, on something that floats. */
  afloat: boolean;
  /** Caught by something: how many blows it still takes to get free, and how long it lasts. */
  held: { by: number; need: number; t: number; damage: number } | null;
  /** Seconds until the spikes of a boss can hurt again. */
  pricked: number;
  /** A clock for what the mount does by itself. */
  gait: number;
  /** 0..1 */
  revive: number;
  reviving: boolean;
  stats: Stats;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number; y: number;
  px: number; py: number;
  kx: number; ky: number;
  hp: number;
  maxHp: number;
  state: 'spawn' | 'move' | 'wind' | 'leap' | 'recover';
  t: number;
  cool: number;
  stun: number;
  target: 0 | 1;
  retarget: number;
  /** Locked attack direction and landing point. */
  dir: number;
  ax: number; ay: number;
  sx: number; sy: number;
  strafe: 1 | -1;
  level: number;
  /** 1 is normal. Named enemies are larger. */
  size: number;
  /** Damage multiplier. */
  power: number;
  name: string;
  /** False while a wandering enemy has not noticed anyone. */
  awake: boolean;
  /** Index of its wandering pack, or -1. */
  pack: number;
  homeX: number; homeY: number;
  /** Time left in which heavy hits cannot stagger it again. */
  steady: number;
  burn: number;
  burnBy: 0 | 1;
  poison: number;
  poisonBy: 0 | 1;
  /** Time left walking slowly, and how close it is to freezing solid. */
  chill: number; ice: number;
  /** Time left soaking wet, and until two elements can meet on it again. */
  wet: number; mixed: number;
  /** Time left taking more damage. */
  marked: number;
  /** Which part of a land's task it stands for, or -1. */
  task: number;
  boss?: BossId;
  /** A copy of a boss, or a second body of it. Only the real one ends the fight. */
  role: '' | 'clone' | 'twin';
  /** Whoever brought it here, or -1. */
  kin: number;
  traits: TraitId[];
  /** Seconds until somebody with a name gives the next order. */
  drill?: number;
  /** Seconds until it can use a trait again, and how often it has called for help. */
  trick: number; calls: number; furious: boolean;
  /** A second bar that has to be broken before health is lost. */
  shell: number; shellMax: number;
  /** Time left in which it takes more damage. */
  open: number;
  /** How much of every hit gets through. More than 1 is soft. */
  soft: number;
  /** Leaves by itself when this has run out. */
  life?: number;
  /** What climbs out of an egg. */
  brood?: EnemyKind[];
  /** Health it started with, so a bar that has grown can be shown longer. */
  baseHp: number;
  /** Which of its stages a boss is in. */
  stage: number;
  /** Height above the ground, only for show. */
  z: number;
  /** Under the ground or between places: it can neither be seen nor hit. */
  hidden: boolean;
  /** Time left in which nothing hurts it. */
  guard: number;
  /** Only for a real boss: its balance, its parts and what else it remembers. */
  lord?: Lord;
  /** One of three that fight together: seconds until the others help it up, and how often they have. */
  down: number; falls: number;
  /** Time left walking around something in the way. */
  skirt: number;
  /** Seconds it has been awake without getting close to anyone. */
  bored: number;
  /** Seconds since a boss was last hit, and how much angrier it has become. */
  calm: number; heat: number;
  /** Stands for this player in a duel, so that everything that hits enemies also hits them. */
  stand?: 0 | 1;
  /** The keeper of something hidden. */
  keeper?: boolean;
}

export interface Shot {
  id: number;
  /** Player id, or -1 for enemies. */
  owner: 0 | 1 | -1;
  x: number; y: number;
  px: number; py: number;
  vx: number; vy: number;
  damage: number;
  life: number;
  pierce: number;
  hits: number[];
  kind?: 'arrow' | 'orb' | 'wave' | 'seed' | 'ice' | 'spark' | 'spirit' | 'star' | 'drop' | 'gust';
  school?: School;
  /** Comes from a skill, not from the weapon. */
  skill?: boolean;
  element?: Element;
  /** How fast it turns towards enemies, in radians per second. */
  home?: number;
  /** Jumps left after a hit. */
  chain?: number;
  /** Breaks into smaller ones when it hits. */
  split?: boolean;
  /** Extra width. */
  r?: number;
  burst?: number;
  burn?: boolean;
  /** Pulls along whoever it hits. */
  drag?: boolean;
  toxic?: boolean;
  heavy?: boolean;
  /** Which boss it comes from, only for its looks. */
  look?: BossId;
  /** Turns while it flies, in radians per second. */
  turn?: number;
  /** Follows the nearest player, in radians per second. */
  seek?: number;
  /** Slows down, stops and comes back: how much speed it loses per second. */
  back?: number;
  /** How often it still comes back from the edge of the ring. */
  bounce?: number;
}

/** A healing flower. */
export interface Bloom { id: number; x: number; y: number; t: number; owner: 0 | 1; wide?: boolean }

/** An item on the ground that only its owner can see and take. */
export interface Loot { id: number; x: number; y: number; t: number; owner: 0 | 1; item: Item }

/** A red warning on the ground that shows where a hit will land. */
export interface Zone {
  owner: number;
  /** 'all' strikes the whole ring apart from its safe places. */
  shape: 'circle' | 'line' | 'all';
  x: number; y: number;
  r: number;
  angle: number;
  len: number;
  t: number;
  dur: number;
  /** Warnings with this strike by themselves when their time is up. */
  boom?: { damage: number; push: number; field?: FieldKind };
  /** Keeps moving with this player until shortly before it strikes. */
  follow?: 0 | 1;
  /** Comes down from the sky. */
  sky?: SkyKind;
  /** Leaves this standing where it lands. */
  block?: { kind: BlockKind; r: number; hits: number; dur: number };
  /** Where a strike on everything does not reach. A place can move along with a player. */
  safe?: { x: number; y: number; r: number; follow?: 0 | 1 }[];
  /** Obstacles protect from it. */
  cover?: boolean;
  /** One square of a table, not a strike that runs somewhere. */
  tile?: boolean;
  /** Not a warning but something to look at. */
  look?: 'portal' | 'grip' | 'gaze' | 'crown' | 'coin';
}

/** An obstacle in a fight. It stops players and shots, and also the boss when it charges. */
export interface Block {
  id: number; kind: BlockKind; x: number; y: number; r: number;
  /** Hits left. 0 means that nothing breaks it. */
  hits: number; max: number;
  t: number; dur: number;
  /** Short wait after each hit. */
  cool: number;
}

/** Lies in wait and goes off when somebody comes close. */
export interface Mine { id: number; x: number; y: number; r: number; t: number; dur: number; damage: number; owner: number }

/** Something a player has called up. */
export interface Spell { id: number; kind: 'rain' | 'meteor' | 'snare' | 'trail' | 'slow'; owner: 0 | 1; x: number; y: number; r: number; t: number; dur: number; damage: number }
/** A helper that fights by itself. */
export interface Ally { id: number; kind: 'treant' | 'sprite' | 'turret'; owner: 0 | 1; x: number; y: number; px: number; py: number; t: number; cool: number; swing: number; dir: number; power: number }

/** A shockwave that runs outward along the ground. It has openings to walk through; a jump or a roll also gets past it. */
export interface Ring {
  id: number; owner: number; x: number; y: number; r: number; speed: number; max: number; damage: number; hits: number[];
  /** Time before it starts to move. */
  wait: number;
  /** Openings: how many, where the first one is, and half their width in radians. */
  gaps: number; turn: number; half: number;
}
/** A beam that sweeps along the ground. Jump over it, or stand further away than it reaches. */
export interface Beam { owner: number; x: number; y: number; angle: number; spin: number; len: number; t: number; warn: number; dur: number; damage: number }
/** Ties a player to a place or to the other one. It has to be torn before its time is up. */
export interface Rope { owner: number; who: 0 | 1; to?: 0 | 1; x: number; y: number; t: number; dur: number; need: number; damage: number }
/** Ground that hurts to stand on. */
export interface Field { id: number; owner: number; kind: FieldKind; x: number; y: number; r: number; t: number; dur: number; damage: number }

export interface Pickup { id: number; kind: 'heart' | 'mana' | 'essence' | 'food'; food?: FoodId; x: number; y: number; life: number; vx: number; vy: number }

export type GameEvent =
  /** The hand of a clock moves on. */
  | { type: 'tick'; x: number; y: number; high: boolean }
  | { type: 'swing'; player: 0 | 1; combo: number; weapon: WeaponKind }
  | { type: 'shoot'; x: number; y: number; enemy: boolean; kind?: Shot['kind'] }
  | { type: 'hit'; x: number; y: number; damage: number; heavy: boolean; enemy: number; crit?: boolean; burn?: boolean; /** Whether it was what the enemy cannot stand, or what it hardly feels. */ match?: -1 | 0 | 1 }
  | { type: 'hurt'; x: number; y: number; damage: number; player: 0 | 1 }
  /** Health lost to the ground, to heat or to spikes. */
  | { type: 'drain'; x: number; y: number; damage: number; player: 0 | 1 }
  | { type: 'evade'; x: number; y: number; player: 0 | 1 }
  | { type: 'dodge'; x: number; y: number; player: 0 | 1 }
  | { type: 'die'; x: number; y: number; kind: EnemyKind }
  | { type: 'spawn'; x: number; y: number }
  | { type: 'slam'; x: number; y: number; r: number }
  | { type: 'down'; x: number; y: number; player: 0 | 1 }
  | { type: 'revive'; x: number; y: number; player: 0 | 1 }
  | { type: 'heal'; x: number; y: number; amount: number }
  | { type: 'mana'; x: number; y: number; amount: number }
  | { type: 'essence'; x: number; y: number; amount: number }
  | { type: 'spoil'; player: 0 | 1; boss: BossId }
  | { type: 'suit'; player: 0 | 1; skin: SkinId }
  | { type: 'gem'; player: 0 | 1; gem: GemId }
  | { type: 'food'; x: number; y: number; food: FoodId }
  | { type: 'trick'; player: 0 | 1; mount: MountId; name: string }
  | { type: 'grown'; player: 0 | 1; mount: MountId; level: number }
  | { type: 'slip'; x: number; y: number; r: number }
  | { type: 'dry'; player: 0 | 1 }
  | { type: 'zap'; points: { x: number; y: number }[] }
  | { type: 'ice'; x: number; y: number; r: number }
  | { type: 'guarded'; x: number; y: number; player: 0 | 1 }
  | { type: 'feature'; kind: FeatureKind; x: number; y: number; player: 0 | 1; text?: string }
  | { type: 'task'; index: number; done: boolean }
  | { type: 'swarm'; x: number; y: number; level: number }
  /** The land does something: a log hits, grass catches fire, a game is won. */
  | { type: 'lively'; what: string; x: number; y: number; n: number }
  | { type: 'hint'; kind: SpotKind }
  | { type: 'warp'; x: number; y: number; x2: number; y2: number }
  | { type: 'sky'; what: SkyChange }
  | { type: 'game'; game: GameId; state: 'start' | 'won' | 'lost'; x: number; y: number; score: number }
  | { type: 'atlas'; player: 0 | 1 }
  | { type: 'race'; state: 'start' | 'light' | 'won' | 'lost'; x: number; y: number }
  | { type: 'tired'; player: 0 | 1 }
  | { type: 'join'; player: 0 | 1 }
  | { type: 'leave'; player: 0 | 1 }
  | { type: 'phase'; phase: Phase; wave: number }
  | { type: 'shrine'; index: number; found: boolean }
  /** Without a reward there was only loot in it. */
  | { type: 'chest'; x: number; y: number; reward: Reward | null }
  | { type: 'mount'; player: 0 | 1; mount: MountId }
  | { type: 'ride'; player: 0 | 1; on: boolean }
  | { type: 'title'; player: 0 | 1; title: TitleId }
  | { type: 'skin'; player: 0 | 1; skin: SkinId }
  /** Chests are full again, or the merchant has moved on. */
  | { type: 'refill' }
  /** Somebody says something, over their own head. */
  | { type: 'say'; x: number; y: number; text: string; who: number }
  | { type: 'party'; site: number; name: string }
  /** Something about the old stories: somebody has heard of one, a chapter begins, goes on or ends. */
  | { type: 'tale'; state: 'heard' | 'start' | 'step' | 'fail' | 'over' | 'note'; boss: BossId; x: number; y: number; name: string; text: string }
  | { type: 'patron'; player: 0 | 1; boss: BeastId; x: number; y: number }
  | { type: 'duel'; state: 'ask' | 'start' | 'go' | 'over' | 'off'; player: 0 | 1; winner?: 0 | 1 | null }
  | { type: 'seal'; state: 'start' | 'step' | 'wrong' | 'done' | 'late'; x: number; y: number; name: string; text: string }
  | { type: 'secret'; stage: number; x: number; y: number; name: string; text: string }
  | { type: 'legend'; x: number; y: number; name: string; colour: number }
  | { type: 'region'; biome: Biome }
  | { type: 'site'; index: number }
  | { type: 'cleanse'; index: number }
  | { type: 'burst'; x: number; y: number; r: number }
  | { type: 'skill'; player: 0 | 1; skill: SkillId }
  /** Two elements have met on an enemy. */
  | { type: 'mix'; x: number; y: number; name: string; colour: number; r: number }
  /** Somebody knows a weapon better now. */
  | { type: 'mastery'; player: 0 | 1; weapon: WeaponKind; step: number }
  | { type: 'charge'; x: number; y: number }
  | { type: 'saved'; player: 0 | 1 }
  | { type: 'loot'; player: 0 | 1; item: Item }
  | { type: 'full'; player: 0 | 1 }
  /** Without a player it is everybody who lives here. */
  | { type: 'level'; level: number; player: 0 | 1 | null }
  | { type: 'jump'; x: number; y: number; player: 0 | 1; spring?: boolean }
  | { type: 'fall'; x: number; y: number; player: 0 | 1 }
  | { type: 'ring'; x: number; y: number }
  | { type: 'roar'; x: number; y: number; boss: BossId; stage: number; /** It has grown a new body. */ changed: boolean }
  | { type: 'break'; x: number; y: number; kind: PropKind }
  | { type: 'trap'; x: number; y: number; fire: boolean }
  | { type: 'plate'; x: number; y: number }
  | { type: 'vault'; index: number }
  | { type: 'altar'; index: number; done: boolean }
  | { type: 'trade'; player: 0 | 1; ok: boolean; need: number; /** There is nothing left to sell to this player. */ out?: boolean }
  | { type: 'travel'; to: number }
  /** Somebody uses something that has a name. */
  | { type: 'cast'; x: number; y: number; enemy: number; name: string; colour: number; boss: boolean }
  | { type: 'mend'; x: number; y: number; amount: number }
  /** A boss does something nobody expects. */
  | { type: 'twist'; x: number; y: number; name: string; text: string }
  | { type: 'shell'; x: number; y: number; r: number; broken: boolean }
  | { type: 'block'; x: number; y: number }
  | { type: 'wall'; x: number; y: number; r: number; kind: BlockKind; gone: boolean }
  | { type: 'ult'; player: 0 | 1; name: string; colour: number; duo: boolean }
  | { type: 'ready'; player: 0 | 1 }
  /** Only for show: something falls, or flashes, or is cut. */
  | { type: 'fall-in'; x: number; y: number; r: number; dur: number; sky: SkyKind }
  | { type: 'kick'; player: 0 | 1; x: number; y: number; hit: boolean }
  | { type: 'cut'; x: number; y: number; x2: number; y2: number; colour: number }
  | { type: 'rematch'; site: number; wins: number };
