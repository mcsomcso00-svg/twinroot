// Staffs are lollipops, a different kind for every element. The weapons of the hidden quests are drawn here as well.
import type { LegendId } from '../data/secrets';
import type { WeaponKind } from '../sim/types';
import { INK, pack, Pix, ramp, type Ramp } from './pix';

const WHITE = pack([255, 255, 255]);
const TAU = Math.PI * 2;
const MID = 14;

/** Two or three colours of candy for each element, richer with every rarity. */
const CANDY: Record<'staff' | 'tide' | 'frost' | 'storm' | 'gale' | 'spirit', string[][]> = {
  staff: [['#ff5a3a', '#ffe0b0'], ['#ff5a3a', '#ffd24a'], ['#ff3a6a', '#ffb03a', '#fff0c0'], ['#ff4a2a', '#ffd23a', '#fff6d0'], ['#e02a2a', '#ff9a2a', '#ffe86a']],
  frost: [['#6ac8f4', '#f4fbff'], ['#4ab0f0', '#d8f6ff'], ['#7a8cff', '#c8f0ff', '#ffffff'], ['#4ac8ff', '#ffffff', '#ffe9a0'], ['#5a7af0', '#b8f0ff', '#ffc8e8']],
  tide: [['#3a9ae8', '#c8f4ff'], ['#2a8ae0', '#8ae4ff'], ['#2a70e0', '#6ad8ff', '#ffffff'], ['#1a8ae0', '#a8f8f0', '#ffe9a0'], ['#1a5ad0', '#4ae0e8', '#ffffff']],
  gale: [['#7ad8b0', '#f4fff0'], ['#5ac8a0', '#d8ffe0'], ['#5ad8c0', '#fff6c8', '#ffffff'], ['#3ac8a8', '#f0ffb0', '#ffffff'], ['#2ab8a0', '#b8ffd8', '#ffd8f0']],
  storm: [['#ffd83a', '#8a5ad0'], ['#ffe04a', '#6a4ad8'], ['#ffe86a', '#a04af0', '#ffffff'], ['#ffd22a', '#7a3ae0', '#fff6b0'], ['#ffe03a', '#ff5ab0', '#5a3ae0']],
  spirit: [['#ff9ac8', '#c8f4b8'], ['#ff8ac0', '#a8f0d0'], ['#ff7ac8', '#c0a8ff', '#e8ffe0'], ['#ff8ab8', '#ffe07a', '#c8ffd8'], ['#ff5a9a', '#ffc0e0', '#9af0c8']],
};

/** The outline of a candy: how far it reaches in a direction. */
const SHAPE: Record<keyof typeof CANDY, (a: number) => number> = {
  staff: () => 1,
  // A snowflake with six soft points.
  frost: (a) => 0.86 + 0.2 * Math.cos(a * 6),
  // A drop that points up the stick, and a pinwheel.
  tide: (a) => 0.84 + 0.42 * Math.max(0, Math.cos(a)) ** 5,
  gale: (a) => { const k = (((a / TAU) * 4 + 50) % 1); return 0.66 + 0.5 * k; },
  // A star.
  storm: (a) => { const k = Math.abs((((a + Math.PI / 2) / TAU) * 5 + 50) % 1 - 0.5) * 2; return 0.62 + 0.5 * k; },
  // A heart that points down the stick.
  spirit: (a) => { const t = Math.abs(Math.atan2(Math.sin(a), -Math.cos(a))); return 0.72 + 0.36 * Math.sin(Math.min(Math.PI, t * 1.15)) + (t < 0.5 ? 0.34 * (1 - t / 0.5) : 0) - (t > 2.6 ? (t - 2.6) * 0.62 : 0); },
};

