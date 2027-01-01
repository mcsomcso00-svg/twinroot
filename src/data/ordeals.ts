// What turns a boss into a fight of its own: one move only it has, parts that break, a bar that makes it fall over,
// passives that depend on the difficulty, and a different way of fighting every time it is met again.
import type { BossId } from '../sim/types';
import type { MoveName } from './bosses';

/** The one move that belongs to a boss alone. The moves are in sim/signatures.ts. */
export const SIGN: Record<BossId, { name: string; text: string }> = {
  mire: { name: '生吞', text: '跑出牠的嘴前面。被吞了就狂按攻擊，同伴打牠也能救人' },
  bloom: { name: '百瞳凝視', text: '轉過身，別看她。閉眼的那一刻誰還面向她就遭殃' },
  stump: { name: '拔根翻地', text: '先貼到牠身邊，翻完地馬上跑遠' },
  crown: { name: '心跳', text: '噗通、噗通：照著心跳的節奏跳' },
  worm: { name: '千足收網', text: '牠繞著圈越收越窄，趁早從缺口鑽出去' },
  sun: { name: '日晷', text: '跟著那塊影子走，它一直在轉' },
  moon: { name: '月相', text: '先看清楚順序，等一下會照樣打一遍' },
  forge: { name: '燙手王冠', text: '戴著王冠貼到牠身邊，讓牠自己炸。兩個人可以互相傳' },
  spider: { name: '穿針引線', text: '線按照穿過去的順序收緊，走到已經收完的那邊' },
  kraken: { name: '大漩渦', text: '水把你捲著轉，翻滾或跳起來躲開觸手' },
  hare: { name: '咚、咚、噠', text: '搗兩下就走開兩次，第三下跳起來' },
  nameless: { name: '照單全收', text: '停手！你打牠幾下，牠等一下就還幾顆' },
  tick: { name: '倒帶', text: '你會被拉回現在站的地方，那裡等一下會炸' },
  neon: { name: '老虎機', text: '雨是壞事，星是彈幕，心替你補血，七會讓牠頭暈' },
  red: { name: '紅中', text: '站進「中」字的格子裡，別踩到筆畫' },
  green: { name: '收數', text: '趕快把地上的金幣全部踩掉，沒踩的會爆' },
  white: { name: '抹白', text: '等第一下抹過去，再踏進已經抹過的地方' },
  triad: { name: '聽牌', text: '中就跳，發就跑遠，白就貼近。照喊的順序來' },
  azure: { name: '穿堂過戶', text: '牠飛過的地方過一陣子才噴蒸氣，跟著尾巴後面走' },
  tiger: { name: '拉閘', text: '閘門一格一格落下，趕快鑽進沒有落閘的那一格' },
  scarlet: { name: '左右拍翼', text: '看牠亮起哪一邊的翅膀，走到另一邊去' },
  deep: { name: '龜蛇合擊', text: '兩邊的浪在中間碰頭，站在中線只要跳一次' },
  qilin: { name: '步步生蓮', text: '腳印會開花，開花會爆。不要停，也不要走回頭路' },
  rover: { name: '走鬼啊！', text: '看清楚車頭對著哪裡。撞完最後一次牠會翻車' },
};

