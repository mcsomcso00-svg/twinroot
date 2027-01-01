// What each element adds to each ultimate. No two ultimates answer the same element in the same way,
// and without an element every one of them still has something of its own. The rules are in sim/twists.ts.
import type { Infusion, UltId } from './ults';

/** Kinds of extras. While the ultimate runs: ramp, grow, wide, cull. The others come when it is over. */
export type TwistKind = 'ramp' | 'grow' | 'wide' | 'cull'
  | 'ring' | 'trail' | 'rain' | 'seek' | 'wave' | 'split' | 'mark' | 'pull' | 'push' | 'post' | 'pools' | 'orbit' | 'chain' | 'echo' | 'again'
  | 'spread' | 'freeze' | 'stun' | 'weak'
  | 'feast' | 'shield' | 'rage' | 'mana' | 'haste' | 'fury' | 'stone' | 'crit' | 'guard';
export interface Twist { name: string; do: TwistKind; n: number }
type Row = [name: string, kind: TwistKind, n: number];

const ORDER: Infusion[] = ['none', 'fire', 'ice', 'storm', 'venom', 'spirit'];
/** Weapons that carry an element of their own never go without one. */
const six = (...rows: [Row, Row, Row, Row, Row, Row]) => make(ORDER, rows);
const five = (...rows: [Row, Row, Row, Row, Row]) => make(ORDER.slice(1), rows);
const make = (order: Infusion[], rows: Row[]) => Object.fromEntries(rows.map(([name, kind, n], i) => [order[i], { name, do: kind, n }])) as Partial<Record<Infusion, Twist>>;

const wet = (...rows: [Row, Row, Row, Row, Row, Row]) => make(['water', ...ORDER.slice(1)], rows);
const airy = (...rows: [Row, Row, Row, Row, Row, Row]) => make(['wind', ...ORDER.slice(1)], rows);

