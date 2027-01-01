// The monsters that live in one land only. They keep their own colours wherever they are, and none shares an outline with another.
import { hash } from '../sim/noise';
import type { WildKind } from '../sim/types';
import type { Pose } from './foes';
import { hex, INK, pack, Pix, ramp, type Ramp } from './pix';

const WHITE = pack([255, 255, 255]);
const EYE = pack([255, 214, 96]);
const ANGER = pack([255, 92, 74]);
const DARK: Ramp = [INK, INK];
const TAU = Math.PI * 2;
const c = (s: string) => pack(hex(s));

export const WILD_FOOT: Record<WildKind, number> = {
  mole: 0.93, shield: 0.95, roller: 0.94, puppet: 0.95, angler: 0.92, puffer: 0.86, scorpion: 0.93, mirage: 0.95, bunny: 0.94, glass: 0.9,
  turtle: 0.93, fuse: 0.94, stalker: 0.96, maw: 0.93, hour: 0.95, dial: 0.95, claw: 0.96, tile: 0.94, hole: 0.72, saucer: 0.74,
};
/** The colour of their dust. */
export const WILD_DUST: Record<WildKind, number> = {
  mole: 0xa87850, shield: 0x8fc05a, roller: 0xd8a060, puppet: 0xe8c890, angler: 0x6ae0e8, puffer: 0xffd070, scorpion: 0xe0704a, mirage: 0xffe0b0, bunny: 0xf4f0ff, glass: 0xc8d8ff,
  turtle: 0xff7a30, fuse: 0xff5a4a, stalker: 0xb8b4c8, maw: 0x9a5ad0, hour: 0xffe0a0, dial: 0xe8b860, claw: 0xff8ad0, tile: 0xf4f4e8, hole: 0x8a6aff, saucer: 0x8affd8,
};

/** Two angry or calm eyes. */
function eyes(p: Pix, x: number, y: number, gap: number, r: number, pose: Pose, white = true) {
  for (const s of [0, 1]) {
    const at = x + s * gap;
    if (white) p.ball(at, y, r + 1.4, r + 1.4, [WHITE, WHITE]);
    p.ball(at + 0.6, y, r * 0.8, pose === 'wind' ? r * 0.5 : r, pose === 'move' || pose === 'odd' ? DARK : white ? [ANGER, ANGER] : [ANGER, EYE]);
    if (pose !== 'move') p.line(at - r - 1, y - r - 2 + (s ? 2 : 0), at + r + 1, y - r - 2 + (s ? 0 : 2), INK);
  }
}
const star = (p: Pix, x: number, y: number, r: number, turn: number, k: Ramp) =>
  p.poly(Array.from({ length: 10 }, (_, i): [number, number] => { const a = turn + (i / 10) * TAU; const d = i % 2 ? r * 0.45 : r; return [x + Math.cos(a) * d, y + Math.sin(a) * d]; }), k);

