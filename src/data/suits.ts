// What an outfit does besides looking good: a small bonus and one trick of its own.
import type { Stat } from '../sim/types';
import type { SkinId } from './joy';
import type { Spur } from './spoils';

export interface Suit { gives: Partial<Record<Stat, number>>; on: Spur; /** How many times that has to happen. */ n: number; /** Seconds before it can happen again. */ cool: number; move: string; text: string; colour: number }
const s = (gives: Suit['gives'], on: Spur, n: number, cool: number, colour: number, move: string, text: string): Suit => ({ gives, on, n, cool, colour, move, text });
export const SUITS: Record<SkinId, Suit> = {
  plain: s({}, 'kill', 8, 3, 0xd8f0a0, '腳踏實地', '每打倒八隻怪，回復一點生命和一半體力'),
  bunny: s({ speed: 3 }, 'jump', 2, 3, 0xffc8dc, '跌咗個球', '每跳兩次，落地時掉下一球雪糕，把附近的怪凍住'),
  bubble: s({ mana: 15 }, 'skill', 2, 2, 0x8a5a3c, '噴珍珠', '每用兩次技能，吸管噴出八顆會轉彎的珍珠'),
  egg: s({ heal: 10 }, 'hurt', 1, 8, 0xffd24a, '流心', '受傷時流出一灘熱蛋漿：怪踩到會燙傷，自己人站著會回血'),
  shrimp: s({ armor: 3 }, 'dodge', 3, 4, 0xffe8e8, '十三道摺', '每閃避三次，水晶皮包住身體，擋下一成生命的傷害'),
  lion: s({ power: 3 }, 'kill', 4, 4, 0xff4a3a, '點睛', '每打倒四隻怪，一串炮仗從腳邊一路炸過去'),
  neon: s({ crit: 4 }, 'crit', 5, 3, 0xff4ac8, '著燈', '每五次爆擊，招牌全亮：一道光管在五隻怪之間跳來跳去'),
  cake: s({ luck: 10 }, 'ult', 1, 8, 0xffb8d8, '許願吹蠟燭', '放大招時插下五根蠟燭，熄滅時爆開，兩個人都補一口血'),
  flame: s({ magic: 4 }, 'hit', 14, 4, 0xff7a3a, '打嗝', '每打中十四下，打一個帶火的嗝，燒著前面一大片'),
  peacock: s({ critdmg: 10 }, 'skill', 4, 4, 0x1fb89a, '開屏', '每用四次技能，九根羽毛呈扇形射出去，穿過所有怪'),
  moon: s({ magic: 5, speed: 2 }, 'crit', 9, 3, 0xc8d4ff, '九條尾', '每九次爆擊，九條尾巴化成狐火，各自去找一隻怪'),
  galaxy: s({ cool: 4, luck: 5 }, 'beat', 1, 6, 0xb08aff, '許願太遲', '打架時每六秒，有一顆流星掉在最近的怪頭上'),
  steamer: s({ magic: 5, mana: 10 }, 'skill', 3, 3, 0x9af0d0, '揭蓋', '每用三次技能，揭開蒸籠：四道雷沿著一條直線劈下去'),
  shutter: s({ power: 4, armor: 2 }, 'hit', 16, 4, 0xe8ecf4, '落閘放狗', '每打中十六下，頭頂落一道鐵閘，把附近的怪砸暈'),
  lantern: s({ heal: 12, magic: 2 }, 'kill', 5, 4, 0xff5a3a, '添丁', '每打倒五隻怪，掛起三盞燈籠，燈籠自己去找怪，兩個人回一點血'),
  well: s({ hp: 25, armor: 2 }, 'hurt', 2, 7, 0x6ac0c8, '打水', '每受傷兩次，井水噴出來，推開所有怪，再給你一層護盾'),
  jade: s({ power: 3, magic: 3, luck: 5 }, 'dodge', 2, 3, 0xffe08a, '步步生蓮', '每閃避兩次，走過的地方開出五朵星花，逐朵爆開'),
  hawker: s({ speed: 4, luck: 8 }, 'jump', 3, 4, 0xffb04a, '走呀！', '每跳三次，車仔從後面衝出來，一路撞過去，掉下精華'),
  weather: s({ area: 6 }, 'beat', 1, 7, 0x6ac0ff, '天氣報告', '打架時每七秒換一種天氣：太陽曬、下大雨、打雷，輪流來'),
  arcade: s({ critdmg: 12 }, 'crit', 7, 4, 0xa06aff, '入錢', '每七次爆擊，一隻夾子從天上落下，夾走血最少的怪'),
};
