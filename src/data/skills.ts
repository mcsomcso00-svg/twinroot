// The skill tree. Every player has their own copy: five branches, each ending in something that never runs out.
import type { CoreSkill, Knack, Perk, SkillId, Stat } from '../sim/types';
import { ART } from './arts';

export interface SkillNode {
  id: string;
  branch: number;
  /** Place in the branch: row from the top, and column from -2 to 2. */
  row: number;
  col: number;
  name: string;
  about: string;
  ranks: number;
  /** Needs at least one rank in any of these. */
  needs: string[];
  /** Bonus for each rank. */
  stats?: Partial<Record<Stat | Knack, number>>;
  perk?: Perk;
  active?: CoreSkill;
}

export const BRANCHES = [
  { name: '鋒刃', about: '近戰', colour: '#ff8a5c' },
  { name: '獵手', about: '弓與陷阱', colour: '#9be07a' },
  { name: '秘術', about: '魔法', colour: '#b79cff' },
  { name: '守護', about: '防禦', colour: '#7fc8ff' },
  { name: '深根', about: '輔助與合作', colour: '#ffd76a' },
] as const;

export interface Active { name: string; about: string; cool: number; mana: number }
export const ACTIVES: Record<CoreSkill, Active> = {
  whirl: { name: '旋風斬', about: '原地旋轉，連續砍中四周的敵人', cool: 6, mana: 18 },
  leap: { name: '躍擊', about: '跳向目標，落地時砸傷周圍', cool: 7, mana: 18 },
  cry: { name: '戰吼', about: '兩人傷害 +25%，持續 8 秒', cool: 18, mana: 24 },
  volley: { name: '種子齊射', about: '朝前方射出九發貫穿的種子', cool: 6, mana: 20 },
  snare: { name: '荊棘陷阱', about: '丟出陷阱，抓住踩到的敵人並讓牠們受傷更重', cool: 8, mana: 18 },
  rain: { name: '箭雨', about: '讓一塊地方連續落下三秒的箭', cool: 11, mana: 28 },
  fireball: { name: '大火球', about: '一顆會爆炸並點燃敵人的大火球', cool: 3.5, mana: 18 },
  nova: { name: '冰霜新星', about: '凍住身邊所有的敵人', cool: 8, mana: 24 },
  chain: { name: '連鎖閃電', about: '閃電在七個敵人之間跳躍', cool: 5, mana: 22 },
  blink: { name: '閃現', about: '瞬間移動，並電傷落點旁的敵人', cool: 4, mana: 14 },
  meteor: { name: '隕石', about: '叫下一顆隕石，砸出一大片火', cool: 14, mana: 40 },
  shield: { name: '大地之盾', about: '兩人得到能吸收傷害的護盾，持續 10 秒', cool: 14, mana: 26 },
  stone: { name: '石膚', about: '5 秒內受傷減半，不會被推開', cool: 16, mana: 18 },
  quake: { name: '震地', about: '震傷並震暈四周的敵人，打斷牠們的攻擊', cool: 12, mana: 30 },
  flower: { name: '治癒之花', about: '種下一朵花，治療站在旁邊的兩人', cool: 15, mana: 28 },
  wind: { name: '順風', about: '10 秒內兩人跑得更快，體力回得更快', cool: 18, mana: 20 },
  treant: { name: '召喚樹靈', about: '叫出一隻小樹靈，替你打 14 秒', cool: 22, mana: 34 },
  stance: { name: '反擊架式', about: '擺好架式 1.6 秒：第一下攻擊被擋住，並反手斬倒四周', cool: 9, mana: 14 },
  turret: { name: '弩塔', about: '架起一座弩塔，自己射附近的敵人 10 秒', cool: 16, mana: 26 },
  slow: { name: '慢動作', about: '一圈時間變慢的地方：敵人和子彈都慢下來，5 秒', cool: 15, mana: 28 },
  taunt: { name: '嘲諷', about: '附近的敵人全部衝著你來，你得到護盾，牠們受傷更重', cool: 14, mana: 18 },
  recall: { name: '回溯', about: '留下一個影子；8 秒內再按一次，回到那裡，血量也變回去', cool: 16, mana: 20 },
};
/** Every skill there is, with the arts of the weapons. */
export const MOVES: Record<SkillId, Active> = { ...ACTIVES, ...ART };
/** Every rank after the first makes a skill this much stronger. */
export const RANK_POWER = 0.25;

