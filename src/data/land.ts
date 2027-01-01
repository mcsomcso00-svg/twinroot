// The layout and rules of the open world. Distances are in world units; a player walks about 98 a second.
import { hypot, sq } from '../sim/exact';
import type { Biome, FeatureKind, FluidKind } from '../sim/map';
import type { Style } from '../sim/shape';
import type { BossId, EnemyKind } from '../sim/types';

type Counts = Partial<Record<EnemyKind, number>>;
export interface SiteWave { foes?: Counts; elites?: { kind: EnemyKind; name: string }[]; bosses?: BossId[] }
interface Spot { x: number; y: number }
/** A place where the way out closes until the fight is over. */
export interface Trial extends Spot { name: string; level: number; waves: SiteWave[] }
export interface Site extends Trial { id: string }
export interface Gate extends Spot { to: number; /** Opens once the last root of this land is cleansed. */ locked: boolean }

/** How the way to a land's last root is found. Every land asks for something else. */
export type QuestKind = 'roots' | 'trail' | 'beacons' | 'dial' | 'hare' | 'furnaces' | 'lights' | 'clocks' | 'sheep' | 'stars';
export interface Quest {
  kind: QuestKind;
  /** What to do, in a few words, and how it works. */
  title: string;
  about: string;
  /** What each of the places is called. */
  item: string;
  /** What keeps the last root closed. */
  shut: string;
  spots: Spot[];
  /** Where things have to be brought. */
  home?: Spot;
}
/** A small village: a shrine with people around it. */
export interface Village { name: string; folk: { name: string; text: string }[] }

export interface LandPlan {
  id: string;
  /** One word for its style: grass, wood, water, sun, moon, fire, dark, time, dream or star. */
  element: string;
  name: string;
  about: string;
  /** How the land is built. */
  style: Style;
  w: number;
  h: number;
  seed: number;
  /** Colour laid over everything, from 0 to 1. Without one, day and night pass. */
  light?: [number, number, number];
  /** Colour of the lights that drift through the air. */
  motes: number;
  /** Each biome grows outward from these points. */
  biomes: Partial<Record<Biome, Spot[]>>;
  /** The first shrine is the starting camp. */
  shrines: (Spot & { name: string })[];
  roads: Spot[][];
  lakes: [number, number, number][];
  /** Streams, lava and chasms. Wherever a road crosses one there is a bridge. */
  rivers: { kind: FluidKind; width: number; points: Spot[] }[];
  /** Size of the walled rooms the land is divided into. */
  room: number;
  sites: Site[];
  altars: Trial[];
  gates: Gate[];
  merchant: Spot;
  /** Old stones with something written on them. */
  stones: (Spot & { text: string })[];
  quest: Quest;
  villages: Village[];
  /** What lives in a region here, when it is not what lives there elsewhere. */
  dwellers?: Partial<Record<Biome, EnemyKind[][]>>;
  counts: { chests: number; vaults: number; traps: number; props: number; bombs: number; springs: number; hunts: string[] };
}

const at = (x: number, y: number) => ({ x, y });

export interface BiomeRules { level: number; trees: number; rocks: number; walls: number; /** How crooked the walls are. */ wobble: number; /** The small ones that come along. */ crowd: EnemyKind[]; packs: EnemyKind[][] }
export const BIOME: Record<Biome, BiomeRules> = {
  meadow: { level: 1, trees: 0.32, rocks: 0.1, walls: 0.3, wobble: 90, crowd: ['mite', 'puff'], packs: [['moss', 'moss'], ['moss', 'moss', 'moss'], ['moss', 'thorn'], ['mole', 'moss'], ['mole']] },
  amber: { level: 4, trees: 0.95, rocks: 0.08, walls: 0.42, wobble: 90, crowd: ['mite', 'bat'], packs: [['horn', 'moss'], ['shield', 'thorn', 'thorn'], ['mole', 'horn'], ['stump', 'moss'], ['mole', 'moss', 'moss']] },
  marsh: { level: 3, trees: 0.55, rocks: 0.1, walls: 0.25, wobble: 90, crowd: ['puff', 'puff', 'mite'], packs: [['wisp', 'moss', 'moss'], ['mole', 'mole'], ['wisp', 'wisp'], ['shield', 'wisp']] },
  slate: { level: 6, trees: 0.24, rocks: 0.85, walls: 0.72, wobble: 50, crowd: ['bat', 'mite'], packs: [['shield', 'horn'], ['stump', 'thorn'], ['shield', 'thorn', 'thorn'], ['sentry', 'mole'], ['horn', 'horn']] },
  heart: { level: 7, trees: 0.8, rocks: 0.12, walls: 0.4, wobble: 70, crowd: ['bat', 'puff'], packs: [['shield', 'shield', 'wisp'], ['stump', 'wisp'], ['mole', 'mole', 'thorn'], ['shade', 'shield', 'thorn']] },
  timber: { level: 10, trees: 0.5, rocks: 0.06, walls: 0.8, wobble: 16, crowd: ['mite', 'mite', 'bat'], packs: [['roller', 'roller'], ['puppet', 'puppet'], ['mimic', 'puppet'], ['roller', 'puppet'], ['mimic', 'mimic'], ['shield', 'roller']] },
  tide: { level: 12, trees: 0.35, rocks: 0.3, walls: 0.2, wobble: 100, crowd: ['puff', 'mite'], packs: [['angler', 'angler'], ['puffer', 'puffer'], ['crab', 'angler'], ['puffer', 'crab'], ['angler', 'puffer', 'puffer']] },
  coral: { level: 13, trees: 0.9, rocks: 0.2, walls: 0.45, wobble: 80, crowd: ['puff'], packs: [['puffer', 'puffer', 'puffer'], ['angler', 'crab'], ['crab', 'puffer'], ['angler', 'angler', 'puffer']] },
  dune: { level: 15, trees: 0.12, rocks: 0.3, walls: 0.3, wobble: 110, crowd: ['mite', 'bat'], packs: [['scorpion', 'scorpion'], ['mirage'], ['scorpion', 'prism'], ['mirage', 'scorpion']] },
  oasis: { level: 15, trees: 0.9, rocks: 0.1, walls: 0.2, wobble: 90, crowd: ['mite', 'puff'], packs: [['scorpion', 'scorpion', 'mite', 'mite'], ['mirage', 'prism'], ['scorpion', 'thorn', 'thorn']] },
  ruin: { level: 17, trees: 0.05, rocks: 0.12, walls: 0.96, wobble: 0, crowd: ['bat', 'mite'], packs: [['mirage', 'mirage'], ['prism', 'scorpion'], ['sentry', 'mirage'], ['prism', 'prism', 'scorpion'], ['sentry', 'scorpion']] },
  lunar: { level: 18, trees: 0.25, rocks: 0.6, walls: 0.5, wobble: 90, crowd: ['bat', 'puff'], packs: [['bunny', 'bunny'], ['glass', 'bunny'], ['moth', 'moth'], ['glass', 'moth'], ['bunny', 'moth']] },
  gloam: { level: 17, trees: 0.85, rocks: 0.12, walls: 0.35, wobble: 90, crowd: ['bat', 'puff'], packs: [['glass', 'glass'], ['moth', 'bunny'], ['glass', 'bunny', 'bunny'], ['moth', 'moth', 'glass']] },
  ash: { level: 20, trees: 0.3, rocks: 0.45, walls: 0.55, wobble: 60, crowd: ['mite', 'puff'], packs: [['fuse', 'fuse', 'fuse'], ['turtle', 'imp'], ['imp', 'imp', 'fuse'], ['turtle', 'fuse', 'fuse']] },
  frost: { level: 20, trees: 0.5, rocks: 0.4, walls: 0.6, wobble: 40, crowd: ['bat', 'mite'], packs: [['turtle', 'turtle'], ['sentry', 'fuse', 'fuse'], ['imp', 'turtle'], ['bunny', 'fuse']] },
  ember: { level: 22, trees: 0.2, rocks: 0.6, walls: 0.7, wobble: 40, crowd: ['puff', 'bat'], packs: [['turtle', 'imp', 'imp'], ['fuse', 'fuse', 'imp'], ['turtle', 'turtle', 'fuse'], ['imp', 'fuse', 'fuse']] },
  dark: { level: 24, trees: 0.35, rocks: 0.3, walls: 0.75, wobble: 60, crowd: ['bat', 'mite', 'puff'], packs: [['stalker', 'gaze'], ['maw', 'gaze'], ['stalker', 'stalker'], ['maw', 'shade', 'shade'], ['maw', 'stalker']] },
  clock: { level: 29, trees: 0.55, rocks: 0.05, walls: 0.5, wobble: 0, crowd: ['mite', 'bat'], packs: [['hour', 'hour'], ['dial', 'cog'], ['dial', 'hour'], ['cog', 'hour'], ['dial', 'mite', 'mite', 'mite']] },
  rust: { level: 30, trees: 0.45, rocks: 0.3, walls: 0.5, wobble: 10, crowd: ['mite', 'puff'], packs: [['hour', 'cog'], ['dial', 'dial'], ['cog', 'cog', 'hour'], ['fuse', 'fuse', 'dial']] },
  neon: { level: 33, trees: 0.6, rocks: 0.04, walls: 0.9, wobble: 0, crowd: ['bat', 'mite'], packs: [['tile', 'tile', 'tile'], ['claw', 'sign'], ['claw', 'tile'], ['sign', 'tile', 'tile'], ['claw', 'claw']] },
  cotton: { level: 34, trees: 0.7, rocks: 0.05, walls: 0.5, wobble: 30, crowd: ['puff', 'puff', 'bat'], packs: [['claw', 'claw'], ['sign', 'claw'], ['tile', 'tile', 'claw'], ['puffer', 'puffer', 'claw']] },
  comet: { level: 37, trees: 0.5, rocks: 0.2, walls: 0.5, wobble: 60, crowd: ['bat', 'puff'], packs: [['saucer', 'saucer'], ['ray', 'saucer'], ['hole', 'saucer'], ['ray', 'ray'], ['hole', 'ray']] },
  abyss: { level: 38, trees: 0.55, rocks: 0.2, walls: 0.5, wobble: 60, crowd: ['bat', 'mite', 'puff'], packs: [['hole', 'hole'], ['hole', 'saucer', 'saucer'], ['ray', 'hole'], ['saucer', 'stalker'], ['ray', 'saucer', 'hole']] },
  blight: { level: 25, trees: 0.8, rocks: 0.2, walls: 0.5, wobble: 80, crowd: ['puff', 'mite'], packs: [['maw', 'maw'], ['stalker', 'gaze', 'gaze'], ['maw', 'puppet'], ['stalker', 'maw']] },
};

