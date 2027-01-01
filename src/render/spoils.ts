// Pictures of what bosses leave behind, and of gems.
import { GEMS, type GemId } from '../data/spoils';
import type { BossId } from '../sim/types';
import { pack, Pix, ramp, type Ramp } from './pix';

const WHITE = pack([255, 255, 255]);
const GOLD = ramp('#ffc14a');
const loop = (p: Pix, c: Ramp) => { for (let a = 0; a < Math.PI * 2; a += 0.04) p.ball(18 + Math.cos(a) * 9.6, 23 + Math.sin(a) * 9, 2.3, 2.3, c); };
const cord = (p: Pix, c: Ramp) => { for (let a = 0.5; a < Math.PI - 0.5; a += 0.05) p.set(18 - Math.cos(a) * 13, 14 - Math.sin(a) * 11, c[4]); p.rect(16, 11, 5, 2, c[5]); };
const eye = (p: Pix, x: number, y: number, r: number, c: Ramp) => { p.ball(x, y, r, r * 0.8, ramp('#fff4e0')); p.ball(x, y, r * 0.5, r * 0.6, c); p.set(x - 1, y - 1, WHITE); };

const DRAW: Record<BossId, (p: Pix) => void> = {
  mire(p) { p.ball(18, 21, 13, 11.5, ramp('#7ac04a')); p.poly([[9, 17], [27, 17], [24, 26], [12, 26]], ramp('#3a1f3a')); for (const x of [11, 15, 19, 23]) p.poly([[x, 17], [x + 3, 17], [x + 1.5, 21]], ramp('#fff4d0')); p.limb(18, 9, 24, 4, 3, 2, ramp('#5a9a3a')); p.ball(11, 13, 2.4, 2, [WHITE, WHITE]); },
  bloom(p) { cord(p, GOLD); for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; p.ball(18 + Math.cos(a) * 8, 22 + Math.sin(a) * 7.6, 4.4, 4, ramp('#e8486a')); } eye(p, 18, 22, 7, ramp('#c82a3a')); },
  stump(p) { cord(p, ramp('#9ac04a')); p.limb(18, 13, 18, 24, 5, 4, ramp('#9a6a3a')); for (const [x, y] of [[8, 33], [14, 34], [22, 34], [29, 31]]) p.limb(18, 22, x, y, 2.6, 0.8, ramp('#7a5030')); p.ball(18, 14, 4.4, 2, ramp('#e0b878')); p.ball(18, 14, 2, 0.9, ramp('#9a6a3a')); p.ball(24, 18, 3, 2, ramp('#8fd05a')); },
  crown(p) { p.poly([[18, 33], [5, 19], [6, 11], [12, 7], [18, 12], [24, 7], [30, 11], [31, 19]], ramp('#c83a5a')); p.poly([[9, 10], [9, 3], [14, 7], [18, 1], [22, 7], [27, 3], [27, 10]], GOLD); p.line(18, 14, 15, 20, WHITE); p.line(15, 20, 20, 23, WHITE); p.line(20, 23, 17, 29, WHITE); p.ball(10, 15, 2, 2.6, [WHITE, WHITE]); },
  worm(p) { for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; p.ball(18 + Math.cos(a) * 10, 22 + Math.sin(a) * 9.6, 3.8, 3.6, ramp(i % 2 ? '#d8a050' : '#a86a30')); p.limb(18 + Math.cos(a) * 12, 22 + Math.sin(a) * 12, 18 + Math.cos(a) * 16, 22 + Math.sin(a) * 15, 1, 0.6, ramp('#f0d8a0')); } p.ball(18, 11, 5, 4.4, ramp('#e0b060')); p.ball(16, 10, 1.2, 1.2, ramp('#c82a2a')); p.ball(20, 10, 1.2, 1.2, ramp('#c82a2a')); },
  sun(p) { for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; p.poly([[18 + Math.cos(a - 0.16) * 11, 18 + Math.sin(a - 0.16) * 11], [18 + Math.cos(a) * 17, 18 + Math.sin(a) * 17], [18 + Math.cos(a + 0.16) * 11, 18 + Math.sin(a + 0.16) * 11]], GOLD); } p.ball(18, 18, 11, 11, ramp('#ffe08a')); p.ball(18, 18, 8.6, 8.6, ramp('#d88a2a')); p.poly([[17, 19], [27, 19], [18, 8]], ramp('#5a3a1c')); },
  moon(p) { loop(p, ramp('#c8cede')); p.ball(18, 10, 8, 8, ramp('#fff0b0')); for (let y = 0; y < 20; y++) for (let x = 8; x < 32; x++) if (Math.hypot(x - 22, y - 8) < 7) p.set(x, y, 0); p.ball(23, 8, 1.6, 1.6, ramp('#a8c8ff')); },
  forge(p) { cord(p, ramp('#ff8a3a')); p.ball(18, 23, 10.5, 9, ramp('#c87a3a')); for (const [x, y] of [[13, 20], [21, 18], [24, 25], [16, 28]]) p.ball(x, y, 1.8, 1.6, ramp('#ffe04a', 0.6)); for (const [x, h] of [[14, 7], [19, 10], [23, 6]]) p.poly([[x - 2, 15], [x, 15 - h], [x + 2, 15]], ramp('#ff6a2a')); },
  nameless(p) { p.poly([[7, 6], [29, 6], [31, 17], [26, 32], [10, 32], [5, 17]], ramp('#e8e4f0')); p.ball(13, 17, 3, 4, ramp('#2a2040')); p.ball(23, 17, 3, 4, ramp('#2a2040')); p.line(18, 6, 15, 13, pack([60, 50, 80])); p.line(15, 13, 19, 20, pack([60, 50, 80])); p.rect(14, 26, 8, 1, pack([60, 50, 80])); p.ball(13, 18, 1, 1, ramp('#ff5a7a')); },
  spider(p) { loop(p, ramp('#b8b4c8')); p.poly([[10, 15], [26, 15], [23, 3], [13, 3]], ramp('#d8d4e4')); for (const y of [6, 9, 12]) for (const x of [13, 17, 21]) p.ball(x + (y === 9 ? 1.6 : 0), y, 0.9, 0.9, ramp('#6a6480')); p.line(26, 5, 33, 14, WHITE); p.line(33, 14, 27, 22, WHITE); p.line(27, 22, 32, 32, WHITE); },
  kraken(p) { cord(p, ramp('#7ab8ff')); p.ball(18, 19, 8, 8.4, ramp('#6a4ab0')); for (let i = 0; i < 5; i++) p.limb(10 + i * 4, 24, 7 + i * 5.5, 33 - (i % 2) * 2, 2.2, 1, ramp('#8a6ad0')); eye(p, 14.6, 19, 3, ramp('#ffb03a')); eye(p, 21.6, 19, 3, ramp('#ffb03a')); },
  hare(p) { cord(p, ramp('#ffd8ec')); p.limb(18, 13, 18, 20, 2.8, 3.4, ramp('#c89a6a')); p.ball(18, 26, 6.6, 7.4, ramp('#e8c08a')); p.poly([[12, 12], [15, 14], [18, 11], [21, 14], [24, 12], [22, 16], [14, 16]], ramp('#8a5a3c')); p.ball(16, 25, 1, 1.3, ramp('#5a2a3a')); p.ball(21, 25, 1, 1.3, ramp('#5a2a3a')); p.ball(29, 29, 3.4, 2.6, ramp('#a8e08a')); },
  tick(p) { loop(p, ramp('#c8964a')); p.ball(18, 11, 9.6, 9.6, GOLD); p.ball(18, 11, 7.4, 7.4, ramp('#fff8e4')); p.limb(18, 11, 18, 6, 0.8, 0.6, ramp('#3a2a4a')); p.limb(18, 11, 22, 13, 0.8, 0.6, ramp('#c82a2a')); for (const [x, y] of [[18, 4], [25, 11], [18, 18], [11, 11]]) p.set(x, y, pack([60, 40, 80])); },
  neon(p) { p.poly([[5, 9], [26, 9], [28, 32], [3, 32]], ramp('#d83a9a')); p.rect(7, 14, 17, 8, WHITE); for (const x of [9, 15, 21]) { p.rect(x - 1, 16, 3, 1, pack([230, 40, 60])); p.line(x + 1, 16, x, 20, pack([230, 40, 60])); } p.limb(28, 24, 31, 10, 1.2, 1.2, ramp('#c8cede')); p.ball(31, 8, 3.4, 3.4, ramp('#ff4a4a')); for (let x = 6; x < 26; x += 4) p.set(x, 11, GOLD[5]); p.rect(9, 26, 13, 3, ramp('#5a1a4a')[1]); },
  red(p) { p.ball(18, 22, 12, 11, ramp('#f0f4f0')); p.ball(18, 23, 6, 5.6, ramp('#2a2040')); p.rect(11, 3, 14, 12, ramp('#fff8f0')[4]); const c = pack([216, 30, 50]); p.rect(13, 6, 10, 1, c); p.rect(13, 10, 10, 1, c); p.rect(13, 6, 1, 5, c); p.rect(22, 6, 1, 5, c); p.rect(17, 4, 2, 10, c); },
  green(p) { cord(p, GOLD); p.rect(6, 15, 25, 17, ramp('#2a8a5a')[2]); p.rect(8, 17, 21, 13, ramp('#1a3a2a')[1]); for (const [y, l] of [[20, [10, 13, 24]], [24, [10, 20, 26]], [28, [12, 15, 23]]] as [number, number[]][]) { p.rect(8, y, 21, 1, GOLD[3]); for (const x of l) p.ball(x, y, 1.8, 1.8, ramp('#ffd24a')); } },
  white(p) { p.ball(18, 18, 14, 14, GOLD); p.ball(18, 18, 11.4, 11.4, ramp('#dff0ff')); p.line(12, 16, 20, 9, WHITE); p.line(13, 19, 24, 10, WHITE); p.line(14, 23, 25, 14, WHITE); for (const [x, y] of [[18, 4], [32, 18], [18, 32], [4, 18]]) p.ball(x, y, 1.8, 1.8, ramp('#ff5a6a')); },
  azure(p) { cord(p, ramp('#4ac8a0')); p.ball(18, 24, 13, 7, ramp('#d8a860'), { bump: (x, y) => ((x + y) % 3 === 0 ? -0.24 : 0) }); p.ball(18, 20, 9.6, 5, ramp('#d8a860'), { lift: 0.14, bump: (x, y) => ((x + y) % 3 === 0 ? -0.24 : 0) }); p.ball(18, 15, 3, 2.4, ramp('#a8703a')); for (const [x, y] of [[8, 9], [28, 8], [13, 5], [24, 4]]) p.ball(x, y, 2.6, 2, ramp('#f4fbff', 0.5)); },
  tiger(p) { cord(p, ramp('#c8ccd8')); p.ball(18, 15, 6, 6, ramp('#a8b0c8')); p.ball(18, 15, 2.6, 2.6, ramp('#2a2c40')); p.limb(18, 20, 18, 32, 2.2, 2.2, ramp('#a8b0c8')); for (const y of [25, 30]) p.limb(18, y, 24, y, 1.8, 1.8, ramp('#a8b0c8')); p.rect(13, 13, 2, 1, WHITE); },
  scarlet(p) { p.limb(18, 2, 18, 8, 0.8, 0.8, ramp('#8a5a3c')); p.ball(18, 18, 11, 11.5, ramp('#e8402e'), { bump: (x) => (x % 4 === 0 ? -0.24 : 0) }); p.ball(18, 18, 5, 6, ramp('#fff3b0', 0.5)); p.rect(12, 6, 13, 2, GOLD[4]); p.rect(12, 29, 13, 2, GOLD[3]); for (const x of [14, 18, 22]) p.line(x, 31, x, 35, GOLD[4]); },
  deep(p) { loop(p, ramp('#5a8a98')); p.ball(18, 11, 9.6, 9.6, ramp('#c8a050')); p.ball(18, 11, 7.4, 7.4, ramp('#a07a3a')); p.rect(15, 8, 7, 7, ramp('#1a3040')[1]); for (const [x, y] of [[18, 4], [18, 18], [11, 11], [25, 11]]) p.rect(x - 1, y - 1, 3, 2, ramp('#6ad8c0')[4]); },
  qilin(p) { p.poly([[8, 4], [28, 3], [30, 30], [22, 33], [19, 29], [13, 33], [7, 30]], ramp('#b8f0d0')); p.poly([[10, 6], [26, 5], [27, 27], [10, 28]], ramp('#8ad8b0')); for (const [x, y, w] of [[13, 9, 3], [13, 13, 4], [13, 17, 3], [20, 8, 4], [20, 12, 3], [20, 16, 4], [20, 20, 3]]) p.rect(x, y, w, 2, GOLD[4]); p.ball(15, 23, 2.4, 2.4, ramp('#ff6a7a')); },
  rover(p) { for (let i = 0; i < 4; i++) p.poly([[18, 31], [4 + i * 7, 12], [11 + i * 7, 12]], ramp(i % 2 ? '#3a6ab8' : '#e03a2e')); p.ball(18, 24, 13, 9, ramp('#3a6ab8'), { bump: (x) => (x % 7 < 3 ? -0.2 : 0.06) }); p.limb(8, 15, 28, 15, 1.6, 1.6, ramp('#fff4e0')); p.limb(18, 15, 18, 6, 2.2, 3.4, ramp('#e03a2e')); for (const [x, y] of [[10, 8], [26, 7], [18, 3]]) p.ball(x, y, 3.2, 3.2, ramp('#ffc64a')); },
  triad(p) { loop(p, GOLD); for (const [x, c, dx] of [[10, '#e83a4a', -4], [18, '#f4f4ff', 0], [26, '#3ac07a', 4]] as const) p.limb(18 + (x - 18) * 0.6, 14, x + dx, 3, 3.6, 0.8, ramp(c)); p.ball(18, 15, 4, 3.4, ramp('#ffe08a')); },
};
export const keepsake = (id: BossId) => { const p = new Pix(36, 36); DRAW[id](p); return p.outline(); };

