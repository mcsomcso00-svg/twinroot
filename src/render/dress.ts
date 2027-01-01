// Outfits: what a hero looks like instead of its gear. Each has a cut of its own, something on the head and often
// something behind the back.
import type { SkinId } from '../data/joy';
import { hash } from '../sim/noise';
import { INK, pack, type Pix, ramp, type Ramp } from './pix';

const WHITE = pack([255, 255, 255]);
const TAU = Math.PI * 2;

/** Where the parts of the hero are in the picture. */
export interface Fit { cx: number; /** Top of the chest, the ground, and the middle of the head. */ top: number; foot: number; head: number; bob: number; back: boolean; walking: boolean; phase: number; wave: number }
export interface Dress {
  coat: Ramp; sleeve: Ramp; trim: Ramp; shoe: Ramp; legs: Ramp; scarf: Ramp;
  /** How far the skirt reaches down, and how wide it swings. */
  skirt: number; flare: number;
  /** Colour of the hem, when it is another one. */
  hem?: Ramp;
  behind?(p: Pix, f: Fit): void;
  chest?(p: Pix, f: Fit): void;
  hat(p: Pix, f: Fit): void;
  /** The hair does not show under it. */
  hood?: boolean;
}

/** A hood with an opening for the face. */
function hood(p: Pix, f: Fit, c: Ramp, edge: number) {
  const { cx, head: cy, back } = f;
  p.ball(cx - 1, cy - 1, 13.6, 13, c, { keep: (x, y) => back || (x - cx - 2) ** 2 / 88 + (y - cy - 3) ** 2 / 80 > 1 });
  if (!back) for (let a = 0.1; a < TAU; a += 0.09) p.set(cx + 2 + Math.cos(a) * 9.7, cy + 3 + Math.sin(a) * 9.3, edge);
}
/** Something round that hangs or lies in a row. */
const dots = (p: Pix, list: [number, number][], r: number, c: Ramp) => list.forEach(([x, y]) => p.ball(x, y, r, r, c));
const star = (p: Pix, x: number, y: number, c: number, r = 1) => { p.set(x, y, WHITE); for (let i = 1; i <= r; i++) { p.set(x - i, y, c); p.set(x + i, y, c); p.set(x, y - i, c); p.set(x, y + i, c); } };
/** The two sides of a face: something at both ears. */
const pair = (f: Fit, draw: (side: -1 | 1, x: number) => void) => { for (const side of [-1, 1] as const) draw(side, f.cx - 1 + side); };
/** A tail that swings while walking. */
const tail = (p: Pix, f: Fit, c: Ramp, tip: Ramp, bend: number, r = 3) => {
  const [x, y] = [f.cx - 7, f.foot - 15 - f.bob];
  const sway = f.wave * 1.2;
  p.limb(x, y, x - 9, y + 3 + sway, r, r, c);
  p.limb(x - 9, y + 3 + sway, x - 14, y - bend + sway, r, r * 0.8, c);
  p.ball(x - 14, y - bend - 1 + sway, r, r + 0.6, tip);
};

const PINK = ramp('#ffb4d0');
const CREAM = ramp('#fff2d8', 0.7);
const WAFER = ramp('#dca25a');
const GOLD = ramp('#ffc83a');
const RED = ramp('#e8362e');
const PEARL = ramp('#4a2c26');