export const WHIRL = { time: 0.9, every: 0.18, damage: 13, range: 50, moveFactor: 0.8 };
export const LEAP = { time: 0.5, far: 150, damage: 46, r: 58 };
export const CRY = { time: 8, power: 0.25, range: 260 };
export const VOLLEY = { count: 9, spread: 1.5, damage: 12, speed: 340 };
export const SNARE = { r: 46, damage: 26, time: 14, hold: 2.4, throw: 95 };
export const RAIN = { r: 72, time: 3, every: 0.25, damage: 8 };
export const FIREBALL = { damage: 46, burst: 54, speed: 300 };
export const NOVA = { damage: 26, r: 100, hold: 1.7 };
export const CHAIN = { damage: 30, jumps: 7, reach: 125, fade: 0.9 };
export const BLINK = { far: 135, damage: 20, r: 48 };
export const METEOR = { damage: 115, r: 78, wait: 0.75 };
export const SHIELD = { share: 0.24, time: 10, range: 260 };
export const STONE = { time: 5, share: 0.5 };
export const QUAKE = { damage: 32, r: 125, hold: 1.5 };
export const FLOWER = { time: 5, every: 0.5, heal: 0.045, range: 56 };
export const WIND = { time: 10, speed: 0.25, range: 260 };
export const TREANT = { time: 14, every: 0.85, damage: 17, speed: 105 };
export const STANCE = { time: 1.6, damage: 62, r: 74 };
export const TURRET = { time: 10, every: 0.5, damage: 7.5, range: 230 };
export const SLOW = { r: 98, time: 5, shots: 0.35 };
export const TAUNT = { r: 210, shield: 0.16, time: 6 };
export const RECALL = { time: 8, again: 0.6, damage: 30, r: 56 };
export const SPRITE = { every: 1.15, damage: 7 };

const n = (id: string, branch: number, row: number, col: number, name: string, about: string, ranks: number, needs: string, extra: Partial<SkillNode>): SkillNode =>
  ({ id, branch, row, col, name, about, ranks, needs: needs ? needs.split(' ') : [], ...extra });
const active = (id: string, branch: number, row: number, col: number, needs: string, skill: CoreSkill) =>
  n(id, branch, row, col, ACTIVES[skill].name, ACTIVES[skill].about, 3, needs, { active: skill });

