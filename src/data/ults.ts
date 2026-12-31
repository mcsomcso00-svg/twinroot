// Ultimates: two for every kind of weapon, and what each element adds to them. The rules are in sim/ults.ts.
import type { Perk, WeaponKind } from '../sim/types';

export type UltId = 'blades' | 'rift' | 'skyfall' | 'faults' | 'shadow' | 'fans' | 'dragon' | 'forest' | 'arrows' | 'sunshot'
  | 'cross' | 'dance' | 'gate' | 'orbit' | 'wheel' | 'lotus' | 'sunfall' | 'serpent' | 'zero' | 'icicles' | 'wrath' | 'orb' | 'souls' | 'grove';
export type Infusion = 'none' | 'fire' | 'ice' | 'storm' | 'venom' | 'spirit';

export interface Ult { id: UltId; name: string; text: string }

export const ULTS: Record<WeaponKind, [Ult, Ult]> = {
  sword: [
    { id: 'blades', name: '千刃迴旋', text: '在敵人之間來回閃現，連斬十二刀' },
    { id: 'rift', name: '斷空三式', text: '向前劈出三道橫掃畫面的劍氣' },
  ],
  hammer: [
    { id: 'skyfall', name: '天崩', text: '跳上天空，整個人砸下來，餘震三圈' },
    { id: 'faults', name: '地脈裂', text: '三條地裂往前衝，岩柱一路頂起敵人' },
  ],
  daggers: [
    { id: 'shadow', name: '影襲十殺', text: '鎖定一隻，瞬移十次從四面八方刺' },
    { id: 'fans', name: '百刃雨', text: '往四周撒出三輪飛刀' },
  ],
  sabres: [
    { id: 'cross', name: '十字裂空', text: '四個大交叉一路斬出去，穿過所有敵人' },
    { id: 'dance', name: '雙刀亂舞', text: '一邊往前走，一邊把身邊斬成一團光' },
  ],
  triple: [
    { id: 'gate', name: '三門斷流', text: '收刀的那一刻，三道長長的刀痕才裂開' },
    { id: 'orbit', name: '三刃環月', text: '三把刀繞著你轉，圈子越轉越大' },
  ],
  quad: [
    { id: 'wheel', name: '風火輪', text: '手腳並用翻著前進，輾過一整排敵人' },
    { id: 'lotus', name: '四刀蓮華', text: '跳上半空，刀像花瓣一圈圈落下，最後一腳踏平' },
  ],
  spear: [
    { id: 'dragon', name: '龍捲突', text: '化成一道槍影，來回貫穿三次' },
    { id: 'forest', name: '槍林', text: '長槍從天上一排排落下，插滿前方' },
  ],
  bow: [
    { id: 'arrows', name: '萬箭齊發', text: '箭雨從天上跟著敵人落下' },
    { id: 'sunshot', name: '穿日', text: '一支貫穿全畫面的巨箭' },
  ],
  staff: [
    { id: 'sunfall', name: '隕日', text: '把一顆小太陽拉到地上' },
    { id: 'serpent', name: '炎龍', text: '火龍繞著你盤旋，撞上什麼燒什麼' },
  ],
  frost: [
    { id: 'zero', name: '絕對零度', text: '整個畫面結冰，敵人停住不動' },
    { id: 'icicles', name: '冰晶牢獄', text: '冰柱從天上落下，困住一大群' },
  ],
  storm: [
    { id: 'wrath', name: '雷神之怒', text: '十四道落雷，專挑血多的劈' },
    { id: 'orb', name: '雷球', text: '一顆雷球慢慢往前飄，不停放電' },
  ],
  spirit: [
    { id: 'souls', name: '百靈夜行', text: '十八隻靈體追著敵人跑，打中會補血' },
    { id: 'grove', name: '守望之樹', text: '種下一棵大樹，範圍裡補血並傷敵' },
  ],
};

export const INFUSIONS: Record<Infusion, { name: string; text: string; colour: number }> = {
  none: { name: '', text: '沒有屬性：傷害多一成五', colour: 0xfff0c0 },
  fire: { name: '烈焰', text: '點燃敵人，地上留下火', colour: 0xff8a3a },
  ice: { name: '寒霜', text: '讓敵人變慢，打久了凍住', colour: 0x8adcff },
  storm: { name: '雷光', text: '電流跳到旁邊的敵人身上', colour: 0xffe860 },
  venom: { name: '劇毒', text: '讓敵人中毒', colour: 0xb0e050 },
  spirit: { name: '靈息', text: '打中敵人替兩個人補血', colour: 0xb0a0ff },
};
/** Which special effects of a loadout turn into which element. */
export const INFUSED_BY: [Perk, Infusion][] = [['ember', 'fire'], ['frostbite', 'ice'], ['static', 'storm'], ['venom', 'venom'], ['drain', 'spirit'], ['siphon', 'spirit']];

export const ULT = {
  /** Level at which the second one of every weapon opens. */
  second: 8,
  full: 100,
  /** Seconds within which both players have to let go for the shared finish. */
  duo: 2.2,
  name: '雙根共鳴',
};
