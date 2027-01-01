// Every boss and what it can do. The moves themselves are in sim/boss.ts.
import type { BlockKind, BossId, EnemyKind, FieldKind, SkyKind } from '../sim/types';

export type MoveName = 'hop' | 'pound' | 'fan' | 'spiral' | 'burst' | 'rain' | 'charge' | 'sweep' | 'summon' | 'burrow' | 'walls' | 'grid' | 'marks' | 'pull' | 'blink' | 'chase' | 'star' | 'cage' | 'comet' | 'mix'
  | 'clones' | 'twin' | 'shell' | 'sacrifice' | 'eggs' | 'totems' | 'arms' | 'drop' | 'cover' | 'safe' | 'drift' | 'gloom' | 'mines' | 'fence' | 'march'
  | 'discs' | 'seek' | 'curl' | 'dive' | 'swap' | 'feast' | 'echo' | 'army'
  | 'rewind' | 'stop' | 'hands' | 'tether' | 'bounce' | 'mirror' | 'board' | 'link' | 'close' | 'split';
export interface Move {
  do: MoveName;
  /** Called out when it is used. */
  name?: string;
  /** How many times, or how many of them. */
  n?: number;
  /** Shockwaves that follow. They have to be jumped. */
  rings?: number;
  arms?: number;
  time?: number;
  /** What the move leaves on the ground. */
  field?: FieldKind;
  kind?: EnemyKind;
  /** For helpers and eggs. The first one is stronger than the rest. */
  kinds?: EnemyKind[];
  /** Obstacles that nothing breaks. */
  hard?: boolean;
  /** What a totem does. */
  totem?: 'heal' | 'guard' | 'gun';
  /** Two moves at the same time. Neither of them should walk. */
  with?: Move[];
}
/**
 * A boss changes when its health falls to this share. Quick shortens warnings, pause is the time between moves.
 * A share of 0 starts when its partner has fallen. Form is the body it has: 0 is the first one.
 */
export interface Stage { at: number; quick: number; pause: number; form?: number; moves: Move[];
  /** What it does first, the moment this stage begins. */
  first?: Move;
  /** Health it gets back, as a share of the full bar. */
  refill?: number;
  /** It falls over and seems to be beaten. */
  fake?: boolean;
  /** The bar becomes longer by this share. */
  grow?: number;
  /** How much of each hit gets through. A boss with a full bar again is soft. */
  soft?: number;
  /** Shown when something unexpected happens. */
  twist?: [string, string];
}
/** A new body in the middle of the fight. What is left out stays as it was. */
export interface Form { name: string; title: string; radius?: number; speed?: number; gap?: number; rooted?: boolean; colour?: number }
export interface BossPlan {
  id: BossId; name: string; title: string;
  hp: number; damage: number; radius: number; speed: number;
  /** Distance it likes to keep. */
  gap: number;
  colour: number;
  /** What it throws from the sky, and which obstacles it leaves. */
  sky: SkyKind; block: BlockKind;
  /** Stays where it is. */
  rooted?: boolean;
  /** Fights together with others that help it up when it falls. */
  trio?: boolean;
  /** The bodies after the first one. */
  forms: Form[];
  stages: Stage[];
}

const flat = (o: BossPlan) => [o, ...o.forms].reduce<(BossPlan & { form: number })[]>((all, f, i) => [...all, { ...(all[i - 1] ?? o), ...f, form: i }], []);
const BODIES = new Map<BossId, (BossPlan & { form: number })[]>();
/** Everything about a boss as it is in this stage, with the changes of its present form. */
export function bodyOf(id: BossId, stage: number) {
  let all = BODIES.get(id);
  if (!all) BODIES.set(id, (all = flat(BOSSES[id])));
  return all[BOSSES[id].stages[stage]?.form ?? 0];
}

const TIDE = { do: 'sweep', arms: 2, time: 3.6 } as const;

