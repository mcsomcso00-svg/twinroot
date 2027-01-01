// Ultimates: three for every kind of weapon. The rules are in sim/ults.ts, and what each element adds is in twists.ts.
import type { Perk, WeaponKind } from '../sim/types';

export type UltId = 'blades' | 'rift' | 'skyfall' | 'faults' | 'shadow' | 'fans' | 'dragon' | 'forest' | 'arrows' | 'sunshot'
  | 'cross' | 'dance' | 'gate' | 'orbit' | 'wheel' | 'lotus' | 'sunfall' | 'serpent' | 'zero' | 'icicles' | 'wrath' | 'orb' | 'souls' | 'grove'
  | 'flood' | 'maelstrom' | 'dragonrain' | 'tornadoes' | 'sickles' | 'eye'
  | 'verdict' | 'whirl' | 'nails' | 'moons' | 'steps' | 'kicks' | 'anchor' | 'crossbow' | 'procession' | 'snowball' | 'cage' | 'dolls';
export type Infusion = 'none' | 'fire' | 'ice' | 'storm' | 'venom' | 'spirit' | 'water' | 'wind';

export interface Ult { id: UltId; name: string; text: string }

export const ULTS: Record<WeaponKind, [Ult, Ult, Ult]> = {
  sword: [
    { id: 'blades', name: '千刃迴旋', text: '在敵人之間來回閃現，連斬十二刀' },
    { id: 'rift', name: '斷空三式', text: '向前劈出三道橫掃畫面的劍氣' },
    { id: 'verdict', name: '一線天', text: '舉劍蓄力一秒，一刀把前面整條路劈開' },
  ],
  hammer: [
    { id: 'skyfall', name: '天崩', text: '跳上天空，整個人砸下來，餘震三圈' },
    { id: 'faults', name: '地脈裂', text: '三條地裂往前衝，岩柱一路頂起敵人' },
    { id: 'whirl', name: '旋風鎚', text: '抓著鎚子轉圈，把敵人捲進來，最後整把丟出去' },
  ],
  daggers: [
    { id: 'shadow', name: '影襲十殺', text: '鎖定一隻，瞬移十次從四面八方刺' },
    { id: 'fans', name: '百刃雨', text: '往四周撒出三輪飛刀' },
    { id: 'nails', name: '雷火釘', text: '把八根釘子釘在敵人身上，數三下一起爆' },
  ],
  sabres: [
    { id: 'cross', name: '十字裂空', text: '四個大交叉一路斬出去，穿過所有敵人' },
    { id: 'dance', name: '雙刀亂舞', text: '一邊往前走，一邊把身邊斬成一團光' },
    { id: 'moons', name: '雙月歸', text: '兩把刀往左右飛出去，繞一大圈再回到手上' },
  ],
  triple: [
    { id: 'gate', name: '三門斷流', text: '收刀的那一刻，三道長長的刀痕才裂開' },
    { id: 'orbit', name: '三刃環月', text: '三把刀繞著你轉，圈子越轉越大' },
    { id: 'steps', name: '三步一殺', text: '衝三步畫出一個三角形，裡面的敵人全部中刀' },
  ],
  quad: [
    { id: 'wheel', name: '風火輪', text: '手腳並用翻著前進，輾過一整排敵人' },
    { id: 'lotus', name: '四刀蓮華', text: '跳上半空，刀像花瓣一圈圈落下，最後一腳踏平' },
    { id: 'kicks', name: '千影亂腳', text: '分出四個影子，圍著敵人輪流飛踢' },
  ],
  spear: [
    { id: 'dragon', name: '龍捲突', text: '化成一道槍影，來回貫穿三次' },
    { id: 'forest', name: '槍林', text: '長槍從天上一排排落下，插滿前方' },
    { id: 'anchor', name: '定海一插', text: '一把巨槍插在地上，一波一波把敵人震得站不穩' },
  ],
  bow: [
    { id: 'arrows', name: '萬箭齊發', text: '箭雨從天上跟著敵人落下' },
    { id: 'sunshot', name: '穿日', text: '一支貫穿全畫面的巨箭' },
    { id: 'crossbow', name: '連弩車', text: '架起一台弩車，自己瞄準連射五秒' },
  ],
  staff: [
    { id: 'sunfall', name: '隕日', text: '把一顆小太陽拉到地上' },
    { id: 'serpent', name: '炎龍', text: '火龍繞著你盤旋，撞上什麼燒什麼' },
    { id: 'procession', name: '火雨行', text: '隕石排成一列往前走，走到哪裡砸到哪裡' },
  ],
  tide: [
    { id: 'flood', name: '大潮', text: '三道潮水從腳下往外推，一道比一道遠' },
    { id: 'maelstrom', name: '大漩渦', text: '腳下轉出一個漩渦，把敵人一直往中間捲' },
    { id: 'dragonrain', name: '水龍吟', text: '水柱追著敵人從地底衝上來，一共十二條' },
  ],
  frost: [
    { id: 'zero', name: '絕對零度', text: '整個畫面結冰，敵人停住不動' },
    { id: 'icicles', name: '冰晶牢獄', text: '冰柱從天上落下，困住一大群' },
    { id: 'snowball', name: '滾雪球', text: '推出一顆雪球，越滾越大，最後撞碎' },
  ],
  storm: [
    { id: 'wrath', name: '雷神之怒', text: '十四道落雷，專挑血多的劈' },
    { id: 'orb', name: '雷球', text: '一顆雷球慢慢往前飄，不停放電' },
    { id: 'cage', name: '雷籠', text: '六根雷柱圍住敵人，柱子之間不停過電，最後往內收' },
  ],
  gale: [
    { id: 'tornadoes', name: '三龍捲', text: '三道龍捲風自己找敵人，邊走邊捲' },
    { id: 'sickles', name: '鐮鼬', text: '看不見的風刃在身邊亂切二十刀' },
    { id: 'eye', name: '颱風眼', text: '你站在風眼裡，四周的敵人先被吸進來，再被拋出去' },
  ],
  spirit: [
    { id: 'souls', name: '百靈夜行', text: '十八隻靈體追著敵人跑，打中會補血' },
    { id: 'grove', name: '守望之樹', text: '種下一棵大樹，範圍裡補血並傷敵' },
    { id: 'dolls', name: '紙人陣', text: '八個紙人繞著你轉，打傷敵人又替兩人補血，最後飛出去' },
  ],
};

