// Mounts, all of them from the side and facing right. Six pictures make one stride.
import type { MountId } from '../data/joy';
import { hash } from '../sim/noise';
import { INK, pack, Pix, ramp, type Ramp } from './pix';

export const RIDE_SIZE = { w: 96, h: 76, foot: 70 };
export const STRIDE = 6;
/** How high up the rider sits, in world units, and how far back. */
export const SEAT: Record<MountId, { up: number; back: number }> = {
  snail: { up: 17, back: 5 }, goat: { up: 13, back: 2 }, duck: { up: 13, back: 3 }, hare: { up: 14, back: 3 }, pig: { up: 11, back: 2 }, rhino: { up: 14, back: 4 }, fox: { up: 12, back: 3 }, dragon: { up: 18, back: 3 },
};
const WHITE = pack([255, 255, 255]);
const TAU = Math.PI * 2;

/** Frame -1 stands still. */
export function mount(id: MountId, frame: number): Pix {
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
  }
  return p.outline();
}

const icons = new Map<MountId, string>();
export function mountIcon(id: MountId): string {
  let u = icons.get(id);
  if (!u) icons.set(id, (u = mount(id, -1).canvas().toDataURL()));
  return u;
}
