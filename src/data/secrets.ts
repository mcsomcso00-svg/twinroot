// Nobody tells players that these exist. Each land hides one, and at its end stands a weapon like no other.
import type { EnemyKind, Perk, WeaponKind } from '../sim/types';

export type LegendId = 'duster' | 'abacus' | 'cents' | 'bamboo' | 'rubber' | 'fever' | 'icecream' | 'bulb' | 'packet' | 'roast' | 'cafe' | 'winds';
export type Gift = 'slap' | 'coins' | 'sure' | 'wave' | 'rain' | 'meteor' | 'nova' | 'bolt' | 'heal';
export interface Legend { kind: WeaponKind; name: string; about: string; gift: Gift; giftName: string; text: string; /** Works on every so many hits. */ every: number; perks: Perk[]; colour: string }
export const LEGENDS: Record<LegendId, Legend> = {
  duster: { kind: 'sword', name: '阿媽的雞毛撢', about: '全世界的英雄都怕過它', gift: 'slap', giftName: '聽唔聽話', text: '每 9 下，大範圍打一次手板', every: 9, perks: ['wave', 'riposte'], colour: '#ff8a5a' },
  abacus: { kind: 'hammer', name: '廟街金算盤', about: '一定計得到你條數', gift: 'coins', giftName: '埋單', text: '每 5 下，敲出精華和一圈震波', every: 5, perks: ['stomp', 'spree'], colour: '#ffd24a' },
  cents: { kind: 'daggers', name: '一蚊雞雙刀', about: '便宜，但是夠快', gift: 'sure', giftName: '執平貨', text: '每 8 下，下一擊必定爆擊並回體力', every: 8, perks: ['venom', 'execute'], colour: '#c8f0a0' },
  bamboo: { kind: 'spear', name: '曬衫竹', about: '上面還掛著一隻襪', gift: 'wave', giftName: '收衫喇', text: '每 6 下，往前掃出一道長長的風', every: 6, perks: ['gale', 'bloom'], colour: '#a8e08a' },
  rubber: { kind: 'bow', name: '橡筋弓', about: '射出去的都會彈回來', gift: 'rain', giftName: '彈完又彈', text: '每 10 下，六支箭從敵人身上彈開', every: 10, perks: ['split', 'hunted'], colour: '#ff9ac8' },
  fever: { kind: 'staff', name: '辣雞翼魔杖', about: '波板糖沾了辣醬', gift: 'meteor', giftName: '勁辣', text: '每 9 下，天上掉下一顆火球', every: 9, perks: ['ember', 'overflow'], colour: '#ff5a3a' },
  icecream: { kind: 'frost', name: '雪糕車的權杖', about: '聽到音樂就會排隊', gift: 'nova', giftName: '軟雪糕', text: '每 12 下，爆開一圈寒氣', every: 12, perks: ['frostbite', 'aegis'], colour: '#bfe8ff' },
  bulb: { kind: 'storm', name: '電燈膽', about: '永遠是第三個', gift: 'bolt', giftName: '好光', text: '每 8 下，三道雷劈向最近的敵人', every: 8, perks: ['static', 'siphon'], colour: '#fff06a' },
  packet: { kind: 'spirit', name: '利是封靈杖', about: '恭喜發財，身體健康', gift: 'heal', giftName: '身體健康', text: '每 14 下，替兩個人回血', every: 14, perks: ['kin', 'medic'], colour: '#ff4a4a' },
  roast: { kind: 'sabres', name: '燒味雙拼刀', about: '斬料！叉燒要半肥瘦', gift: 'slap', giftName: '斬料', text: '每 10 下，大範圍重重斬一次', every: 10, perks: ['drain', 'spree'], colour: '#ff9a4a' },
  cafe: { kind: 'triple', name: '茶餐廳三寶', about: '餐刀、牛油刀，還有一支叉', gift: 'nova', giftName: '走冰加兩蚊', text: '每 11 下，爆開一圈寒氣', every: 11, perks: ['frostbite', 'gale'], colour: '#ffe0a0' },
  winds: { kind: 'quad', name: '大四喜', about: '東南西北，四把都齊', gift: 'rain', giftName: '食糊', text: '每 12 下，六張牌從敵人身上飛開', every: 12, perks: ['static', 'riposte'], colour: '#7ae0a0' },
};
export const LEGEND_IDS = Object.keys(LEGENDS) as LegendId[];

