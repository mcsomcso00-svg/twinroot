// Everything a player can wear, and the random bonuses that come with it.
import type { BossId, EnemyKind, Perk, SetId, Slot, Stat } from '../sim/types';
import { KEEPSAKES, type Keepsake } from './spoils';
import { TALENTS, type TALENT_PERKS } from './talents';

export const RARITY = ['普通', '精良', '稀有', '傳說', '遠古'] as const;
export const RARITY_COLOURS = ['#d8cfc4', '#7fd6ff', '#d79bff', '#ffc14a', '#ff6a5a'] as const;

export const SLOTS: Record<Slot, string> = { weapon: '武器', head: '頭部', body: '身體', feet: '鞋子', charm: '飾品', ring: '戒指', relic: '遺物' };

/** Percent stats are whole numbers: 5 means 5%. Worth is only used to compare items. */
export const STATS: Record<Stat, { name: string; prefix: string; percent: boolean; roll: [number, number]; level: number; worth: number }> = {
  power: { name: '傷害', prefix: '猛烈的', percent: true, roll: [3, 6], level: 0.55, worth: 1 },
  magic: { name: '魔法傷害', prefix: '玄奧的', percent: true, roll: [4, 8], level: 0.7, worth: 0.6 },
  hp: { name: '生命', prefix: '厚實的', percent: false, roll: [7, 13], level: 1.6, worth: 0.5 },
  armor: { name: '減傷', prefix: '堅硬的', percent: true, roll: [2, 4], level: 0.15, worth: 1.4 },
  crit: { name: '爆擊率', prefix: '銳利的', percent: true, roll: [3, 6], level: 0.22, worth: 0.8 },
  critdmg: { name: '爆擊傷害', prefix: '殘忍的', percent: true, roll: [6, 12], level: 0.7, worth: 0.35 },
  haste: { name: '攻擊速度', prefix: '迅捷的', percent: true, roll: [3, 6], level: 0.25, worth: 1 },
  speed: { name: '移動速度', prefix: '輕盈的', percent: true, roll: [2, 5], level: 0.08, worth: 0.8 },
  stamina: { name: '體力', prefix: '悠長的', percent: false, roll: [6, 12], level: 0.9, worth: 0.3 },
  mana: { name: '魔力', prefix: '深邃的', percent: false, roll: [8, 15], level: 1.1, worth: 0.3 },
  regen: { name: '魔力回復', prefix: '湧動的', percent: true, roll: [8, 16], level: 0.8, worth: 0.25 },
  leech: { name: '擊倒回血', prefix: '飢渴的', percent: false, roll: [1, 2], level: 0.18, worth: 2 },
  heal: { name: '治療效果', prefix: '溫暖的', percent: true, roll: [5, 10], level: 0.4, worth: 0.35 },
  cool: { name: '技能冷卻', prefix: '靈動的', percent: true, roll: [4, 8], level: 0.35, worth: 0.5 },
  area: { name: '技能範圍', prefix: '遼闊的', percent: true, roll: [4, 8], level: 0.3, worth: 0.4 },
  luck: { name: '掉寶率', prefix: '幸運的', percent: true, roll: [6, 12], level: 0.5, worth: 0.25 },
};

export interface Base { id: string; slot: Exclude<Slot, 'weapon'>; name: string; about: string; stats: Partial<Record<Stat, number>>; /** What a relic always does. */ perk?: Perk; /** Only this boss leaves it behind. */ from?: BossId }