/** Drawn at a smaller scale; see `grow` below. */
const PLANS: LandPlan[] = [
  {
    id: 'forest', element: '草', name: '雙根森林', about: '一切開始枯萎的地方', style: 'plains', w: 3840, h: 2880, seed: 20261, room: 330, motes: 0xffe9a3,
    biomes: {
      meadow: [at(1920, 1750), at(1000, 2350), at(1950, 2500), at(1900, 1250)],
      amber: [at(3200, 850), at(3000, 450), at(3350, 1300)],
      marsh: [at(650, 700), at(450, 1250), at(950, 350)],
      slate: [at(3100, 2350), at(3400, 1950), at(2800, 2650)],
      heart: [at(1920, 360)],
    },
    shrines: [
      { ...at(1920, 1760), name: '起點營地' }, { ...at(1060, 1100), name: '苔石神龕' }, { ...at(2700, 1150), name: '落葉神龕' },
      { ...at(2600, 2160), name: '岩隙神龕' }, { ...at(1920, 900), name: '守谷神龕' }, { ...at(900, 2300), name: '南坡神龕' },
    ],
    roads: [
      [at(1920, 1760), at(1520, 1450), at(1060, 1100), at(640, 720)],
      [at(1920, 1760), at(2320, 1500), at(2700, 1150), at(3200, 860)],
      [at(1920, 1760), at(2250, 1960), at(2600, 2160), at(3120, 2360)],
      [at(1920, 1760), at(1970, 1300), at(1920, 900), at(1920, 430)],
      [at(1920, 1760), at(1420, 2100), at(900, 2300), at(420, 2480)],
      [at(1920, 900), at(2120, 870)],
      [at(3200, 860), at(3480, 1300), at(3420, 1780), at(3120, 2360)],
    ],
    lakes: [
      [1420, 640, 80], [1510, 700, 95], [1450, 780, 70], [340, 1720, 90], [450, 1790, 110], [370, 1900, 85],
      [2380, 640, 75], [2450, 730, 90], [2120, 2480, 85], [2030, 2550, 80], [3660, 1620, 70],
    ],
    rivers: [
      { kind: 'water', width: 24, points: [at(1450, 0), at(1470, 420), at(1260, 900), at(1340, 1250), at(1190, 1700), at(1290, 2200), at(1150, 2880)] },
      { kind: 'water', width: 24, points: [at(3840, 1500), at(3300, 1600), at(2900, 1650), at(2600, 1800), at(2440, 2080), at(2480, 2500), at(2350, 2880)] },
    ],
    sites: [
      { id: 'marsh', name: '沼地古根', ...at(640, 720), level: 3, waves: [{ foes: { mole: 2, wisp: 1 } }, { bosses: ['mire'] }] },
      { id: 'amber', name: '琥珀古根', ...at(3200, 860), level: 5, waves: [{ foes: { shield: 1, horn: 1, thorn: 1 } }, { bosses: ['bloom'] }] },
      { id: 'slate', name: '灰岩古根', ...at(3120, 2360), level: 7, waves: [{ foes: { shield: 1, thorn: 2, mole: 1 } }, { bosses: ['stump'] }] },
      { id: 'heart', name: '心木', ...at(1920, 430), level: 9, waves: [{ foes: { stump: 1, wisp: 1, shield: 1 } }, { bosses: ['crown'] }] },
    ],
    altars: [
      { name: '獵人祭壇', ...at(420, 2480), level: 4, waves: [{ foes: { mole: 3 } }, { elites: [{ kind: 'horn', name: '斷角・老鐵' }] }] },
      { name: '落葉祭壇', ...at(3480, 1300), level: 6, waves: [{ foes: { thorn: 2, moss: 3 } }, { elites: [{ kind: 'wisp', name: '提燈・夜不眠' }] }] },
    ],
    gates: [{ ...at(2120, 860), to: 1, locked: true }],
    merchant: at(2010, 1850),
    stones: [
      { ...at(1830, 1690), text: '紅色的地面要離開。藍色的波有缺口，從缺口走過去。' },
      { ...at(1180, 1060), text: '河不深，但跳不過去的人都這麼說。' },
      { ...at(2800, 1040), text: '兩塊石板，一塊等你，一塊等另一個你。' },
      { ...at(1830, 960), text: '這裡埋過三顆種子。第三顆，沒有人記得名字。' },
    ],
    quest: { kind: 'roots', title: '淨化三條古根', about: '沼地、琥珀、灰岩，三條根可以照任何順序。三條都醒了，心木才會開。', item: '古根', shut: '心木還被三條古根鎖著', spots: [] },
    villages: [
      { name: '木橋村', folk: [{ name: '守橋人・阿棠', text: '三條根，三個方向。先走平的路，再走斜的路。' }, { name: '採菇的小滿', text: '膨膨菇快炸的時候會變胖。先戳破它，炸到的是別人。' }] },
      { name: '落穗村', folk: [{ name: '老農・阿禾', text: '背著袋子跑的那個，追牠！牠喘氣的時候才打得到。' }, { name: '等船的阿汐', text: '看見草裡在發光嗎？蹲下去挖，常常有好東西。' }] },
    ],
    counts: { chests: 14, vaults: 3, traps: 14, props: 90, bombs: 22, springs: 9, hunts: ['肥苔・滾滾', '霜鬚・老樹人', '紅角・急先鋒'] },
  },
  {
    id: 'wood', element: '木', name: '巨木迴廊', about: '走在一圈一圈的年輪裡，中間是最老的那一年', style: 'rings', w: 3600, h: 2700, seed: 41877, room: 240, light: [0.94, 0.84, 0.7], motes: 0xffc87a,
    biomes: { timber: [at(1800, 1300), at(900, 900), at(2700, 1700), at(1700, 500), at(2500, 700)], amber: [at(600, 2200), at(3100, 500), at(1700, 2300)] },
    shrines: [{ ...at(420, 2150), name: '樹腳營地' }, { ...at(1050, 1300), name: '年輪神龕' }, { ...at(1900, 1950), name: '落枝神龕' }, { ...at(2350, 1000), name: '樹心神龕' }],
    roads: [
      [at(420, 2150), at(760, 1700), at(1050, 1300), at(1000, 760), at(1500, 420)],
      [at(420, 2150), at(1150, 2250), at(1900, 1950), at(2500, 1800), at(2350, 1000), at(3000, 600)],
      [at(1050, 1300), at(1700, 1250), at(2350, 1000)],
      [at(2500, 1800), at(3100, 2200)],
      [at(3000, 600), at(3300, 960)],
    ],
    lakes: [[1500, 1700, 60], [2800, 1300, 65]],
    rivers: [
      { kind: 'pit', width: 23, points: [at(1300, 0), at(1330, 900), at(1420, 1500), at(1500, 2050), at(1450, 2700)] },
      { kind: 'water', width: 23, points: [at(3600, 1500), at(2900, 1480), at(2050, 1500), at(2050, 700), at(2000, 0)] },
    ],
    sites: [
      { id: 'rings', name: '年輪古根', ...at(1500, 420), level: 10, waves: [{ foes: { roller: 2, puppet: 1 } }, { elites: [{ kind: 'mimic', name: '寶箱・大胃王' }, { kind: 'puppet', name: '木匠・無榫' }] }] },
      { id: 'timber', name: '樹心古根', ...at(3000, 600), level: 12, waves: [{ foes: { puppet: 2, roller: 1 } }, { bosses: ['spider'] }] },
    ],
    altars: [{ name: '木屑祭壇', ...at(3100, 2200), level: 12, waves: [{ foes: { mimic: 2, puppet: 1 } }, { elites: [{ kind: 'roller', name: '蛀心・獨角' }] }] }],
    gates: [{ ...at(300, 2040), to: 0, locked: false }, { ...at(3310, 960), to: 2, locked: true }],
    merchant: at(520, 2240),
    stones: [{ ...at(520, 2060), text: '這裡有些箱子會自己打開。先打再說。' }, { ...at(1140, 1220), text: '每一圈年輪都是一年。最外面這圈是空的。' }, { ...at(2440, 920), text: '網不是用來抓蟲的，是用來撐住這棵樹的。' }],
    quest: { kind: 'trail', title: '跟著蛛絲走', about: '割開營地附近的繭，地上會出現一條絲。跟著絲找到下一個繭，最後一條通往巢穴。', item: '繭', shut: '巢穴的入口藏起來了，要跟著絲才找得到', spots: [at(820, 1480), at(1650, 820), at(1650, 2050), at(2550, 1350)] },
    villages: [
      { name: '刨花鎮', folk: [{ name: '木匠・阿榫', text: '絲只有兩端。一端是我們，一端是牠。' }, { name: '學徒・小刨', text: '割開繭以前先喘口氣，裡面的東西都餓了很久。' }] },
      { name: '枝頭集', folk: [{ name: '賣燈的阿芒', text: '看不到絲了？回到上一個繭，它還在那裡。' }, { name: '爬樹的豆豆', text: '爬上瞭望塔，半座森林都看得見。' }] },
    ],
    dwellers: { amber: [['puppet', 'roller'], ['roller', 'horn'], ['puppet', 'mimic']] },
    counts: { chests: 12, vaults: 3, traps: 30, props: 150, bombs: 18, springs: 7, hunts: ['空心・敲敲', '樹脂・慢慢', '枯枝・三指'] },
  },
  {
    id: 'water', element: '水', name: '沉潮海宮', about: '海底長出了迷宮，珊瑚每天都在改路', style: 'maze', w: 3800, h: 2800, seed: 33091, room: 380, light: [0.82, 0.96, 1], motes: 0xb8f4ff,
    biomes: { tide: [at(500, 1900), at(1500, 1500), at(2400, 2100), at(3100, 1200), at(1900, 700)], coral: [at(900, 700), at(2700, 600), at(3300, 2100), at(1500, 2400)] },
    shrines: [{ ...at(420, 1700), name: '淺灘營地' }, { ...at(1150, 1000), name: '貝殼神龕' }, { ...at(1950, 1700), name: '中島神龕' }, { ...at(2850, 1350), name: '浪頭神龕' }],
    roads: [
      [at(420, 1700), at(900, 1500), at(1150, 1000), at(1000, 520)],
      [at(900, 1500), at(1950, 1700), at(2850, 1350), at(3250, 720)],
      [at(1150, 1000), at(2000, 850), at(2850, 1350)],
      [at(1950, 1700), at(2250, 2300), at(3100, 2300)],
      [at(3250, 720), at(3500, 1060)],
    ],
    lakes: [[650, 1100, 90], [740, 1170, 80], [1500, 1250, 85], [1590, 1300, 70], [2300, 1250, 95], [2400, 1170, 80], [1400, 2050, 90], [1500, 2120, 80], [2750, 1850, 90], [2850, 1920, 75], [3350, 1650, 85], [700, 2300, 100], [810, 2380, 80], [2200, 380, 85], [2300, 450, 70]],
    rivers: [
      { kind: 'water', width: 44, points: [at(1600, 0), at(1560, 600), at(1520, 950), at(1400, 1600), at(1050, 1950), at(1050, 2800)] },
      { kind: 'water', width: 46, points: [at(2550, 0), at(2500, 700), at(2500, 1100), at(2430, 1500), at(2600, 1950), at(2650, 2800)] },
      { kind: 'water', width: 38, points: [at(0, 1300), at(650, 1330), at(900, 1220), at(1500, 1150)] },
      { kind: 'water', width: 38, points: [at(2500, 1800), at(3100, 1700), at(3800, 1500)] },
    ],
    sites: [
      { id: 'coral', name: '珊瑚古根', ...at(1000, 520), level: 13, waves: [{ foes: { puffer: 2, angler: 1 } }, { elites: [{ kind: 'crab', name: '鐵鉗・橫行' }, { kind: 'angler', name: '燈魚・小夜' }] }] },
      { id: 'tide', name: '漩渦古根', ...at(3250, 720), level: 15, waves: [{ foes: { angler: 1, puffer: 2 } }, { bosses: ['kraken'] }] },
    ],
    altars: [{ name: '沉船祭壇', ...at(3100, 2300), level: 15, waves: [{ foes: { crab: 2, puffer: 1 } }, { elites: [{ kind: 'puffer', name: '船首・無名' }] }] }],
    gates: [{ ...at(300, 1580), to: 1, locked: false }, { ...at(3510, 1060), to: 3, locked: true }],
    merchant: at(500, 1800),
    stones: [{ ...at(520, 1610), text: '螃蟹只會往旁邊走。你也可以。' }, { ...at(1240, 920), text: '海面下有八隻手。數到七的時候要小心。' }, { ...at(2040, 1620), text: '蘑菇會把人丟過水面。它們覺得很好玩。' }],
    quest: { kind: 'beacons', title: '點亮三座潮燈', about: '點燃潮燈後要守在光圈裡，直到火燒旺。三座都亮了，潮水就會退。', item: '潮燈', shut: '漩渦還沒退，要先點亮三座潮燈', spots: [at(2050, 1000), at(2350, 2250), at(3450, 1950)] },
    villages: [
      { name: '浮木村', folk: [{ name: '燈塔守・老潮', text: '火剛點著的時候最弱。別離開光圈，牠們會來吹熄它。' }, { name: '補網的阿汀', text: '鈴鐺要兩個一起響。一個人也行，跑快一點。' }] },
      { name: '貝殼集', folk: [{ name: '潛水的小沫', text: '三盞燈一起亮，海就會想起自己該退到哪裡。' }, { name: '曬鹽的阿滷', text: '泡一下溫泉，身上的傷就不見了。' }] },
    ],
    counts: { chests: 13, vaults: 3, traps: 16, props: 110, bombs: 18, springs: 16, hunts: ['潮拳・左撇子', '泡沫・細語', '深藍・老水手'] },
  },
  {
    id: 'desert', element: '日', name: '沉沙古城', about: '西邊只有沙丘，東邊的街道底下還有人在敲門', style: 'city', w: 4200, h: 3000, seed: 77123, room: 270, light: [1, 0.95, 0.8], motes: 0xffe08a,
    biomes: {
      dune: [at(500, 1300), at(1400, 600), at(900, 1000), at(2000, 250), at(1900, 1600)],
      oasis: [at(1450, 2350), at(700, 2550), at(1900, 2700)],
      ruin: [at(2700, 1500), at(3500, 1400), at(3000, 700), at(3200, 2400), at(2700, 2000)],
    },
    shrines: [
      { ...at(420, 1500), name: '沙緣營地' }, { ...at(1150, 950), name: '風蝕神龕' }, { ...at(1560, 2330), name: '月牙神龕' },
      { ...at(2420, 1500), name: '斷橋神龕' }, { ...at(3100, 1400), name: '前庭神龕' }, { ...at(3300, 2400), name: '地窖神龕' },
    ],
    roads: [
      [at(420, 1500), at(1000, 1450), at(1700, 1550), at(2420, 1500), at(3100, 1400), at(3640, 1400)],
      [at(1000, 1450), at(1150, 950), at(1500, 520), at(2050, 350), at(2600, 480), at(3000, 800), at(3100, 1400)],
      [at(1700, 1550), at(1720, 2050), at(1560, 2330)],
      [at(420, 1500), at(520, 2050), at(640, 2650)],
      [at(2420, 1500), at(2700, 2100), at(3300, 2400), at(3760, 2500)],
      [at(3640, 1400), at(3640, 1000)],
    ],
    lakes: [[1380, 2480, 80], [1300, 2560, 70], [1470, 2560, 65], [880, 2700, 60], [1950, 2550, 55]],
    rivers: [
      { kind: 'pit', width: 25, points: [at(2060, 0), at(2030, 600), at(2160, 1100), at(2050, 1700), at(2220, 2300), at(2100, 3000)] },
      { kind: 'water', width: 24, points: [at(0, 2280), at(700, 2350), at(1150, 2250), at(1130, 2700), at(1200, 3000)] },
      { kind: 'pit', width: 22, points: [at(2160, 1100), at(2600, 1000), at(3000, 1080), at(3350, 1030), at(3480, 700), at(4200, 560)] },
    ],
    sites: [
      { id: 'dune', name: '沉沙古根', ...at(1500, 520), level: 16, waves: [{ foes: { scorpion: 2, mirage: 1 } }, { bosses: ['worm'] }] },
      { id: 'ruin', name: '王座古根', ...at(3640, 1400), level: 18, waves: [{ foes: { sentry: 1, mirage: 1, prism: 1 } }, { bosses: ['sun', 'moon'] }] },
    ],
    altars: [
      { name: '綠洲祭壇', ...at(640, 2650), level: 16, waves: [{ foes: { scorpion: 2 } }, { elites: [{ kind: 'mirage', name: '渴影・百里' }] }] },
      { name: '地窖祭壇', ...at(3760, 2500), level: 18, waves: [{ foes: { mirage: 1, scorpion: 1 } }, { elites: [{ kind: 'sentry', name: '守墓・不語' }, { kind: 'scorpion', name: '守墓・無眠' }] }] },
    ],
    gates: [{ ...at(300, 1370), to: 2, locked: false }, { ...at(3640, 990), to: 4, locked: true }],
    merchant: at(520, 1590),
    stones: [
      { ...at(520, 1420), text: '城裡的石像會跺腳。聽見第二聲時，要在空中。' },
      { ...at(1260, 880), text: '牠在下面。站著不動的人，最先被找到。' },
      { ...at(2340, 1420), text: '橋是我們修的。另一半，是他們拆的。' },
      { ...at(3010, 1480), text: '日與月輪流守門。先熄滅的那個，會把火交給另一個。' },
    ],
    quest: { kind: 'dial', title: '依刻痕轉動日晷', about: '四根石柱各有一到四道刻痕。從一道到四道依序觸碰；碰錯會驚動影子，全部重來。', item: '日晷石柱', shut: '王座的門要等日晷走完一圈', spots: [at(2560, 1250), at(2560, 1800), at(3020, 1720), at(2950, 1200)] },
    villages: [
      { name: '駱駝井', folk: [{ name: '抄碑人・阿硯', text: '柱子上的痕，就是它該被碰的順序。一道的先，四道的最後。' }, { name: '挑水的阿泉', text: '井會收東西，也會還東西。還什麼，看它心情。' }] },
      { name: '半門市', folk: [{ name: '看門的無名', text: '走錯一步，影子會幫你記住。' }, { name: '賣風箏的阿沙', text: '跟著光點跑，趕在它熄掉以前。' }] },
    ],
    counts: { chests: 14, vaults: 4, traps: 60, props: 130, bombs: 26, springs: 8, hunts: ['沙吼・裂甲', '石僕・十三', '蜃影・三疊'] },
  },
  {
    id: 'moon', element: '月', name: '無眠天島', about: '月亮碎成了島，飄在沒有底的夜空', style: 'islands', w: 3800, h: 2800, seed: 60612, room: 320, light: [0.68, 0.72, 0.98], motes: 0xdfe8ff,
    biomes: { lunar: [at(1900, 1400), at(3000, 800), at(900, 700), at(2700, 2200)], gloam: [at(600, 1800), at(1700, 2300), at(2000, 500), at(3300, 1600)] },
    shrines: [{ ...at(450, 1900), name: '月影營地' }, { ...at(950, 1050), name: '新月神龕' }, { ...at(1900, 1450), name: '半月神龕' }, { ...at(2850, 1250), name: '滿月神龕' }],
    roads: [
      [at(450, 1900), at(800, 1500), at(950, 1050), at(1250, 520)],
      [at(800, 1500), at(1900, 1450), at(2850, 1250), at(3150, 620)],
      [at(450, 1900), at(1200, 2200), at(1900, 1450)],
      [at(1900, 1450), at(2400, 2050), at(3150, 2250)],
      [at(3150, 620), at(3450, 940)],
    ],
    lakes: [[1500, 1000, 80], [1580, 1050, 65], [2500, 1650, 75]],
    rivers: [
      { kind: 'pit', width: 28, points: [at(1700, 0), at(1750, 700), at(1450, 1200), at(1420, 1750), at(1650, 2100), at(1600, 2800)] },
      { kind: 'pit', width: 28, points: [at(3800, 1700), at(3000, 1700), at(2450, 1400), at(2350, 900), at(2500, 0)] },
    ],
    sites: [
      { id: 'gloam', name: '夢遊古根', ...at(1250, 520), level: 18, waves: [{ foes: { glass: 1, bunny: 2 } }, { elites: [{ kind: 'moth', name: '銀翅・催眠' }, { kind: 'bunny', name: '夢遊・赤腳' }] }] },
      { id: 'lunar', name: '落月古根', ...at(3150, 620), level: 20, waves: [{ foes: { bunny: 2, glass: 1 } }, { bosses: ['hare'] }] },
    ],
    altars: [{ name: '潮汐祭壇', ...at(3150, 2250), level: 20, waves: [{ foes: { moth: 1, glass: 2 } }, { elites: [{ kind: 'moth', name: '月蝕・不落' }, { kind: 'glass', name: '隕角・無聲' }] }] }],
    gates: [{ ...at(330, 1780), to: 3, locked: false }, { ...at(3460, 940), to: 5, locked: true }],
    merchant: at(550, 1990),
    stones: [{ ...at(550, 1810), text: '兔子在搗的不是藥，是月亮的碎片。' }, { ...at(1040, 970), text: '看得見蛾的時候，牠已經看你很久了。' }, { ...at(1990, 1370), text: '在這裡跳起來，會覺得落地比較慢。那是錯覺。' }],
    quest: { kind: 'hare', title: '追上月影兔', about: '月影兔會出現在各座浮島上，地圖只標出大概的範圍。追上牠四次，牠就會逃回落月古根。', item: '月影兔', shut: '真正的兔子還沒現身，先追上牠的影子', spots: [at(1000, 1500), at(2050, 1950), at(2100, 900), at(2900, 1000)] },
    villages: [
      { name: '搗月村', folk: [{ name: '不睡的阿朔', text: '兔子跑一陣就要歇。兩個人從兩邊堵，牠就沒轍。' }, { name: '數星星的小弦', text: '冰會讓牠慢下來。陷阱也會。' }] },
      { name: '長夜站', folk: [{ name: '收夢人・阿望', text: '牠每被追上一次，影子就淡一點。' }, { name: '等天亮的阿晦', text: '我等了很久。你們幫我去敲那個圖騰，熱鬧一下也好。' }] },
    ],
    counts: { chests: 13, vaults: 4, traps: 40, props: 110, bombs: 20, springs: 12, hunts: ['夜露・不醒', '碎月・圓圓', '蝕影・半張臉'] },
  },
  {
    id: 'fire', element: '火', name: '霜燼火山', about: '岩漿上漂著一塊一塊的地，山頂還醒著', style: 'plates', w: 4200, h: 3000, seed: 90210, room: 290, light: [1, 0.78, 0.7], motes: 0xff9a4a,
    biomes: {
      ash: [at(2100, 2550), at(2050, 1750), at(2100, 350), at(1400, 2600)],
      frost: [at(700, 1000), at(900, 1700), at(1300, 500), at(400, 2000)],
      ember: [at(3400, 1600), at(3100, 900), at(3100, 2300), at(3700, 700)],
    },
    shrines: [
      { ...at(2100, 2700), name: '灰岸營地' }, { ...at(1500, 1800), name: '融霜神龕' }, { ...at(700, 900), name: '冰眼神龕' },
      { ...at(2720, 1790), name: '鎔橋神龕' }, { ...at(3150, 1000), name: '餘火神龕' }, { ...at(1500, 560), name: '門前神龕' },
    ],
    roads: [
      [at(2100, 2700), at(2100, 2200), at(1500, 1800), at(900, 1500), at(700, 900), at(1500, 560), at(2100, 480)],
      [at(2100, 2200), at(2720, 1790), at(3400, 1600), at(3150, 1000), at(2100, 480)],
      [at(2100, 2700), at(1400, 2620), at(640, 2600)],
      [at(3400, 1600), at(3760, 1900), at(3700, 2560)],
    ],
    lakes: [[1150, 1050, 85], [1060, 1120, 70], [400, 1350, 80], [470, 1430, 60]],
    rivers: [
      { kind: 'lava', width: 27, points: [at(4200, 2200), at(3500, 2150), at(2900, 2250), at(2480, 1960), at(2540, 1400), at(2800, 1150), at(2700, 600), at(2900, 0)] },
      { kind: 'pit', width: 25, points: [at(0, 2220), at(700, 2150), at(1200, 2100), at(1720, 2380), at(1700, 3000)] },
      { kind: 'pit', width: 23, points: [at(1720, 2380), at(1900, 1900), at(1850, 1300), at(1300, 1150), at(1500, 850), at(1900, 700)] },
    ],
    sites: [
      { id: 'ember', name: '鎔脈古根', ...at(3400, 1600), level: 21, waves: [{ foes: { fuse: 3, imp: 1 } }, { elites: [{ kind: 'imp', name: '火種・哈哈' }, { kind: 'turtle', name: '焦木・不倒' }] }] },
      { id: 'ash', name: '鎔爐古根', ...at(2100, 480), level: 23, waves: [{ foes: { turtle: 1, imp: 1, fuse: 2 } }, { bosses: ['forge'] }] },
    ],
    altars: [
      { name: '寒骨祭壇', ...at(640, 2600), level: 21, waves: [{ foes: { turtle: 1, sentry: 1 } }, { elites: [{ kind: 'turtle', name: '凍根・沉睡者' }, { kind: 'wisp', name: '凍燈・沉默者' }] }] },
      { name: '爐心祭壇', ...at(3700, 2560), level: 23, waves: [{ foes: { fuse: 4 } }, { elites: [{ kind: 'shade', name: '燼影・左手' }, { kind: 'fuse', name: '燼影・右手' }] }] },
    ],
    gates: [{ ...at(1960, 2800), to: 4, locked: false }, { ...at(2330, 560), to: 6, locked: true }],
    merchant: at(2230, 2790),
    stones: [
      { ...at(2190, 2610), text: '地刺不講道理，但它也傷敵人。' },
      { ...at(1410, 1880), text: '冰記得每一個走過的人。它只是不說。' },
      { ...at(1400, 480), text: '他打了一千頂王冠，沒有一顆頭戴得下。' },
    ],
    quest: { kind: 'furnaces', title: '打碎三座熔爐', about: '熔爐會吐火，也會叫出小鬼。三座都碎了，鎔爐的主人就沒有火可用。', item: '熔爐', shut: '三座熔爐還在供火，門燙得碰不得', spots: [at(3700, 1250), at(3020, 1950), at(1100, 1400)] },
    villages: [
      { name: '餘溫村', folk: [{ name: '鐵匠・阿燼', text: '爐子不會動，可是它會吐。看到地上紅了就讓開。' }, { name: '燒炭的小灰', text: '小鬼是爐子養的。爐子碎了，牠們也就散了。' }] },
      { name: '霜灶集', folk: [{ name: '煮湯的阿暖', text: '坐到營火旁邊來。吃飽再走，打起來會有力氣。' }, { name: '迷路的阿凜', text: '第三座爐子在冰裡。很怪吧？冰一直沒有融。' }] },
    ],
    counts: { chests: 14, vaults: 4, traps: 70, props: 120, bombs: 32, springs: 9, hunts: ['冰牙・孤行', '熔角・雙倍', '灰面・無聲'] },
  },
  {
    id: 'dark', element: '暗', name: '無光地窟', about: '地底的洞一個連著一個，所有的根都往這裡長', style: 'caves', w: 3600, h: 2800, seed: 13666, room: 240, light: [0.52, 0.48, 0.72], motes: 0xc77af0,
    biomes: { dark: [at(1800, 1500), at(800, 1200), at(2700, 900), at(2600, 2200), at(1800, 350)], blight: [at(1500, 2300), at(1100, 500), at(3200, 1600)] },
    shrines: [{ ...at(1800, 2500), name: '餘光營地' }, { ...at(900, 1700), name: '盲眼神龕' }, { ...at(2700, 1700), name: '回聲神龕' }, { ...at(1800, 1050), name: '最後的神龕' }],
    roads: [
      [at(1800, 2500), at(1300, 2200), at(900, 1700), at(700, 1000), at(1250, 1100), at(1800, 1050)],
      [at(1800, 2500), at(2300, 2150), at(2700, 1700), at(2900, 950), at(2300, 900), at(1800, 1050), at(1800, 480)],
      [at(900, 1700), at(1800, 1600), at(2700, 1700)],
      [at(2300, 2150), at(3150, 2350)],
    ],
    lakes: [[1500, 1350, 60], [2150, 1300, 60]],
    rivers: [
      { kind: 'pit', width: 28, points: [at(0, 1500), at(700, 1380), at(1100, 1350), at(1250, 1850), at(1700, 2050), at(2050, 1900), at(2350, 1400), at(2950, 1300), at(3600, 1200)] },
      { kind: 'lava', width: 25, points: [at(3600, 1950), at(2900, 2000), at(2500, 2400), at(2450, 2800)] },
    ],
    sites: [
      { id: 'left', name: '盲根', ...at(700, 980), level: 25, waves: [{ foes: { gaze: 1, stalker: 2 } }, { elites: [{ kind: 'gaze', name: '不眨眼・右' }, { kind: 'gaze', name: '不眨眼・左' }] }] },
      { id: 'right', name: '聾根', ...at(2920, 920), level: 26, waves: [{ foes: { maw: 2, gaze: 1 } }, { elites: [{ kind: 'stalker', name: '無聲・掌' }, { kind: 'maw', name: '無聲・刃' }] }] },
      { id: 'dark', name: '源根', ...at(1800, 460), level: 28, waves: [{ foes: { maw: 1, stalker: 1, gaze: 1 } }, { bosses: ['nameless'] }] },
    ],
    altars: [{ name: '無光祭壇', ...at(3150, 2350), level: 27, waves: [{ foes: { maw: 2, stalker: 1 } }, { elites: [{ kind: 'mimic', name: '最後的寶箱' }, { kind: 'maw', name: '最後的光' }] }] }],
    gates: [{ ...at(1640, 2600), to: 5, locked: false }, { ...at(1960, 1130), to: 7, locked: true }],
    merchant: at(1930, 2590),
    stones: [{ ...at(1900, 2410), text: '它看著你，是因為它不知道還能看什麼。' }, { ...at(990, 1620), text: '一顆種子長成森林，一顆長成你們，一顆留在這裡。' }, { ...at(1890, 970), text: '第三顆種子沒有發芽。它一直在聽你們長大。' }],
    quest: { kind: 'lights', title: '把三朵餘光帶回來', about: '餘光散落在很遠的地方。拿起來，一路護送到最後的神龕前的火盆。拿著光的人走得比較慢，黑影也會追著光。', item: '餘光', shut: '源根藏在黑暗裡，火盆要有三朵光才照得到', spots: [at(620, 1180), at(3080, 1080), at(1480, 2330)], home: at(1800, 1140) },
    villages: [
      { name: '摸黑村', folk: [{ name: '點燈人・阿燭', text: '一個人拿光，一個人開路。沒有伴的話，就走快一點。' }, { name: '聽路的阿默', text: '倒下時光會掉在地上。它不會熄，回去撿就好。' }] },
      { name: '最後一戶', folk: [{ name: '不肯走的阿根', text: '源根其實一直在那裡。是我們看不見。' }, { name: '畫影子的小墨', text: '影子怕火盆。站在旁邊，牠們就不敢過來。' }] },
    ],
    counts: { chests: 13, vaults: 4, traps: 60, props: 120, bombs: 26, springs: 8, hunts: ['無光・一', '無光・二', '無光・三'] },
  },
  {
    id: 'clock', element: '時', name: '停擺鐘城', about: '所有的鐘都停在同一分鐘，齒輪還浮在空中', style: 'gears', w: 3900, h: 2900, seed: 24601, room: 260, light: [1, 0.9, 0.76], motes: 0xffd98a,
    biomes: { clock: [at(700, 900), at(2000, 700), at(3300, 1200), at(1800, 1600)], rust: [at(900, 2300), at(2300, 2400), at(3300, 2300), at(2750, 1500)] },
    shrines: [
      { ...at(430, 1450), name: '發條營地' }, { ...at(1250, 850), name: '秒針神龕' }, { ...at(1350, 2150), name: '分針神龕' },
      { ...at(2350, 1450), name: '時針神龕' }, { ...at(3150, 700), name: '零點神龕' },
    ],
    roads: [
      [at(430, 1450), at(1250, 850), at(1900, 500), at(2650, 750), at(3150, 700), at(3430, 1450)],
      [at(430, 1450), at(1350, 2150), at(2000, 2420), at(2800, 2050), at(2350, 1450)],
      [at(430, 1450), at(1650, 1500), at(2350, 1450), at(3150, 700)],
      [at(1350, 2150), at(700, 2450)],
      [at(2800, 2050), at(3200, 2450)],
    ],
    lakes: [], rivers: [],
    sites: [
      { id: 'second', name: '秒根', ...at(1900, 480), level: 29, waves: [{ foes: { cog: 1, hour: 2 } }, { elites: [{ kind: 'cog', name: '滴' }, { kind: 'cog', name: '答' }] }] },
      { id: 'minute', name: '分根', ...at(2000, 2430), level: 30, waves: [{ foes: { dial: 1, cog: 1, hour: 1 } }, { elites: [{ kind: 'hour', name: '遲到・六十年' }, { kind: 'dial', name: '早退・一分鐘' }] }] },
      { id: 'hour', name: '鐘心古根', ...at(3430, 1470), level: 32, waves: [{ foes: { dial: 1, hour: 2 } }, { bosses: ['tick'] }] },
    ],
    altars: [
      { name: '上鏈祭壇', ...at(700, 2480), level: 29, waves: [{ foes: { cog: 1, hour: 1, mite: 5 } }, { elites: [{ kind: 'dial', name: '生鏽・講慢啲' }] }] },
      { name: '拆鐘祭壇', ...at(3200, 2480), level: 31, waves: [{ foes: { dial: 2, mite: 4 } }, { elites: [{ kind: 'cog', name: '加班・永遠' }, { kind: 'hour', name: '補眠・兩點半' }] }] },
    ],
    gates: [{ ...at(320, 1530), to: 6, locked: false }, { ...at(3290, 610), to: 8, locked: true }],
    merchant: at(560, 1540),
    stones: [
      { ...at(520, 1370), text: '齒輪會帶著你走。順著它，或是跳過去，不要跟它吵。' },
      { ...at(1340, 780), text: '指針轉到缺口的那一刻，按下去。鐘只聽準時的人。' },
      { ...at(2440, 1530), text: '守鐘人記得你剛剛走過的每一步。別走回頭路。' },
    ],
    quest: { kind: 'clocks', title: '把三座鐘調回來', about: '站到大鐘前面，等指針轉到金色缺口時按使用鍵。對準三次，鐘就會走；按錯會驚動發條兵，要重新對過。', item: '大鐘', shut: '鐘心的門要等三座鐘一起走才會開', spots: [at(1000, 1450), at(1700, 1780), at(2700, 1050)] },
    villages: [
      { name: '準時里', folk: [{ name: '敲鐘的阿準', text: '我每天五點鐘敲鐘。這裡永遠是四點五十九分。' }, { name: '修錶師傅・細針', text: '看著指針，不要看我。快到缺口就按，它不等人的。' }] },
      { name: '遲到街', folk: [{ name: '睡過頭的小晏', text: '那些發條兵跑直線，撞到底才會轉彎。站到旁邊就好。' }, { name: '賣時間的阿耗', text: '你們想買一分鐘？賣完了，昨天就賣完了。' }] },
    ],
    counts: { chests: 13, vaults: 4, traps: 45, props: 120, bombs: 24, springs: 9, hunts: ['鬧鐘・不肯停', '擺錘・左右為難', '日曆・三十二號'] },
  },
  {
    id: 'dream', element: '夢', name: '不夜街市', about: '招牌一直亮著，因為作夢的人還沒有醒', style: 'market', w: 4000, h: 2900, seed: 85298, room: 280, light: [0.66, 0.6, 0.92], motes: 0xff8ad8,
    biomes: { neon: [at(2000, 2500), at(900, 2000), at(3000, 1800), at(2000, 500), at(3500, 900)], cotton: [at(700, 600), at(2600, 1100), at(1500, 1350), at(3500, 2500), at(300, 1500)] },
    shrines: [
      { ...at(2000, 2640), name: '末班車營地' }, { ...at(950, 2050), name: '排檔神龕' }, { ...at(3050, 2050), name: '碼頭神龕' },
      { ...at(950, 800), name: '天台神龕' }, { ...at(2950, 800), name: '招牌神龕' },
    ],
    roads: [
      [at(2000, 2640), at(950, 2050), at(500, 1350), at(950, 800), at(2000, 430)],
      [at(2000, 2640), at(3050, 2050), at(3530, 1400), at(2950, 800), at(2000, 430)],
      [at(2000, 2640), at(2000, 1330), at(950, 800)],
      [at(2000, 1330), at(2950, 800)],
      [at(950, 2050), at(430, 2480)],
      [at(3050, 2050), at(3570, 2480)],
    ],
    lakes: [], rivers: [],
    sites: [
      { id: 'queue', name: '排隊古根', ...at(480, 1350), level: 33, waves: [{ foes: { tile: 3, sign: 1 } }, { elites: [{ kind: 'sign', name: '營業中・其實沒有' }, { kind: 'tile', name: '老闆・找錢先' }] }] },
      { id: 'snooze', name: '賴床古根', ...at(3540, 1400), level: 34, waves: [{ foes: { claw: 2, sign: 1 } }, { elites: [{ kind: 'moth', name: '再睡五分鐘' }, { kind: 'claw', name: '熬夜・黑眼圈' }] }] },
      { id: 'neon', name: '夢心古根', ...at(2000, 420), level: 36, waves: [{ foes: { claw: 1, tile: 2, sign: 1 } }, { bosses: ['neon'] }] },
    ],
    altars: [
      { name: '宵夜祭壇', ...at(420, 2500), level: 33, waves: [{ foes: { tile: 3 } }, { elites: [{ kind: 'crab', name: '避風塘・加辣' }] }] },
      { name: '失眠祭壇', ...at(3580, 2500), level: 35, waves: [{ foes: { claw: 2, tile: 1 } }, { elites: [{ kind: 'sign', name: '霓虹・一閃' }, { kind: 'claw', name: '霓虹・一滅' }] }] },
    ],
    gates: [{ ...at(1850, 2730), to: 7, locked: false }, { ...at(2800, 710), to: 9, locked: true }],
    merchant: at(2140, 2730),
    stones: [
      { ...at(2090, 2550), text: '走錯路不要緊。這裡每條街都是同一條街。' },
      { ...at(1040, 1960), text: '羊會跟著醒著的人走。被打到的話，牠會嚇跑。' },
      { ...at(2860, 890), text: '招牌說左邊，影子說右邊。相信自己的腳。' },
    ],
    quest: { kind: 'sheep', title: '數五隻羊', about: '夢裡的羊走失了。碰一下牠就會跟著你，可以一次帶很多隻，送進街心的羊圈。你受傷時最後一隻會嚇跑。', item: '夢羊', shut: '作夢的人還醒著，先讓牠數完五隻羊', spots: [at(1350, 1750), at(700, 420), at(2650, 1650), at(3450, 480), at(1450, 2330)], home: at(2000, 1330) },
    villages: [
      { name: '通頂邨', folk: [{ name: '賣魚蛋的阿彈', text: '第四隻羊最貪玩，跑到招牌那邊去了。' }, { name: '看更的阿眼', text: '招牌會射出十字的光。它停下來那一刻最安全。' }] },
      { name: '枕頭角', folk: [{ name: '織夢的棉姐', text: '羊圈在街市的正中間。帶齊了再回去，省一點腳力。' }, { name: '夢遊的阿晃', text: '我沒有睡著。我只是閉著眼睛站在這裡一個禮拜。' }] },
    ],
    counts: { chests: 14, vaults: 4, traps: 50, props: 130, bombs: 26, springs: 9, hunts: ['夜更・無尾巴', '招租・三十年', '枕頭・好重'] },
  },
  {
    id: 'star', element: '星', name: '星塵盡頭', about: '路在這裡繞成一個圈，圈的中間有一張等人的桌子', style: 'spiral', w: 4000, h: 3000, seed: 31337, room: 280, light: [0.74, 0.74, 1], motes: 0xc8d8ff,
    biomes: { comet: [at(2000, 2700), at(3400, 1500), at(2000, 900), at(700, 1000)], abyss: [at(700, 2300), at(3300, 2500), at(3300, 500), at(1200, 1600), at(2000, 1500)] },
    shrines: [
      { ...at(2000, 2760), name: '流星營地' }, { ...at(3250, 2350), name: '北斗神龕' }, { ...at(3300, 750), name: '銀河神龕' },
      { ...at(1200, 560), name: '夜行神龕' }, { ...at(750, 1850), name: '啟明神龕' }, { ...at(2000, 2100), name: '桌邊神龕' },
    ],
    roads: [
      [at(2000, 2760), at(3250, 2350), at(3520, 1550), at(3300, 750), at(2500, 420), at(1200, 560)],
      [at(2000, 2760), at(750, 1850), at(560, 1150), at(1200, 560)],
      [at(2000, 2760), at(2000, 2100), at(2000, 1520)],
      [at(3300, 750), at(2000, 1520), at(750, 1850)],
      [at(750, 1850), at(900, 2600)],
    ],
    lakes: [], rivers: [],
    sites: [
      { id: 'meteor', name: '墜星古根', ...at(3530, 1550), level: 37, waves: [{ foes: { saucer: 2, ray: 1 } }, { elites: [{ kind: 'ray', name: '流星・許願先' }, { kind: 'saucer', name: '流星・太遲了' }] }] },
      { id: 'comet', name: '掃把星古根', ...at(560, 1130), level: 38, waves: [{ foes: { hole: 1, saucer: 2 } }, { elites: [{ kind: 'saucer', name: '光年・好遠' }, { kind: 'hole', name: '光年・好亮' }, { kind: 'ray', name: '光年・好凍' }] }] },
      { id: 'table', name: '三缺一', ...at(2000, 1500), level: 41, waves: [{ foes: { hole: 1, saucer: 2, ray: 1 } }, { bosses: ['red', 'green', 'white'] }, { bosses: ['triad'] }] },
    ],
    altars: [
      { name: '缺席祭壇', ...at(2500, 430), level: 38, waves: [{ foes: { hole: 2 } }, { elites: [{ kind: 'hole', name: '請假・理由充分' }, { kind: 'saucer', name: '請假・沒有理由' }] }] },
      { name: '等人祭壇', ...at(900, 2620), level: 38, waves: [{ foes: { saucer: 2, ray: 1 } }, { elites: [{ kind: 'hole', name: '五分鐘就到' }, { kind: 'saucer', name: '剛剛出門口' }] }] },
    ],
    gates: [{ ...at(2150, 2840), to: 8, locked: false }],
    merchant: at(1850, 2850),
    stones: [
      { ...at(2100, 2670), text: '金色的是流星，接住它。紅色的是隕石，不要接。' },
      { ...at(3340, 2440), text: '他們三個坐在桌邊很久了。椅子有四張。' },
      { ...at(1900, 2020), text: '三個一起出手時，看顏色。一個累了，另一個才會上。' },
    ],
    quest: { kind: 'stars', title: '接住流星', about: '在觀星台按使用鍵，流星就會落下來。站到金色圈裡接住六顆，避開紅色的隕石。三座都接滿，路才會亮到桌邊。', item: '觀星台', shut: '桌邊沒有光，先在三座觀星台接滿流星', spots: [at(2900, 1900), at(2350, 850), at(1250, 1350)] },
    villages: [
      { name: '最後一站', folk: [{ name: '等車的阿盡', text: '這是最後一站。再過去只有他們那張桌子。' }, { name: '撿星星的小拾', text: '接流星不要貪心。看到紅圈，先走開再說。' }] },
      { name: '無人坐', folk: [{ name: '收椅子的阿空', text: '第四張椅子一直沒有人坐。他們看誰都像搭子。' }, { name: '講故事的老晨', text: '傳說他們合起來會變成一個。拆開一次，又會再合一次。' }] },
    ],
    counts: { chests: 15, vaults: 4, traps: 40, props: 130, bombs: 26, springs: 10, hunts: ['牛郎・加班中', '織女・已讀不回', '北極・沒有熊'] },
  },
];