export function lolly(kind: WeaponKind, rarity: number, trim: Ramp): Pix {
  const k = (kind in CANDY ? kind : 'staff') as keyof typeof CANDY;
  const p = new Pix(68, 28);
  const colours = CANDY[k][rarity].map((c) => ramp(c, 0.8));
  // The stick, striped like a paper straw.
  p.limb(3, MID, 46, MID, 1.7, 1.9, ramp('#fff4e6', 0.8));
  for (let x = 3; x < 46; x++) for (let y = 11; y < 18; y++) if (p.get(x, y) && (x + y) % 7 < 3) p.set(x, y, colours[0][y < MID ? 3 : 2]);
  p.rect(9, 12, 10, 5, trim[2]);
  for (let x = 9; x < 19; x += 2) p.rect(x, 12, 1, 5, trim[4]);
  p.ball(3, MID, 2.4, 2.4, trim);
  const [cx, r] = [54, 10.2 + rarity * 0.5];
  for (let y = 0; y < 28; y++) for (let x = 38; x < 68; x++) {
    const [dx, dy] = [x - cx, y - MID];
    const a = Math.atan2(dy, dx);
    const edge = r * SHAPE[k](a);
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > edge) continue;
    // The swirl runs outwards from the middle.
    const turn = k === 'frost' ? a * 3 / TAU + d * 0.12 : k === 'storm' ? a * 2.5 / TAU + d * 0.16 : a * 2 / TAU + d * (k === 'spirit' ? 0.13 : 0.17);
    const band = colours[((Math.floor(turn * colours.length) % colours.length) + colours.length) % colours.length];
    const n = d / edge;
    p.tone(x, y, band, 0.6 - (dx / r) * 0.2 - (dy / r) * 0.26 + (n > 0.84 ? -0.12 : 0), 0.3);
  }
  // Wet shine, and sugar on the better ones.
  p.limb(cx - 5, MID - 5, cx - 2, MID - 7, 1.1, 1.1, [WHITE, WHITE]);
  p.set(cx - 7, MID - 2, WHITE);
  if (rarity >= 2) for (let i = 0; i < 4 + rarity * 2; i++) { const a = i * 2.4; const d = r * (0.3 + ((i * 37) % 10) / 18); p.set(cx + Math.cos(a) * d, MID + Math.sin(a) * d, i % 2 ? WHITE : trim[5]); }
  if (rarity >= 3) for (let i = 0; i < 3; i++) { const a = -0.9 + i * 0.9; const [x, y] = [cx + Math.cos(a) * (r + 1.6), MID + Math.sin(a) * (r + 1)]; p.ball(x, y, 1.4, 1.4, trim); }
  // A bow where the stick goes in.
  for (const s of [-1, 1]) p.poly([[42, MID], [38, MID + s * 7], [44, MID + s * 6]], trim);
  p.ball(42, MID, 2, 2, trim);
  return p.outline();
}

const WOOD = ramp('#a8713f');
const BAMBOO = ramp('#a8c860');
const stick = (p: Pix, to: number, c: Ramp, r = 1.8, y = MID) => p.limb(3, y, to, y, r, r, c, (x) => (x % 7 === 0 ? -0.26 : 0));

