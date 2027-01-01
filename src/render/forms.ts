// The later bodies of every boss. Each one starts from the first body, changes its colours, and grows things behind and in front of it.
import type { BossId } from '../sim/types';
import type { Pose } from './foes';
import { INK, pack, Pix, ramp, unpack, type Ramp } from './pix';

/** Room added around the first body, so horns and wings fit. */
export const PAD = { side: 44, top: 44 };
const TAU = Math.PI * 2;
const WHITE = pack([255, 255, 255]);
const ANGER = pack([255, 92, 74]);

/** Hue in turns, colourfulness and brightness from 0 to 1. */
function toHsv(c: number): [number, number, number] {
  const [r, g, b] = unpack(c).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const h = d === 0 ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, max ? d / max : 0, max];
}
function fromHsv(h: number, s: number, v: number): number {
  const f = (n: number) => { const k = (n + h * 6) % 6; return 255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))); };
  return pack([f(5), f(3), f(1)]);
}

/** New colours for the whole body: hue it leans to, how far, and how colourful and bright it becomes. */
interface Dye { hue: number; pull: number; sat: number; val: number }
function dye(p: Pix, { hue, pull, sat, val }: Dye) {
  for (let i = 0; i < p.d.length; i++) {
    const c = p.d[i];
    if (!c) continue;
    const [h, s, v] = toHsv(c);
    // Eyes and teeth stay what they are, or the face would be lost.
    if (v > 0.93 && s < 0.35) continue;
    const gap = ((hue - h + 1.5) % 1) - 0.5;
    p.d[i] = fromHsv((h + gap * pull + 1) % 1, Math.min(1, s * sat + (sat > 1 ? 0.08 : 0)), Math.min(1, v * val));
  }
}

/** Where things can be attached: the middle, the feet, and the highest point of the body. */
interface Spot { cx: number; foot: number; top: number; t: number; pose: Pose }
type Grow = (p: Pix, s: Spot) => void;
interface Body { dye?: Dye; behind?: Grow; before?: Grow }

const each = (fn: (side: number) => void) => { fn(-1); fn(1); };
const spike = (p: Pix, x: number, y: number, a: number, len: number, wide: number, c: Ramp) =>
  p.poly([[x + Math.cos(a + Math.PI / 2) * wide, y + Math.sin(a + Math.PI / 2) * wide], [x + Math.cos(a) * len, y + Math.sin(a) * len], [x + Math.cos(a - Math.PI / 2) * wide, y + Math.sin(a - Math.PI / 2) * wide]], c);
/** Spikes that stand around the back like a fan. */
const mane = (p: Pix, x: number, y: number, r: number, n: number, len: number, c: Ramp, t: number, from = Math.PI, to = TAU) => {
  for (let i = 0; i < n; i++) {
    const a = from + ((i + 0.5) / n) * (to - from);
    spike(p, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.9, a, len * (i % 2 ? 0.7 : 1) + Math.sin(t + i) * 2, 6, c);
  }
};
const flame = (p: Pix, x: number, y: number, tall: number, wide: number, t: number, hot: Ramp, core: Ramp) => {
  const sway = Math.sin(t * 2 + x) * wide * 0.4;
  p.poly([[x - wide, y], [x - wide * 0.6, y - tall * 0.5], [x + sway, y - tall], [x + wide * 0.7, y - tall * 0.45], [x + wide, y]], hot, () => 0.6);
  p.poly([[x - wide * 0.5, y], [x + sway * 0.6, y - tall * 0.6], [x + wide * 0.5, y]], core, () => 0.85);
};
/** A mouth where none should be. */
const maw = (p: Pix, x: number, y: number, rx: number, ry: number, gum: Ramp) => {
  p.ball(x, y, rx + 2.5, ry + 2.5, gum);
  p.ball(x, y, rx, ry, [INK, pack([96, 14, 40])]);
  for (let i = -rx + 3; i <= rx - 3; i += 5) {
    const h = ry * Math.sqrt(1 - (i / rx) ** 2);
    p.poly([[x + i - 2.4, y - h], [x + i + 2.4, y - h], [x + i, y - h * 0.25]], ramp('#fff0d0'));
    p.poly([[x + i - 2.4, y + h], [x + i + 2.4, y + h], [x + i, y + h * 0.3]], ramp('#fff0d0'));
  }
};
const stare = (p: Pix, x: number, y: number, r: number, c: number) => { p.ball(x, y, r * 1.5, r * 1.3, [INK, INK]); p.ball(x, y, r, r, [c, c]); p.rect(x - 1, y - r * 0.8, 2, r * 1.6, INK); p.rect(x - r * 0.6, y - r * 0.6, 1.4, 1.4, WHITE); };
const crack = (p: Pix, points: [number, number][], c: Ramp) => { for (let i = 1; i < points.length; i++) p.limb(points[i - 1][0], points[i - 1][1], points[i][0], points[i][1], 1.9, 1.3, [c[3], c[5]]); };
/** A thin wing with bones and a torn edge. */
const wing = (p: Pix, x: number, y: number, side: number, span: number, tall: number, flap: number, skin: Ramp, bone: Ramp, veins = 4) => {
  const tips: [number, number][] = Array.from({ length: veins }, (_, i) => {
    const a = -1.05 + (i / (veins - 1)) * 1.65 + flap;
    const far = span * (1 - i * 0.13);
    return [x + side * Math.cos(a) * far, y + Math.sin(a) * tall * (1 - i * 0.08)];
  });
  const edge: [number, number][] = [[x, y - 6]];
  tips.forEach((tip, i) => { edge.push(tip); const next = tips[i + 1]; if (next) edge.push([(tip[0] + next[0]) / 2 * 0.86 + x * 0.14, (tip[1] + next[1]) / 2 * 0.86 + y * 0.14]); });
  edge.push([x, y + 14]);
  p.poly(edge, skin, (px, py) => 0.62 - Math.abs(px - x) * 0.003 + (((px * 3 + py) | 0) % 11 === 0 ? 0.12 : 0));
  for (const tip of tips) p.limb(x, y, tip[0], tip[1], 3.2, 1, bone);
};
const halo = (p: Pix, x: number, y: number, r: number, wide: number, c: Ramp, cut?: (x: number, y: number) => boolean) =>
  p.ball(x, y, r, r, c, { keep: (px, py) => Math.hypot(px - x, py - y) > r - wide && (!cut || cut(px, py)) });
