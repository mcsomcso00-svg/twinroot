// What makes the road more fun: mounts, outfits and titles. Everything here belongs to one hero.
import type { Stat } from '../sim/types';

// ---- mounts ----

export type MountId = 'snail' | 'goat' | 'duck' | 'hare' | 'pig' | 'rhino' | 'fox' | 'dragon' | 'turtle' | 'crab' | 'panda' | 'bus' | 'cat' | 'lion' | 'goose' | 'deer';
export interface Mount { name: string; about: string; power: string; /** Helps all the time, also while nobody rides. */ gives: Partial<Record<Stat, number>>; /** How much faster than walking. */ speed: number; /** How often a chest holds this one, compared with the others. Those without any are won in another way. */ weight: number; colour: string }
/** Chests hold them. Each has a gift of its own besides being fast, and a bonus for whoever has chosen it. */
export const MOUNTS: Record<MountId, Mount> = {
  snail: { name: '菠蘿包蝸牛', about: '殼是熱的，還有牛油味。別催牠。', power: '騎著時每秒回復 1.5% 生命', gives: { hp: 25 }, speed: 1.6, weight: 10, colour: '#f0b45a' },
  goat: { name: '叮叮羊', about: '脖子的鈴會響，沿路都有人讓開。', power: '怪物要很近才會發現你', gives: { crit: 4 }, speed: 1.75, weight: 10, colour: '#7ac88a' },
  duck: { name: '雲吞鴨', about: '皮薄，浮得起來。', power: '可以直接走過水、熔岩和深淵', gives: { mana: 25 }, speed: 1.7, weight: 8, colour: '#ffe07a' },
  hare: { name: '彈牙魚蛋兔', about: '咬一口會彈回來，坐上去也是。', power: '跳得又遠又久', gives: { stamina: 20 }, speed: 1.85, weight: 9, colour: '#ffd0b0' },
  pig: { name: '尋寶豬仔包', about: '鼻子很靈，尤其是對錢。', power: '地圖顯示附近的寶箱，戰利品自己飛過來', gives: { luck: 12 }, speed: 1.7, weight: 9, colour: '#ffb0b8' },
  rhino: { name: '鐵頭犀牛', about: '有路走路，沒有路也走路。', power: '直接撞開擋路的怪物，很痛', gives: { armor: 4 }, speed: 1.8, weight: 7, colour: '#9aa8c0' },
  fox: { name: '走馬燈狐', about: '尾巴是一盞燈，風吹不熄。', power: '魔力回復四倍，照亮黑暗的地方', gives: { regen: 25 }, speed: 1.9, weight: 7, colour: '#ff9a5a' },
  dragon: { name: '牛角酥小龍', about: '層數很多，脾氣也很多。', power: '最快，跑過的地方會留下火', gives: { power: 6 }, speed: 2.2, weight: 3, colour: '#e0a040' },
  turtle: { name: '龜苓膏龜', about: '苦的在外面，甜的在裡面。不加糖也可以。', power: '騎著時受到的傷害減半，被打也不會掉下來', gives: { armor: 3, hp: 15 }, speed: 1.55, weight: 9, colour: '#b07a50' },
  crab: { name: '避風塘蟹將', about: '橫著走，因為直著走太普通。', power: '兩隻蟹鉗會自己夾旁邊的怪物', gives: { critdmg: 14 }, speed: 1.75, weight: 8, colour: '#ff8a3a' },
  panda: { name: '竹昇麵熊貓', about: '一天吃十四小時，其餘時間在想吃什麼。', power: '停下來就開始吃麵，每秒回復 4% 生命和魔力', gives: { heal: 12 }, speed: 1.65, weight: 8, colour: '#e8ecf4' },
  bus: { name: '雙層巴士鯨', about: '上層請坐好。沒有路線，也沒有終點站。', power: '技能冷卻快一倍，旁邊用腳走的隊友也跟得上', gives: { cool: 5 }, speed: 1.8, weight: 7, colour: '#ff5a4a' },
  cat: { name: '招手貓', about: '牠不是在打招呼，是在叫錢過來。', power: '一邊走一邊從地上撿到精華', gives: { luck: 8, haste: 2 }, speed: 1.75, weight: 7, colour: '#ffe08a' },
  lion: { name: '採青醒獅', about: '不用餵生菜，餵了會更開心。', power: '每五秒吼一聲，把附近的怪物震開', gives: { haste: 4 }, speed: 1.85, weight: 6, colour: '#ffb02a' },
  goose: { name: '燒鵝鳳凰', about: '皮脆肉嫩，浴火重生。不要問是哪一種火。', power: '跳起來會展翅滑翔，是所有坐騎裡跳得最遠的', gives: { power: 4, speed: 2 }, speed: 1.95, weight: 4, colour: '#e0703a' },
  deer: { name: '銀河鹿', about: '角上掛著星星。那三位等人等得太久，送你們的。', power: '每一步都有星星飛出去，自己找怪物', gives: { power: 5, magic: 8, cool: 3 }, speed: 2.15, weight: 0, colour: '#9ab0ff' },
};
export const MOUNT_IDS = Object.keys(MOUNTS) as MountId[];
export const RIDE = {
  /** Seconds before getting back on after being hit. */
  shaken: 3, again: 0.4,
  heal: 0.015, mana: 4, sneak: 0.35, jump: 1.7, sniff: 1400, magnet: 3.2,
  trample: { every: 0.35, r: 24, damage: 16 }, trail: { every: 0.22, r: 17, dur: 1.8 },
  shell: 0.5, claw: { every: 0.65, r: 62, damage: 15 }, feast: 0.04, along: { r: 220, pace: 1.6 }, coin: 7, roar: { every: 5, r: 125, damage: 14 }, glide: 2.4, star: { every: 1.3, r: 250, damage: 20 },
  /** Chance that a chest holds one, that a vault does, and after how many chests without one it is certain. */
  chest: 0.07, vault: 0.25, sure: 12,
};

