// The sacred beasts, and somebody with a cart. Each in its own way too large for the place it lives in.
import { hash } from '../sim/noise';
import type { Pose } from './foes';
import { INK, pack, Pix, ramp, type Ramp } from './pix';

const WHITE = pack([255, 255, 255]);
const ANGER = pack([255, 92, 74]);
const TAU = Math.PI * 2;
type Painter = (pose: Pose, t: number, late: boolean) => Pix;

const look = (p: Pix, x: number, y: number, r: number, iris: number, narrow = false) => {
  p.ball(x, y, r * 1.45, r * (narrow ? 0.8 : 1.35), [INK, INK]);
  p.ball(x, y, r, r * (narrow ? 0.45 : 1), [iris, iris]);
  p.rect(x, y - r * (narrow ? 0.3 : 0.7), 2, r * (narrow ? 0.7 : 1.5), INK);
  p.rect(x - r * 0.6, y - r * 0.5, 2, 2, WHITE);
};
const fang = (p: Pix, x: number, y: number, h: number, w = 2.4) => p.poly([[x - w, y], [x + w, y], [x + w * 0.3, y + h]], [WHITE, WHITE]);
const puff = (p: Pix, x: number, y: number, r: number, c: Ramp) => { p.ball(x, y, r, r * 0.8, c); p.ball(x - r * 0.8, y + r * 0.3, r * 0.65, r * 0.55, c); p.ball(x + r * 0.8, y + r * 0.25, r * 0.7, r * 0.55, c); };
/** A lantern on a thread. */
const lantern = (p: Pix, x: number, y: number, r: number, c: Ramp, lit: Ramp) => {
  p.ball(x, y, r, r * 1.12, c, { bump: (px) => (Math.round(px - x) % 4 === 0 ? -0.2 : 0) });
  p.ball(x, y, r * 0.5, r * 0.62, lit);
  p.rect(x - r * 0.55, y - r * 1.2, r * 1.1, 2, ramp('#ffd24a')[4]);
  p.rect(x - r * 0.55, y + r * 1.05, r * 1.1, 2, ramp('#ffd24a')[3]);
  for (const d of [-2, 0, 2]) p.line(x + d, y + r * 1.2, x + d, y + r * 1.2 + 5, ramp('#ffd24a')[3]);
};