export const BASES: Base[] = [
  { id: 'leaf', slot: 'head', name: '葉帽', about: '一片不肯枯萎的葉子', stats: { stamina: 7 } },
  { id: 'hood', slot: 'head', name: '旅人兜帽', about: '影子剛好遮住眼睛', stats: { crit: 4 } },
  { id: 'horn', slot: 'head', name: '角盔', about: '用甲蟲的角做成', stats: { armor: 4 } },
  { id: 'crown', slot: 'head', name: '花冠', about: '花會跟著心跳開合', stats: { cool: 8 } },
  { id: 'mask', slot: 'head', name: '月紋面具', about: '戴上以後，字會自己浮出來', stats: { magic: 7, mana: 6 } },
  { id: 'tunic', slot: 'body', name: '布衣', about: '洗過很多次', stats: { hp: 10 } },
  { id: 'leather', slot: 'body', name: '獵皮甲', about: '輕便，不礙手腳', stats: { speed: 4, crit: 2 } },
  { id: 'bark', slot: 'body', name: '樹皮甲', about: '還在慢慢長大', stats: { armor: 7 } },
  { id: 'plate', slot: 'body', name: '石鱗鎧', about: '很重，也很可靠', stats: { hp: 24, armor: 5, speed: -4 } },
  { id: 'robe', slot: 'body', name: '星紋袍', about: '晚上會少一顆星', stats: { magic: 7, regen: 12 } },
  { id: 'sandals', slot: 'feet', name: '草鞋', about: '走在路上沒有聲音', stats: { speed: 3, stamina: 4 } },
  { id: 'boots', slot: 'feet', name: '獵靴', about: '踩過每一種泥巴', stats: { stamina: 12 } },
  { id: 'greaves', slot: 'feet', name: '石脛甲', about: '踢到東西時，痛的是對方', stats: { armor: 3, hp: 8 } },
  { id: 'feathers', slot: 'feet', name: '羽靴', about: '落地總是慢半拍', stats: { speed: 5, crit: 2 } },
  { id: 'seed', slot: 'charm', name: '種子墜', about: '貼著胸口就會發芽', stats: { hp: 12 } },
  { id: 'lantern', slot: 'charm', name: '螢火瓶', about: '裡面的光不會熄', stats: { cool: 9 } },
  { id: 'claw', slot: 'charm', name: '獸爪', about: '握著它，手會變穩', stats: { power: 5 } },
  { id: 'rune', slot: 'charm', name: '石符', about: '刻著看不懂的字', stats: { armor: 4 } },
  { id: 'bell', slot: 'charm', name: '風鈴', about: '聽見的人都會鬆一口氣', stats: { heal: 12, mana: 8 } },
  { id: 'twine', slot: 'ring', name: '藤戒', about: '會隨著手指變粗變細', stats: { hp: 7, stamina: 6 } },
  { id: 'opal', slot: 'ring', name: '月石戒', about: '裡面有一片很小的天空', stats: { mana: 14, magic: 3 } },
  { id: 'thorn', slot: 'ring', name: '荊戒', about: '戴久了就不痛了', stats: { power: 3, crit: 2 } },
  { id: 'clover', slot: 'ring', name: '四葉戒', about: '第四片葉子是後來黏上去的', stats: { luck: 14 } },
  { id: 'blood', slot: 'relic', name: '血石', about: '摸起來是溫的', stats: { hp: 6 }, perk: 'drain' },
  { id: 'star', slot: 'relic', name: '星盤', about: '指針一直指著頭頂', stats: { magic: 4 }, perk: 'starfall' },
  { id: 'ice', slot: 'relic', name: '冰心', about: '夏天也不會融', stats: { armor: 2 }, perk: 'frostskin' },
  { id: 'conch', slot: 'relic', name: '回音螺', about: '會重複你剛剛說的話', stats: { cool: 4 }, perk: 'echo' },
  { id: 'drum', slot: 'relic', name: '雷鼓', about: '沒有人敲它也會響', stats: { power: 3 }, perk: 'static' },
  { id: 'jar', slot: 'relic', name: '螢蟲罐', about: '蓋子是牠自己關上的', stats: { regen: 8 }, perk: 'sprite' },
  { id: 'ash', slot: 'relic', name: '灰燼爐', about: '走過的地方都會留下腳印', stats: { speed: 2 }, perk: 'trail' },
  ...(Object.entries(KEEPSAKES) as [BossId, Keepsake][]).map(([from, k]) => ({ id: `k-${from}`, slot: k.slot, name: k.name, about: k.about, stats: k.stats, from })),
];

/** Names for better weapons, by rarity. */
export const WEAPON_NAMES = {
  sword: ['芽刃', '鐵葉劍', '紫脈長劍', '晨曦', '初火'],
  hammer: ['樹瘤錘', '鐵箍巨錘', '晶心巨錘', '山鳴', '地核'],
  daggers: ['荊刺匕首', '雙月匕首', '夜露匕首', '蜂吻', '影牙'],
  sabres: ['柴木雙刀', '鐵脊雙刀', '月牙雙刀', '燕回', '並蒂'],
  triple: ['樵夫三刀', '青鋼三刀', '星紋三刀', '三更', '三生'],
  quad: ['草繩四刀', '銅環四刀', '霜輪四刀', '四海', '八荒'],
  spear: ['削木長槍', '鋼葉長槍', '星芒長槍', '破曉', '天柱'],
  bow: ['藤弓', '鹿角弓', '月弦弓', '長風', '落雁'],
  staff: ['焦枝火杖', '餘燼火杖', '焰晶火杖', '落日', '燎原'],
  frost: ['霜枝冰杖', '薄冰杖', '雪晶冰杖', '長冬', '永凍'],
  tide: ['露珠水杖', '竹節水杖', '藍潮水杖', '退潮', '滄海'],
  gale: ['羽毛風杖', '風車杖', '銀鈴風杖', '穿堂', '扶搖'],
  storm: ['裂枝雷杖', '銅鈴雷杖', '紫電杖', '驚蟄', '天怒'],
  spirit: ['細枝靈杖', '螢光杖', '夢蝶杖', '千燈', '萬靈'],
} as const;

