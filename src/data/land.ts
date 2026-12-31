// The layout and rules of the open world. Distances are in world units; a player walks about 98 a second.
import { cos, hypot, sin, sq } from '../sim/exact';
import { rng } from '../sim/noise';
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
export type QuestKind = 'roots' | 'trail' | 'beacons' | 'dial' | 'hare' | 'furnaces' | 'lights';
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
  /** One word for its style: grass, wood, water, sun, moon, fire or dark. */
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
  shrines: (Spot & { name: string; /** Added along the roads when the lands grew. */ lantern?: boolean })[];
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
  counts: { chests: number; vaults: number; traps: number; props: number; bombs: number; springs: number; hunts: string[] };
}

const at = (x: number, y: number) => ({ x, y });

export interface BiomeRules { level: number; trees: number; rocks: number; walls: number; /** How crooked the walls are. */ wobble: number; /** The small ones that come along. */ crowd: EnemyKind[]; packs: EnemyKind[][] }
export const BIOME: Record<Biome, BiomeRules> = {
  meadow: { level: 1, trees: 0.32, rocks: 0.1, walls: 0.3, wobble: 90, crowd: ['mite', 'puff'], packs: [['moss', 'moss'], ['moss', 'moss', 'moss'], ['moss', 'thorn']] },
  amber: { level: 4, trees: 0.95, rocks: 0.08, walls: 0.42, wobble: 90, crowd: ['mite', 'bat'], packs: [['horn', 'moss'], ['moss', 'moss', 'thorn'], ['horn', 'thorn'], ['stump', 'moss']] },
  marsh: { level: 3, trees: 0.55, rocks: 0.1, walls: 0.25, wobble: 90, crowd: ['puff', 'puff', 'mite'], packs: [['wisp', 'moss', 'moss'], ['moss', 'moss', 'thorn'], ['wisp', 'wisp']] },
  slate: { level: 6, trees: 0.24, rocks: 0.85, walls: 0.72, wobble: 50, crowd: ['bat', 'mite'], packs: [['stump', 'horn'], ['stump', 'thorn'], ['horn', 'horn'], ['sentry', 'moss', 'thorn']] },
  heart: { level: 7, trees: 0.8, rocks: 0.12, walls: 0.4, wobble: 70, crowd: ['bat', 'puff'], packs: [['stump', 'wisp'], ['wisp', 'horn', 'moss'], ['shade', 'thorn', 'thorn']] },
  timber: { level: 10, trees: 0.5, rocks: 0.06, walls: 0.8, wobble: 16, crowd: ['mite', 'mite', 'bat'], packs: [['mimic', 'mimic'], ['mimic', 'thorn', 'moss'], ['stump', 'shade'], ['horn', 'mimic', 'moss']] },
  tide: { level: 12, trees: 0.35, rocks: 0.3, walls: 0.2, wobble: 100, crowd: ['puff', 'mite'], packs: [['crab', 'crab'], ['crab', 'moss', 'moss'], ['wisp', 'wisp', 'moss'], ['crab', 'shade']] },
  coral: { level: 13, trees: 0.9, rocks: 0.2, walls: 0.45, wobble: 80, crowd: ['puff'], packs: [['crab', 'thorn', 'thorn'], ['crab', 'wisp', 'wisp'], ['sentry', 'crab']] },
  dune: { level: 15, trees: 0.12, rocks: 0.3, walls: 0.3, wobble: 110, crowd: ['mite', 'bat'], packs: [['shade', 'shade'], ['horn', 'horn', 'thorn'], ['prism', 'shade'], ['prism', 'moss', 'moss']] },
  oasis: { level: 15, trees: 0.9, rocks: 0.1, walls: 0.2, wobble: 90, crowd: ['mite', 'puff'], packs: [['thorn', 'thorn', 'moss', 'moss'], ['wisp', 'wisp', 'horn'], ['shade', 'moss', 'moss']] },
  ruin: { level: 17, trees: 0.05, rocks: 0.12, walls: 0.96, wobble: 0, crowd: ['bat', 'mite'], packs: [['sentry', 'prism'], ['prism', 'prism', 'shade'], ['shade', 'shade', 'thorn'], ['sentry', 'thorn', 'thorn']] },
  lunar: { level: 18, trees: 0.25, rocks: 0.6, walls: 0.5, wobble: 90, crowd: ['bat', 'puff'], packs: [['moth', 'moth'], ['moth', 'sentry'], ['moth', 'horn', 'horn'], ['shade', 'moth', 'wisp']] },
  gloam: { level: 17, trees: 0.85, rocks: 0.12, walls: 0.35, wobble: 90, crowd: ['bat', 'puff'], packs: [['moth', 'thorn', 'thorn'], ['moth', 'moth', 'moss'], ['shade', 'shade', 'moth']] },
  ash: { level: 20, trees: 0.3, rocks: 0.45, walls: 0.55, wobble: 60, crowd: ['mite', 'puff'], packs: [['imp', 'imp'], ['stump', 'imp', 'horn'], ['sentry', 'shade', 'imp']] },
  frost: { level: 20, trees: 0.5, rocks: 0.4, walls: 0.6, wobble: 40, crowd: ['bat', 'mite'], packs: [['sentry', 'wisp', 'wisp'], ['shade', 'shade', 'horn'], ['stump', 'thorn', 'thorn']] },
  ember: { level: 22, trees: 0.2, rocks: 0.6, walls: 0.7, wobble: 40, crowd: ['puff', 'bat'], packs: [['imp', 'imp', 'stump'], ['sentry', 'imp', 'horn'], ['imp', 'imp', 'wisp']] },
  dark: { level: 24, trees: 0.35, rocks: 0.3, walls: 0.75, wobble: 60, crowd: ['bat', 'mite', 'puff'], packs: [['gaze', 'gaze'], ['gaze', 'shade', 'shade'], ['gaze', 'mimic', 'imp'], ['sentry', 'gaze', 'moth']] },
  blight: { level: 25, trees: 0.8, rocks: 0.2, walls: 0.5, wobble: 80, crowd: ['puff', 'mite'], packs: [['gaze', 'thorn', 'thorn', 'wisp'], ['stump', 'gaze'], ['prism', 'gaze', 'moss', 'moss']] },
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
      { id: 'marsh', name: '沼地古根', ...at(640, 720), level: 3, waves: [{ foes: { moss: 2, wisp: 1 } }, { bosses: ['mire'] }] },
      { id: 'amber', name: '琥珀古根', ...at(3200, 860), level: 5, waves: [{ foes: { moss: 2, horn: 1, thorn: 1 } }, { bosses: ['bloom'] }] },
      { id: 'slate', name: '灰岩古根', ...at(3120, 2360), level: 7, waves: [{ foes: { sentry: 1, thorn: 1, horn: 1 } }, { bosses: ['stump'] }] },
      { id: 'heart', name: '心木', ...at(1920, 430), level: 9, waves: [{ foes: { stump: 1, wisp: 1, shade: 1 } }, { bosses: ['crown'] }] },
    ],
    altars: [
      { name: '獵人祭壇', ...at(420, 2480), level: 4, waves: [{ foes: { horn: 2 } }, { elites: [{ kind: 'horn', name: '斷角・老鐵' }] }] },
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
      { id: 'rings', name: '年輪古根', ...at(1500, 420), level: 10, waves: [{ foes: { mimic: 2, thorn: 1 } }, { elites: [{ kind: 'mimic', name: '寶箱・大胃王' }, { kind: 'stump', name: '木匠・無榫' }] }] },
      { id: 'timber', name: '樹心古根', ...at(3000, 600), level: 12, waves: [{ foes: { mimic: 1, horn: 1, shade: 1 } }, { bosses: ['spider'] }] },
    ],
    altars: [{ name: '木屑祭壇', ...at(3100, 2200), level: 12, waves: [{ foes: { mimic: 3 } }, { elites: [{ kind: 'horn', name: '蛀心・獨角' }] }] }],
    gates: [{ ...at(300, 2040), to: 0, locked: false }, { ...at(3310, 960), to: 2, locked: true }],
    merchant: at(520, 2240),
    stones: [{ ...at(520, 2060), text: '這裡有些箱子會自己打開。先打再說。' }, { ...at(1140, 1220), text: '每一圈年輪都是一年。最外面這圈是空的。' }, { ...at(2440, 920), text: '網不是用來抓蟲的，是用來撐住這棵樹的。' }],
    quest: { kind: 'trail', title: '跟著蛛絲走', about: '割開營地附近的繭，地上會出現一條絲。跟著絲找到下一個繭，最後一條通往巢穴。', item: '繭', shut: '巢穴的入口藏起來了，要跟著絲才找得到', spots: [at(820, 1480), at(1650, 820), at(1650, 2050), at(2550, 1350)] },
    villages: [
      { name: '刨花鎮', folk: [{ name: '木匠・阿榫', text: '絲只有兩端。一端是我們，一端是牠。' }, { name: '學徒・小刨', text: '割開繭以前先喘口氣，裡面的東西都餓了很久。' }] },
      { name: '枝頭集', folk: [{ name: '賣燈的阿芒', text: '看不到絲了？回到上一個繭，它還在那裡。' }, { name: '爬樹的豆豆', text: '爬上瞭望塔，半座森林都看得見。' }] },
    ],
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
      { id: 'coral', name: '珊瑚古根', ...at(1000, 520), level: 13, waves: [{ foes: { crab: 2, wisp: 1 } }, { elites: [{ kind: 'crab', name: '鐵鉗・橫行' }, { kind: 'wisp', name: '燈魚・小夜' }] }] },
      { id: 'tide', name: '漩渦古根', ...at(3250, 720), level: 15, waves: [{ foes: { crab: 2, moss: 2 } }, { bosses: ['kraken'] }] },
    ],
    altars: [{ name: '沉船祭壇', ...at(3100, 2300), level: 15, waves: [{ foes: { crab: 2, shade: 1 } }, { elites: [{ kind: 'sentry', name: '船首・無名' }] }] }],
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
      { id: 'dune', name: '沉沙古根', ...at(1500, 520), level: 16, waves: [{ foes: { prism: 1, shade: 1, horn: 1 } }, { bosses: ['worm'] }] },
      { id: 'ruin', name: '王座古根', ...at(3640, 1400), level: 18, waves: [{ foes: { sentry: 1, prism: 2 } }, { bosses: ['sun', 'moon'] }] },
    ],
    altars: [
      { name: '綠洲祭壇', ...at(640, 2650), level: 16, waves: [{ foes: { thorn: 2, wisp: 2 } }, { elites: [{ kind: 'shade', name: '渴影・百里' }] }] },
      { name: '地窖祭壇', ...at(3760, 2500), level: 18, waves: [{ foes: { sentry: 1, shade: 2 } }, { elites: [{ kind: 'sentry', name: '守墓・不語' }, { kind: 'thorn', name: '守墓・無眠' }] }] },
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
      { id: 'gloam', name: '夢遊古根', ...at(1250, 520), level: 18, waves: [{ foes: { moth: 2, shade: 1 } }, { elites: [{ kind: 'moth', name: '銀翅・催眠' }, { kind: 'shade', name: '夢遊・赤腳' }] }] },
      { id: 'lunar', name: '落月古根', ...at(3150, 620), level: 20, waves: [{ foes: { moth: 2, sentry: 1 } }, { bosses: ['hare'] }] },
    ],
    altars: [{ name: '潮汐祭壇', ...at(3150, 2250), level: 20, waves: [{ foes: { moth: 2, wisp: 2 } }, { elites: [{ kind: 'moth', name: '月蝕・不落' }, { kind: 'horn', name: '隕角・無聲' }] }] }],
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
      { id: 'ember', name: '鎔脈古根', ...at(3400, 1600), level: 21, waves: [{ foes: { imp: 2, horn: 1 } }, { elites: [{ kind: 'imp', name: '火種・哈哈' }, { kind: 'stump', name: '焦木・不倒' }] }] },
      { id: 'ash', name: '鎔爐古根', ...at(2100, 480), level: 23, waves: [{ foes: { sentry: 1, imp: 2 } }, { bosses: ['forge'] }] },
    ],
    altars: [
      { name: '寒骨祭壇', ...at(640, 2600), level: 21, waves: [{ foes: { sentry: 2 } }, { elites: [{ kind: 'stump', name: '凍根・沉睡者' }, { kind: 'wisp', name: '凍燈・沉默者' }] }] },
      { name: '爐心祭壇', ...at(3700, 2560), level: 23, waves: [{ foes: { horn: 2, wisp: 2 } }, { elites: [{ kind: 'shade', name: '燼影・左手' }, { kind: 'shade', name: '燼影・右手' }] }] },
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
      { id: 'left', name: '盲根', ...at(700, 980), level: 25, waves: [{ foes: { gaze: 2, shade: 2 } }, { elites: [{ kind: 'gaze', name: '不眨眼・右' }, { kind: 'gaze', name: '不眨眼・左' }] }] },
      { id: 'right', name: '聾根', ...at(2920, 920), level: 26, waves: [{ foes: { gaze: 1, imp: 2, moth: 1 } }, { elites: [{ kind: 'sentry', name: '無聲・掌' }, { kind: 'shade', name: '無聲・刃' }] }] },
      { id: 'dark', name: '源根', ...at(1800, 460), level: 28, waves: [{ foes: { gaze: 1, prism: 1, shade: 1 } }, { bosses: ['nameless'] }] },
    ],
    altars: [{ name: '無光祭壇', ...at(3150, 2350), level: 27, waves: [{ foes: { gaze: 2, crab: 2 } }, { elites: [{ kind: 'mimic', name: '最後的寶箱' }, { kind: 'moth', name: '最後的光' }] }] }],
    gates: [{ ...at(1640, 2600), to: 5, locked: false }],
    merchant: at(1930, 2590),
    stones: [{ ...at(1900, 2410), text: '它看著你，是因為它不知道還能看什麼。' }, { ...at(990, 1620), text: '一顆種子長成森林，一顆長成你們，一顆留在這裡。' }, { ...at(1890, 970), text: '第三顆種子沒有發芽。它一直在聽你們長大。' }],
    quest: { kind: 'lights', title: '把三朵餘光帶回來', about: '餘光散落在很遠的地方。拿起來，一路護送到最後的神龕前的火盆。拿著光的人走得比較慢，黑影也會追著光。', item: '餘光', shut: '源根藏在黑暗裡，火盆要有三朵光才照得到', spots: [at(620, 1180), at(3080, 1080), at(1480, 2330)], home: at(1800, 1140) },
    villages: [
      { name: '摸黑村', folk: [{ name: '點燈人・阿燭', text: '一個人拿光，一個人開路。沒有伴的話，就走快一點。' }, { name: '聽路的阿默', text: '倒下時光會掉在地上。它不會熄，回去撿就好。' }] },
      { name: '最後一戶', folk: [{ name: '不肯走的阿根', text: '源根其實一直在那裡。是我們看不見。' }, { name: '畫影子的小墨', text: '影子怕火盆。站在旁邊，牠們就不敢過來。' }] },
    ],
    counts: { chests: 13, vaults: 4, traps: 60, props: 120, bombs: 26, springs: 8, hunts: ['無光・一', '無光・二', '無光・三'] },
  },
];

