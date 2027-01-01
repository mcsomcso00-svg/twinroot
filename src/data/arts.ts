// What each kind of weapon teaches. Whoever holds it uses its arts: the weapon is the school, nobody picks a class.
// Six schools of magic with six spells each, and three arts for every blade and bow. The rules are in sim/arts.ts.
import type { Knack, Perk, Stat, WeaponKind } from '../sim/types';
import type { Infusion } from './ults';

/** How well somebody knows a weapon: what it takes to get from one step to the next, all together. */
export const MASTERY = {
  steps: [0, 20, 60, 120, 200, 310, 440, 600, 800, 1050], max: 10,
  /** Every level of the hero counts as a few beaten monsters with everything. */
  perLevel: 6, kill: 1, named: 6, boss: 30, last: 10,
};

interface ArtPlan { name: string; about: string; cool: number; mana: number; from: number; /** The showpiece of its school. */ grand?: true }
const a = (name: string, about: string, cool: number, mana: number, from: number, grand?: true): ArtPlan => ({ name, about, cool, mana, from, ...(grand ? { grand } : {}) });

export const ARTS = {
  // ---- blades and bows ----
  sword: {
    swallow: a('燕返', '衝過去斬一刀，轉身再斬一刀', 5, 14, 2),
    bladering: a('劍圍', '四把光劍繞著你轉五秒，最後一起飛出去', 11, 22, 5),
    tenfold: a('萬劍歸宗', '滿天的劍一排排落下，最後一把大劍收尾', 42, 55, 9, true),
  },
  hammer: {
    hurl: a('擲錘', '把大錘丟出去再飛回來，來回都打', 6, 16, 2),
    furrow: a('地龍', '一條地裂往前衝，打中的都會暈', 10, 24, 5),
    landslide: a('山崩', '九塊巨石滾下來，越後面的越大塊', 42, 55, 9, true),
  },
  daggers: {
    fanknives: a('孔雀開屏', '一把飛刀撒成扇形，貼臉放最痛', 4.5, 14, 2),
    smoke: a('煙遁', '丟下煙霧彈消失一下，接著兩秒每刀爆擊', 12, 20, 5),
    thousand: a('千影', '六個影子輪流穿過敵人，最後本人落下', 42, 55, 9, true),
  },
  sabres: {
    spindash: a('燕子鑽雲', '兩把刀打橫轉著往前鑽，沿路切過去', 5.5, 15, 2),
    bladewind: a('刀風', '六秒內身邊刮起刀風，走到哪切到哪', 13, 24, 5),
    twindragon: a('雙龍出海', '兩條刀氣化成的龍交叉衝出去再兜回來', 42, 55, 9, true),
  },
  triple: {
    threethrow: a('三連飛', '三把刀一起踢出去，在遠處停一停再回來', 6, 16, 2),
    sheath: a('拔刀', '收刀半秒，一刀切開前面一大片', 9, 22, 5),
    midnight: a('三更天', '天黑一下，敵人身上連開十二道刀痕', 42, 55, 9, true),
  },
  quad: {
    kickflurry: a('佛山腳影', '對著前面連踢六下，踢到牠站不穩', 5.5, 15, 2),
    top: a('陀螺', '倒立著轉，邊轉邊走，把敵人吸過來', 10, 22, 5),
    eightarms: a('八臂哪吒', '多長出四條手臂，八刀一圈圈打出去', 42, 55, 9, true),
  },
  spear: {
    javelin: a('投槍', '一支槍射穿整排敵人', 5, 15, 2),
    vault: a('撐竿跳', '用槍撐起來跳過去，落地一圈震開', 8, 20, 5),
    dragonrise: a('游龍', '長槍化成一條龍在場上來回穿梭', 42, 55, 9, true),
  },
  bow: {
    bombarrow: a('爆竹箭', '插在敵人身上，一秒後劈哩啪啦炸開', 5.5, 16, 2),
    hopshot: a('後跳箭', '往後跳開，同時射出五箭', 7, 16, 5),
    meteorarrows: a('流星箭雨', '三波箭雨追著敵人落，最後一支有房子那麼大', 42, 55, 9, true),
  },
  // ---- six schools of magic ----
  staff: {
    firewall: a('火牆', '前方燒起一道火牆，五秒內穿過的都著火', 9, 22, 1),
    salamander: a('火蜥蜴', '三隻火蜥蜴自己爬去找敵人，碰到就爆', 6, 20, 2),
    backdraft: a('爆炎步', '原地爆一下，把你炸到遠處，地上留一道火', 7, 18, 3),
    magma: a('熔岩甲', '七秒內身邊的敵人一直被燙，你受的傷也少一些', 15, 26, 5),
    fuse: a('連環炮', '敵人身上連爆四下，一下比一下大；倒下了會傳給旁邊', 10, 26, 6),
    doomsday: a('末日', '十六顆隕石砸滿全場，最後掉下一顆真的太陽', 46, 65, 9, true),
  },
  tide: {
    surge: a('開水喉', '一道大浪推走敵人，把牠們全部弄濕', 5, 18, 1),
    mercyrain: a('及時雨', '下五秒的雨：兩人補血，敵人淋濕', 14, 28, 2),
    bubble: a('水泡牢', '把敵人關進水泡浮起來三秒，破掉時重重摔下', 9, 22, 3),
    geyser: a('噴泉', '六個噴泉在敵人腳下一個接一個噴上來', 8, 24, 5),
    abyss: a('深海壓', '把一圈敵人往中間壓，越近中間越痛', 11, 28, 6),
    deluge: a('水浸金山', '三道蓋過天的巨浪橫掃全場，兩人浮在浪上補血', 46, 65, 9, true),
  },
  frost: {
    icelance: a('冰條', '一支又大又重的冰條，貫穿所有敵人', 5, 18, 1),
    shards: a('碎冰', '八片碎冰繞著你，敵人靠近就割傷，最後射出去', 9, 22, 2),
    skate: a('溜冰', '滑過去，經過的敵人全部凍住', 7, 18, 3),
    icecoat: a('冰皮', '結一層冰當護盾，打你的敵人會被凍慢', 15, 26, 5),
    blizzard: a('暴風雪', '六秒暴雪，越待越冷，最後凍成冰', 12, 30, 6),
    iceage: a('冰河時期', '全場結冰，一座冰山從天上砸下來', 46, 65, 9, true),
  },
  storm: {
    threebolts: a('連劈三下', '同一個地方連劈三道雷，第三道最大', 5, 20, 1),
    tesla: a('電塔', '立一座電塔，自己電附近的敵人七秒', 11, 24, 2),
    thunderstep: a('雷步', '化成閃電穿過敵人，穿過的都麻痺', 6, 18, 3),
    railgun: a('電磁炮', '蓄一秒，一條雷光打穿全場', 10, 30, 5),
    overload: a('過電', '六秒內出手更快，每秒自動電三隻', 15, 28, 6),
    judgement: a('天打雷劈', '雷雲罩住全場，劈足二十道，最後五雷轟頂', 46, 65, 9, true),
  },
  gale: {
    crescents: a('風鐮', '三把風鐮飛出去，繞一圈再回來', 5, 18, 1),
    twister: a('龍捲風', '一道龍捲慢慢往前走，把敵人捲進去', 9, 24, 2),
    updraft: a('上升氣流', '兩人被風托起跳走，之後跑得更快', 12, 20, 3),
    windwall: a('風牆', '四秒內身邊一圈風，飛過來的東西全部吹散', 13, 24, 5),
    vacuum: a('抽真空', '把附近所有敵人吸到一點，然後炸開', 11, 28, 6),
    typhoon: a('十號風球', '超大颱風掃過全場，風眼裡的你毫髮無傷', 46, 65, 9, true),
  },
  spirit: {
    butterflies: a('靈蝶', '八隻蝴蝶找敵人撞，每撞一下替你補一點血', 6, 20, 1),
    bell: a('鎮魂鈴', '鈴聲響三下，一圈圈震傷並震暈敵人', 9, 22, 2),
    paperdoll: a('紙人替身', '兩人各得一個紙人擋傷害，擋完會炸', 14, 26, 3),
    drainlink: a('吸魂索', '一條魂索連住敵人三秒，把牠的血抽過來', 10, 24, 5),
    lantern: a('引路燈', '放一盞燈籠：圈裡的兩人一直補血，敵人一直被燒', 14, 30, 6),
    parade: a('百鬼夜行', '一整隊鬼提著燈籠走過全場，見人就咬，見你就拜', 46, 65, 9, true),
  },
} as const satisfies Record<WeaponKind, Record<string, ArtPlan>>;