/** Special effects, from gear, sets or the skill tree. */
export const PERKS: Record<Perk, { name: string; about: string }> = {
  ember: { name: '餘燼', about: '命中時有 25% 機會點燃敵人' },
  frostbite: { name: '寒霜', about: '命中時有 25% 機會讓敵人變慢' },
  static: { name: '靜電', about: '命中時有 12% 機會落下閃電' },
  venom: { name: '淬毒', about: '命中時有 25% 機會讓敵人中毒' },
  thorns: { name: '反刺', about: '受傷時刺傷身邊的敵人' },
  bloom: { name: '花開', about: '擊倒敵人更容易掉落愛心' },
  gale: { name: '疾風', about: '閃避後 2 秒內攻擊速度 +20%' },
  wave: { name: '劍氣', about: '近戰連擊的最後一下會射出劍氣' },
  execute: { name: '收割', about: '對生命低於 35% 的敵人傷害 +25%' },
  pierce: { name: '穿林', about: '每支箭多貫穿 1 個敵人，爆炸範圍 +25%' },
  split: { name: '裂箭', about: '箭命中後裂成兩支小箭' },
  twin: { name: '雙生', about: '連射的最後一發會多射兩發' },
  hunted: { name: '獵印', about: '技能打中的敵人，6 秒內受傷 +12%' },
  riposte: { name: '乘隙', about: '躲開攻擊後，下一擊必定爆擊，並回復體力' },
  rage: { name: '怒火', about: '生命低於 40% 時傷害 +20%' },
  drain: { name: '嗜血', about: '造成傷害的 1.2% 變成生命' },
  spree: { name: '連殺', about: '每次擊倒傷害 +2%，最多疊十層' },
  kin: { name: '同根', about: '靠近隊友時傷害 +15%；單人時固定 +8%' },
  last: { name: '不屈', about: '每 90 秒一次，致命傷害會留下兩成生命' },
  ward: { name: '靈盾', about: '每 12 秒擋下一次攻擊' },
  frostskin: { name: '霜膚', about: '受傷時凍慢身邊的敵人' },
  aegis: { name: '魔力護體', about: '三成傷害改由魔力承受' },
  regrow: { name: '再生', about: '每秒回復 0.7% 生命' },
  bond: { name: '護衛', about: '兩人靠近時，都少受 12% 傷害' },
  starfall: { name: '墜星', about: '每命中十五次，落下一顆小隕石' },
  echo: { name: '回音', about: '技能有 15% 機會不用等冷卻' },
  siphon: { name: '虹吸', about: '擊倒敵人回復 6 點魔力' },
  overflow: { name: '滿溢', about: '魔力高於七成時，魔法傷害 +15%' },
  stomp: { name: '踏葉', about: '跳躍落地時震傷周圍的敵人' },
  trail: { name: '焰跡', about: '閃避時留下一道火' },
  medic: { name: '園丁', about: '救援快一倍，被救的人生命更多' },
  sprite: { name: '螢伴', about: '一隻螢火蟲跟著你，自己攻擊敵人' },
  ...(Object.fromEntries(TALENTS.flatMap((r) => r.of.filter((t) => t.perk).map((t) => [t.perk, { name: t.name, about: t.about }]))) as Record<(typeof TALENT_PERKS)[number], { name: string; about: string }>),
};
/** Rare things sometimes have one of the first list, legendary ones always have one of either. */
export const RARE_PERKS: Perk[] = ['ember', 'frostbite', 'venom', 'thorns', 'bloom', 'gale', 'siphon', 'stomp'];
export const LEGEND_PERKS: Perk[] = [...RARE_PERKS, 'static', 'drain', 'spree', 'rage', 'ward', 'regrow', 'split', 'starfall', 'echo', 'trail', 'riposte', 'overflow'];

