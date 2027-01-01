// Every ten levels a choice of three, and two ways to finish every skill of the tree.
import type { CoreSkill, Knack, Perk, Stat } from '../sim/types';

export interface Talent { name: string; about: string; perk?: Perk; stats?: Partial<Record<Stat | Knack, number>> }
const t = (name: string, about: string, perk?: Perk, stats?: Talent['stats']): Talent => ({ name, about, ...(perk ? { perk } : {}), ...(stats ? { stats } : {}) });
export const TALENTS: { level: number; of: [Talent, Talent, Talent] }[] = [
  { level: 10, of: [t('雙重閃避', '閃避完馬上再閃一次，不用體力', 'twostep'), t('爆炸藥水', '喝藥水時身邊炸開一圈', 'bang'), t('大胃王', '藥水多帶兩瓶', 'glutton')] },
  { level: 20, of: [t('存一招', '大招滿了還會繼續存，可以連放兩次', 'spare'), t('餘威', '放完大招 6 秒內，技能不用魔力，冷卻快一倍', 'after'), t('開場白', '遇到 Boss 時大招先滿一半', 'prologue')] },
  { level: 30, of: [t('第四下', '每放第四次技能，不用魔力，威力多一半', 'fourth'), t('企定定', '站著不動 1 秒後，傷害 +20%', 'still'), t('遊走', '走動時傷害 +10%，速度 +6%', 'roam')] },
  { level: 40, of: [t('乘勝追擊', '打斷 Boss 部位或令牠倒下時，魔力全滿、大招 +25', 'press'), t('獵頭', '對 Boss 和有名字的怪物傷害 +14%', 'headhunt'), t('清道夫', '對普通怪物傷害 +30%', 'sweeper')] },
  { level: 50, of: [t('借力', '剛好躲開攻擊，得到 8% 生命的護盾', 'dodgeshield'), t('子彈時間', '剛好躲開攻擊，周圍敵人慢下來，子彈停住', 'slowtime'), t('回氣', '剛好躲開攻擊，所有技能冷卻少 2 秒', 'rewind')] },
  { level: 60, of: [t('共鳴', '屬性反應威力多一半，反應時回 4 點魔力', 'resonance'), t('鐵布衫', '減傷 +9%，生命 +20', undefined, { armor: 9, hp: 20 }), t('玻璃大炮', '傷害 +20%，但受傷也多 15%', 'glass')] },
  { level: 70, of: [t('換手快攻', '換武器後 3 秒內傷害 +25%', 'swapper'), t('靈光一閃', '放技能時有 12% 機會，其他技能全部冷卻完', 'memory'), t('吸血鬼', '每擊倒一隻多回 7 點生命', undefined, { leech: 7 })] },
  { level: 80, of: [t('不死鳥', '每 120 秒一次，倒下時原地重生並炸開火焰', 'phoenix'), t('影子', '放技能後 1 秒，影子用三成五威力再放一次', 'shade'), t('登峰', '傷害 +10%、爆擊率 +6%、冷卻 -6%', undefined, { power: 10, crit: 6, cool: 6 })] },
];
export const TALENT_PERKS = ['twostep', 'bang', 'glutton', 'spare', 'after', 'prologue', 'fourth', 'still', 'roam', 'press', 'headhunt', 'sweeper', 'dodgeshield', 'slowtime', 'rewind', 'resonance', 'glass', 'swapper', 'memory', 'phoenix', 'shade'] as const satisfies Perk[];

/** What a finished skill can turn into. */
export type ForkKind = 'more' | 'quick' | 'cheap' | 'twice' | 'wide' | 'leech' | 'guard' | 'haste' | 'hush' | 'rage' | 'burn' | 'freeze' | 'wet' | 'mark' | 'long';
export interface Fork { name: string; do: ForkKind }
export const FORK_TEXT: Record<ForkKind, string> = {
  more: '威力 +35%', quick: '冷卻少四成', cheap: '耗魔少六成', twice: '半秒後再來一次，威力四成半', wide: '範圍大四成', leech: '放出時回 5% 生命',
  guard: '放出時得到 9% 生命的護盾', haste: '放出後 3 秒攻擊更快', hush: '清掉身邊飛來的子彈', rage: '放出時大招 +7', burn: '附近的敵人都著火', freeze: '附近的敵人都凍慢，小怪凍住', wet: '附近的敵人都濕透', mark: '附近的敵人 6 秒內受傷更重', long: '效果久一半',
};
const f = (...x: [string, ForkKind, string, ForkKind]): [Fork, Fork] => [{ name: x[0], do: x[1] }, { name: x[2], do: x[3] }];
export const FORKS: Record<CoreSkill, [Fork, Fork]> = {
  whirl: f('血旋風', 'leech', '火旋風', 'burn'), leap: f('重力跳', 'wide', '連環跳', 'quick'), cry: f('戰神吼', 'long', '怒吼', 'rage'), stance: f('鐵壁架式', 'guard', '獅子反擊', 'more'),
  volley: f('連發', 'twice', '速射', 'haste'), snare: f('大羅網', 'wide', '獵人印', 'mark'), rain: f('火箭雨', 'burn', '暴雨', 'more'), turret: f('重弩', 'more', '預備塔', 'quick'),
  fireball: f('孖寶火', 'twice', '巨無霸', 'wide'), nova: f('絕對冰環', 'freeze', '小冰環', 'quick'), chain: f('水電費', 'wet', '高壓電', 'more'), blink: f('瞬步', 'quick', '時空護罩', 'guard'), meteor: f('天火', 'burn', '一雙一對', 'twice'), slow: f('時間凝固', 'wide', '偷時間', 'haste'),
  shield: f('厚盾', 'more', '反彈盾', 'hush'), stone: f('不動如山', 'long', '活石', 'leech'), quake: f('餘震', 'twice', '大地裂', 'wide'), taunt: f('激將法', 'rage', '硬食', 'guard'),
  flower: f('大花園', 'wide', '花不用錢', 'cheap'), wind: f('長風', 'long', '順手牽羊', 'haste'), treant: f('老樹', 'more', '速生樹', 'quick'), recall: f('淨身回溯', 'hush', '連環回溯', 'quick'),
};