export const SKILLS: SkillNode[] = [
  n('b1', 0, 0, 0, '磨刃', '近戰傷害 +7%', 5, '', { stats: { melee: 7 } }),
  active('b2', 0, 1, -1, 'b1', 'whirl'),
  n('b3', 0, 1, 1, '連綿', '攻擊速度 +5%', 3, 'b1', { stats: { haste: 5 } }),
  active('b7', 0, 2, -2, 'b2', 'leap'),
  n('b4', 0, 2, 0, '破綻', '爆擊率 +4%', 3, 'b2 b3', { stats: { crit: 4 } }),
  n('b5', 0, 2, 2, '劍氣', '近戰連擊的最後一下會射出劍氣', 1, 'b3', { perk: 'wave' }),
  n('b8', 0, 3, -2, '大開大合', '技能範圍 +8%', 3, 'b7', { stats: { area: 8 } }),
  n('b9', 0, 3, 0, '致命', '爆擊傷害 +15%', 3, 'b4', { stats: { critdmg: 15 } }),
  n('b10', 0, 3, 2, '巨力', '重擊傷害 +10%', 3, 'b5', { stats: { heavy: 10 } }),
  active('b11', 0, 4, -1, 'b8 b9', 'cry'),
  n('b12', 0, 4, 1, '嗜血', '造成傷害的 2% 變成生命', 1, 'b9 b10', { perk: 'drain' }),
  n('b13', 0, 5, -2, '怒火', '生命低於 40% 時傷害 +20%', 1, 'b11', { perk: 'rage' }),
  n('b6', 0, 5, 0, '收割', '對生命低於 35% 的敵人傷害 +25%', 1, 'b11 b12', { perk: 'execute' }),
  n('b14', 0, 5, 2, '連殺', '每次擊倒傷害 +3%，最多疊十層', 1, 'b12', { perk: 'spree' }),
  active('b16', 0, 6, -2, 'b13', 'stance'),
  n('b17', 0, 6, 2, '斬馬', '重擊傷害 +6%，爆擊率 +2%', 3, 'b14', { stats: { heavy: 6, crit: 2 } }),
  n('b15', 0, 6, 0, '鋒刃精通', '近戰傷害 +2%，沒有上限', 999, 'b13 b6 b14', { stats: { melee: 2 } }),

  n('s1', 1, 0, 0, '專注', '弓箭傷害 +7%', 5, '', { stats: { ranged: 7 } }),
  active('s2', 1, 1, -1, 's1', 'volley'),
  n('s3', 1, 1, 1, '快弦', '弓和法杖的發射速度 +6%', 3, 's1', { stats: { shot: 6 } }),
  active('s7', 1, 2, -2, 's2', 'snare'),
  n('s8', 1, 2, 0, '鷹眼', '爆擊率 +4%', 3, 's2 s3', { stats: { crit: 4 } }),
  n('s5', 1, 2, 2, '穿林', '每支箭多貫穿 1 個敵人，爆炸範圍 +25%', 1, 's3', { perk: 'pierce' }),
  n('s4', 1, 3, -2, '淬毒', '命中時有 25% 機會讓敵人中毒', 1, 's7', { perk: 'venom' }),
  n('s9', 1, 3, 0, '弱點', '爆擊傷害 +15%', 3, 's8', { stats: { critdmg: 15 } }),
  n('s10', 1, 3, 2, '裂箭', '箭命中後裂成兩支小箭', 1, 's5', { perk: 'split' }),
  active('s11', 1, 4, -1, 's4 s9', 'rain'),
  n('s12', 1, 4, 1, '輕裝', '移動速度 +3%', 3, 's9 s10', { stats: { speed: 3 } }),
  n('s13', 1, 5, -2, '獵印', '技能打中的敵人，6 秒內受傷 +12%', 1, 's11', { perk: 'hunted' }),
  n('s6', 1, 5, 0, '雙生', '連射的最後一發會多射兩發', 1, 's11 s12', { perk: 'twin' }),
  n('s14', 1, 5, 2, '乘隙', '躲開攻擊後，下一擊必定爆擊，並回復體力', 1, 's12', { perk: 'riposte' }),
  active('s16', 1, 6, -2, 's13', 'turret'),
  n('s17', 1, 6, 2, '百步', '弓箭傷害 +4%，爆擊傷害 +8%', 3, 's14', { stats: { ranged: 4, critdmg: 8 } }),
  n('s15', 1, 6, 0, '獵手精通', '弓箭傷害 +2%，沒有上限', 999, 's13 s6 s14', { stats: { ranged: 2 } }),

  n('m1', 2, 0, 0, '靈感', '魔法傷害 +7%', 5, '', { stats: { magic: 7 } }),
  active('m2', 2, 1, -1, 'm1', 'fireball'),
  n('m3', 2, 1, 1, '深井', '魔力上限 +15', 3, 'm1', { stats: { mana: 15 } }),
  n('m4', 2, 2, -2, '餘燼', '命中時有 25% 機會點燃敵人', 1, 'm2', { perk: 'ember' }),
  active('m5', 2, 2, 0, 'm2 m3', 'nova'),
  n('m6', 2, 2, 2, '靈流', '魔力回復 +15%', 3, 'm3', { stats: { regen: 15 } }),
  active('m7', 2, 3, -2, 'm4', 'chain'),
  n('m8', 2, 3, 0, '寒霜', '命中時有 25% 機會讓敵人變慢', 1, 'm5', { perk: 'frostbite' }),
  active('m9', 2, 3, 2, 'm6', 'blink'),
  n('m10', 2, 4, -1, '靜電', '命中時有 15% 機會落下閃電', 1, 'm7 m8', { perk: 'static' }),
  n('m11', 2, 4, 1, '虹吸', '擊倒敵人回復 6 點魔力', 1, 'm8 m9', { perk: 'siphon' }),
  active('m12', 2, 5, -2, 'm10', 'meteor'),
  n('m13', 2, 5, 0, '滿溢', '魔力高於七成時，魔法傷害 +25%', 1, 'm10 m11', { perk: 'overflow' }),
  n('m14', 2, 5, 2, '回音', '技能有 15% 機會不用等冷卻', 1, 'm11', { perk: 'echo' }),
  active('m16', 2, 6, -2, 'm12', 'slow'),
  n('m17', 2, 6, 2, '法力潮', '魔力上限 +12，魔力回復 +8%', 3, 'm14', { stats: { mana: 12, regen: 8 } }),
  n('m15', 2, 6, 0, '秘術精通', '魔法傷害 +2%，沒有上限', 999, 'm12 m13 m14', { stats: { magic: 2 } }),

  n('r1', 3, 0, 0, '厚皮', '生命上限 +14', 5, '', { stats: { hp: 14 } }),
  n('r4', 3, 1, -1, '樹皮', '減傷 +3%', 4, 'r1', { stats: { armor: 3 } }),
  active('g2', 3, 1, 1, 'r1', 'shield'),
  n('g3', 3, 2, -2, '反刺', '受傷時刺傷身邊的敵人', 1, 'r4', { perk: 'thorns' }),
  n('g4', 3, 2, 0, '沉著', '受傷後的無敵時間 +0.12 秒', 3, 'r4 g2', { stats: { grace: 12 } }),
  n('g5', 3, 2, 2, '靈盾', '每 12 秒擋下一次攻擊', 1, 'g2', { perk: 'ward' }),
  active('g6', 3, 3, -2, 'g3', 'stone'),
  n('g7', 3, 3, 0, '再生', '每秒回復 0.7% 生命', 1, 'g4', { perk: 'regrow' }),
  n('g8', 3, 3, 2, '魔力護體', '三成傷害改由魔力承受', 1, 'g5', { perk: 'aegis' }),
  n('g9', 3, 4, -1, '霜膚', '受傷時凍慢身邊的敵人', 1, 'g6 g7', { perk: 'frostskin' }),
  n('g10', 3, 4, 1, '壁壘', '生命 +10，減傷 +2%', 3, 'g7 g8', { stats: { hp: 10, armor: 2 } }),
  active('g11', 3, 5, -2, 'g9', 'quake'),
  n('r6', 3, 5, 0, '不屈', '每 90 秒一次，致命傷害會留下兩成生命', 1, 'g9 g10', { perk: 'last' }),
  n('g12', 3, 5, 2, '護衛', '兩人靠近時，都少受 12% 傷害', 1, 'g10', { perk: 'bond' }),
  active('g14', 3, 6, -2, 'g11', 'taunt'),
  n('g15', 3, 6, 2, '磐石', '減傷 +2%，無敵時間 +0.06 秒', 3, 'g12', { stats: { armor: 2, grace: 6 } }),
  n('g13', 3, 6, 0, '守護精通', '生命上限 +5，沒有上限', 999, 'g11 r6 g12', { stats: { hp: 5 } }),

  n('r3', 4, 0, 0, '輕步', '閃避體力消耗 -2，移動速度 +2%', 5, '', { stats: { dodge: 2, speed: 2 } }),
  active('r2', 4, 1, -1, 'r3', 'flower'),
  n('t2', 4, 1, 1, '悠長', '體力上限 +12', 3, 'r3', { stats: { stamina: 12 } }),
  n('t3', 4, 2, -2, '芬芳', '得到的治療 +12%', 3, 'r2', { stats: { heal: 12 } }),
  n('r5', 4, 2, 0, '同根', '靠近隊友時傷害 +15%；單人時固定 +8%', 1, 'r2 t2', { perk: 'kin' }),
  active('t4', 4, 2, 2, 't2', 'wind'),
  n('t5', 4, 3, -2, '花開', '擊倒敵人更容易掉落愛心', 1, 't3', { perk: 'bloom' }),
  n('t6', 4, 3, 0, '拾荒', '掉寶率 +12%', 3, 'r5', { stats: { luck: 12 } }),
  n('t7', 4, 3, 2, '疾風', '閃避後 2 秒內攻擊速度 +20%', 1, 't4', { perk: 'gale' }),
  active('t8', 4, 4, -1, 't5 t6', 'treant'),
  n('t9', 4, 4, 1, '踏葉', '跳躍落地時震傷周圍的敵人', 1, 't6 t7', { perk: 'stomp' }),
  n('t10', 4, 5, -2, '園丁', '救援快一倍，被救的人生命更多', 1, 't8', { perk: 'medic' }),
  n('t11', 4, 5, 0, '螢伴', '一隻螢火蟲跟著你，自己攻擊敵人', 1, 't8 t9', { perk: 'sprite' }),
  n('t12', 4, 5, 2, '靈動', '技能冷卻 +5%', 3, 't9', { stats: { cool: 5 } }),
  active('t14', 4, 6, -2, 't10', 'recall'),
  n('t15', 4, 6, 2, '福星', '掉寶率 +8%，治療 +6%', 3, 't12', { stats: { luck: 8, heal: 6 } }),
  n('t13', 4, 6, 0, '深根精通', '掉寶率 +2%，魔力上限 +3，沒有上限', 999, 't10 t11 t12', { stats: { luck: 2, mana: 3 } }),
];
export const SKILL = Object.fromEntries(SKILLS.map((s) => [s.id, s])) as Record<string, SkillNode>;
/** The place in the tree where each usable skill is learned. */
export const NODE_OF = Object.fromEntries(SKILLS.filter((s) => s.active).map((s) => [s.active!, s])) as Record<CoreSkill, SkillNode>;

/** Skill points by level: one each level, and one more every second level. */
export const pointsAt = (level: number) => level - 1 + Math.floor(level / 2);