const vine = (p: Pix, x: number, y: number, a: number, len: number, r: number, t: number, c: Ramp, tip?: Ramp) => {
  let [px, py, dir] = [x, y, a];
  for (let k = 0; k < 12; k++) {
    dir += Math.sin(t + k * 0.7 + a * 3) * 0.16;
    const [nx, ny] = [px + Math.cos(dir) * (len / 12), py + Math.sin(dir) * (len / 12)];
    p.limb(px, py, nx, ny, r * (1 - k / 13), r * (1 - (k + 1) / 13), c);
    if (tip && k % 4 === 3) spike(p, nx, ny, dir - 1.4, 8, 2.6, tip);
    [px, py] = [nx, ny];
  }
};
const shard = (p: Pix, x: number, y: number, tall: number, wide: number, lean: number, c: Ramp) => {
  p.poly([[x - wide, y], [x - wide * 0.8 + lean * 0.7, y - tall * 0.7], [x + lean, y - tall], [x + lean * 0.8, y]], c, () => 0.86);
  p.poly([[x + lean * 0.8, y], [x + lean, y - tall], [x + wide * 0.9 + lean * 0.6, y - tall * 0.6], [x + wide, y]], c, () => 0.42);
};

export const BODIES: Record<BossId, Body[]> = {
  azure: [
    {
      dye: { hue: 0.56, pull: 0.75, sat: 1.1, val: 1.02 },
      behind: (p, { cx, foot, t }) => each((s) => wing(p, cx + s * 14, foot - 96, s, 78, 62, Math.sin(t * 2) * 0.2, ramp('#a8e8ff'), ramp('#3a94d8'))),
      before: (p, { cx, foot, t }) => { for (const [x, y, r] of [[-54, 20, 9], [52, 26, 10], [-30, 8, 8], [30, 6, 9], [66, 8, 7]]) { p.ball(cx + x, foot - y - Math.sin(t + x) * 2, r, r * 0.8, ramp('#f4fbff', 0.5)); p.ball(cx + x + r * 0.8, foot - y + 2 - Math.sin(t + x) * 2, r * 0.7, r * 0.6, ramp('#f4fbff', 0.5)); } },
    },
    {
      dye: { hue: 0.14, pull: 0.85, sat: 1.15, val: 1.05 },
      behind: (p, { cx, foot, t }) => { halo(p, cx, foot - 96, 80, 5, ramp('#fff0a0')); mane(p, cx, foot - 92, 74, 14, 20, ramp('#ff9a3a'), t, 0, TAU); each((s) => wing(p, cx + s * 14, foot - 102, s, 88, 76, Math.sin(t * 2) * 0.24, ramp('#ffe07a'), ramp('#e07a2a'), 5)); },
      before: (p, { cx, foot, t }) => { for (let i = 0; i < 4; i++) { const a = t + (i / 4) * TAU; p.ball(cx + Math.cos(a) * 66, foot - 74 + Math.sin(a) * 22, 6, 6, ramp('#fff8d0', 0.5)); } },
    },
  ],
  tiger: [
    {
      dye: { hue: 0.62, pull: 0.7, sat: 1.3, val: 0.92 },
      behind: (p, { cx, foot, t }) => { for (let i = 0; i < 6; i++) spike(p, cx - 48 + i * 15, foot - 92, -1.9 + i * 0.13, 30 + Math.sin(t + i) * 2, 6, ramp('#8ab0ff')); },
      before: (p, { cx, foot }) => { crack(p, [[cx - 40, foot - 84], [cx - 30, foot - 72], [cx - 36, foot - 58]], ramp('#8ae0ff')); crack(p, [[cx + 8, foot - 88], [cx + 2, foot - 72], [cx + 12, foot - 60]], ramp('#8ae0ff')); },
    },
    {
      dye: { hue: 0.06, pull: 0.85, sat: 1.35, val: 0.86 },
      behind: (p, { cx, foot, t }) => { for (let i = 0; i < 9; i++) flame(p, cx - 60 + i * 14, foot - 84 + Math.abs(i - 4) * 2, 40 + (i % 2) * 12, 10, t + i, ramp('#ff6a2a'), ramp('#ffe07a')); },
      // Blades on the hips and the shoulders. The face stays free.
      before: (p, { cx, foot, t }) => { for (const [x, y, a] of [[-50, 88, -2.5], [-42, 94, -2.2], [-33, 97, -1.95], [0, 104, -1.75], [9, 107, -1.5]]) spike(p, cx + x, foot - y, a, 24 + Math.sin(t + x) * 2, 5, ramp('#39405a')); },
    },
  ],
  scarlet: [
    {
      dye: { hue: 0.1, pull: 0.7, sat: 1.05, val: 1.04 },
      behind: (p, { cx, foot, t }) => { for (let i = 0; i < 9; i++) { const a = Math.PI + 0.2 + (i / 8) * (Math.PI - 0.4); const [x, y] = [cx + Math.cos(a) * 84, foot - 72 + Math.sin(a) * 84]; p.line(cx, foot - 72, x, y, ramp('#ffb04a')[3]); p.ball(x, y + Math.sin(t + i) * 2, 7, 8, ramp(i % 2 ? '#ff5a7a' : '#ffc23a')); p.ball(x, y + Math.sin(t + i) * 2, 3.4, 4, ramp('#fff8d0', 0.5)); } },
    },
    {
      dye: { hue: 0.92, pull: 0.8, sat: 1.2, val: 0.92 },
      behind: (p, { cx, foot, t }) => { for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + t * 0.1; flame(p, cx + Math.cos(a) * 58, foot - 66 + Math.sin(a) * 56, 36, 10, t + i, ramp('#ff3a7a'), ramp('#ffe0a0')); } halo(p, cx, foot - 74, 70, 4, ramp('#ffd0e8')); },
      before: (p, { cx, foot, t }) => { stare(p, cx + 3, foot - 62, 7, pack([255, 240, 140])); each((s) => flame(p, cx + s * 30, foot - 6, 26, 9, t + s, ramp('#ff3a7a'), ramp('#ffe0a0'))); },
    },
  ],
  deep: [
    {
      dye: { hue: 0.74, pull: 0.75, sat: 1.15, val: 0.96 },
      behind: (p, { cx, foot, t }) => each((s) => { for (let i = 0; i < 3; i++) { vine(p, cx + s * 30, foot - 50 - i * 10, s > 0 ? -0.9 + i * 0.4 : Math.PI + 0.9 - i * 0.4, 84, 8, t + i, ramp('#3a2a6a'), ramp('#d0a0ff')); } }),
      before: (p, { cx, foot }) => { for (const [x, y] of [[-46, 52], [-14, 64], [22, 62], [50, 50]]) stare(p, cx + x, foot - y, 4.4, pack([255, 110, 200])); },
    },
    {
      dye: { hue: 0.48, pull: 0.85, sat: 1.2, val: 1 },
      behind: (p, { cx, foot, t }) => { const ice = ramp('#8af0f0'); for (const [x, y, h, l] of [[-62, 44, 54, -26], [-38, 70, 62, -12], [30, 72, 60, 12], [60, 46, 56, 24]]) shard(p, cx + x, foot - y, h, 10, l, ice); halo(p, cx, foot - 92, 84, 6, ramp('#3ae0d0'), (_, y) => y < foot - 60); mane(p, cx, foot - 50, 74, 9, 16, ramp('#c8fff0'), t); },
      before: (p, { cx, foot, t }) => { for (let i = 0; i < 7; i++) { const x = cx - 54 + i * 18; p.limb(x, foot - 42, x + Math.sin(t + i) * 2, foot - 18 - (i % 2) * 6, 4, 1.6, ramp('#6ad8f0')); } },
    },
  ],
  qilin: [
    {
      dye: { hue: 0.55, pull: 0.7, sat: 1, val: 1.05 },
      behind: (p, { cx, foot, t }) => { halo(p, cx, foot - 92, 76, 4, ramp('#a8f0ff')); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + t * 0.15; shard(p, cx + Math.cos(a) * 76, foot - 88 + Math.sin(a) * 76, 16, 4, 0, ramp('#ffe98a')); } },
      before: (p, { cx, foot }) => each((s) => shard(p, cx + s * 28, foot - 90, 24, 7, s * 8, ramp('#a8f0ff'))),
    },
    {
      // A little of each of its four friends.
      dye: { hue: 0.86, pull: 0.6, sat: 1.05, val: 1.02 },
      behind: (p, { cx, foot, t }) => { wing(p, cx - 10, foot - 96, -1, 92, 80, Math.sin(t * 2) * 0.22, ramp('#ff6a3a'), ramp('#ffd24a'), 5); wing(p, cx + 14, foot - 96, 1, 92, 80, Math.sin(t * 2) * 0.22, ramp('#4ac8a0'), ramp('#e8ffd8'), 5); halo(p, cx, foot - 100, 84, 6, ramp('#ffb0f0')); mane(p, cx, foot - 98, 82, 12, 16, ramp('#fff0a0'), t, 0, TAU); },
      before: (p, { cx, foot, t }) => { const four = ['#4ac8a0', '#e8ecf4', '#ff5a3a', '#3a6a8a']; four.forEach((c, i) => { const a = t * 0.5 + (i / 4) * TAU; p.ball(cx + Math.cos(a) * 62, foot - 70 + Math.sin(a) * 26, 8, 8, ramp(c)); p.ball(cx + Math.cos(a) * 62 - 2, foot - 72 + Math.sin(a) * 26, 3, 3, [WHITE, WHITE]); }); },
    },
  ],
  rover: [
    {
      dye: { hue: 0.06, pull: 0.5, sat: 1.15, val: 0.96 },
      behind: (p, { cx, foot, t }) => { for (let i = 0; i < 5; i++) { p.limb(cx - 30 + i * 16, foot - 70, cx - 46 + i * 24, foot - 142 - (i % 2) * 12, 2, 2, ramp('#9a6238')); const [x, y] = [cx - 46 + i * 24, foot - 146 - (i % 2) * 12 + Math.sin(t + i) * 2]; p.ball(x, y, 9, 9, ramp(['#ffc64a', '#ff6a4a', '#8ad86a', '#ffc64a', '#ff9ac8'][i])); } },
      before: (p, { cx, foot, t }) => each((s) => flame(p, cx + s * 44, foot - 4, 22, 8, t + s, ramp('#ff6a2a'), ramp('#ffe07a'))),
    },
    {
      dye: { hue: 0.99, pull: 0.7, sat: 1.25, val: 0.82 },
      behind: (p, { cx, foot, t }) => { mane(p, cx - 24, foot - 62, 44, 11, 28, ramp('#5a2a2a'), t, Math.PI * 0.8, TAU); for (let i = 0; i < 6; i++) flame(p, cx - 40 + i * 18, foot - 96, 46, 11, t + i, ramp('#ff3a2a'), ramp('#ffd07a')); },
      before: (p, { cx, foot, t }) => { crack(p, [[cx + 20, foot - 44], [cx + 34, foot - 32], [cx + 26, foot - 18]], ramp('#ffe07a')); for (let i = 0; i < 4; i++) { const a = t + (i / 4) * TAU; spike(p, cx + Math.cos(a) * 64, foot - 66 + Math.sin(a) * 20, a + 1.57, 14, 4, ramp('#a8b0c0')); } },
    },
  ],
  mire: [
    {
      dye: { hue: 0.78, pull: 0.85, sat: 1, val: 1 },
      behind: (p, { cx, foot, t }) => mane(p, cx, foot - 48, 48, 9, 30, ramp('#e6d96a'), t),
      before: (p, { cx, foot, t }) => { for (const [x, y, r] of [[-38, 62, 8], [36, 66, 9], [-50, 34, 7], [52, 36, 7], [4, 80, 6]]) { const beat = r + Math.sin(t * 2 + x) * 1.4; p.ball(cx + x, foot - y, beat, beat, ramp('#c8f04a')); p.ball(cx + x - 2, foot - y - 2, beat * 0.35, beat * 0.35, [WHITE, WHITE]); } },
    },
    {
      dye: { hue: 0.96, pull: 0.9, sat: 1.25, val: 0.78 },
      behind: (p, { cx, foot, t }) => { for (let i = 0; i < 6; i++) vine(p, cx + (i - 2.5) * 13, foot - 66, -Math.PI / 2 + (i - 2.5) * 0.34, 74, 8, t + i, ramp('#7a2440'), ramp('#ffe0c0')); mane(p, cx, foot - 44, 50, 11, 22, ramp('#efe0bc'), t); },
      before: (p, { cx, foot, pose }) => { const gape = pose === 'act' ? 11 : 7; maw(p, cx - 41, foot - 34, 14, gape, ramp('#c04a5a')); maw(p, cx + 43, foot - 38, 13, gape - 1, ramp('#c04a5a')); maw(p, cx + 2, foot - 16, 24, gape, ramp('#c04a5a')); },
    },
  ],
  bloom: [
    {
      dye: { hue: 0.94, pull: 0.8, sat: 1.15, val: 0.94 },
      behind: (p, { cx, foot, t }) => { mane(p, cx, foot - 96, 58, 16, 26, ramp('#4a2a4a'), t, 0, TAU); },
      before: (p, { cx, foot, t }) => each((s) => { vine(p, cx + s * 18, foot - 22, s > 0 ? -0.5 : Math.PI + 0.5, 78, 7, t, ramp('#5a3458'), ramp('#ffd0d8')); vine(p, cx + s * 14, foot - 12, s > 0 ? 0.05 : Math.PI - 0.05, 72, 6, t + 2, ramp('#5a3458'), ramp('#ffd0d8')); }),
    },
    {
      dye: { hue: 0.76, pull: 0.92, sat: 1.05, val: 0.86 },
      behind: (p, { cx, foot, t }) => { for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2; vine(p, cx + Math.cos(a) * 34, foot - 96 + Math.sin(a) * 34, a, 52, 7, t + i, ramp('#3c2458'), ramp('#c8f04a')); } },
      // It walks on what used to hold it.
      before: (p, { cx, foot, t }) => { for (let i = 0; i < 6; i++) { const u = i / 2.5 - 1; const step = Math.max(0, Math.sin(t * 2 + i * 2.1)) * 9; const root = ramp('#5a4070'); p.limb(cx + u * 14, foot - 34, cx + u * 58, foot - 44 - step, 7, 5, root); p.limb(cx + u * 58, foot - 44 - step, cx + u * 74, foot - 1 - step, 5, 1.4, root); } each((s) => stare(p, cx + s * 11, foot - 104, 5, pack([200, 240, 74]))); },
    },
  ],
  stump: [
    {
      dye: { hue: 0.05, pull: 0.35, sat: 1.1, val: 0.74 },
      behind: (p, { cx, foot, t }) => { for (let i = 0; i < 7; i++) flame(p, cx + (i - 3) * 16, foot - 142 + Math.abs(i - 3) * 7, 44 - Math.abs(i - 3) * 5, 11, t + i, ramp('#ff6a2a'), ramp('#ffe07a')); },
      before: (p, { cx, foot, t }) => { const hot = ramp('#ffb04a'); crack(p, [[cx - 28, foot - 116], [cx - 20, foot - 98], [cx - 30, foot - 82], [cx - 18, foot - 60]], hot); crack(p, [[cx + 30, foot - 112], [cx + 24, foot - 92], [cx + 34, foot - 74]], hot); crack(p, [[cx - 4, foot - 56], [cx + 6, foot - 46], [cx - 2, foot - 36]], hot); each((s) => flame(p, cx + s * 42, foot - 118, 26, 8, t + s, ramp('#ff6a2a'), ramp('#ffe07a'))); },
    },
    {
      dye: { hue: 0.55, pull: 0.8, sat: 0.6, val: 1.06 },
      behind: (p, { cx, foot }) => { const ice = ramp('#6ad0e8'); for (const [x, y, h, l] of [[-46, 104, 52, -22], [-24, 118, 64, -10], [2, 122, 74, 2], [26, 118, 62, 12], [48, 104, 50, 24]]) shard(p, cx + x, foot - y, h, 11, l, ice); },
      before: (p, { cx, foot }) => { const ice = ramp('#8ae8f8'); for (const [x, y, h, l] of [[-40, 86, 24, -10], [42, 84, 26, 10], [-22, 44, 18, -5], [24, 40, 20, 5]]) shard(p, cx + x, foot - y, h, 7, l, ice); p.ball(cx + 2, foot - 40, 9, 9, ramp('#e8ffff')); p.ball(cx + 2, foot - 40, 5, 5, [ANGER, WHITE]); },
    },
  ],
  crown: [
    {
      dye: { hue: 0.76, pull: 0.75, sat: 1, val: 0.92 },
      behind: (p, { cx, foot, t }) => each((s) => { for (let i = 0; i < 3; i++) vine(p, cx + s * 26, foot - 104 + i * 12, s > 0 ? -0.7 + i * 0.5 : Math.PI + 0.7 - i * 0.5, 72, 7, t + i, ramp('#4a3070'), ramp('#d0a0ff')); }),
      // The mask has split, and something looks out of the gap.
      before: (p, { cx, foot, t }) => { const y = foot - 90; p.poly([[cx - 5, y - 32], [cx + 7, y - 30], [cx + 2, y - 6], [cx + 9, y + 14], [cx - 2, y + 38], [cx - 6, y + 10], [cx - 1, y - 8]], [INK, INK]); stare(p, cx + 1, y - 14 + Math.sin(t) * 1.5, 4, pack([208, 160, 255])); stare(p, cx + 1, y + 10 + Math.cos(t) * 1.5, 3.4, pack([208, 160, 255])); },
    },
    {
      dye: { hue: 0.98, pull: 0.8, sat: 1.2, val: 0.76 },
      behind: (p, { cx, foot, t }) => { halo(p, cx, foot - 96, 74, 6, ramp('#ff5a6a')); each((s) => { for (let i = 0; i < 4; i++) { const a = s > 0 ? -1.2 + i * 0.42 : Math.PI + 1.2 - i * 0.42; vine(p, cx + s * 22, foot - 108 + i * 10, a, 92 - i * 8, 9, t + i, ramp('#4a1c30'), ramp('#ffb0a0')); } }); },
      before: (p, { cx, foot, t }) => { const y = foot - 88; const hot = ramp('#ff6a5a'); crack(p, [[cx - 30, y - 20], [cx - 20, y - 6], [cx - 26, y + 8]], hot); crack(p, [[cx + 30, y - 18], [cx + 20, y - 4], [cx + 26, y + 10]], hot); stare(p, cx, y - 14, 7, ANGER); for (let i = -2; i <= 2; i++) flame(p, cx + i * 14, y - 40 + Math.abs(i) * 4, 24 - Math.abs(i) * 3, 5, t + i, ramp('#e0305a'), ramp('#ffd0a0')); },
    },
  ],
  worm: [
    {
      dye: { hue: 0.02, pull: 0.85, sat: 1.25, val: 0.9 },
      behind: (p, { cx, foot, t }) => each((s) => { for (let i = 0; i < 6; i++) spike(p, cx + s * 24, foot - 40 - i * 17, s > 0 ? -0.35 : Math.PI + 0.35, 40 + Math.sin(t + i) * 3, 7, ramp('#ffd0a0')); }),
      before: (p, { cx, foot, pose }) => { const open = pose === 'act' ? 20 : 10; each((s) => { p.limb(cx + s * 26, foot - 138, cx + s * (44 + open * 0.4), foot - 116, 8, 6, ramp('#7a2438')); p.limb(cx + s * (44 + open * 0.4), foot - 116, cx + s * (18 + open * 0.6), foot - 92, 6, 1.2, ramp('#ffe0b0')); }); },
    },
    {
      dye: { hue: 0.77, pull: 0.88, sat: 0.95, val: 0.98 },
      behind: (p, { cx, foot, t }) => each((s) => { const flap = Math.sin(t * 2) * 0.22; wing(p, cx + s * 18, foot - 104, s, 94, 84, flap, ramp('#8a5ad0'), ramp('#3c2458'), 5); wing(p, cx + s * 16, foot - 74, s, 72, 52, flap + 0.35, ramp('#c08aff'), ramp('#3c2458')); }),
      before: (p, { cx, foot, t }) => { for (let i = 0; i < 5; i++) p.ball(cx + Math.sin(t + i) * 4, foot - 34 - i * 22, 4.6, 4.6, ramp('#f0d0ff')); each((s) => spike(p, cx + s * 22, foot - 158, s > 0 ? -0.9 : Math.PI + 0.9, 44, 7, ramp('#ffe0ff'))); },
    },
  ],
  sun: [
    {
      dye: { hue: 0.03, pull: 0.55, sat: 1.15, val: 0.96 },
      behind: (p, { cx, foot, t }) => { for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU + t * 0.12; spike(p, cx + Math.cos(a) * 46, foot - 100 + Math.sin(a) * 46, a, i % 2 ? 22 : 34, 6, ramp('#ff7a3a')); } halo(p, cx, foot - 100, 52, 9, ramp('#cfe4ff'), (x, y) => Math.hypot(x - cx + 9, y - foot + 108) > 44); },
      before: (p, { cx, foot }) => each((s) => shard(p, cx + s * 27, foot - 84, 22, 7, s * 9, ramp('#ffd86a'))),
    },
    {
      dye: { hue: 0.78, pull: 0.8, sat: 1, val: 0.62 },
      behind: (p, { cx, foot, t }) => { for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU - t * 0.1; flame(p, cx + Math.cos(a) * 50, foot - 92 + Math.sin(a) * 50, 34, 9, t + i, ramp('#a03aff'), ramp('#ffd0ff')); } p.ball(cx, foot - 100, 48, 48, [INK, pack([44, 14, 66])]); halo(p, cx, foot - 100, 50, 3, ramp('#ffb0ff')); },
      before: (p, { cx, foot }) => { stare(p, cx + 1, foot - 68, 7, pack([255, 120, 255])); each((s) => spike(p, cx + s * 26, foot - 86, s > 0 ? -0.8 : Math.PI + 0.8, 32, 7, ramp('#6a3a8a'))); },
    },
  ],
  moon: [
    {
      dye: { hue: 0.82, pull: 0.6, sat: 1.1, val: 1 },
      behind: (p, { cx, foot, t }) => { halo(p, cx, foot - 100, 64, 5, ramp('#ffb04a')); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + t * 0.1; spike(p, cx + Math.cos(a) * 62, foot - 100 + Math.sin(a) * 62, a, 15, 5, ramp('#ffd86a')); } },
      before: (p, { cx, foot, t }) => each((s) => { for (let i = 0; i < 2; i++) p.ball(cx + s * (46 + i * 12), foot - 96 - i * 22 + Math.sin(t + i * 2 + s) * 5, 7 - i * 2, 7 - i * 2, ramp('#ffe6b0'), { keep: (x, y) => Math.hypot(x - cx - s * (49 + i * 12), y - foot + 98 + i * 22) > 5 }); }),
    },
    {
      dye: { hue: 0.98, pull: 0.85, sat: 1.35, val: 0.82 },
      behind: (p, { cx, foot, t }) => { p.ball(cx, foot - 104, 62, 62, ramp('#e0304a'), { bump: (x, y) => ((x >> 3) + (y >> 3)) % 5 === 0 ? -0.18 : 0 }); each((s) => wing(p, cx + s * 16, foot - 78, s, 82, 70, Math.sin(t * 2) * 0.18, ramp('#5a1838'), ramp('#ff9aa8'))); },
      before: (p, { cx, foot }) => { stare(p, cx + 1, foot - 68, 7, ANGER); each((s) => p.limb(cx + s * 4, foot - 96, cx + s * 5, foot - 80, 1.6, 0.8, [ANGER, ANGER])); },
    },
  ],
  forge: [
    {
      dye: { hue: 0.02, pull: 0.5, sat: 1.35, val: 0.96 },
      behind: (p, { cx, foot, t }) => { for (const [x, y, h] of [[-46, 116, 38], [-26, 140, 50], [26, 140, 50], [46, 116, 38]]) flame(p, cx + x, foot - y, h, 11, t + x, ramp('#ff6a2a'), ramp('#ffe07a')); },
      before: (p, { cx, foot }) => { const hot = ramp('#ffd06a'); crack(p, [[cx - 42, foot - 102], [cx - 36, foot - 86], [cx - 44, foot - 72], [cx - 32, foot - 54]], hot); crack(p, [[cx + 44, foot - 100], [cx + 38, foot - 84], [cx + 46, foot - 68]], hot); crack(p, [[cx - 24, foot - 36], [cx - 28, foot - 22], [cx - 22, foot - 12]], hot); crack(p, [[cx + 24, foot - 34], [cx + 30, foot - 20]], hot); },
    },
    {
      dye: { hue: 0.11, pull: 0.85, sat: 0.8, val: 1.5 },
      behind: (p, { cx, foot, t }) => { const gold = ramp('#ffe07a'); for (let i = -4; i <= 4; i++) spike(p, cx + i * 12, foot - 118 + Math.abs(i) * 5, -Math.PI / 2 + i * 0.17, 62 - Math.abs(i) * 6 + Math.sin(t + i) * 2, 8, gold); for (let i = 0; i < 8; i++) flame(p, cx + (i - 3.5) * 22, foot - 60 + Math.abs(i - 3.5) * 8, 46, 11, t + i, ramp('#ff8a30'), ramp('#fff0b0')); },
      before: (p, { cx, foot }) => { for (const [x, c] of [[-24, '#ff5a6a'], [2, '#7ae0ff'], [28, '#8ff07a']] as const) { p.ball(cx + x, foot - 118, 6, 6, ramp('#c08a2a')); p.ball(cx + x, foot - 118, 3.8, 3.8, ramp(c)); } each((s) => shard(p, cx + s * 48, foot - 112, 34, 9, s * 13, ramp('#fff0b0'))); },
    },
  ],
  spider: [
    {
      dye: { hue: 0.99, pull: 0.75, sat: 1.25, val: 0.86 },
      behind: (p, { cx, foot, t }) => mane(p, cx - 6, foot - 74, 40, 11, 32, ramp('#ffd0a0'), t),
      before: (p, { cx, foot }) => { const glow = ramp('#d8f0ff'); crack(p, [[cx - 34, foot - 98], [cx - 20, foot - 86], [cx - 24, foot - 72], [cx - 6, foot - 66]], glow); crack(p, [[cx + 22, foot - 100], [cx + 8, foot - 88], [cx + 14, foot - 72]], glow); crack(p, [[cx - 8, foot - 108], [cx - 4, foot - 92]], glow); },
    },
    {
      dye: { hue: 0.56, pull: 0.85, sat: 0.38, val: 1.32 },
      behind: (p, { cx, foot, t }) => each((s) => { const flap = Math.sin(t * 2) * 0.2; wing(p, cx + s * 14, foot - 84, s, 124, 96, flap, ramp('#a8d8ff'), ramp('#e8f8ff'), 5); wing(p, cx + s * 14, foot - 62, s, 92, 58, flap + 0.4, ramp('#d0b8ff'), ramp('#e8f8ff')); }),
      before: (p, { cx, foot, t }) => each((s) => { p.limb(cx + s * 10, foot - 60, cx + s * 26, foot - 96 + Math.sin(t + s) * 3, 2.2, 1.4, ramp('#e8f8ff')); p.ball(cx + s * 27, foot - 98 + Math.sin(t + s) * 3, 4, 4, ramp('#ffe08a')); stare(p, cx + 2 + s * 34, foot - 84, 6, pack([255, 120, 200])); }),
    },
  ],
  kraken: [
    {
      dye: { hue: 0.72, pull: 0.7, sat: 1.15, val: 0.7 },
      behind: (p, { cx, foot, t }) => { for (let i = 0; i < 7; i++) p.ball(cx + (i - 3) * 27, foot - 24 + Math.sin(t + i * 2) * 5, 25, 18, [INK, pack([44, 26, 76]), pack([62, 40, 102])]); },
      before: (p, { cx, foot, t }) => { for (const [x, y] of [[-30, 118], [32, 116], [-12, 136], [16, 134]]) stare(p, cx + x, foot - y, 5 + Math.sin(t + x) * 0.6, pack([200, 150, 255])); },
    },
    {
      dye: { hue: 0.46, pull: 0.85, sat: 1.1, val: 0.8 },
      behind: (p, { cx, foot, t }) => { for (let i = 0; i < 9; i++) spike(p, cx + (i - 4) * 11, foot - 142 + Math.abs(i - 4) * 9, -Math.PI / 2 + (i - 4) * 0.2, 46 - Math.abs(i - 4) * 3, 7, ramp('#3affc8')); each((s) => { vine(p, cx + s * 40, foot - 96, s > 0 ? -0.9 : Math.PI + 0.9, 96, 12, t, ramp('#1f7a78'), ramp('#c8fff0')); }); },
      before: (p, { cx, foot, t, pose }) => { maw(p, cx, foot - 118, 26, pose === 'act' ? 14 : 9, ramp('#2a9a8a')); each((s) => { let [x, y] = [cx + s * 30, foot - 140]; for (let k = 1; k <= 8; k++) { const [nx, ny] = [x + s * 5, y - 7 + k * 1.7 + Math.sin(t + k) * 0.8]; p.limb(x, y, nx, ny, 2.4, 2, ramp('#8affe0')); [x, y] = [nx, ny]; } p.ball(x, y, 7, 7, ramp('#e8fff0')); }); },
    },
  ],
  hare: [
    {
      dye: { hue: 0.73, pull: 0.65, sat: 1.5, val: 0.92 },
      behind: (p, { cx, foot, t }) => { halo(p, cx, foot - 96, 60, 7, ramp('#cfe4ff'), (x, y) => Math.hypot(x - cx - 14, y - foot + 108) > 52); mane(p, cx, foot - 74, 34, 8, 24, ramp('#5a3a8a'), t, Math.PI * 0.9, Math.PI * 1.6); },
      before: (p, { cx, foot }) => { crack(p, [[cx - 12, foot - 118], [cx - 6, foot - 108], [cx - 14, foot - 98], [cx - 8, foot - 88]], ramp('#ff8ad0')); stare(p, cx + 5, foot - 113, 4.6, pack([255, 120, 220])); },
    },
    {
      dye: { hue: 0.96, pull: 0.85, sat: 1.7, val: 0.55 },
      behind: (p, { cx, foot, t }) => { p.ball(cx, foot - 100, 62, 62, ramp('#ff4a6a'), { bump: (x, y) => ((x >> 3) * 3 + (y >> 3)) % 7 === 0 ? -0.2 : 0 }); each((s) => { for (let i = 0; i < 2; i++) { const a = -Math.PI / 2 + s * (0.5 + i * 0.42); p.limb(cx + s * 10, foot - 112, cx + Math.cos(a) * 62, foot - 112 + Math.sin(a) * 62, 8, 9, ramp('#5a2040')); p.limb(cx + Math.cos(a) * 62, foot - 112 + Math.sin(a) * 62, cx + Math.cos(a + s * 0.3) * 84, foot - 112 + Math.sin(a + s * 0.3) * 84 + Math.sin(t + i) * 3, 8, 2, ramp('#5a2040')); } }); },
      before: (p, { cx, foot, pose }) => { maw(p, cx + 4, foot - 88, 17, pose === 'act' ? 10 : 5.5, ramp('#8a2848')); stare(p, cx + 5, foot - 116, 5.4, ANGER); },
    },
  ],
  nameless: [
    {
      dye: { hue: 0.38, pull: 0.55, sat: 1.2, val: 0.96 },
      behind: (p, { cx, foot, t }) => { for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 + (i - 3.5) * 0.4; vine(p, cx, foot - 84, a, 96, 6, t + i, ramp('#4a9a5a'), ramp('#c8ffb0')); } },
      // It has begun to look like whoever is standing in front of it.
      before: (p, { cx, foot, t }) => { each((s) => { p.ball(cx + s * 30, foot - 112 + Math.sin(t + s) * 3, 11, 12, ramp(s < 0 ? '#ffb04a' : '#4fd6c4')); p.rect(cx + s * 30 - 5, foot - 113 + Math.sin(t + s) * 3, 3, 4, INK); p.rect(cx + s * 30 + 3, foot - 113 + Math.sin(t + s) * 3, 3, 4, INK); }); },
    },
    {
      dye: { hue: 0.12, pull: 0.5, sat: 1.15, val: 1.02 },
      behind: (p, { cx, foot, t }) => { ['#7ac04a', '#c08a4a', '#5ab0e0', '#ffb04a', '#cfd8ff', '#ff6a3a', '#7a4ab0'].forEach((c, i) => { const a = -Math.PI / 2 + (i - 3) * 0.62 + Math.sin(t) * 0.04; for (let k = 0; k <= 1; k += 0.08) { const r = Math.sin(k * Math.PI * 0.92 + 0.1) * 17; p.ball(cx + Math.cos(a) * (24 + 70 * k), foot - 92 + Math.sin(a) * (24 + 70 * k), r + 1, r, ramp(c)); } }); },
      before: (p, { cx, foot }) => { halo(p, cx, foot - 128, 18, 3.4, ramp('#ffe07a')); stare(p, cx + 1, foot - 74, 6, pack([255, 200, 80])); },
    },
    {
      dye: { hue: 0.93, pull: 0.75, sat: 1.4, val: 0.66 },
      behind: (p, { cx, foot, t }) => {
        const bark = ramp('#3a1c38');
        each((s) => { for (let i = 0; i < 4; i++) { const a = -Math.PI / 2 + s * (0.2 + i * 0.36); const far = 100 - i * 7; const [x, y] = [cx + Math.cos(a) * far, foot - 74 + Math.sin(a) * far]; p.limb(cx, foot - 66, x, y, 11, 3, bark); for (let k = 0; k < 3; k++) p.ball(x + (k - 1) * 11, y + Math.abs(k - 1) * 5 + Math.sin(t + i + k) * 2, 12, 9, ramp('#ff4a8a')); stare(p, (cx + x * 2) / 3, (foot - 66 + y * 2) / 3, 4.4, pack([255, 220, 120])); } });
        p.limb(cx, foot - 84, cx, foot - 6, 20, 28, bark);
      },
      before: (p, { cx, foot, t, pose }) => { for (let i = 0; i < 7; i++) { const u = i / 3 - 1; p.limb(cx + u * 16, foot - 18, cx + u * 74, foot - 2 + Math.sin(t + i), 7, 2, ramp('#3a1c38')); } maw(p, cx, foot - 42, 19, pose === 'act' ? 13 : 8, ramp('#a02858')); each((s) => flame(p, cx + s * 14, foot - 122, 26, 6, t + s, ramp('#ff4a8a'), ramp('#ffe0b0'))); },
    },
  ],
  tick: [
    {
      dye: { hue: 0.04, pull: 0.6, sat: 1.2, val: 0.94 },
      behind: (p, { cx, foot, t }) => each((s) => { for (let i = 0; i < 3; i++) { const [x, y, r] = [cx + s * (40 + i * 13), foot - 118 + i * 27, 19 - i * 4]; const metal = ramp(i % 2 ? '#c8783a' : '#e8b04a'); for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU + t * 0.17 * s; p.ball(x + Math.cos(a) * r, y + Math.sin(a) * r, 3.4, 3.4, metal); } p.ball(x, y, r, r, metal); p.ball(x, y, r * 0.4, r * 0.4, [INK, INK]); } }),
      before: (p, { cx, foot, t }) => { const coil = ramp('#ffe6a0'); let [x, y] = [cx + 6, foot - 84]; for (let i = 1; i < 26; i++) { const a = i * 0.9; const [nx, ny] = [cx + 6 + Math.cos(a) * (5 + i * 0.9) + i, foot - 84 + Math.sin(a) * (4 + i * 0.4) + Math.sin(t) * i * 0.2]; p.limb(x, y, nx, ny, 1.5, 1.5, coil); [x, y] = [nx, ny]; } crack(p, [[cx - 20, foot - 146], [cx - 10, foot - 134], [cx - 17, foot - 122], [cx - 6, foot - 112]], [INK, INK, INK, INK, INK, INK]); },
    },
    {
      dye: { hue: 0.64, pull: 0.85, sat: 0.85, val: 0.82 },
      behind: (p, { cx, foot, t }) => { halo(p, cx, foot - 118, 78, 6, ramp('#a8c8ff')); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; spike(p, cx + Math.cos(a) * 66, foot - 118 + Math.sin(a) * 66, a + Math.PI, i % 3 ? 9 : 17, 3, ramp('#e8f2ff')); } p.limb(cx, foot - 118, cx + Math.cos(t) * 62, foot - 118 + Math.sin(t) * 62, 4, 1.4, ramp('#ffe6a0')); },
      before: (p, { cx, foot }) => { stare(p, cx + 1, foot - 62, 7, pack([255, 226, 130])); each((s) => spike(p, cx + s * 24, foot - 160, -Math.PI / 2 + s * 0.5, 36, 7, ramp('#e8f2ff'))); },
    },
  ],
  neon: [
    {
      dye: { hue: 0.52, pull: 0.55, sat: 1.2, val: 1.02 },
      behind: (p, { cx, foot, t }) => { for (let i = 0; i < 9; i++) { const x = cx - 74 + i * 18; const y = foot - 128 - Math.sin((i / 8) * Math.PI) * 16 + Math.sin(t + i) * 2; if (i) p.line(x - 18, y, x, y, pack([60, 50, 90])); p.ball(x, y + 7, 7, 8, ramp(['#ff5a6a', '#ffe45a', '#5af0ff', '#ff8ae0'][i % 4], 0.5)); p.rect(x - 3, y - 1, 7, 2, INK); } },
      before: (p, { cx, foot, t }) => { for (let i = 0; i < 11; i++) p.ball(cx - 48 + i * 9, foot - 34 + Math.sin(i * 0.6) * 6, 3, 3, (i + Math.floor(t * 1.3)) % 3 ? ramp('#ffe45a', 0.5) : [WHITE, WHITE]); },
    },
    {
      dye: { hue: 0.76, pull: 0.85, sat: 1.25, val: 0.74 },
      behind: (p, { cx, foot, t }) => { p.ball(cx - 6, foot - 88, 74, 66, ramp('#6a3ad0'), { bump: (x, y) => Math.sin(Math.hypot(x - cx + 6, y - foot + 88) * 0.34 - t) * 0.22 }); each((s) => wing(p, cx - 6 + s * 12, foot - 82, s, 96, 82, Math.sin(t) * 0.2, ramp('#ff5ac0'), ramp('#ffd8f4'), 5)); },
      before: (p, { cx, foot, t }) => { for (const [x, y, r] of [[-44, 62, 6], [-22, 78, 7], [2, 66, 6], [-30, 46, 5], [22, 74, 5]]) stare(p, cx + x, foot - y + Math.sin(t + x) * 1.4, r, pack([255, 140, 240])); },
    },
  ],
  red: [{
    dye: { hue: 0.05, pull: 0.3, sat: 1.25, val: 1.02 },
    behind: (p, { cx, foot, t }) => { for (let i = 0; i < 9; i++) flame(p, cx + (i - 4) * 14 - 6, foot - 84 + Math.abs(i - 4) * 10, 62 - Math.abs(i - 4) * 6, 12, t + i, ramp('#ff6a2a'), ramp('#ffe07a')); },
    before: (p, { cx, foot }) => crack(p, [[cx - 30, foot - 84], [cx - 20, foot - 70], [cx - 26, foot - 56], [cx - 14, foot - 40]], ramp('#ffb04a')),
  }],
  green: [{
    dye: { hue: 0.17, pull: 0.4, sat: 1.2, val: 1.08 },
    behind: (p, { cx, foot, t }) => { halo(p, cx - 6, foot - 76, 72, 9, ramp('#ffd84a')); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + t * 0.16; p.ball(cx - 6 + Math.cos(a) * 68, foot - 76 + Math.sin(a) * 68, 9, 9, ramp('#ffe07a')); p.rect(cx - 9 + Math.cos(a) * 68, foot - 79 + Math.sin(a) * 68, 6, 6, INK); } },
    before: (p, { cx, foot, t }) => { for (let i = 0; i < 7; i++) p.ball(cx - 36 + i * 12, foot - 5 - (i % 2) * 4, 8, 5, ramp('#ffd84a')); p.ball(cx - 6, foot - 30 + Math.sin(t), 5, 5, ramp('#ff5a4a')); },
  }],
  white: [{
    dye: { hue: 0.75, pull: 0.55, sat: 1.4, val: 0.98 },
    behind: (p, { cx, foot, t }) => { for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.42; const [x, y] = [cx - 6 + Math.cos(a) * 76, foot - 72 + Math.sin(a) * 76 + Math.sin(t + i) * 3]; p.poly([[x - 9, y - 13], [x + 9, y - 13], [x + 9, y + 13], [x - 9, y + 13]], ramp('#f4ecff'), () => 0.8); p.rect(x - 6, y - 10, 12, 1.4, pack([110, 90, 220])); p.rect(x - 6, y + 8, 12, 1.4, pack([110, 90, 220])); } },
    before: (p, { cx, foot }) => { for (const [x, y] of [[-16, 66], [2, 66], [-7, 48]]) p.ball(cx + x, foot - y, 4, 5, [INK, INK]); },
  }],
  triad: [
    {
      dye: { hue: 0.93, pull: 0.3, sat: 1.15, val: 1.02 },
      behind: (p, { cx, foot, t }) => { for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + t * 0.08; const far = i % 2 ? 98 : 112; p.poly([[cx + Math.cos(a - 0.2) * 60, foot - 96 + Math.sin(a - 0.2) * 60], [cx + Math.cos(a) * far, foot - 96 + Math.sin(a) * far], [cx + Math.cos(a + 0.2) * 60, foot - 96 + Math.sin(a + 0.2) * 60]], ramp(i % 2 ? '#ff8ac8' : '#ffd0e8'), () => 0.7); } },
      before: (p, { cx, foot, t }) => each((s) => p.ball(cx + s * 40, foot - 24 + Math.sin(t + s) * 2, 8, 8, ramp('#ff8ac8'))),
    },
    {
      dye: { hue: 0.66, pull: 0.7, sat: 1.1, val: 0.8 },
      behind: (p, { cx, foot, t }) => { each((s) => { wing(p, cx + s * 20, foot - 100, s, 128, 104, Math.sin(t) * 0.16, ramp('#4a4ad0'), ramp('#c8d0ff'), 6); }); halo(p, cx, foot - 106, 92, 5, ramp('#c8d0ff')); },
      before: (p, { cx, foot }) => { const hot = ramp('#c8e0ff'); crack(p, [[cx - 40, foot - 112], [cx - 26, foot - 98], [cx - 36, foot - 80], [cx - 22, foot - 62], [cx - 34, foot - 42]], hot); stare(p, cx - 24, foot - 34, 7, pack([200, 220, 255])); },
    },
    {
      dye: { hue: 0.98, pull: 0.6, sat: 1.3, val: 0.76 },
      // Thirteen tiles that all wait for the same one.
      behind: (p, { cx, foot, t }) => {
        for (let i = 0; i < 9; i++) flame(p, cx + (i - 4) * 24, foot - 96 + Math.abs(i - 4) * 13, 92 - Math.abs(i - 4) * 9, 17, t + i, ramp('#c81a3a'), ramp('#ffb04a'));
        for (let i = 0; i < 13; i++) { const a = -Math.PI / 2 + (i - 6) * 0.3; const [x, y] = [cx + Math.cos(a) * 118, foot - 92 + Math.sin(a) * 112 + Math.sin(t + i) * 3]; p.poly([[x - 9, y - 13], [x + 9, y - 13], [x + 9, y + 13], [x - 9, y + 13]], ramp('#fff4e0'), () => 0.82); p.rect(x - 9, y + 11, 18, 3, pack([40, 150, 90])); p.ball(x, y - 1, 4, 4, ramp(['#e0382c', '#1f9a54', '#3f7ad0'][i % 3])); }
      },
      before: (p, { cx, foot, pose }) => { maw(p, cx, foot - 34, 24, pose === 'act' ? 13 : 8, ramp('#8a1a34')); each((s) => stare(p, cx + s * 30, foot - 60, 6, pack([255, 220, 90]))); },
    },
  ],
};

/** Puts a later body together. The feet stay the given share down the first picture. */
export function reshape(first: Pix, id: BossId, form: number, pose: Pose, t: number, foot: number): Pix {
  const body = BODIES[id][form - 1];
  const out = new Pix(first.w + PAD.side * 2, first.h + PAD.top);
  const spot: Spot = { cx: PAD.side + first.w / 2, foot: PAD.top + first.h * foot, top: PAD.top, t, pose };
  if (id === 'hare') spot.cx -= 8;
  if (body.dye) dye(first, body.dye);
  body.behind?.(out, spot);
  if (body.behind) out.outline();
  out.copy(first, PAD.side, PAD.top);
  if (body.before) {
    const front = new Pix(out.w, out.h);
    body.before(front, spot);
    out.copy(front.outline(), 0, 0);
  }
  return out;
}