export const BOSSES: Record<BossId, BossPlan> = {
  // ---- the first land ----
  /** Swallows, spits, splits. */
  mire: {
    id: 'mire', name: '沼母・噗嚕', title: '吃掉了整片沼澤，還沒飽', hp: 1700, damage: 12, radius: 25, speed: 44, gap: 40, colour: 0x3fa9a6, sky: 'slime', block: 'coral',
    forms: [
      { name: '沼母・脹毒', title: '吞下去的東西開始發酵', radius: 28, speed: 50, colour: 0xa05ad0 },
      { name: '沼母・千口', title: '每一張嘴都在喊餓', radius: 31, speed: 60, colour: 0xe0486a },
    ],
    stages: [
      { at: 1, quick: 1, pause: 1.1, moves: [{ do: 'hop', n: 2, rings: 1, name: '泥跳' }, { do: 'rain', n: 5, field: 'slime', name: '沼雨' }, { do: 'fan', n: 2 }] },
      { at: 0.75, quick: 0.92, pause: 0.95, first: { do: 'eggs', kinds: ['moss', 'mite', 'mite'], n: 3, name: '吐卵' },
        moves: [{ do: 'hop', n: 3, rings: 1, name: '泥跳' }, { do: 'eggs', kinds: ['moss', 'mite', 'puff'], n: 2, name: '吐卵' }, { do: 'feast', name: '大口吞' }, { do: 'burst', n: 2 }] },
      { at: 0.5, form: 1, quick: 0.86, pause: 0.8, first: { do: 'twin', name: '裂成兩半' },
        moves: [{ do: 'comet', n: 2, field: 'slime', name: '毒囊墜落' }, { do: 'hop', n: 3, rings: 1 }, { do: 'seek', n: 4, name: '黏黏泡' }, { do: 'eggs', kinds: ['puff', 'puff', 'mite'], n: 2, name: '吐卵' }] },
      { at: 0.22, form: 2, quick: 0.8, pause: 0.65, moves: [{ do: 'pull', name: '千口齊吸' }, { do: 'hop', n: 4, rings: 1 }, { do: 'mix', with: [{ do: 'burst', n: 3 }, { do: 'rain', n: 5, field: 'slime' }], name: '沼澤翻胃' }, { do: 'feast', name: '大口吞' }] },
    ],
  },
  /** A garden of eyes: buds that feed it, hedges that divide the ring. */
  bloom: {
    id: 'bloom', name: '百瞳・赤蕊', title: '每片花瓣都在看你', hp: 2600, damage: 18, radius: 22, speed: 0, gap: 0, colour: 0xf2b63c, sky: 'petal', block: 'thorn', rooted: true,
    forms: [
      { name: '百瞳・荊冠', title: '花謝了，刺還在長', radius: 25, colour: 0xd0486a },
      { name: '百瞳・離土', title: '它把自己從地裡拔了出來', radius: 26, rooted: false, speed: 54, gap: 45, colour: 0x9a5ae0 },
    ],
    stages: [
      { at: 1, quick: 1, pause: 1, moves: [{ do: 'fan', n: 3 }, { do: 'curl', arms: 3, time: 2.6, name: '落花漩渦' }, { do: 'sweep', arms: 2, time: 3.2, name: '赤蕊凝視' }, { do: 'burrow', n: 1 }] },
      { at: 0.75, quick: 0.92, pause: 0.85, first: { do: 'totems', n: 3, totem: 'heal', name: '花苞供養' },
        moves: [{ do: 'curl', arms: 4, time: 3, name: '落花漩渦' }, { do: 'fence', n: 1, name: '荊棘迴廊' }, { do: 'marks', n: 2 }, { do: 'burrow', n: 2 }] },
      { at: 0.5, form: 1, quick: 0.86, pause: 0.75, first: { do: 'safe', n: 2, name: '百瞳怒視' },
        moves: [{ do: 'cage', n: 2, name: '荊籠' }, { do: 'totems', n: 2, totem: 'heal', name: '花苞供養' }, { do: 'sweep', arms: 3, time: 3.6, name: '赤蕊凝視' }, { do: 'safe', n: 2, name: '百瞳怒視' }, { do: 'fan', n: 4 }] },
      { at: 0.22, form: 2, grow: 0.2, twist: ['連根拔起', '它把根裡的養分全吸了上來，血條變長了'], quick: 0.8, pause: 0.6,
        moves: [{ do: 'charge', n: 3 }, { do: 'hop', n: 3, rings: 1 }, { do: 'mix', with: [{ do: 'curl', arms: 2, time: 3 }, { do: 'marks', n: 2 }], name: '萬瞳亂舞' }, { do: 'star', n: 3, name: '根須八方' }] },
    ],
  },
  /** Stone: boulders to hide behind, and to make it run into. */
  stump: {
    id: 'stump', name: '老樁・磐木', title: '站了一千年，第一次邁步', hp: 2050, damage: 16, radius: 27, speed: 40, gap: 45, colour: 0x9a8a78, sky: 'rock', block: 'rock',
    forms: [
      { name: '老樁・燃心', title: '樹心裡一直有一把火', radius: 28, speed: 52, colour: 0xff8a3a },
      { name: '老樁・山骨', title: '樹皮燒盡，露出底下的山', radius: 32, speed: 46, colour: 0x7ad0e0 },
    ],
    stages: [
      { at: 1, quick: 1, pause: 1, first: { do: 'drop', n: 4, name: '落石陣' }, moves: [{ do: 'pound', rings: 2 }, { do: 'charge', n: 2, name: '蠻橫衝撞' }, { do: 'drop', n: 4, name: '落石陣' }] },
      { at: 0.75, quick: 0.92, pause: 0.9, first: { do: 'cover', name: '山崩・躲到石頭後面' },
        moves: [{ do: 'pound', rings: 3 }, { do: 'charge', n: 3, name: '蠻橫衝撞' }, { do: 'cover', name: '山崩' }, { do: 'pull', name: '地吸' }] },
      { at: 0.5, form: 1, quick: 0.86, pause: 0.75, first: { do: 'shell', name: '岩皮' },
        moves: [{ do: 'charge', n: 3, field: 'fire', name: '燃燒衝撞' }, { do: 'comet', n: 3, field: 'fire', name: '火山彈' }, { do: 'pound', rings: 3 }, { do: 'drop', n: 5, name: '落石陣' }] },
      { at: 0.22, form: 2, quick: 0.8, pause: 0.65, first: { do: 'fence', n: 2, hard: true, name: '山脈隆起' },
        moves: [{ do: 'star', n: 3, name: '裂地八方' }, { do: 'hop', n: 3, rings: 1 }, { do: 'cover', name: '山崩' }, { do: 'mix', with: [{ do: 'grid', n: 2 }, { do: 'burst', n: 2 }], name: '山骨共鳴' }] },
    ],
  },
  /** A king with an army, two faces, and a death that is not one. */
  crown: {
    id: 'crown', name: '枯心王', title: '曾經是森林的心跳', hp: 3600, damage: 22, radius: 25, speed: 50, gap: 70, colour: 0xe6cf66, sky: 'root', block: 'root',
    forms: [
      { name: '枯心王・裂面', title: '面具裂開了，後面沒有臉', radius: 27, speed: 56, colour: 0xb07af0 },
      { name: '枯心王・萬枝', title: '整座森林借他最後一次手', radius: 31, speed: 60, colour: 0xff5a6a },
    ],
    stages: [
      { at: 1, quick: 1, pause: 0.9, moves: [{ do: 'pound', rings: 2 }, { do: 'fan', n: 3 }, { do: 'grid', n: 2, name: '根脈縱橫' }] },
      { at: 0.8, quick: 0.92, pause: 0.8, first: { do: 'army', kinds: ['sentry', 'mite', 'mite', 'mite'], name: '枯心軍・一個將軍帶一群小兵' },
        moves: [{ do: 'sweep', arms: 2, time: 4, name: '王權之光' }, { do: 'marks', n: 2, name: '點名' }, { do: 'army', kinds: ['wisp', 'mite', 'mite'], name: '枯心軍' }, { do: 'charge', n: 2 }, { do: 'fence', n: 1, name: '根牆' }] },
      { at: 0.6, form: 1, quick: 0.86, pause: 0.7, first: { do: 'clones', n: 2, name: '三張臉' },
        moves: [{ do: 'cage', n: 2, name: '根籠' }, { do: 'curl', arms: 3, time: 3 }, { do: 'clones', n: 2, name: '三張臉' }, { do: 'comet', n: 3, name: '枯枝墜' }, { do: 'swap', name: '換位' }] },
      { at: 0.35, form: 1, quick: 0.82, pause: 0.6, first: { do: 'sacrifice', name: '剜心' },
        moves: [{ do: 'hop', n: 3, rings: 1 }, { do: 'sacrifice', name: '剜心' }, { do: 'safe', n: 2, name: '王的審判' }, { do: 'mix', with: [{ do: 'fan', n: 3 }, { do: 'rain', n: 6 }] }] },
      { at: 0.06, form: 2, fake: true, refill: 1, soft: 1.8, twist: ['枯心王倒下了……？', '森林把命還給了他，血條補滿了'], quick: 0.76, pause: 0.5,
        moves: [{ do: 'star', n: 4, name: '萬枝穿心' }, { do: 'hop', n: 4, rings: 1 }, { do: 'march', arms: 4, name: '枯根行軍' }, { do: 'mix', with: [{ do: 'curl', arms: 3, time: 3 }, { do: 'marks', n: 2 }], name: '最後的手' }, { do: 'pull', name: '心跳' }] },
    ],
  },
  // ---- the desert ----
  worm: {
    id: 'worm', name: '裂砂・千足', title: '沙海是牠的胃', hp: 4000, damage: 27, radius: 25, speed: 46, gap: 60, colour: 0xd9a05a, sky: 'sand', block: 'bone',
    forms: [
      { name: '裂砂・赤甲', title: '舊的殼裝不下牠了', radius: 28, speed: 56, colour: 0xe0583a },
      { name: '裂砂・天蝕', title: '沙海裝不下牠了', radius: 30, speed: 70, gap: 95, colour: 0xc080ff },
    ],
    stages: [
      { at: 1, quick: 1, pause: 0.8, moves: [{ do: 'burrow', n: 3, name: '潛沙' }, { do: 'fan', n: 3 }, { do: 'rain', n: 7, field: 'sand', name: '落沙' }] },
      { at: 0.8, quick: 0.92, pause: 0.7, first: { do: 'drop', n: 5, name: '白骨林' },
        moves: [{ do: 'burrow', n: 3, rings: 1, name: '潛沙' }, { do: 'drift', time: 5, name: '沙暴・躲在骨頭後面' }, { do: 'charge', n: 3, field: 'sand', name: '千足奔' }, { do: 'drop', n: 3, name: '白骨林' }] },
      { at: 0.6, form: 1, quick: 0.85, pause: 0.6, first: { do: 'twin', name: '斷尾重生' },
        moves: [{ do: 'chase', n: 4, name: '沙底獵殺' }, { do: 'burrow', n: 4, rings: 1 }, { do: 'mines', n: 7, name: '流沙陷坑' }, { do: 'army', kinds: ['shade', 'mite', 'mite', 'mite'], name: '寄生蟲群' }] },
      { at: 0.4, form: 1, quick: 0.8, pause: 0.55, moves: [{ do: 'burrow', n: 5, rings: 1, name: '潛沙' }, { do: 'drift', time: 6, name: '沙暴' }, { do: 'shell', name: '赤甲閉合' }, { do: 'mix', with: [{ do: 'burst', n: 3 }, { do: 'chase', n: 2 }], name: '翻江倒沙' }] },
      { at: 0.2, form: 2, grow: 0.25, twist: ['蛻殼', '牠比剛才長了一截，血條也是'], quick: 0.74, pause: 0.45, first: { do: 'dive', n: 3, name: '天蝕俯衝' },
        moves: [{ do: 'comet', n: 5, field: 'sand', name: '隕沙' }, { do: 'charge', n: 5 }, { do: 'dive', n: 3, name: '天蝕俯衝' }, { do: 'mix', with: [{ do: 'curl', arms: 3, time: 3 }, { do: 'rain', n: 6, field: 'sand' }], name: '沙海倒灌' }, { do: 'mines', n: 8, name: '流沙陷坑' }] },
    ],
  },
  // ---- the sky ----
  sun: {
    id: 'sun', name: '日輪守', title: '白晝的門衛', hp: 2500, damage: 26, radius: 21, speed: 52, gap: 45, colour: 0xffb04a, sky: 'light', block: 'moon',
    forms: [
      { name: '日蝕・噬月', title: '他把月亮的光也戴上了', radius: 25, speed: 62, colour: 0xff6a3a },
      { name: '日蝕・無光', title: '白晝用完了', radius: 27, speed: 70, colour: 0xc04aff },
    ],
    stages: [
      { at: 1, quick: 1, pause: 1.3, moves: [{ do: 'charge', n: 2, field: 'fire', name: '日冕突進' }, { do: 'pound', rings: 1 }, { do: 'rain', n: 5, field: 'fire', name: '正午' }] },
      { at: 0.6, quick: 0.94, pause: 1.1, moves: [{ do: 'charge', n: 3, field: 'fire', name: '日冕突進' }, { do: 'discs', n: 5, name: '日輪迴旋' }, { do: 'march', arms: 3, name: '日光柱' }] },
      { at: 0, form: 1, refill: 1, soft: 1.45, twist: ['日蝕', '他吞下了月亮，血條補滿了'], quick: 0.76, pause: 0.55, first: { do: 'shell', name: '日冕護身' },
        moves: [{ do: 'charge', n: 3, field: 'fire' }, { do: 'march', arms: 4, name: '日光柱' }, { do: 'sweep', arms: 3, time: 3.4, name: '日刃' }, { do: 'discs', n: 7, name: '日輪迴旋' }, { do: 'clones', n: 2, name: '幻日' }] },
      { at: 0.25, form: 2, quick: 0.72, pause: 0.45, first: { do: 'gloom', time: 12, name: '白晝熄滅' },
        moves: [{ do: 'star', n: 4, field: 'fire', name: '墜日' }, { do: 'safe', n: 3, name: '日全蝕' }, { do: 'mix', with: [{ do: 'curl', arms: 3, time: 3 }, { do: 'rain', n: 6, field: 'fire' }], name: '焚天' }, { do: 'charge', n: 4, field: 'fire' }] },
    ],
  },
  moon: {
    id: 'moon', name: '月輪守', title: '黑夜的門衛', hp: 2250, damage: 24, radius: 20, speed: 44, gap: 130, colour: 0x8fb4ff, sky: 'star', block: 'moon',
    forms: [
      { name: '月蝕・吞日', title: '她把太陽的光也戴上了', radius: 24, speed: 54, colour: 0xe08aff },
      { name: '月蝕・血月', title: '黑夜不打算結束', radius: 26, speed: 62, gap: 90, colour: 0xff4a6a },
    ],
    stages: [
      { at: 1, quick: 1, pause: 1.4, moves: [{ do: 'blink', name: '月步' }, { do: 'curl', arms: 2, time: 2.2, name: '月暈' }, { do: 'marks', n: 1 }, { do: 'fan', n: 2 }] },
      { at: 0.6, quick: 0.94, pause: 1.2, moves: [{ do: 'swap', name: '陰晴圓缺' }, { do: 'curl', arms: 3, time: 2.4, name: '月暈' }, { do: 'seek', n: 4, name: '追月' }, { do: 'cage', n: 1, name: '月牢' }] },
      { at: 0, form: 1, refill: 1, soft: 1.45, twist: ['月蝕', '她吞下了太陽，血條補滿了'], quick: 0.76, pause: 0.55, first: { do: 'shell', name: '月暈護身' },
        moves: [{ do: 'curl', arms: 4, time: 3, name: '月暈' }, { do: 'walls', n: 3, name: '潮汐' }, { do: 'clones', n: 3, name: '水中月' }, { do: 'sweep', arms: 4, time: 3.4, name: '月刃' }, { do: 'swap', name: '陰晴圓缺' }, { do: 'comet', n: 4, name: '落星' }] },
      { at: 0.25, form: 2, quick: 0.72, pause: 0.45, first: { do: 'sacrifice', name: '血月獻祭' },
        moves: [{ do: 'blink', name: '月步' }, { do: 'safe', n: 3, name: '月全蝕' }, { do: 'mix', with: [{ do: 'walls', n: 3 }, { do: 'marks', n: 2 }], name: '血潮' }, { do: 'seek', n: 7, name: '追月' }, { do: 'sweep', arms: 5, time: 3.4, name: '月刃' }] },
    ],
  },
  // ---- the volcano ----
  forge: {
    id: 'forge', name: '鎔爐・巨匠', title: '還在打造沒有人要的王冠', hp: 4300, damage: 25, radius: 28, speed: 44, gap: 50, colour: 0xff6a3a, sky: 'anvil', block: 'anvil',
    forms: [
      { name: '鎔爐・熾心', title: '爐門關不起來了', radius: 30, speed: 54, colour: 0xffa03a },
      { name: '鎔爐・白熱', title: '他把自己打成了那頂王冠', radius: 34, speed: 58, colour: 0xfff0b0 },
    ],
    stages: [
      { at: 1, quick: 1, pause: 0.8, moves: [{ do: 'pound', rings: 2, field: 'fire' }, { do: 'grid', n: 2, field: 'fire', name: '澆鑄' }, { do: 'drop', n: 3, hard: true, name: '落砧' }] },
      { at: 0.8, quick: 0.9, pause: 0.7, first: { do: 'totems', n: 2, totem: 'gun', name: '鑄砲' },
        moves: [{ do: 'charge', n: 3, field: 'fire', name: '火車頭' }, { do: 'sweep', arms: 3, time: 4, name: '噴爐' }, { do: 'totems', n: 2, totem: 'gun', name: '鑄砲' }, { do: 'marks', n: 2, field: 'fire' }] },
      { at: 0.6, form: 1, quick: 0.84, pause: 0.6, first: { do: 'shell', name: '熔甲' },
        moves: [{ do: 'comet', n: 4, field: 'fire', name: '鐵水墜' }, { do: 'hop', n: 3, rings: 1, field: 'fire' }, { do: 'sacrifice', name: '拿自己當柴' }, { do: 'army', kinds: ['imp', 'imp', 'puff', 'puff'], name: '火花成兵' }] },
      { at: 0.4, form: 1, quick: 0.79, pause: 0.52, moves: [{ do: 'grid', n: 4, name: '澆鑄' }, { do: 'mines', n: 8, name: '火藥桶' }, { do: 'cage', n: 3 }, { do: 'mix', with: [TIDE, { do: 'rain', n: 7 }], name: '敲打不停' }, { do: 'shell', name: '熔甲' }] },
      { at: 0.2, form: 2, grow: 0.35, twist: ['白熱', '他把王冠打進自己身體，血條變長了'], quick: 0.73, pause: 0.42, first: { do: 'march', arms: 5, name: '萬錘齊落' },
        moves: [{ do: 'star', n: 4, field: 'fire', name: '王冠八角' }, { do: 'hop', n: 5, rings: 1, field: 'fire' }, { do: 'mix', with: [{ do: 'burst', n: 4 }, { do: 'chase', n: 3 }] }, { do: 'march', arms: 5, name: '萬錘齊落' }, { do: 'safe', n: 2, name: '開爐・站到冷鐵上' }] },
    ],
  },
  // ---- the great tree ----
  spider: {
    id: 'spider', name: '織木・八針', title: '把整棵樹縫在一起的那隻', hp: 3900, damage: 23, radius: 25, speed: 60, gap: 60, colour: 0xe0a060, sky: 'web', block: 'web',
    forms: [
      { name: '織木・裂殼', title: '縫線一條一條斷了', radius: 27, speed: 68, colour: 0xe0503a },
      { name: '織木・空繭', title: '繭裡的那個，現在長好翅膀了', radius: 28, speed: 78, gap: 85, colour: 0xd8f0ff },
    ],
    stages: [
      { at: 1, quick: 1, pause: 0.8, moves: [{ do: 'charge', n: 2, name: '穿針' }, { do: 'rain', n: 6, field: 'slime', name: '黏絲雨' }, { do: 'fan', n: 3 }, { do: 'dive', n: 2, name: '垂絲' }] },
      { at: 0.8, quick: 0.92, pause: 0.72, first: { do: 'eggs', kinds: ['shade', 'mite', 'mite', 'mite'], n: 4, name: '產卵・趁孵化前打破' },
        moves: [{ do: 'fence', n: 2, name: '結網' }, { do: 'dive', n: 3, name: '垂絲' }, { do: 'eggs', kinds: ['moss', 'mite', 'mite'], n: 3, name: '產卵' }, { do: 'charge', n: 3, name: '穿針' }] },
      { at: 0.6, form: 1, quick: 0.86, pause: 0.62, first: { do: 'clones', n: 2, name: '繭中替身' },
        moves: [{ do: 'cage', n: 2, field: 'slime', name: '縫合' }, { do: 'charge', n: 4, name: '穿針' }, { do: 'seek', n: 6, name: '遊絲' }, { do: 'army', kinds: ['horn', 'mite', 'mite', 'mite', 'mite'], name: '傾巢而出' }] },
      { at: 0.4, form: 1, quick: 0.8, pause: 0.55, moves: [{ do: 'grid', n: 3, name: '經緯' }, { do: 'dive', n: 4, name: '垂絲' }, { do: 'feast', name: '吃掉孩子' }, { do: 'eggs', kinds: ['moss', 'mite', 'puff'], n: 4, name: '產卵' }, { do: 'mix', with: [{ do: 'fan', n: 4 }, { do: 'rain', n: 6, field: 'slime' }], name: '八針齊落' }] },
      { at: 0.2, form: 2, refill: 0.55, soft: 1.35, twist: ['破繭', '空繭裡的東西活了，血量回來一大半'], quick: 0.75, pause: 0.45,
        moves: [{ do: 'blink', name: '振翅' }, { do: 'comet', n: 5, name: '繭落' }, { do: 'star', n: 4, name: '裂翅' }, { do: 'mix', with: [{ do: 'curl', arms: 3, time: 3 }, { do: 'marks', n: 2 }], name: '鱗粉' }, { do: 'dive', n: 4, name: '垂絲' }] },
    ],
  },
  // ---- the sea ----
  kraken: {
    id: 'kraken', name: '潮母・萬腕', title: '迷宮是她放下的手', hp: 4400, damage: 28, radius: 28, speed: 0, gap: 0, colour: 0x5ab0e0, sky: 'water', block: 'coral', rooted: true,
    forms: [
      { name: '潮母・墨衣', title: '海水變黑了', radius: 31, colour: 0x7a5ae0 },
      { name: '潮母・深淵', title: '她站起來了，海退了一步', radius: 34, rooted: false, speed: 44, gap: 60, colour: 0x3affc8 },
    ],
    stages: [
      { at: 1, quick: 1, pause: 0.8, first: { do: 'arms', n: 3, name: '萬腕' }, moves: [{ do: 'sweep', arms: 2, time: 3.4, name: '巨腕橫掃' }, { do: 'grid', n: 2 }, { do: 'burst', n: 3 }, { do: 'arms', n: 3, name: '萬腕' }] },
      { at: 0.8, quick: 0.92, pause: 0.7, first: { do: 'drop', n: 4, name: '珊瑚礁' },
        moves: [{ do: 'drift', time: 5.5, name: '漲潮・躲在珊瑚後面' }, { do: 'walls', n: 3, name: '浪牆' }, { do: 'burrow', n: 2, rings: 1 }, { do: 'army', kinds: ['crab', 'crab', 'puff'], name: '蟹兵' }, { do: 'drop', n: 3, name: '珊瑚礁' }] },
      { at: 0.6, form: 1, quick: 0.86, pause: 0.6, first: { do: 'gloom', time: 14, name: '墨幕' },
        moves: [{ do: 'chase', n: 4, field: 'ink', name: '暗流' }, { do: 'safe', n: 2, name: '深海水壓・進氣泡裡' }, { do: 'arms', n: 4, name: '萬腕' }, { do: 'pound', rings: 4, name: '漩渦' }, { do: 'gloom', time: 12, name: '墨幕' }] },
      { at: 0.4, form: 1, quick: 0.8, pause: 0.54, moves: [{ do: 'shell', name: '貝殼閉合' }, { do: 'burrow', n: 3, rings: 1 }, { do: 'mix', with: [TIDE, { do: 'burst', n: 3 }], name: '巨腕亂舞' }, { do: 'drift', time: 6, name: '漲潮' }, { do: 'safe', n: 3, name: '深海水壓' }] },
      { at: 0.2, form: 2, refill: 0.6, soft: 1.4, twist: ['她站起來了', '整片海流回她身體，血量回來一大半'], quick: 0.75, pause: 0.45, first: { do: 'arms', n: 5, name: '萬腕' },
        moves: [{ do: 'hop', n: 3, rings: 1 }, { do: 'march', arms: 4, name: '天降水柱' }, { do: 'star', n: 4, name: '深淵裂痕' }, { do: 'mix', with: [{ do: 'curl', arms: 3, time: 3.2 }, { do: 'chase', n: 3 }], name: '大渦流' }, { do: 'pull', name: '漩渦心' }] },
    ],
  },
  // ---- the moon ----
  hare: {
    id: 'hare', name: '月兔・搗夢', title: '搗碎了月亮，還說不夠細', hp: 4000, damage: 26, radius: 22, speed: 66, gap: 70, colour: 0xdfe8ff, sky: 'mallet', block: 'moon',
    forms: [
      { name: '月兔・狂杵', title: '牠忘了自己在搗什麼', radius: 25, speed: 76, colour: 0xb08aff },
      { name: '月兔・蝕夢', title: '月亮的背面一直是牠', radius: 28, speed: 84, colour: 0xff4a7a },
    ],
    stages: [
      { at: 1, quick: 1, pause: 0.7, moves: [{ do: 'hop', n: 3, rings: 1, name: '搗月' }, { do: 'discs', n: 3, name: '飛杵' }, { do: 'burst', n: 2 }] },
      { at: 0.8, quick: 0.9, pause: 0.62, first: { do: 'clones', n: 3, name: '月影分身・有影子的才是真的' },
        moves: [{ do: 'hop', n: 4, rings: 1, name: '搗月' }, { do: 'clones', n: 3, name: '月影分身' }, { do: 'curl', arms: 3, time: 3 }, { do: 'marks', n: 2 }] },
      { at: 0.6, form: 1, quick: 0.84, pause: 0.55, moves: [{ do: 'comet', n: 4, name: '天降巨杵' }, { do: 'hop', n: 5, rings: 1, name: '搗月' }, { do: 'swap', name: '夢裡換位' }, { do: 'discs', n: 6, name: '飛杵' }, { do: 'drop', n: 4, name: '月岩' }] },
      { at: 0.4, form: 1, quick: 0.79, pause: 0.5, first: { do: 'gloom', time: 12, name: '關燈' },
        moves: [{ do: 'safe', n: 3, name: '月落' }, { do: 'clones', n: 4, name: '月影分身' }, { do: 'dive', n: 3, name: '從月亮跳下來' }, { do: 'mix', with: [{ do: 'burst', n: 3 }, { do: 'rain', n: 7 }], name: '碎月' }, { do: 'sweep', arms: 4, time: 3.4 }] },
      { at: 0.05, form: 2, fake: true, refill: 0.8, soft: 1.6, twist: ['月兔睡著了……？', '牠只是裝死，醒來時血量幾乎補滿'], quick: 0.73, pause: 0.42,
        moves: [{ do: 'hop', n: 6, rings: 1, name: '搗夢' }, { do: 'march', arms: 5, name: '萬杵' }, { do: 'comet', n: 6, name: '天降巨杵' }, { do: 'mix', with: [{ do: 'curl', arms: 4, time: 3 }, { do: 'marks', n: 2 }], name: '夢魘' }, { do: 'swap', name: '夢裡換位' }] },
    ],
  },
  // ---- the last one ----
  /** Learns: from the players, and from everybody who fell before it. */
  nameless: {
    id: 'nameless', name: '第三顆種子', title: '沒有人替它取過名字', hp: 6000, damage: 30, radius: 22, speed: 62, gap: 80, colour: 0xc77af0, sky: 'star', block: 'root',
    forms: [
      { name: '第三顆種子・萌芽', title: '它學會了你們的樣子', radius: 25, speed: 66, colour: 0x7affa0 },
      { name: '第三顆種子・盛開', title: '路過的每片大地，它都要一點顏色', radius: 28, speed: 70, colour: 0xffc04a },
      { name: '無名之樹', title: '那麼，就讓它成為第一棵', radius: 33, speed: 58, gap: 60, colour: 0xff4a8a },
    ],
    stages: [
      { at: 1, quick: 0.95, pause: 0.7, moves: [{ do: 'blink', name: '無名之影' }, { do: 'fan', n: 4 }, { do: 'charge', n: 3 }, { do: 'discs', n: 4, name: '年輪' }] },
      { at: 0.86, quick: 0.9, pause: 0.64, first: { do: 'echo', n: 1 }, moves: [{ do: 'grid', n: 3 }, { do: 'curl', arms: 4, time: 3.2, name: '發芽' }, { do: 'echo', n: 1 }, { do: 'hop', n: 3, rings: 1 }] },
      { at: 0.72, form: 1, quick: 0.85, pause: 0.58, first: { do: 'clones', n: 2, name: '兩個你' },
        moves: [{ do: 'echo', n: 2 }, { do: 'clones', n: 3, name: '兩個你' }, { do: 'comet', n: 4, name: '落種' }, { do: 'swap', name: '借你的位置' }, { do: 'fence', n: 2, name: '根牆' }] },
      { at: 0.57, form: 1, quick: 0.81, pause: 0.54, first: { do: 'sacrifice', name: '剝皮' },
        moves: [{ do: 'sweep', arms: 4, time: 4, name: '年輪之光' }, { do: 'echo', n: 2 }, { do: 'army', kinds: ['shade', 'gaze', 'mite', 'mite', 'mite'], name: '沒有名字的孩子' }, { do: 'shell', name: '種皮' }, { do: 'safe', n: 2, name: '無聲' }] },
      { at: 0.42, form: 2, quick: 0.77, pause: 0.48, first: { do: 'totems', n: 3, totem: 'guard', name: '三根護枝・先打斷它們' },
        moves: [{ do: 'star', n: 4, field: 'fire', name: '七色' }, { do: 'echo', n: 2 }, { do: 'march', arms: 5, name: '星落成林' }, { do: 'mix', with: [TIDE, { do: 'rain', n: 8 }] }, { do: 'totems', n: 2, totem: 'heal', name: '供養' }] },
      { at: 0.27, form: 2, quick: 0.74, pause: 0.44, first: { do: 'gloom', time: 14, name: '沒有天空' },
        moves: [{ do: 'echo', n: 3 }, { do: 'cage', n: 4, name: '根籠' }, { do: 'cover', name: '大寂靜' }, { do: 'mix', with: [{ do: 'curl', arms: 3, time: 3 }, { do: 'marks', n: 2 }] }, { do: 'dive', n: 4, name: '從天而降' }] },
      { at: 0.05, form: 3, fake: true, refill: 1, soft: 1.9, grow: 0.2, twist: ['結束了……？', '它替自己取了名字。血條補滿，還變長了'], quick: 0.7, pause: 0.38,
        moves: [{ do: 'hop', n: 4, rings: 2, name: '第一棵樹的腳步' }, { do: 'echo', n: 3 }, { do: 'star', n: 5, field: 'void', name: '虛無生根' }, { do: 'mix', with: [{ do: 'sweep', arms: 3, time: 4 }, { do: 'comet', n: 4 }], name: '開天' }, { do: 'march', arms: 6, name: '星落成林' }, { do: 'mix', with: [{ do: 'curl', arms: 4, time: 3.2 }, { do: 'chase', n: 3 }], name: '落地' }] },
    ],
  },
  // ---- the city whose clock stopped ----
  /** Everything it does has to do with time: it runs back, stands still, or strikes the hour. */
  tick: {
    id: 'tick', name: '守鐘人・遲遲', title: '它說時間還沒到，已經說了一百年', hp: 5300, damage: 32, radius: 23, speed: 54, gap: 60, colour: 0xffc860, sky: 'anvil', block: 'anvil',
    forms: [
      { name: '守鐘人・脫班', title: '發條鬆了，它也不裝了', radius: 26, speed: 64, colour: 0xff8a4a },
      { name: '守鐘人・零時', title: '十二點整。誰都不准走', radius: 29, speed: 60, colour: 0x8ab0ff },
    ],
    stages: [
      { at: 1, quick: 0.98, pause: 0.75, moves: [{ do: 'hands', n: 9, arms: 1, name: '走針' }, { do: 'fan', n: 3 }, { do: 'charge', n: 2, name: '趕時間' }, { do: 'discs', n: 4, name: '飛齒輪' }] },
      { at: 0.82, quick: 0.92, pause: 0.66, first: { do: 'rewind', n: 1, name: '時光倒流・別站在走過的路上' },
        moves: [{ do: 'rewind', n: 2, name: '時光倒流' }, { do: 'hands', n: 11, arms: 1, name: '走針' }, { do: 'march', arms: 4, name: '整點報時' }, { do: 'hop', n: 3, rings: 1 }] },
      { at: 0.62, form: 1, quick: 0.86, pause: 0.58, first: { do: 'stop', n: 1, name: '時間停止・它們會再動起來' },
        moves: [{ do: 'stop', n: 2, name: '時間停止' }, { do: 'charge', n: 4, name: '趕時間' }, { do: 'rewind', n: 2, name: '時光倒流' }, { do: 'drop', n: 4, name: '掉零件' }, { do: 'army', kinds: ['cog', 'mite', 'mite', 'mite'], name: '發條兵，起立' }] },
      { at: 0.4, form: 1, quick: 0.8, pause: 0.52, first: { do: 'sacrifice', name: '拆自己的零件' },
        moves: [{ do: 'mix', with: [{ do: 'hands', n: 10, arms: 1 }, { do: 'rain', n: 7 }], name: '趕點' }, { do: 'stop', n: 2, name: '時間停止' }, { do: 'safe', n: 2, name: '下課鐘' }, { do: 'hop', n: 4, rings: 1 }, { do: 'fence', n: 2, name: '齒輪牆' }] },
      { at: 0.05, form: 2, fake: true, refill: 0.75, soft: 1.6, twist: ['鐘停了……？', '它把自己撥回一小時前，血量又回來了'], quick: 0.74, pause: 0.42,
        moves: [{ do: 'rewind', n: 3, name: '時光倒流' }, { do: 'mix', with: [{ do: 'hands', n: 12, arms: 2 }, { do: 'marks', n: 2 }], name: '十二點整' }, { do: 'stop', n: 3, name: '時間停止' }, { do: 'march', arms: 6, name: '整點報時' }, { do: 'dive', n: 3, name: '鐘擺墜落' }] },
    ],
  },
  // ---- the market that never sleeps ----
  /** Eats dreams and sells them again. */
  neon: {
    id: 'neon', name: '食夢貘・霓霓', title: '你的夢，它收現金', hp: 5900, damage: 33, radius: 25, speed: 58, gap: 55, colour: 0xff5ac0, sky: 'star', block: 'moon',
    forms: [
      { name: '食夢貘・加班', title: '全部招牌一起亮了', radius: 28, speed: 68, colour: 0x5af0ff },
      { name: '食夢貘・醒不來', title: '你以為你已經醒了', radius: 31, speed: 74, colour: 0xb06aff },
    ],
    stages: [
      { at: 1, quick: 0.95, pause: 0.7, moves: [{ do: 'bounce', n: 5, name: '彈彈燈' }, { do: 'pound', rings: 1, name: '壓枕頭' }, { do: 'seek', n: 5, name: '追夢' }, { do: 'fan', n: 4 }] },
      { at: 0.82, quick: 0.9, pause: 0.62, first: { do: 'tether', n: 1, name: '電線纏身・快跑，把它扯斷' },
        moves: [{ do: 'tether', n: 2, name: '電線纏身' }, { do: 'bounce', n: 7, name: '彈彈燈' }, { do: 'charge', n: 3, name: '夢遊' }, { do: 'pull', name: '吸走你的夢' }] },
      { at: 0.62, form: 1, quick: 0.84, pause: 0.56, first: { do: 'mirror', time: 6, name: '左右不分・方向全部相反' },
        moves: [{ do: 'mirror', time: 6, name: '左右不分' }, { do: 'curl', arms: 4, time: 3, name: '跑馬燈' }, { do: 'tether', n: 2, name: '電線纏身' }, { do: 'comet', n: 4, name: '招牌掉下來' }, { do: 'clones', n: 3, name: '數羊' }] },
      { at: 0.4, form: 1, quick: 0.79, pause: 0.5, first: { do: 'gloom', time: 12, name: '停電' },
        moves: [{ do: 'mix', with: [{ do: 'bounce', n: 6 }, { do: 'rain', n: 7 }], name: '大減價' }, { do: 'cover', name: '全場燈光' }, { do: 'swap', name: '換你做夢' }, { do: 'eggs', kinds: ['sign', 'puff', 'puff'], n: 3, name: '孵夢' }, { do: 'sweep', arms: 3, time: 3.6, name: '霓虹管' }] },
      { at: 0.05, form: 2, fake: true, refill: 0.85, soft: 1.6, twist: ['睡著了……？', '你們才剛睡著。這是第二個夢，牠的血又滿了'], quick: 0.72, pause: 0.4,
        moves: [{ do: 'mix', with: [{ do: 'mirror', time: 5 }, { do: 'hop', n: 4, rings: 1 }], name: '顛倒夢' }, { do: 'mix', with: [{ do: 'tether', n: 2 }, { do: 'burst', n: 3 }], name: '電線纏身' }, { do: 'bounce', n: 10, name: '彈彈燈' }, { do: 'march', arms: 6, name: '跑馬燈' }, { do: 'star', n: 4, field: 'void', name: '鬧鐘響了' }] },
    ],
  },
  // ---- three missing one: the very last fight ----
  /** The one that rushes. */
  red: {
    id: 'red', name: '紅中・赤翼', title: '三缺一，就缺你', hp: 2000, damage: 25, radius: 20, speed: 70, gap: 50, colour: 0xff4a3a, sky: 'fire', block: 'bone', trio: true,
    forms: [{ name: '紅中・上火', title: '輸了三圈，它開始認真', radius: 23, speed: 80, colour: 0xff8a2a }],
    stages: [
      { at: 1, quick: 0.92, pause: 0.7, moves: [{ do: 'charge', n: 2, name: '碰！' }, { do: 'fan', n: 3 }, { do: 'link', n: 2, name: '三角光牢' }, { do: 'hop', n: 2, rings: 1 }] },
      { at: 0.66, quick: 0.86, pause: 0.62, moves: [{ do: 'charge', n: 4, field: 'fire', name: '碰！碰！' }, { do: 'chase', n: 2, field: 'fire' }, { do: 'link', n: 3, name: '三角光牢' }, { do: 'comet', n: 3, field: 'fire', name: '火牌' }] },
      { at: 0.33, form: 1, quick: 0.8, pause: 0.55, first: { do: 'star', n: 3, field: 'fire', name: '滿堂紅' }, moves: [{ do: 'star', n: 3, field: 'fire', name: '滿堂紅' }, { do: 'charge', n: 5, field: 'fire', name: '碰！碰！碰！' }, { do: 'link', n: 3, name: '三角光牢' }, { do: 'hop', n: 4, rings: 1 }] },
    ],
  },
  /** The one that keeps the money, and its friends alive. */
  green: {
    id: 'green', name: '青發・金牙', title: '發財了，但不是你', hp: 2150, damage: 23, radius: 21, speed: 52, gap: 110, colour: 0x3ad07a, sky: 'rock', block: 'moon', trio: true,
    forms: [{ name: '青發・暴富', title: '它連骰子都買下來了', radius: 24, speed: 58, colour: 0xc8e04a }],
    stages: [
      { at: 1, quick: 0.95, pause: 0.8, moves: [{ do: 'bounce', n: 5, name: '擲骰子' }, { do: 'rain', n: 6 }, { do: 'link', n: 2, name: '三角光牢' }, { do: 'seek', n: 4 }] },
      { at: 0.66, quick: 0.9, pause: 0.7, moves: [{ do: 'bounce', n: 7, name: '擲骰子' }, { do: 'comet', n: 3, name: '金元寶' }, { do: 'march', arms: 4, name: '發發發' }, { do: 'army', kinds: ['ray', 'mite', 'mite'], name: '請人代打' }] },
      { at: 0.33, form: 1, quick: 0.82, pause: 0.6, first: { do: 'drop', n: 5, name: '砸錢' }, moves: [{ do: 'drop', n: 5, name: '砸錢' }, { do: 'bounce', n: 9, name: '擲骰子' }, { do: 'march', arms: 6, name: '發發發' }, { do: 'rain', n: 8 }, { do: 'link', n: 3, name: '三角光牢' }] },
    ],
  },
  /** Has no face of its own, and turns the floor into a table. */
  white: {
    id: 'white', name: '白板・無字', title: '上面什麼都沒寫，因為還沒輪到你', hp: 2050, damage: 24, radius: 20, speed: 58, gap: 85, colour: 0x7ab8ff, sky: 'star', block: 'ice', trio: true,
    forms: [{ name: '白板・有字', title: '寫上了你們的名字', radius: 23, speed: 66, colour: 0xb89aff }],
    stages: [
      { at: 1, quick: 0.95, pause: 0.78, moves: [{ do: 'board', n: 2, name: '牌桌・站在沒亮的格子' }, { do: 'burst', n: 2 }, { do: 'link', n: 2, name: '三角光牢' }, { do: 'comet', n: 2 }] },
      { at: 0.66, quick: 0.9, pause: 0.68, moves: [{ do: 'board', n: 3, name: '牌桌' }, { do: 'clones', n: 2, name: '同花' }, { do: 'curl', arms: 3, time: 2.6 }, { do: 'burst', n: 3 }] },
      { at: 0.33, form: 1, quick: 0.82, pause: 0.58, first: { do: 'board', n: 4, name: '牌桌' }, moves: [{ do: 'board', n: 4, name: '牌桌' }, { do: 'swap', name: '換位子' }, { do: 'burst', n: 4 }, { do: 'link', n: 3, name: '三角光牢' }, { do: 'stop', n: 1, name: '暗牌' }] },
    ],
  },
  /** All three in one body. It comes apart and grows together again, and knows what nobody before it knew. */
  triad: {
    id: 'triad', name: '大三元', title: '三隻合成一隻，三個頭吵成一團', hp: 6800, damage: 30, radius: 32, speed: 60, gap: 65, colour: 0xffe07a, sky: 'star', block: 'bone',
    forms: [
      { name: '大三元・槓上開花', title: '六隻手，每隻都在摸牌', radius: 34, speed: 66, colour: 0xff7ab0 },
      { name: '字一色', title: '桌子翻了，天也翻了', radius: 36, speed: 70, colour: 0x6a7aff },
      { name: '十三么・終局', title: '最後一張牌，是你們', radius: 39, speed: 74, colour: 0xff3a5a },
    ],
    stages: [
      { at: 1, quick: 0.92, pause: 0.66, first: { do: 'close', n: 2, name: '收桌・從外往內的波，跳！' },
        moves: [{ do: 'close', n: 3, name: '收桌' }, { do: 'board', n: 3, name: '牌桌' }, { do: 'charge', n: 3, name: '三頭衝撞' }, { do: 'bounce', n: 7, name: '擲骰子' }, { do: 'fan', n: 4 }] },
      { at: 0.86, quick: 0.87, pause: 0.6, first: { do: 'split', name: '拆牌・趕快打散三個分身' },
        moves: [{ do: 'split', name: '拆牌' }, { do: 'stop', n: 2, name: '暗牌' }, { do: 'march', arms: 5, name: '發發發' }, { do: 'hop', n: 4, rings: 1, name: '拍桌' }, { do: 'rewind', n: 2, name: '悔棋' }] },
      { at: 0.7, form: 1, quick: 0.83, pause: 0.54, first: { do: 'mix', with: [{ do: 'close', n: 3 }, { do: 'rain', n: 8 }], name: '槓！' },
        moves: [{ do: 'mix', with: [{ do: 'close', n: 3 }, { do: 'rain', n: 8 }], name: '槓！' }, { do: 'tether', n: 2, name: '牽牌' }, { do: 'board', n: 4, name: '牌桌' }, { do: 'comet', n: 5, field: 'fire', name: '火牌' }, { do: 'split', name: '拆牌' }] },
      { at: 0.55, form: 1, quick: 0.79, pause: 0.5, first: { do: 'mirror', time: 6, name: '反手牌・方向全部相反' },
        moves: [{ do: 'mix', with: [{ do: 'mirror', time: 6 }, { do: 'board', n: 2 }], name: '反手牌' }, { do: 'hands', n: 12, arms: 2, name: '輪莊' }, { do: 'totems', n: 3, totem: 'guard', name: '莊家的籌碼・先打碎' }, { do: 'sweep', arms: 4, time: 4 }, { do: 'dive', n: 4, name: '天胡' }] },
      { at: 0.4, form: 2, quick: 0.75, pause: 0.45, first: { do: 'split', name: '拆牌' },
        moves: [{ do: 'mix', with: [{ do: 'stop', n: 2 }, { do: 'marks', n: 2 }], name: '暗槓' }, { do: 'split', name: '拆牌' }, { do: 'safe', n: 3, name: '流局' }, { do: 'star', n: 5, field: 'void', name: '字字誅心' }, { do: 'close', n: 5, name: '收桌' }, { do: 'rewind', n: 3, name: '悔棋' }] },
      { at: 0.24, form: 2, quick: 0.72, pause: 0.41, first: { do: 'gloom', time: 12, name: '熄燈' },
        moves: [{ do: 'mix', with: [{ do: 'hands', n: 12, arms: 2 }, { do: 'comet', n: 4 }], name: '翻桌' }, { do: 'cover', name: '亮牌' }, { do: 'mix', with: [{ do: 'tether', n: 2 }, { do: 'curl', arms: 3, time: 3 }], name: '牽牌' }, { do: 'board', n: 5, name: '牌桌' }, { do: 'echo', n: 2 }] },
      { at: 0.05, form: 3, fake: true, refill: 1, soft: 1.9, grow: 0.25, twist: ['流局……？', '它摸到了最後一張牌：十三么。血條補滿，還變長了'], quick: 0.68, pause: 0.36, first: { do: 'split', name: '最後一次拆牌' },
        moves: [{ do: 'mix', with: [{ do: 'close', n: 4 }, { do: 'bounce', n: 8 }], name: '海底撈月' }, { do: 'mix', with: [{ do: 'board', n: 4 }, { do: 'burst', n: 4 }], name: '滿桌' }, { do: 'stop', n: 3, name: '時間到，亮牌' }, { do: 'mix', with: [{ do: 'mirror', time: 5 }, { do: 'march', arms: 6 }], name: '天翻地覆' }, { do: 'hop', n: 5, rings: 2, name: '拍桌' }, { do: 'split', name: '拆牌' }, { do: 'mix', with: [{ do: 'hands', n: 12, arms: 2 }, { do: 'marks', n: 3 }], name: '十三么' }] },
    ],
  },
  // ---- the sacred beasts, and somebody with a cart ----
  /** Comes out of a steamer and goes straight up. */
  azure: {
    id: 'azure', name: '青龍・蒸雲', title: '睡在蒸籠裡三百年，剛剛好熟', hp: 3600, damage: 24, radius: 24, speed: 62, gap: 70, colour: 0x4ac8a0, sky: 'water', block: 'coral',
    forms: [
      { name: '青龍・出籠', title: '蓋子頂不住了', radius: 26, speed: 70, colour: 0x3aa8e8 },
      { name: '青龍・萬里', title: '整片天都是牠的點心紙', radius: 29, speed: 80, colour: 0xe8d04a },
    ],
    stages: [
      { at: 1, quick: 1, pause: 0.85, moves: [{ do: 'drift', n: 4, name: '雲海' }, { do: 'dive', n: 2, name: '穿雲' }, { do: 'fan', n: 3 }, { do: 'curl', arms: 3, time: 2.6, name: '捲蒸氣' }] },
      { at: 0.75, quick: 0.92, pause: 0.74, first: { do: 'gloom', time: 9, name: '滿場蒸氣' },
        moves: [{ do: 'dive', n: 3, name: '穿雲' }, { do: 'march', arms: 4, name: '逐籠開' }, { do: 'seek', n: 5, name: '灌湯珠' }, { do: 'drift', n: 5, name: '雲海' }] },
      { at: 0.5, form: 1, quick: 0.86, pause: 0.64, first: { do: 'comet', n: 3, name: '掟蒸籠' },
        moves: [{ do: 'comet', n: 4, name: '掟蒸籠' }, { do: 'dive', n: 3, name: '穿雲' }, { do: 'walls', n: 4, name: '點心牆' }, { do: 'mix', with: [{ do: 'curl', arms: 3, time: 3 }, { do: 'rain', n: 5 }], name: '大風大雨' }] },
      { at: 0.24, form: 2, grow: 0.15, twist: ['還未收市', '牠把剩下的蒸氣一口吸回去，血條變長了'], quick: 0.79, pause: 0.52,
        moves: [{ do: 'dive', n: 4, name: '穿雲' }, { do: 'star', n: 4, name: '八方來風' }, { do: 'march', arms: 6, name: '逐籠開' }, { do: 'mix', with: [{ do: 'sweep', arms: 2, time: 3.4 }, { do: 'rain', n: 6 }], name: '龍吸水' }] },
    ],
  },
  /** White as paint, and its stripes roll down like shop shutters. */
  tiger: {
    id: 'tiger', name: '白虎・鐵閘', title: '十點收舖，過時不候', hp: 4600, damage: 29, radius: 25, speed: 78, gap: 46, colour: 0xe8ecf4, sky: 'sword', block: 'anvil',
    forms: [
      { name: '白虎・通宵', title: '閘門只拉了一半', radius: 27, speed: 88, colour: 0x8ab0ff },
      { name: '白虎・拆閘', title: '今晚誰都別想落閘', radius: 30, speed: 98, colour: 0xff8a3a },
    ],
    stages: [
      { at: 1, quick: 1, pause: 0.75, moves: [{ do: 'charge', n: 2, name: '撲' }, { do: 'hop', n: 2, rings: 1, name: '震閘' }, { do: 'grid', n: 2, name: '鐵閘花' }, { do: 'discs', n: 3, name: '飛爪' }] },
      { at: 0.76, quick: 0.9, pause: 0.64, first: { do: 'walls', n: 5, name: '落閘' },
        moves: [{ do: 'charge', n: 3, name: '撲' }, { do: 'fence', n: 2, name: '半掩門' }, { do: 'blink', name: '閃身入閘' }, { do: 'grid', n: 3, name: '鐵閘花' }] },
      { at: 0.5, form: 1, quick: 0.84, pause: 0.55, first: { do: 'army', kinds: ['horn', 'mite', 'mite', 'mite'], name: '街坊貓' },
        moves: [{ do: 'discs', n: 6, name: '飛爪' }, { do: 'charge', n: 4, name: '撲' }, { do: 'mix', with: [{ do: 'grid', n: 3 }, { do: 'chase', n: 2 }], name: '夜市清場' }, { do: 'pound', rings: 2, name: '拍檯' }] },
      { at: 0.22, form: 2, quick: 0.76, pause: 0.42, moves: [{ do: 'charge', n: 5, name: '撲' }, { do: 'close', name: '拉閘收舖' }, { do: 'mix', with: [{ do: 'star', n: 3 }, { do: 'marks', n: 2 }], name: '火花四濺' }, { do: 'blink', name: '閃身入閘' }] },
    ],
  },
  /** Its tail is a street of lanterns. */
  scarlet: {
    id: 'scarlet', name: '朱雀・燈籠', title: '提著燈等了很久，等到自己著火', hp: 5000, damage: 30, radius: 23, speed: 66, gap: 90, colour: 0xff5a3a, sky: 'fire', block: 'thorn',
    forms: [
      { name: '朱雀・元宵', title: '燈謎猜錯要罰', radius: 25, speed: 72, colour: 0xffa03a },
      { name: '朱雀・重燃', title: '灰還是熱的', radius: 28, speed: 80, colour: 0xff4a9a },
    ],
    stages: [
      { at: 1, quick: 1, pause: 0.72, moves: [{ do: 'spiral', arms: 3, time: 2.6, name: '燈舞' }, { do: 'dive', n: 2, name: '俯衝' }, { do: 'rain', n: 6, field: 'fire', name: '灑金' }, { do: 'chase', n: 2, name: '火尾' }] },
      { at: 0.78, quick: 0.91, pause: 0.62, first: { do: 'totems', n: 3, totem: 'gun', name: '掛燈籠' },
        moves: [{ do: 'seek', n: 6, name: '燈引' }, { do: 'dive', n: 3, name: '俯衝' }, { do: 'spiral', arms: 4, time: 3, name: '燈舞' }, { do: 'safe', n: 2, name: '猜燈謎' }] },
      { at: 0.55, form: 1, quick: 0.85, pause: 0.55, first: { do: 'chase', n: 4, name: '火尾' },
        moves: [{ do: 'mix', with: [{ do: 'spiral', arms: 3, time: 3 }, { do: 'rain', n: 7, field: 'fire' }], name: '滿街花火' }, { do: 'comet', n: 4, field: 'fire', name: '燈落' }, { do: 'swap', name: '換燈' }, { do: 'dive', n: 3, name: '俯衝' }] },
      { at: 0.04, form: 2, fake: true, refill: 0.8, soft: 1.5, twist: ['燈熄了……？', '灰裡還有一點紅。牠又燒起來了'], quick: 0.77, pause: 0.44,
        moves: [{ do: 'mix', with: [{ do: 'curl', arms: 4, time: 3 }, { do: 'chase', n: 3 }], name: '浴火' }, { do: 'dive', n: 4, name: '俯衝' }, { do: 'march', arms: 6, name: '長街燈會' }, { do: 'rain', n: 9, field: 'fire', name: '灑金' }, { do: 'safe', n: 3, name: '猜燈謎' }] },
    ],
  },
  /** An old well on the back of something older, and the snake that lives in it. */
  deep: {
    id: 'deep', name: '玄武・深井', title: '背著一口井，井裡有人回話', hp: 6000, damage: 32, radius: 29, speed: 40, gap: 50, colour: 0x3a6a8a, sky: 'ice', block: 'rock',
    forms: [
      { name: '玄武・蛇醒', title: '井裡那位自己爬出來了', radius: 31, speed: 48, colour: 0x6a4ac0 },
      { name: '玄武・倒井', title: '把整口井倒過來，慢慢倒', radius: 34, speed: 54, colour: 0x3ae0d0 },
    ],
    stages: [
      { at: 1, quick: 1, pause: 0.85, moves: [{ do: 'pound', rings: 2, name: '坐低' }, { do: 'shell', name: '縮殼' }, { do: 'burst', n: 3 }, { do: 'arms', n: 3, name: '蛇頭' }] },
      { at: 0.78, quick: 0.92, pause: 0.74, first: { do: 'totems', n: 2, totem: 'guard', name: '井欄' },
        moves: [{ do: 'pull', name: '落井' }, { do: 'arms', n: 4, name: '蛇頭' }, { do: 'discs', n: 4, name: '滾石磨' }, { do: 'pound', rings: 2, name: '坐低' }] },
      { at: 0.55, form: 1, quick: 0.86, pause: 0.64, first: { do: 'eggs', kinds: ['puff', 'mite', 'mite'], n: 2, name: '蛇蛋' },
        moves: [{ do: 'tether', n: 2, name: '蛇纏' }, { do: 'cage', n: 3, name: '蛇盤' }, { do: 'mix', with: [{ do: 'burst', n: 3 }, { do: 'marks', n: 2 }], name: '井水倒灌' }, { do: 'discs', n: 6, name: '滾石磨' }] },
      { at: 0.25, form: 2, quick: 0.8, pause: 0.54, first: { do: 'sacrifice', name: '補殼' },
        moves: [{ do: 'pull', name: '落井' }, { do: 'hop', n: 4, rings: 2, name: '翻身' }, { do: 'arms', n: 5, name: '蛇頭' }, { do: 'mix', with: [{ do: 'sweep', arms: 2, time: 4 }, { do: 'burst', n: 3 }], name: '井底看天' }, { do: 'shell', name: '縮殼' }] },
    ],
  },
  /** Walks without stepping on anything. Until now. */
  qilin: {
    id: 'qilin', name: '麒麟・踏星', title: '牠走路從來不踩草，今天破例', hp: 7200, damage: 36, radius: 26, speed: 74, gap: 70, colour: 0xffd86a, sky: 'star', block: 'moon',
    forms: [
      { name: '麒麟・送子', title: '送你的，不准退', radius: 28, speed: 82, colour: 0x8ae0ff },
      { name: '麒麟・四象', title: '四位朋友都借了一點給牠', radius: 31, speed: 90, colour: 0xff8ae0 },
    ],
    stages: [
      { at: 1, quick: 0.96, pause: 0.68, moves: [{ do: 'hop', n: 3, rings: 1, name: '踏星' }, { do: 'charge', n: 3, name: '角' }, { do: 'star', n: 3, name: '玉書' }, { do: 'bounce', n: 5, name: '彩球' }] },
      { at: 0.8, quick: 0.9, pause: 0.6, first: { do: 'board', n: 2, name: '天圓地方' },
        moves: [{ do: 'board', n: 2, name: '天圓地方' }, { do: 'march', arms: 5, name: '百子千孫' }, { do: 'hop', n: 4, rings: 1, name: '踏星' }, { do: 'discs', n: 5, name: '金鱗' }] },
      { at: 0.6, form: 1, quick: 0.84, pause: 0.54, first: { do: 'clones', n: 3, name: '哪隻才有影子' },
        moves: [{ do: 'mix', with: [{ do: 'bounce', n: 6 }, { do: 'marks', n: 2 }], name: '撒喜糖' }, { do: 'charge', n: 4, name: '角' }, { do: 'clones', n: 3, name: '分身送禮' }, { do: 'cover', name: '天光' }] },
      { at: 0.4, form: 1, quick: 0.79, pause: 0.48, first: { do: 'mirror', time: 6, name: '天地倒轉' },
        moves: [{ do: 'star', n: 5, name: '玉書' }, { do: 'rewind', n: 2, name: '回頭路' }, { do: 'mix', with: [{ do: 'curl', arms: 4, time: 3 }, { do: 'comet', n: 3 }], name: '星塵' }, { do: 'hop', n: 5, rings: 1, name: '踏星' }] },
      { at: 0.05, form: 2, fake: true, refill: 0.85, soft: 1.6, twist: ['牠跪下了……？', '牠只是在行禮。四位朋友把力氣借給了牠'], quick: 0.72, pause: 0.38,
        moves: [{ do: 'dive', n: 3, name: '借青龍的雲' }, { do: 'discs', n: 7, name: '借白虎的爪' }, { do: 'mix', with: [{ do: 'chase', n: 3 }, { do: 'sweep', arms: 3, time: 3.6 }], name: '借朱雀的火' }, { do: 'arms', n: 5, name: '借玄武的蛇' }, { do: 'hop', n: 5, rings: 2, name: '踏星' }] },
    ],
  },
  /** Never in the same place twice, and never forgets a face. */
  rover: {
    id: 'rover', name: '走鬼大王・阿走', title: '推著全部家當，逃了一輩子', hp: 4200, damage: 27, radius: 24, speed: 80, gap: 60, colour: 0xe0a050, sky: 'anvil', block: 'rock',
    forms: [
      { name: '走鬼大王・開檔', title: '架生全部拿出來了', radius: 26, speed: 86, colour: 0xff8a4a },
      { name: '走鬼大王・冇得走', title: '後面是牆，前面是你', radius: 28, speed: 96, colour: 0xff4a4a },
    ],
    stages: [
      { at: 1, quick: 1, pause: 0.75, moves: [{ do: 'charge', n: 3, name: '推車過來' }, { do: 'bounce', n: 4, name: '滾魚蛋' }, { do: 'drop', n: 3, name: '跌嘢' }, { do: 'fan', n: 3 }] },
      { at: 0.75, quick: 0.9, pause: 0.64, first: { do: 'mines', n: 6, name: '滿地釘' },
        moves: [{ do: 'mines', n: 6, name: '滿地釘' }, { do: 'swap', name: '調虎離山' }, { do: 'charge', n: 4, name: '推車過來' }, { do: 'comet', n: 3, field: 'fire', name: '潑熱油' }] },
      { at: 0.5, form: 1, quick: 0.84, pause: 0.55, first: { do: 'echo', n: 1 },
        moves: [{ do: 'echo', n: 1, name: '抄人哋招牌菜' }, { do: 'bounce', n: 7, name: '滾魚蛋' }, { do: 'eggs', kinds: ['mimic', 'puff', 'puff'], n: 2, name: '賣剩貨' }, { do: 'mix', with: [{ do: 'rain', n: 7, field: 'fire' }, { do: 'fan', n: 3 }], name: '爆鑊' }] },
      { at: 0.22, form: 2, quick: 0.77, pause: 0.44, moves: [{ do: 'charge', n: 5, name: '推車過來' }, { do: 'echo', n: 2, name: '抄人哋招牌菜' }, { do: 'mix', with: [{ do: 'bounce', n: 6 }, { do: 'chase', n: 2 }], name: '執笠大平賣' }, { do: 'mines', n: 8, name: '滿地釘' }] },
    ],
  },
};