export const DRESS: Record<Exclude<SkinId, 'plain'>, Dress> = {
  bunny: {
    coat: PINK, sleeve: CREAM, trim: ramp('#ff7aa8'), shoe: ramp('#fff0f0', 0.7), legs: CREAM, scarf: CREAM, skirt: 8, flare: 2, hem: CREAM, hood: true,
    behind: (p, f) => p.ball(f.cx - 10, f.foot - 14 - f.bob, 5, 5, ramp('#ffffff', 0.6)),
    chest(p, f) {
      // Wafer pattern down the front, with sprinkles on it.
      for (let y = 5; y < 13; y++) for (let x = -5; x <= 5; x++) if ((x + y) % 4 === 0 || (x - y + 40) % 4 === 0) p.set(f.cx + x, f.top + y, WAFER[2]);
      ['#ff5a8a', '#5ac8ff', '#ffd24a', '#8ad86a'].forEach((c, i) => p.rect(f.cx - 6 + i * 4, f.foot - 12 - f.bob + (i % 2) * 2, 2, 1, ramp(c)[3]));
    },
    hat(p, f) {
      const { cx, head: cy } = f;
      pair(f, (side, x) => {
        // Rolled wafers for ears.
        p.limb(x + side * 6, cy - 9, x + side * 9, cy - 22, 3.2, 2.4, WAFER, (a, b) => ((a + b) % 4 === 0 || (a - b + 80) % 4 === 0 ? -0.26 : 0));
        p.ball(x + side * 9, cy - 23, 2, 1.2, ramp('#6a3c2a'));
      });
      hood(p, f, CREAM, PINK[3]);
      p.ball(cx - 6, cy - 9, 6.6, 6, ramp('#ff9ab8'));
      p.ball(cx + 5, cy - 9, 6.6, 6, ramp('#fff0c0', 0.8));
      for (const [x, y] of [[-10, -4], [-4, -4], [2, -4], [9, -4]]) p.ball(cx + x, cy + y - 1, 1.8, 2.2, ramp(x < 0 ? '#ff9ab8' : '#fff0c0', 0.8));
      p.ball(cx, cy - 15, 2.6, 2.6, RED);
      p.set(cx - 1, cy - 16, WHITE);
    },
  },
  bubble: {
    coat: ramp('#d8a878'), sleeve: ramp('#f0d8b8', 0.8), trim: ramp('#ff8ab0'), shoe: PEARL, legs: ramp('#f0d8b8', 0.8), scarf: ramp('#fff4e4', 0.6), skirt: 9, flare: 3,
    chest(p, f) {
      // Tea on top, pearls at the bottom.
      dots(p, [[-7, 21], [-3, 23], [1, 21], [5, 23], [8, 21], [-5, 18], [3, 18]].map(([x, y]) => [f.cx + x, f.top + y] as [number, number]), 1.9, PEARL);
      if (!f.back) { p.rect(f.cx - 3, f.top + 5, 7, 6, ramp('#ff8ab0')[3]); p.ball(f.cx + 0.5, f.top + 8, 1.8, 1.8, PEARL); }
    },
    hat(p, f) {
      const { cx, head: cy } = f;
      p.limb(cx + 3, cy - 12, cx + 9, cy - 23, 1.9, 1.9, ramp('#ff6a9a'), (_, y) => (y % 4 < 2 ? 0.3 : 0));
      // The lid: foam under a clear dome.
      p.ball(cx - 1, cy - 8, 11.5, 8, ramp('#fff6e8', 0.6), { keep: (_, y) => y < cy - 4 });
      p.rect(cx - 14, cy - 6, 27, 3, ramp('#f8e8d0')[4]);
      p.rect(cx - 14, cy - 4, 27, 1, ramp('#d8b088')[2]);
      p.limb(cx - 8, cy - 11, cx - 4, cy - 14, 0.9, 0.9, [WHITE, WHITE]);
      dots(p, [[-7, -8], [-1, -9], [4, -8]].map(([x, y]) => [cx + x, cy + y] as [number, number]), 1.6, PEARL);
    },
  },
  egg: {
    coat: ramp('#fff6e6', 0.6), sleeve: ramp('#fff6e6', 0.6), trim: ramp('#ffb03a'), shoe: ramp('#c87a3a'), legs: ramp('#e0a050'), scarf: ramp('#ffd24a'), skirt: 7, flare: 1, hem: ramp('#e0a050'),
    chest(p, f) {
      if (f.back) return;
      for (let i = 0; i < 4; i++) { p.set(f.cx - 3, f.top + 5 + i * 3, GOLD[2]); p.set(f.cx + 3, f.top + 5 + i * 3, GOLD[2]); }
      p.ball(f.cx + 6, f.foot - 11 - f.bob, 2.4, 1.8, ramp('#e0a050'));
      p.ball(f.cx + 6, f.foot - 12 - f.bob, 1.6, 1, GOLD);
    },
    hat(p, f) {
      const { cx, head: cy } = f;
      const crust = ramp('#dc9a48');
      p.ball(cx - 1, cy - 14, 11.5, 6, ramp('#ffcf3a'), { bump: (x, y) => (hash(x >> 1, y >> 1, 5) > 0.86 ? -0.24 : 0) });
      p.ball(cx - 5, cy - 17, 3.4, 1.6, [WHITE, ramp('#fff4b0')[4]]);
      // Pleated pastry.
      p.poly([[cx - 15, cy - 14], [cx + 13, cy - 14], [cx + 10, cy - 4], [cx - 12, cy - 4]], crust, (x, y) => 0.8 - ((x + 60) % 4 === 0 ? 0.36 : 0) - (y - cy + 14) * 0.02);
      for (let x = -14; x <= 12; x += 3) p.ball(cx + x, cy - 14, 1.9, 1.8, crust);
    },
  },
  shrimp: {
    coat: ramp('#ffeaea', 0.7), sleeve: ramp('#ffd8d0', 0.8), trim: ramp('#ff8a7a'), shoe: ramp('#ff9a8a'), legs: CREAM, scarf: ramp('#ffb0a4'), skirt: 11, flare: 6, hem: ramp('#ff9e90'),
    behind(p, f) {
      // A shrimp's tail for a bow.
      for (const [x, y] of [[-15, -7], [-17, 0], [-13, 5]]) p.poly([[f.cx - 6, f.foot - 18 - f.bob], [f.cx + x, f.foot - 18 - f.bob + y - 2 + f.wave * 0.6], [f.cx + x + 1, f.foot - 18 - f.bob + y + 3 + f.wave * 0.6]], ramp('#ff7a62'));
    },
    chest(p, f) { if (!f.back) { p.ball(f.cx + 1, f.top + 7, 2.4, 2.4, ramp('#ff6a6a')); p.set(f.cx, f.top + 6, WHITE); } },
    hat(p, f) {
      const { cx, head: cy } = f;
      // Thirteen pleats that meet at the top.
      p.poly([[cx - 14, cy - 2], [cx - 12, cy - 10], [cx - 4, cy - 16], [cx + 4, cy - 16], [cx + 12, cy - 9], [cx + 13, cy - 3], [cx, cy - 6]], ramp('#fff0ee', 0.8),
        (x, y) => 0.9 - (Math.floor((Math.atan2(y - cy - 4, x - cx) + 4) * 6.6) % 2 ? 0.26 : 0) - (y - cy + 16) * 0.012);
      p.ball(cx + 5, cy - 9, 3.4, 2, ramp('#ffb0a4'));
      p.ball(cx - 6, cy - 9, 3, 2, ramp('#ffb0a4'));
      for (const [x, h] of [[-5, 5], [0, 8], [5, 5]]) { p.poly([[cx + x - 2.6, cy - 14], [cx + x, cy - 14 - h], [cx + x + 2.6, cy - 14]], GOLD); p.set(cx + x, cy - 15 - h, WHITE); }
      p.rect(cx - 7, cy - 15, 15, 2, GOLD[3]);
      p.rect(cx - 1, cy - 15, 2, 2, ramp('#ff5a7a')[3]);
    },
  },
  lion: {
    coat: RED, sleeve: RED, trim: GOLD, shoe: ramp('#2a2a3a'), legs: ramp('#ffb02a'), scarf: ramp('#fff4d8', 0.6), skirt: 7, flare: 3, hem: ramp('#fff4d8', 0.6), hood: true,
    behind(p, f) { p.limb(f.cx - 7, f.foot - 16 - f.bob, f.cx - 15, f.foot - 24 - f.bob + f.wave, 3, 2, RED, (x) => (x % 4 === 0 ? 0.35 : 0)); p.ball(f.cx - 16, f.foot - 26 - f.bob + f.wave, 4, 4, ramp('#fff4d8', 0.6)); },
    chest(p, f) { for (let y = 0; y < 3; y++) for (let x = -2; x <= 2; x++) p.ball(f.cx + x * 4 + (y % 2) * 2, f.top + 5 + y * 4, 1.9, 1.5, GOLD); },
    hat(p, f) {
      const { cx, head: cy } = f;
      hood(p, f, RED, GOLD[4]);
      const fur = ramp('#fff4e0', 0.6);
      for (let i = 0; i < 9; i++) p.ball(cx - 13 + i * 3.1, cy - 7 - Math.sin((i / 8) * Math.PI) * 3, 2.4, 2, fur);
      if (!f.back) for (const x of [-5, 6]) {
        // It has eyes of its own, wide awake.
        p.ball(cx + x, cy - 12, 4.4, 4.2, ramp('#ffffff', 0.5));
        p.ball(cx + x + 1, cy - 11.6, 2.4, 2.6, [INK, INK]);
        p.set(cx + x, cy - 13, WHITE);
      }
      p.limb(cx, cy - 15, cx + 1, cy - 22, 2.4, 1, GOLD);
      pair(f, (side, x) => { p.poly([[x + side * 9, cy - 10], [x + side * 16, cy - 16], [x + side * 13, cy - 5]], RED); p.ball(x + side * 14, cy - 13, 2, 2, fur); });
      for (const [x, y] of [[-10, -14], [11, -14], [0, -8]]) p.ball(cx + x, cy + y, 1.7, 1.7, x ? GOLD : ramp('#4ad0c0'));
    },
  },
  neon: {
    coat: ramp('#2a2440'), sleeve: ramp('#2a2440'), trim: ramp('#ff4ac8', 0.5), shoe: ramp('#3affe8', 0.6), legs: ramp('#1f1a30'), scarf: ramp('#3affe8', 0.6), skirt: 6, flare: 1, hem: ramp('#ff4ac8', 0.5), hood: true,
    behind: (p, f) => tail(p, f, ramp('#2a2440'), ramp('#3affe8', 0.4), 10, 2.2),
    chest(p, f) {
      const [a, b] = [ramp('#ff4ac8', 0.4)[4], ramp('#3affe8', 0.4)[4]];
      for (const s of [-1, 1]) p.line(f.cx + s * 7, f.top + 3, f.cx + s * 5, f.foot - 15 - f.bob, s > 0 ? a : b);
      if (!f.back) p.stamp(['x...x', 'xx.xx', 'x.x.x', '.xxx.'], { x: a }, f.cx - 1, f.top + 6);
    },
    hat(p, f) {
      const { cx, head: cy } = f;
      const [a, b] = [ramp('#ff4ac8', 0.4)[4], ramp('#3affe8', 0.4)[4]];
      hood(p, f, ramp('#2a2440'), a);
      pair(f, (side, x) => {
        p.poly([[x + side * 3, cy - 11], [x + side * 12, cy - 21], [x + side * 13, cy - 5]], ramp('#2a2440'));
        p.line(x + side * 4, cy - 12, x + side * 12, cy - 20, b);
        p.line(x + side * 12, cy - 20, x + side * 13, cy - 8, b);
        p.poly([[x + side * 7, cy - 11], [x + side * 11, cy - 16], [x + side * 11, cy - 8]], ramp('#ff4ac8', 0.5));
      });
      if (!f.back) { for (const s of [0, 3]) p.line(cx - 10, cy + 5 + s, cx - 4, cy + 6 + s, b); p.line(cx + 9, cy + 7, cx + 13, cy + 6, b); }
    },
  },
  cake: {
    coat: ramp('#ffc4dc'), sleeve: ramp('#fff0f4', 0.6), trim: ramp('#ff6a8a'), shoe: ramp('#ff8ab0'), legs: ramp('#fff0f4', 0.6), scarf: ramp('#fff6f8', 0.5), skirt: 10, flare: 6, hem: ramp('#fff6f8', 0.5),
    behind(p, f) { for (const s of [-1, 1]) p.ball(f.cx - 7 + s * 5, f.foot - 17 - f.bob + (s < 0 ? f.wave * 0.5 : 0), 5, 3.8, ramp('#ff7aa0')); },
    chest(p, f) {
      // Cream runs down the skirt in drops.
      for (let x = -9; x <= 9; x += 3) p.limb(f.cx + x, f.foot - 14 - f.bob, f.cx + x, f.foot - 11 - f.bob + (Math.abs(x) % 2 ? 2 : 0), 1.6, 1.3, ramp('#fff6f8', 0.5));
      if (!f.back) dots(p, [[-5, 7], [6, 7]].map(([x, y]) => [f.cx + x, f.top + y] as [number, number]), 1.7, RED);
    },
    hat(p, f) {
      const { cx, head: cy } = f;
      const cream = ramp('#fff8f4', 0.5);
      p.poly([[cx - 11, cy - 14], [cx + 9, cy - 14], [cx + 10, cy - 5], [cx - 12, cy - 5]], ramp('#f4c890'));
      p.rect(cx - 11, cy - 10, 21, 2, ramp('#ff7a9a')[3]);
      for (let x = -11; x <= 9; x += 4) { p.ball(cx + x, cy - 14, 2.8, 2.4, cream); p.limb(cx + x, cy - 14, cx + x, cy - 11, 1.5, 1.1, cream); }
      dots(p, [[-7, -17], [5, -17]].map(([x, y]) => [cx + x, cy + y] as [number, number]), 2.6, RED);
      p.limb(cx - 1, cy - 16, cx - 1, cy - 21, 1.3, 1.3, ramp('#8ad0ff'), (_, y) => (y % 3 === 0 ? 0.4 : 0));
      p.ball(cx - 1, cy - 23.5, 1.6, 2.4, ramp('#ffb03a', 0.5));
    },
  },
  peacock: {
    coat: ramp('#1f9a8a'), sleeve: ramp('#2a6ad0'), trim: GOLD, shoe: GOLD, legs: ramp('#2a4a9a'), scarf: ramp('#6a5ae8'), skirt: 11, flare: 4, hem: GOLD,
    behind(p, f) {
      // The open fan, two rows of eyes.
      const [x0, y0] = [f.cx - 1, f.top + 15];
      for (const [r, n, size] of [[25, 9, 3.6], [18, 7, 3]] as const) for (let i = 0; i < n; i++) {
        const a = Math.PI + 0.22 + (i / (n - 1)) * (Math.PI - 0.44) + f.wave * 0.01;
        const [x, y] = [x0 + Math.cos(a) * r, y0 + Math.sin(a) * r * 1.02];
        p.limb(x0, y0, x, y, 1, 2.2, ramp(r > 20 ? '#1f8a6a' : '#2aa88a'));
        p.ball(x, y, size, size + 0.6, ramp('#3ac89a'));
        p.ball(x, y, size * 0.62, size * 0.66, GOLD);
        p.ball(x, y, size * 0.36, size * 0.4, ramp('#3a3ad0'));
      }
    },
    chest(p, f) { for (let y = 0; y < 3; y++) for (let x = -2; x <= 2; x++) p.ball(f.cx + x * 3.6 + (y % 2) * 1.8, f.top + 5 + y * 3.6, 1.8, 1.6, ramp(y % 2 ? '#3a7ae0' : '#2ac8a8')); },
    hat(p, f) {
      const { cx, head: cy } = f;
      for (const [dx, dy] of [[-6, -9], [0, -11], [6, -9]]) { p.line(cx, cy - 11, cx + dx, cy - 10 + dy, ramp('#1f8a6a')[2]); p.ball(cx + dx, cy - 11 + dy, 2, 2, ramp('#5a7af0')); }
      p.ball(cx - 1, cy - 7, 12, 5, ramp('#2a8ad0'), { keep: (_, y) => y < cy - 5 });
      p.rect(cx - 12, cy - 6, 23, 2, GOLD[3]);
      p.rect(cx - 12, cy - 6, 23, 1, GOLD[5]);
      p.ball(cx + 1, cy - 6, 2.4, 2.4, ramp('#ff5a7a'));
    },
  },
  moon: {
    coat: ramp('#f0f2ff', 0.7), sleeve: ramp('#c8d4ff', 0.8), trim: ramp('#8aa4ff'), shoe: ramp('#e0e6ff', 0.7), legs: ramp('#f0f2ff', 0.7), scarf: ramp('#a8baff'), skirt: 10, flare: 3, hem: ramp('#a8baff'),
    behind(p, f) {
      // Nine tails, each with a pale blue tip.
      for (let i = 0; i < 9; i++) {
        const a = Math.PI + 0.1 + (i / 8) * (Math.PI - 0.2);
        const long = 21 + (i % 2) * 4;
        const sway = f.wave * 0.02 * (i % 2 ? 1 : -1);
        const [x0, y0] = [f.cx - 2, f.foot - 16 - f.bob];
        const [x1, y1] = [x0 + Math.cos(a + sway) * long * 0.6, y0 + Math.sin(a + sway) * long * 0.5];
        const [x2, y2] = [x0 + Math.cos(a + sway * 3) * long, y0 + Math.sin(a + sway * 3) * long * 1.05 - 2];
        p.limb(x0, y0, x1, y1, 2.2, 3.6, ramp('#f4f5ff', 0.6));
        p.limb(x1, y1, x2, y2, 3.6, 1.6, ramp('#f4f5ff', 0.6));
        p.ball(x2, y2, 2.2, 2.4, ramp('#9ab4ff'));
      }
    },
    chest(p, f) { if (!f.back) { for (let a = 0.6; a < 5; a += 0.12) p.ball(f.cx + 1 + Math.cos(a) * 3, f.top + 8 + Math.sin(a) * 3, 0.9, 0.9, GOLD); } },
    hat(p, f) {
      const { cx, head: cy } = f;
      pair(f, (side, x) => {
        p.poly([[x + side * 2, cy - 9], [x + side * 10, cy - 23], [x + side * 13, cy - 5]], ramp('#f4f5ff', 0.7));
        p.poly([[x + side * 6, cy - 10], [x + side * 10, cy - 18], [x + side * 11, cy - 7]], ramp('#a8b8ff'));
      });
      for (let a = 0.35; a < Math.PI - 0.35; a += 0.07) p.ball(cx + Math.cos(a) * 5, cy - 14 + Math.sin(a) * 4.4, 1.1, 1.1, GOLD);
      p.ball(cx + 1, cy - 7, 1.7, 1.7, ramp('#8aa4ff'));
      if (!f.back) for (const s of [0, 3]) { p.line(cx - 10, cy + 5 + s, cx - 6, cy + 6 + s, ramp('#ff7a9a')[3]); p.line(cx + 9, cy + 6 + s, cx + 12, cy + 5 + s, ramp('#ff7a9a')[3]); }
    },
  },
  flame: {
    coat: ramp('#ff8a3a'), sleeve: ramp('#ff8a3a'), trim: ramp('#ffe07a'), shoe: ramp('#ff7a2a'), legs: ramp('#ff8a3a'), scarf: ramp('#ffe07a'), skirt: 3, flare: 0, hood: true,
    behind(p, f) {
      tail(p, f, ramp('#ff8a3a'), ramp('#ffd24a', 0.6), 8, 3.4);
      p.ball(f.cx - 21, f.foot - 27 - f.bob + f.wave * 1.2, 2.4, 4, ramp('#ff5a2a', 0.6));
      for (const s of [-1, 1]) p.poly([[f.cx + s * 5, f.top + 6], [f.cx + s * 19, f.top - 3 + f.wave], [f.cx + s * 16, f.top + 5], [f.cx + s * 18, f.top + 11 + f.wave], [f.cx + s * 11, f.top + 10]], ramp('#e04a2a'));
    },
    chest(p, f) { if (f.back) { for (let i = 0; i < 4; i++) p.poly([[f.cx - 2, f.top + 4 + i * 5], [f.cx + 1, f.top + i * 5], [f.cx + 4, f.top + 4 + i * 5]], ramp('#ffe07a')); return; } p.ball(f.cx + 1, f.top + 10, 5.6, 8, ramp('#ffe8a0', 0.8), { bump: (_, y) => (y % 3 === 0 ? -0.24 : 0) }); },
    hat(p, f) {
      const { cx, head: cy } = f;
      hood(p, f, ramp('#ff8a3a'), ramp('#ffe07a')[4]);
      pair(f, (side, x) => p.limb(x + side * 6, cy - 11, x + side * 11, cy - 20, 2.6, 0.9, ramp('#fff0c0', 0.8)));
      for (const [x, h] of [[-5, 6], [0, 8], [5, 6]]) p.poly([[cx + x - 3, cy - 12], [cx + x, cy - 13 - h], [cx + x + 3, cy - 12]], ramp('#ffd24a'));
      if (!f.back) { for (const x of [-6, 6]) { p.ball(cx + x, cy - 9, 2.6, 2.8, ramp('#ffffff', 0.5)); p.rect(cx + x, cy - 10, 2, 3, INK); } for (const x of [-6, 9]) p.poly([[cx + x - 2, cy - 4], [cx + x + 2, cy - 4], [cx + x, cy]], [WHITE, WHITE]); }
    },
  },
  galaxy: {
    coat: ramp('#4a34b0'), sleeve: ramp('#7a4ad0'), trim: ramp('#ffd8ff', 0.6), shoe: ramp('#c8b0ff'), legs: ramp('#2a1e6a'), scarf: ramp('#a87af0'), skirt: 12, flare: 7, hem: ramp('#ff9ae8'),
    behind(p, f) {
      p.poly([[f.cx - 8, f.top + 1], [f.cx + 6, f.top + 1], [f.cx + 12, f.foot - 4 - f.bob], [f.cx - 2, f.foot - 1 - f.bob + f.wave], [f.cx - 19, f.foot - 4 - f.bob - f.wave]], ramp('#2a1e6a'), (_, y) => 0.7 - (y - f.top) * 0.014);
      for (let i = 0; i < 9; i++) star(p, f.cx - 15 + hash(i, 1, 5) * 24, f.top + 6 + hash(i, 2, 5) * 24, ramp('#a8c8ff')[4], i % 3 ? 0 : 1);
    },
    chest(p, f) { for (let i = 0; i < 9; i++) star(p, f.cx - 8 + hash(i, 3, 5) * 17, f.top + 5 + hash(i, 4, 5) * 19, ramp(i % 2 ? '#ffd8ff' : '#8ae0ff', 0.5)[4], i % 4 ? 0 : 1); },
    hat(p, f) {
      const { cx, head: cy } = f;
      // A small planet with its ring, over a thin crown.
      p.rect(cx - 11, cy - 8, 21, 2, ramp('#ffd8ff', 0.6)[3]);
      for (const [x, h] of [[-8, 4], [-3, 6], [7, 4], [3, 6]]) { p.line(cx + x, cy - 8, cx + x, cy - 8 - h, ramp('#ffd8ff', 0.6)[4]); p.set(cx + x, cy - 9 - h, WHITE); }
      p.ball(cx, cy - 17, 5, 5, ramp('#ff9ac8'), { bump: (_, y) => (y % 3 === 0 ? -0.2 : 0) });
      for (let a = 0; a < TAU; a += 0.06) { const [x, y] = [Math.cos(a) * 10, Math.sin(a) * 2.8]; if (y > 0 || Math.abs(x) > 5) p.set(cx + x, cy - 17 + y - x * 0.24, ramp('#ffe9a0')[4]); }
      star(p, cx - 11, cy - 15, ramp('#8ae0ff')[4]);
      star(p, cx + 11, cy - 11, ramp('#8ae0ff')[4]);
    },
  },
  steamer: {
    coat: ramp('#2a9a7a'), sleeve: ramp('#e8fff4', 0.7), trim: GOLD, shoe: ramp('#1f6a5a'), legs: ramp('#e8fff4', 0.7), scarf: ramp('#9af0d0'), skirt: 11, flare: 3, hem: GOLD,
    behind(p, f) { const g = ramp('#4ac8a0'); for (let i = 0; i < 7; i++) { const t = i / 6; p.ball(f.cx - 7 - t * 13, f.foot - 14 - f.bob - Math.sin(t * 4 + f.wave * 0.2) * 5 - t * 8, 3.6 - t * 1.4, 3.4 - t * 1.2, g); p.poly([[f.cx - 8 - t * 13, f.foot - 18 - f.bob - t * 9], [f.cx - 9 - t * 13, f.foot - 23 - f.bob - t * 9], [f.cx - 5 - t * 13, f.foot - 18 - f.bob - t * 9]], GOLD); } },
    chest(p, f) {
      for (let y = 0; y < 4; y++) for (let x = -2; x <= 2; x++) p.ball(f.cx + x * 3.6 + (y % 2) * 1.8, f.top + 4 + y * 3.6, 1.7, 1.5, ramp(y % 2 ? '#4ac8a0' : '#7ae8c0'));
      if (!f.back) { p.ball(f.cx + 1, f.top + 8, 3, 3, ramp('#fff6e0', 0.6)); for (const a of [0, 1, 2]) p.line(f.cx + 1, f.top + 6, f.cx - 1 + a * 2, f.top + 9, ramp('#d8b090')[2]); }
    },
    hat(p, f) {
      const { cx, head: cy } = f;
      const cane = ramp('#dcae68');
      // A bamboo steamer with the lid a little open, and two buns that look out.
      p.poly([[cx - 13, cy - 13], [cx + 11, cy - 13], [cx + 10, cy - 5], [cx - 12, cy - 5]], cane, (x, y) => 0.76 - ((x + 60) % 5 === 0 ? 0.24 : 0) - (y === Math.round(cy - 9) ? 0.3 : 0));
      for (const x of [-7, 0, 6]) { p.ball(cx + x, cy - 14, 3.8, 3.4, ramp('#fffaf0', 0.5)); p.set(cx + x - 1, cy - 14, INK); p.set(cx + x + 1, cy - 14, INK); }
      p.limb(cx - 14, cy - 16, cx + 9, cy - 19, 2.4, 2.4, cane, (x) => (x % 4 === 0 ? -0.24 : 0));
      p.ball(cx - 2, cy - 20, 1.8, 1.4, cane);
      for (const [x, y] of [[13, -17], [15, -20], [12, -22]]) p.ball(cx + x, cy + y + f.wave * 0.3, 2, 1.8, ramp('#ffffff', 0.4));
    },
  },
  shutter: {
    coat: ramp('#dfe4ee'), sleeve: ramp('#5a6478'), trim: RED, shoe: ramp('#3a4256'), legs: ramp('#5a6478'), scarf: RED, skirt: 7, flare: 1, hem: ramp('#5a6478'), hood: true,
    behind: (p, f) => tail(p, f, ramp('#f0f2f8', 0.7), ramp('#5a6478'), 12, 3),
    chest(p, f) { for (let y = 3; y < 17; y += 3) p.rect(f.cx - 8, f.top + y, 17, 1, ramp('#8a94aa')[2]); if (!f.back) { p.rect(f.cx - 2, f.top + 10, 5, 4, GOLD[3]); p.rect(f.cx, f.top + 11, 1, 2, INK); } },
    hat(p, f) {
      const { cx, head: cy } = f;
      hood(p, f, ramp('#eef1f8', 0.7), ramp('#5a6478')[3]);
      pair(f, (side, x) => { p.ball(x + side * 10, cy - 11, 4.4, 4.4, ramp('#eef1f8', 0.7)); p.ball(x + side * 10, cy - 10.6, 2.2, 2.2, ramp('#ffb0b8')); });
      // The mark on the forehead: three slats and a bar.
      for (const d of [0, 3, 6]) p.rect(cx - 4, cy - 13 + d, 9, 1, ramp('#3a4256')[2]);
      p.rect(cx, cy - 14, 1, 9, ramp('#3a4256')[2]);
      if (!f.back) pair(f, (side, x) => { for (const d of [0, 3]) p.line(x + side * 8, cy + 5 + d, x + side * 13, cy + 4 + d, ramp('#5a6478')[2]); });
    },
  },
  lantern: {
    coat: ramp('#f04a2a'), sleeve: ramp('#ffb03a'), trim: GOLD, shoe: ramp('#a81f1a'), legs: ramp('#ffe0b0', 0.7), scarf: GOLD, skirt: 12, flare: 6, hem: GOLD,
    behind(p, f) { for (const [i, s] of [-1, 1].entries()) for (let k = 0; k < 4; k++) p.limb(f.cx + s * 4, f.top + 5, f.cx + s * (20 - k * 2), f.top - 4 + k * 6 + f.wave * (i ? 1 : -1) * 0.5, 2.8, 1.2, ramp(k % 2 ? '#ffc83a' : '#ff6a3a', 0.7)); },
    chest(p, f) { for (const x of [-7, -3, 1, 5]) p.line(f.cx + x, f.top + 12, f.cx + x * 1.4, f.foot - 11 - f.bob, GOLD[3]); if (!f.back) p.ball(f.cx + 1, f.top + 7, 3, 3.4, ramp('#fff0a0', 0.4)); },
    hat(p, f) {
      const { cx, head: cy } = f;
      p.rect(cx - 5, cy - 11, 11, 2, GOLD[3]);
      p.ball(cx, cy - 15, 9.4, 6.4, ramp('#f04a2a'), { bump: (x, y) => (Math.abs(x - cx) % 4 === 0 ? -0.2 : 0) + ((x - cx) ** 2 / 30 + (y - cy + 14) ** 2 / 18 < 1 ? 0.26 : 0) });
      p.rect(cx - 4, cy - 22, 9, 2, GOLD[4]);
      p.limb(cx, cy - 22, cx, cy - 24, 1, 1, GOLD);
      pair(f, (side, x) => { p.line(x + side * 10, cy - 7, x + side * 13, cy + 1 + f.wave * 0.3, GOLD[2]); p.ball(x + side * 13, cy + 3 + f.wave * 0.3, 2.6, 3, ramp('#ff6a3a', 0.6)); p.rect(x + side * 13, cy + 6 + f.wave * 0.3, 1, 3, GOLD[3]); });
      p.rect(cx - 11, cy - 8, 23, 2, GOLD[3]);
    },
  },
  well: {
    coat: ramp('#2a4a5a'), sleeve: ramp('#3f6a78'), trim: ramp('#8ad0c8'), shoe: ramp('#1f3440'), legs: ramp('#2a3a4a'), scarf: ramp('#8ad0c8'), skirt: 9, flare: 2, hem: ramp('#8ad0c8'),
    behind(p, f) {
      // A shell of stones behind the back, round like the mouth of a well.
      p.ball(f.cx - 3, f.top + 10, 16, 15, ramp('#8a9aa0'), { bump: (x, y) => ((x + ((y >> 2) % 2) * 4) % 8 === 0 || y % 4 === 0 ? -0.26 : 0) });
    },
    chest(p, f) { if (f.back) { p.ball(f.cx, f.top + 9, 9, 9, ramp('#8a9aa0')); p.ball(f.cx, f.top + 9, 6, 6, ramp('#1f3a5a')); return; } for (const y of [5, 9]) p.ball(f.cx + 1, f.top + y, 1.5, 1.5, ramp('#8ad0c8')); },
    hat(p, f) {
      const { cx, head: cy } = f;
      // A little roof over the head, a rope and a bucket.
      p.poly([[cx - 16, cy - 8], [cx - 1, cy - 21], [cx + 14, cy - 8]], ramp('#3a5a6a'), (_, y) => 0.8 - ((y + 200) % 4 === 0 ? 0.34 : 0));
      p.rect(cx - 17, cy - 8, 33, 2, ramp('#1f3440')[3]);
      p.ball(cx - 1, cy - 21, 2.4, 2.4, ramp('#8ad0c8'));
      const s = f.wave * 0.4;
      p.line(cx + 14, cy - 7, cx + 14 + s, cy + 2, ramp('#d8b070')[3]);
      p.poly([[cx + 10 + s, cy + 2], [cx + 18 + s, cy + 2], [cx + 17 + s, cy + 8], [cx + 11 + s, cy + 8]], ramp('#b8743a'));
      p.rect(cx + 11 + s, cy + 3, 7, 1, ramp('#6ac8f0')[4]);
    },
  },
  jade: {
    coat: ramp('#e8fff0', 0.7), sleeve: ramp('#9af0c8'), trim: GOLD, shoe: GOLD, legs: ramp('#e8fff0', 0.7), scarf: ramp('#ffe08a'), skirt: 13, flare: 7, hem: ramp('#7ad8a8'),
    behind(p, f) { for (let i = 0; i < 5; i++) { const a = Math.PI * (1.05 + i * 0.12); p.limb(f.cx - 5, f.foot - 16 - f.bob, f.cx - 5 + Math.cos(a) * 19, f.foot - 14 - f.bob + Math.sin(a) * 19 + f.wave, 2.6, 1, ramp(i % 2 ? '#ffc83a' : '#ff9a4a', 0.7)); } },
    chest(p, f) { for (const [x, y] of [[-6, 14], [0, 17], [6, 14], [-3, 20], [4, 21]]) star(p, f.cx + x, f.top + y, GOLD[4], 1); if (!f.back) { p.ball(f.cx + 1, f.top + 7, 2.6, 2.6, ramp('#5ad0a0')); p.ball(f.cx + 1, f.top + 7, 1, 1, GOLD); } },
    hat(p, f) {
      const { cx, head: cy } = f;
      // One tall horn and a mane of small flames.
      for (let i = 0; i < 7; i++) p.ball(cx - 12 + i * 3.8, cy - 8 - Math.sin((i / 6) * Math.PI) * 5, 3, 2.6, ramp(i % 2 ? '#ffc83a' : '#ff9a4a'));
      p.limb(cx, cy - 13, cx + 3, cy - 22, 2.8, 0.9, GOLD, (_, y) => (y % 3 === 0 ? -0.3 : 0));
      star(p, cx + 3, cy - 23, GOLD[5], 1);
      pair(f, (side, x) => p.limb(x + side * 9, cy - 7, x + side * 16, cy - 11, 2.6, 1.1, ramp('#9af0c8')));
      p.rect(cx - 11, cy - 7, 23, 1, ramp('#5ad0a0')[3]);
    },
  },
  hawker: {
    coat: ramp('#3a6ad0'), sleeve: ramp('#ffffff', 0.5), trim: ramp('#ffb04a'), shoe: ramp('#5ac8f0'), legs: ramp('#8a7a5a'), scarf: ramp('#ffffff', 0.5), skirt: 5, flare: 0,
    behind(p, f) { for (const [x, y, c] of [[-15, 8, '#e8483a'], [-18, 16, '#3a8ae8'], [-12, 20, '#ffd24a']] as const) { p.limb(f.cx - 6, f.top + 6, f.cx + x, f.top + y + f.wave * 0.4, 1, 1, ramp('#d8b070')); p.ball(f.cx + x, f.top + y + 4 + f.wave * 0.4, 4.4, 4.8, ramp(c)); } },
    chest(p, f) {
      // An apron with grease on it, and the money bag in front.
      if (f.back) { p.line(f.cx - 7, f.top + 12, f.cx + 8, f.top + 12, WHITE); return; }
      p.poly([[f.cx - 5, f.top + 3], [f.cx + 6, f.top + 3], [f.cx + 8, f.foot - 11 - f.bob], [f.cx - 7, f.foot - 11 - f.bob]], ramp('#fff4d8', 0.6));
      for (const [x, y] of [[-3, 9], [4, 14], [0, 18]]) p.ball(f.cx + x, f.top + y, 1.6, 1.1, ramp('#d8a050'));
      p.rect(f.cx - 5, f.foot - 16 - f.bob, 11, 4, ramp('#8a4a2a')[3]);
      p.rect(f.cx, f.foot - 16 - f.bob, 1, 4, GOLD[4]);
    },
    hat(p, f) {
      const { cx, head: cy } = f;
      // A wide straw hat with a towel under it.
      p.ball(cx - 1, cy - 6, 18, 4.4, ramp('#e8c878'), { bump: (x, y) => ((x + y) % 4 === 0 ? -0.2 : 0) });
      p.ball(cx - 1, cy - 11, 10, 6.4, ramp('#e8c878'), { bump: (x, y) => ((x - y + 90) % 4 === 0 ? -0.2 : 0) });
      p.rect(cx - 10, cy - 9, 19, 2, RED[3]);
      pair(f, (side, x) => p.limb(x + side * 11, cy - 3, x + side * 12, cy + 7, 2.2, 1.7, ramp('#ffffff', 0.5)));
      p.limb(cx + 8, cy - 9, cx + 15, cy - 20, 0.9, 0.9, ramp('#d8a870'));
      for (const [x, y] of [[10, -12], [12, -16], [14, -19]]) p.ball(cx + x, cy + y, 2.3, 2.3, ramp('#ffb83a'));
    },
  },
  weather: {
    coat: ramp('#3a8ad8'), sleeve: ramp('#8ad0ff'), trim: ramp('#fff0a0'), shoe: ramp('#ffd24a'), legs: ramp('#fff0a0'), scarf: ramp('#ffffff', 0.5), skirt: 8, flare: 3, hem: ramp('#ffffff', 0.5),
    chest(p, f) { for (let i = 0; i < 6; i++) p.line(f.cx - 7 + i * 3, f.top + 13 + (i % 2) * 3, f.cx - 8 + i * 3, f.top + 16 + (i % 2) * 3, ramp('#d8f4ff')[4]); if (!f.back) { p.ball(f.cx + 1, f.top + 7, 3.2, 3.2, ramp('#ffd24a')); p.ball(f.cx + 3, f.top + 9, 3, 2, ramp('#ffffff', 0.4)); } },
    hat(p, f) {
      const { cx, head: cy } = f;
      // A cloud sits there. Sometimes it rains, sometimes the sun looks over it.
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + f.phase * 0.2; p.line(cx + 7 + Math.cos(a) * 6, cy - 17 + Math.sin(a) * 6, cx + 7 + Math.cos(a) * 8, cy - 17 + Math.sin(a) * 8, GOLD[4]); }
      p.ball(cx + 7, cy - 17, 5.2, 5.2, ramp('#ffd24a'));
      for (const [x, y, r] of [[-9, -11, 5], [-3, -15, 6.4], [5, -14, 6], [10, -10, 4.4], [0, -10, 7]]) p.ball(cx + x, cy + y, r, r * 0.86, ramp('#ffffff', 0.5));
      for (const x of [-12, 13]) for (const d of [0, 5]) p.line(cx + x, cy - 5 + d, cx + x - 1, cy - 3 + d, ramp('#6ac0ff')[4]);
      p.poly([[cx - 8, cy - 7], [cx - 4, cy - 7], [cx - 7, cy - 2], [cx - 4, cy - 2], [cx - 10, cy + 4], [cx - 8, cy - 1], [cx - 11, cy - 1]], ramp('#ffe04a', 0.5));
    },
  },
  arcade: {
    coat: ramp('#5a3aa8'), sleeve: ramp('#6affc0', 0.7), trim: ramp('#ffe04a', 0.5), shoe: ramp('#ff5a8a'), legs: ramp('#2a2048'), scarf: ramp('#ff5a8a'), skirt: 5, flare: 0, hem: ramp('#6affc0', 0.6),
    chest(p, f) {
      if (f.back) { p.stamp(['..x..', '.xxx.', 'xxxxx', 'x.x.x'], { x: ramp('#6affc0', 0.5)[4] }, f.cx - 2, f.top + 7); return; }
      // A screen with something small to shoot at.
      p.rect(f.cx - 6, f.top + 5, 13, 10, INK);
      p.stamp(['x.x', 'xxx', 'x.x'], { x: ramp('#6affc0', 0.4)[4] }, f.cx - 4, f.top + 7);
      p.stamp(['x.x', 'xxx', 'x.x'], { x: ramp('#ff8ad0', 0.4)[4] }, f.cx + 2, f.top + 6);
      p.rect(f.cx, f.top + 13, 2, 1, WHITE);
    },
    hat(p, f) {
      const { cx, head: cy } = f;
      // A cap worn backwards, with a joystick and two buttons on top.
      p.ball(cx - 1, cy - 8, 12.4, 7, ramp('#5a3aa8'), { keep: (_, y) => y < cy - 4 });
      p.limb(cx - 10, cy - 5, cx - 18, cy - 4, 2.2, 1.6, ramp('#ff5a8a'));
      p.rect(cx - 13, cy - 6, 25, 2, ramp('#6affc0', 0.5)[4]);
      p.limb(cx - 2, cy - 14, cx - 1 + f.wave * 0.5, cy - 18, 1.3, 1.3, ramp('#c8ccd8'));
      p.ball(cx - 1 + f.wave * 0.5, cy - 20, 3.2, 3.2, RED);
      p.ball(cx + 6, cy - 14, 2, 1.6, ramp('#ffe04a', 0.5));
      p.ball(cx - 8, cy - 13, 2, 1.6, ramp('#5ad0ff', 0.5));
    },
  },
};
