// Mounts grow up: what they eat, what they learn, and what they do in a fight.
import type { Perk, Stat } from '../sim/types';
import type { MountId } from './joy';

export type FoodId = 'greens' | 'meat' | 'sea' | 'sweet' | 'shine';
/** Monsters drop what grows in their land. */
export const FOODS: Record<FoodId, { name: string; about: string; colour: string }> = {
  greens: { name: '芥蘭仔', about: '草、木兩片大地的怪物會掉', colour: '#7ad85a' },
  sea: { name: '咖喱魚蛋', about: '水、月兩片大地的怪物會掉', colour: '#ffc04a' },
  meat: { name: '蜜汁叉燒', about: '日、火兩片大地的怪物會掉', colour: '#ff6a4a' },
  sweet: { name: '砵仔糕', about: '夢、時兩片大地的怪物會掉', colour: '#ff9ac8' },
  shine: { name: '夜光龍眼', about: '暗、星兩片大地的怪物會掉', colour: '#b8a0ff' },
};
export const FOOD_IDS = Object.keys(FOODS) as FoodId[];
/** One for each land, in the order they are visited: grass, wood, water, sun, moon, fire, dark, time, dream, stars. */
export const FOOD_AT: FoodId[] = ['greens', 'greens', 'sea', 'meat', 'sea', 'meat', 'shine', 'sweet', 'sweet', 'shine'];

export const RAISE = {
  /** What it takes to get to each level, all together. */
  steps: [0, 20, 50, 95, 155, 235, 340, 470, 630, 820], max: 10,
  /** What one bite is worth, a bite of what it loves, and a monster beaten from the saddle. */
  bite: 5, loved: 12, kill: 0.5,
  drop: [0.11, 0.05], named: 2, boss: 5,
  perk: 3, move: 5, late: 8, grand: 10,
  /** Every level adds this much to its bonuses, its blows and its legs. */
  gives: 0.08, power: 0.12, speed: 0.012,
};
/** Fighting from the saddle. */
export const SADDLE = {
  /** Blows it takes before it throws its rider off, more with every third level, and how long one takes to come back. */
  guts: 3, back: 6, thrown: 6,
  /** Nobody gallops in a fight: this much of its extra speed is left for a while after every blow. */
  calm: 0.3, busy: 2.5,
  soak: 0.88, melee: 8, steady: 0.9,
  /** The first blow after a run hits harder. */
  run: 0.7, charge: 1.6,
  rush: { time: 0.26, speed: 430, cost: 26, damage: 20, r: 24 },
  land: { r: 34, damage: 9 },
  /** A grown one does its special move this much harder and wider, and is ready sooner. */
  grand: { power: 1.5, wide: 1.25, cool: 0.75 },
};

export interface Stable { loves: FoodId; /** While somebody sits on it, from the third level. */ perk: Perk; /** From the fifth, by pressing jump once more in the air. */ move: { name: string; about: string; cool: number }; /** What the move is called at the end. */ grand: string; /** From the eighth, always. */ late: Partial<Record<Stat, number>> }
const m = (loves: FoodId, perk: Perk, name: string, about: string, cool: number, grand: string, late: Stable['late']): Stable => ({ loves, perk, move: { name, about, cool }, grand, late });
export const STABLE: Record<MountId, Stable> = {
  snail: m('sweet', 'regrow', '牛油滑行', '肚皮滑出去，碰到的怪全部滑倒，自己回一口血', 14, '菠蘿油全餐', { regen: 15, hp: 15 }),
  goat: m('greens', 'riposte', '叮叮開路', '搖三下鈴，一圈比一圈遠，把怪推開', 13, '頭班車開路', { speed: 4 }),
  duck: m('sea', 'siphon', '雲吞跳水', '跳得高高再撲通落下，水花濺濕一大圈', 14, '全家福跳水', { magic: 8 }),
  hare: m('greens', 'stomp', '彈彈彈', '連彈三下，每下都落在怪物頭上', 13, '爆漿彈彈彈', { crit: 4 }),
  pig: m('meat', 'bloom', '掘金', '刨出十二塊金磚，往四面八方飛', 14, '豬籠入水', { luck: 15 }),
  rhino: m('greens', 'thorns', '鐵頭功', '低頭直衝，路上甚麼都頂開，石頭也照撞', 15, '銅皮鐵骨頭', { armor: 4 }),
  fox: m('shine', 'overflow', '走馬燈', '六盞燈繞著轉，轉完各自找怪', 14, '元宵走馬燈', { mana: 25 }),
  dragon: m('meat', 'ember', '酥皮噴火', '對準前面噴一口又酥又燙的火', 15, '即叫即焗噴火', { power: 5 }),
  turtle: m('greens', 'ward', '縮頭神功', '縮進殼裡打轉，打不痛，還把子彈彈走', 16, '老火縮頭神功', { hp: 25 }),
  crab: m('sea', 'execute', '避風塘大鉗', '左一鉗右一鉗，再合起來夾', 13, '蒜香大鉗', { critdmg: 15 }),
  panda: m('sweet', 'regrow', '竹昇壓麵', '一支大竹壓下來，壓扁一整排', 14, '全蛋竹昇麵', { heal: 15 }),
  bus: m('meat', 'echo', '巴士埋站', '整架巴士衝過去，兩人的技能各快三秒', 17, '通宵巴士', { cool: 5 }),
  cat: m('sea', 'spree', '財源滾滾', '天上掉下十枚大金幣，專砸怪物', 14, '橫財就手', { luck: 10, crit: 3 }),
  lion: m('greens', 'rage', '醒獅一吼', '吼到附近的怪全部呆住，大招多一格', 16, '採青大吉', { haste: 5 }),
  goose: m('meat', 'trail', '鳳凰展翅', '火焰翅膀往兩邊掃開，兩人回血', 16, '脆皮鳳凰', { power: 4, heal: 8 }),
  deer: m('shine', 'starfall', '流星角', '角上的星星一顆一顆飛出去追怪', 15, '滿天星斗', { magic: 8, critdmg: 10 }),
  loong: m('sea', 'static', '騰雲駕霧', '升上雲端，六道雷跟著你找怪，落地再下一場回魔的雨', 16, '鴛鴦腸騰雲', { magic: 6, cool: 3 }),
  tabby: m('meat', 'stomp', '連環落閘', '前面三道鐵閘一道接一道落下，砸中就暈', 15, '全街落閘', { power: 5, critdmg: 10 }),
  robin: m('greens', 'medic', '放天燈', '十盞天燈升上去再找怪，兩個人同時回血', 16, '萬盞天燈', { heal: 15, mana: 15 }),
  mill: m('sweet', 'aegis', '石磨大轉', '把附近的怪吸過來慢慢磨，磨完人人一層護盾', 17, '三千轉石磨', { armor: 4, hp: 20 }),
  unicorn: m('shine', 'wave', '踏星步', '踏著星星衝一段路，八個腳印順序爆開', 15, '百步踏星', { power: 5, magic: 5 }),
  cart: m('sea', 'spree', '水浸成條街', '打翻一鍋滾水，前面一大片都滑倒', 14, '打翻兩鍋', { luck: 8, haste: 3 }),
};

export const levelOf = (xp: number) => { let n = 1; while (n < RAISE.max && xp >= RAISE.steps[n]) n++; return n; };