/** Lands are this many times as wide and high as they are drawn above: four times the area. */
const GROW = 2;
/** Things standing next to a shrine stay next to it. */
function grow(plan: LandPlan): LandPlan {
  const far = (p: Spot) => ({ x: Math.round(p.x * GROW), y: Math.round(p.y * GROW) });
  const place = <T extends Spot>(p: T): T => {
    const home = plan.shrines.find((s) => hypot(s.x - p.x, s.y - p.y) < 260);
    const to = home ? { x: Math.round(home.x * GROW + p.x - home.x), y: Math.round(home.y * GROW + p.y - home.y) } : far(p);
    return { ...p, ...to };
  };
  const spread = <T extends Spot>(p: T): T => ({ ...p, ...far(p) });
  const { counts, quest } = plan;
  return {
    ...plan, w: Math.round(plan.w * GROW), h: Math.round(plan.h * GROW), room: Math.round(plan.room * 1.2),
    biomes: Object.fromEntries(Object.entries(plan.biomes).map(([b, spots]) => [b, spots.map(far)])),
    shrines: plan.shrines.map(spread), sites: plan.sites.map(spread), altars: plan.altars.map(spread),
    roads: plan.roads.map((road) => road.map(place)),
    lakes: plan.lakes.map(([x, y, size]) => [Math.round(x * GROW), Math.round(y * GROW), Math.round(size * 1.6)]),
    rivers: plan.rivers.map((river) => ({ ...river, points: river.points.map(far) })),
    gates: plan.gates.map(place), merchant: place(plan.merchant), stones: plan.stones.map(place),
    quest: { ...quest, spots: quest.spots.map(far), home: quest.home && place(quest.home) },
    counts: {
      ...counts, chests: counts.chests * 2, vaults: counts.vaults * 2, traps: Math.round(counts.traps * 2.4), props: counts.props * 3,
      bombs: Math.round(counts.bombs * 2.4), springs: counts.springs * 2,
    },
  };
}
export const LANDS = PLANS.map(grow);