//                 none                       fire                       ice                        storm                        venom                       spirit
export const TWISTS: Record<UltId, Partial<Record<Infusion, Twist>>> = {
  // Water and wind first, then the others in the same order.
  flood: wet(['退潮', 'pull', 120], ['沸水', 'pools', 8], ['冰潮', 'freeze', 1.6], ['電魚', 'chain', 15], ['赤潮', 'spread', 90], ['潮汐祝福', 'feast', 1.5]),
  maelstrom: wet(['越捲越大', 'wide', 35], ['滾水', 'post', 8], ['冰渦', 'split', 13], ['電漩', 'orbit', 6], ['毒渦', 'mark', 22], ['水盾', 'shield', 21]),
  dragonrain: wet(['龍吟', 'push', 260], ['龍息', 'ring', 9], ['冰龍', 'rain', 8], ['雷龍', 'stun', 1.4], ['毒涎', 'pools', 8], ['甘露', 'mana', 55]),
  tornadoes: airy(['風尾', 'seek', 6], ['火旋', 'trail', 9], ['雪旋', 'ring', 11], ['雷旋', 'rain', 10], ['沙塵毒', 'weak', 11], ['順風', 'haste', 8]),
  sickles: airy(['越切越快', 'ramp', 4], ['火刃', 'mark', 17], ['霜刃', 'split', 9], ['電刃', 'chain', 17], ['毒刃', 'cull', 32], ['收刀', 'rage', 36]),
  eye: airy(['餘風', 'wave', 3], ['火風眼', 'orbit', 3], ['冰風眼', 'freeze', 1.8], ['雷風眼', 'stun', 1.6], ['毒風眼', 'post', 6.5], ['平靜', 'guard', 2.7]),
  blades: six(['刀刀見紅', 'ramp', 4], ['火蓮', 'ring', 8], ['霜痕', 'freeze', 2], ['連環電閃', 'chain', 6], ['十二道傷口', 'mark', 20], ['刃下留情', 'feast', 1.2]),
  rift: six(['闊斬', 'wide', 30], ['燎原', 'trail', 6], ['冰河式', 'wave', 2], ['裂空雷', 'rain', 4], ['腐月', 'pools', 3], ['月影隨行', 'seek', 6]),
  verdict: six(['收刀再補', 'echo', 2], ['天火', 'post', 4], ['冰鏡', 'split', 10], ['回電', 'rage', 20], ['見血封喉', 'cull', 35], ['定心', 'shield', 18]),
  skyfall: six(['地動', 'stun', 1.5], ['火山口', 'pools', 4], ['冰原', 'ring', 10], ['五雷轟頂', 'rain', 5], ['毒沼', 'post', 5], ['大地之盾', 'shield', 22]),
  faults: six(['震飛', 'push', 320], ['岩漿路', 'trail', 8], ['寒脈', 'stone', 6], ['地電', 'chain', 5], ['瘴氣', 'spread', 80], ['地靈', 'seek', 8]),
  whirl: six(['越轉越大', 'wide', 40], ['火流星', 'wave', 1], ['雪暴', 'freeze', 1.5], ['雷輪', 'orbit', 3], ['頭暈', 'weak', 8], ['迴氣', 'mana', 60]),
  shadow: six(['第十一刀', 'cull', 40], ['殘焰', 'mark', 18], ['霜影', 'split', 12], ['瞬雷', 'haste', 6], ['蝕骨', 'spread', 95], ['借命', 'feast', 2]),
  fans: six(['回收再用', 'again', 35], ['爆竹', 'ring', 12], ['碎冰', 'freeze', 2.5], ['引雷針', 'rain', 6], ['淬毒', 'mark', 24], ['蝶舞', 'seek', 10]),
  nails: six(['釘多手雜', 'grow', 12], ['連環爆', 'pools', 5], ['寒釘', 'stone', 4], ['導電', 'chain', 8], ['麻痺', 'stun', 2], ['安魂釘', 'shield', 14]),
  cross: six(['十字疊十字', 'echo', 3], ['火十字', 'ring', 6], ['冰十字', 'wave', 3], ['電網', 'pull', 130], ['雙頭蛇', 'seek', 5], ['心眼', 'crit', 4]),
  dance: six(['停不下來', 'ramp', 3], ['火舞', 'orbit', 4], ['雪舞', 'post', 3], ['快板', 'haste', 8], ['迷香', 'weak', 10], ['對舞', 'fury', 6]),
  moons: six(['大月亮', 'wide', 50], ['日月同輝', 'post', 6], ['寒月', 'split', 8], ['月下雷', 'rain', 7], ['毒月', 'cull', 30], ['滿月', 'feast', 1.6]),
  gate: six(['第四道門', 'push', 420], ['火門', 'wave', 3], ['冰門', 'freeze', 3], ['雷門', 'chain', 7], ['鬼門', 'pools', 4], ['玄門', 'guard', 1.5]),
  orbit: six(['三重奏', 'grow', 8], ['火環', 'orbit', 5], ['冰環', 'ring', 8], ['雷環', 'stun', 1.2], ['蛇環', 'trail', 8], ['靈環', 'mana', 80]),
  steps: six(['一步登天', 'crit', 5], ['三昧火', 'mark', 22], ['履冰', 'shield', 16], ['電光三步', 'rage', 25], ['毒三角', 'post', 4], ['踏靈', 'seek', 7]),
  wheel: six(['多輾一次', 'again', 40], ['真的有火', 'trail', 10], ['溜冰', 'stone', 5], ['摩擦起電', 'orbit', 4], ['廢氣超標', 'spread', 70], ['不暈車', 'shield', 20]),
  lotus: six(['第五片花瓣', 'stun', 2.2], ['紅蓮', 'pools', 6], ['雪蓮', 'rain', 5], ['雷蓮', 'pull', 150], ['黑蓮', 'ring', 8], ['白蓮', 'feast', 2.4]),
  kicks: six(['人多好打架', 'grow', 15], ['火腳印', 'ring', 10], ['冰雕', 'split', 14], ['殘影帶電', 'chain', 9], ['香港腳', 'weak', 6], ['分身有術', 'seek', 9]),
  dragon: six(['龍抬頭', 'push', 380], ['火龍槍', 'seek', 6], ['冰龍槍', 'wave', 4], ['雷龍槍', 'mark', 16], ['毒龍鑽', 'cull', 45], ['龍魂', 'fury', 8]),
  forest: six(['密林', 'echo', 4], ['燒山', 'post', 5], ['冰林', 'pools', 4], ['避雷針', 'rain', 8], ['毒竹林', 'trail', 6], ['竹影', 'guard', 2]),
  anchor: six(['漩渦', 'pull', 160], ['火柱', 'rain', 6], ['冰柱', 'ring', 12], ['雷柱', 'haste', 5], ['毒柱', 'pools', 5], ['龍宮', 'mana', 100]),
  arrows: six(['箭如雨下', 'ramp', 2], ['火箭雨', 'rain', 8], ['落冰雹', 'freeze', 1], ['雷箭', 'chain', 4], ['毒箭', 'mark', 28], ['靈羽', 'seek', 12]),
  sunshot: six(['回頭箭', 'again', 50], ['日蝕', 'ring', 14], ['冷箭', 'cull', 32], ['貫雷', 'pull', 110], ['蛇信', 'wave', 2], ['遠行', 'crit', 6]),
  crossbow: six(['自己上弦', 'rage', 30], ['火炮', 'split', 10], ['雪橇底座', 'stone', 7], ['大電池', 'post', 5], ['毒氣彈', 'spread', 110], ['工匠之魂', 'feast', 1]),
  sunfall: five(['日珥', 'orbit', 6], ['冰火', 'freeze', 2.2], ['太陽風', 'push', 360], ['黑子', 'pools', 6], ['暖陽', 'feast', 3]),
  serpent: five(['九頭', 'seek', 9], ['冰鱗', 'shield', 15], ['雷角', 'chain', 10], ['毒牙', 'mark', 32], ['祥龍', 'fury', 7]),
  procession: five(['餘燼', 'trail', 12], ['蒸氣', 'stun', 1.8], ['雷雨', 'rain', 9], ['酸雨', 'ring', 6], ['甘霖', 'mana', 70]),
  zero: five(['冷熱不均', 'mark', 26], ['永凍', 'freeze', 3.5], ['冰裂', 'chain', 11], ['凍瘡', 'weak', 12], ['冬眠', 'guard', 2.5]),
  icicles: five(['融冰', 'ring', 16], ['萬年冰', 'split', 16], ['冰電', 'stun', 2.6], ['寒毒', 'spread', 85], ['冰晶護符', 'shield', 24]),
  snowball: five(['火雪球', 'pools', 7], ['堆雪人', 'post', 6], ['靜電', 'pull', 140], ['黃色的雪', 'trail', 5], ['打雪仗', 'seek', 11]),
  wrath: five(['天火劫', 'rain', 10], ['冰雷', 'ring', 9], ['十五道', 'rage', 35], ['酸雷', 'cull', 25], ['雷公開恩', 'feast', 1.4]),
  orb: five(['火燒雲', 'wave', 4], ['冷光', 'pools', 5], ['大電球', 'orbit', 5], ['電鰻', 'seek', 7], ['充電寶', 'mana', 90]),
  cage: five(['火籠', 'post', 7], ['冰籠', 'freeze', 2.8], ['雷網', 'chain', 12], ['毒籠', 'mark', 30], ['籠中鳥', 'crit', 3]),
  souls: five(['鬼火', 'orbit', 7], ['寒魂', 'wave', 5], ['怨雷', 'haste', 7], ['中元節', 'spread', 100], ['再來一批', 'seek', 14]),
  grove: five(['火樹銀花', 'split', 12], ['聖誕樹', 'rain', 6], ['雷擊木', 'stun', 1], ['毒蘑菇', 'pools', 7], ['神木', 'shield', 30]),
  dolls: five(['燒衣', 'ring', 11], ['雪紙', 'stone', 8], ['符咒', 'chain', 3], ['紙醉', 'weak', 9], ['紙紮鋪', 'guard', 3]),
};