const DRAW: Record<WildKind, (pose: Pose, t: number) => Pix> = {
  /** A barrel of fur with shovels for hands and a helmet with a lamp. */
  mole(pose, t) {
    const p = new Pix(72, 66), foot = 61, cx = 34;
    const fur = ramp('#6e5148'), skin = ramp('#f0a89a'), tin = ramp('#e8b83c');
    const dig = pose === 'move' ? Math.sin(t) * 4 : pose === 'wind' ? 9 : -12;
    for (const s of [-1, 1]) p.ball(cx + s * 9, foot - 2, 6, 3, skin);
    p.ball(cx, foot - 20, 20, 20, fur, { bump: (x, y) => (hash(x >> 1, y >> 2, 4) - 0.5) * 0.2 });
    p.ball(cx + 3, foot - 14, 12, 12, ramp('#a88878'));
    p.limb(cx + 13, foot - 24, cx + 29, foot - 21, 6, 3, fur);
    p.ball(cx + 31, foot - 21, 4.6, 4.4, skin);
    for (const s of [-1, 1]) p.line(cx + 24, foot - 20, cx + 30, foot - 14 + s * 3, INK);
    for (const s of [-1, 1]) {
      const hx = cx + 4 + s * 17, hy = foot - 15 + dig * (s > 0 ? 1 : pose === 'move' ? -1 : 1);
      p.limb(cx + s * 13, foot - 20, hx, hy, 5, 5, fur);
      p.ball(hx, hy, 7.5, 6.5, skin);
      for (let i = -1; i <= 1; i++) p.limb(hx + i * 4 + 2, hy + 2, hx + i * 5 + 5, hy + 9, 2, 0.8, ramp('#fff0d8'));
    }
    p.ball(cx + 2, foot - 36, 15, 9, tin, { keep: (_, y) => y < foot - 32 });
    p.rect(cx - 15, foot - 33, 36, 3, tin[1]);
    p.ball(cx + 13, foot - 39, 4, 4, [EYE, WHITE]);
    p.ball(cx + 15, foot - 27, 3.6, 3.6, DARK);
    p.ball(cx + 7, foot - 27, 3.6, 3.6, DARK);
    p.rect(cx + 4, foot - 28, 15, 2, INK);
    return p.outline();
  },

  /** Mostly leaf-green iron: the shield is larger than whoever carries it. */
  shield(pose, t) {
    const p = new Pix(84, 96), foot = 91, cx = 34;
    const leaf = ramp('#6fa63e'), iron = ramp('#8a94a0'), wood = ramp('#8a5a38');
    const up = pose === 'wind' ? -9 : 0, out = pose === 'act' ? 10 : 0;
    for (const s of [-1, 1]) p.limb(cx + s * 6, foot - 20, cx + s * 7 + (pose === 'move' ? Math.sin(t) * 4 * s : s * 2), foot - 3, 5, 5, wood);
    p.ball(cx, foot - 34, 15, 18, leaf, { bump: (x, y) => (((x + y) >> 2) % 3 === 0 ? -0.15 : 0) });
    p.ball(cx + 1, foot - 57, 11, 10, iron);
    p.rect(cx + 1, foot - 59, 13, 4, INK);
    for (const x of [5, 10]) p.rect(cx + x, foot - 58, 2, 2, pose === 'move' ? EYE : ANGER);
    for (let i = 0; i < 4; i++) p.limb(cx - 2 - i * 2, foot - 65, cx - 14 - i * 4, foot - 72 + i * 6, 2.6, 0.8, ramp('#e0506a'));
    const sx = cx + 23 + out, sy = foot - 36 + up;
    p.limb(cx + 8, foot - 40, sx - 4, sy, 4, 4, wood);
    const edge: [number, number][] = [[sx - 7, sy - 32], [sx + 9, sy - 28], [sx + 14, sy], [sx + 7, sy + 24], [sx, sy + 34], [sx - 8, sy + 20], [sx - 12, sy - 4]];
    p.poly(edge, iron);
    p.poly(edge.map(([x, y]) => [sx + (x - sx) * 0.78, sy + (y - sy) * 0.84]), leaf, (x, y) => 0.7 - (x - sx) * 0.02 - (y - sy) * 0.006);
    p.line(sx + 1, sy - 26, sx, sy + 26, leaf[1]);
    for (let i = -2; i <= 2; i++) for (const s of [-1, 1]) p.line(sx, sy + i * 9, sx + s * 8, sy + i * 9 - 6, leaf[1]);
    p.ball(sx, sy - 2, 4.5, 5.5, ramp('#f0c850'));
    return p.outline();
  },

  /** A short log with legs. Curled up there are only year rings. */
  roller(pose, t) {
    const p = new Pix(74, 72), foot = 67, cx = 36;
    const bark = ramp('#a8683c'), cut = ramp('#f0c88a');
    const rough = (x: number, y: number) => (hash(x >> 2, y, 6) - 0.5) * 0.3;
    if (pose === 'act' || pose === 'odd') {
      const cy = foot - 26;
      p.ball(cx, cy, 27, 27, bark, { bump: (x, y) => ((Math.floor((Math.atan2(y - cy, x - cx) + t) * 5) & 1) ? -0.2 : 0.05) });
      p.ball(cx, cy, 20, 20, cut);
      for (const r of [0.8, 0.55, 0.28]) for (let a = 0; a < 6.3; a += 0.05) p.set(cx + Math.cos(a) * 20 * r, cy + Math.sin(a) * 20 * r, c('#b87a48'));
      const a = t * 1.5;
      for (const s of [-0.4, 0.4]) p.ball(cx + Math.cos(a + s) * 11, cy + Math.sin(a + s) * 11, 3, 3, [ANGER, ANGER]);
      for (let i = 0; i < 4; i++) { const b = a + 1.5 + i * 1.3; p.limb(cx + Math.cos(b) * 26, cy + Math.sin(b) * 26, cx + Math.cos(b + 0.25) * 32, cy + Math.sin(b + 0.25) * 32, 2, 0.8, ramp('#7ab84a')); }
      return p.outline();
    }
    const step = Math.sin(t) * 4, low = pose === 'wind' ? 6 : 0;
    for (const s of [-1, 1]) { p.limb(cx + s * 11, foot - 14, cx + s * 12 + step * s, foot - 3, 4, 3, bark); p.ball(cx + s * 12 + step * s + 2, foot - 2, 6, 3, ramp('#c04a3a')); }
    const top = foot - 42 + low;
    for (let y = top; y <= foot - 12; y++) { const r = 21 - ((y - top) / 30) * 1; for (let x = Math.ceil(-r); x <= r; x++) p.tone(cx + x, y, bark, 0.66 - (x / r) * 0.34 + rough(cx + x, y)); }
    p.ball(cx, top, 21, 8, cut);
    for (const r of [0.75, 0.45]) for (let a = 0; a < 6.3; a += 0.05) p.set(cx + Math.cos(a) * 21 * r, top + Math.sin(a) * 8 * r, c('#b87a48'));
    p.limb(cx - 6, top - 2, cx - 12, top - 15, 2.4, 1.2, bark);
    p.ball(cx - 15, top - 17, 6, 4, ramp('#7ab84a'));
    // A moustache that would suit a much older tree.
    for (const s of [-1, 1]) p.limb(cx + 5, top + 21, cx + 5 + s * 14, top + 18 + (pose === 'wind' ? -5 : 2), 4, 1, ramp('#fff0d8'));
    eyes(p, cx, top + 14, 11, 3, pose);
    return p.outline();
  },

  /** Held by threads that end in nothing. */
  puppet(pose, t) {
    const p = new Pix(88, 104), foot = 99, cx = 42;
    const wood = ramp('#e8c088'), red = ramp('#c83a4a'), blue = ramp('#3a5aa8');
    if (pose === 'odd') {
      // Nothing but pieces, and one eye that still looks.
      for (const [x, y, r] of [[-20, 4, 6], [20, 5, 5], [8, 3, 6]]) p.limb(cx + x - r, foot - y, cx + x + r, foot - y - 4, 3.6, 3.2, wood);
      p.poly([[cx - 14, foot - 4], [cx + 10, foot - 2], [cx + 6, foot - 16], [cx - 10, foot - 18]], red);
      p.ball(cx - 2 + Math.sin(t) * 1.5, foot - 22, 11, 10, wood);
      p.ball(cx + 3, foot - 23, 3.4, 3.4, [WHITE, WHITE]);
      p.ball(cx + 3 + Math.sin(t) * 1.5, foot - 23, 1.6, 1.6, DARK);
      p.line(cx - 8, foot - 25, cx - 4, foot - 21, INK); p.line(cx - 4, foot - 25, cx - 8, foot - 21, INK);
      p.poly([[cx - 12, foot - 30], [cx + 4, foot - 31], [cx + 12, foot - 42]], blue);
      return p.outline();
    }
    const jerk = Math.round(Math.sin(t) * 2) * 3;
    const hy = foot - 62 + (pose === 'wind' ? -3 : 0);
    const hands: [number, number][] = pose === 'wind' ? [[cx - 24, foot - 72], [cx + 20, foot - 74]] : pose === 'act' ? [[cx - 22, foot - 30], [cx + 34, foot - 42]] : [[cx - 22, foot - 46 + jerk], [cx + 22, foot - 46 - jerk]];
    for (const [x, y] of [...hands, [cx, hy - 10] as [number, number]]) for (let k = y; k > 0; k--) if (k % 4) p.set(x + Math.sin(k * 0.05) * 1, k, c('#d8d0e8'));
    for (const s of [-1, 1]) { const fx = cx + s * 8 + jerk * s * 0.8; p.limb(cx + s * 5, foot - 26, fx, foot - 15, 3, 2.6, wood); p.ball(fx, foot - 14, 3.2, 3.2, wood); p.limb(fx, foot - 14, fx + 1, foot - 3, 2.6, 2.6, wood); p.ball(fx + 3, foot - 2, 6, 3, blue); }
    p.poly([[cx - 11, foot - 48], [cx + 11, foot - 48], [cx + 14, foot - 22], [cx - 14, foot - 22]], red);
    for (let i = 0; i < 3; i++) p.ball(cx + 1, foot - 43 + i * 7, 1.8, 1.8, ramp('#f8d860'));
    hands.forEach(([x, y], i) => { const s = i ? 1 : -1; const ex = (cx + s * 11 + x) / 2 + s * 4, ey = (foot - 45 + y) / 2 + 3; p.limb(cx + s * 11, foot - 45, ex, ey, 3, 2.6, red); p.ball(ex, ey, 3, 3, wood); p.limb(ex, ey, x, y, 2.4, 2.4, wood); p.ball(x, y, 4, 4, wood); if (i) p.poly([[x - 1, y], [x + 4, y - 3], [x + 20, y - 15], [x + 6, y + 3]], ramp('#d8e0f0')); });
    p.ball(cx + 1, hy, 13, 13, wood);
    for (const s of [0, 1]) { p.ball(cx - 1 + s * 9, hy - 1, 3, 3.6, DARK); p.set(cx - 2 + s * 9, hy - 2, pose === 'move' ? WHITE : ANGER); }
    for (const s of [-4, 6]) p.line(cx + 2 + s, hy + 4, cx + 2 + s, hy + 13, c('#8a5a38'));
    p.rect(cx - 1, hy + 7 + (pose === 'act' ? 2 : 0), 7, 2, INK);
    for (const x of [-7, 11]) p.ball(cx + x, hy + 4, 2.4, 1.8, ramp('#f07a7a'));
    p.poly([[cx - 13, hy - 7], [cx + 13, hy - 9], [cx - 10 + jerk, hy - 30]], blue);
    p.ball(cx - 10 + jerk, hy - 30, 3.6, 3.6, ramp('#f8d860'));
    return p.outline();
  },

  /** A deep-sea face with feet, and a lamp on a rod. */
  angler(pose, t) {
    const p = new Pix(108, 88), foot = 81, cx = 46;
    const skin = ramp('#2f5a78'), belly = ramp('#7ab0b8'), glow = ramp('#8affea');
    const gape = pose === 'act' ? 13 : pose === 'wind' ? 2 : 6 + Math.sin(t) * 2;
    for (const s of [-1, 1]) { p.limb(cx + s * 9, foot - 9, cx + s * 11 + Math.sin(t) * 3 * s, foot - 2, 4, 3, skin); p.poly([[cx + s * 11 - 6, foot], [cx + s * 11 + 9, foot], [cx + s * 11, foot - 6]], belly); }
    p.poly([[cx - 22, foot - 27], [cx - 44, foot - 44 + Math.sin(t) * 4], [cx - 38, foot - 26], [cx - 44, foot - 10 - Math.sin(t) * 4]], skin);
    p.ball(cx, foot - 28, 28, 22, skin, { bump: (x, y) => (hash(x >> 2, y >> 2, 9) < 0.12 ? 0.2 : 0) });
    for (let i = 0; i < 5; i++) p.poly([[cx - 18 + i * 8, foot - 45], [cx - 21 + i * 7, foot - 58 - (i % 2) * 4], [cx - 10 + i * 8, foot - 47]], belly);
    p.ball(cx + 15, foot - 22, 17, 5 + gape, [INK, c('#601838')]);
    for (let i = 0; i < 6; i++) { const x = cx + 2 + i * 5; p.poly([[x - 2, foot - 27 - gape * 0.8], [x + 3, foot - 27 - gape * 0.8], [x, foot - 19 - gape * 0.3]], ramp('#fff8e0')); p.poly([[x - 2, foot - 17 + gape * 0.8], [x + 3, foot - 17 + gape * 0.8], [x + 1, foot - 25 + gape * 0.4]], ramp('#fff8e0')); }
    p.ball(cx + 10, foot - 40, 7, 7, [EYE, WHITE]);
    p.ball(cx + 12, foot - 40, 3, pose === 'wind' ? 1.6 : 4, DARK);
    p.limb(cx - 14, foot - 24, cx - 20, foot - 14 + Math.sin(t) * 3, 5, 2, belly);
    const lx = cx + (pose === 'act' ? 48 : pose === 'wind' ? 2 : 36), ly = foot - (pose === 'act' ? 34 : pose === 'wind' ? 76 : 62 + Math.sin(t) * 3);
    p.limb(cx + 2, foot - 48, (cx + lx) / 2, Math.min(ly, foot - 60) - 6, 2.4, 1.6, skin);
    p.limb((cx + lx) / 2, Math.min(ly, foot - 60) - 6, lx, ly, 1.6, 1, skin);
    p.ball(lx, ly + 3, 6, 6, glow); p.ball(lx - 1, ly + 1, 2.4, 2.4, [WHITE, WHITE]);
    return p.outline();
  },

  /** Small with a big temper. Full of air it is a ball of spikes. */
  puffer(pose, t) {
    const p = new Pix(92, 92), cx = 46, cy = 46;
    const back = ramp('#f0a830'), belly = ramp('#fff4d8'), fin = ramp('#e8603c');
    const full = pose === 'wind' || pose === 'odd';
    const r = full ? 29 : pose === 'act' ? 11 : 17;
    if (full || pose === 'move') for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU + 0.1; const l = full ? 12 : 4; p.poly([[cx + Math.cos(a - 0.12) * r, cy + Math.sin(a - 0.12) * r], [cx + Math.cos(a) * (r + l), cy + Math.sin(a) * (r + l)], [cx + Math.cos(a + 0.12) * r, cy + Math.sin(a + 0.12) * r]], fin); }
    p.poly([[cx - r + 2, cy], [cx - r - 11, cy - 9 + Math.sin(t) * 4], [cx - r - 8, cy], [cx - r - 11, cy + 9 + Math.sin(t) * 4]], fin);
    p.ball(cx, cy, r, r * (full ? 0.97 : 0.86), back, { bump: (x, y) => (hash(x >> 2, y >> 2, 3) < 0.16 ? -0.24 : 0) });
    p.ball(cx + 2, cy + r * 0.45, r * 0.82, r * 0.5, belly);
    p.limb(cx - 2, cy + 3, cx - 9, cy + 7 + Math.sin(t * 2) * 5, 4, 2, fin);
    const e = full ? 6 : pose === 'act' ? 3 : 4;
    for (const s of [0, 1]) { const x = cx + r * 0.1 + s * r * 0.62; p.ball(x, cy - r * 0.28, e + 1, e + 1, [WHITE, WHITE]); p.ball(x + 0.5, cy - r * 0.28, full ? 1.8 : e * 0.6, full ? 1.8 : e * 0.7, DARK); if (full) p.line(x - 6, cy - r * 0.28 - 9 + (s ? 4 : 0), x + 6, cy - r * 0.28 - 9 + (s ? 0 : 4), INK); }
    for (const s of [-1, 1]) if (full) p.ball(cx + r * 0.42 + s * 15, cy + 5, 5, 3.4, ramp('#ff8a7a'));
    p.ball(cx + r * 0.42, cy + r * 0.24, pose === 'act' ? 4 : 3, pose === 'act' ? 4 : 2.4, [INK, c('#a03048')]);
    return p.outline();
  },

  /** Low and wide, with a tail that arches over its own head. */
  scorpion(pose, t) {
    const p = new Pix(110, 92), foot = 86, cx = 54;
    const shell = ramp('#c8502e'), dark = ramp('#5a2838'), tip = ramp('#b8f05a');
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const l = Math.sin(t + i * 1.7 + (s > 0 ? 1 : 0)) * 4; const x = cx - 14 + i * 7; p.limb(x, foot - 13, x + s * 11 + l, foot - 20, 2, 1.8, dark); p.limb(x + s * 11 + l, foot - 20, x + s * 17 + l, foot - 1, 1.8, 1, dark); }
    const path: [number, number][] = pose === 'wind' ? [[-22, 16], [-34, 28], [-38, 46], [-30, 62], [-16, 70]] : pose === 'act' ? [[-22, 18], [-24, 40], [-8, 58], [16, 54], [36, 36]] : [[-22, 16], [-34, 32], [-30, 52], [-12, 62], [4 + Math.sin(t) * 3, 54]];
    let [ox, oy] = [cx - 14, foot - 14];
    path.forEach(([x, y], i) => { p.limb(ox, oy, cx + x, foot - y, 7 - i * 0.7, 6 - i * 0.7, shell); [ox, oy] = [cx + x, foot - y]; p.ball(ox, oy, 6.4 - i * 0.6, 6.4 - i * 0.6, shell); });
    p.ball(ox + 2, oy, 7, 6, tip);
    p.limb(ox + 5, oy + 2, ox + 12, oy + 11, 2.6, 0.7, tip);
    for (let i = 0; i < 4; i++) p.ball(cx - 16 + i * 9, foot - 14, 11, 9 - Math.abs(i - 1.5), shell);
    for (let i = 0; i < 4; i++) p.line(cx - 12 + i * 9, foot - 21, cx - 10 + i * 9, foot - 9, shell[0]);
    for (const s of [0, 1]) { const o = pose === 'act' ? 4 : 0; p.limb(cx + 16, foot - 13 - s * 4, cx + 30 + o, foot - 12 - s * 13, 3.4, 3, shell); p.ball(cx + 37 + o, foot - 13 - s * 15, 8, 6, shell); p.poly([[cx + 36 + o, foot - 14 - s * 15], [cx + 48 + o, foot - 19 - s * 15], [cx + 48 + o, foot - 9 - s * 15]], DARK); }
    for (const x of [14, 21]) { p.ball(cx + x, foot - 20, 3, 3, DARK); p.ball(cx + x, foot - 20, 1.8, 1.8, pose === 'move' ? [EYE, EYE] : [ANGER, ANGER]); }
    return p.outline();
  },

  /** Wrapped in a cloth that the wind takes apart from below. */
  mirage(pose, t) {
    const p = new Pix(84, 100), foot = 95, cx = 40;
    const cloth = ramp('#f0d8a8'), sash = ramp('#3aa0a8'), steel = ramp('#e8f0ff');
    for (let y = foot - 56; y < foot; y++) {
      const k = (y - foot + 56) / 56;
      const wide = 8 + k * 16 - Math.max(0, k - 0.75) * 46;
      const off = Math.sin(k * 7 + t) * k * 5;
      for (let x = Math.ceil(-wide); x <= wide; x++) if (k < 0.72 || hash(x + 50, y >> 1, 6) > (k - 0.72) * 3) p.tone(cx + x + off, y, cloth, 0.7 - (x / wide) * 0.3 + Math.sin(x * 0.7 + k * 4) * 0.12);
    }
    p.rect(cx - 11 + Math.sin(3.4 + t) * 2, foot - 32, 23, 5, sash[3]);
    for (let i = 0; i < 9; i++) p.ball(cx - 13 - i * 2.4, foot - 30 + i + Math.sin(t + i * 0.7) * 3, 3, 2.4, sash);
    const hy = foot - 64;
    p.ball(cx, hy, 13, 12, cloth);
    p.ball(cx, hy - 6, 14, 8, sash);
    p.ball(cx + 2, hy - 11, 4, 4, ramp('#ff9a5a'));
    p.rect(cx - 5, hy - 1, 18, 7, c('#4a2c2c'));
    for (const x of [1, 8]) p.rect(cx + x, hy + 1, 3, pose === 'wind' ? 2 : 3, pose === 'move' ? EYE : ANGER);
    const blades: [number, number, number, number][] = pose === 'wind' ? [[cx + 14, foot - 50, cx + 2, foot - 84], [cx - 12, foot - 50, cx - 30, foot - 80]] : pose === 'act' ? [[cx + 16, foot - 42, cx + 40, foot - 46], [cx + 12, foot - 34, cx + 38, foot - 30]] : [[cx + 15, foot - 38, cx + 27, foot - 18], [cx - 14, foot - 38, cx - 26, foot - 18]];
    for (const [x0, y0, x1, y1] of blades) { const mx = (x0 + x1) / 2 + (y1 - y0) * 0.2, my = (y0 + y1) / 2 - (x1 - x0) * 0.2; p.limb(x0, y0, mx, my, 2.2, 3, steel); p.limb(mx, my, x1, y1, 3, 0.6, steel); p.ball(x0, y0, 3.6, 3.6, c2('#8a5a40')); }
    return p.outline();
  },

  /** All legs and ears. */
  bunny(pose, t) {
    const p = new Pix(72, 116), foot = 110, cx = 34;
    const fur = ramp('#e8e4ff'), pink = ramp('#ffb0c8'), moon = ramp('#ffe89a');
    const low = pose === 'wind' ? 14 : pose === 'act' ? -6 : Math.abs(Math.sin(t)) * 3;
    for (const s of [-1, 1]) { const kx = cx + s * (pose === 'wind' ? 19 : 12), ky = foot - 20 + low * 0.5; p.limb(cx + s * 6, foot - 30 + low, kx, ky, 7, 5, fur); p.limb(kx, ky, cx + s * 8, foot - 4, 5, 3.4, fur); p.ball(cx + s * 8 + 5, foot - 3, 10, 3.6, fur); }
    p.ball(cx, foot - 38 + low, 13, 14, fur);
    p.ball(cx + 3, foot - 36 + low, 8, 9, moon);
    p.ball(cx - 13, foot - 32 + low, 5.5, 5.5, [WHITE, WHITE]);
    for (const s of [-1, 1]) p.limb(cx + s * 9, foot - 42 + low, cx + s * (pose === 'act' ? 20 : 9) + 5, foot - (pose === 'act' ? 52 : 32) + low, 3.4, 3, fur);
    const hy = foot - 60 + low;
    for (const s of [-1, 1]) { const b = pose === 'wind' ? 14 : pose === 'act' ? -3 : 2 + Math.sin(t + s) * 3; p.limb(cx + s * 5, hy - 8, cx + s * (8 + b * 0.5), hy - 24, 4.4, 5, fur); p.limb(cx + s * (8 + b * 0.5), hy - 24, cx + s * (9 + b * 1.4) - 2, hy - 38 + b * 0.9, 5, 1.6, fur); p.limb(cx + s * 6, hy - 12, cx + s * (8 + b * 0.5), hy - 25, 1.8, 2.2, pink); }
    p.ball(cx + 1, hy, 13, 11.5, fur);
    eyes(p, cx + 1, hy - 2, 9, 2.6, pose, false);
    p.ball(cx + 7, hy + 3, 2, 1.6, pink);
    p.rect(cx + 5, hy + 7, 4, 4, WHITE); p.line(cx + 7, hy + 7, cx + 7, hy + 10, INK);
    return p.outline();
  },

  /** A mirror in a silver frame, on a stand with claws. */
  glass(pose, t) {
    const p = new Pix(76, 104), cx = 38, cy = 42, foot = 94;
    const silver = ramp('#a8a8d8'), pane = ramp('#9adcf4'), gem = ramp('#ff6ab0');
    p.limb(cx, cy + 30, cx, foot - 10, 4, 3, silver);
    for (const s of [-1, 0, 1]) { p.limb(cx, foot - 12, cx + s * 15, foot - 5, 3.4, 2.6, silver); p.limb(cx + s * 15, foot - 5, cx + s * 18, foot, 2.4, 0.9, silver); }
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + t * 0.05; p.ball(cx + Math.cos(a) * 24, cy + Math.sin(a) * 31, 4, 4, silver); }
    p.ball(cx, cy, 24, 31, silver);
    const crack = pose === 'act';
    p.ball(cx, cy, 19, 26, pane, { bump: (x, y) => (((x + y + Math.round(t * 6)) % 22 + 22) % 22 < 5 ? 0.3 : 0) + (pose === 'wind' ? 0.3 : 0), dither: 0.2 });
    // Whoever is inside does not look like anybody outside.
    p.ball(cx, cy + 4, 10, 12, [INK, c('#2c2a5a')]);
    for (const s of [-1, 1]) { p.ball(cx + s * 4.5, cy + 1, 3, pose === 'wind' ? 2 : 4, pose === 'move' ? [WHITE, WHITE] : [ANGER, ANGER]); }
    for (let i = -3; i <= 3; i++) p.rect(cx + i * 2, cy + 10 + Math.abs(i % 2) * 2, 2, 2, WHITE);
    if (crack) { p.line(cx - 10, cy - 20, cx - 2, cy - 8, WHITE); p.line(cx - 2, cy - 8, cx - 12, cy + 2, WHITE); p.line(cx + 14, cy + 14, cx + 4, cy + 20, WHITE); }
    p.ball(cx, cy - 34, 6, 6, gem);
    for (const s of [-1, 1]) p.limb(cx + s * 7, cy - 33, cx + s * 17, cy - 38 + Math.sin(t) * 1.5, 3, 1, silver);
    return p.outline();
  },

  /** Carries a small volcano. Shut, it is nothing else. */
  turtle(pose, t) {
    const p = new Pix(112, 88), foot = 82, cx = 52;
    const rock = ramp('#5a4a58'), lava = ramp('#ff7a2a'), skin = ramp('#c89a58');
    const shut = pose === 'odd';
    if (!shut) {
      for (const s of [-1, 1]) for (const k of [0, 1]) { const x = cx + s * 18 + k * 5; p.limb(x, foot - 12, x + Math.sin(t + k * 2) * 3, foot - 3, 6, 6, skin); }
      const hx = cx + (pose === 'wind' ? 32 : 42), hy = foot - (pose === 'wind' ? 14 : 24);
      p.limb(cx + 24, foot - 16, hx, hy, 7, 6.5, skin);
      p.ball(hx + 3, hy - 2, 10, 8.5, skin);
      p.ball(hx + 5, hy - 5, 3, 3, pose === 'move' ? [INK, INK] : [ANGER, ANGER]);
      p.line(hx, hy - 9, hx + 9, hy - 7, INK);
      p.line(hx + 4, hy + 2, hx + 12, hy, INK);
      p.limb(cx - 28, foot - 12, cx - 40, foot - 7, 4, 1, skin);
    } else for (const s of [-1, 1]) p.ball(cx + s * 24, foot - 5, 5, 4, skin);
    const crack = (x: number, y: number) => (Math.abs(((x * 3 + Math.round(Math.sin(y * 0.4) * 5)) % 29) - 14) < 2 ? 0.55 : 0);
    p.ball(cx, foot - 12, 34, 28, rock, { keep: (_, y) => y < foot - 7, bump: (x, y) => (hash(x >> 2, y >> 2, 8) - 0.5) * 0.2 });
    for (let y = foot - 36; y < foot - 9; y++) for (let x = cx - 32; x <= cx + 32; x++) if (p.get(x, y) && crack(x - cx + 60, y) > 0) p.tone(x, y, lava, 0.6 + Math.sin(t + y * 0.2) * 0.25);
    p.poly([[cx - 19, foot - 33], [cx - 9, foot - 56], [cx + 9, foot - 56], [cx + 19, foot - 33]], rock);
    p.ball(cx, foot - 56, 9.5, 3.4, lava);
    const spout = pose === 'act' || pose === 'odd' ? 18 : pose === 'wind' ? 9 : 3;
    for (let i = 0; i < 6; i++) p.ball(cx + Math.sin(t * 2 + i * 2) * (2 + i), foot - 58 - i * spout * 0.18, 4.6 - i * 0.6, 4.6 - i * 0.6, lava);
    p.rect(cx - 33, foot - 10, 67, 4, rock[1]);
    return p.outline();
  },

  /** A firecracker with sneakers, delighted by what is about to happen. */
  fuse(pose, t) {
    const p = new Pix(64, 86), foot = 81, cx = 30;
    const red = ramp('#e03a3a'), gold = ramp('#ffc83c'), shoe = ramp('#f4f4ff');
    const lit = pose !== 'move', run = lit ? 9 : 5;
    for (const s of [-1, 1]) { const k = Math.sin(t) * run * s; p.limb(cx + s * 5, foot - 18, cx + s * 5 + k, foot - 5 - Math.max(0, k) * 0.4, 2.6, 2.4, DARK); p.ball(cx + s * 5 + k + 3, foot - 3 - Math.max(0, k) * 0.4, 7, 3.6, shoe); }
    for (let y = foot - 56; y < foot - 14; y++) for (let x = -13; x <= 13; x++) p.tone(cx + x, y, red, 0.7 - (x / 13) * 0.34 + (lit ? Math.sin(t * 3) * 0.16 : 0));
    for (const y of [foot - 56, foot - 20]) p.rect(cx - 14, y, 29, 5, gold[3]);
    p.ball(cx, foot - 56, 13.5, 4, gold);
    p.poly([[cx - 6, foot - 24], [cx + 8, foot - 24], [cx + 1, foot - 32]], gold);
    for (const s of [-1, 1]) { const y = lit ? foot - 58 : foot - 32 + Math.sin(t) * 3 * s; p.limb(cx + s * 13, foot - 40, cx + s * 21, y, 2.2, 2, DARK); p.ball(cx + s * 21, y, 4, 4, shoe); }
    eyes(p, cx - 2, foot - 44, 10, 3.4, 'move');
    p.ball(cx + 3, foot - 35, lit ? 7 : 4, lit ? 4 : 2, [INK, c('#802030')]);
    p.rect(cx - 1, foot - 38, 9, 2, WHITE);
    p.limb(cx, foot - 59, cx + 7, foot - 68, 1.6, 1.4, c2('#c8b090'));
    p.limb(cx + 7, foot - 68, cx + 3, foot - 74, 1.4, 1.2, c2('#c8b090'));
    if (lit) { star(p, cx + 3, foot - 75, 10, t, gold); star(p, cx + 3, foot - 75, 5, -t, [WHITE, WHITE]); }
    return p.outline();
  },

  /** A lady of stone who covers her eyes, until nobody looks. */
  stalker(pose) {
    const p = new Pix(76, 108), foot = 103, cx = 38;
    const stone = ramp('#a8a4b8'), moss = ramp('#5a8a6a');
    const rough = (x: number, y: number) => (hash(x >> 1, y >> 2, 7) - 0.5) * 0.18 + (hash(x, y, 12) < 0.02 ? -0.4 : 0);
    for (let y = foot - 54; y <= foot; y++) { const k = (y - foot + 54) / 54; const wide = 11 + k * 12; for (let x = Math.ceil(-wide); x <= wide; x++) p.tone(cx + x, y, stone, 0.7 - (x / wide) * 0.3 + Math.sin(x * 0.9) * 0.13 + rough(cx + x, y)); }
    for (let x = -22; x <= 22; x += 4) p.ball(cx + x, foot - 1, 3.4, 2.4 + hash(x, 1, 3) * 3, moss);
    const wild = pose === 'act' || pose === 'wind';
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.36 + (wild ? -0.25 : 0.25); p.limb(cx + s * 9, foot - 52, cx + s * (9 + Math.cos(a) * (wild ? 27 : 21)), foot - 52 + Math.sin(a) * 27, 3.6, 1.6, stone, rough); }
    p.ball(cx, foot - 52, 12, 11, stone, { bump: rough });
    const hy = foot - 74;
    p.ball(cx, hy, 13, 14, stone, { bump: rough });
    p.ball(cx, hy - 8, 15, 9, stone, { bump: (x) => Math.sin(x * 1.3) * 0.16 });
    if (wild) {
      for (const s of [-1, 1]) { p.ball(cx + s * 5 + 1, hy, 4, 4.6, DARK); p.ball(cx + s * 5 + 1, hy, 1.8, 2, [ANGER, WHITE]); }
      p.ball(cx + 1, hy + 9, 6, 5, [INK, c('#501828')]);
      for (let x = -4; x <= 5; x += 3) { p.rect(cx + x, hy + 5, 2, 3, WHITE); p.rect(cx + x, hy + 11, 2, 2, WHITE); }
      for (const s of [-1, 1]) { const y = pose === 'wind' ? foot - 88 : foot - 58; p.limb(cx + s * 11, foot - 56, cx + s * 20, y, 4, 3.2, stone, rough); for (const d of [-3, 0, 3]) p.limb(cx + s * 20 + d, y, cx + s * 20 + d * 1.8 + 3, y - (pose === 'wind' ? 9 : -9), 1.6, 0.6, stone); }
    } else for (const s of [-1, 1]) { p.limb(cx + s * 11, foot - 56, cx + s * 14, hy + 8, 4, 3.4, stone, rough); p.limb(cx + s * 14, hy + 8, cx + s * 4 + 1, hy + 1, 3.4, 4, stone, rough); for (let i = 0; i < 3; i++) p.line(cx + s * 4 - 2 + i * 3, hy - 4, cx + s * 4 - 2 + i * 3, hy + 2, stone[1]); }
    return p.outline();
  },

  /** Hardly anything but a mouth. */
  maw(pose, t) {
    const p = new Pix(104, 92), foot = 86, cx = 48;
    const skin = ramp('#6a3aa0'), gum = ramp('#e0508a'), tooth = ramp('#fff4dc');
    const wide = pose === 'odd' || pose === 'act' ? 27 : pose === 'wind' ? 20 : 9 + Math.sin(t) * 2;
    for (const s of [-1, 1]) { p.limb(cx + s * 16, foot - 10, cx + s * 18 + Math.sin(t) * 3 * s, foot - 3, 7, 6, skin); for (const d of [-4, 1, 6]) p.ball(cx + s * 18 + d, foot - 1, 2.4, 2, tooth); }
    p.ball(cx, foot - 38, 36, 33, skin, { bump: (x, y) => (hash(x >> 2, y >> 2, 5) < 0.1 ? 0.2 : 0) });
    for (let i = 0; i < 5; i++) p.limb(cx - 30 + i * 9, foot - 62 - (i % 3) * 4, cx - 36 + i * 9, foot - 72 - (i % 3) * 6 + Math.sin(t + i) * 2, 3, 0.8, gum);
    const mx = cx + 8, my = foot - 32;
    p.ball(mx, my, 28, wide + 4, gum);
    p.ball(mx, my, 25, wide, [INK, c('#300818'), c('#500c30')]);
    if (pose === 'odd') for (let i = 0; i < 26; i++) { const a = i * 0.7 - t * 2, d = 1 - ((i / 26 + t / TAU) % 1); p.set(mx + Math.cos(a) * 24 * d, my + Math.sin(a) * wide * d, c('#d8a0ff')); p.set(mx + Math.cos(a) * 24 * d + 1, my + Math.sin(a) * wide * d, c('#8a50d0')); }
    else p.limb(mx - 6, my + wide * 0.6, mx + 14, my + wide * 0.5 + Math.sin(t) * 2, 6, 3, gum);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; p.poly([[mx + Math.cos(a - 0.17) * 26, my + Math.sin(a - 0.17) * (wide + 1)], [mx + Math.cos(a) * 18, my + Math.sin(a) * wide * 0.62], [mx + Math.cos(a + 0.17) * 26, my + Math.sin(a + 0.17) * (wide + 1)]], tooth); }
    for (const [x, y, r] of [[-16, 62, 5], [-3, 68, 6.5], [13, 66, 4.6]]) { p.ball(cx + x, foot - y, r, r, [WHITE, WHITE]); p.ball(cx + x + 1, foot - y, r * 0.5, r * 0.6, pose === 'move' ? DARK : [ANGER, ANGER]); }
    return p.outline();
  },

  /** Two hats, two beards, and sand that runs between them. */
  hour(pose, t) {
    const p = new Pix(94, 104), foot = 98, cx = 40;
    const wood = ramp('#8a4a30'), sand = ramp('#ffd070'), steel = ramp('#dce8ff');
    const lean = pose === 'act' ? 7 : pose === 'wind' ? -4 : 0;
    for (const s of [-1, 1]) { const k = pose === 'move' ? Math.sin(t) * 5 * s : s * 6; p.limb(cx + s * 7, foot - 14, cx + s * 7 + k, foot - 3, 3.6, 3, wood); p.ball(cx + s * 7 + k + 2, foot - 2, 6, 3, DARK); }
    p.rect(cx - 18, foot - 18, 37, 6, wood[3]); p.rect(cx - 18, foot - 18, 37, 2, wood[5]);
    const glass = (x: number, y: number) => 0.62 - (x - cx) * 0.012 + (y % 9 === 0 ? 0.06 : 0);
    const flip = (t / TAU) % 1;
    for (let y = 0; y < 52; y++) {
      const k = Math.abs(y - 26) / 26, w = 3 + k ** 0.7 * 13;
      const off = lean * (y / 52);
      for (let x = Math.ceil(-w); x <= w; x++) { const full = y > 26 ? y < 27 + 24 * (0.3 + flip * 0.6) : y < 24 * (0.9 - flip * 0.6); if (full && Math.abs(x) < w - 2) p.tone(cx + x + off, foot - 19 - y, sand, glass(cx + x, y)); else p.tone(cx + x + off, foot - 19 - y, ramp('#b8dce8'), glass(cx + x, y) + 0.2); }
    }
    const top = foot - 74;
    p.rect(cx - 18 + lean, top, 37, 6, wood[3]); p.rect(cx - 18 + lean, top, 37, 2, wood[5]);
    p.poly([[cx - 26 + lean, top], [cx + 28 + lean, top], [cx + 2 + lean, top - 17]], ramp('#c8a058'));
    for (const x of [-2, 8]) { p.ball(cx + lean + x, foot - 58, 3, 3.4, DARK); p.set(cx + lean + x, foot - 59, pose === 'move' ? WHITE : ANGER); p.rect(cx + lean + x - 3, foot - 64 + (x > 0 ? 0 : 1), 6, 2, WHITE); }
    const [hx, hy, bx, by] = pose === 'wind' ? [cx - 18, foot - 40, cx - 36, foot - 60] : pose === 'act' ? [cx + 26, foot - 42, cx + 50, foot - 44] : [cx + 19, foot - 36, cx + 32, foot - 64];
    p.limb(cx + lean * 0.5 + 5, foot - 44, hx, hy, 3.6, 3.2, wood);
    p.limb(hx, hy, bx, by, 2.4, 0.9, steel);
    p.ball(hx, hy, 4, 4, sand);
    if (pose === 'act') for (let i = 0; i < 20; i++) p.set(cx + 48 - i * 2.6, foot - 50 - Math.sin(i * 0.17) * 9, WHITE);
    return p.outline();
  },

  /** A grandfather clock on lion feet. */
  dial(pose, t) {
    const p = new Pix(76, 130), foot = 124, cx = 38;
    const wood = ramp('#7a3c34'), brass = ramp('#f0b84a'), face = ramp('#fff4dc', 0.6);
    for (const s of [-1, 1]) { p.ball(cx + s * 17, foot - 4, 7, 5, brass); for (const d of [-3, 0, 3]) p.set(cx + s * 17 + d, foot - 1, INK); }
    p.poly([[cx - 20, foot - 72], [cx + 20, foot - 72], [cx + 23, foot - 6], [cx - 23, foot - 6]], wood, (x, y) => 0.66 - (x - cx) * 0.008 + (x % 11 === 0 ? -0.16 : 0) + (hash(x, y >> 3, 2) - 0.5) * 0.1);
    p.rect(cx - 12, foot - 62, 25, 48, c('#2a1a2c'));
    const swing = Math.sin(t) * (pose === 'move' ? 7 : 10);
    p.line(cx, foot - 62, cx + swing, foot - 26, brass[4]);
    p.ball(cx + swing, foot - 24, 6, 6, brass);
    p.ball(cx, foot - 88, 25, 25, wood);
    p.ball(cx, foot - 88, 21, 21, brass);
    p.ball(cx, foot - 88, 18, 18, face);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; p.rect(cx + Math.cos(a) * 15 - 1, foot - 88 + Math.sin(a) * 15 - 1, 2, 2, wood[1]); }
    for (const s of [-1, 1]) p.ball(cx + s * 6, foot - 92, 2.6, pose === 'wind' ? 1.6 : 3.6, pose === 'move' ? DARK : [ANGER, ANGER]);
    // Its moustache tells the time.
    const a = pose === 'act' ? t : pose === 'wind' ? -Math.PI / 2 : 0.2 + Math.sin(t) * 0.1;
    p.limb(cx, foot - 85, cx + Math.cos(a) * 15, foot - 85 + Math.sin(a) * 15, 2, 0.8, wood);
    p.limb(cx, foot - 85, cx - Math.cos(a) * 10, foot - 85 - (pose === 'move' ? -2 : Math.sin(a) * 10), 2, 0.8, wood);
    p.ball(cx, foot - 85, 2.4, 2.4, brass);
    for (const s of [-1, 1]) { p.ball(cx + s * 13, foot - 112 + (pose === 'act' ? Math.sin(t * 3 + s) * 2 : 0), 7, 6, brass); p.limb(cx + s * 22, foot - 62, cx + s * 30, foot - (pose === 'wind' ? 78 : 46), 3, 2.6, wood); }
    p.ball(cx, foot - 113, 3, 3, wood);
    return p.outline();
  },

  /** The claw of a prize machine that has had enough. */
  claw(pose, t) {
    const p = new Pix(84, 116), foot = 111, cx = 42;
    const pink = ramp('#ff6ab8'), steel = ramp('#c8d0e8'), bulb = ramp('#ffe060');
    const open = pose === 'act' ? 4 : pose === 'wind' ? 27 : 19 + Math.sin(t) * 2;
    for (let y = 0; y < foot - 74; y++) p.rect(cx - 1 + (y % 6 < 3 ? 1 : 0), y, 3, 1, steel[y % 6 < 3 ? 4 : 2]);
    for (const s of [-1, 0, 1]) { const ex = cx + s * open + (s === 0 ? 2 : 0), ey = foot - 24; p.limb(cx + s * 8, foot - 46, ex, ey - 2, 4, 3.4, steel); p.ball(ex, ey - 2, 4, 4, steel); p.limb(ex, ey - 2, cx + s * open * 0.45, foot - 3, 3.4, 1, steel); }
    p.ball(cx, foot - 58, 25, 18, pink);
    p.rect(cx - 24, foot - 52, 49, 5, pink[1]);
    for (let i = -3; i <= 3; i++) p.ball(cx + i * 7, foot - 49.5, 2.2, 2.2, (i + Math.round(t)) % 2 ? bulb : [WHITE, bulb[5]]);
    eyes(p, cx - 5, foot - 62, 14, 4.4, pose);
    p.ball(cx, foot - 76, 8, 4, steel);
    for (const s of [-1, 1]) star(p, cx + s * 20, foot - 72, 6, t * s, bulb);
    return p.outline();
  },

  /** Heavy, white, and written on. Lies on its face afterwards. */
  tile(pose, t) {
    const p = new Pix(84, 92), foot = 86, cx = 40;
    const ivory = ramp('#fbf6e4', 0.7), green = ramp('#2f9a5a'), red = c('#d83a3a');
    if (pose === 'odd') {
      p.poly([[cx - 36, foot - 12], [cx + 24, foot - 14], [cx + 38, foot - 3], [cx - 24, foot - 1]], ivory);
      p.poly([[cx - 36, foot - 20], [cx + 24, foot - 22], [cx + 38, foot - 11], [cx - 24, foot - 9]], green);
      for (const s of [-1, 1]) p.limb(cx + s * 22, foot - 12, cx + s * 32, foot - 20 + Math.sin(t) * 3 * s, 2.4, 2, DARK);
      for (let i = 0; i < 3; i++) star(p, cx + Math.cos(t + i * 2.1) * 20, foot - 34 + Math.sin(t + i * 2.1) * 5, 5, t, ramp('#ffe060'));
      return p.outline();
    }
    const lean = pose === 'act' ? 16 : pose === 'wind' ? -9 : Math.sin(t) * 3;
    for (const s of [-1, 1]) { p.limb(cx + s * 10, foot - 10, cx + s * 11 + Math.sin(t) * 3 * s, foot - 2, 3, 3, DARK); p.ball(cx + s * 11 + 2, foot - 1, 6, 2.6, DARK); }
    const h = 64, top = foot - 8 - h;
    p.poly([[cx - 29 + lean, top + 3], [cx - 20 + lean, top - 2], [cx - 16, foot - 9], [cx - 25, foot - 7]], green);
    p.poly([[cx - 22 + lean, top], [cx + 24 + lean, top], [cx + 24, foot - 8], [cx - 22, foot - 8]], ivory, (x, y) => 0.84 - (x - cx + 22) * 0.004 - (y - top) * 0.003);
    const at = (y: number) => cx + 1 + lean * (1 - (y - top) / h);
    // The sign for the middle, which is also its nose.
    for (let i = 0; i < 3; i++) { p.rect(at(top + 14) - 9 + i, top + 14, 1, 12, red); p.rect(at(top + 14) + 7 + i, top + 14, 1, 12, red); p.rect(at(top + 14) - 9, top + 14 + i, 19, 1, red); p.rect(at(top + 14) - 9, top + 24 + i, 19, 1, red); }
    p.rect(at(top + 20) - 1, top + 6, 3, 30, red);
    for (const s of [-1, 1]) { const x = at(top + 40) + s * 10; p.ball(x, top + 42, 4, pose === 'wind' ? 2 : 4.6, DARK); p.rect(x - 1, top + 40, 2, 2, pose === 'move' ? WHITE : ANGER); }
    p.ball(at(top + 52), top + 52, 7, pose === 'move' ? 2 : 4, [INK, c('#902838')]);
    for (const s of [-1, 1]) p.limb(cx + 1 + s * 23 + lean * 0.5, foot - 38, cx + 1 + s * 31 + lean * 0.6, foot - (pose === 'wind' ? 56 : 24), 2.4, 2, DARK);
    return p.outline();
  },

  /** A piece of nothing with a ring of light around it. */
  hole(pose, t) {
    const p = new Pix(108, 92), cx = 54, cy = 42;
    const light = ramp('#8a6aff'), gold = ramp('#ffd890');
    const r = pose === 'act' || pose === 'odd' ? 24 : pose === 'wind' ? 13 : 18;
    const ring = (half: 1 | -1) => { for (let a = 0; a < Math.PI; a += 0.012) for (let k = 0; k < 9; k++) { const d = r + 9 + k * 1.9; const n = a * half; const s = Math.sin(a * 9 * half + t * 2 + k * 0.6); if (s > -0.25 + k * 0.05) p.set(cx + Math.cos(n) * d * 1.16, cy + Math.sin(n) * d * 0.34 + Math.cos(n) * 7, k < 3 ? gold[5 - k] : light[5 - Math.min(4, k - 3)]); } };
    ring(-1);
    p.ball(cx, cy, r + 3, r + 3, [light[2], gold[4]]);
    p.ball(cx, cy, r, r, DARK, { dither: 0 });
    for (let i = 0; i < 16; i++) { const a = i * 1.1 + t, d = r * (0.3 + ((i * 7) % 10) / 15); p.set(cx + Math.cos(a) * d, cy + Math.sin(a) * d, c('#4a3a90')); }
    for (const s of [-1, 1]) { const x = cx + s * r * 0.36 + 2; p.ball(x, cy - 3, r * 0.2, pose === 'wind' ? r * 0.1 : r * 0.3, pose === 'move' ? [WHITE, WHITE] : [EYE, ANGER]); }
    for (let i = -5; i <= 5; i++) p.set(cx + 2 + i, cy + r * 0.45 + (pose === 'move' ? -Math.cos(i * 0.3) * 2 : Math.abs(i % 4) - 1), WHITE);
    ring(1);
    return p.outline(0.6);
  },

  /** Somebody small in a glass dome, who has lost the way for quite a while. */
  saucer(pose, t) {
    const p = new Pix(108, 86), cx = 54, cy = 42;
    const hull = ramp('#a8b4d8'), glow = ramp('#6affc8'), green = ramp('#8ad860');
    const tilt = pose === 'act' ? 4 : pose === 'wind' ? -4 : Math.sin(t) * 2;
    if (pose !== 'move') p.poly([[cx - 10, cy + 9], [cx + 10, cy + 9], [cx + 22, cy + 36], [cx - 22, cy + 36]], [c('#3ac8a0'), c('#8affe0')], (_, y) => 1 - (y - cy) / 40);
    p.ball(cx + tilt, cy - 10, 18, 19, ramp('#c8f4ff'), { keep: (_, y) => y < cy - 2 });
    p.ball(cx + tilt, cy - 7, 9, 10, green);
    for (const s of [-1, 1]) { p.ball(cx + tilt + 1 + s * 4, cy - 9, 3.4, 4.6, DARK); p.set(cx + tilt + s * 4, cy - 11, pose === 'move' ? WHITE : ANGER); p.limb(cx + tilt + s * 4, cy - 15, cx + tilt + s * 7, cy - 22, 1, 1, green); p.ball(cx + tilt + s * 7, cy - 22, 2, 2, ramp('#ffe060')); }
    p.ball(cx + tilt - 9, cy - 20, 3, 3, [WHITE, WHITE]);
    p.ball(cx, cy, 42, 11, hull);
    p.ball(cx, cy - 2, 33, 6, hull, { lift: 0.14 });
    p.ball(cx, cy + 6, 20, 7, glow, { keep: (_, y) => y > cy + 5 });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI; p.ball(cx - Math.cos(a) * 36, cy + 2 + Math.sin(a) * 5, 2.8, 2.6, (i + Math.round((t / TAU) * 4)) % 2 ? ramp('#ff6ab0') : ramp('#ffe060')); }
    return p.outline();
  },
};
function c2(s: string): Ramp { return ramp(s); }

export const wild = (kind: WildKind, pose: Pose, t: number): Pix => DRAW[kind](pose, t);