export const BEASTS: Record<'azure' | 'tiger' | 'scarlet' | 'deep' | 'qilin' | 'rover', Painter> = {
  /** Too long for its basket by about two hundred years. */
  azure(pose, t, late) {
    const p = new Pix(190, 190);
    const [cx, foot] = [80, 181];
    const skin = ramp(late ? '#3a94d8' : '#3cb896');
    const belly = ramp('#f2ecc0');
    const steam = ramp('#f4fbff', 0.5);
    const cane = ramp('#d8a860');
    const up = pose === 'wind' ? -10 : pose === 'act' ? 12 : Math.sin(t) * 3;
    // The part that has already climbed out on the other side.
    let [x, y] = [cx - 34, foot - 30];
    for (let i = 1; i < 15; i++) {
      const [nx, ny] = [cx - 34 - Math.sin(i * 0.34) * 26, foot - 30 - i * 6.4 + Math.sin(t + i * 0.5) * 2];
      p.limb(x, y, nx, ny, 12 - i * 0.7, 11.4 - i * 0.7, skin, (a, b) => (((a >> 1) + (b >> 1)) % 4 === 0 ? -0.14 : 0));
      if (i % 2) p.poly([[nx - 9 + i * 0.4, ny - 2], [nx - 9 + i * 0.4, ny + 6], [nx - 20 + i * 0.5, ny - 4]], ramp('#ffe07a'));
      [x, y] = [nx, ny];
    }
    for (const a of [-2.2, -1.5, -0.8]) p.poly([[x - 4, y + 3], [x + 5, y + 3], [x + Math.cos(a) * 20, y + Math.sin(a) * 20]], ramp('#ffe07a'));
    for (let i = 0; i < 5; i++) puff(p, cx - 44 + i * 23, foot - 38 - ((i * 7 + t * 3) % 11), 10 + (i % 2) * 3, steam);
    // The neck makes one big S.
    const path: [number, number][] = Array.from({ length: 16 }, (_, i) => { const k = i / 15; return [cx + 4 + Math.sin(k * 5.2 + 0.2) * 30 * (1 - k * 0.25) + k * up, foot - 32 - k * 92]; });
    path.forEach(([a, b], i) => {
      if (!i) return;
      const [q, r] = path[i - 1];
      const thick = 17 - i * 0.32;
      p.limb(q, r, a, b, thick, thick, skin, (m, n) => (((m >> 1) + (n >> 1)) % 4 === 0 ? -0.14 : 0));
      p.limb(q + 7, r + 1, a + 7, b + 1, thick * 0.45, thick * 0.45, belly, (_, n) => (n % 5 === 0 ? -0.28 : 0));
      if (i % 2 === 0) p.poly([[a - thick + 2, b - 5], [a - thick + 2, b + 5], [a - thick - 11, b - 5]], ramp('#ffe07a'));
    });
    const [hx, hy] = [path[15][0] + 8, path[15][1] - 10];
    // Small arms that hold on to the rim, or reach out.
    for (const s of [-1, 1]) {
      const [ax, ay] = pose === 'wind' ? [cx + s * 42, foot - 96] : pose === 'act' ? [cx + 30 + s * 24, foot - 62] : [cx + s * 38, foot - 40];
      p.limb(cx + 10 + s * 12, foot - 68, ax, ay, 6, 4.6, skin);
      p.ball(ax, ay, 5.6, 5, skin);
      for (const d of [-4, 0, 4]) p.poly([[ax + d - 1.5, ay + 2], [ax + d + 1.5, ay + 2], [ax + d + 1, ay + 9]], belly);
    }
    // The basket.
    p.poly([[cx - 46, foot - 34], [cx + 46, foot - 34], [cx + 43, foot], [cx - 43, foot]], cane, (a, b) => 0.72 - Math.abs(a - cx) * 0.008 + (((a >> 2) + (b >> 2)) % 2 ? 0.1 : -0.1));
    for (const d of [-36, -20, -4]) p.rect(cx - 47, foot + d, 94, 4, ramp('#a8703a')[3]);
    for (const d of [-36, -20, -4]) p.rect(cx - 47, foot + d, 94, 1, ramp('#f0cc88')[5]);
    // The head: cloud for a beard, the lid for a hat.
    for (const [a, b, r] of [[-14, 8, 9], [-18, -4, 8], [-8, 16, 8], [4, 19, 6]]) puff(p, hx + a, hy + b + Math.sin(t + a) * 1.4, r, steam);
    const open = pose === 'act' ? 10 : pose === 'wind' ? 2 : 5;
    p.ball(hx + 19, hy + 9 + open, 15, 5.4, skin);
    p.ball(hx + 19, hy + 6 + open * 0.5, 14, 3 + open * 0.7, [INK, pack([120, 24, 44])]);
    p.ball(hx, hy, 20, 17, skin);
    p.ball(hx + 20, hy - 1, 15, 8.6, skin);
    for (let i = 0; i < 4; i++) fang(p, hx + 12 + i * 6, hy + 6, 6);
    for (const d of [0, 7]) p.ball(hx + 29 + d * 0.5, hy - 7 + d * 0.4, 3.6, 3, skin, { lift: 0.16 });
    look(p, hx + 6, hy - 5, 5.4, late ? ANGER : pack([255, 226, 90]), pose === 'wind');
    p.limb(hx - 3, hy - 14, hx + 15, hy - 10, 3, 2, steam);
    for (const s of [0, 1]) { let [wx, wy] = [hx + 31, hy + 2]; for (let i = 1; i < 9; i++) { const [nx, ny] = [hx + 31 + i * 3.6, hy + 2 + Math.sin(t + i * 0.7 + s) * 5 + (s ? i * 2.4 : -i * 1.6)]; p.limb(wx, wy, nx, ny, 1.5, 1.1, ramp('#ffe07a')); [wx, wy] = [nx, ny]; } }
    p.limb(hx - 16, hy - 8, hx - 30, hy - 22, 3, 1.4, ramp('#f0dca8'));
    p.limb(hx - 24, hy - 16, hx - 36, hy - 15, 2, 1, ramp('#f0dca8'));
    const lift = pose === 'act' ? 12 : Math.abs(Math.sin(t)) * 3;
    p.ball(hx - 1, hy - 17 - lift, 24, 6.4, cane, { bump: (a, b) => (((a >> 1) + (b >> 1)) % 3 === 0 ? -0.2 : 0) });
    p.ball(hx - 1, hy - 21 - lift, 17, 5, cane, { lift: 0.14, bump: (a, b) => (((a >> 1) + (b >> 1)) % 3 === 0 ? -0.2 : 0) });
    p.ball(hx - 1, hy - 26 - lift, 4, 3, ramp('#a8703a'));
    return p.outline();
  },

  /** Stripes that roll down. */
  tiger(pose, t, late) {
    const p = new Pix(214, 168);
    const [cx, foot] = [92, 160];
    const fur = ramp(late ? '#dfe6ff' : '#f2f0ec', 0.9);
    const steel = ramp(late ? '#5a78c8' : '#7c8aa0');
    const dark = ramp('#39405a');
    const crouch = pose === 'wind' ? 14 : 0;
    const reach = pose === 'act' ? 20 : 0;
    const step = Math.sin(t);
    const by = foot - 72 + crouch;
    // Tail like a chain with a handle at the end.
    let [x, y] = [cx - 44, by - 6];
    for (let i = 1; i < 12; i++) { const [nx, ny] = [cx - 44 - Math.sin(i * 0.24) * 30, by - 6 - i * 5 + Math.sin(t + i * 0.5) * 3]; p.limb(x, y, nx, ny, 6.4 - i * 0.28, 6.2 - i * 0.28, i % 3 === 0 ? dark : fur); [x, y] = [nx, ny]; }
    for (let a = 0; a < TAU; a += 0.1) p.ball(x + Math.cos(a) * 8, y - 8 + Math.sin(a) * 7, 2.4, 2.4, steel);
    const legs: [number, number, Ramp][] = [[-36, 0.9, steel], [22, -0.9, steel], [-24, -1, fur], [36, 1, fur]];
    for (const [d, s, c] of legs) {
      const front = d > 0;
      const up = pose === 'move' ? Math.max(0, step * s) * 8 : 0;
      const fx = cx + d + (front ? reach + 4 : -reach * 0.4) + step * s * 5;
      const fy = foot - 5 - up - (front && pose === 'act' ? 30 : 0);
      // A heavy thigh behind, a straight arm in front.
      const [kx, ky] = [(cx + d + fx) / 2 + (front ? 1 : -8), (by + fy) / 2 + (front ? 8 : 12)];
      p.limb(cx + d, by + 6, kx, ky, front ? 14 : 17, front ? 11 : 9, c);
      p.limb(kx, ky, fx, fy - 3, front ? 11 : 9, 9.4, c);
      p.ball(fx + 5, fy, 13, 6.4, c);
      for (const k of [-3, 4, 11]) p.poly([[fx + k - 2, fy + 1], [fx + k + 3, fy + 1], [fx + k + 7, fy + 6]], dark);
    }
    // Deep in the chest, narrow in the waist, high at the shoulder.
    p.ball(cx - 27, by, 25, 23, fur);
    p.ball(cx + 24, by - 5, 28, 29, fur);
    p.limb(cx - 24, by - 1, cx + 22, by - 6, 22, 27, fur);
    // The shutter: slats over the ribs, a box that holds the rest.
    for (let i = 0; i < 6; i++) {
      const sx = cx - 42 + i * 12;
      const top = by - 20 - i * 1.8;
      const long = 22 + ((i * 5) % 9) + (pose === 'wind' ? 7 : 0);
      // Each one follows the round of the ribs and ends in a point.
      const slat = (_: number, b: number) => ((b - Math.round(by)) % 4 === 0 ? 0.9 : 0.46);
      p.poly([[sx, top], [sx + 7, top - 0.6], [sx + 3.6, top + long * 0.55], [sx - 2.4, top + long * 0.55]], i % 2 ? steel : dark, slat);
      p.poly([[sx - 2.4, top + long * 0.55], [sx + 3.6, top + long * 0.55], [sx + 1.6, top + long]], i % 2 ? steel : dark, slat);
    }
    p.limb(cx - 36, by - 22, cx + 26, by - 34, 5.4, 5.4, steel, (a) => (a % 9 === 0 ? -0.3 : 0));
    for (const [k, h] of [[-36, 22], [26, 34]]) p.ball(cx + k, by - h, 6.6, 6.6, dark);
    const [hx, hy] = [cx + 52 + reach, by - 30 + (pose === 'wind' ? 10 : 0) + step];
    p.limb(cx + 28, by - 14, hx - 8, hy + 4, 24, 21, fur);
    for (const s of [-1, 1]) { p.ball(hx - 2 + s * 18, hy - 22, 9, 10, fur); p.ball(hx - 1 + s * 18, hy - 21, 4.6, 5.4, ramp('#ff9ab0')); }
    p.ball(hx, hy, 29, 26, fur);
    for (const s of [-1, 1]) for (const k of [0, 1, 2]) p.poly([[hx + s * 29, hy - 6 + k * 9], [hx + s * 29, hy - 2 + k * 9], [hx + s * (14 - k), hy - 2 + k * 8]], dark);
    // The character for king, as on every tiger.
    for (const d of [-20, -14.5, -9]) p.rect(hx - 6, hy + d, 14, 2.4, INK);
    p.rect(hx, hy - 20, 2.4, 13, INK);
    for (const s of [-1, 1]) look(p, hx + 2 + s * 11, hy - 2, 5, late || pose !== 'move' ? ANGER : pack([120, 220, 255]), pose === 'wind');
    p.ball(hx + 4, hy + 13, 15, 9.6, ramp('#ffffff', 0.6));
    p.poly([[hx - 1, hy + 6], [hx + 10, hy + 6], [hx + 4.5, hy + 12]], ramp('#ff7a90'));
    const gape = pose === 'act' ? 11 : pose === 'wind' ? 3 : 4;
    p.ball(hx + 4, hy + 19, 10, gape, [INK, pack([130, 24, 44])]);
    for (const s of [-1, 1]) { fang(p, hx + 4 + s * 6, hy + 17, gape > 5 ? 11 : 7, 2.8); for (const k of [0, 5]) p.line(hx + 4 + s * 13, hy + 12 + k * 0.6, hx + 4 + s * 32, hy + 8 + k * 1.8, WHITE); }
    return p.outline();
  },

  /** Every feather of the tail carries a light. */
  scarlet(pose, t, late) {
    const p = new Pix(214, 196);
    const [cx, foot] = [100, 187];
    const red = ramp(late ? '#ff8a2a' : '#e8402e');
    const gold = ramp('#ffc23a');
    const lit = ramp('#fff3b0', 0.5);
    const by = foot - 66;
    const flap = pose === 'wind' ? -0.5 : pose === 'act' ? 0.7 : Math.sin(t) * 0.24;
    // The tail: five long feathers, each one with its lantern.
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * 1.06 - i * 0.27 + Math.sin(t + i) * 0.04;
      let [x, y] = [cx - 16, by + 12];
      const far = 74 - Math.abs(i - 2) * 6;
      for (let k = 1; k < 9; k++) { const u = k / 8; const [nx, ny] = [cx - 16 + Math.cos(a) * far * u, by + 12 + Math.sin(a) * far * u * 0.62 - Math.sin(u * Math.PI) * (22 - i * 6)]; p.limb(x, y, nx, ny, 4.8 - k * 0.32, 4.6 - k * 0.32, i % 2 ? gold : red); [x, y] = [nx, ny]; }
      p.line(x, y, x, y + 6, INK);
      lantern(p, x, y + 13, 8, i % 2 ? ramp('#ff6a9a') : red, lit);
    }
    for (const s of [-1, 1]) { const fx = cx + 2 + s * 10; p.limb(fx, by + 24, fx + 3, foot - 8, 3.4, 2.4, gold); for (const d of [-7, 1, 9]) p.limb(fx + 3, foot - 7, fx + 3 + d, foot - 2, 2.2, 1.2, gold); }
    // Wings in three rows of feathers.
    for (const s of [-1, 1]) {
      const [sx, sy] = [cx + 2 + s * 13, by - 10];
      for (let row = 0; row < 3; row++) for (let i = 0; i < 7; i++) {
        const a = -1.35 + i * 0.27 + flap + row * 0.08;
        const len = (82 - row * 22) * (1 - Math.abs(i - 2.4) * 0.06);
        const [ex, ey] = [sx + s * Math.cos(a) * len, sy + Math.sin(a) * len];
        p.limb(sx + s * Math.cos(a) * 10, sy + Math.sin(a) * 10, ex, ey, 6.6, 2.2, [red, ramp('#ff8a3a'), gold][row], (m, n) => ((m + n) % 7 === 0 ? -0.12 : 0));
      }
      p.ball(sx, sy, 12, 11, red);
    }
    p.ball(cx + 2, by, 27, 31, red, { bump: (a, b) => (((a >> 2) + (b >> 2)) % 3 === 0 ? -0.12 : 0) });
    p.ball(cx + 9, by + 5, 16, 21, gold, { bump: (a, b) => ((a + b * 2) % 9 === 0 ? -0.2 : 0) });
    // A neck like a question mark.
    const hy = by - 62 + (pose === 'act' ? 10 : 0);
    const hx = cx + 24 + (pose === 'act' ? 12 : pose === 'wind' ? -8 : 0);
    p.limb(cx + 6, by - 20, cx + 2, by - 40, 12, 9.4, red);
    p.limb(cx + 2, by - 40, hx - 4, hy + 4, 9.4, 9, red);
    for (let i = 0; i < 5; i++) { const a = -2.6 + i * 0.36; p.limb(hx - 4, hy - 8, hx - 4 + Math.cos(a) * (26 + (i % 2) * 8), hy - 8 + Math.sin(a) * (26 + (i % 2) * 8) + Math.sin(t + i) * 2, 3, 1.4, i % 2 ? gold : red); p.ball(hx - 4 + Math.cos(a) * (27 + (i % 2) * 8), hy - 8 + Math.sin(a) * (27 + (i % 2) * 8) + Math.sin(t + i) * 2, 3.4, 3.4, lit); }
    p.ball(hx, hy, 15, 14, red);
    p.ball(hx + 5, hy + 4, 10, 8, ramp('#fff0dc', 0.7));
    const gape = pose === 'act' ? 8 : 2;
    p.poly([[hx + 10, hy - 3], [hx + 32, hy + 4], [hx + 10, hy + 6]], gold);
    p.poly([[hx + 9, hy + 6], [hx + 26, hy + 6 + gape], [hx + 9, hy + 11 + gape * 0.5]], ramp('#e08a2a'));
    look(p, hx + 5, hy - 3, 4.6, late || pose !== 'move' ? pack([255, 255, 150]) : pack([255, 214, 90]), pose === 'wind');
    p.limb(hx - 2, hy - 10, hx + 11, hy - 8, 1.8, 1.4, [INK, INK]);
    return p.outline();
  },

  /** A tortoise that has carried a well for so long that something moved in. */
  deep(pose, t, late) {
    const p = new Pix(216, 200);
    const [cx, foot] = [96, 191];
    const hide = ramp(late ? '#6a5ab8' : '#4f8a78');
    const shell = ramp(late ? '#4a3a8a' : '#2f5470');
    const stone = ramp('#a8a8b4');
    const snake = ramp(late ? '#c86ae8' : '#3a3f5c');
    const low = pose === 'wind' ? 7 : pose === 'act' ? -5 : Math.sin(t) * 1.6;
    const by = foot - 46 + low;
    for (const [d, s] of [[-52, 1], [46, -1], [-34, -1], [62, 1]]) {
      const up = pose === 'move' ? Math.max(0, Math.sin(t) * s) * 7 : 0;
      p.limb(cx + d * 0.8, by + 8, cx + d, foot - 9 - up, 15, 13, hide, (a, b) => (hash(a >> 2, b >> 2, 5) - 0.5) * 0.24);
      p.ball(cx + d + 2, foot - 5 - up, 16, 6, hide);
      for (const k of [-8, 0, 8]) p.ball(cx + d + 4 + k, foot - 2 - up, 3.6, 2.6, ramp('#e8e0c8'));
    }
    p.limb(cx - 62, by + 10, cx - 84, by + 18 + Math.sin(t) * 3, 8, 2, hide);
    const out = pose === 'wind' ? -14 : pose === 'act' ? 5 : 0;
    const [hx, hy] = [cx + 86 + out, by - 8 + Math.sin(t) * 2 + (pose === 'act' ? 6 : 0)];
    p.limb(cx + 46, by + 2, hx - 6, hy + 4, 15, 13, hide, (a) => (a % 6 === 0 ? -0.22 : 0));
    p.ball(hx, hy, 19, 15, hide);
    p.ball(hx + 12, hy + 4, 12, 8.4, hide);
    p.poly([[hx + 14, hy], [hx + 28, hy + 5], [hx + 14, hy + 9]], ramp('#d8c48a'));
    if (pose === 'act') p.ball(hx + 13, hy + 11, 10, 5, [INK, pack([110, 24, 44])]);
    look(p, hx + 4, hy - 4, 4.6, late ? ANGER : pack([150, 240, 220]), pose !== 'act');
    for (let i = 0; i < 5; i++) p.limb(hx - 4 + i * 3, hy + 13, hx - 8 + i * 3 + Math.sin(t + i), hy + 24 + (i % 2) * 5, 2, 1, ramp('#e8ece8'));
    p.limb(hx - 4, hy - 13, hx + 12, hy - 9, 2.6, 2, ramp('#e8ece8'));
    // The shell, plate by plate.
    p.ball(cx, by + 4, 70, 15, ramp('#c8b88a'));
    p.ball(cx, by, 67, 46, shell, { keep: (_, b) => b < by + 5 });
    for (const [a, b, r] of [[-40, -14, 14], [-14, -22, 17], [16, -22, 17], [42, -13, 14], [-56, 0, 8], [57, 0, 8]]) {
      const six = Array.from({ length: 6 }, (_, i): [number, number] => [cx + a + Math.cos((i / 6) * TAU + 0.5) * r, by + b + Math.sin((i / 6) * TAU + 0.5) * r * 0.78]);
      p.poly(six, shell, (m, n) => 0.94 - Math.hypot(m - cx - a + 3, n - by - b + 4) / (r * 1.7));
      for (let i = 0; i < 6; i++) p.line(...six[i], ...six[(i + 1) % 6], shell[0]);
    }
    for (let i = 0; i < 9; i++) p.ball(cx - 50 + hash(i, 1, 4) * 100, by - 24 + hash(i, 2, 4) * 24, 4, 2, ramp('#6aa84a'));
    // The snake comes out of the well.
    const top = by - 44;
    let [x, y] = [cx - 4, top - 8];
    const body: [number, number][] = Array.from({ length: 15 }, (_, i) => { const k = i / 14; return [cx - 4 + Math.sin(k * 6.4 + t * 0.5) * 24 * (1 - k * 0.3) + k * (pose === 'act' ? 44 : 14), top - 8 - k * (pose === 'wind' ? 66 : pose === 'act' ? 42 : 56)]; });
    p.ball(cx - 4, top - 14, 27, 8, [INK, pack([16, 22, 40])]);
    body.forEach(([a, b], i) => { if (i) p.limb(x, y, a, b, 9.4 - i * 0.14, 9.2 - i * 0.14, snake, (m, n) => (((m >> 1) - (n >> 1) + 80) % 5 === 0 ? 0.3 : 0)); [x, y] = [a, b]; });
    p.ball(x + 8, y - 2, 14, 9.6, snake);
    p.ball(x + 15, y + 3, 9, 5, ramp('#d8d0f0'));
    if (pose !== 'move') { fang(p, x + 13, y + 4, 9); fang(p, x + 19, y + 4, 9); }
    look(p, x + 9, y - 5, 3.8, pack([255, 90, 110]));
    p.line(x + 22, y + 2, x + 33, y + 4, ANGER); p.line(x + 33, y + 4, x + 37, y + 1, ANGER); p.line(x + 33, y + 4, x + 37, y + 7, ANGER);
    // The front of the well covers its lower half.
    p.poly([[cx - 33, top - 14], [cx + 25, top - 14], [cx + 28, top + 16], [cx - 36, top + 16]], stone, (a, b) => 0.72 - (a - cx) * 0.006 + ((b - Math.round(top)) % 9 === 0 || (a + ((b - Math.round(top)) / 9 > 1 ? 7 : 0)) % 14 === 0 ? -0.34 : 0));
    p.rect(cx - 36, top - 17, 64, 5, stone[5]);
    p.rect(cx - 36, top - 13, 64, 1, stone[1]);
    for (const s of [-34, 26]) p.limb(cx + s, top - 14, cx + s, top - 46, 2.8, 2.8, ramp('#8a5a3c'));
    p.poly([[cx - 46, top - 42], [cx - 4, top - 60], [cx + 38, top - 42]], ramp('#3a4a7a'), (a) => (a % 6 < 2 ? 0.35 : 0.7));
    return p.outline();
  },

  /** Scales of gold, hooves that touch nothing. */
  qilin(pose, t, late) {
    const p = new Pix(206, 212);
    const [cx, foot] = [88, 203];
    const gold = ramp(late ? '#7ac8ff' : '#f0bc4a');
    const mane = ramp(late ? '#ff8ae0' : '#4ad0c0');
    const pale = ramp('#fff4d8', 0.7);
    const star = ramp('#ffe98a', 0.5);
    const rear = pose === 'wind' ? 1 : 0;
    const dash = pose === 'act' ? 14 : 0;
    const step = Math.sin(t);
    const by = foot - 84 - rear * 6;
    const scales = (a: number, b: number) => (((a + (Math.floor(b / 4) % 2) * 3) % 6 === 0 || b % 4 === 0) ? -0.16 : 0.04);
    // The tail is a flame that forgot to be hot.
    for (let i = 0; i < 7; i++) { const a = Math.PI + 0.75 - i * 0.2 + Math.sin(t + i) * 0.06; p.limb(cx - 34, by - 2, cx - 36 + Math.cos(a) * (42 + (i % 3) * 8), by - 4 + Math.sin(a) * (42 + (i % 3) * 8) - 8, 6, 1.4, i % 2 ? mane : star); }
    const legs: [number, number, boolean][] = [[-30, 1, true], [20, -1, true], [-20, -1, false], [30, 1, false]];
    for (const [d, s, back] of legs) {
      const front = d > 0;
      const lift = front && rear ? 40 : pose === 'move' ? Math.max(0, step * s) * 12 : 0;
      const fx = cx + d + step * s * 7 + (front ? dash + rear * 14 : -dash);
      const fy = foot - 12 - lift;
      const c = back ? gold.map((_, i) => gold[Math.max(0, i - 1)]) : gold;
      // Thin below the knee, like everything that is meant to run.
      const [kx, ky] = [(cx + d + fx) / 2 + (front ? 4 : -8), (by + fy) / 2 + 6];
      p.limb(cx + d, by + 8, kx, ky, front ? 11 : 14, 6, c, scales);
      p.limb(kx, ky, fx, fy, 5.8, 4.4, c);
      for (const k of [-1, 1]) p.poly([[fx - 3, fy - 10], [fx + 3, fy - 10], [fx + k * 11, fy - 15]], mane);
      p.ball(fx + 1, fy + 2, 7, 4, ramp('#5a4a6a'));
      // A small star under every hoof.
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; const r = i % 2 ? 4 : 11; p.line(fx + 1, fy + 8, fx + 1 + Math.cos(a) * r, fy + 8 + Math.sin(a) * r * 0.45, star[4]); }
    }
    p.ball(cx - 22, by, 22, 20, gold, { bump: scales });
    p.ball(cx + 20, by - 5, 24, 24, gold, { bump: scales });
    p.limb(cx - 20, by - 1, cx + 19, by - 6, 18, 22, gold, scales);
    p.limb(cx - 12, by + 14, cx + 18, by + 13, 4, 6.4, pale, (a) => (a % 7 === 0 ? -0.24 : 0));
    for (let i = 0; i < 6; i++) p.ball(cx - 34 + i * 10, by - 18 - i * 1.9 + Math.sin(t + i) * 1, 5.6, 5, mane);
    const [hx, hy] = [cx + 52 + dash, by - 56 - rear * 6 + (pose === 'act' ? 22 : 0) + step * 1.4];
    p.limb(cx + 28, by - 12, hx - 12, by - 36 + (hy - by + 56) * 0.5, 19, 14, gold, scales);
    p.limb(hx - 12, by - 36 + (hy - by + 56) * 0.5, hx - 4, hy + 5, 14, 12, gold, scales);
    for (let i = 0; i < 8; i++) { const k = i / 7; const [mx, my] = [cx + 20 + (hx - 14 - cx - 20) * k, by - 24 + (hy - 8 - by + 24) * k]; p.limb(mx, my, mx - 20 - Math.sin(t + i) * 3, my - 2 + (i % 2) * 5, 7, 1.6, i % 2 ? mane : ramp('#8af0e0')); }
    p.ball(hx, hy, 18, 16, gold);
    p.ball(hx + 17, hy + 5, 14, 9.4, gold);
    p.ball(hx + 27, hy + 4, 5, 4.4, pale);
    p.ball(hx + 28, hy + 3, 1.4, 1.4, [INK, INK]);
    const gape = pose === 'act' ? 7 : 2;
    p.ball(hx + 18, hy + 12, 11, gape, [INK, pack([120, 30, 60])]);
    for (const k of [12, 18, 24]) fang(p, hx + k, hy + 10, 4, 2);
    let [wx, wy] = [hx + 27, hy + 8];
    for (let i = 1; i < 7; i++) { const [nx, ny] = [hx + 27 + i * 3, hy + 8 + i * 2 + Math.sin(t + i) * 2]; p.limb(wx, wy, nx, ny, 1.4, 1, mane); [wx, wy] = [nx, ny]; }
    for (const s of [0, 1]) p.poly([[hx - 12 + s * 6, hy - 10], [hx - 5 + s * 6, hy - 12], [hx - 20 + s * 8, hy - 27]], gold);
    // The horn: one, and it glows.
    for (let i = 0; i < 6; i++) p.limb(hx + 4 + i * 2.6, hy - 14 - i * 6, hx + 6.6 + i * 2.6, hy - 20 - i * 6, 5.2 - i * 0.7, 4.6 - i * 0.7, i % 2 ? star : pale);
    look(p, hx + 6, hy - 3, 4.6, late || pose === 'act' ? pack([255, 110, 190]) : pack([90, 210, 255]), pose === 'wind');
    p.limb(hx - 2, hy - 11, hx + 13, hy - 9, 2.2, 1.6, mane);
    return p.outline();
  },

  /** A pangolin with an apron, a cap, and everything he owns on four wheels. */
  rover(pose, t, late) {
    const p = new Pix(216, 176);
    const [cx, foot] = [64, 167];
    const plate = ramp(late ? '#b85a3a' : '#a87848');
    const skin = ramp('#e8c498');
    const vest = ramp('#f4f2ec', 0.7);
    const wood = ramp('#9a6238');
    const red = ramp('#e03a2e');
    const metal = ramp('#a8b0c0');
    const step = Math.sin(t);
    const lean = pose === 'act' ? 10 : pose === 'wind' ? -8 : 0;
    // A tail of plates, dragging.
    for (let i = 7; i >= 0; i--) { const [x, y] = [cx - 18 - i * 6, foot - 24 + i * 2.4 + Math.sin(t + i * 0.5) * 1.5]; p.ball(x, y, 14 - i * 1.3, 12 - i * 1.1, plate); p.poly([[x - 10 + i, y - 8 + i], [x + 2, y - 11 + i], [x - 9 + i, y + 4]], plate, () => 0.85); }
    for (const s of [-1, 1]) { const up = Math.max(0, step * s) * 6; p.limb(cx + s * 9, foot - 34, cx + s * 12 + step * s * 5, foot - 10 - up, 9, 7.4, plate); p.ball(cx + s * 12 + step * s * 5 + 4, foot - 5 - up, 12, 5, ramp('#5a8ad0')); p.rect(cx + s * 12 + step * s * 5 - 4, foot - 9 - up, 15, 2, WHITE); }
    p.ball(cx + lean * 0.4, foot - 54, 25, 29, plate);
    for (let r = 0; r < 5; r++) for (let i = 0; i < 4; i++) { const [x, y] = [cx - 24 + i * 9 + (r % 2) * 4 + lean * 0.4, foot - 78 + r * 11]; p.poly([[x - 6, y], [x + 6, y], [x, y + 11]], plate, (a) => 0.84 - (a - x + 6) * 0.03); }
    p.ball(cx + 9 + lean * 0.5, foot - 51, 18, 24, vest);
    p.poly([[cx - 6, foot - 46], [cx + 27, foot - 46], [cx + 25, foot - 22], [cx - 4, foot - 22]], red, (a) => (a % 8 === 0 ? 0.3 : 0.62));
    p.rect(cx + 4, foot - 40, 13, 8, ramp('#b82a22')[2]);
    // The cart comes first.
    const lift = pose === 'wind' ? 12 : 0;
    const kx = cx + 84 + (pose === 'act' ? 14 : 0);
    const ky = foot - 38 - lift * 0.4;
    p.limb(cx + 22 + lean, foot - 58, kx - 40, ky - 6 - lift * 0.5, 2.6, 2.6, wood);
    p.poly([[kx - 42, ky - 12 - lift], [kx + 40, ky - 12], [kx + 37, ky + 20], [kx - 39, ky + 20 - lift]], wood, (a, b) => 0.72 - (b - ky + 12) * 0.012 + (b % 9 === 0 ? -0.3 : 0) + (hash(a >> 3, b >> 3, 7) - 0.5) * 0.14);
    p.poly([[kx - 46, ky - 17 - lift], [kx + 44, ky - 17], [kx + 44, ky - 11], [kx - 46, ky - 11 - lift]], metal);
    for (const [d, s] of [[-26, 1], [24, 0]] as const) {
      const wy = foot - 13 - (s ? lift : 0);
      p.ball(kx + d, wy, 13, 13, ramp('#3a3548'));
      p.ball(kx + d, wy, 8.6, 8.6, metal);
      for (let i = 0; i < 4; i++) { const a = t + (i / 4) * Math.PI; p.line(kx + d - Math.cos(a) * 8, wy - Math.sin(a) * 8, kx + d + Math.cos(a) * 8, wy + Math.sin(a) * 8, INK); }
    }
    // A wok, a pot with fish balls, an umbrella, and a board without a price.
    p.ball(kx + 20, ky - 18, 20, 9, ramp('#3a3a4c'), { keep: (_, b) => b > ky - 21 });
    for (let i = 0; i < 4; i++) { const f = ramp(i % 2 ? '#ff8a2a' : '#ffd24a', 0.6); const fx = kx + 9 + i * 7; p.poly([[fx - 5, ky - 20], [fx + 5, ky - 20], [fx + Math.sin(t * 2 + i) * 4, ky - 36 - (i % 2) * 9 - (pose === 'act' ? 10 : 0)]], f); }
    p.rect(kx - 32, ky - 33 - lift, 27, 17, metal[3]);
    p.rect(kx - 34, ky - 35 - lift, 31, 3, metal[5]);
    for (const [a, b] of [[-28, -38], [-21, -40], [-13, -38], [-25, -44], [-17, -45]]) p.ball(kx + a, ky + b - lift + Math.sin(t + a) * 1, 5, 5, ramp('#ffc64a'));
    p.limb(kx - 2, ky - 16, kx - 6, ky - 84, 2, 2, metal);
    for (let i = 0; i < 6; i++) p.poly([[kx - 6, ky - 100], [kx - 52 + i * 15.4, ky - 78 + Math.abs(i - 2.5) * 1.6], [kx - 52 + (i + 1) * 15.4, ky - 78 + Math.abs(i - 1.5) * 1.6]], i % 2 ? red : ramp('#fff4e0'), () => 0.72 - i * 0.05);
    p.ball(kx - 6, ky - 101, 3, 3, metal);
    p.poly([[kx - 12, ky - 7], [kx + 26, ky - 7], [kx + 24, ky + 10], [kx - 14, ky + 10]], ramp('#fff0b8'));
    for (const [a, b, w] of [[-8, -3, 12], [-8, 2, 8], [8, -3, 12], [10, 2, 8]]) p.rect(kx + a, ky + b, w, 2, red[2]);
    // Arms on the handle, or in the air.
    const hand: [number, number] = pose === 'wind' ? [cx + 34, foot - 96] : [kx - 42, ky - 10 - lift];
    p.limb(cx + 4 + lean * 0.5, foot - 66, ...hand, 7, 5.6, plate);
    p.ball(...hand, 6.4, 6, skin);
    for (const d of [-3, 1, 5]) p.poly([[hand[0] + d - 2, hand[1]], [hand[0] + d + 2, hand[1]], [hand[0] + d + 5, hand[1] + 9]], ramp('#fff0d0'));
    if (pose === 'wind') { p.limb(hand[0], hand[1], hand[0] + 20, hand[1] - 22, 2.4, 2, wood); p.ball(hand[0] + 25, hand[1] - 28, 11, 7, metal); }
    // A long nose, small eyes, a towel, a cap.
    const [hx, hy] = [cx + 12 + lean, foot - 92 + step];
    p.ball(hx - 4, hy + 2, 17, 15, plate);
    for (let i = 0; i < 5; i++) p.poly([[hx - 21 + i * 5, hy - 6], [hx - 13 + i * 5, hy - 9], [hx - 20 + i * 5, hy + 3]], plate, () => 0.86);
    p.limb(hx + 4, hy + 4, hx + 26, hy + 9, 10.5, 5, skin);
    p.ball(hx + 30, hy + 9, 4, 3.6, ramp('#5a3a3a'));
    if (pose === 'act') p.ball(hx + 19, hy + 15, 8, 4, [INK, pack([130, 30, 40])]);
    look(p, hx + 9, hy - 1, 3.8, late || pose !== 'move' ? ANGER : pack([255, 240, 200]), pose === 'wind');
    p.limb(hx + 3, hy - 8, hx + 15, hy - 5, 1.8, 1.6, [INK, INK]);
    p.ball(hx - 2, hy - 11, 18, 9, ramp('#3a6ab8'), { keep: (_, b) => b < hy - 7 });
    p.poly([[hx + 8, hy - 11], [hx + 30, hy - 8], [hx + 8, hy - 6]], ramp('#2a4a8a'));
    p.ball(hx + 1, hy - 14, 5, 3.6, ramp('#ffd24a'));
    p.limb(hx - 13, hy + 13, hx + 12, hy + 17, 4, 4, ramp('#ffffff', 0.5), (a) => (a % 7 < 2 ? -0.35 : 0));
    // A cigarette would be wrong in a game for everybody, so it is a fish ball stick.
    p.line(hx + 24, hy + 13, hx + 36, hy + 18, wood[4]); p.ball(hx + 37, hy + 18, 3, 3, ramp('#ffc64a'));
    return p.outline();
  },
};