/** Three that stand or fall together: how long one lies before the others help it up, how often, and with how much health. */
export const TRIO = { wait: 20, times: 2, back: 0.3, pause: [1, 1.25, 1.6] };
/** Whoever remembers other bosses has never met these. */
export const LATER: BossId[] = ['tick', 'neon', 'red', 'green', 'white', 'triad', 'azure', 'tiger', 'scarlet', 'deep', 'qilin', 'rover'];
/** Wait somewhere off the road, and only for whoever has followed their trail. */
export const BEAST_IDS = ['azure', 'tiger', 'scarlet', 'deep', 'qilin'] as const;
export type BeastId = (typeof BEAST_IDS)[number];
/** Bodies that the last one falls apart into. */
export const PARTS: BossId[] = ['red', 'green', 'white'];

/** What a boss does differently when it is fought again. The first wins bring one more each. */
export type MarkId = 'haste' | 'clone' | 'guard' | 'mines' | 'stars' | 'walls' | 'leech' | 'dark' | 'broke' | 'again';
export const MARKS: Record<MarkId, { name: string; text: string }> = {
  haste: { name: '急躁', text: '出手更快，招式之間幾乎不停' },
  clone: { name: '雙生', text: '一直有一個分身陪著牠' },
  guard: { name: '守衛', text: '帶兩隻有名字的強怪一起來' },
  mines: { name: '地雷', text: '地上不停長出會爆炸的東西' },
  stars: { name: '隕落', text: '天上一直有東西掉下來' },
  walls: { name: '亂陣', text: '場地裡不停冒出障礙物' },
  leech: { name: '嗜血', text: '打中你們就替自己補血' },
  dark: { name: '暗幕', text: '整場都看不遠' },
  broke: { name: '碎心', text: '不掉愛心，藥水少一半' },
  again: { name: '回魂', text: '第一次打倒後會再站起來' },
};
const MARK_IDS = Object.keys(MARKS) as MarkId[];
export const REMATCH = {
  /**
   * Levels and health for each win so far, and how far below the players it starts:
   * the bosses of the story are about ten levels below whoever reaches them.
   */
  levels: 2, hp: 0.05, below: 7, most: 6,
  /** Seconds between two mines, two falling things and two obstacles. */
  mines: 6, stars: 3.4, walls: 8,
};
/** Which marks a boss has after so many wins. The same number always gives the same ones, so they can be shown before the fight. */
export function marksOf(key: string, wins: number): MarkId[] {
  if (wins < 1) return [];
  let n = 7;
  for (const c of `${key}#${wins}`) n = (n * 31 + c.charCodeAt(0)) % 100003;
  const pool = [...MARK_IDS];
  return Array.from({ length: Math.min(REMATCH.most, wins) }, () => {
    n = (n * 48271 + 11) % 100003;
    return pool.splice(n % pool.length, 1)[0];
  });
}