export interface GearSet { name: string; colour: string; two: Partial<Record<Stat, number>>; twoAbout: string; four: Perk[]; fourStats: Partial<Record<Stat, number>>; fourAbout: string }
/** Two pieces of a set give stats, four give something special. */
export const SETS: Record<SetId, GearSet> = {
  flame: { name: '焰心', colour: '#ff8a5c', two: { power: 10 }, twoAbout: '傷害 +10%', four: ['ember', 'trail'], fourStats: { power: 12 }, fourAbout: '餘燼與焰跡，傷害再 +12%' },
  tide: { name: '潮聲', colour: '#7fc8ff', two: { mana: 25, regen: 20 }, twoAbout: '魔力 +25，魔力回復 +20%', four: ['siphon', 'frostbite'], fourStats: { cool: 12 }, fourAbout: '虹吸與寒霜，技能冷卻 +12%' },
  rock: { name: '磐石', colour: '#c4b49a', two: { hp: 30, armor: 4 }, twoAbout: '生命 +30，減傷 +4%', four: ['ward', 'thorns'], fourStats: { hp: 50 }, fourAbout: '靈盾與反刺，生命再 +50' },
  wind: { name: '逐風', colour: '#a8f0c8', two: { speed: 5, haste: 7 }, twoAbout: '移動速度 +5%，攻擊速度 +7%', four: ['gale', 'riposte'], fourStats: { crit: 10 }, fourAbout: '疾風與乘隙，爆擊率 +10%' },
  twin: { name: '雙根', colour: '#ffd76a', two: { heal: 20, luck: 15 }, twoAbout: '治療效果 +20%，掉寶率 +15%', four: ['kin', 'bond'], fourStats: { hp: 30, power: 6 }, fourAbout: '同根與護衛，生命 +30，傷害 +6%' },
  night: { name: '無眠', colour: '#b79cff', two: { magic: 14 }, twoAbout: '魔法傷害 +14%', four: ['static', 'overflow'], fourStats: { magic: 16, area: 10 }, fourAbout: '靜電與滿溢，魔法傷害再 +16%，技能範圍 +10%' },
};

/** What a title or a mount adds, in words. */
export const gains = (stats: Partial<Record<Stat, number>>) => (Object.entries(stats) as [Stat, number][]).map(([s, v]) => `${STATS[s].name} +${v}${STATS[s].percent ? '%' : ''}`);

export const LOOT = {
  bag: 320,
  /** Chance that an enemy drops something, rolled for each player. Small ones use the second number. */
  chance: [0.08, 0.03],
  weights: [54, 31, 12, 2.7, 0.3],
  /** Share of drops that are weapons. */
  weapons: 0.3,
  /** How often a weapon drop is of a kind its owner is using. */
  familiar: 0.6,
  /** How often a rare or better piece of clothing belongs to a set. */
  set: 0.45,
  rarePerk: 0.4,
  life: 90,
  magnet: 58,
};

/**
 * Treasure from long ago that only bosses carry, rolled for each player. Whoever leaves without one
 * is luckier next time, and the very last fight always gives one.
 */
export const ANCIENT = { chance: 0.15, luck: 0.1, again: 0.03, /** Levels above the boss, and bonuses more than other gear of its rarity. */ levels: 2, extra: 1 };

/** Every fifth upgrade also adds a new random bonus. */
export const UPGRADE = { max: 10, stat: 0.05, bonusEvery: 5 };
export const salvageValue = (rarity: number, level: number, plus: number) => 2 + rarity * 4 + level + plus * 3;
/**
 * Bringing an old thing up to the level of its owner. It costs more the further behind it is, up to a limit.
 * A smith asks for less and does everything that is worn in one go.
 */
export const RAISE = { level: 1, steep: 0.08, smith: 0.7 };
export const raiseCost = (from: number, to: number, share = 1) => (to > from ? Math.ceil(Math.min(12 + to * 4, (to - from) * (RAISE.level + RAISE.steep * to)) * share) : 0);
export const upgradeCost = (rarity: number, level: number, plus: number) => (plus + 1) * (3 + rarity * 2 + level);

/**
 * Shared by both players. There is no highest level. Up to `soft` every level counts in full;
 * after that each one still helps, but less, so playing on never becomes pointless or silly.
 */
export const GROWTH = {
  soft: 100, after: 0.4, hp: 5, mana: 1, power: 0.02,
  /** Rises steeply through the first playthrough, then evenly, so that the third one ends near level 100. */
  xp: (level: number) => { const l = Math.min(level, 36); return Math.round(34 + l * 34 + l * l * 1.6 + (level - l) * 50); },
};
/** A friend's hero fights at most this far below or above the level of the host. */
export const VISIT = { below: 2, above: 2 };
export const grown = (level: number) => Math.min(level, GROWTH.soft) - 1 + Math.max(0, level - GROWTH.soft) * GROWTH.after;
/** Enemies more than `free` levels below the players give less experience, down to a tenth. */
export const LAGGING = { over: 1, free: 4, each: 0.12, least: 0.1 };
export const XP: Record<EnemyKind, number> = {
  moss: 6, thorn: 7, stump: 16, horn: 13, wisp: 10, sentry: 15, shade: 12, mimic: 13, crab: 13, prism: 14, moth: 12, imp: 12, gaze: 15, cog: 16, sign: 15, ray: 16,
  mole: 11, shield: 14, roller: 14, puppet: 14, angler: 14, puffer: 13, scorpion: 14, mirage: 15, bunny: 14, glass: 15,
  turtle: 17, fuse: 12, stalker: 17, maw: 17, hour: 16, dial: 17, claw: 16, tile: 16, hole: 17, saucer: 16,
  mite: 2, puff: 2, bat: 3, thief: 24, nest: 14, furnace: 40, egg: 1, totem: 2, arm: 4, boss: 60,
};
