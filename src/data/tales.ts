// Stories that lead across several lands, each with a sacred beast at its end, and somebody who is never in the same place twice.
import type { Stat } from '../sim/types';
import { BEAST_IDS, type BeastId } from './bosses';
import type { FoodId } from './stable';

/** What has to be done in a chapter. */
export type ChapterKind = 'shade' | 'lever' | 'catch' | 'guard' | 'feed' | 'riddle' | 'push' | 'duel';
export interface Chapter { land: number; kind: ChapterKind; name: string; /** Where to look, for the journal. */ hint: string; /** What people say once it is over. */ done: string; food?: FoodId }
export interface Tale { /** The land that has to be reached before anybody talks about it. */ from: number; /** All the others have to be over. */ last?: true; name: string; rumour: string; chapters: [Chapter, Chapter, Chapter]; colour: number }

const c = (land: number, kind: ChapterKind, name: string, hint: string, done: string, food?: FoodId): Chapter => ({ land, kind, name, hint, done, ...(food ? { food } : {}) });
export const TALES: Record<BeastId, Tale> = {
  azure: {
    from: 2, name: '蒸籠裡的青龍', rumour: '草地那邊有朵雲走得很慢，還有點心味', colour: 0x4ac8a0,
    chapters: [
      c(0, 'shade', '跟著一朵雲', '回到草地，找那朵貼著地面走的雲。踩住它的影子，別跟丟', '雲散開了，掉下一張點心紙，上面寫著：樹頂開蒸'),
      c(1, 'lever', '樹頂的蒸爐', '樹上有兩個蒸氣閥，要同時扭開。一個人去，石像會幫手', '蒸氣沿著樹幹流走了，流進水裡'),
      c(2, 'duel', '開籠', '海底有個蒸籠浮不起來，因為裡面那位還沒睡醒', '青龍伸了一個三百年的懶腰，決定跟你們走走'),
    ],
  },
  tiger: {
    from: 3, name: '收舖的白虎', rumour: '有隻白色的小貓在草地偷走了整條街的鎖匙', colour: 0xe8ecf4,
    chapters: [
      c(0, 'catch', '偷鎖匙的小貓', '草地有隻白色小貓跑來跑去。翻滾撲過去，捉牠三次', '小貓放下鎖匙，鎖匙上刻著：沙漠分店'),
      c(3, 'guard', '沙漠分店', '沙漠裡的舖頭捲閘壞了，替小貓守住牠的被窩', '小貓睡著前說：阿媽在月亮那邊收舖'),
      c(4, 'duel', '十點收舖', '月亮上有一間舖頭亮著燈，牠正準備拉閘', '白虎看了看錶，說：今日破例，通宵'),
    ],
  },
  scarlet: {
    from: 4, name: '等人的朱雀', rumour: '樹林裡有盞燈籠亮了三年，說在等一個搭錯車的人', colour: 0xff5a3a,
    chapters: [
      c(1, 'feed', '燈籠的晚餐', '樹上那盞燈籠很餓。帶六份芥蘭仔給它，樹上的怪物會掉', '燈籠吃飽了，吐出一張燈謎：去問太陽', 'greens'),
      c(3, 'riddle', '太陽出的燈謎', '沙漠裡有人出燈謎。看清楚題目，站到答案上面', '最後一題的謎底是一座火山'),
      c(5, 'duel', '元宵', '火山口掛滿了燈籠。掛燈籠的那位等得很不耐煩', '朱雀終於等到有人來，雖然不是那一個'),
    ],
  },
  deep: {
    from: 5, name: '背著井的玄武', rumour: '海底有塊井蓋自己在移動，井卻不見了', colour: 0x5a9ab0,
    chapters: [
      c(2, 'push', '會走的井蓋', '海底有塊圓圓的井蓋。推著它，一路滾回井口的印子上', '井蓋合上之後，印子裡傳出一把聲：月亮那邊漏水'),
      c(4, 'lever', '月亮的水喉', '月亮上兩個水閥要一齊關。小心，關的時候會有東西爬出來', '水停了。有人在很黑的地方說多謝，說了很久才說完'),
      c(6, 'duel', '深井', '黑暗裡有一口井，井下面有四隻腳', '玄武慢慢地點了點頭，到明天應該點得完'),
    ],
  },
  qilin: {
    from: 8, last: true, name: '踏星的麒麟', rumour: '四位朋友都說認識一位從來不踩草的朋友', colour: 0xffd86a,
    chapters: [
      c(7, 'riddle', '時鐘的考試', '時間之地有人要考你。他說答得出才配知道下一題', '考官替你蓋了印，印上有一隻角'),
      c(8, 'catch', '偷走的星星', '夢裡有顆星星自己長了腳。捉住它三次，它就肯認路', '星星飛回天上，飛得很慢，像在等你跟上'),
      c(9, 'duel', '踏星', '星空深處，牠第一次踩在地上，為了見你', '麒麟向你行了一個禮。你記得要回禮'),
    ],
  },
};
export { BEAST_IDS, type BeastId };
/** The chapters that take place in a land, always in the same order. */
export const chaptersIn = (land: number) => BEAST_IDS.flatMap((id) => TALES[id].chapters.flatMap((chapter, n) => (chapter.land === land ? [{ id, n, chapter }] : [])));

/** How to do each of them. Shown where it starts and in the journal. */
export const CHAPTER_HOW: Record<ChapterKind, string> = {
  shade: '走在雲的影子裡，直到它滿意為止',
  lever: '兩個閥都要有人踩住。只有一個人時，站一下，石像就會替你站著',
  catch: '牠跑得快但容易喘，趁牠停下來時翻滾撲過去',
  guard: '不要讓怪物靠近被窩，撐到天亮',
  feed: '按使用鍵，一份一份放進去',
  riddle: '時間到之前站到正確的答案上面，答對三題',
  push: '貼著它走，把它推到發光的印子上',
  duel: '準備好再開始，牠不會留手',
};

