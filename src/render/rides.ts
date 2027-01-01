// Mounts, all of them from the side and facing right. Six pictures make one stride.
import type { MountId } from '../data/joy';
import type { FoodId } from '../data/stable';
import { hash } from '../sim/noise';
import { INK, pack, Pix, ramp, type Ramp } from './pix';

export const RIDE_SIZE = { w: 96, h: 76, foot: 70 };
export const STRIDE = 6;
/** How high up the rider sits, in world units, and how far back. */
export const SEAT: Record<MountId, { up: number; back: number }> = {
  snail: { up: 17, back: 5 }, goat: { up: 13, back: 2 }, duck: { up: 13, back: 3 }, hare: { up: 14, back: 3 }, pig: { up: 11, back: 2 }, rhino: { up: 14, back: 4 }, fox: { up: 12, back: 3 }, dragon: { up: 18, back: 3 },
  turtle: { up: 16, back: 4 }, crab: { up: 13, back: 0 }, panda: { up: 14, back: 4 }, bus: { up: 21, back: 5 }, cat: { up: 14, back: 4 }, lion: { up: 14, back: 5 }, goose: { up: 13, back: 3 }, deer: { up: 14, back: 4 },
  loong: { up: 14, back: 4 }, tabby: { up: 14, back: 4 }, robin: { up: 14, back: 2 }, mill: { up: 19, back: 4 }, unicorn: { up: 14, back: 4 }, cart: { up: 17, back: 4 },
};
/** What mounts eat. */
export function food(id: FoodId): Pix {
  const p = new Pix(26, 26);
  switch (id) {
    case 'greens': for (const [x, a] of [[8, -6], [13, 0], [18, 6]]) { p.limb(13, 23, x + a * 0.2, 10, 2, 1.6, ramp('#b8e88a')); p.ball(x + a * 0.4, 7, 5, 4.4, ramp('#4ab04a')); } p.rect(8, 17, 11, 3, ramp('#e8483a')[4]); break;
    case 'sea': p.limb(3, 24, 23, 3, 1, 1, ramp('#d8a870')); for (const [x, y] of [[8, 18], [13, 13], [18, 8]]) { p.ball(x, y, 4.6, 4.6, ramp('#ffc04a')); p.set(x - 2, y - 2, WHITE); } break;
    case 'meat': p.poly([[2, 15], [7, 6], [20, 5], [24, 13], [19, 21], [6, 22]], ramp('#c8382a')); for (const [x, y] of [[7, 11], [12, 9], [17, 8]]) p.limb(x, y, x + 2, y + 9, 1.4, 1.2, ramp('#ff9a6a')); p.line(5, 9, 19, 7, WHITE); break;
    case 'sweet': p.poly([[3, 9], [23, 9], [19, 22], [7, 22]], ramp('#7ac8f0')); p.ball(13, 9, 10.4, 4.6, ramp('#c87a4a')); for (const [x, y] of [[8, 9], [13, 7], [17, 10], [12, 11]]) p.ball(x, y, 1.6, 1.2, ramp('#7a2a3a')); break;
    case 'shine': p.limb(13, 2, 13, 10, 1, 1, ramp('#8a5a3c')); for (const [x, y] of [[7, 14], [19, 14], [13, 20]]) { p.ball(x, y, 5.4, 5.4, ramp('#8a6ae8')); p.ball(x - 1, y - 1, 2.6, 2.6, ramp('#f0e0ff')); } break;
  }
  return p.outline();
}
export function foodIcon(id: FoodId): string {
  let u = icons.get(id);
  if (!u) icons.set(id, (u = food(id).canvas().toDataURL()));
  return u;
}

const WHITE = pack([255, 255, 255]);
const TAU = Math.PI * 2;