/** Things from home that turned out to be mighty. */
export function legendArt(id: LegendId): Pix {
  switch (id) {
    case 'duster': {
      const p = new Pix(64, 28);
      stick(p, 28, ramp('#d8b070'));
      p.ball(4, MID, 2.4, 2.4, ramp('#e8362e'));
      // Feathers in layers, brown and orange.
      for (let i = 0; i < 9; i++) for (const s of [-1, 1]) p.limb(24 + i * 3.6, MID, 32 + i * 3.4, MID + s * (10 - Math.abs(i - 3) * 0.8), 2.4, 1.4, ramp(['#b85a2a', '#e08a3a', '#7a3a24'][i % 3]));
      p.limb(28, MID, 60, MID, 2.6, 1.6, ramp('#ffb05a'));
      return p.outline();
    }
    case 'abacus': {
      const p = new Pix(62, 34);
      p.limb(4, 17, 36, 17, 2, 2, WOOD);
      const gold = ramp('#ffc83a');
      p.poly([[30, 3], [59, 3], [59, 31], [30, 31]], ramp('#7a3a24'));
      p.poly([[33, 6], [56, 6], [56, 28], [33, 28]], ramp('#3a2030'));
      p.rect(33, 13, 23, 2, gold[3]);
      for (const x of [36, 41, 46, 51]) { p.line(x, 6, x, 28, gold[1]); for (const y of [9, 18 + (x % 3), 24]) p.ball(x, y, 2.4, 1.8, gold); }
      return p.outline();
    }
    case 'roast': {
      // A butcher's knife that has just left the roast meat shop.
      const p = new Pix(52, 26);
      p.limb(4, 14, 14, 14, 2, 2, WOOD);
      p.poly([[15, 5], [46, 3], [48, 8], [46, 22], [15, 20]], ramp('#d6deea'), (_, y) => (y < 9 ? 0.95 : y > 18 ? 1 : 0.62));
      p.ball(43, 7, 1.6, 1.6, [pack([40, 26, 44]), pack([40, 26, 44])]);
      // Red honey, still running.
      for (const [x, h] of [[22, 6], [28, 9], [33, 4], [38, 7]]) { p.rect(x, 3, 3, h, pack([216, 58, 40])); p.rect(x, 3, 1, h, pack([255, 140, 90])); }
      p.rect(15, 5, 2, 15, pack([255, 190, 80]));
      return p.outline();
    }
    case 'cafe': {
      const p = new Pix(54, 18);
      p.limb(4, 9, 18, 9, 2.2, 1.8, ramp('#ff9a4a'));
      p.rect(8, 7, 2, 4, WHITE);
      p.rect(13, 7, 2, 4, WHITE);
      p.poly([[19, 7], [40, 4], [50, 6], [51, 10], [40, 13], [19, 11]], ramp('#e4ecf4'), (_, y) => (y < 8 ? 1 : 0.55));
      // A good piece of butter.
      p.poly([[34, 2], [43, 1], [44, 7], [35, 8]], ramp('#ffe06a'));
      return p.outline();
    }
    case 'winds': {
      // The four winds: a tile with a blade on it.
      const p = new Pix(38, 24);
      p.poly([[16, 9], [27, 4], [36, 1], [33, 11], [24, 18], [16, 17]], ramp('#d8e8e0'), (x, y) => (y < 15 - (x - 16) * 0.4 ? 0.95 : 0.45));
      p.poly([[3, 5], [15, 5], [15, 21], [3, 21]], ramp('#f6f0dc'));
      p.rect(3, 18, 12, 3, pack([40, 150, 90]));
      p.rect(8, 7, 2, 9, pack([30, 90, 160]));
      p.rect(5, 9, 8, 2, pack([30, 90, 160]));
      p.rect(5, 13, 8, 2, pack([30, 90, 160]));
      return p.outline();
    }
    case 'cents': {
      const p = new Pix(34, 14);
      p.limb(4, 7, 11, 7, 1.6, 1.6, ramp('#e8362e'));
      p.poly([[12, 3], [22, 2], [32, 6], [24, 11], [12, 11]], ramp('#d8e0ec'), (_, y) => (y < 7 ? 0.95 : 0.45));
      p.ball(15, 7, 4.6, 4.6, ramp('#ffd24a'));
      p.ball(15, 7, 3, 3, ramp('#c8902a'));
      p.rect(15, 4, 1, 6, WHITE);
      return p.outline();
    }
    case 'bamboo': {
      const p = new Pix(92, 24);
      p.limb(2, 10, 88, 10, 1.9, 1.6, BAMBOO, (x) => (x % 13 === 0 ? -0.4 : 0));
      p.poly([[84, 6], [91, 10], [84, 14]], BAMBOO);
      // Somebody's sock, still wet.
      p.limb(66, 11, 66, 18, 2.6, 2.4, ramp('#ff8ab0'));
      p.limb(66, 19, 71, 20, 2.4, 2.2, ramp('#ff8ab0'));
      p.rect(64, 12, 5, 1, WHITE);
      p.poly([[50, 11], [61, 11], [59, 20], [52, 20]], ramp('#8ad0ff'));
      return p.outline();
    }
    case 'rubber': {
      const p = new Pix(24, 62);
      for (let a = -1.25; a <= 1.25; a += 0.02) p.ball(Math.cos(a) * 18, 31 + Math.sin(a) * 28, 2.6 - Math.abs(a) * 0.5, 2.6 - Math.abs(a) * 0.5, ramp(['#ff6a9a', '#ffd24a', '#5ac8f0', '#8ad86a'][Math.floor((a + 1.25) * 6) % 4]));
      p.rect(15, 26, 5, 10, ramp('#8a5ad0')[3]);
      for (const y of [5, 57]) p.ball(6, y, 3, 3, ramp('#ff6a9a'));
      return p.outline();
    }
    case 'fever': {
      const p = new Pix(68, 28);
      stick(p, 44, ramp('#e8d8b8'));
      // A wing glazed until it glows.
      p.ball(52, MID, 9, 7.6, ramp('#e8501e'), { bump: (x, y) => ((x * 3 + y * 5) % 11 === 0 ? 0.3 : 0) });
      p.limb(56, 11, 64, 5, 4, 2.4, ramp('#ff6a22'));
      p.limb(57, 17, 63, 22, 3.4, 2, ramp('#d8401a'));
      for (const [x, y] of [[49, 11], [54, 16], [60, 8], [50, 18]]) p.rect(x, y, 2, 1, ramp('#ffe07a')[4]);
      p.limb(46, 10, 50, 8, 0.8, 0.8, [WHITE, WHITE]);
      return p.outline();
    }
    case 'icecream': {
      const p = new Pix(68, 28);
      stick(p, 34, ramp('#f0d8a8'));
      p.poly([[32, 12], [46, 6], [46, 22], [32, 16]], ramp('#dca25a'), (x, y) => ((x + y) % 5 === 0 || (x - y + 50) % 5 === 0 ? 0.3 : 0.7));
      const cream = ramp('#fff8f0', 0.6);
      p.ball(49, MID, 5, 9.4, cream);
      p.ball(55, MID, 4.4, 6.8, cream);
      p.ball(60, MID, 3.6, 4.4, cream);
      p.limb(62, MID, 66, 12, 2, 0.8, cream);
      for (const x of [51, 57]) p.line(x, 8 + (x - 51) * 0.4, x + 1, 20 - (x - 51) * 0.4, cream[2]);
      p.limb(48, 8, 56, 2, 1.4, 1.4, ramp('#6a3c2a'));
      return p.outline();
    }
    case 'bulb': {
      const p = new Pix(68, 28);
      stick(p, 40, ramp('#5a5470'));
      p.poly([[38, 9], [47, 9], [47, 19], [38, 19]], ramp('#c0c4d4'));
      for (const x of [40, 43, 46]) p.line(x, 9, x, 19, INK);
      p.ball(56, MID, 10, 9.6, ramp('#fff27a', 0.6));
      p.ball(57, MID, 5, 5, ramp('#fffce0', 0.4));
      p.stamp(['x.x.x', '.x.x.'], { x: ramp('#ff8a2a')[3] }, 53, 13);
      p.limb(51, 8, 54, 6, 1, 1, [WHITE, WHITE]);
      return p.outline();
    }
    case 'packet': {
      const p = new Pix(68, 28);
      stick(p, 44, ramp('#c8242a'));
      const gold = ramp('#ffd24a');
      p.poly([[43, 3], [62, 3], [62, 25], [43, 25]], ramp('#f0302e'));
      p.poly([[43, 3], [62, 3], [53, 11]], ramp('#c81f26'));
      p.ball(52.5, 14, 4.4, 4.4, gold);
      p.stamp(['.x.', 'xxx', '.x.', 'x.x'], { x: ramp('#c81f26')[2] }, 51, 12);
      for (const y of [4, 23]) p.rect(44, y, 18, 1, gold[4]);
      for (const s of [-1, 1]) p.limb(40, MID, 34, MID + s * 6, 1.4, 0.7, gold);
      return p.outline();
    }
  }
}