type Names<T> = T extends unknown ? keyof T : never;
export type ArtId = Names<(typeof ARTS)[WeaponKind]>;
export interface Art extends ArtPlan { id: ArtId; kind: WeaponKind }
/** Every art by its name, and the ones of each weapon in the order they are learned. */
export const ARTS_OF = Object.fromEntries(Object.entries(ARTS).map(([kind, list]) => [kind, Object.entries(list as Record<string, ArtPlan>).map(([id, plan]) => ({ ...plan, id, kind }))])) as unknown as Record<WeaponKind, Art[]>;
export const ART = Object.fromEntries(Object.values(ARTS_OF).flat().map((x) => [x.id, x])) as Record<ArtId, Art>;
/** What the spells of each staff are made of. */
export const MADE_OF: Partial<Record<WeaponKind, Infusion>> = { staff: 'fire', tide: 'water', frost: 'ice', storm: 'storm', gale: 'wind', spirit: 'spirit' };

/** Two ways to use each weapon. Changing between them costs nothing. */
export interface Way { name: string; about: string }
const magic: [Way, Way] = [
  { name: '融會', about: '屬性反應威力多六成，打濕、凍住、點燃的敵人要快點換另一種屬性打' },
  { name: '專精', about: '這支法杖的法術傷害 +18%，耗魔少四分之一' },
];
export const WAYS: Record<WeaponKind, [Way, Way]> = {
  sword: [{ name: '見招拆招', about: '被打中的前一刻剛好出劍，就擋下來，下一劍必定爆擊' }, { name: '一鼓作氣', about: '連續打中不斷，每下多 4%，最多多四成；停手兩秒就歸零' }],
  hammer: [{ name: '餘震', about: '連擊最後一錘震傷更大一圈的敵人' }, { name: '霸體', about: '揮錘的時候受傷少三成，推不動；打 Boss 更快令牠失去平衡' }],
  daggers: [{ name: '放血', about: '每刀疊一層傷口，第八層爆開' }, { name: '影步', about: '閃避少用一半體力；閃避後連續三刀必定爆擊' }],
  sabres: [{ name: '交錯', about: '每打中六下，自動補一個十字斬' }, { name: '順風刀', about: '每打中一下，攻擊和走路都快一點，最多快三成' }],
  triple: [{ name: '回刀', about: '踢出去的刀會把敵人拖回來' }, { name: '三生', about: '每第三次打中同一隻，那一下多痛一倍' }],
  quad: [{ name: '連環腿', about: '踢的那兩下多痛兩成半，並把小怪踢暈' }, { name: '大風車', about: '最後一圈大四成，還會把敵人吸進來' }],
  spear: [{ name: '槍尖', about: '用槍尖打中（離遠一點）多痛四成' }, { name: '突進', about: '第三下整個人衝出去，穿過敵人' }],
  bow: [{ name: '滿弓', about: '停手 0.8 秒，下一箭拉滿：三倍傷害，貫穿所有敵人' }, { name: '連珠', about: '一直射就越射越快，最多快五成' }],
  staff: magic, tide: magic, frost: magic, storm: magic, gale: magic, spirit: magic,
};
/** Numbers of the ways. */
export const WAY = {
  parry: 0.24, streak: 0.04, streakMax: 10, quake: { r: 70, share: 0.35 }, tough: 0.7, poise: 1.5, bleed: { at: 8, damage: 26 }, step: 0.5,
  cross: { at: 6, r: 52, damage: 20 }, flow: 0.03, flowMax: 10, third: 2, kick: 1.25, wheel: 1.4, tip: { from: 0.62, more: 1.4 }, lunge: 300,
  draw: { wait: 0.8, more: 3 }, rapid: 0.05, rapidMax: 10, mix: 1.6, pure: { more: 1.18, mana: 0.75 },
};