export const TALE = {
  /** How close somebody has to be to start, and how far everybody may wander off before it ends. */
  reach: 44, away: 430, ring: 232,
  shade: { r: 48, need: 15, speed: 74, lose: 0.5, foes: 5.5 },
  lever: { apart: 92, r: 26, need: 9, copy: 1, stays: 7, every: 6.5 },
  catch: { need: 3, speed: 112, faster: 9, sees: 125, run: 4.2, rest: 1.3, r: 19 },
  guard: { time: 42, hp: 100, bite: 3.2, near: 44, every: 8.5 },
  feed: { need: 6 },
  riddle: { need: 3, think: 13, show: 2.4, apart: 92, r: 36 },
  push: { far: 190, r: 20, need: 17, speed: 0.72, every: 9 },
  /** Levels above the land for the first time, and for everything that comes along during a chapter. */
  levels: 2,
};

/** One question, the right answer first. */
export const RIDDLES: [string, string, string, string][] = [
  ['甚麼東西越洗越髒？', '水', '手', '人情'],
  ['甚麼門永遠關不上？', '足球龍門', '升降機門', '後門'],
  ['甚麼路不能走？', '電路', '山路', '回頭路'],
  ['甚麼雞沒有翼？', '田雞', '燒雞', '落湯雞'],
  ['巴士上誰從來不用買票？', '司機', '小孩', '睡著的人'],
  ['甚麼帽不能戴？', '螺絲帽', '草帽', '高帽'],
  ['一斤棉花和一斤鐵，哪一樣重？', '一樣重', '鐵', '棉花'],
  ['甚麼東西打破了大家才高興？', '紀錄', '飯碗', '悶局'],
  ['甚麼水永遠用不完？', '淚水', '薪水', '口水'],
  ['甚麼蛋不能吃？', '考試的鴨蛋', '皮蛋', '鹹蛋'],
  ['甚麼時候四減一等於五？', '四角枱鋸掉一角', '算錯數', '打麻雀'],
  ['甚麼東西有頭沒有腳？', '磚頭', '魚', '老闆'],
  ['你的東西，別人用得比你多，是甚麼？', '你的名字', '你的錢包', '你的充電器'],
  ['甚麼東西往上升就不會跌下來？', '年齡', '樓價', '風箏'],
  ['甚麼人一年只上一天班？', '聖誕老人', '老闆', '你同事'],
  ['甚麼麵不能吃？', '地面', '杯麵', '公仔麵'],
  ['甚麼東西明明是你的，你卻要給別人看才有用？', '車票', '鏡子', '日記'],
  ['甚麼河從來沒有水？', '銀河', '內河', '護城河'],
];
/** What somebody hears after a wrong answer. */
export const WRONG = ['答錯！罰你見一見朋友', '差一點點，差了一個腦', '錯。不過很有想像力', '這題連石頭都答對了'];

// ---- what the beasts do for whoever has won them over ----

export interface Patron { name: string; text: string; gives: Partial<Record<Stat, number>> }
/** One of them comes along. It adds a little all the time, and joins in with every ultimate. */
export const PATRONS: Record<BeastId, Patron> = {
  azure: { name: '龍行雨', text: '放大招時青龍從天上穿過全場，沿路下雨，再把雷引下來', gives: { mana: 20, magic: 4 } },
  tiger: { name: '猛虎落閘', text: '放大招時白虎連撲三次，每撲一次落下一道鐵閘，把怪砸暈', gives: { power: 5, crit: 3 } },
  scarlet: { name: '萬家燈火', text: '放大招時朱雀展翅，十二盞燈籠飛出去，兩個人回血，倒下的隊友會站起來', gives: { heal: 15, magic: 3 } },
  deep: { name: '不動如山', text: '放大招時玄武坐下來，三圈水浪推開所有怪，兩個人得到一層厚護盾', gives: { armor: 5, hp: 25 } },
  qilin: { name: '百福臨門', text: '放大招時麒麟踏著星星走一圈，腳印全部爆開，技能立即可以再用，大招退回三成', gives: { power: 4, magic: 4, luck: 12, cool: 3 } },
};

// ---- the one with the cart ----

export const ROVER = {
  /** The land that has to be reached first, how long he stays, and how many times he skips after a beating. */
  from: 1, stay: 480, skip: 1, reach: 46, hears: 900, less: 3,
};
/** What he says to whoever he sees again, by how often he has been beaten. The last ones take turns. */
export const GRUDGES: string[][] = [
  ['幫襯下啦，第一次光顧免費捱打。', '生面口喎，你哋邊區㗎？'],
  ['又係你！上次嗰鑊魚蛋你仲未找數！', '我認得你對鞋，上次就係佢踩爛我架車。'],
  ['兩次喇，我張單越寫越長。', '我同保險公司講起你，佢哋即刻收線。'],
  ['三次。我已經將你張相貼咗喺車頭。', '我架新車嘅轆，係用你打爛嗰架砌返嘅。'],
  ['唔使介紹，全條街都識你。', '我而家見到你，個胃會自己痛。'],
  ['你係咪跟蹤我？定係我條命真係咁差？', '我轉咗三次檔口，改咗兩次名，你都搵到！'],
  ['不如你入股啦，打輸嗰份算你。', '我個女問我你係咪我哋親戚，成日見。', '今次我有準備：帶咗兩個鑊。', '我發夢都夢見你，嗰晚冇瞓過。', '打完呢場，食返餐飯，你請。'],
];
/** To the one of two who finished him last time. */
export const FINGER = '就係你！上次最尾嗰下就係你打嘅！';