const THING: Record<Infusion, string> = { none: '氣勁', fire: '火', ice: '冰', storm: '雷', venom: '毒', spirit: '靈光', water: '水', wind: '風' };
const SKY: Record<Infusion, string> = { none: '光', fire: '火球', ice: '冰柱', storm: '落雷', venom: '毒液', spirit: '靈光', water: '水柱', wind: '風刃' };

/** One line about an extra, for the book. */
export function twistText({ do: kind, n }: Twist, by: Infusion): string {
  const it = THING[by];
  switch (kind) {
    case 'ramp': return `每打中一下，下一下多痛 ${n}%，最多多六成`;
    case 'grow': return `每多打到一隻，傷害多 ${n}%，最多多七成五`;
    case 'wide': return `範圍大 ${n}%`;
    case 'cull': return `血量低於 ${n}% 的敵人受到雙倍傷害`;
    case 'ring': return `結束時身邊一圈炸開 ${n} 團${it}`;
    case 'trail': return `打過的地方留下 ${n} 處${it}，隨後一起炸開`;
    case 'rain': return `結束時 ${n} 道${SKY[by]}對準敵人落下`;
    case 'seek': return `結束時放出 ${n} 道會自己找敵人的${it}`;
    case 'wave': return `結束時往前推出 ${n} 道${it}浪`;
    case 'split': return `結束時往四周射出 ${n} 枚碎片，穿過敵人`;
    case 'mark': return `打過的敵人都帶上印記，結束時一起引爆，威力 ${n}`;
    case 'pull': return `結束時把 ${n} 步內的敵人吸過來，再炸開`;
    case 'push': return `結束時把周圍的敵人全部震飛，力道 ${n}`;
    case 'post': return `原地留下一團${it}，${n} 秒內不停傷害附近的敵人`;
    case 'pools': return `地上留下 ${n} 灘${it}，踩到的敵人一直受傷`;
    case 'orbit': return `${n} 顆${it}球繞著你轉三秒多`;
    case 'chain': return `結束時一道${it}在敵人之間連跳 ${n} 下`;
    case 'echo': return `打過的敵人再被斬 ${n} 刀`;
    case 'again': return `結束後自動再放一次，威力 ${n}%`;
    case 'spread': return `打過的敵人爆出${it}霧，傳給 ${n} 步內的同伴`;
    case 'freeze': return `打過的敵人凍住 ${n} 秒，再碎裂受傷`;
    case 'stun': return `打過的敵人暈 ${n} 秒，並補上一記重擊`;
    case 'weak': return `打過的敵人 ${n} 秒內受到的傷害多一成二`;
    case 'feast': return `每打過一隻，兩人各回 ${n}% 血（最多算六隻，Boss 算四隻）`;
    case 'shield': return `結束時兩人都得到護盾，擋掉 ${n}% 血量的傷害`;
    case 'rage': return `結束時退回 ${n}% 大招能量`;
    case 'mana': return `結束時回復 ${n}% 靈力，體力全滿`;
    case 'haste': return `結束後 ${n} 秒內跑得更快、出手更快`;
    case 'fury': return `結束後 ${n} 秒內兩人傷害都提高`;
    case 'stone': return `結束後 ${n} 秒內兩人受到的傷害減少`;
    case 'crit': return `結束後 ${n} 秒內每一下都爆擊`;
    case 'guard': return `結束後 ${n} 秒內兩人都不會受傷`;
  }
}