/** Lands are this many times as wide and high as they are drawn above: forty times the area. */
const GROW = 6.32;
/** How much more ground there is than in the first lands that were this densely filled. Whatever is scattered comes in this number. */
export const WIDER = sq(GROW / 2);
/** Lanterns by the road, so nobody has to walk for minutes after a defeat. */
const LANTERNS = ['半途石燈', '歇腳石燈', '聽風石燈', '迷路石燈', '老友石燈', '回頭石燈', '三岔石燈', '夜行石燈', '打瞌睡石燈', '無名石燈', '兩個人的石燈', '繞遠路石燈', '慢慢來石燈', '快到了石燈'];

/** Between the places drawn by hand a land this large needs more: patches of other ground, lanterns, side roads and lakes. */
function enrich(plan: LandPlan): LandPlan {
  const rand = rng(plan.seed + 7);
  const { w, h } = plan;
  const far = (p: Spot, list: Spot[], r: number) => list.every((q) => hypot(p.x - q.x, p.y - q.y) > r);
  const [camp] = plan.shrines;
  const biomes = Object.fromEntries(Object.entries(plan.biomes).map(([b, spots]) => {
    const more: Spot[] = [];
    for (let i = 0; i < 60 && more.length < Math.max(5, spots.length * 3); i++) {
      const from = spots[Math.floor(rand() * spots.length)];
      const [a, r] = [rand() * Math.PI * 2, 1300 + rand() * (plan.style === 'city' ? 1500 : 5200)];
      const p = { x: Math.round(from.x + cos(a) * r), y: Math.round(from.y + sin(a) * r) };
      if (p.x < 300 || p.y < 300 || p.x > w - 300 || p.y > h - 300 || !far(p, [camp], 2600) || !far(p, plan.sites, 1500)) continue;
      more.push(p);
    }
    return [b, [...spots, ...more]];
  }));
  const shrines = [...plan.shrines];
  const roads = [...plan.roads];
  const names = [...LANTERNS];
  const taken = [...plan.sites, ...plan.altars, ...plan.gates, ...plan.quest.spots];
  for (let i = 0; i < 900 && names.length; i++) {
    const p = { x: Math.round(900 + rand() * (w - 1800)), y: Math.round(900 + rand() * (h - 1800)) };
    if (!far(p, shrines, 3000) || !far(p, taken, 900)) continue;
    // Tied into the net of roads at two ends, so that there is a way round.
    const ends = [...shrines, ...plan.sites].sort((a, b) => hypot(a.x - p.x, a.y - p.y) - hypot(b.x - p.x, b.y - p.y)).slice(0, 2);
    for (const to of ends) {
      const [mx, my] = [(p.x + to.x) / 2, (p.y + to.y) / 2];
      const bow = (rand() - 0.5) * 0.35;
      const mid = { x: Math.round(mx - (to.y - p.y) * bow), y: Math.round(my + (to.x - p.x) * bow) };
      const inside = mid.x > 300 && mid.y > 300 && mid.x < w - 300 && mid.y < h - 300;
      roads.push(inside ? [p, mid, { x: to.x, y: to.y }] : [p, { x: to.x, y: to.y }]);
    }
    shrines.push({ ...p, lantern: true, name: names.splice(Math.floor(rand() * names.length), 1)[0] });
  }
  const lakes = [...plan.lakes];
  if (plan.style === 'plains') for (let i = 0; i < 46; i++) {
    // A few round pools side by side make one lake.
    const [x, y, r] = [600 + rand() * (w - 1200), 600 + rand() * (h - 1200), 90 + rand() * 110];
    for (let k = 0; k < 4; k++) lakes.push([Math.round(x + (rand() - 0.5) * r * 2.6), Math.round(y + (rand() - 0.5) * r * 2), Math.round(r * (0.6 + rand() * 0.5))]);
  }
  return { ...plan, biomes, shrines, roads, lakes };
}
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
      ...counts, chests: counts.chests * 6, vaults: counts.vaults * 5, traps: counts.traps * 18, props: counts.props * 20,
      bombs: counts.bombs * 14, springs: counts.springs * 12,
    },
  };
}
export const LANDS = PLANS.map((plan) => enrich(grow(plan)));

