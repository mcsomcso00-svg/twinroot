// What makes a boss more than a bar of health: seals that have to be solved, lasting gifts, and ground that cannot be trusted.
import type { BossId } from '../sim/types';

// ---- seals: while one is up nothing hurts the boss ----

export type SealKind = 'plates' | 'order' | 'memory' | 'pillars' | 'lure' | 'lights' | 'ring' | 'evade' | 'freeze' | 'together' | 'carry';
export const SEALS: Record<SealKind, { name: string; text: string; /** How many for one player and for two. */ n: [number, number] }> = {
  plates: { name: '石板封印', text: '踩亮所有石板', n: [3, 5] },
  order: { name: '順序封印', text: '照 1、2、3 的順序踩，踩錯要重來', n: [4, 5] },
  memory: { name: '記憶封印', text: '記住數字，等它消失後照順序踩', n: [3, 4] },
  pillars: { name: '封印柱', text: '打碎所有發光的柱子', n: [3, 4] },
  lure: { name: '引君入甕', text: '把牠引進發光的圈裡', n: [1, 1] },
  lights: { name: '走失的光', text: '追上到處跑的光球', n: [4, 6] },
  ring: { name: '跟緊聚光燈', text: '留在會移動的光圈裡，直到它填滿', n: [6, 6] },
  evade: { name: '看穿牠', text: '在攻擊碰到你的瞬間跳過或翻滾過去', n: [2, 3] },
  freeze: { name: '一二三，紅綠燈', text: '紅燈亮的時候一步都不要動', n: [3, 3] },
  together: { name: '同心封印', text: '石板會彈回來，趕在它熄滅前全部踩亮', n: [2, 3] },
  carry: { name: '物歸原主', text: '撿起光球，貼身塞還給牠', n: [2, 3] },
};
/** Which seal closes at the start of which stage. */
export const BOSS_SEALS: Record<BossId, (SealKind | null)[]> = {
  mire: [null, 'plates', null, 'lights'],
  bloom: [null, 'pillars', null, 'ring'],
  stump: [null, 'lure', null, 'order'],
  crown: [null, 'order', 'carry', null, 'together'],
  worm: [null, 'lights', 'lure', null, 'evade'],
  sun: [null, 'plates', null, 'freeze'],
  moon: [null, 'ring', null, 'memory'],
  forge: [null, 'carry', 'pillars', null, 'lure'],
  spider: [null, 'together', 'lights', null, 'evade'],
  kraken: [null, 'ring', 'order', null, 'pillars'],
  hare: [null, 'freeze', 'memory', null, 'carry'],
  nameless: [null, 'carry', 'memory', 'freeze', 'ring', 'evade', 'together'],
  tick: [null, 'order', 'freeze', null, 'together'],
  neon: [null, 'lights', 'memory', null, 'evade'],
  // These three have a rule of their own.
  red: [null, null, null], green: [null, null, null], white: [null, null, null],
  azure: [null, 'ring', null, 'lights'],
  tiger: [null, 'order', null, 'plates'],
  scarlet: [null, 'memory', 'pillars', null],
  deep: [null, 'plates', null, 'carry'],
  qilin: [null, 'together', 'order', null, 'evade'],
  rover: [null, 'lure', null, 'freeze'],
  triad: [null, null, 'memory', 'carry', null, 'pillars', 'together'],
};
export const SEAL = {
  /** Seconds the boss lies open once it is solved, and seconds after which a seal wears off by itself. */
  open: 5, most: 50,
  /** How much longer a boss waits between moves while it holds, for one player and for two. */
  calm: [2.6, 1.8],
  /** Share of full health that everybody gets back for solving one. */
  reward: 0.2,
  /** It heals this share every second while the seal holds, up to `gain` in all. */
  heal: 0.0025, gain: 0.05,
  plate: 15, ring: 40, lure: 52, light: 16, stay: 7.5,
  /** Green and red light. */
  green: 2.4, amber: 0.7, red: 1.5,
};

// ---- gifts: what a boss can do the whole time ----

