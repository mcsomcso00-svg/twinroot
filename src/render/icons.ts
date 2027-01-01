// Pictures for the skill tree, drawn the same way as everything else.
import type { ArtId } from '../data/arts';
import { NODE_OF } from '../data/skills';
import { isArt } from '../sim/ways';
import type { CoreSkill, SkillId } from '../sim/types';
import { artIcon } from './arts';
import { bloom, heart } from './nature';
import { weapon } from './people';
import { firefly, meteor as rockFall, snare as trap, treant } from './places';
import { hex, INK, pack, Pix, ramp, type Ramp } from './pix';

const WHITE = pack([255, 250, 236]);
const cache = new Map<string, string>();

function draw(id: string): Pix {
  const p = new Pix(36, 36);
  const hot = ramp('#ff8a5c');
  const cold = ramp('#7fc8ff');
  const leaf = ramp('#8fd45a');
  const steel = ramp('#c4cede');
  const gold = ramp('#ffc14a');
  const wood = ramp('#8b5a3c');
  const curve = (cx: number, cy: number, r: number, from: number, to: number, w: number, c: number) => {
    for (let a = from; a <= to; a += 0.02) {
      const k = Math.sin(((a - from) / (to - from)) * Math.PI);
      for (let d = 0; d <= w * k; d += 0.5) p.set(cx + Math.cos(a) * (r - d), cy + Math.sin(a) * (r - d), c);
    }
  };
  /** A blade from the lower left to the upper right. */
  const blade = (x: number, y: number, len: number, flip = 1) => {
    p.limb(x, y, x + 5 * flip, y - 5, 1.8, 1.8, wood);
    p.limb(x + 2 * flip, y - 9, x + 9 * flip, y - 2, 1.5, 1.5, gold);
    p.limb(x + 7 * flip, y - 7, x + len * flip, y - len, 3, 1, steel);
    p.line(x + 8 * flip, y - 9, x + (len - 1) * flip, y - len, steel[5]);
  };
  const arrowAt = (x: number, y: number, turn: number, len: number, c = cold) => {
    const [ux, uy] = [Math.cos(turn), Math.sin(turn)];
    p.limb(x, y, x + ux * len, y + uy * len, 1.1, 1.1, wood);
    const [tx, ty] = [x + ux * (len + 5), y + uy * (len + 5)];
    p.poly([[tx, ty], [tx - ux * 7 - uy * 4, ty - uy * 7 + ux * 4], [tx - ux * 7 + uy * 4, ty - uy * 7 - ux * 4]], c);
  };
  const flame = (cx: number, foot: number, w: number, h: number) => {
    for (const [colour, s] of [['#e8482a', 1], ['#ff9a30', 0.7], ['#fff0b0', 0.38]] as const) {
      const c = ramp(colour, 0.4);
      for (let y = 0; y < h * s; y++) {
        const k = y / (h * s);
        const half = w * s * Math.sin(Math.min(1, k * 1.5 + 0.35) * 2) * (1 - k * k);
        for (let x = -half; x <= half; x++) p.tone(cx + x + Math.sin(k * 5) * 2, foot - y, c, 0.55);
      }
    }
  };
  const ice = ramp('#9adcf4');
  const red = ramp('#e84a5e');
  const mystic = ramp('#b08af0');
  const water = ramp('#4f9cff');
  const stone = ramp('#8d93a8');
  const bone = ramp('#efe6da');
  const spark = ramp('#ffe86a', 0.6);
  const heartAt = (x: number, y: number, k: number, c: Ramp) => {
    p.poly([[0, 5], [4, 1], [7, 1], [10, 4], [13, 1], [16, 1], [20, 5], [18, 11], [10, 19], [2, 11]].map(([a, b]) => [x + (a - 10) * k, y + (b - 10) * k] as [number, number]), c);
    p.ball(x - 5 * k, y - 5 * k, 1.8 * k, 1.6 * k, [WHITE, WHITE]);
  };
  const dropAt = (x: number, y: number, k: number, c: Ramp) => {
    p.poly([[x, y - 12 * k], [x + 6 * k, y], [x - 6 * k, y]], c);
    p.ball(x, y + 1 * k, 7 * k, 7 * k, c);
    p.ball(x - 2.4 * k, y - 1 * k, 1.6 * k, 2.2 * k, [WHITE, WHITE]);
  };
  const shieldAt = (x: number, y: number, k: number, edge: Ramp, face: Ramp) => {
    const shape = (n: number) => [[0, -14], [12, -10], [11, 4], [0, 15], [-11, 4], [-12, -10]].map(([a, b]) => [x + a * k * n, y + b * k * n] as [number, number]);
    p.poly(shape(1), edge);
    p.poly(shape(0.74), face);
  };
  const boltAt = (x: number, y: number, k: number, c: Ramp) =>
    p.poly([[3, -14], [-8, 2], [-1, 2], [-5, 14], [8, -3], [1, -3], [7, -14]].map(([a, b]) => [x + a * k, y + b * k] as [number, number]), c, (_, yy) => 0.92 - (yy - y + 14 * k) * 0.012);
  const flake = (x: number, y: number, r: number, c = ice) => {
    for (let i = 0; i < 6; i++) {
      const [ux, uy] = [Math.cos(i * 1.047 + 0.52), Math.sin(i * 1.047 + 0.52)];
      p.limb(x, y, x + ux * r, y + uy * r, 1.4, 1, c);
      for (const s of [-1, 1]) p.limb(x + ux * r * 0.55, y + uy * r * 0.55, x + ux * r * 0.8 - uy * s * r * 0.26, y + uy * r * 0.8 + ux * s * r * 0.26, 0.9, 0.7, c);
    }
    p.ball(x, y, 2.4, 2.4, [WHITE, WHITE]);
  };
  const starAt = (x: number, y: number, r: number, c: Ramp) =>
    p.poly(Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5; const d = i % 2 ? r * 0.46 : r; return [x + Math.cos(a) * d, y + Math.sin(a) * d] as [number, number]; }), c);
  const rays = (x: number, y: number, r0: number, r1: number, n: number, c: number) => {
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; p.line(x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * r1, y + Math.sin(a) * r1, c); }
  };
  const skull = (x: number, y: number, k: number) => {
    p.ball(x, y, 9 * k, 8 * k, bone);
    p.rect(x - 5 * k, y + 5 * k, 10 * k, 5 * k, bone[3]);
    for (const s of [-1, 1]) p.ball(x + s * 3.8 * k, y + 1 * k, 2.6 * k, 2.8 * k, [INK, INK]);
    for (const s of [-2, 1]) p.rect(x + s * 1.6 * k, y + 7 * k, 1, 3 * k, INK);
  };
  const boot = (x: number, y: number, c: Ramp) => { p.limb(x, y, x, y + 12, 4.4, 4, c); p.limb(x, y + 15, x + 9, y + 16, 4, 3, c); p.rect(x - 5, y - 4, 10, 3, gold[4]); p.rect(x - 4, y + 19, 17, 2, INK); };
  const leafAt = (x: number, y: number, turn: number, k: number, c = leaf) => {
    const at = (a: number, b: number): [number, number] => [x + (Math.cos(turn) * a - Math.sin(turn) * b) * k, y + (Math.sin(turn) * a + Math.cos(turn) * b) * k];
    p.poly([at(0, 0), at(5, -5), at(13, -4), at(18, 0), at(13, 4), at(5, 5)], c);
    p.line(...at(1, 0), ...at(16, 0), c[1]);
  };
  const orbAt = (x: number, y: number, r: number, c: Ramp) => { p.ball(x, y, r, r, c); p.ball(x - r * 0.3, y - r * 0.34, r * 0.3, r * 0.26, [WHITE, WHITE]); };
  const mastery = (c: Ramp, inner: () => void) => {
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; p.limb(18 + Math.cos(a) * 12, 18 + Math.sin(a) * 12, 18 + Math.cos(a) * 17, 18 + Math.sin(a) * 17, 1.8, 0.8, gold); }
    p.ball(18, 18, 13, 13, gold);
    p.ball(18, 18, 10.6, 10.6, [c[0], c[1]]);
    inner();
  };
  switch (id) {
    // Blades.
    case 'b7': p.limb(6, 31, 14, 18, 1, 1, steel); curve(12, 26, 18, -2.4, -0.5, 3, WHITE); p.limb(23, 4, 27, 22, 2, 1.6, wood); p.poly([[20, 20], [34, 17], [33, 28], [25, 32]], steel); for (const [x, y] of [[12, 33], [20, 33], [32, 33]]) p.rect(x, y, 4, 2, hot[4]); break;
    case 'b8': curve(18, 20, 16, -3, 0, 5, hot[4]); curve(18, 20, 11, -3, 0, 3, hot[5]); p.ball(18, 23, 5, 5, steel); for (const s of [-1, 1]) p.poly([[18 + s * 9, 25], [18 + s * 9, 33], [18 + s * 16, 29]], gold); break;
    case 'b9': p.poly([[18, 2], [23, 13], [34, 14], [26, 22], [29, 33], [18, 26], [7, 33], [10, 22], [2, 14], [13, 13]], red); blade(9, 29, 19); break;
    case 'b10': p.ball(15, 20, 10, 9, ramp('#f0c0a0')); for (let i = 0; i < 4; i++) p.ball(8 + i * 5, 14, 3, 4, ramp('#f0c0a0')); p.limb(6, 24, 14, 26, 3.4, 3, ramp('#f0c0a0')); p.rect(8, 27, 16, 6, wood[3]); rays(27, 9, 3, 9, 8, hot[4]); break;
    case 'b11': p.poly([[4, 14], [14, 9], [14, 27], [4, 22]], gold); p.poly([[14, 9], [22, 4], [22, 32], [14, 27]], gold); for (const r of [6, 10, 14]) curve(20, 18, r, -0.8, 0.8, 2, hot[4]); break;
    case 'b12': dropAt(12, 18, 1.1, red); p.poly([[20, 6], [25, 6], [22, 20]], bone); p.poly([[28, 6], [33, 6], [31, 20]], bone); p.limb(20, 5, 34, 5, 2.4, 2.4, ramp('#9a3448')); p.ball(26, 28, 3.6, 3.6, red); break;
    case 'b13': flame(18, 33, 13, 31); p.poly([[9, 19], [16, 23], [10, 25]], [INK, INK]); p.poly([[27, 19], [20, 23], [26, 25]], [INK, INK]); p.rect(12, 28, 12, 2, INK); break;
    case 'b14': for (const [x, y, k] of [[10, 24, 0.7], [18, 15, 0.8], [27, 24, 0.7]]) skull(x, y, k); rays(18, 5, 1, 5, 6, hot[4]); break;
    case 'b15': mastery(red, () => { p.limb(12, 25, 24, 11, 2, 1, steel); p.limb(24, 25, 12, 11, 2, 1, steel); p.limb(10, 23, 14, 27, 1, 1, gold); p.limb(26, 23, 22, 27, 1, 1, gold); }); break;
    // Bows.
    case 's7': { const t = trap(false); for (let y = 0; y < 36; y++) for (let x = 0; x < 36; x++) { const c = t.get(Math.round(2 + x * 1.7), Math.round(-4 + y * 1.4)); if (c) p.set(x, y, c); } break; }
    case 's8': p.ball(19, 19, 11, 12, ramp('#a87850')); p.poly([[8, 12], [15, 5], [28, 6], [31, 14], [18, 13]], bone); p.poly([[8, 18], [2, 24], [12, 25]], gold); p.ball(16, 17, 3.4, 3.4, gold); p.ball(16, 17, 1.6, 1.6, [INK, INK]); p.line(9, 13, 19, 14, INK); break;
    case 's4': dropAt(13, 20, 1.2, leaf); arrowAt(18, 32, -0.95, 17, leaf); for (const [x, y] of [[8, 5], [25, 30], [31, 26]]) p.ball(x, y, 2, 2, leaf); break;
    case 's9': p.poly([[18, 3], [31, 11], [31, 25], [18, 33], [5, 25], [5, 11]], stone); p.line(18, 6, 15, 14, INK); p.line(15, 14, 21, 19, INK); p.line(21, 19, 16, 30, INK); p.line(17, 15, 9, 18, INK); arrowAt(34, 6, 2.55, 10, red); break;
    case 's10': arrowAt(2, 18, 0, 11); arrowAt(17, 16, -0.6, 12); arrowAt(17, 20, 0.6, 12); rays(17, 18, 2, 6, 8, WHITE); break;
    case 's11': for (const [x, y] of [[8, 2], [17, 6], [26, 1], [13, 15], [28, 14]]) arrowAt(x, y, 1.45, 9); p.ball(18, 31, 15, 3.4, leaf); break;
    case 's12': boot(12, 8, ramp('#9ab86a')); for (const [y, w] of [[8, 7], [15, 9], [22, 6]]) p.rect(28, y, w, 2, WHITE); leafAt(20, 9, -0.6, 0.7); break;
    case 's13': p.ball(18, 18, 14, 14, red); p.ball(18, 18, 11, 11, [red[0], red[0]]); for (const [x, y, r] of [[18, 21, 5], [11, 16, 2.6], [16, 11, 2.8], [21, 11, 2.8], [26, 16, 2.6]]) p.ball(x, y, r, r, bone); break;
    case 's14': curve(13, 19, 13, 1.7, 4.6, 5, cold[4]); arrowAt(10, 26, -0.7, 17, gold); rays(29, 7, 2, 6, 8, WHITE); break;
    case 's15': mastery(cold, () => { curve(13, 18, 9, -1.3, 1.3, 2.4, wood[4]); p.line(15, 9, 15, 27, WHITE); arrowAt(10, 18, 0, 10, cold); }); break;
    // Magic.
    case 'm1': p.ball(18, 15, 11, 11, mystic); p.poly([[12, 22], [24, 22], [22, 32], [14, 32]], gold); starAt(18, 15, 8, ramp('#fff0a0')); rays(18, 15, 13, 17, 10, mystic[5]); break;
    case 'm2': flame(14, 30, 11, 24); orbAt(21, 21, 9, ramp('#ff8a30')); p.ball(22, 20, 4, 4, ramp('#fff0b0')); break;
    case 'm3': p.ball(18, 29, 15, 5, stone); p.rect(3, 19, 31, 10, stone[3]); for (let x = 3; x < 34; x += 7) p.rect(x, 19, 1, 10, stone[1]); p.ball(18, 19, 15, 5, stone); p.ball(18, 19, 11, 3.4, water); dropAt(18, 10, 0.7, water); break;
    case 'm4': for (const [x, y, k] of [[10, 30, 0.6], [25, 32, 0.8], [19, 20, 0.5]]) flame(x, y, 9 * k, 22 * k); for (const [x, y] of [[7, 8], [28, 6], [17, 4], [31, 14]]) p.rect(x, y, 2, 2, hot[5]); break;
    case 'm5': for (let i = 0; i < 8; i++) { const a = i * 0.785; p.poly([[18 + Math.cos(a - 0.3) * 6, 18 + Math.sin(a - 0.3) * 6], [18 + Math.cos(a) * 17, 18 + Math.sin(a) * 17], [18 + Math.cos(a + 0.3) * 6, 18 + Math.sin(a + 0.3) * 6]], ice); } orbAt(18, 18, 6, water); break;
    case 'm6': for (const [y, k] of [[10, 0], [18, 1.6], [26, 3.2]]) for (let x = 3; x < 33; x++) p.ball(x, y + Math.sin(x * 0.4 + k) * 3, 1.7, 1.7, water); p.poly([[27, 3], [35, 10], [26, 14]], water); break;
    case 'm7': boltAt(12, 16, 1, spark); boltAt(26, 20, 0.8, spark); p.line(16, 14, 24, 16, WHITE); break;
    case 'm8': flake(18, 18, 15); break;
    case 'm9': for (const [x, a] of [[8, 1], [17, 3], [27, 5]]) { p.ball(x, 10, 4, 4, [mystic[a], mystic[a]]); p.limb(x, 16, x, 25, 4, 3, [mystic[a], mystic[a]]); p.limb(x, 25, x + 3, 32, 2, 1.6, [mystic[a], mystic[a]]); } rays(29, 18, 9, 11, 8, WHITE); break;
    case 'm10': p.ball(17, 11, 12, 7, stone); p.ball(26, 13, 8, 5.6, stone); boltAt(18, 25, 0.75, spark); break;
    case 'm11': skull(12, 13, 0.9); for (let i = 0; i < 16; i++) p.ball(18 + i * 0.8, 18 + Math.sin(i * 0.5) * 3 + i * 0.5, 1.8, 1.8, water); dropAt(28, 27, 0.7, water); break;
    case 'm12': { const m = rockFall(); for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) { const c = m.get(Math.round(6 + x * 1.9), Math.round(8 + y * 1.9)); if (c) p.set(x + 1, y + 11, c); } for (const [x, y] of [[34, 1], [29, 1], [34, 7]]) p.limb(x - 12, y + 13, x, y, 3.4, 0.6, ramp('#ff9a30')); break; }
    case 'm13': orbAt(18, 20, 12, water); p.ball(18, 11, 9, 3, ramp('#c0e8ff')); for (const [x, y] of [[6, 7], [30, 6], [18, 3]]) dropAt(x, y + 2, 0.4, water); p.rect(9, 31, 18, 3, gold[3]); break;
    case 'm14': for (const [r, a] of [[16, 1], [11, 3], [6, 5]] as const) for (let k = 0; k < 6.3; k += 0.04) p.rect(18 + Math.cos(k) * r, 18 + Math.sin(k) * r, 2, 2, mystic[a]); p.ball(18.5, 18.5, 3, 3, [WHITE, WHITE]); break;
    case 'm15': mastery(mystic, () => starAt(18, 18, 9, ramp('#e8d8ff'))); break;
    // Guard.
    case 'g2': orbAt(18, 18, 15, ramp('#6fc8f0')); shieldAt(18, 19, 0.62, gold, steel); break;
    case 'g3': for (let i = 0; i < 10; i++) { const a = i * 0.628; p.limb(18 + Math.cos(a) * 8, 18 + Math.sin(a) * 8, 18 + Math.cos(a) * 17, 18 + Math.sin(a) * 17, 2.4, 0.5, leaf); } p.ball(18, 18, 9, 9, wood); p.ball(18, 18, 4, 4, red); break;
    case 'g4': p.ball(18, 16, 13, 12, bone); for (const s of [-1, 1]) { curve(18 + s * 6, 14, 3, 0.2, 2.9, 1.6, INK); } p.rect(14, 22, 8, 1, INK); p.poly([[8, 29], [28, 29], [32, 34], [4, 34]], cold); break;
    case 'g5': shieldAt(18, 18, 1.1, water, ramp('#c0e8ff')); starAt(18, 17, 7, water); break;
    case 'g6': p.poly([[4, 32], [7, 14], [14, 4], [25, 5], [31, 15], [33, 32]], stone, (x, y) => 0.8 - (x - 4) * 0.012 - (y - 4) * 0.01 + ((x * 3 + y * 5) % 17 === 0 ? -0.24 : 0)); for (const x of [12, 21]) p.rect(x, 17, 5, 3, gold[5]); p.rect(14, 25, 10, 2, INK); break;
    case 'g7': heartAt(18, 21, 1.1, leaf); leafAt(18, 10, -0.9, 0.7); leafAt(18, 10, -2.3, 0.6); p.rect(17, 16, 3, 11, WHITE); p.rect(13, 20, 11, 3, WHITE); break;
    case 'g8': shieldAt(18, 18, 1.1, mystic, water); dropAt(18, 19, 0.75, ramp('#c0e8ff')); break;
    case 'g9': shieldAt(16, 19, 0.95, steel, ice); flake(25, 11, 9); break;
    case 'g10': for (let row = 0; row < 4; row++) for (let i = 0; i < 3; i++) p.poly([[1 + i * 12 + (row % 2) * -5, 11 + row * 6], [12 + i * 12 + (row % 2) * -5, 11 + row * 6], [12 + i * 12 + (row % 2) * -5, 16 + row * 6], [1 + i * 12 + (row % 2) * -5, 16 + row * 6]], stone); for (const x of [2, 14, 26]) p.rect(x, 4, 8, 7, stone[4]); break;
    case 'g11': p.poly([[2, 24], [34, 24], [34, 34], [2, 34]], wood); for (const [x, y, dx] of [[18, 24, -7], [18, 24, 6], [18, 24, 0]]) p.limb(x, y, x + dx, 34, 2, 1, [INK, INK]); for (const [x, h] of [[7, 9], [14, 15], [22, 18], [29, 10]]) p.poly([[x - 4, 25], [x - 1, 25 - h], [x + 4, 25]], stone); break;
    case 'g12': shieldAt(12, 16, 0.75, gold, ramp('#ffb04a')); shieldAt(25, 20, 0.75, gold, ramp('#4fd6c4')); break;
    case 'g13': mastery(leaf, () => shieldAt(18, 18, 0.62, gold, steel)); break;
    // Roots.
    case 't2': for (const [y, c] of [[9, leaf], [18, gold], [27, cold]] as const) { p.limb(5, y, 31, y, 3, 3, [INK, INK]); p.limb(5, y, 5 + 26 * (1.2 - y / 34), y, 2.2, 2.2, c); } break;
    case 't3': for (let i = 0; i < 5; i++) p.ball(13 + Math.cos(i * 1.257) * 6, 13 + Math.sin(i * 1.257) * 6, 4.4, 4.4, ramp('#ffb0d0')); p.ball(13, 13, 3.4, 3.4, gold); heartAt(25, 25, 0.75, red); break;
    case 't4': for (const [y, w, x] of [[9, 22, 3], [18, 27, 5], [27, 19, 2]]) { for (let i = 0; i < w; i++) p.ball(x + i, y, 1.6, 1.6, ramp('#c8f4ff')); curve(x + w, y - 4, 5, -1.8, 1.6, 3, ramp('#c8f4ff')[4]); } leafAt(8, 32, -0.5, 0.6); break;
    case 't5': heartAt(18, 14, 0.9, red); for (const s of [-1, 1]) leafAt(18, 30, s > 0 ? -0.4 : -2.74, 0.9); p.limb(18, 23, 18, 33, 1.4, 1.4, leaf); break;
    case 't6': p.poly([[8, 14], [28, 14], [32, 32], [4, 32]], ramp('#b8803e')); p.limb(9, 13, 27, 13, 2, 2, wood); curve(18, 13, 9, -3, -0.1, 2, wood[4]); for (const [x, y, c] of [[13, 11, gold], [20, 9, mystic], [25, 12, leaf]] as const) p.ball(x, y, 3.6, 3.6, c); break;
    case 't7': curve(18, 18, 15, -0.4, 2.6, 5, ramp('#c8f4ff')[4]); curve(18, 18, 15, 2.75, 5.7, 5, ramp('#c8f4ff')[3]); blade(12, 25, 14); break;
    case 't8': { const m = treant(0, true); for (let y = 0; y < 36; y++) for (let x = 0; x < 36; x++) { const c = m.get(Math.round(3 + x * 2), Math.round(6 + y * 2.1)); if (c) p.set(x, y, c); } break; }
    case 't9': boot(13, 4, ramp('#8a6248')); for (const s of [-1, 1]) { curve(17, 27, 15, s > 0 ? -0.2 : 2.6, s > 0 ? 0.7 : 3.5, 3, gold[4]); leafAt(17 + s * 7, 31, s > 0 ? -0.2 : 3.3, 0.55); } break;
    case 't10': p.poly([[4, 16], [32, 16], [29, 33], [7, 33]], bone); p.limb(6, 15, 30, 15, 2, 2, wood); p.rect(15, 18, 6, 14, red[3]); p.rect(11, 22, 14, 6, red[3]); curve(18, 15, 9, -3, -0.1, 2, wood[4]); break;
    case 't11': { const m = firefly(0); for (let y = 0; y < 30; y++) for (let x = 0; x < 34; x++) { const c = m.get(Math.round(1 + x * 0.82), Math.round(1 + y * 0.8)); if (c) p.set(x + 1, y + 3, c); } break; }
    case 't12': p.ball(18, 18, 14, 14, gold); p.ball(18, 18, 11, 11, bone); p.limb(18, 18, 18, 10, 1.2, 1, [INK, INK]); p.limb(18, 18, 24, 21, 1.2, 1, [INK, INK]); curve(18, 18, 17, -1.4, 0.4, 3, leaf[4]); break;
    case 't13': mastery(leaf, () => { p.limb(18, 10, 18, 20, 2, 2.4, wood); for (const d of [-7, -3, 3, 7]) p.limb(18, 19, 18 + d, 27, 1.8, 0.7, wood); p.ball(18, 11, 6, 4, leaf); }); break;
    case 'b1': blade(7, 29, 23); p.ball(26, 27, 5, 4, ramp('#8d93a8')); for (const [x, y] of [[30, 6], [27, 3], [32, 10]]) p.rect(x, y, 2, 2, gold[5]); break;
    case 'b2': curve(18, 18, 16, -2.6, 0.6, 7, hot[3]); curve(18, 18, 16, 0.5, 3.7, 7, hot[4]); curve(18, 18, 14, -2.2, 0.3, 2, WHITE); p.ball(18, 18, 4, 4, steel); break;
    case 'b3': blade(5, 31, 20); blade(31, 31, 20, -1); break;
    case 'b4': p.ball(18, 18, 14, 14, ramp('#d8485a')); p.ball(18, 18, 9.5, 9.5, [WHITE, WHITE]); p.ball(18, 18, 5, 5, ramp('#d8485a')); p.poly([[17, 19], [33, 0], [35, 5], [22, 21]], steel); p.line(18, 18, 10, 30, pack([60, 24, 40])); p.line(18, 18, 6, 19, pack([60, 24, 40])); break;
    case 'b5': curve(9, 18, 22, -1, 1, 11, cold[4]); curve(9, 18, 22, -0.8, 0.8, 4, WHITE); for (const y of [10, 18, 26]) p.rect(3, y, 8, 1, cold[3]); break;
    case 'b6': p.limb(9, 33, 21, 6, 1.7, 1.7, wood); p.poly([[19, 4], [34, 10], [32, 22], [28, 13], [18, 9]], steel); p.ball(9, 11, 5, 5, ramp('#e8dfd0')); p.rect(6, 10, 2, 3, pack([40, 26, 44])); p.rect(10, 10, 2, 3, pack([40, 26, 44])); break;
    case 's1': p.poly([[2, 18], [12, 9], [24, 9], [34, 18], [24, 27], [12, 27]], ramp('#efe6da')); p.ball(18, 18, 7.5, 7.5, cold); p.ball(18, 18, 3.6, 3.6, ramp('#20304e')); p.rect(14, 14, 3, 3, WHITE); break;
    case 's2': for (const a of [-1.1, -0.55, 0, 0.55, 1.1]) { const x = 6 + Math.cos(a) * 20; const y = 18 + Math.sin(a) * 15; p.limb(6 + Math.cos(a) * 9, 18 + Math.sin(a) * 7, x, y, 0.6, 1.2, leaf); p.ball(x, y, 4, 3, leaf); } break;
    case 's3': curve(8, 18, 16, -1.25, 1.25, 4, wood[4]); p.line(13, 3, 13, 33, WHITE); arrowAt(4, 18, 0, 22); break;
    case 's5': p.poly([[15, 4], [21, 4], [21, 32], [15, 32]], wood); arrowAt(2, 18, 0, 26); p.rect(14, 15, 8, 1, wood[0]); p.rect(14, 21, 8, 1, wood[0]); break;
    case 's6': arrowAt(4, 18, 0, 22, gold); arrowAt(6, 13, -0.45, 17); arrowAt(6, 23, 0.45, 17); break;
    case 'r1': p.poly([[18, 2], [32, 7], [30, 22], [18, 34], [6, 22], [4, 7]], wood); p.poly([[18, 6], [28, 10], [26, 21], [18, 29], [10, 21], [8, 10]], leaf); p.copy(heart(), 8, 9); break;
    case 'r2': { const f = bloom(3); for (let y = 0; y < 36; y++) for (let x = 0; x < 36; x++) { const c = f.get(Math.round(8 + x * 1.35), Math.round(2 + y * 1.95)); if (c) p.set(x, y, c); } break; }
    case 'r3': p.poly([[13, 5], [22, 5], [22, 20], [32, 24], [33, 30], [12, 30]], ramp('#a8683e')); p.rect(12, 8, 11, 3, gold[4]); p.rect(12, 30, 22, 2, wood[0]); for (const [y, w] of [[12, 8], [18, 10], [24, 7]]) p.rect(1, y, w, 2, WHITE); break;
    case 'r4': for (let row = 0; row < 4; row++) for (let i = 0; i < 4; i++) p.ball(5 + i * 9 + (row % 2) * 4 - 2, 7 + row * 7, 5.4, 5.6, wood); p.ball(28, 7, 5, 3, leaf); break;
    case 'r5': p.limb(18, 18, 6, 33, 2.4, 1, wood); p.limb(18, 18, 30, 33, 2.4, 1, wood); p.limb(18, 19, 18, 34, 2, 1, wood); p.limb(18, 20, 10, 9, 2, 1.6, leaf); p.limb(18, 20, 26, 9, 2, 1.6, leaf); p.ball(9, 7, 6, 4.6, ramp('#ffb04a')); p.ball(27, 7, 6, 4.6, ramp('#4fd6c4')); break;
    case 'r6': p.ball(18, 29, 14, 4, wood); p.limb(18, 29, 18, 14, 3, 2.4, wood); p.ball(12, 10, 7, 4.4, leaf); p.ball(25, 8, 7.5, 4.8, leaf); for (let a = 0; a < 6.2; a += 0.52) p.rect(18 + Math.cos(a) * 16, 15 + Math.sin(a) * 14, 2, 2, gold[5]); break;
    // Ultimates.
    case 'u-blades': for (let i = 0; i < 6; i++) { const a = i * 1.047; curve(18 + Math.cos(a) * 6, 18 + Math.sin(a) * 6, 12, a - 1, a + 1.2, 3, i % 2 ? WHITE : gold[4]); } p.ball(18, 18, 4, 4, steel); break;
    case 'u-rift': for (const [x, k] of [[-2, 0.7], [5, 0.85], [13, 1]] as const) { curve(x, 18, 18 * k, -1.1, 1.1, 6 * k, gold[4]); curve(x, 18, 18 * k, -0.9, 0.9, 2.4, WHITE); } break;
    case 'u-skyfall': p.limb(18, 1, 18, 16, 2, 2, wood); p.rect(8, 12, 21, 13, stone[3]); p.rect(8, 12, 21, 3, stone[5]); p.rect(8, 22, 21, 3, stone[1]); p.ball(18, 31, 17, 3.6, hot); p.ball(18, 31, 11, 2, [WHITE, WHITE]); for (const x of [3, 32]) p.poly([[x - 3, 29], [x, 20], [x + 3, 29]], stone); break;
    case 'u-faults': for (const [x, y, h] of [[5, 34, 10], [14, 31, 17], [24, 27, 22], [32, 21, 17]]) p.poly([[x - 5, y], [x - 1, y - h], [x + 2, y - h + 2], [x + 5, y]], stone); p.line(1, 34, 34, 20, hot[5]); break;
    case 'u-shadow': for (let i = 0; i < 5; i++) { const a = i * 1.257 - 1.57; p.poly([[18 + Math.cos(a) * 17, 18 + Math.sin(a) * 17], [18 + Math.cos(a + 0.35) * 12, 18 + Math.sin(a + 0.35) * 12], [18 + Math.cos(a) * 4, 18 + Math.sin(a) * 4], [18 + Math.cos(a - 0.35) * 12, 18 + Math.sin(a - 0.35) * 12]], i % 2 ? mystic : steel); } p.ball(18, 18, 3.4, 3.4, red); break;
    case 'u-fans': for (let i = 0; i < 7; i++) { const a = -2.8 + i * 0.41; const [x, y] = [18 + Math.cos(a) * 7, 31 + Math.sin(a) * 7]; p.limb(x, y, 18 + Math.cos(a) * 27, 31 + Math.sin(a) * 27, 2.2, 0.6, steel); } p.ball(18, 31, 5, 4, gold); break;
    case 'u-cross': for (const s of [-1, 1]) { p.poly([[18 - 15 * s, 3], [18 + 15 * s, 33], [18 + 11 * s, 34], [18 - 17 * s, 6]], gold); p.line(18 - 15 * s, 5, 18 + 13 * s, 32, WHITE); } p.ball(18, 18, 4, 4, hot); break;
    case 'u-dance': for (let i = 0; i < 5; i++) { const a = i * 1.257; curve(18 + Math.cos(a) * 3, 18 + Math.sin(a) * 3, 15, a, a + 1, 3, i % 2 ? WHITE : cold[4]); } for (const s of [-1, 1]) p.limb(18, 26, 18 + s * 9, 9, 2.4, 1, steel); break;
    case 'u-gate': for (const [x, h] of [[7, 26], [18, 32], [29, 26]] as const) { p.poly([[x, 18 - h / 2], [x + 3, 18], [x, 18 + h / 2], [x - 3, 18]], gold); p.line(x, 20 - h / 2, x, 16 + h / 2, WHITE); } p.rect(2, 17, 32, 2, hot[4]); break;
    case 'u-orbit': for (let i = 0; i < 3; i++) { const a = i * 2.094 - 1.2; curve(18, 18, 14, a - 1.1, a + 0.4, 3, cold[4]); const [x, y] = [18 + Math.cos(a + 0.5) * 13, 18 + Math.sin(a + 0.5) * 13]; p.limb(x, y, x + Math.cos(a + 2) * 9, y + Math.sin(a + 2) * 9, 2.4, 0.7, steel); } p.ball(18, 18, 4, 4, gold); break;
    case 'u-wheel': for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.4; p.limb(18 + Math.cos(a) * 5, 18 + Math.sin(a) * 5, 18 + Math.cos(a + 0.5) * 16, 18 + Math.sin(a + 0.5) * 16, 3, 0.8, steel); curve(18, 18, 16, a - 0.7, a + 0.2, 3, hot[4]); } p.ball(18, 18, 5, 5, hot); break;
    case 'u-lotus': for (let i = 0; i < 8; i++) { const a = i * 0.785; const r = i % 2 ? 12 : 16; p.poly([[18 + Math.cos(a) * r, 18 + Math.sin(a) * r], [18 + Math.cos(a + 0.32) * 8, 18 + Math.sin(a + 0.32) * 8], [18, 18], [18 + Math.cos(a - 0.32) * 8, 18 + Math.sin(a - 0.32) * 8]], i % 2 ? steel : ramp('#ff9ac8')); } p.ball(18, 18, 4, 4, gold); break;
    case 'u-dragon': curve(18, 18, 16, -3, 0.2, 4, cold[4]); curve(18, 18, 11, 0, 3.2, 4, cold[3]); p.limb(4, 32, 26, 10, 1.6, 1.6, wood); p.poly([[34, 2], [30, 14], [22, 6]], steel); break;
    case 'u-forest': for (const [x, y] of [[7, 28], [18, 33], [29, 27], [13, 21], [24, 20]]) { p.limb(x, y - 20, x, y - 7, 1.2, 1.2, wood); p.poly([[x - 3.4, y - 7], [x + 3.4, y - 7], [x, y]], steel); } break;
    case 'u-arrows': for (const [x, y] of [[5, 2], [13, 9], [21, 1], [29, 8], [9, 17], [25, 18]]) arrowAt(x, y, 1.4, 8, gold); p.ball(18, 34, 15, 2.4, hot); break;
    case 'u-sunshot': for (let i = 0; i < 14; i++) p.ball(2 + i * 1.7, 34 - i * 1.7, 1 + i * 0.42, 1 + i * 0.42, gold); p.poly([[35, 1], [31, 19], [17, 5]], hot); p.poly([[32, 4], [29, 13], [23, 7]], [WHITE, WHITE]); break;
    case 'u-sunfall': for (const [x, y] of [[33, 2], [27, 1], [34, 9]]) p.limb(x - 12, y + 13, x, y, 5, 0.6, hot); orbAt(15, 20, 13, ramp('#ff8a30')); p.ball(15, 20, 7.6, 7.6, ramp('#ffd060')); p.ball(14, 19, 3.6, 3.6, [WHITE, WHITE]); break;
    case 'u-serpent': for (let i = 0; i < 46; i++) { const a = i * 0.13; p.ball(18 + Math.cos(a) * (15 - i * 0.17), 19 + Math.sin(a) * (14 - i * 0.17), 1.4 + i * 0.075, 1.4 + i * 0.075, hot); } p.ball(23, 15, 6, 5, ramp('#ff9a30')); p.ball(25, 13, 1.6, 1.6, [WHITE, WHITE]); p.poly([[17, 8], [23, 9], [20, 13]], gold); break;
    case 'u-zero': p.ball(18, 18, 16, 16, water); flake(18, 18, 14, ramp('#e0f8ff')); break;
    case 'u-icicles': for (const [x, y, h] of [[6, 24, 20], [15, 33, 30], [24, 27, 25], [32, 21, 17]]) p.poly([[x - 4, y - h], [x + 4, y - h], [x + 1, y - 3], [x, y]], ice); break;
    case 'u-wrath': p.ball(12, 7, 9, 6, stone); p.ball(24, 7, 10, 6.4, stone); for (const [x, y, k] of [[9, 22, 0.72], [19, 23, 0.86], [29, 21, 0.7]]) boltAt(x, y, k, spark); break;
    case 'u-orb': orbAt(18, 18, 9, ramp('#ffe860')); for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3; const m = [18 + Math.cos(a + 0.3) * 13, 18 + Math.sin(a + 0.3) * 13]; p.line(18 + Math.cos(a) * 9, 18 + Math.sin(a) * 9, m[0], m[1], spark[5]); p.line(m[0], m[1], 18 + Math.cos(a) * 17, 18 + Math.sin(a) * 17, WHITE); } break;
    case 'u-souls': for (const [x, y, k] of [[10, 11, 0.9], [25, 9, 0.75], [20, 22, 1.1]]) { p.ball(x, y, 6 * k, 6 * k, mystic); p.limb(x - 3 * k, y + 4 * k, x - 9 * k, y + 12 * k, 4 * k, 0.6, mystic); for (const s of [-1, 2]) p.rect(x + s * 1.6 * k, y - 1, 2, 3, WHITE); } break;
    case 'u-grove': p.limb(18, 33, 18, 16, 4, 2.6, wood); for (const [x, y, r] of [[10, 13, 8], [26, 13, 8], [18, 8, 9]]) p.ball(x, y, r, r * 0.86, leaf); for (const [x, y] of [[8, 11], [19, 5], [27, 13], [16, 15]]) p.rect(x, y, 3, 3, gold[5]); p.ball(18, 33, 14, 2.4, leaf); break;
    case 'u-verdict': p.poly([[16, 1], [20, 1], [23, 35], [13, 35]], gold); p.line(18, 1, 18, 35, WHITE); for (const s of [-1, 1]) for (const y of [12, 22, 31]) p.limb(18 + s * 6, y, 18 + s * 15, y - 5, 1.6, 0.6, hot); break;
    case 'u-whirl': curve(18, 18, 15, -2.6, 2, 3, cold[4]); curve(18, 18, 10, 0.4, 5, 2, cold[3]); p.limb(18, 18, 29, 8, 1.8, 1.8, wood); p.rect(24, 2, 11, 10, stone[3]); p.rect(24, 2, 11, 2, stone[5]); break;
    case 'u-nails': for (const [x, y] of [[8, 8], [19, 4], [29, 9], [13, 19], [25, 20]]) { p.limb(x, y, x + 2, y + 11, 1.5, 0.5, steel); p.ball(x, y, 3, 3, hot); } p.ball(18, 33, 13, 3, hot); break;
    case 'u-moons': curve(12, 13, 10, 1.2, 5.2, 4, gold[4]); curve(24, 23, 10, -2, 2, 4, cold[4]); curve(12, 13, 10, 2, 4.4, 1, WHITE); curve(24, 23, 10, -1.2, 1.2, 1, WHITE); break;
    case 'u-steps': for (const [a, b] of [[[18, 3], [33, 30]], [[33, 30], [3, 30]], [[3, 30], [18, 3]]]) { p.limb(a[0], a[1], b[0], b[1], 2.4, 0.8, gold); p.line(a[0], a[1], b[0], b[1], WHITE); } p.ball(18, 22, 4, 4, hot); break;
    case 'u-kicks': for (const [x, y, c] of [[6, 6, mystic], [13, 11, mystic], [20, 17, hot]] as const) { p.ball(x, y, 3.6, 3.6, c); p.limb(x + 1, y + 3, x + 5, y + 9, 2.8, 2.4, c); p.limb(x + 5, y + 8, x + 14, y + 12, 2, 1.6, c); } break;
    case 'u-anchor': p.limb(18, 0, 18, 24, 2, 2, wood); p.poly([[12, 18], [24, 18], [18, 32]], steel); curve(18, 30, 14, -2.8, -0.3, 2, cold[4]); p.ball(18, 33, 15, 2.6, water); break;
    case 'u-crossbow': p.limb(4, 29, 31, 14, 2.4, 2, wood); curve(20, 19, 14, -1.9, 0.9, 3, wood[4]); p.line(14, 6, 30, 30, WHITE); p.ball(9, 31, 4, 4, wood); p.ball(24, 32, 4, 4, wood); arrowAt(12, 24, -0.5, 20, gold); break;
    case 'u-procession': for (const [x, y, k] of [[6, 29, 0.7], [15, 22, 0.9], [27, 14, 1.2]]) { p.limb(x - 7 * k, y - 12 * k, x, y, 0.8, 4 * k, hot); p.ball(x, y, 5 * k, 5 * k, ramp('#ff8a30')); p.ball(x, y, 2 * k, 2 * k, gold); } break;
    case 'u-snowball': p.ball(20, 18, 14, 14, ramp('#dff2ff')); curve(20, 18, 9, 0.4, 2.6, 2, cold[3]); flake(20, 16, 7); for (const [x, y] of [[3, 30], [6, 24], [2, 20]]) p.ball(x, y, 2, 2, ramp('#dff2ff')); break;
    case 'u-cage': for (const x of [5, 14, 23, 32]) { p.limb(x, 6, x, 32, 1.6, 1.6, stone); p.ball(x, 5, 3, 3, ramp('#ffe860')); } for (const y of [13, 22, 29]) for (let x = 5; x < 31; x += 4) p.line(x, y + (x % 8 ? 2 : -2), x + 4, y + (x % 8 ? -2 : 2), spark[5]); break;
    case 'u-dolls': for (const [x, y] of [[9, 9], [26, 8], [18, 22]]) { p.ball(x, y - 4, 3.4, 3.4, ramp('#fff2dc')); p.rect(x - 2, y - 1, 5, 7, ramp('#fff2dc')[4]); p.rect(x - 6, y, 13, 2, ramp('#fff2dc')[4]); p.rect(x - 4, y + 6, 3, 5, ramp('#fff2dc')[4]); p.rect(x + 2, y + 6, 3, 5, ramp('#fff2dc')[4]); p.rect(x - 1, y + 1, 3, 3, hot[3]); } break;
    case 'b16': shieldAt(16, 19, 0.95, gold, hot); p.limb(6, 31, 31, 6, 2.4, 1.4, steel); rays(29, 8, 3, 7, 7, WHITE); break;
    case 'b17': p.limb(14, 34, 22, 8, 1.6, 1.6, wood); curve(20, 17, 15, -2.3, 0.6, 7, steel[4]); curve(20, 17, 15, -2.3, 0.6, 2, WHITE); break;
    case 's16': p.limb(18, 22, 8, 34, 1.8, 1.8, wood); p.limb(18, 22, 28, 34, 1.8, 1.8, wood); p.limb(6, 20, 28, 12, 3, 2.4, wood); curve(18, 17, 13, -1.9, 1, 3, gold[4]); arrowAt(14, 17, -0.35, 14); break;
    case 's17': for (const r of [15, 11, 7, 3]) p.ball(20, 18, r, r, r % 4 === 3 ? (r === 15 || r === 7 ? red : bone) : bone); arrowAt(1, 31, -0.62, 15, gold); break;
    case 'm16': p.ball(18, 18, 15, 15, gold); p.ball(18, 18, 12, 12, bone); p.line(18, 18, 18, 9, INK); p.line(18, 18, 25, 21, INK); for (const a of [0, 1.57, 3.14, 4.71]) p.rect(17.5 + Math.cos(a) * 10, 17.5 + Math.sin(a) * 10, 2, 2, INK); break;
    case 'm17': for (const r of [15, 10, 5]) curve(18, 20, r, 3.3, 6.1, 3, r === 10 ? WHITE : water[4]); dropAt(18, 24, 0.8, water); break;
    case 'g14': p.ball(18, 19, 12, 12, red); p.poly([[9, 13], [16, 17], [10, 19]], [INK, INK]); p.poly([[27, 13], [20, 17], [26, 19]], [INK, INK]); p.rect(12, 24, 12, 3, INK); for (let x = 13; x < 24; x += 3) p.rect(x, 24, 1, 3, WHITE); for (const s of [-1, 1]) curve(18, 18, 17, s > 0 ? -0.7 : 2.4, s > 0 ? 0.7 : 3.8, 2, gold[4]); break;
    case 'g15': p.poly([[4, 32], [8, 14], [18, 6], [29, 13], [33, 32]], stone); p.line(18, 9, 14, 20, stone[1]); p.line(14, 20, 20, 30, stone[1]); p.rect(7, 31, 24, 3, leaf[3]); break;
    case 't14': curve(18, 18, 15, -1.2, 3.6, 4, mystic[4]); p.poly([[19, 0], [19, 11], [10, 5]], mystic); p.ball(18, 15, 4, 4, bone); p.limb(18, 19, 18, 26, 3, 2.4, leaf); break;
    case 't15': for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.78; heartAt(18 + Math.cos(a) * 7, 16 + Math.sin(a) * 7, 0.55, leaf); } p.limb(18, 20, 22, 33, 1.4, 1, leaf); starAt(18, 16, 4, gold); break;
    case 'u-flood': for (const [y, k] of [[9, 0.6], [20, 1]]) { p.poly([[2, y + 14 * k], [5, y], [14, y - 7 * k], [26, y - 5 * k], [32, y + 2], [24, y], [20, y + 6 * k], [34, y + 14 * k]], water); curve(20, y + 4, 10 * k, -2.8, 0, 2, WHITE); } break;
    case 'u-maelstrom': for (const [r, a] of [[16, 0], [12, 1.4], [8, 2.9]]) { curve(18, 18, r, a, a + 4.2, 3.4, water[4]); curve(18, 18, r, a + 0.3, a + 2, 1.4, WHITE); } p.ball(18, 18, 4, 4, [INK, INK]); break;
    case 'u-dragonrain': for (let i = 0; i < 20; i++) { const t = i / 19; p.ball(4 + t * 23, 12 + Math.sin(t * 7.5) * 6, 1.6 + t * 3, 1.6 + t * 2.6, water); } p.ball(28, 12, 5, 4.4, water); p.rect(28, 9, 2, 3, INK); p.limb(31, 8, 35, 3, 1.2, 0.5, gold); for (const [x, y] of [[7, 24], [15, 28], [23, 24], [30, 29]]) dropAt(x, y + 3, 0.34, water); break;
    case 'u-tornadoes': for (const [cx, k] of [[9, 0.7], [27, 0.7], [18, 1]]) for (let i = 0; i < 7; i++) p.ball(cx + Math.sin(i * 1.2) * 1.5, 34 - i * 4.4 * k, (2 + i * 1.5) * k, 1.8 * k + 0.4, i % 2 ? leaf : cold); break;
    case 'u-sickles': for (const [x, y, a] of [[11, 11, 0.4], [25, 13, 2.5], [18, 25, 4.6]]) { curve(x, y, 10, a, a + 2.6, 4, cold[4]); curve(x, y, 10, a + 0.3, a + 2.3, 1.2, WHITE); } break;
    case 'u-eye': curve(18, 18, 17, 0, 6.28, 4, cold[2]); curve(18, 18, 15, 0.5, 3, 3, WHITE); curve(18, 18, 15, 3.7, 6.1, 3, WHITE); p.poly([[5, 18], [18, 10], [31, 18], [18, 26]], bone); p.ball(18, 18, 5.4, 5.4, leaf); p.ball(18, 18, 2.4, 2.4, [INK, INK]); break;
    default: p.copy(weapon('sword', 0), 0, 8);
  }
  return p.outline();
}

/** What `skillIcon` and the tips call something that is on a key. */
export const keyName = (id: SkillId): string => (isArt(id) ? `a-${id}` : NODE_OF[id as CoreSkill].id);

/** A skill of the tree by the name of its node, `u-` and an ultimate, or `a-` and an art. */
export function skillIcon(id: string): string {
  let url = cache.get(id);
  if (!url) cache.set(id, (url = (id.startsWith('a-') ? artIcon(id.slice(2) as ArtId) : draw(id)).canvas().toDataURL()));
  return url;
}

export const cssColour = (c: string, a: number) => `rgba(${hex(c).join(',')},${a})`;
