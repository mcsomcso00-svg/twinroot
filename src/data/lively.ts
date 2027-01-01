// What every land does by itself: each has one thing nobody else has, and all of them answer to the elements.
export type SpotKind = 'grass' | 'log' | 'shoal' | 'mound' | 'float' | 'crystal' | 'bubble' | 'stall' | 'portal' | 'hole';
/** What each land has, in the order of the lands: how many, and how big. The volcano has no places of its own, it comes from above. */
export const LAND_SPOTS: { kind: SpotKind; groups: number; each: number; r: number; apart: number }[][] = [
  [{ kind: 'grass', groups: 11, each: 4, r: 40, apart: 62 }],
  [{ kind: 'log', groups: 13, each: 1, r: 12, apart: 0 }, { kind: 'grass', groups: 4, each: 3, r: 36, apart: 58 }],
  [{ kind: 'shoal', groups: 16, each: 1, r: 74, apart: 0 }],
  [{ kind: 'mound', groups: 24, each: 1, r: 15, apart: 0 }],
  [{ kind: 'float', groups: 13, each: 1, r: 66, apart: 0 }],
  [],
  [{ kind: 'crystal', groups: 7, each: 3, r: 12, apart: 92 }],
  [{ kind: 'bubble', groups: 13, each: 1, r: 64, apart: 0 }],
  [{ kind: 'stall', groups: 9, each: 1, r: 18, apart: 0 }],
  [{ kind: 'portal', groups: 10, each: 1, r: 14, apart: 0 }, { kind: 'hole', groups: 7, each: 1, r: 92, apart: 0 }],
];

export const GRASS = { burn: 5, every: 0.5, damage: 9, spread: 1.3, reach: 74, grow: 45, gift: 0.45, /** How close monsters must come to see somebody in it. */ hide: 0.38 };
export const LOG = { len: 300, least: 130, speed: 165, kicked: 340, wait: 5, warn: 0.9, half: 27, damage: 15, foe: 26, mine: 60 };
/** Seconds of low water, of rising, of high water and of falling. */
export const TIDE = { low: 22, turn: 3, high: 18, wade: 0.78, skate: 1.25, ice: 7, zap: 15, again: 0.9 };
export const SAND = { calm: 62, storm: 18, wind: 24, shown: 75, mounds: 6, dig: 0.7, trouble: 0.22, sight: 0.6 };
export const FLOAT = { leap: 1.75, bits: 3, bitAt: 34, rest: 80 };
export const VOLCANO = { calm: 58, erupt: 12, every: 0.5, warn: 1.05, r: 28, damage: 16, foe: 30, pool: 24, lasts: 9, burn: 7, stone: 15, spread: 170 };
export const CRYSTAL = { lit: 16, r: 125, daze: 0.8, rest: 120 };
export const BUBBLE = { drift: 46, slow: 0.45, cool: 1.5, rage: 2.5, gold: 4 };
export const STALL = { start: 0.7, rest: 75, pops: 14, every: 0.8, up: 1.05, swaps: 6, swap: 0.42, show: 1.3, think: 9, /** Hits for a small, a good and the best prize. */ need: [4, 8, 12] };
export const PORTAL = { again: 1.4, along: 90 };
export const HOLE = { pull: 46, foe: 82, core: 14, every: 0.45, bite: 0.25, meals: 3, rest: 60, hurt: 12 };
/** Seconds water and lava stay frozen. */
export const ICED = 10;

export type GameId = 'mole' | 'balloon' | 'cups';
export const GAMES: GameId[] = ['mole', 'balloon', 'cups'];
export const GAME_NAMES: Record<GameId, { name: string; how: string }> = {
  mole: { name: '打枕頭怪', how: '牠們一探頭就打，十四次機會' },
  balloon: { name: '射夢氣球', how: '氣球飄走之前打破它，近打遠射都可以' },
  cups: { name: '三杯一夢', how: '看清楚哪個杯子有東西，停下來之後打那一個' },
};
/** Said once, the first time somebody comes close. */
export const SPOT_HINTS: Record<SpotKind, string> = {
  grass: '高草會藏住人，怪要很近才看得見你。火會把草點著，一叢燒一叢。',
  log: '滾木會來回滾。跳過去，或者打它一下，讓它滾去撞怪。',
  shoal: '漲潮時潮池有水：雷會電到池裡所有怪，冰會把水面凍成溜冰場。退潮時記得撿貝殼。',
  mound: '沙塵暴停了之後，沙裡會露出寶藏。站在上面挖一下。',
  float: '圈裡很輕，跳得又高又遠。在空中收齊三片月屑。',
  crystal: '打一下光晶它就會亮，光裡的怪更怕痛。一組三顆同時亮著，會有禮物。',
  bubble: '藍色時間泡泡：裡面的怪和子彈都變慢，你的技能轉得更快。金色的會替你存大招。',
  stall: '夜市攤位！站在墊子上就開始，玩得好有獎。',
  portal: '同色的門互相連著，走進去就從另一扇門出來。',
  hole: '黑洞甚麼都吸，你也一樣。把怪引過去，餵牠三隻就會吐出寶物。',
};
export const SKY_TEXT = {
  tideUp: ['漲潮了', '潮池灌滿了水，小心腳步，也小心雷電'], tideDown: ['退潮了', '潮池乾了，貝殼露了出來'],
  storm: ['沙塵暴來了', '頂著風走，風停之後地上會露出寶藏'], calm: ['風停了', '有些沙堆在發光'],
  erupt: ['火山醒了', '看著地上的紅圈。冰可以把岩漿凍成礦石'], quiet: ['火山又睡了', '凍住的岩漿打得碎，裡面有東西'],
} as const;
export type SkyChange = keyof typeof SKY_TEXT;