const urls = new Map<GemId, string>();
/** Every gem is cut in its own way. */
export function gemIcon(id: GemId): string {
  let u = urls.get(id);
  if (u) return u;
  const p = new Pix(28, 28);
  const c = ramp(GEMS[id].colour);
  const n = { ruby: 6, sapphire: 8, emerald: 4, amber: 0, topaz: 3, diamond: 5, jade: 0, opal: 0, pearl: 0, garnet: 7 }[id];
  if (!n) { p.ball(14, 14, id === 'amber' ? 9 : 10.5, id === 'jade' ? 8 : 10.5, c); if (id === 'opal') p.limb(14, 6, 14, 22, 1.6, 1.6, ramp('#fff8d0')); if (id === 'jade') p.ball(14, 14, 3, 2.6, ramp('#2a5a48')); if (id === 'amber') p.limb(12, 15, 17, 13, 1.4, 1, ramp('#6a3a1c')); }
  else {
    const at = (i: number, r: number) => { const a = ((i + 0.5) / n) * 6.283 - 1.571; return [14 + Math.cos(a) * r, 14 + Math.sin(a) * r] as [number, number]; };
    for (let i = 0; i < n; i++) p.poly([at(i, 12), at(i + 1, 12), at(i + 1, 5), at(i, 5)], c, () => 0.3 + 0.55 * (0.5 - Math.sin(((i + 1) / n) * 6.283 - 1.571) / 2));
    p.poly(Array.from({ length: n }, (_, i) => at(i, 6)), c, () => 0.95);
  }
  p.ball(10.5, 9.5, 1.8, 1.4, [WHITE, WHITE]);
  urls.set(id, (u = p.outline().canvas().toDataURL()));
  return u;
}
