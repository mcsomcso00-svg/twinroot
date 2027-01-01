// The monsters that live in one land only: what they are called and how to get the better of them.
import type { EnemyKind, WildKind } from '../sim/types';

/** Two for each land, in the order of the lands. */
export const WILD_KINDS: WildKind[] = ['mole', 'shield', 'roller', 'puppet', 'angler', 'puffer', 'scorpion', 'mirage', 'bunny', 'glass', 'turtle', 'fuse', 'stalker', 'maw', 'hour', 'dial', 'claw', 'tile', 'hole', 'saucer'];
const WILD_SET = new Set<EnemyKind>(WILD_KINDS);
/** The two of a land, and others that fit. */
export const crew = (land: number): WildKind[] => WILD_KINDS.slice((land % 10) * 2, (land % 10) * 2 + 2);
export const isWild = (kind: EnemyKind): kind is WildKind => WILD_SET.has(kind);

/** Shown the first time one is met. */
export const WILD: Record<WildKind, { name: string; hint: string }> = {
  mole: { name: '掘地鼴', hint: '土堆會追著你。停下來的那一刻，快離開那個圈。' },
  shield: { name: '鐵葉衛', hint: '正面打不進去。繞到背後，或等牠撞完。' },
  roller: { name: '滾木佬', hint: '撞到牆會彈回來，一共三次。第三次之後牠會頭暈。' },
  puppet: { name: '散架木偶', hint: '打倒了還會拼回來。趁牠散成一堆時打碎它。' },
  angler: { name: '釣人魚', hint: '魚線勾到你，就會把你拉進嘴裡。往旁邊閃。' },
  puffer: { name: '氣鼓鼓', hint: '脹起來時別靠近。洩氣之後軟綿綿，最好打。' },
  scorpion: { name: '預判蠍', hint: '牠刺的是你「將會」走到的地方。突然停下或回頭。' },
  mirage: { name: '蜃樓客', hint: '四個裡面只有一個有影子。打那一個。' },
  bunny: { name: '上天兔', hint: '跳到看不見時，看地上的影子。落地要跳過那圈波。' },
  glass: { name: '照妖鏡', hint: '正面會把子彈彈回來。用近戰，或從背後射。' },
  turtle: { name: '火山龜', hint: '縮進殼裡幾乎打不動。用冰凍住，牠就縮不回去。' },
  fuse: { name: '爆仔', hint: '點著了就會炸。把牠打飛，炸到別的怪物。' },
  stalker: { name: '木頭人', hint: '你看著牠，牠就不動。別背對牠。' },
  maw: { name: '食彈大口', hint: '牠會吞掉子彈再吐出來。吸氣時，繞到背後打。' },
  hour: { name: '遲到刀客', hint: '刀過去了，傷害才到。記住牠劃過哪三條線。' },
  dial: { name: '報時臺', hint: '長針一格一格走。跟著它後面繞圈就安全。' },
  claw: { name: '夾公仔機', hint: '夾子鎖定你後會停一下。掉下來時走開，然後打它。' },
  tile: { name: '一列骨牌', hint: '骨牌一張壓一張。往旁邊走，別往後退。' },
  hole: { name: '小黑洞', hint: '會把所有東西吸過去，連子彈也會彎。跳起來能掙脫。' },
  saucer: { name: '傳送碟', hint: '子彈進了藍色圈，會從你背後的圈出來。' },
};
