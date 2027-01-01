// What only a boss can leave behind, and the gems that go into any gear.
import type { BossId, Stat } from '../sim/types';

/** When a keepsake stirs. */
export type Spur = 'hit' | 'crit' | 'kill' | 'skill' | 'dodge' | 'jump' | 'hurt' | 'ult' | 'beat';
export interface Keepsake { slot: 'relic' | 'charm' | 'ring'; name: string; about: string; stats: Partial<Record<Stat, number>>; on: Spur; /** How many times that has to happen. */ n: number; /** Seconds before it can stir again. */ cool: number; move: string; text: string }
const k = (slot: Keepsake['slot'], name: string, about: string, stats: Keepsake['stats'], on: Spur, n: number, cool: number, move: string, text: string): Keepsake => ({ slot, name, about, stats, on, n, cool, move, text });
/** One from every boss, with a small version of its own move inside. */
export const KEEPSAKES: Record<BossId, Keepsake> = {
  mire: k('relic', '無底胃袋', '放甚麼進去都不見，連收據都找不回來', { hp: 16, leech: 1 }, 'kill', 5, 4, '生吞', '打倒五隻怪之後，把附近的怪吸過來咬一大口，自己回血'),
  bloom: k('charm', '不闔的眼', '晚上記得反過來放', { crit: 5 }, 'crit', 6, 5, '凝視', '每六次爆擊，瞪一眼：附近的怪全部呆住受傷'),
  stump: k('charm', '千年樹根', '年輪多到數不完', { armor: 4, hp: 8 }, 'jump', 1, 4, '翻地', '跳起來落地時，往前面翻開三段土地'),
  crown: k('relic', '還在跳的心', '放在耳邊，你會想開始跑步', { hp: 20 }, 'beat', 1, 5, '心跳', '打架時每五秒跳一下，震傷一圈，體力回三成'),
  worm: k('ring', '百節指環', '一節一節扣上去，要扣半小時', { haste: 4 }, 'dodge', 2, 4, '收網', '每閃避兩次，一圈土刺往你剛才站的地方收緊'),
  sun: k('relic', '不落的日晷', '陰天也有影子', { power: 6 }, 'skill', 3, 4, '正午', '每用三次技能，一道日光繞著你掃一圈'),
  moon: k('ring', '缺月戒', '每個月有兩天看起來是圓的', { magic: 6, crit: 2 }, 'crit', 4, 2.5, '月相', '每四次爆擊，三片彎月飛出去找怪'),
  forge: k('charm', '燙手山芋', '大家都想快點傳給別人', { power: 4, critdmg: 6 }, 'hurt', 1, 7, '傳給你', '受傷時塞一顆炸彈給最近的怪，兩秒後爆開'),
  nameless: k('relic', '無字名牌', '每個人看到的名字都不同', { power: 4, magic: 4 }, 'hurt', 1, 6, '照單全收', '受傷時還牠十顆會追人的彈'),
  spider: k('ring', '頂針', '縫過一百件嫁衣', { critdmg: 12 }, 'hit', 12, 4, '穿針引線', '每打中十二下，用線串起五隻怪，一拉就撞成一團'),
  kraken: k('charm', '墨囊吊墜', '寫信永遠不缺墨', { mana: 18, regen: 8 }, 'dodge', 1, 6, '噴墨', '閃避時留下一灘墨，踩到的怪走不動，還會被觸手拍'),
  hare: k('charm', '半支搗藥杵', '另一半還在月亮上', { haste: 4, speed: 2 }, 'hit', 10, 3, '咚、咚、噠', '每打中十下，杵在怪頭上搗三下，第三下最重'),
  tick: k('ring', '慢三分鐘的錶', '遲到的人都說是它的錯', { cool: 7 }, 'skill', 5, 5, '倒帶', '每用五次技能，其他技能快三秒，血和魔力倒回一點'),
  neon: k('relic', '拉桿', '拉一下不會怎樣的', { luck: 16, crit: 3 }, 'kill', 6, 4, '再來一次', '打倒六隻怪就轉一次：補血、彈幕、雷雨、全場暈倒，抽一樣'),
  red: k('ring', '紅中扳指', '戴上它的人從來不讓牌', { power: 5, crit: 3 }, 'crit', 5, 3, '中', '每五次爆擊，在怪身上劈出一個「中」字'),
  green: k('charm', '發財算盤', '打一下響十下', { luck: 22 }, 'kill', 3, 2, '收數', '每打倒三隻怪，五枚金幣飛出去追數，還多拿兩點精華'),
  white: k('relic', '白板護心鏡', '照出來甚麼都沒有', { armor: 5, mana: 10 }, 'hurt', 2, 6, '抹白', '每受傷兩次，抹掉身邊所有子彈，再補一層護盾'),
  azure: k('charm', '蒸籠蓋', '掀開的時候眼鏡會起霧', { mana: 12, cool: 4 }, 'skill', 4, 5, '出籠', '每用四次技能，一條小青龍穿過前面整排怪，沿路噴蒸氣'),
  tiger: k('charm', '捲閘鎖匙', '開得了整條街，唯獨開不了自己屋企', { power: 5, haste: 3 }, 'hit', 16, 4, '落閘', '每打中十六下，三道鐵閘在怪身上砸下來，砸暈牠們'),
  scarlet: k('relic', '未熄的燈籠', '風越大，它越亮', { magic: 6, heal: 10 }, 'hurt', 2, 7, '重燃', '每受傷兩次，爆開一圈火，再補回剛才失去的一部分血'),
  deep: k('ring', '井底銅錢', '許過的願都還在裡面，沒有一個實現', { armor: 5, hp: 12 }, 'hurt', 1, 6, '回音', '受傷時兩邊各推出一圈水浪，把怪推開並弄濕'),
  qilin: k('relic', '玉書殘頁', '上面寫著你的名字，寫錯了一個字', { power: 5, magic: 5, luck: 10 }, 'jump', 3, 3, '生蓮', '每跳三次，落地時腳邊開出六朵星蓮，一朵一朵爆開'),
  rover: k('relic', '走鬼布袋', '一拉繩，全副身家就收好了', { speed: 3, luck: 14 }, 'kill', 5, 4, '大平賣', '每打倒五隻怪，布袋掉出魚蛋、熱油和釘子，滾去撞怪'),
  triad: k('ring', '槓上開花', '三隻角磨成的，還有點溫', { power: 6, magic: 6 }, 'ult', 1, 8, '聽牌', '放大招時，中、發、白三條龍跟著各砸一下，大招退回兩成'),
};
export const SPOIL = {
  /** The chance after a boss, more with every part that was broken and every time it has been beaten, and how often at most it may fail. */
  chance: 0.28, part: 0.14, again: 0.06, sure: 3,
  gem: { named: 0.14, chest: 0.3, boss: 2 },
};