export type GiftId = 'mend' | 'leech' | 'thorns' | 'front' | 'far' | 'near' | 'burn' | 'cold' | 'fury' | 'thief';
export const GIFTS: Record<GiftId, { name: string; text: string }> = {
  mend: { name: '自癒', text: '四秒沒有被打中就開始回血' },
  leech: { name: '吸血', text: '打中你就替自己補血' },
  thorns: { name: '尖刺', text: '身上發紅光時打牠，自己也會痛' },
  front: { name: '硬殼', text: '正面很硬，背後很軟' },
  far: { name: '迴避遠攻', text: '從很遠打過去只有六成傷害' },
  near: { name: '貼身護甲', text: '貼著牠打只有七成傷害' },
  burn: { name: '高溫', text: '一直站在牠旁邊會燒傷' },
  cold: { name: '寒氣', text: '站在牠旁邊會變慢' },
  fury: { name: '越打越火大', text: '拖得越久，打人越痛' },
  thief: { name: '偷魔力', text: '被打中會少掉魔力和體力' },
};
export const BOSS_GIFTS: Record<BossId, GiftId[]> = {
  mire: ['mend'], bloom: ['mend', 'thorns'], stump: ['front', 'fury'], crown: ['leech', 'fury'], worm: ['front', 'mend'],
  sun: ['burn', 'fury'], moon: ['thief', 'far'], forge: ['burn', 'near'], spider: ['thorns', 'thief'], kraken: ['cold', 'mend'],
  hare: ['leech', 'far'], nameless: ['thorns', 'mend', 'fury'],
  tick: ['front', 'fury'], neon: ['thief', 'leech'], red: ['burn'], green: ['far'], white: ['thorns'],
  azure: ['far', 'mend'], tiger: ['fury', 'leech'], scarlet: ['burn', 'mend'], deep: ['front', 'cold'], qilin: ['thorns', 'fury'], rover: ['thief', 'fury'],
  triad: ['leech', 'far', 'fury'],
};
export const GIFT = {
  mend: { wait: 4, share: 0.006 }, leech: 0.012, thorns: { every: 11, dur: 2.6, share: 0.04, again: 0.45 },
  front: [0.7, 1.25], far: { from: 165, share: 0.6 }, near: { to: 55, share: 0.72 },
  aura: 46, burn: { every: 0.5, share: 0.012, wait: 1.5 }, cold: 0.72, fury: { every: 25, more: 0.05, most: 0.3 }, thief: { mana: 0.16, stamina: 12 },
};

// ---- ground that drains ----

export type HarshKind = 'check' | 'edge' | 'sector' | 'lanes' | 'core' | 'isles';
export interface Harsh { kind: HarshKind; /** The first stage it is there. */ from: number; name: string; colour: number }
export const HARSH: Record<BossId, Harsh> = {
  mire: { kind: 'check', from: 2, name: '酸沼', colour: 0x8ad04a },
  bloom: { kind: 'lanes', from: 1, name: '荊棘田', colour: 0xe0507a },
  stump: { kind: 'core', from: 1, name: '地熱', colour: 0xff8a3a },
  crown: { kind: 'sector', from: 1, name: '枯萎之地', colour: 0xb07af0 },
  worm: { kind: 'isles', from: 1, name: '流沙海', colour: 0xe0b05a },
  sun: { kind: 'check', from: 1, name: '烈日地磚', colour: 0xffb03a },
  moon: { kind: 'check', from: 1, name: '月蝕地磚', colour: 0x8a9aff },
  forge: { kind: 'lanes', from: 0, name: '鐵水槽', colour: 0xff5a2a },
  spider: { kind: 'edge', from: 1, name: '毒絲', colour: 0x9ad04a },
  kraken: { kind: 'isles', from: 1, name: '漲潮', colour: 0x3a8ae0 },
  hare: { kind: 'sector', from: 1, name: '夢的裂縫', colour: 0xd07aff },
  nameless: { kind: 'check', from: 1, name: '虛無', colour: 0xff4a8a },
  tick: { kind: 'sector', from: 1, name: '走過的時間', colour: 0xffb84a },
  neon: { kind: 'lanes', from: 1, name: '漏電', colour: 0xff5ac0 },
  red: { kind: 'core', from: 2, name: '火盆', colour: 0xff5a3a },
  green: { kind: 'isles', from: 2, name: '欠債', colour: 0x5ad07a },
  white: { kind: 'check', from: 2, name: '空格', colour: 0x8ab8ff },
  azure: { kind: 'lanes', from: 1, name: '熱蒸氣', colour: 0x8ae8d8 },
  tiger: { kind: 'check', from: 1, name: '鐵板', colour: 0xa8c0e8 },
  scarlet: { kind: 'sector', from: 1, name: '炭火', colour: 0xff6a3a },
  deep: { kind: 'core', from: 1, name: '井口', colour: 0x3a8ac0 },
  qilin: { kind: 'isles', from: 1, name: '星海', colour: 0xffd86a },
  rover: { kind: 'edge', from: 2, name: '雙黃線', colour: 0xffd23a },
  triad: { kind: 'edge', from: 2, name: '桌邊', colour: 0xffc04a },
};
export const GROUND = {
  cell: 38, cycle: 9, warn: 1.4, hot: 3.4,
  /** Share of full health for every beat, and how long a beat is. */
  share: 0.022, beat: 0.5,
};