/** The front and the back of a boss. Whoever hits one side long enough breaks something off. */
export interface BodyPart { name: string; text: string; /** Moves it cannot do any more. */ stops: MoveName[]; /** How much slower it gets. */ slow?: number }
export const BODY_PARTS: Record<BossId, [BodyPart, BodyPart]> = {
  mire: [{ name: '大嘴', text: '不能再吐泡泡', stops: ['fan', 'burst'] }, { name: '黏尾', text: '跳不快了', stops: ['eggs'], slow: 0.25 }],
  bloom: [{ name: '花瓣', text: '不能再撒花瓣', stops: ['fan', 'spiral', 'burst'] }, { name: '主根', text: '根鬚縮回去了', stops: ['cage', 'totems', 'fence'] }],
  stump: [{ name: '木拳', text: '搥不了地', stops: ['pound', 'charge'] }, { name: '樹冠', text: '沒有東西可以丟了', stops: ['rain', 'drop'] }],
  crown: [{ name: '權杖', text: '光束斷了', stops: ['sweep', 'mix'] }, { name: '披風', text: '不能再換位', stops: ['swap', 'clones'] }],
  worm: [{ name: '大顎', text: '不能再衝撞', stops: ['charge', 'pull'] }, { name: '尾節', text: '鑽不進沙裡', stops: ['burrow'] }],
  sun: [{ name: '日盾', text: '不能再衝撞', stops: ['charge', 'sweep'] }, { name: '光輪', text: '光沒有那麼刺眼了', stops: ['star', 'spiral'] }],
  moon: [{ name: '月杖', text: '彈幕變少了', stops: ['curl', 'spiral', 'seek'] }, { name: '月紗', text: '不能再瞬移', stops: ['blink', 'clones'] }],
  forge: [{ name: '鐵鎚', text: '搥不了地', stops: ['pound', 'hop'] }, { name: '煙囪', text: '噴不出火', stops: ['chase', 'grid', 'rain'] }],
  spider: [{ name: '毒牙', text: '不能再撲人', stops: ['hop', 'charge', 'dive'] }, { name: '絲囊', text: '織不出網', stops: ['fence', 'cage', 'eggs'] }],
  kraken: [{ name: '鐵喙', text: '吸不了水', stops: ['pull', 'feast'] }, { name: '墨囊', text: '噴不出墨', stops: ['gloom', 'arms'] }],
  hare: [{ name: '杵', text: '搗不了地', stops: ['pound', 'hop', 'comet'] }, { name: '長耳', text: '不能再瞬移', stops: ['blink', 'clones', 'dive'] }],
  nameless: [{ name: '面具', text: '學不了別人的招', stops: ['echo', 'sweep'] }, { name: '殘翼', text: '不能再瞬移', stops: ['blink', 'dive', 'swap'] }],
  tick: [{ name: '指針', text: '指針停了', stops: ['hands', 'sweep'] }, { name: '發條', text: '倒不回去了', stops: ['rewind', 'stop'] }],
  neon: [{ name: '招牌', text: '燈滅了一半', stops: ['sweep', 'bounce', 'star'] }, { name: '夢袋', text: '鏡子碎了', stops: ['mirror', 'swap', 'gloom'] }],
  red: [{ name: '紅角', text: '不能再衝撞', stops: ['charge'] }, { name: '赤翼', text: '飛不起來', stops: ['dive', 'hop'] }],
  green: [{ name: '金牙', text: '吐不出錢', stops: ['comet', 'bounce'] }, { name: '錢袋', text: '叫不到人', stops: ['army', 'summon', 'drop'] }],
  white: [{ name: '牌面', text: '鏡子碎了', stops: ['mirror', 'board'] }, { name: '牌底', text: '不能再瞬移', stops: ['blink', 'swap'] }],
  azure: [{ name: '龍鬚', text: '捲不起蒸氣', stops: ['curl', 'seek', 'rain'] }, { name: '蒸籠', text: '沒有籠可以丟了', stops: ['comet', 'walls', 'march'] }],
  tiger: [{ name: '虎牙', text: '不能再撲人', stops: ['charge', 'blink'] }, { name: '閘鏈', text: '閘門拉不下來', stops: ['grid', 'fence', 'walls', 'close'] }],
  scarlet: [{ name: '鳥喙', text: '不敢俯衝了', stops: ['dive', 'swap'] }, { name: '燈籠尾', text: '燈滅了一半', stops: ['spiral', 'chase', 'march', 'seek'] }],
  deep: [{ name: '龜頭', text: '不能再坐下來', stops: ['pound', 'hop', 'pull'] }, { name: '蛇尾', text: '蛇躲回井裡', stops: ['arms', 'cage', 'tether'] }],
  qilin: [{ name: '獨角', text: '不能再衝撞', stops: ['charge', 'star'] }, { name: '金尾', text: '撒不出東西', stops: ['bounce', 'discs', 'march'] }],
  rover: [{ name: '車頭', text: '車子歪了', stops: ['charge', 'bounce'] }, { name: '貨架', text: '沒有貨了', stops: ['drop', 'mines', 'eggs', 'comet'] }],
  triad: [{ name: '三隻角', text: '不能再衝撞', stops: ['charge', 'pound', 'hop'] }, { name: '牌背', text: '拆不開了', stops: ['split', 'dive'] }],
};
export const PART = { /** Share of the bar that has to be taken from one side. */ share: 0.13, open: 2.2 };
/** Every hit fills this bar. When it is full the boss falls over, and the next time it takes longer. */
export const POISE = { share: 0.12, more: 1.32, heavy: 1.4, weak: 1.5, hammer: 1.5, dodge: 5, open: 4.5, fade: 2.5 };