// ---- outfits ----

export type SkinId = 'plain' | 'bunny' | 'bubble' | 'shrimp' | 'egg' | 'lion' | 'neon' | 'cake' | 'peacock' | 'moon' | 'flame' | 'galaxy';
/** Something a hero has done, and how often. */
export type FeatId = 'kill' | 'boss' | 'chest' | 'mount' | 'fall' | 'down' | 'joke' | 'duel' | 'lost' | 'dig' | 'secret' | 'help' | 'dance' | 'buy' | 'seal' | 'clean' | 'level' | 'ride' | 'jump' | 'land';
export interface Goal { feat: FeatId; n: number }
export interface Skin { name: string; about: string; /** Free without it. */ need?: Goal; colours: [string, string] }
export const SKINS: Record<SkinId, Skin> = {
  plain: { name: '原本的樣子', about: '穿什麼就看到什麼', colours: ['#d8cfc4', '#8a7f78'] },
  bunny: { name: '雪糕兔兔', about: '雙球，一球草莓一球香草，耳朵是威化餅', colours: ['#ffc8dc', '#fff4e0'] },
  bubble: { name: '珍珠奶茶', about: '頭上的杯蓋不要戳', colours: ['#c89468', '#5a3a2c'] },
  egg: { name: '蛋撻小廚', about: '酥皮領，流心帽，趁熱穿', need: { feat: 'joke', n: 8 }, colours: ['#ffd24a', '#e0a050'] },
  shrimp: { name: '蝦餃公主袍', about: '十三道摺，一道都不能少', need: { feat: 'chest', n: 25 }, colours: ['#ffe8e8', '#ff9a8a'] },
  lion: { name: '醒獅武者', about: '眨眼、採青、上高樁，都會', need: { feat: 'boss', n: 4 }, colours: ['#e8362e', '#ffc83a'] },
  neon: { name: '霓虹夜貓', about: '招牌還亮著，貓還沒睡', need: { feat: 'kill', n: 1200 }, colours: ['#ff4ac8', '#3affe8'] },
  cake: { name: '生日蛋糕裙', about: '蠟燭吹不熄，每天都是生日', need: { feat: 'dance', n: 8 }, colours: ['#ffb8d8', '#fff0f4'] },
  flame: { name: '小火龍睡衣', about: '有尾巴，拉鍊在背後，自己拉不到', need: { feat: 'mount', n: 3 }, colours: ['#ff7a3a', '#ffe07a'] },
  peacock: { name: '孔雀華服', about: '開屏時請後退兩步', need: { feat: 'seal', n: 15 }, colours: ['#1f9a8a', '#5a5ae0'] },
  moon: { name: '九尾月狐', about: '月圓的晚上，尾巴會自己數一次', need: { feat: 'secret', n: 2 }, colours: ['#e8ecff', '#9ab0ff'] },
  galaxy: { name: '銀河禮服', about: '把七片大地的夜空縫在一起', need: { feat: 'land', n: 7 }, colours: ['#5a3ac0', '#ffd8ff'] },
};
export const SKIN_IDS = Object.keys(SKINS) as SkinId[];