/** Everything else there is to find in a land, with how many of each. */
export const FEATURES: Record<FeatureKind, { name: string; about: string; count: number; /** Room it needs. */ r: number }> = {
  bath: { name: '溫泉', about: '泡在裡面會慢慢回復生命和魔力', count: 14, r: 40 },
  fire: { name: '營火', about: '煮點東西吃，兩人得到一段時間的加成', count: 14, r: 30 },
  well: { name: '許願井', about: '丟進精華，看看會跑出什麼', count: 12, r: 30 },
  cage: { name: '籠中靈', about: '打敗看守，放牠出來', count: 20, r: 46 },
  totem: { name: '狂潮圖騰', about: '敲響它，小怪會像潮水一樣湧來', count: 16, r: 70 },
  race: { name: '追光石', about: '在光熄滅前跑過每一個光點', count: 14, r: 40 },
  bells: { name: '雙鈴', about: '讓兩個鈴鐺一起響', count: 14, r: 60 },
  dig: { name: '閃光的土', about: '挖挖看', count: 90, r: 14 },
  spark: { name: '星露', about: '每收集四顆，兩人各得一個技能點', count: 24, r: 14 },
  tower: { name: '瞭望塔', about: '爬上去，看清附近的地形', count: 12, r: 40 },
  smith: { name: '鐵匠', about: '把手上的武器重鑄到你們現在的等級', count: 0, r: 20 },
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
export const smithPrice = (level: number) => 12 + level * 4;
/** Standing guard at a beacon: how long, how close, and how often enemies come. */
export const HOLD = { time: 26, r: 125, every: 3.4 };
export const TOWER_SIGHT = 3000;
/** Out of nowhere, a crowd: how often, and how many. */
export const SWARM = { first: 120, every: 170, count: 20 };

/** Thorns close around a root or an altar at this distance during its fight. */
export const RING = { site: 265, altar: 200 };

/** What lives in a land keeps up with the players: at most `behind` levels below them, and more in the harder regions. */
export const KEEN = { behind: 1, spread: 3, share: 0.5 };

/** How far apart packs live: out in the wild, and within `verge` of a road. */
export const DENS = { wild: 440, road: 680, verge: 260, /** Between walls nobody can walk around a pack. */ narrow: 1.35 };

export const ROAM = {
  /** How many more enemies a wandering pack has against two players. */
  coop: 1.25,
  /** And how much of a large pack one player alone meets. */
  solo: 0.62,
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
export const EVENT = { levels: 4, crowd: 1.8, foes: 1.6 };
export const ELITE = { size: 1.7, hp: 4.5, damage: 1.25, push: 0.25 };
export const SITE_REST = 3;
/** Every new game after the first goes on where the one before ended: about level 37, 70 and then 100. */
export const CYCLE_LEVELS = 32;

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
export const FOG = 240;