export type PassiveId = 'ward' | 'plate' | 'finish' | 'copy' | 'debt' | 'cap' | 'rest' | 'echo' | 'link' | 'alone' | 'night';
export const PASSIVES: Record<PassiveId, { name: string; text: string; /** Only for two players. */ two?: boolean }> = {
  ward: { name: '輪轉結界', text: '每 20 秒換一種：那一系的傷害少三成，換武器打' },
  plate: { name: '再生甲', text: '護甲打碎 15 秒後會長回來' },
  finish: { name: '落井下石', text: '你的血少於四成時，牠打你更痛' },
  copy: { name: '記招', text: '同一招技能連用三次會被牠彈回來' },
  debt: { name: '追命印', text: '地上出現你的印，五秒內踩上去，不然扣血' },
  cap: { name: '厚皮', text: '一下打太痛會被擋掉一部分，多打幾下才划算' },
  rest: { name: '喘息', text: '六秒沒有被打中就開始回血' },
  echo: { name: '殘響', text: '你每打中十二下，腳下會炸一次' },
  link: { name: '同心鎖', text: '一個人連打太多下就打不動，要輪流打', two: true },
  alone: { name: '落單', text: '兩個人離太遠，受傷多兩成半', two: true },
  night: { name: '收魂', text: '有人倒下，牠就回一大口血', two: true },
};
export const PASSIVE = {
  ward: { every: 20, share: 0.7 }, plate: { share: 0.035, back: 15 }, finish: { below: 0.4, more: 1.3 }, copy: 3,
  debt: { every: 15, time: 5, r: 17, share: 0.14 }, cap: 0.022, rest: { wait: 6, share: 0.007 }, echo: 12,
  link: { hits: 14, share: 0.6 }, alone: { far: 215, more: 1.25 }, night: 0.06,
};

export type StyleId = 'borrow' | 'noose' | 'chain' | 'guests' | 'tempo' | 'wind' | 'flip' | 'horde';
/** How a boss fights when it is met again. Eight fights in a row are all different. */
export const STYLES: Record<StyleId, { name: string; text: string }> = {
  borrow: { name: '偷師', text: '牠學了另一隻 Boss 的招式和絕技' },
  noose: { name: '收圈', text: '安全的地方越來越小，打進下一階段才會變回來' },
  chain: { name: '連招', text: '一招打完馬上接第二招，別急著上前' },
  guests: { name: '請幫手', text: '每個階段都有另一隻 Boss 的分身來幫忙' },
  tempo: { name: '忽快忽慢', text: '發瘋一陣子，然後累得喘氣，等牠累了再打' },
  wind: { name: '逆風局', text: '整場都有風，方向一直變' },
  flip: { name: '倒著打', text: '一開場就用最後階段的招式' },
  horde: { name: '人海戰', text: '小頭目帶著手下一波一波來' },
};
const STYLE_IDS = Object.keys(STYLES) as StyleId[];

/** Names for whoever leads the first wave of a root. */
export const CAPTAINS = ['小隊長・早更', '大佬・阿炳', '保安・冇得入', '管工・趕收工', '組長・開會先', '代更・唔關我事', '師兄・教你做人', '阿頭・今日唔開心', '隊長・爭咗我錢', '老鬼・食鹽多過你'];

const hash = (text: string) => { let n = 7; for (const c of text) n = (n * 31 + c.charCodeAt(0)) % 100003; return n; };
/** The same number of wins always gives the same way of fighting, so it can be shown before. */
export const styleOf = (key: string, wins: number): StyleId | null => (wins < 1 ? null : STYLE_IDS[(hash(key) + (wins - 1) * 3) % STYLE_IDS.length]);
/** One more for every step of the difficulty, and one that only matters for two. */
export function passivesOf(key: string, count: number, two: boolean): PassiveId[] {
  if (count < 1) return [];
  let n = hash(key);
  const next = (m: number) => { n = (n * 48271 + 11) % 100003; return n % m; };
  const all = Object.keys(PASSIVES) as PassiveId[];
  const pool = all.filter((id) => !PASSIVES[id].two);
  const mine = Array.from({ length: Math.min(count, pool.length) }, () => pool.splice(next(pool.length), 1)[0]);
  const both = all.filter((id) => PASSIVES[id].two);
  return two ? [...mine, both[next(both.length)]] : mine;
}