/** Everything else there is to find in a land, with how many of each. */
export const FEATURES: Record<FeatureKind, { name: string; about: string; count: number; /** Room it needs. */ r: number }> = {
  bath: { name: '溫泉', about: '泡在裡面會慢慢回復生命和魔力', count: 4, r: 40 },
  fire: { name: '營火', about: '煮點東西吃，兩人得到一段時間的加成', count: 4, r: 30 },
  well: { name: '許願井', about: '丟進精華，看看會跑出什麼', count: 4, r: 30 },
  cage: { name: '籠中靈', about: '打敗看守，放牠出來', count: 5, r: 46 },
  totem: { name: '狂潮圖騰', about: '敲響它，小怪會像潮水一樣湧來', count: 5, r: 70 },
  race: { name: '追光石', about: '在光熄滅前跑過每一個光點', count: 4, r: 40 },
  bells: { name: '雙鈴', about: '讓兩個鈴鐺一起響', count: 4, r: 60 },
  dig: { name: '閃光的土', about: '挖挖看', count: 16, r: 14 },
  spark: { name: '星露', about: '每收集四顆，兩人各得一個技能點', count: 12, r: 14 },
  tower: { name: '瞭望塔', about: '爬上去，看清附近的地形', count: 4, r: 40 },
  smith: { name: '鐵匠', about: '把身上的裝備全部重鑄到你們現在的等級，比自己動手便宜三成', count: 0, r: 20 },
  folk: { name: '居民', about: '', count: 0, r: 16 },
  house: { name: '小屋', about: '', count: 0, r: 30 },
};
export const SPARKS = 4;
export const FEAST = [
  { id: 'soup', name: '熱湯', about: '傷害 +15%' }, { id: 'pie', name: '烤餅', about: '減傷 +10%' }, { id: 'tea', name: '薄荷茶', about: '魔力回復加倍' },
] as const;
export const FEAST_TIME = 180;
export const TOTEM = { time: 34, every: 0.95, most: 46, r: 330 };
export const RACE = { lights: 7, gap: 150, first: 7, each: 3.1, r: 26 };
export const BELL = { gap: 118, coop: 1.6, solo: 5.5, r: 20 };
export const WISH = 6;
/** Standing guard at a beacon: how long, how close, and how often enemies come. */
/** A lamp to stay close to. Away from it the light shrinks, but slowly: whoever fights with a blade steps out all the time. */
export const HOLD = { time: 26, r: 125, every: 3.4, fade: 0.4 };
export const TOWER_SIGHT = 1500;
/** Setting a clock: how fast its hand turns each time, and how far from the notch still counts. */
export const CLOCK = { hits: 3, speed: [1.8, 2.3, 2.8], near: 0.42, wait: 0.7 };
/** Lost sheep trot behind whoever touched them, one behind the other. */
export const SHEEP = { touch: 40, apart: 24, speed: 210, fold: 72, flee: 170 };
/** Falling stars: how many have to be caught, how often one falls, for how long, and how close is close enough. */
export const STARFALL = { need: 6, every: 0.95, fall: 1.7, good: 0.62, r: 27, spread: 100, leave: 330 };
/** Out of nowhere, a crowd: how often, and how many. */
export const SWARM = { first: 120, every: 170, count: 20 };

