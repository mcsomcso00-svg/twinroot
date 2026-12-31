// Extra abilities that ordinary monsters can have. The rules are in sim/traits.ts.
export type TraitId = 'swift' | 'shell' | 'split' | 'healer' | 'blink' | 'volatile' | 'flame' | 'frost' | 'venom' | 'caller' | 'leech' | 'rage' | 'warden' | 'storm';

export interface Trait {
  /** One or two characters for the label above the monster. */
  name: string;
  /** What is called out when it is used. */
  cast: string;
  text: string;
  colour: number;
  /** Seconds between two uses. 0 means it is always on. */
  every: number;
}

export const TRAITS: Record<TraitId, Trait> = {
  swift: { name: '疾', cast: '疾風步', text: '走得快，出手也快', colour: 0x8af0c0, every: 0 },
  shell: { name: '殼', cast: '硬殼', text: '每隔幾秒縮進殼裡，打不動', colour: 0xc8c0a8, every: 6.5 },
  split: { name: '裂', cast: '分裂', text: '倒下時裂成兩隻小的', colour: 0xa0e070, every: 0 },
  healer: { name: '癒', cast: '回春', text: '替旁邊的同伴補血，先打牠', colour: 0x70f0a0, every: 5 },
  blink: { name: '閃', cast: '瞬移', text: '突然出現在你旁邊', colour: 0xb08aff, every: 5.5 },
  volatile: { name: '爆', cast: '自爆', text: '倒下後會爆炸，打完快走', colour: 0xff7a4a, every: 0 },
  flame: { name: '炎', cast: '炎環', text: '噴出一圈火球', colour: 0xff9a3a, every: 5 },
  frost: { name: '霜', cast: '霜柱', text: '冰柱從天上落在你站的地方', colour: 0x9adcff, every: 5.5 },
  venom: { name: '毒', cast: '毒沼', text: '走過的地方留下毒水', colour: 0xb8d84a, every: 2.2 },
  caller: { name: '喚', cast: '呼朋引伴', text: '叫來小怪，最多兩次', colour: 0xf0b0e0, every: 7 },
  leech: { name: '吸', cast: '吸血', text: '打中你就替自己補血', colour: 0xe04a6a, every: 0 },
  rage: { name: '怒', cast: '暴怒', text: '血量剩一半時變快變痛', colour: 0xff4a3a, every: 0 },
  warden: { name: '守', cast: '守護', text: '旁邊的同伴受傷減少四成', colour: 0x7ab0ff, every: 0 },
  storm: { name: '雷', cast: '落雷', text: '雷從天上連劈三下', colour: 0xffe860, every: 6 },
};
export const TRAIT_IDS = Object.keys(TRAITS) as TraitId[];

export const TRAIT = {
  /** Chance that an ordinary monster has one. It grows a little with its level. */
  chance: 0.1, each: 0.003, most: 0.24,
  /** The first of a pack is more often a special one. */
  lead: 0.42,
  /** Health and experience compared with a plain one. */
  hp: 1.25, xp: 1.6,
  /** Named monsters always have this many. */
  named: 2,
  warden: { r: 120, share: 0.6 },
  /** How far away somebody has to be for it to use its trick. */
  sees: 230,
};