export type GemId = 'ruby' | 'sapphire' | 'emerald' | 'amber' | 'topaz' | 'diamond' | 'jade' | 'opal' | 'pearl' | 'garnet';
/** `share` of what a bonus of that kind would be on the same item. */
export const GEMS: Record<GemId, { name: string; stat: Stat; colour: string }> = {
  ruby: { name: '紅寶石', stat: 'power', colour: '#ff4a5a' },
  sapphire: { name: '藍寶石', stat: 'magic', colour: '#4a8aff' },
  emerald: { name: '翡翠', stat: 'hp', colour: '#3ad07a' },
  amber: { name: '琥珀', stat: 'armor', colour: '#ffa03a' },
  topaz: { name: '黃玉', stat: 'crit', colour: '#ffe04a' },
  diamond: { name: '金剛石', stat: 'critdmg', colour: '#e8f8ff' },
  jade: { name: '和田玉', stat: 'haste', colour: '#a8f0c8' },
  opal: { name: '貓眼石', stat: 'cool', colour: '#c88aff' },
  pearl: { name: '珍珠', stat: 'mana', colour: '#ffd8ec' },
  garnet: { name: '石榴石', stat: 'leech', colour: '#b82a5a' },
};
export const GEM_IDS = Object.keys(GEMS) as GemId[];
export const GEM_SHARE = 1.1;
/** How many gems fit, by rarity. */
export const SOCKETS = [0, 1, 1, 2, 2];
/** What it costs to change one bonus. It gets dearer every time on the same item. */
export const rerollCost = (rarity: number, level: number, rolls: number) => Math.round((10 + rarity * 6 + level * 1.4) * (1 + 0.35 * rolls));
