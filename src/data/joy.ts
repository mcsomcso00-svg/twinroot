// What makes the road more fun: mounts, outfits and titles. Everything here belongs to one hero.
import type { Stat } from '../sim/types';

// ---- mounts ----

export type MountId = 'snail' | 'goat' | 'duck' | 'hare' | 'pig' | 'rhino' | 'fox' | 'dragon' | 'turtle' | 'crab' | 'panda' | 'bus' | 'cat' | 'lion' | 'goose' | 'deer'
  // Won, never found: from the sacred beasts, and from the one with the cart.
  | 'loong' | 'tabby' | 'robin' | 'mill' | 'unicorn' | 'cart';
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
  loong: { name: '腸粉龍', about: '滑捋捋，身上有豉油光。別讓牠靠近甜醬。', power: '跳起來會騰雲，跑動時每兩秒引一道雷下來', gives: { magic: 7, mana: 20 }, speed: 2.1, weight: 0, colour: '#9af0d0' },
  tabby: { name: '鐵閘虎', about: '打烊之後才肯出來行，斑紋是一條條的閘。', power: '每三秒落一道鐵閘，把旁邊的怪物砸暈', gives: { power: 7, crit: 3 }, speed: 2.05, weight: 0, colour: '#e8ecf4' },
  robin: { name: '燈籠雀', about: '肚裡有火，不是脾氣，是燈芯。', power: '騎著時兩個人每秒都回復 1.5% 生命', gives: { heal: 18, magic: 3 }, speed: 2, weight: 0, colour: '#ff6a4a' },
  mill: { name: '石磨龜將', about: '走得慢是因為在磨芝麻糊。', power: '受到的傷害減半，還可以走過水、熔岩和深淵', gives: { armor: 6, hp: 30 }, speed: 1.7, weight: 0, colour: '#8ab0b8' },
  unicorn: { name: '玉麒麟', about: '從來不踩草，所以草都很感激牠。', power: '技能冷卻快一倍，每一步都有星星自己找怪物', gives: { power: 6, magic: 6, luck: 12 }, speed: 2.25, weight: 0, colour: '#ffe08a' },
  cart: { name: '走鬼車仔', about: '四個轆，其中一個有自己的想法。', power: '邊走邊向後潑魚蛋，還會從地上撿到精華', gives: { haste: 4, luck: 10 }, speed: 2, weight: 0, colour: '#ffb04a' },
};
export const MOUNT_IDS = Object.keys(MOUNTS) as MountId[];
export const RIDE = {
  /** Seconds before getting back on after being hit. */
  shaken: 3, again: 0.4,
  heal: 0.015, mana: 4, sneak: 0.35, jump: 1.7, sniff: 1400, magnet: 3.2,
  trample: { every: 0.35, r: 24, damage: 16 }, trail: { every: 0.22, r: 17, dur: 1.8 },
  shell: 0.5, claw: { every: 0.65, r: 62, damage: 15 }, feast: 0.04, along: { r: 220, pace: 1.6 }, coin: 7, roar: { every: 5, r: 125, damage: 14 }, glide: 2.4, star: { every: 1.3, r: 250, damage: 20 },
  thunder: { every: 2, reach: 210, r: 34, damage: 26 }, gate: { every: 3, reach: 120, r: 46, damage: 20 }, glow: 260, broth: { every: 0.7, damage: 9 },
  /** Chance that a chest holds one, that a vault does, and after how many chests without one it is certain. */
  chest: 0.07, vault: 0.25, sure: 12,
};

// ---- outfits ----

export type SkinId = 'plain' | 'bunny' | 'bubble' | 'shrimp' | 'egg' | 'lion' | 'neon' | 'cake' | 'peacock' | 'moon' | 'flame' | 'galaxy'
  | 'steamer' | 'shutter' | 'lantern' | 'well' | 'jade' | 'hawker' | 'weather' | 'arcade';