// ---- titles ----

export interface Title { name: string; about: string; need: Goal; gives: Partial<Record<Stat, number>>; colour: string }
export const TITLES = {
  rookie: { name: '新來的', about: '擊倒 1 隻怪', need: { feat: 'kill', n: 1 }, gives: { luck: 3 }, colour: '#d8cfc4' },
  sweeper: { name: '清場專員', about: '擊倒 300 隻怪', need: { feat: 'kill', n: 300 }, gives: { power: 2 }, colour: '#7fd6ff' },
  buffet: { name: '任食放題', about: '擊倒 2500 隻怪', need: { feat: 'kill', n: 2500 }, gives: { power: 4, leech: 1 }, colour: '#ffc14a' },
  slayer: { name: '初出茅廬', about: '打贏 1 個 Boss', need: { feat: 'boss', n: 1 }, gives: { hp: 8 }, colour: '#7fd6ff' },
  punch: { name: '準時收工', about: '打贏 10 個 Boss', need: { feat: 'boss', n: 10 }, gives: { hp: 20, power: 2 }, colour: '#d79bff' },
  bigboss: { name: '老闆的老闆', about: '打贏 30 個 Boss', need: { feat: 'boss', n: 30 }, gives: { hp: 40, power: 4 }, colour: '#ff6a5a' },
  clean: { name: '衣服都沒皺', about: '不受傷打贏 1 個 Boss', need: { feat: 'clean', n: 1 }, gives: { crit: 4, speed: 2 }, colour: '#ff6a5a' },
  puzzle: { name: '不用看攻略', about: '解開 10 次 Boss 封印', need: { feat: 'seal', n: 10 }, gives: { cool: 4 }, colour: '#d79bff' },
  opener: { name: '開箱達人', about: '打開 40 個寶箱', need: { feat: 'chest', n: 40 }, gives: { luck: 8 }, colour: '#7fd6ff' },
  itchy: { name: '見箱手癢', about: '打開 200 個寶箱', need: { feat: 'chest', n: 200 }, gives: { luck: 18 }, colour: '#ffc14a' },
  driver: { name: '有車一族', about: '得到第一隻坐騎', need: { feat: 'mount', n: 1 }, gives: { speed: 2 }, colour: '#7fd6ff' },
  zoo: { name: '動物園園長', about: '得到 8 隻坐騎', need: { feat: 'mount', n: 8 }, gives: { speed: 5, stamina: 15 }, colour: '#ff6a5a' },
  ark: { name: '方舟船長', about: '得到 15 隻坐騎', need: { feat: 'mount', n: 15 }, gives: { speed: 6, luck: 15, stamina: 20 }, colour: '#8ad8ff' },
  traffic: { name: '塞車剋星', about: '騎行 30 分鐘', need: { feat: 'ride', n: 1800 }, gives: { speed: 3, stamina: 8 }, colour: '#d79bff' },
  splash: { name: '走路不看路', about: '掉下去 10 次', need: { feat: 'fall', n: 10 }, gives: { stamina: 8 }, colour: '#7fd6ff' },
  floor: { name: '地板鑑賞家', about: '倒下 15 次', need: { feat: 'down', n: 15 }, gives: { hp: 25 }, colour: '#d79bff' },
  bounce: { name: '坐不住', about: '跳 500 次', need: { feat: 'jump', n: 500 }, gives: { stamina: 12 }, colour: '#7fd6ff' },
  cold: { name: '冷場王', about: '聽完 15 個冷笑話', need: { feat: 'joke', n: 15 }, gives: { armor: 2 }, colour: '#a8f0ff' },
  freezer: { name: '人肉冷氣機', about: '聽完 60 個冷笑話，還活著', need: { feat: 'joke', n: 60 }, gives: { armor: 4, mana: 15 }, colour: '#6ad0ff' },
  digger: { name: '自封考古學家', about: '挖開 15 處閃光的土', need: { feat: 'dig', n: 15 }, gives: { luck: 6 }, colour: '#7fd6ff' },
  aid: { name: '人肉急救箱', about: '救起隊友 10 次', need: { feat: 'help', n: 10 }, gives: { heal: 12 }, colour: '#d79bff' },
  dancer: { name: '舞林盟主', about: '贏完跳舞 12 次', need: { feat: 'dance', n: 12 }, gives: { haste: 4 }, colour: '#ffb8d8' },
  vip: { name: '商人的飯票', about: '在商人那裡買 8 次', need: { feat: 'buy', n: 8 }, gives: { luck: 6 }, colour: '#d79bff' },
  duelist: { name: '友盡', about: '決鬥贏 1 次', need: { feat: 'duel', n: 1 }, gives: { crit: 2 }, colour: '#ffc14a' },
  champion: { name: '擂台冷氣位', about: '決鬥贏 10 次', need: { feat: 'duel', n: 10 }, gives: { crit: 4, critdmg: 8 }, colour: '#ff6a5a' },
  loser: { name: '讓你的而已', about: '決鬥輸 5 次', need: { feat: 'lost', n: 5 }, gives: { hp: 12 }, colour: '#7fd6ff' },
  secret: { name: '知道太多的人', about: '完成 1 個隱藏任務', need: { feat: 'secret', n: 1 }, gives: { magic: 5, power: 2 }, colour: '#ffc14a' },
  legend: { name: '傳說本人', about: '完成 7 個隱藏任務', need: { feat: 'secret', n: 7 }, gives: { power: 8, magic: 6 }, colour: '#ff6a5a' },
  shift: { name: '夜班打工仔', about: '等級 40', need: { feat: 'level', n: 40 }, gives: { mana: 20 }, colour: '#d79bff' },
  sleepless: { name: '不用睡覺的人', about: '等級 90', need: { feat: 'level', n: 90 }, gives: { hp: 40, mana: 30 }, colour: '#ff6a5a' },
  sky: { name: '飛天遁地', about: '走過全部十片大地', need: { feat: 'land', n: 10 }, gives: { speed: 5, luck: 15, hp: 25 }, colour: '#ff6a5a' },
  map: { name: '人形地圖', about: '走過七片大地', need: { feat: 'land', n: 7 }, gives: { speed: 3, luck: 10 }, colour: '#ffc14a' },
} satisfies Record<string, Title>;
export type TitleId = keyof typeof TITLES;
export const TITLE_IDS = Object.keys(TITLES) as TitleId[];

// ---- chests and the merchant ----

export const CHEST = {
  /** Seconds after which every opened chest is filled again. */
  every: 900,
  /** Not while somebody stands this close. */
  away: 500,
  /** This many chests of a land leave lasting strength, each the first time it is opened. */
  lasting: 30,
};
export const STALL = {
  /** Seconds the merchant stays in one place, and how many things each player can buy there. */
  stay: 600, stock: 2,
  /** Every further thing costs this much more. */
  dearer: 1.5, away: 520,
};

// ---- after a boss ----

/** Seconds of dancing and of the victory pose behind it. */
export const PARTY = { dance: 5.6, pose: 3 };
/** Two players against each other. */
export const DUEL = { r: 190, count: 3, over: 3.2, /** Hits of plain damage a duellist can take, roughly. */ health: 430, most: 90 };