/** Thorns close around a root or an altar at this distance during its fight. */
export const RING = { site: 265, altar: 200 };

/** What lives in a land keeps up with the players: at most `behind` levels below them, and more in the harder regions. */
export const KEEN = { behind: 1, spread: 3, share: 0.5 };

/** How far apart packs live: out in the wild, and within `verge` of a road. */
export const DENS = { wild: 320, road: 430, verge: 200, /** Between walls nobody can walk around a pack. */ narrow: 1.35 };

export const ROAM = {
  /** How many more enemies a wandering pack has against two players. */
  coop: 1.4,
  /** And how much of a large pack one player alone meets. */
  solo: 0.7,
  /** Seconds a pack keeps trying to reach somebody, for example across a river. */
  bored: 7,
  wakes: 185,
  gives_up: 420,
  appear: 720,
  vanish: 980,
  /** Seconds before a beaten pack returns, and only while nobody is near. */
  returns: 240,
  sprint: 1.35,
  /** Around a lit shrine, a camp or a village nothing chases anybody. */
  shelter: 150,
};

/** Enemy health and damage grow with level, a little faster than the players' gear does. */
export const foeScale = (level: number) => ({
  hp: (1.12 + 0.48 * (level - 1) + 0.017 * sq(level - 1)) * beyond(level),
  damage: (1.1 + 0.26 * (level - 1) + 0.0055 * sq(level - 1)) * (1 + 0.003 * Math.max(0, level - 28)),
});
/** Past the first playthrough players have finished builds, so health has to rise faster still. */
const beyond = (level: number) => { const x = Math.max(0, level - 28); return 1 + 0.008 * x + 0.00012 * x * x; };
/** One place to make all bosses tougher or milder. */
export const BOSS = { hp: 0.7, damage: 1 };
/** Bosses have large numbers of their own, so their health grows more slowly. */
export const bossHealth = (level: number) => (1 + 0.36 * (level - 1) + 0.012 * sq(level - 1)) * beyond(level);
/** Enemies of a higher level also wait less between attacks. */
export const tempo = (level: number) => Math.max(0.65, 1 - 0.013 * (level - 1));
/** Whatever players start or stumble into, such as totems, altars and swarms, is this many levels higher and this many times larger. */
export const EVENT = { levels: 4, crowd: 1.8, foes: 1.6, /** The same for the first wave at a root. */ before: 2.1 };
export const ELITE = { size: 1.7, hp: 4.5, damage: 1.25, push: 0.25 };
export const SITE_REST = 3;
/** Every new game after the first goes on where the one before ended: about level 51, 96 and then 141. */
export const CYCLE_LEVELS = 45;
/** The same while there were only seven lands. Whoever is on such a round finishes it that way. */
export const SHORT_CYCLE = 32;