/** Something a hero has done, and how often. */
export type FeatId = 'kill' | 'boss' | 'chest' | 'mount' | 'fall' | 'down' | 'joke' | 'duel' | 'lost' | 'dig' | 'secret' | 'help' | 'dance' | 'buy' | 'seal' | 'clean' | 'level' | 'ride' | 'jump' | 'land'
  | 'mix' | 'dodge' | 'ult' | 'feed' | 'gem' | 'keep' | 'craft' | 'named' | 'part' | 'charge' | 'duo' | 'wild' | 'play'
  // Chapters of the old stories, sacred beasts won over, each of them, and the one with the cart.
  | 'tale' | 'beast' | 'azure' | 'tiger' | 'scarlet' | 'deep' | 'qilin' | 'rover';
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
  steamer: { name: '蒸籠龍袍', about: '頭上頂著一籠，打開會見到自己', need: { feat: 'azure', n: 1 }, colours: ['#4ac8a0', '#f0d8a0'] },
  shutter: { name: '鐵閘虎將', about: '拉下來就是盔甲，拉上去就是開工', need: { feat: 'tiger', n: 1 }, colours: ['#e8ecf4', '#5a6478'] },
  lantern: { name: '燈籠朱衣', about: '走到哪裡，哪裡就是元宵', need: { feat: 'scarlet', n: 1 }, colours: ['#ff4a2a', '#ffd24a'] },
  well: { name: '古井玄袍', about: '背著一口井，口渴不用問人', need: { feat: 'deep', n: 1 }, colours: ['#2a4a5a', '#8ad0c8'] },
  jade: { name: '踏星麟裳', about: '走過的地方會開花，記得回頭看', need: { feat: 'qilin', n: 1 }, colours: ['#ffe08a', '#9af0c8'] },
  hawker: { name: '走鬼檔主', about: '聽到「走呀」要識得跑', need: { feat: 'rover', n: 2 }, colours: ['#ffb04a', '#3a6ad0'] },
  weather: { name: '天文台台長', about: '預測永遠準確，不過是昨天的', need: { feat: 'wild', n: 60 }, colours: ['#6ac0ff', '#fff0a0'] },
  arcade: { name: '機舖波鞋王', about: '手心有個代幣的印，洗不掉', need: { feat: 'play', n: 6 }, colours: ['#a06aff', '#6affc0'] },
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
  mixer: { name: '人手攪拌機', about: '引發屬性反應 60 次', need: { feat: 'mix', n: 60 }, gives: { magic: 3 }, colour: '#8ae0ff' },
  chemist: { name: '夜市化學家', about: '引發屬性反應 600 次', need: { feat: 'mix', n: 600 }, gives: { magic: 7, mana: 15 }, colour: '#b0f050' },
  eel: { name: '滑過鱔', about: '完美閃避 40 次', need: { feat: 'dodge', n: 40 }, gives: { stamina: 15 }, colour: '#8ad8c0' },
  ghost: { name: '不在服務範圍', about: '完美閃避 400 次', need: { feat: 'dodge', n: 400 }, gives: { speed: 4, crit: 4 }, colour: '#d8d0ff' },
  fireworks: { name: '天天過節', about: '放大招 50 次', need: { feat: 'ult', n: 50 }, gives: { power: 2, magic: 2 }, colour: '#ff9ad0' },
  nanny: { name: '坐騎保母', about: '餵坐騎 25 次', need: { feat: 'feed', n: 25 }, gives: { heal: 8 }, colour: '#ffd0a0' },
  gourmet: { name: '大胃王的經紀人', about: '餵坐騎 160 次', need: { feat: 'feed', n: 160 }, gives: { hp: 25, heal: 8 }, colour: '#ffa04a' },
  jewel: { name: '閃到要戴墨鏡', about: '撿到 15 顆寶石', need: { feat: 'gem', n: 15 }, gives: { luck: 6, critdmg: 5 }, colour: '#a0f8ff' },
  exes: { name: '遺物保管員', about: '得到 5 件 Boss 專屬裝備', need: { feat: 'keep', n: 5 }, gives: { power: 3, hp: 10 }, colour: '#d79bff' },
  museum: { name: '一人博物館', about: '得到 18 件 Boss 專屬裝備', need: { feat: 'keep', n: 18 }, gives: { power: 5, magic: 5, hp: 15 }, colour: '#ffd24a' },
  fitter: { name: '裝修師傅', about: '重鑄、強化或重洗裝備 40 次', need: { feat: 'craft', n: 40 }, gives: { armor: 3 }, colour: '#d0b090' },
  namer: { name: '專打有名有姓', about: '打倒 30 隻有名字的怪', need: { feat: 'named', n: 30 }, gives: { critdmg: 10 }, colour: '#ffb04a' },
  breaker: { name: '拆件工人', about: '打爛 25 個 Boss 部位', need: { feat: 'part', n: 25 }, gives: { power: 4 }, colour: '#ff8a6a' },
  hog: { name: '馬路之虎', about: '騎著坐騎打倒 150 隻怪', need: { feat: 'charge', n: 150 }, gives: { speed: 3, power: 2 }, colour: '#ffc83a' },
  twins: { name: '孖公仔', about: '兩個人合體放大招 5 次', need: { feat: 'duo', n: 5 }, gives: { haste: 3, cool: 3 }, colour: '#ffe8a0' },
  butcher: { name: '殺到手軟', about: '擊倒 9000 隻怪', need: { feat: 'kill', n: 9000 }, gives: { power: 6, leech: 1 }, colour: '#ff4a5a' },
  broke: { name: '月光族', about: '在商人那裡買 30 次', need: { feat: 'buy', n: 30 }, gives: { luck: 15 }, colour: '#e8e0b0' },
  roadwork: { name: '掘路工程', about: '挖開 50 處閃光的土', need: { feat: 'dig', n: 50 }, gives: { luck: 10, stamina: 10 }, colour: '#ffb84a' },
  immortal: { name: '時間去哪了', about: '等級 150', need: { feat: 'level', n: 150 }, gives: { hp: 50, power: 4, magic: 4 }, colour: '#ffffff' },
  handrail: { name: '人肉扶手', about: '救起隊友 40 次', need: { feat: 'help', n: 40 }, gives: { heal: 20, armor: 2 }, colour: '#a0ffb0' },
  hazard: { name: '地形殺手', about: '用草、雷、潮、沙這些地形傷到怪 25 次', need: { feat: 'wild', n: 25 }, gives: { area: 4 }, colour: '#8ae07a' },
  disaster: { name: '天災代理人', about: '用地形傷到怪 250 次', need: { feat: 'wild', n: 250 }, gives: { area: 8, magic: 4 }, colour: '#6ac0ff' },
  claw: { name: '夾公仔聖手', about: '玩贏攤位遊戲 2 次', need: { feat: 'play', n: 2 }, gives: { luck: 6 }, colour: '#ffa0e0' },
  barred: { name: '攤主黑名單', about: '玩贏攤位遊戲 12 次', need: { feat: 'play', n: 12 }, gives: { luck: 12, crit: 3 }, colour: '#c08aff' },
  listener: { name: '聽故事不付錢', about: '完成 3 章傳說', need: { feat: 'tale', n: 3 }, gives: { mana: 15 }, colour: '#d8c8a0' },
  teller: { name: '說書人', about: '完成 10 章傳說', need: { feat: 'tale', n: 10 }, gives: { cool: 5, mana: 15 }, colour: '#ffd88a' },
  tamed: { name: '神獸的朋友', about: '打贏 1 隻神獸', need: { feat: 'beast', n: 1 }, gives: { power: 3, magic: 3 }, colour: '#4ac8a0' },
  five: { name: '五福臨門', about: '五隻神獸都打贏過', need: { feat: 'beast', n: 5 }, gives: { power: 6, magic: 6, luck: 20 }, colour: '#ffd86a' },
  customer: { name: '熟客仔', about: '打贏走鬼大王 1 次', need: { feat: 'rover', n: 1 }, gives: { speed: 2 }, colour: '#ffb04a' },
  menace: { name: '小販的惡夢', about: '打贏走鬼大王 8 次', need: { feat: 'rover', n: 8 }, gives: { speed: 4, power: 4 }, colour: '#ff6a3a' },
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