export const INFUSIONS: Record<Infusion, { name: string; text: string; colour: number }> = {
  none: { name: '', text: '傷害多一成', colour: 0xfff0c0 },
  fire: { name: '烈焰', text: '點燃敵人', colour: 0xff8a3a },
  ice: { name: '寒霜', text: '讓敵人變慢', colour: 0x8adcff },
  storm: { name: '雷光', text: '電流跳到旁邊的敵人身上', colour: 0xffe860 },
  venom: { name: '劇毒', text: '讓敵人中毒', colour: 0xb0e050 },
  spirit: { name: '靈息', text: '打中敵人替兩個人補血', colour: 0xb0a0ff },
  water: { name: '水氣', text: '把敵人弄濕，之後怕雷又怕冰', colour: 0x4ab8ff },
  wind: { name: '風息', text: '把敵人吹開，碰到別的屬性會擴散', colour: 0xa8f0d8 },
};
/** Which special effects of a loadout turn into which element. */
export const INFUSED_BY: [Perk, Infusion][] = [['ember', 'fire'], ['frostbite', 'ice'], ['static', 'storm'], ['venom', 'venom'], ['drain', 'spirit'], ['siphon', 'spirit']];

export const ULT = {
  /** Levels at which the ones of every weapon open. */
  from: [1, 8, 20],
  full: 100,
  /** Seconds within which both players have to let go for the shared finish. */
  duo: 2.2,
  name: '雙根共鳴',
};