/** Frame -1 stands still. */
export function mount(id: MountId, frame: number, rank = 0): Pix {
  const p = new Pix(RIDE_SIZE.w, RIDE_SIZE.h);
  const foot = RIDE_SIZE.foot;
  const go = frame >= 0;
  const phase = go ? (frame / STRIDE) * TAU : 0;
  const bob = go ? Math.abs(Math.sin(phase)) * 2.4 : 0;
  /** Four legs in a gallop: the far pair darker. */
  const legs = (xs: number[], hip: number, r: number, c: Ramp, hoof: Ramp, long = 7) => xs.forEach((x, i) => {
    const s = go ? Math.sin(phase + [0, 0.7, Math.PI, Math.PI + 0.7][i]) : 0;
    const fx = x + s * long;
    const fy = foot - 2 - (go ? Math.max(0, Math.cos(phase + [0, 0.7, Math.PI, Math.PI + 0.7][i])) * 5 : 0);
    p.limb(x, hip - bob, (x + fx) / 2 + 1, (hip + fy) / 2, r, r * 0.8, i % 2 ? c.map((_, n) => c[Math.max(0, n - 1)]) : c);
    p.limb((x + fx) / 2 + 1, (hip + fy) / 2, fx, fy - 1, r * 0.8, r * 0.66, i % 2 ? c.map((_, n) => c[Math.max(0, n - 1)]) : c);
    p.ball(fx + 0.6, fy, r * 0.95, 2, hoof);
  });
  const eye = (x: number, y: number, big = 2.6) => { p.ball(x, y, big, big + 0.5, [INK, INK]); p.set(x - 1, y - 1, WHITE); p.set(x, y - 1, WHITE); };
  const blush = (x: number, y: number) => p.ball(x, y, 2.4, 1.3, ramp('#ff9a9a'));
  /** A small saddle, so that nobody sits on bare bun. */
  const saddle = (x: number, y: number, c: Ramp, w = 9) => { p.ball(x, y, w, 3.4, c); p.rect(x - w + 2, y + 2, w * 2 - 4, 1, ramp('#ffd24a')[4]); };

  switch (id) {
    case 'snail': {
      const skin = ramp('#f6dcb0');
      const crawl = go ? Math.sin(phase) * 2 : 0;
      p.limb(14 - crawl, foot - 4, 74 + crawl, foot - 5, 3, 6.4, skin);
      p.limb(72 + crawl, foot - 8, 80 + crawl, foot - 22, 6, 6, skin);
      for (const [x, y] of [[78, -35], [87, -33]]) { p.limb(80 + crawl, foot - 24, x + crawl, foot + y, 1.6, 1.4, skin); eye(x + crawl, foot + y - 1, 2.6); }
      blush(83 + crawl, foot - 19);
      p.line(83 + crawl, foot - 15, 86 + crawl, foot - 16, INK);
      // A pineapple bun with a slab of butter.
      const bun = ramp('#e8a03c');
      const [cx, cy] = [42, foot - 25];
      p.ball(cx, cy + 2, 25, 20, bun, { bump: (x, y) => ((x + y) % 9 === 0 || (x - y + 90) % 9 === 0 ? -0.26 : 0) + (y > cy + 10 ? 0.2 : 0) });
      p.poly([[cx - 20, cy + 9], [cx + 24, cy + 9], [cx + 26, cy + 13], [cx - 22, cy + 13]], ramp('#fff0a0'));
      p.poly([[cx + 14, cy + 10], [cx + 22, cy + 10], [cx + 20, cy + 18], [cx + 16, cy + 16]], ramp('#fff0a0'));
      for (const x of [-12, -6]) p.limb(cx + x, cy - 14, cx + x + 3, cy - 16, 1, 1, [WHITE, WHITE]);
      break;
    }
    case 'goat': {
      const wool = ramp('#fffaf0', 0.7);
      legs([30, 35, 56, 61], foot - 18, 3.2, ramp('#e8d8c0'), ramp('#4a3a3a'));
      p.ball(45, foot - 26 - bob, 22, 14, wool, { bump: (x, y) => (hash(x >> 2, y >> 2, 7) - 0.5) * 0.34 });
      for (let i = 0; i < 9; i++) p.ball(26 + i * 4.8, foot - 15 - bob + (i % 2), 3.6, 3.4, wool);
      p.ball(23, foot - 31 - bob, 3.4, 3, wool);
      p.limb(62, foot - 30 - bob, 72, foot - 42 - bob, 6.4, 6, wool);
      p.ball(75, foot - 44 - bob, 8, 7, ramp('#f8e4c8'));
      p.ball(81, foot - 41 - bob, 4.6, 3.8, ramp('#f8e4c8'));
      for (const s of [0, 6]) p.limb(70 + s, foot - 50 - bob, 62 + s, foot - 58 - bob, 2.6, 1, ramp('#d8a860'), (x) => (x % 3 === 0 ? -0.3 : 0));
      p.limb(70, foot - 46 - bob, 64, foot - 43 - bob, 2.6, 1.4, ramp('#f8c8b0'));
      p.ball(72, foot - 51 - bob, 5, 3, wool);
      eye(77, foot - 45 - bob);
      blush(77, foot - 40 - bob);
      p.limb(80, foot - 37 - bob, 79, foot - 32 - bob, 1.8, 0.8, wool);
      // The green coat of an old tram, with windows, and its bell.
      const green = ramp('#1f8a52');
      p.poly([[33, foot - 38 - bob], [57, foot - 38 - bob], [59, foot - 20 - bob], [31, foot - 20 - bob]], green);
      p.rect(32, foot - 30 - bob, 27, 2, ramp('#fff0c8')[4]);
      for (const x of [35, 42, 49]) p.rect(x, foot - 27 - bob, 5, 4, ramp('#ffe9a0')[4]);
      p.ball(67, foot - 28 - bob, 3.6, 3.6, ramp('#ffc83a'));
      p.set(67, foot - 26 - bob, INK);
      break;
    }
    case 'duck': {
      const skin = ramp('#ffe8a8', 0.8);
      const wag = go ? Math.sin(phase * 2) * 1.6 : 0;
      for (const [x, s] of [[42, 0], [52, Math.PI]] as const) { const k = go ? Math.sin(phase + s) * 6 : 0; p.limb(x, foot - 12, x + k, foot - 3, 1.7, 1.5, ramp('#ff9a3a')); p.poly([[x + k - 3, foot], [x + k + 8, foot], [x + k + 2, foot - 5]], ramp('#ff9a3a')); }
      // The folded edge of the dough makes the tail and the wing.
      for (let i = 0; i < 4; i++) p.limb(28, foot - 24 - bob, 13 + i * 3, foot - 36 + i * 5 - bob + wag, 4, 2, skin);
      p.ball(46, foot - 23 - bob, 24, 15, skin, { bump: (x, y) => (Math.abs(x - 44) < 12 && y > foot - 24 - bob && (x + y) % 7 === 0 ? -0.2 : 0) });
      p.ball(50, foot - 19 - bob, 10, 6, ramp('#ffb8a0', 0.7));
      p.poly([[34, foot - 28 - bob], [56, foot - 26 - bob], [46, foot - 13 - bob + wag], [38, foot - 17 - bob], [28, foot - 12 - bob + wag], [27, foot - 24 - bob]], ramp('#fff2c8', 0.8), (x, y) => 0.86 - ((x + y) % 6 === 0 ? 0.3 : 0));
      p.limb(62, foot - 28 - bob, 70, foot - 42 - bob, 7.4, 6.4, skin);
      p.ball(71, foot - 47 - bob, 9.4, 8.8, skin);
      p.poly([[78, foot - 50 - bob], [91, foot - 47 - bob], [79, foot - 42 - bob]], ramp('#ff9a3a'));
      p.line(79, foot - 46 - bob, 88, foot - 46 - bob, ramp('#c85a1a')[2]);
      eye(74, foot - 49 - bob, 2.8);
      blush(73, foot - 43 - bob);
      // A sprig of spring onion.
      for (const x of [-4, 0, 4]) p.limb(70, foot - 55 - bob, 69 + x, foot - 62 - bob, 1.2, 1, ramp('#6ac85a'));
      break;
    }
    case 'hare': {
      const skin = ramp('#f2c48c');
      const hop = go ? Math.abs(Math.sin(phase / 2 + 0.3)) * 7 : 0;
      const squash = go ? 1 + (hop < 2.4 ? 0.1 : -0.05) : 1;
      const y0 = foot - hop;
      for (const [x, r] of [[30, 8], [58, 5]] as const) { p.ball(x + 3, y0 - 3, r, 3.6, ramp('#fff0dc', 0.8)); p.ball(x, y0 - 9, r + 1, 7, skin); }
      p.ball(22, y0 - 20, 6, 5.6, ramp('#fff8ec', 0.6));
      // Three springy balls in a row, golden on the outside.
      p.ball(36, y0 - 20, 17 * squash, 16 / squash, skin, { bump: (x, y) => (hash(x >> 1, y >> 1, 9) > 0.9 ? -0.22 : 0) });
      p.ball(56, y0 - 24, 13 * squash, 13 / squash, skin, { bump: (x, y) => (hash(x >> 1, y >> 1, 9) > 0.9 ? -0.22 : 0) });
      const lean = go ? 6 : 0;
      for (const [x, d] of [[66, 0], [74, 3]]) { p.limb(x, y0 - 48, x - 4 - lean, y0 - 66 + d, 3.6, 2.6, skin); p.limb(x, y0 - 49, x - 3 - lean, y0 - 63 + d, 1.6, 1.2, ramp('#ffb0a0')); }
      p.ball(71, y0 - 40, 11.6, 10.6, skin);
      p.ball(77, y0 - 36, 5.4, 4.4, ramp('#fff0dc', 0.8));
      p.rect(80, y0 - 39, 3, 2, ramp('#e0705a')[3]);
      eye(74, y0 - 43, 2.8);
      blush(71, y0 - 36);
      // The bamboo pick with a flag of curry sauce.
      p.line(14, y0 - 30, 30, y0 - 24, ramp('#d8b070')[4]);
      p.limb(33, y0 - 32, 46, y0 - 33, 2.4, 1.8, ramp('#e0901e'));
      p.limb(44, y0 - 32, 45, y0 - 26, 1.8, 1.4, ramp('#e0901e'));
      break;
    }
    case 'pig': {
      const bun = ramp('#fff2ec', 0.8);
      legs([29, 34, 56, 61], foot - 12, 4, ramp('#ffd8d4', 0.8), ramp('#e88a90'), 5);
      p.ball(45, foot - 24 - bob, 25, 16, bun);
      for (let i = 0; i < 5; i++) p.line(34 + i * 4, foot - 40 - bob, 42 + i, foot - 34 - bob, ramp('#e8c8c0')[2]);
      p.ball(20, foot - 28 - bob, 2.8, 2.8, ramp('#ffb0b8'));
      for (let a = 0; a < 8; a += 0.3) p.set(16 + Math.cos(a) * 3 - a * 0.4, foot - 30 - bob + Math.sin(a) * 3, ramp('#ff9aa8')[3]);
      p.ball(70, foot - 32 - bob, 13, 12, bun);
      for (const x of [63, 74]) p.poly([[x - 4, foot - 42 - bob], [x + 1, foot - 51 - bob], [x + 5, foot - 41 - bob]], ramp('#ffb0b8'));
      p.ball(81, foot - 29 - bob, 5, 4.6, ramp('#ffa0ac'));
      for (const x of [80, 83]) p.rect(x, foot - 31 - bob, 1, 3, INK);
      eye(73, foot - 35 - bob);
      blush(71, foot - 28 - bob);
      saddle(44, foot - 38 - bob, ramp('#e8505a'));
      // A coin purse at its neck.
      p.ball(62, foot - 18 - bob, 4.4, 4.8, ramp('#c8242a'));
      p.ball(62, foot - 18 - bob, 2, 2, ramp('#ffd24a'));
      break;
    }
    case 'rhino': {
      const hide = ramp('#8494b4');
      const iron = ramp('#c4cee0');
      legs([28, 34, 58, 64], foot - 16, 5, hide, ramp('#5a6484'), 6);
      p.ball(45, foot - 28 - bob, 27, 17, hide);
      p.limb(20, foot - 30 - bob, 13, foot - 22 - bob, 2, 1, hide);
      p.ball(73, foot - 32 - bob, 13, 10.6, hide);
      p.ball(83, foot - 28 - bob, 7, 6.6, hide);
      for (const [x, h, r] of [[87, 17, 4], [79, 9, 3]]) p.poly([[x - r, foot - 33 - bob], [x + 3, foot - 33 - h - bob], [x + r, foot - 31 - bob]], ramp('#f4f6ff', 0.8));
      p.poly([[64, foot - 42 - bob], [66, foot - 50 - bob], [71, foot - 42 - bob]], hide);
      // Riveted plates.
      p.poly([[22, foot - 38 - bob], [40, foot - 46 - bob], [58, foot - 44 - bob], [64, foot - 36 - bob], [60, foot - 24 - bob], [26, foot - 24 - bob]], iron, (x, y) => 0.92 - (y - foot + 46 + bob) * 0.022 - (Math.abs((x - 22) % 13) < 1 ? 0.4 : 0));
      for (const x of [27, 40, 53]) for (const y of [-28, -37]) p.set(x, foot + y - bob, INK);
      p.poly([[68, foot - 42 - bob], [80, foot - 40 - bob], [80, foot - 34 - bob], [68, foot - 35 - bob]], iron);
      eye(76, foot - 32 - bob, 2.2);
      saddle(43, foot - 45 - bob, ramp('#e8362e'), 10);
      break;
    }
    case 'fox': {
      const fur = ramp('#ff9040');
      const pale = ramp('#fff0d8', 0.8);
      legs([31, 36, 57, 62], foot - 16, 3, fur, ramp('#5a2e28'), 9);
      // The tail carries a lantern whose picture turns.
      const sway = go ? Math.sin(phase) * 3 : 0;
      p.limb(28, foot - 24 - bob, 15, foot - 36 - bob + sway, 5, 6.4, fur);
      p.limb(15, foot - 36 - bob + sway, 13, foot - 50 - bob + sway, 6.4, 3, fur);
      const [lx, ly] = [12, foot - 57 - bob + sway];
      p.ball(lx, ly, 7.4, 8, ramp('#ffe07a', 0.5));
      for (const y of [-8, 7]) p.rect(lx - 5, ly + y, 11, 2, ramp('#c8242a')[3]);
      p.stamp(['x..', 'xxx', '.xx', 'x.x'], { x: ramp('#c8242a')[2] }, lx - 2 + (go ? (frame % 3) - 1 : 0), ly - 2);
      p.ball(46, foot - 23 - bob, 21, 11, fur);
      p.ball(48, foot - 17 - bob, 15, 5, pale);
      p.limb(60, foot - 26 - bob, 69, foot - 37 - bob, 6.4, 5.6, fur);
      p.ball(72, foot - 41 - bob, 10, 8.6, fur);
      p.poly([[74, foot - 43 - bob], [89, foot - 37 - bob], [74, foot - 34 - bob]], pale);
      p.ball(88, foot - 38 - bob, 1.8, 1.6, [INK, INK]);
      for (const x of [66, 74]) { p.poly([[x - 4, foot - 47 - bob], [x - 1, foot - 60 - bob], [x + 5, foot - 47 - bob]], fur); p.poly([[x - 1, foot - 48 - bob], [x, foot - 55 - bob], [x + 3, foot - 48 - bob]], ramp('#5a2e28')); }
      eye(77, foot - 42 - bob, 2.2);
      saddle(45, foot - 33 - bob, ramp('#c8242a'));
      break;
    }
    case 'dragon': {
      const crust = ramp('#e8a848');
      const flap = go ? Math.sin(phase) * 12 : -3;
      legs([32, 38, 56, 61], foot - 15, 3.6, crust, ramp('#a85a22'), 6);
      // Rolled layers from the tail to the neck.
      p.limb(24, foot - 22 - bob, 8, foot - 32 - bob + flap * 0.2, 5, 1.6, crust);
      p.poly([[8, foot - 38 - bob + flap * 0.2], [13, foot - 32 - bob + flap * 0.2], [4, foot - 28 - bob + flap * 0.2]], ramp('#ff6a3a'));
      for (let i = 0; i < 6; i++) p.ball(26 + i * 7.6, foot - 24 - bob - Math.sin((i / 5) * Math.PI) * 4, 9.4 - Math.abs(i - 2.5) * 0.7, 12 - Math.abs(i - 2.5), crust, { bump: (x, y) => ((x * 2 + y) % 8 === 0 ? -0.3 : 0) + (x % 7 === 0 ? 0.14 : 0) });
      p.ball(48, foot - 14 - bob, 17, 4, ramp('#fff0c0', 0.8));
      for (const [x, y] of [[24, -34], [32, -38], [62, -38], [66, -46]]) p.poly([[x - 4, foot + y + 5 - bob], [x - 2, foot + y - 6 - bob], [x + 5, foot + y + 4 - bob]], ramp('#ff6a3a'));
      p.limb(64, foot - 28 - bob, 71, foot - 39 - bob, 8.6, 7.4, crust, (_, y) => (y % 5 === 0 ? -0.26 : 0));
      p.ball(75, foot - 44 - bob, 11, 9.6, crust);
      p.ball(86, foot - 40 - bob, 7.6, 5.6, crust);
      p.ball(85, foot - 36 - bob, 7, 3, ramp('#fff0c0', 0.8));
      p.line(80, foot - 37 - bob, 92, foot - 38 - bob, INK);
      p.poly([[86, foot - 37 - bob], [90, foot - 37 - bob], [88, foot - 33 - bob]], [WHITE, WHITE]);
      p.ball(90, foot - 43 - bob, 1.2, 1, [INK, INK]);
      for (const x of [68, 75]) { p.limb(x, foot - 51 - bob, x - 8, foot - 58 - bob, 3.4, 2, ramp('#ff7a4a')); p.limb(x - 8, foot - 58 - bob, x - 9, foot - 64 - bob, 2, 0.7, ramp('#fff4d8', 0.8)); }
      eye(78, foot - 46 - bob, 3);
      blush(76, foot - 39 - bob);
      // Both wings, the far one darker.
      const wing = (x: number, c: Ramp) => p.poly([[x, foot - 34 - bob], [x - 6, foot - 60 - bob - flap], [x - 14, foot - 50 - bob - flap * 0.8], [x - 22, foot - 58 - bob - flap * 0.7], [x - 24, foot - 46 - bob - flap * 0.4], [x - 32, foot - 46 - bob - flap * 0.3], [x - 16, foot - 32 - bob]], c, (a, b) => 0.8 - ((a * 3 + b * 2) % 17 < 2 ? 0.34 : 0));
      wing(48, ramp('#c8402a'));
      wing(42, ramp('#ff7a4a'));
      saddle(50, foot - 37 - bob, ramp('#8a3a2a'), 8);
      break;
    }
    case 'turtle': {
      const skin = ramp('#8ab06a');
      const slow = go ? Math.sin(phase) * 3 : 0;
      for (const [x, s] of [[24, 1], [34, -1], [58, -1], [66, 1]] as const) { p.limb(x, foot - 12, x + slow * s, foot - 3, 5, 4.4, skin); p.ball(x + slow * s + 1, foot - 1, 4.6, 2.4, ramp('#5a7a4a')); }
      p.limb(16, foot - 12, 9, foot - 9, 3, 1.2, skin);
      p.limb(68, foot - 16, 78, foot - 24, 6.4, 6, skin);
      p.ball(81, foot - 28, 8.4, 7.4, skin);
      p.line(83, foot - 25, 88, foot - 26, INK);
      eye(83, foot - 30, 2.8);
      blush(80, foot - 25);
      // A china bowl upside down would spill, so the jelly sits on top: nearly black, and it shines.
      const jelly = ramp('#4a2c22', 0.8);
      p.ball(43, foot - 22, 29, 22, jelly, { keep: (_, y) => y < foot - 13, bump: (x, y) => ((x + y * 2) % 22 < 2 || (x - y * 2 + 200) % 22 < 2 ? 0.16 : 0) });
      p.poly([[12, foot - 16], [74, foot - 16], [68, foot - 9], [18, foot - 9]], ramp('#f0f4ff', 0.8));
      p.rect(18, foot - 13, 50, 2, ramp('#3a6ad8')[3]);
      // Syrup runs down from the top.
      p.ball(42, foot - 40, 14, 4.4, ramp('#ffb83a'));
      for (const [x, h] of [[31, 11], [40, 16], [51, 9]]) p.limb(x, foot - 39, x - 1, foot - 39 + h, 2.4, 2, ramp('#ffb83a'));
      for (const [x, y] of [[26, -33], [29, -35]]) p.ball(x, foot + y, 2.2, 1.6, [WHITE, WHITE]);
      break;
    }
    case 'crab': {
      const shell = ramp('#ff7a30');
      const step = (i: number) => (go ? Math.sin(phase * 2 + i * 1.6) * 4 : 0);
      for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
        const [x, k] = [46 + s * (17 + i * 5), step(i + (s > 0 ? 3 : 0))];
        p.limb(46 + s * 16, foot - 15, x + s * 6, foot - 19 + i * 3 - Math.max(0, k), 2.6, 2.2, shell);
        p.limb(x + s * 6, foot - 19 + i * 3 - Math.max(0, k), x + s * 7 + k * 0.5, foot - 1, 2.2, 1, shell);
      }
      const snap = go ? Math.max(0, Math.sin(phase)) * 3 : 1;
      for (const s of [-1, 1]) {
        p.limb(46 + s * 20, foot - 22 - bob, 46 + s * 34, foot - 33 - bob, 4, 3.6, shell);
        p.ball(46 + s * 37, foot - 41 - bob, 7.6, 8.6, shell);
        p.poly([[46 + s * 33, foot - 45 - bob], [46 + s * (34 - snap), foot - 59 - bob], [46 + s * 39, foot - 47 - bob]], shell);
        p.poly([[46 + s * 38, foot - 45 - bob], [46 + s * (42 + snap), foot - 57 - bob], [46 + s * 44, foot - 43 - bob]], shell);
      }
      p.ball(46, foot - 22 - bob, 25, 14, shell, { bump: (x, y) => (hash(x >> 1, y >> 1, 5) > 0.92 ? -0.2 : 0) });
      p.ball(46, foot - 14 - bob, 17, 5, ramp('#ffd8a0', 0.8));
      // Fried garlic, chillies and spring onions, piled up like in a typhoon shelter.
      for (let i = 0; i < 46; i++) { const [a, b, c] = [hash(i, 1, 3), hash(i, 2, 3), hash(i, 3, 3)]; const x = 28 + a * 36; p.ball(x, foot - 32 - bob - (1 - Math.abs(x - 46) / 20) * 5 + b * 5, 1.9, 1.6, ramp(c < 0.7 ? '#e8b84a' : c < 0.85 ? '#d8342a' : '#5ab04a')); }
      for (const s of [-1, 1]) { p.limb(46 + s * 7, foot - 21 - bob, 46 + s * 9, foot - 28 - bob, 1.6, 1.4, shell); eye(46 + s * 9, foot - 22 - bob, 3); }
      p.line(42, foot - 15 - bob, 50, foot - 15 - bob, INK);
      for (const s of [-1, 1]) blush(46 + s * 15, foot - 17 - bob);
      break;
    }
    case 'panda': {
      const white = ramp('#f8f4ee', 0.8);
      const black = ramp('#3a3444', 0.8);
      legs([28, 35, 56, 62], foot - 14, 5.4, black, ramp('#241f2c'), 5);
      p.ball(43, foot - 25 - bob, 26, 17, white);
      p.ball(58, foot - 25 - bob, 9, 15, black);
      p.ball(18, foot - 27 - bob, 4, 4, black);
      for (const x of [62, 77]) p.ball(x, foot - 50 - bob, 4.6, 4.6, black);
      p.ball(71, foot - 38 - bob, 14, 12.6, white);
      p.ball(76, foot - 40 - bob, 4.4, 5, black);
      p.ball(66, foot - 40 - bob, 4, 4.8, black);
      for (const x of [77, 67]) { p.set(x, foot - 41 - bob, WHITE); p.set(x + 1, foot - 41 - bob, WHITE); p.set(x, foot - 40 - bob, WHITE); }
      p.ball(79, foot - 34 - bob, 2.4, 1.8, [INK, INK]);
      blush(72, foot - 32 - bob);
      // Noodles hang from its mouth, and swing.
      for (let i = 0; i < 5; i++) { const w = Math.sin(phase + i) * 2; p.limb(76 + i * 1.6, foot - 31 - bob, 77 + i * 1.8 + w, foot - 17 - bob + (i % 2) * 3, 1, 1, ramp('#ffd860')); }
      // The bamboo pole that kneads the dough.
      p.limb(20, foot - 45 - bob, 60, foot - 41 - bob, 2.8, 2.8, ramp('#8ac04a'), (x) => (x % 9 === 0 ? -0.3 : 0));
      for (const [x, y] of [[20, -50], [16, -47]]) p.poly([[x + 2, foot + y + 5 - bob], [x - 6, foot + y - bob], [x + 4, foot + y + 1 - bob]], ramp('#5aa03a'));
      break;
    }
    case 'bus': {
      const red = ramp('#e83a30');
      const [top, low] = [foot - 47 - bob, foot - 8 - bob];
      const flap = go ? Math.sin(phase) * 4 : 0;
      // The tail of a whale behind the engine.
      p.limb(16, foot - 22 - bob, 6, foot - 31 - bob, 7, 4, red);
      for (const s of [-1, 1]) p.poly([[8, foot - 30 - bob], [1 + s * 3, foot - 44 - bob + flap * s], [9 + s * 7, foot - 40 - bob + flap]], red);
      p.poly([[14, top + 4], [20, top], [78, top], [87, top + 8], [90, low - 14], [84, low], [18, low], [12, low - 8]], red);
      p.poly([[16, low - 5], [88, low - 8], [83, low + 1], [20, low + 1]], ramp('#fff4e0', 0.8));
      p.rect(14, foot - 29 - bob, 74, 3, ramp('#fff4e0')[4]);
      for (let i = 0; i < 6; i++) { p.rect(21 + i * 9, top + 5, 7, 8, ramp('#8ad8f0')[3]); p.rect(21 + i * 9, top + 5, 7, 2, ramp('#d8f8ff')[5]); }
      for (let i = 0; i < 4; i++) { p.rect(21 + i * 9, foot - 23 - bob, 7, 7, ramp('#ffe9a0')[4]); p.rect(21 + i * 9, foot - 23 - bob, 7, 2, ramp('#fff8d8')[5]); }
      p.rect(75, top + 5, 11, 5, INK);
      p.stamp(['x.x.xx', 'xxx..x', 'x.x.xx'], { x: ramp('#ffd23a')[4] }, 77, top + 6);
      eye(80, foot - 26 - bob, 3.4);
      blush(76, foot - 19 - bob);
      p.line(79, foot - 16 - bob, 88, foot - 18 - bob, INK);
      for (const x of [28, 70]) { p.ball(x, foot - 5, 6.6, 6.4, ramp('#3a3444')); const a = phase * 1.5; p.ball(x, foot - 5, 2.8, 2.8, ramp('#d8dce8')); p.set(x + Math.cos(a) * 4.4, foot - 5 + Math.sin(a) * 4.4, WHITE); }
      // It breathes out like any other whale.
      for (let i = 0; i < 3; i++) p.ball(66 + (i - 1) * 5, top - 7 - (i === 1 ? 4 : 0) - (go ? (frame + i) % 3 : 0), 2.4, 2.4, ramp('#d8f4ff', 0.6));
      p.limb(66, top, 66, top - 6, 1.6, 1.2, ramp('#d8f4ff', 0.6));
      break;
    }
    case 'cat': {
      const fur = ramp('#fff8f0', 0.7);
      const wave = go ? Math.sin(phase) * 4 : 0;
      legs([28, 34, 56, 61], foot - 15, 4, fur, ramp('#ffc8c0'), 7);
      p.limb(24, foot - 26 - bob, 12, foot - 38 - bob, 4, 3.6, fur);
      p.limb(12, foot - 38 - bob, 16, foot - 50 - bob - wave * 0.4, 3.6, 2.4, ramp('#e8903a'));
      p.ball(43, foot - 26 - bob, 23, 14, fur);
      p.ball(34, foot - 32 - bob, 9, 6, ramp('#e8903a'));
      p.ball(50, foot - 33 - bob, 6, 4.4, ramp('#4a4050'));
      p.ball(70, foot - 40 - bob, 13.4, 11.6, fur);
      for (const x of [61, 76]) { p.poly([[x - 5, foot - 47 - bob], [x - 1, foot - 59 - bob], [x + 6, foot - 48 - bob]], x < 70 ? ramp('#e8903a') : fur); p.poly([[x - 2, foot - 48 - bob], [x, foot - 55 - bob], [x + 3, foot - 48 - bob]], ramp('#ffa8a8')); }
      // Its eyes are closed with pleasure.
      for (const x of [68, 78]) { p.line(x - 2, foot - 41 - bob, x, foot - 43 - bob, INK); p.line(x, foot - 43 - bob, x + 2, foot - 41 - bob, INK); }
      p.ball(74, foot - 37 - bob, 1.6, 1.2, ramp('#ff8a8a'));
      blush(66, foot - 36 - bob); blush(80, foot - 36 - bob);
      p.limb(61, foot - 29 - bob, 76, foot - 28 - bob, 2.6, 2.6, ramp('#e8362e'));
      p.ball(70, foot - 25 - bob, 3.6, 3.6, ramp('#ffd23a'));
      // One paw is always up.
      p.limb(78, foot - 26 - bob, 87, foot - 42 - bob + wave, 4, 4.4, fur);
      p.ball(87, foot - 44 - bob + wave, 4.6, 4.4, fur);
      p.ball(87, foot - 43 - bob + wave, 1.8, 1.6, ramp('#ffa8a8'));
      p.ball(42, foot - 41 - bob, 10, 5.6, ramp('#ffd23a'), { bump: (x) => (Math.abs(x - 42) < 1 ? -0.3 : 0) });
      break;
    }
    case 'lion': {
      const red = ramp('#e8362e');
      const gold = ramp('#ffc02a');
      const white = ramp('#fff8f0', 0.6);
      const shake = go ? Math.sin(phase * 2) * 1.6 : 0;
      legs([27, 33, 55, 60], foot - 15, 4, gold, red, 9);
      for (const x of [27, 33, 55, 60]) p.ball(x, foot - 12, 5, 3.4, white);
      // A coat of cloth in stripes, with fur between them.
      for (let i = 0; i < 7; i++) { const x = 20 + i * 6.4; const y = foot - 27 - bob - Math.sin((i / 6) * Math.PI) * 5 + Math.sin(phase + i) * (go ? 1.4 : 0); p.ball(x, y, 7, 12, [red, gold, ramp('#2a9a6a')][i % 3]); p.ball(x + 3, y + 10, 4, 2.4, white); }
      p.limb(17, foot - 30 - bob, 8, foot - 40 - bob + shake, 3, 4.6, white);
      // The large head: eyebrows, mirror, horn and a mouth that never stops.
      const [hx, hy] = [72, foot - 40 - bob + shake];
      p.ball(hx, hy, 17, 14, red);
      p.ball(hx + 1, hy + 10, 14, 5, white);
      const open = go ? 3 + Math.abs(Math.sin(phase)) * 4 : 3;
      p.ball(hx + 9, hy + 8, 9, open + 1, ramp('#5a1420'));
      p.ball(hx + 9, hy + 6 + open, 9, 3, gold);
      for (const x of [2, 13]) { p.ball(hx + x, hy - 4, 5.4, 5.4, gold); p.ball(hx + x + 1, hy - 4, 3.6, 3.8, [WHITE, WHITE]); p.ball(hx + x + 2, hy - 4, 1.8, 2, [INK, INK]); p.ball(hx + x, hy - 10, 5.4, 2.2, white); }
      p.ball(hx + 7, hy + 1, 3.4, 2.6, ramp('#2a9a6a'));
      p.poly([[hx - 1, hy - 12], [hx + 3, hy - 24], [hx + 8, hy - 12]], gold);
      p.ball(hx + 4, hy - 12, 2.8, 2.8, ramp('#d8f4ff', 0.6));
      for (const [x, y, c] of [[-13, -8, '#ff8ac0'], [-9, -14, '#5ad0f0'], [15, -11, '#ff8ac0']] as const) p.ball(hx + x, hy + y, 3.4, 3.4, ramp(c));
      p.poly([[hx - 12, hy - 4], [hx - 23, hy - 9], [hx - 13, hy + 5]], gold);
      break;
    }
    case 'goose': {
      const roast = ramp('#c8642a');
      const flap = go ? Math.sin(phase) * 12 : 0;
      for (const [x, s] of [[42, 0], [51, Math.PI]] as const) { const k = go ? Math.sin(phase + s) * 7 : 0; p.limb(x, foot - 13, x + k, foot - 3, 2, 1.6, ramp('#ff9a3a')); p.poly([[x + k - 3, foot], [x + k + 8, foot], [x + k + 2, foot - 4]], ramp('#ff9a3a')); }
      // Tail feathers of fire.
      for (const [i, c] of ['#ff4a2a', '#ff8a2a', '#ffd24a', '#ff8a2a', '#ff4a2a'].entries()) { const w = Math.sin(phase + i) * 2.4; p.limb(28, foot - 26 - bob, 8 + Math.abs(i - 2) * 3, foot - 54 + i * 8 - bob + w, 4.4, 1.4, ramp(c)); p.ball(8 + Math.abs(i - 2) * 3, foot - 54 + i * 8 - bob + w, 3.2, 3.2, ramp(c)); }
      p.ball(45, foot - 24 - bob, 22, 14, roast, { bump: (x, y) => (hash(x, y, 4) > 0.95 ? -0.2 : 0) + (y < foot - 29 - bob ? 0.12 : 0) });
      p.ball(45, foot - 31 - bob, 10, 2.6, ramp('#ffd8a0', 0.7));
      p.limb(60, foot - 30 - bob, 70, foot - 46 - bob, 5.4, 4, roast);
      p.limb(70, foot - 46 - bob, 72, foot - 54 - bob, 4, 4, roast);
      p.ball(74, foot - 56 - bob, 7, 6.2, roast);
      p.poly([[79, foot - 59 - bob], [92, foot - 55 - bob], [79, foot - 52 - bob]], ramp('#ffb03a'));
      for (const [x, c] of [[-4, '#ff4a2a'], [0, '#ffd24a'], [4, '#ff8a2a']] as const) p.limb(73, foot - 61 - bob, 71 + x - (go ? 3 : 0), foot - 69 - bob, 1.6, 1, ramp(c));
      eye(76, foot - 57 - bob, 2.2);
      blush(74, foot - 52 - bob);
      // A plum sauce pot around its neck.
      p.ball(66, foot - 33 - bob, 4, 4, ramp('#a83a5a'));
      const wing = (x: number, c: Ramp, tip: Ramp) => { for (let i = 0; i < 4; i++) p.limb(x, foot - 28 - bob, x - 12 - i * 3, foot - 40 - bob - flap + i * 7, 4.6, 2, i % 2 ? tip : c); };
      wing(50, ramp('#a84a22'), ramp('#e8782a'));
      wing(45, ramp('#e8782a'), ramp('#ffb03a'));
      saddle(46, foot - 36 - bob, ramp('#8a1f2a'), 7);
      break;
    }
    case 'deer': {
      const night = ramp('#3a3f9a');
      const star = (x: number, y: number) => hash(x, y, 11) > 0.955;
      legs([30, 35, 57, 62], foot - 20, 2.6, night, ramp('#c8d8ff'), 11);
      p.ball(45, foot - 28 - bob, 22, 11, night, { bump: (x, y) => (star(x, y) ? 0.7 : 0) + (y > foot - 24 - bob ? 0.12 : 0) });
      p.ball(47, foot - 21 - bob, 13, 4, ramp('#8a7ae8', 0.7));
      p.limb(24, foot - 32 - bob, 17, foot - 36 - bob, 3.6, 2, ramp('#d8e4ff', 0.6));
      p.limb(61, foot - 31 - bob, 70, foot - 47 - bob, 6, 4.4, night, (x, y) => (star(x, y) ? 0.6 : 0));
      p.ball(74, foot - 50 - bob, 7.6, 6, night);
      p.ball(81, foot - 47 - bob, 4.6, 3.6, ramp('#8a7ae8', 0.7));
      p.ball(85, foot - 48 - bob, 1.4, 1.2, [INK, INK]);
      p.limb(68, foot - 54 - bob, 62, foot - 57 - bob, 2.4, 1.2, night);
      eye(76, foot - 51 - bob, 2.2);
      // Antlers of light, with a star at every tip.
      const glow = ramp('#fff0a8', 0.5);
      for (const s of [0, 6]) {
        const [x, y] = [70 + s, foot - 55 - bob];
        p.limb(x, y, x - 6, y - 10, 1.4, 1.2, glow);
        p.limb(x - 3, y - 5, x + 4, y - 10, 1.2, 1, glow);
        for (const [dx, dy] of [[-6, -11], [4, -11]]) { p.set(x + dx, y + dy, WHITE); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.set(x + dx + i, y + dy + j, glow[4]); }
      }
      // Stardust behind it.
      for (let i = 0; i < 6; i++) { const t = ((go ? frame : 0) + i * 2) % 12; p.set(14 - t, foot - 40 + i * 7 - bob, glow[5 - (t >> 2)]); }
      saddle(45, foot - 38 - bob, ramp('#c8a0ff'), 8);
      break;
    }
    case 'loong': {
      // A long roll of rice noodle, shiny with soy sauce, that rides on little clouds.
      const skin = ramp('#f4fbf0', 0.7);
      const spine = ramp('#4ac8a0');
      const at = (t: number): [number, number] => [12 + t * 58, foot - 27 - bob - Math.sin(t * 5.4 + phase) * (go ? 5 : 3.4) - t * t * 12];
      for (let i = 0; i < 5; i++) { const x = 15 + i * 13; p.ball(x, foot - 5 + (i % 2), 9, 5, ramp('#e8f8ff', 0.5)); p.ball(x + 4, foot - 9 + (i % 2), 5, 4, ramp('#ffffff', 0.4)); }
      for (let i = 0; i < 18; i++) { const [x, y] = at(i / 17); p.ball(x, y, 6 + Math.sin((i / 17) * Math.PI) * 4, 7 + Math.sin((i / 17) * Math.PI) * 3, skin, { bump: (_, b) => (b > y + 4 ? -0.14 : 0) }); }
      // Prawns show through, and the sauce runs down.
      for (const t of [0.25, 0.48, 0.7]) { const [x, y] = at(t); p.ball(x, y + 1, 4, 2.6, ramp('#ffb09a', 0.7)); }
      for (const t of [0.16, 0.36, 0.58, 0.8]) { const [x, y] = at(t); p.limb(x, y - 7, x + 2, y + 2, 1.6, 1.1, ramp('#7a3a1e')); }
      for (let i = 1; i < 16; i += 2) { const [x, y] = at(i / 17); p.poly([[x - 3, y - 8], [x - 1, y - 15], [x + 3, y - 8]], spine); }
      for (const t of [0.3, 0.72]) { const [x, y] = at(t); const k = go ? Math.sin(phase + t * 9) * 4 : 0; p.limb(x, y + 7, x + k, y + 15, 2.2, 1.6, skin); for (const s of [-3, 0, 3]) p.limb(x + k, y + 15, x + k + s, y + 18, 1, 0.7, spine); }
      const [tx, ty] = at(0);
      for (const d of [-7, 0, 7]) p.limb(tx, ty, tx - 9, ty + d - 3, 2.4, 0.9, spine);
      const [hx, hy] = [74, foot - 45 - bob + (go ? Math.sin(phase + 5.4) : 0) * 2];
      p.limb(66, foot - 38 - bob, hx, hy, 7, 7, skin);
      for (let i = 0; i < 6; i++) p.ball(hx - 8 - (i % 2) * 2, hy - 8 + i * 4, 3.6, 3, spine);
      p.ball(hx, hy, 10, 8.6, skin);
      p.ball(hx + 9, hy + 3, 7, 5, skin);
      p.ball(hx + 14, hy + 1, 2.4, 2, ramp('#ffb0a0'));
      for (const s of [-3, 3]) { p.limb(hx + s - 2, hy - 7, hx + s - 7, hy - 17, 2, 1.1, ramp('#ffc83a')); p.limb(hx + s - 5, hy - 12, hx + s - 1, hy - 17, 1.3, 0.8, ramp('#ffc83a')); }
      for (const d of [0, 4]) { p.line(hx + 12, hy + 5, hx + 16, hy + 10 + d, spine[2]); p.line(hx + 16, hy + 10 + d, hx + 12, hy + 15 + d, spine[2]); }
      p.line(hx + 4, hy + 7, hx + 14, hy + 6, INK);
      eye(hx + 3, hy - 2, 2.8);
      blush(hx + 1, hy + 4);
      const [sx, sy] = at(0.52);
      saddle(sx, sy - 9, ramp('#1f8a6a'), 8);
      break;
    }
    case 'tabby': {
      const fur = ramp('#f0f2f8', 0.7);
      const iron = ramp('#5a6478');
      legs([27, 33, 56, 62], foot - 17, 4.6, fur, ramp('#aab2c4'), 10);
      p.limb(23, foot - 30 - bob, 11, foot - 40 - bob, 4, 3.6, fur);
      p.limb(11, foot - 40 - bob, 13, foot - 53 - bob + (go ? Math.sin(phase) * 3 : 0), 3.6, 3, iron);
      // Stripes that are slats of a shutter.
      p.ball(44, foot - 28 - bob, 24, 13, fur, { bump: (x, y) => ((x + (y >> 2)) % 9 < 2 && y < foot - 22 - bob ? -0.7 : 0) });
      p.ball(64, foot - 33 - bob, 10, 11, fur);
      p.ball(73, foot - 42 - bob, 12.6, 11, fur);
      for (const x of [64, 79]) { p.ball(x, foot - 52 - bob, 4.4, 4.4, fur); p.ball(x, foot - 51 - bob, 2.2, 2.2, ramp('#ffb0b8')); }
      p.ball(82, foot - 38 - bob, 6, 5, ramp('#ffffff', 0.5));
      p.ball(86, foot - 41 - bob, 2, 1.5, ramp('#ff8a9a'));
      // The mark of the shop on its forehead, and whiskers.
      for (const d of [0, 3, 6]) p.rect(70, foot - 52 - bob + d, 8, 1, iron[1]);
      p.rect(73, foot - 53 - bob, 2, 9, iron[1]);
      for (const d of [0, 3]) { p.line(62, foot - 39 - bob + d, 67, foot - 38 - bob + d, iron[2]); p.line(85, foot - 36 - bob + d, 91, foot - 37 - bob + d, iron[2]); }
      p.line(82, foot - 36 - bob, 86, foot - 37 - bob, INK);
      eye(77, foot - 43 - bob, 2.8); eye(69, foot - 43 - bob, 2.4);
      blush(70, foot - 37 - bob);
      // Keys around its neck.
      p.limb(62, foot - 29 - bob, 76, foot - 29 - bob, 2.2, 2.2, ramp('#e8362e'));
      for (const x of [66, 71]) { p.ball(x, foot - 25 - bob, 2.4, 2.4, ramp('#ffc83a')); p.rect(x, foot - 23 - bob, 1, 6, ramp('#ffc83a')[4]); p.rect(x + 1, foot - 19 - bob, 2, 1, ramp('#ffc83a')[4]); }
      saddle(43, foot - 41 - bob, ramp('#3a4a6a'), 9);
      break;
    }
    case 'robin': {
      const red = ramp('#f04a2a');
      const gold = ramp('#ffc83a');
      const flap = go ? Math.sin(phase) * 11 : 2;
      for (const [x, s] of [[43, 0], [52, Math.PI]] as const) { const k = go ? Math.sin(phase + s) * 7 : 0; p.limb(x, foot - 13, x + k, foot - 3, 2, 1.5, gold); p.poly([[x + k - 3, foot], [x + k + 8, foot], [x + k + 2, foot - 4]], gold); }
      // Five streamers for a tail, a small lantern on each.
      for (let i = 0; i < 5; i++) { const w = Math.sin(phase + i) * 2.6; const [x, y] = [9 + Math.abs(i - 2) * 2, foot - 52 + i * 10 - bob + w]; p.limb(28, foot - 26 - bob, x, y, 2.6, 1, i % 2 ? gold : red); p.ball(x, y + 3, 3.6, 4, ramp('#ff8a3a', 0.5)); p.rect(x - 1, y - 2, 3, 1, gold[4]); p.rect(x, y + 7, 1, 3, gold[3]); }
      // The body is a paper lantern with ribs, lit from within.
      const light = 0.14 + (go ? (frame % 2) * 0.08 : 0);
      p.ball(46, foot - 26 - bob, 22, 16, red, { bump: (x, y) => (Math.abs(((x - 46) / Math.max(4, Math.sqrt(Math.max(0, 1 - ((y - foot + 26 + bob) / 16) ** 2)) * 22)) * 3.4 % 1) < 0.16 ? -0.24 : 0) + ((x - 48) ** 2 / 190 + (y - foot + 24 + bob) ** 2 / 90 < 1 ? light + 0.16 : 0) });
      p.ball(46, foot - 41 - bob, 9, 2.6, gold);
      p.ball(46, foot - 11 - bob, 8, 2.4, gold);
      p.limb(61, foot - 32 - bob, 69, foot - 46 - bob, 5.6, 5, red);
      p.ball(72, foot - 50 - bob, 8.4, 7.6, red);
      p.ball(74, foot - 47 - bob, 5, 4, ramp('#ffe0b0', 0.6));
      p.poly([[79, foot - 53 - bob], [90, foot - 49 - bob], [79, foot - 46 - bob]], gold);
      for (const [x, h] of [[-5, 9], [0, 13], [5, 9]]) { p.limb(70, foot - 56 - bob, 69 + x - (go ? 3 : 0), foot - 56 - h - bob, 1.5, 0.9, gold); p.ball(69 + x - (go ? 3 : 0), foot - 57 - h - bob, 2, 2, ramp('#ffe88a', 0.5)); }
      eye(74, foot - 52 - bob, 2.5);
      blush(71, foot - 46 - bob);
      for (let i = 0; i < 4; i++) p.limb(48, foot - 29 - bob, 33 - i * 3, foot - 42 - bob - flap + i * 7, 4.8, 1.8, i % 2 ? gold : ramp('#ff7a3a'));
      saddle(48, foot - 43 - bob, ramp('#a81f2a'), 7);
      break;
    }
    case 'mill': {
      const skin = ramp('#6a9aa0');
      const stone = ramp('#a8b4b8');
      const crawl = go ? Math.sin(phase) * 5 : 0;
      for (const [x, s] of [[24, 1], [36, -1], [56, 1], [66, -1]]) { p.limb(x, foot - 12, x + crawl * s, foot - 4, 6.4, 5.4, skin); for (const d of [-2, 1, 4]) p.ball(x + crawl * s + d, foot - 1, 1.4, 1.2, ramp('#e8f0f0')); }
      p.limb(68, foot - 17 - bob * 0.5, 80, foot - 25 - bob * 0.5, 6.6, 6, skin);
      p.ball(83, foot - 27 - bob * 0.5, 8.4, 7.4, skin);
      // A snake for a tail that keeps looking over its shoulder.
      const wag = go ? Math.sin(phase * 2) * 2 : 0;
      p.limb(20, foot - 16, 9, foot - 22, 3.4, 3, ramp('#3a6a72'));
      p.limb(9, foot - 22, 10 + wag, foot - 36, 3, 2.8, ramp('#3a6a72'));
      p.ball(14 + wag, foot - 38, 4.6, 3.4, ramp('#3a6a72'));
      p.set(16 + wag, foot - 39, ramp('#ffe08a')[5]); p.line(18 + wag, foot - 37, 21 + wag, foot - 37, ramp('#ff5a5a')[3]);
      // Two millstones on top of each other, with sesame running down, and the mouth of a well.
      const [cx, cy] = [44, foot - 20 - bob * 0.5];
      p.ball(cx, cy + 4, 27, 10, stone, { bump: (x, y) => ((x * 3 + y * 5) % 17 === 0 ? -0.24 : 0) });
      p.rect(cx - 24, cy - 2, 49, 2, ramp('#3a3a44')[2]);
      for (const x of [-15, -2, 12]) p.limb(cx + x, cy - 1, cx + x + 1, cy + 7, 2.2, 1.2, ramp('#3a3440'));
      p.ball(cx, cy - 8, 23, 9, stone, { bump: (x, y) => ((x + phase * 4) % 8 < 1.4 ? -0.24 : 0) + (y > cy - 4 ? -0.1 : 0) });
      p.ball(cx, cy - 15, 15, 4.4, ramp('#7a8a90'));
      p.ball(cx, cy - 15, 10, 2.6, ramp('#2a4a6a'));
      p.limb(cx - 20, cy - 12, cx - 27, cy - 19, 2, 1.8, ramp('#9a6a3a'));
      eye(86, foot - 29 - bob * 0.5, 2.5);
      p.line(85, foot - 23 - bob * 0.5, 90, foot - 24 - bob * 0.5, INK);
      for (const d of [0, 3]) p.line(81, foot - 33 - bob * 0.5 - d, 87, foot - 33 - bob * 0.5 - d, ramp('#e8f0f0')[3]);
      blush(82, foot - 24 - bob * 0.5);
      saddle(cx, cy - 18, ramp('#2a5a6a'), 8);
      break;
    }
    case 'unicorn': {
      const jade = ramp('#a8ecc8', 0.8);
      const gold = ramp('#ffc83a');
      const mane = ramp('#ff9a4a');
      legs([29, 35, 57, 62], foot - 20, 3.4, jade, gold, 12);
      // Little flames at every joint, and a tail like one.
      for (const [x, y] of [[29, 17], [57, 17]]) for (const d of [0, 4]) p.poly([[x - 2, foot - y + d], [x - 10, foot - y - 4 + d - (go ? 1 : 0)], [x - 1, foot - y - 3 + d]], mane);
      for (let i = 0; i < 4; i++) p.limb(23, foot - 32 - bob, 7 + i * 2, foot - 46 + i * 6 - bob + Math.sin(phase + i) * 2.4, 4, 1.4, i % 2 ? gold : mane);
      p.ball(45, foot - 29 - bob, 22, 12, jade, { bump: (x, y) => ((x + ((y >> 2) % 2) * 3) % 6 === 0 && y % 4 < 2 ? -0.28 : 0) });
      p.ball(46, foot - 21 - bob, 13, 3.6, gold);
      p.limb(61, foot - 33 - bob, 69, foot - 47 - bob, 7, 5.4, jade);
      for (let i = 0; i < 6; i++) p.ball(58 + i * 2.2 - (go ? 2 : 0), foot - 37 - i * 3.4 - bob, 4, 3.4, i % 2 ? gold : mane);
      p.ball(74, foot - 51 - bob, 8.4, 7.4, jade);
      p.ball(81, foot - 47 - bob, 5.6, 4.6, ramp('#e0fff0', 0.6));
      p.ball(85, foot - 49 - bob, 1.3, 1.2, [INK, INK]);
      // One horn, with a star at its tip.
      p.limb(75, foot - 57 - bob, 82, foot - 68 - bob, 2.2, 0.9, gold, (_, y) => (y % 3 === 0 ? -0.3 : 0));
      p.set(83, foot - 69 - bob, WHITE); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.set(83 + i, foot - 69 - bob + j, gold[5]);
      p.limb(68, foot - 55 - bob, 62, foot - 59 - bob, 2.6, 1.3, jade);
      for (const d of [0, 4]) p.line(83, foot - 43 - bob, 80 + d, foot - 36 - bob, gold[3]);
      eye(76, foot - 52 - bob, 2.6);
      blush(75, foot - 46 - bob);
      for (let i = 0; i < 5; i++) { const t = ((go ? frame : 0) + i * 2) % 10; p.set(16 - t, foot - 6 - i * 3, gold[5]); p.set(15 - t, foot - 6 - i * 3, WHITE); }
      saddle(44, foot - 40 - bob, ramp('#e8483a'), 9);
      break;
    }
    case 'cart': {
      // Everything a hawker needs: a pan, two pots, an umbrella and a wheel that squeaks.
      const wood = ramp('#b8743a');
      const rattle = go ? (frame % 2) * 1.2 : 0;
      for (const x of [24, 66]) { p.ball(x, foot - 8, 8.4, 8.4, ramp('#3a3444')); p.ball(x, foot - 8, 6, 6, ramp('#c8ccd8')); for (let i = 0; i < 3; i++) { const a = phase * 1.4 + (i / 3) * Math.PI; p.line(x - Math.cos(a) * 5.4, foot - 8 - Math.sin(a) * 5.4, x + Math.cos(a) * 5.4, foot - 8 + Math.sin(a) * 5.4, ramp('#5a5468')[2]); } p.ball(x, foot - 8, 1.8, 1.8, ramp('#ff6a3a')); }
      p.poly([[12, foot - 32 - rattle], [76, foot - 32 - rattle], [73, foot - 12 - rattle], [15, foot - 12 - rattle]], wood, (x, y) => 0.72 - ((y - foot + 60) % 7 === 0 ? 0.3 : 0) - (x % 23 === 0 ? 0.2 : 0));
      p.rect(10, foot - 35 - rattle, 69, 4, ramp('#d8dce8')[4]);
      p.rect(10, foot - 31 - rattle, 69, 1, ramp('#d8dce8')[2]);
      // A red cloth with a sign that says nothing in particular.
      p.poly([[24, foot - 29 - rattle], [60, foot - 29 - rattle], [58, foot - 16 - rattle], [26, foot - 16 - rattle]], ramp('#e8362e'));
      for (const x of [33, 42, 51]) { p.ball(x, foot - 22.5 - rattle, 3.4, 3.4, ramp('#ffd24a')); p.ball(x, foot - 22.5 - rattle, 1.6, 1.6, ramp('#ff8a3a')); }
      p.ball(66, foot - 38 - rattle, 9, 5, ramp('#4a4a58'));
      for (const [x, y] of [[61, -40], [66, -42], [70, -40]]) p.ball(x, foot + y - rattle, 3, 2.8, ramp('#ffb83a'));
      for (let i = 0; i < 3; i++) { const t = ((go ? frame : 0) + i * 2) % 6; p.ball(62 + i * 4 + Math.sin(t + i) * 2, foot - 46 - t * 3 - rattle, 2, 1.6, ramp('#ffffff', 0.4)); }
      p.limb(76, foot - 33 - rattle, 87, foot - 42 - rattle, 2, 2, ramp('#8a5a30'));
      p.ball(88, foot - 43 - rattle, 2.6, 2.6, ramp('#ff6a3a'));
      // Two round lamps make a face, by accident.
      for (const y of [-27, -19]) { p.ball(78, foot + y - rattle, 3.6, 3.6, ramp('#fff0a0', 0.5)); }
      eye(79, foot - 27 - rattle, 1.8); eye(79, foot - 19 - rattle, 1.8);
      // The umbrella leans behind.
      p.limb(20, foot - 33 - rattle, 15, foot - 62 - rattle, 1.4, 1.4, ramp('#c8ccd8'));
      for (let i = 0; i < 6; i++) p.poly([[14, foot - 68 - rattle], [0 + i * 5, foot - 56 - rattle + Math.abs(i - 2.5)], [5 + i * 5, foot - 56 - rattle + Math.abs(i - 1.5)]], ramp(i % 2 ? '#ffffff' : '#3a8ae8', 0.7));
      saddle(42, foot - 38 - rattle, ramp('#3a6ad0'), 9);
      break;
    }
  }
  // Grown ones carry a banner behind the saddle, and the largest wear gold.
  if (rank) {
    const top = foot - SEAT[id].up * 2 - bob;
    const x = RIDE_SIZE.w / 2 - SEAT[id].back * 2 - 12;
    const cloth = ramp(rank > 1 ? '#ffc14a' : '#e8483a');
    const fly = go ? Math.sin(phase * 2) * 2 : 0;
    p.limb(x, top + 6, x - 3, top - 22, 1.2, 1, ramp('#8a5a3c'));
    p.poly([[x - 3, top - 22], [x - 19, top - 18 + fly], [x - 15, top - 14 + fly], [x - 20, top - 9 + fly], [x - 2, top - 11]], cloth);
    p.ball(x - 3, top - 23, 2, 2, ramp('#ffd24a'));
    if (rank > 1) {
      for (const [dx, dy] of [[-10, 2], [-2, 5], [7, 6], [16, 5], [24, 2]]) { p.ball(x + 12 + dx, top + dy + 5, 2.2, 2.2, ramp('#ffd24a')); p.set(x + 11 + dx, top + dy + 4, WHITE); }
      for (let i = 0; i < 5; i++) { const a = (go ? frame : 0) * 0.5 + i * 1.3; p.set(48 + Math.cos(a) * 42, foot - 34 + Math.sin(a) * 30, ramp('#fff0a8', 0.5)[4]); }
    }
  }
  return p.outline();
}

const icons = new Map<string, string>();
/** How grand it looks at a level. */
export const rankOf = (level: number) => (level >= 10 ? 2 : level >= 5 ? 1 : 0);
export function mountIcon(id: MountId, rank = 0): string {
  const key = `${id}${rank}`;
  let u = icons.get(key);
  if (!u) icons.set(key, (u = mount(id, -1, rank).canvas().toDataURL()));
  return u;
}