/** What comes by itself at the fourth and the eighth step. */
export interface Lore { name: string; about: string; stats?: Partial<Record<Stat | Knack, number>>; perk?: Perk }
export const LORE_AT = [4, 8] as const;
export const LORE: Record<WeaponKind, [Lore, Lore]> = {
  sword: [{ name: '劍心', about: '爆擊率 +6%', stats: { crit: 6 } }, { name: '後發先至', about: '躲開攻擊後，下一擊必定爆擊並回復體力', perk: 'riposte' }],
  hammer: [{ name: '沉肩', about: '重擊傷害 +12%', stats: { heavy: 12 } }, { name: '斬草除根', about: '對生命低於 35% 的敵人傷害 +25%', perk: 'execute' }],
  daggers: [{ name: '淬毒', about: '命中時有 25% 機會讓敵人中毒', perk: 'venom' }, { name: '要害', about: '爆擊傷害 +30%', stats: { critdmg: 30 } }],
  sabres: [{ name: '輕刃', about: '攻擊速度 +7%', stats: { haste: 7 } }, { name: '越戰越勇', about: '每次擊倒傷害 +2%，最多疊十層', perk: 'spree' }],
  triple: [{ name: '刀氣', about: '連擊的最後一下會射出刀氣', perk: 'wave' }, { name: '三心', about: '近戰傷害 +12%', stats: { melee: 12 } }],
  quad: [{ name: '扎馬', about: '生命上限 +25', stats: { hp: 25 } }, { name: '落地生根', about: '跳躍落地時震傷周圍的敵人', perk: 'stomp' }],
  spear: [{ name: '長臂', about: '技能範圍 +12%', stats: { area: 12 } }, { name: '槍林', about: '近戰傷害 +8%、爆擊率 +5%', stats: { melee: 8, crit: 5 } }],
  bow: [{ name: '穿楊', about: '每支箭多貫穿 1 個敵人', perk: 'pierce' }, { name: '回馬箭', about: '連射的最後一發會多射兩發', perk: 'twin' }],
  staff: [{ name: '引火', about: '命中時有 25% 機會點燃敵人', perk: 'ember' }, { name: '熱浪', about: '技能範圍 +15%、魔法傷害 +8%', stats: { area: 15, magic: 8 } }],
  tide: [{ name: '潮汐', about: '魔力回復 +25%、治療 +10%', stats: { regen: 25, heal: 10 } }, { name: '水鏡', about: '每 12 秒擋下一次攻擊', perk: 'ward' }],
  frost: [{ name: '凍骨', about: '命中時有 25% 機會讓敵人變慢', perk: 'frostbite' }, { name: '霜膚', about: '受傷時凍慢身邊的敵人', perk: 'frostskin' }],
  storm: [{ name: '靜電', about: '命中時有 12% 機會落下閃電', perk: 'static' }, { name: '電光', about: '爆擊率 +8%、攻擊速度 +6%', stats: { crit: 8, haste: 6 } }],
  gale: [{ name: '輕身', about: '移動速度 +8%、體力 +15', stats: { speed: 8, stamina: 15 } }, { name: '疾風', about: '閃避後 2 秒內攻擊速度 +20%', perk: 'gale' }],
  spirit: [{ name: '虹吸', about: '擊倒敵人回復 6 點魔力', perk: 'siphon' }, { name: '螢伴', about: '一隻螢火蟲跟著你，自己攻擊敵人', perk: 'sprite' }],
};