/** Chosen in the pause menu, and kept with the save. */
export const HARD = [
  { name: '輕鬆', hp: 0.85, damage: 0.75, cool: 1.15 },
  { name: '普通', hp: 1, damage: 1, cool: 1 },
  { name: '困難', hp: 1.15, damage: 1.35, cool: 0.8 },
  { name: '惡夢', hp: 1.4, damage: 1.85, cool: 0.6 },
];

export type Reward = 'hp' | 'stamina' | 'power' | 'potion';
/** Chests hand these out in order, so every playthrough gets the same total. */
export const CHEST_REWARDS: Reward[] = ['hp', 'power', 'stamina', 'potion', 'hp', 'power', 'stamina', 'hp', 'power', 'potion', 'stamina', 'power'];
export const REWARD = { hp: 5, stamina: 4, power: 0.02, potion: 1 };
export const CLEANSE = { hp: 15, power: 0.06 };

export const TRAP = { cycle: 3.4, warn: 0.75, on: 0.6, r: 17, damage: 14 };
export const BOMB = { fuse: 0.55, r: 62, damage: 70 };
/** Seconds a stone plate stays down: with a partner, and alone. */
export const PLATE = { r: 15, coop: 1.5, solo: 10 };
export const SPRING = { time: 0.85, speed: 250 };
/** Currents carry people along; quicksand pulls them in and slows them. */
export const FLOW = { current: 74, quicksand: 30, mire: 0.5 };
export const tradePrice = (level: number) => 10 + level * 3;

/** Seconds for one full day. */
export const DAY = 480;
/** Size of one square on the exploration map. */
export const FOG = 140;