/** What has to be done at a hidden place. */
export type Act = 'still' | 'jump' | 'roll' | 'offer' | 'night';
export const ACT = { r: 34, still: 4, jumps: 3, rolls: 3, offer: 12 };
export interface Secret { name: string; /** One hint for each of the three places, and one line for the end. */ hints: [string, string, string]; acts: [Act, Act, Act]; guard: { kind: EnemyKind; name: string }; legend: LegendId }
/** One for every land, in the order of the lands. */
export const SECRETS: Secret[] = [
  { name: '阿媽叫你返屋企食飯', hints: ['樹林深處有塊會發光的地，在上面跳三下，聽說會有人開門', '有股飯香，要天黑才飄得出來。天黑後站過去，別嘴饞', '雞毛飄過去了。在那裡打三個滾，她最討厭人弄髒衣服'], acts: ['jump', 'night', 'roll'], guard: { kind: 'stump', name: '門口的老樹樁' }, legend: 'duster' },
  { name: '天台失蹤的襪子', hints: ['樹頂的風會偷襪。找到發光的地方，打三個滾，把風抖出來', '晾衫的人很怕吵。站過去，一動也不要動', '繩子鬆了，跳三下，把它震下來'], acts: ['roll', 'still', 'jump'], guard: { kind: 'horn', name: '著咗襪的角獸' }, legend: 'bamboo' },
  { name: '海底的雪糕車', hints: ['海底有音樂聲。站在發光的地方不要動，聽清楚', '司機說要先付錢。拿出精華，按使用鍵', '排隊的規矩是跳三下報到'], acts: ['still', 'offer', 'jump'], guard: { kind: 'crab', name: '插隊的大蟹' }, legend: 'icecream' },
  { name: '一蚊雞也是錢', hints: ['沙裡埋著一枚硬幣。把精華放在發光的地方，它就肯出來', '硬幣滾走了，跟著打三個滾', '它停在那裡。站著等它自己開口'], acts: ['offer', 'roll', 'still'], guard: { kind: 'mimic', name: '收銀機' }, legend: 'cents' },
  { name: '第三個人', hints: ['月亮上有一盞沒有人要的燈。在它旁邊站著，陪它一下', '它說太亮了，睡不著。跳三下叫醒大家陪它', '付一點精華當電費，它就會跟你走'], acts: ['still', 'jump', 'offer'], guard: { kind: 'gaze', name: '交電費的眼睛' }, legend: 'bulb' },
  { name: '廟街的最後一檔', hints: ['火山下有人擺攤。先放下精華，表示有誠意', '檔主要驗身手，打三個滾給他看', '算盤響了。站著別動，讓他算完'], acts: ['offer', 'roll', 'still'], guard: { kind: 'sentry', name: '收租的石像' }, legend: 'abacus' },
  { name: '黑暗裡的紅封包', hints: ['黑暗中有人說恭喜。跳三下，回一句恭喜', '封包很薄。站著別走，別讓他覺得你嫌少', '最後要你先給他一封。拿出精華'], acts: ['jump', 'still', 'offer'], guard: { kind: 'shade', name: '催利是的影子' }, legend: 'packet' },
  { name: '遲到的橡筋', hints: ['有個鐘走慢了一秒。在發光的地方跳三下，把它震醒', '它說它睡得很好。站著別動，等它自己睜眼', '發條鬆了，打三個滾幫它上鏈'], acts: ['jump', 'still', 'roll'], guard: { kind: 'cog', name: '扭到盡的發條' }, legend: 'rubber' },
  { name: '凌晨四點的例牌', hints: ['有間餐廳只在天黑後開門。站到發光的地方等位', '夥計問你食咩，先付精華', '他說走冰要加兩蚊。跳三下表示不滿'], acts: ['night', 'offer', 'jump'], guard: { kind: 'sign', name: '凶神惡煞的夥計' }, legend: 'cafe' },
  { name: '第四張椅子', hints: ['星星那邊有人掉了一張牌。站在發光的地方，別驚動它', '牌滾遠了，打三個滾追上去', '要入座就先下注。拿出精華'], acts: ['still', 'roll', 'offer'], guard: { kind: 'ray', name: '遲到的第四個人' }, legend: 'winds' },
];
/** In later journeys the same places hold something else. */
export const legendOf = (land: number, cycle: number): LegendId => (cycle === 0 ? SECRETS[land].legend : LEGEND_IDS[(LEGEND_IDS.indexOf(SECRETS[land].legend) + cycle * 4) % LEGEND_IDS.length]);
export const GUARD = { size: 2.1, hp: 7, damage: 1.35, levels: 6 };
