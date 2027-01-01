// Things that only exist in a fight: what falls from the sky, obstacles, mines, boss shots and a boss's helpers.
import { BOSSES } from '../data/bosses';
import { hash } from '../sim/noise';
import type { BlockKind, BossId, SkyKind } from '../sim/types';
import { rock } from './nature';
import { hex, INK, mixRGB, pack, Pix, ramp, unpack, type Ramp } from './pix';

const WHITE = pack([255, 255, 255]);
const TAU = Math.PI * 2;
const css = (c: number) => '#' + c.toString(16).padStart(6, '0');
const rough = (seed: number, k = 0.3) => (x: number, y: number) => (hash(x >> 1, y >> 1, seed) - 0.5) * k;

export const FALLING: SkyKind[] = ['slime', 'petal', 'rock', 'root', 'sand', 'fire', 'anvil', 'web', 'ice', 'mallet', 'star', 'blood', 'arrow', 'spear', 'water', 'sword', 'berg'];
/** These stay stuck in the ground for a moment. */
export const STUCK = new Set<SkyKind>(['rock', 'root', 'anvil', 'ice', 'mallet', 'arrow', 'spear', 'web', 'sword', 'berg']);
export const SKY_COLOUR: Record<SkyKind, number> = {
  slime: 0x6ad8c8, petal: 0xff8ab0, rock: 0xc8b8a8, root: 0xc0a068, sand: 0xf0c078, fire: 0xff9a40, light: 0xffe9a0, anvil: 0xff9a5a, web: 0xf4ecff,
  ice: 0xb8f0ff, mallet: 0xe8ecff, star: 0xd8b0ff, bolt: 0xffe860, blood: 0xff5a7a, arrow: 0xf6ead2, spear: 0xd8e8ff, water: 0x7fd4ff, sword: 0xe8f0ff, berg: 0xb8f0ff,
};

/** 64 wide, 80 tall, with the tip at the bottom in the middle. */
export function falling(kind: SkyKind): Pix {
  const p = new Pix(64, 80);
  const [cx, foot] = [32, 76];
  if (kind === 'slime') {
    const c = ramp('#4fc0b8');
    p.ball(cx, foot - 18, 21, 18, c, { bump: rough(3, 0.16), dither: 1 });
    p.limb(cx, foot - 28, cx + 4, foot - 62, 12, 1, c);
    for (const [x, y, r] of [[22, -24, 4], [40, -14, 3], [34, -34, 2.6]]) { p.ball(x, foot + y, r, r, [c[4], WHITE]); p.set(x, foot + y, c[1]); }
    p.ball(26, foot - 12, 5, 3, [c[0], c[1]]);
  } else if (kind === 'petal') {
    const c = ramp('#e85d86');
    for (const [a, w] of [[-0.5, 13], [0.5, 13], [0, 15]]) p.poly([[cx, foot], [cx + a * 40 - w, foot - 34], [cx + a * 60, foot - 66], [cx + a * 40 + w, foot - 32]], c, (x, y) => 0.4 + (foot - y) * 0.008 - (x - cx) * 0.008);
    p.line(cx, foot, cx, foot - 58, c[1]);
    for (const s of [-1, 1]) p.line(cx, foot - 8, cx + s * 14, foot - 40, c[5]);
  } else if (kind === 'rock') {
    p.copy(rock(15, 31), 0, 14);
    return p;
  } else if (kind === 'root') {
    const c = ramp('#8a6a44');
    for (const [x, tall, w] of [[-11, 48, 5], [10, 54, 5], [0, 72, 9]]) p.limb(cx + x, foot - tall, cx + x * 0.4, foot, w, 0.6, c, (px, y) => (hash(px >> 1, y >> 3, 5) - 0.5) * 0.4);
    for (const [x, y, s] of [[26, -44, -1], [38, -36, 1], [28, -22, -1]]) p.poly([[x, foot + y], [x + s * 12, foot + y - 6], [x, foot + y + 7]], ramp('#e8d0a0'));
  } else if (kind === 'sand') {
    const c = ramp('#e0b060');
    for (let i = 0; i < 7; i++) p.ball(cx + Math.sin(i * 1.3) * (4 + i), foot - 8 - i * 9, 6 + i * 2.6, 5, c, { bump: (x, y) => ((x + y * 2) % 7 < 2 ? -0.2 : 0.06), dither: 1 });
  } else if (kind === 'fire') {
    for (const [r, col, up] of [[21, '#c8402a', 74], [15, '#ff8a30', 60], [9, '#ffd76a', 44]] as const) {
      const c = ramp(col, 0.6);
      p.ball(cx, foot - 22, r, r, c, { bump: rough(7, 0.3) });
      for (const s of [-1, 0, 1]) p.poly([[cx + s * r * 0.55 - r * 0.42, foot - 24], [cx + s * r * 0.7 + 2, foot - up + Math.abs(s) * 12], [cx + s * r * 0.55 + r * 0.42, foot - 24]], c);
    }
    p.ball(cx, foot - 21, 5, 5, [WHITE, WHITE]);
  } else if (kind === 'anvil') {
    const c = ramp('#8a7f98');
    p.poly([[4, foot - 46], [54, foot - 50], [60, foot - 40], [48, foot - 30], [16, foot - 30]], c);
    p.rect(22, foot - 31, 20, 14, c[2]);
    p.poly([[12, foot], [18, foot - 18], [46, foot - 18], [54, foot]], c);
    p.line(8, foot - 45, 52, foot - 49, c[5]);
    for (const x of [18, 30, 42]) p.rect(x, foot - 42, 5, 4, ramp('#ff8a3a')[4]);
    for (const x of [22, 42]) for (let i = 0; i < 5; i++) p.ball(x + (i % 2), foot - 54 - i * 5, 2.4, 3, ramp('#5a5268'));
  } else if (kind === 'web') {
    const c = ramp('#e8def0', 0.8);
    p.ball(cx, foot - 22, 20, 21, c, { bump: (x, y) => (Math.abs(((x + y) % 11) - 5) < 1 || Math.abs(((x - y + 220) % 13) - 6) < 1 ? -0.26 : 0.05) });
    for (const s of [-2, 0, 2]) p.line(cx + s, foot - 42, cx + s * 2, 0, c[5]);
    for (const [x, y] of [[24, -20], [38, -26], [32, -10]]) p.ball(x, foot + y, 2.4, 2, [INK, INK]);
  } else if (kind === 'ice') {
    const c = ramp('#9adcf4');
    for (const [x, w, tall] of [[-13, 7, 44], [13, 7, 50], [0, 12, 74]]) {
      p.poly([[cx + x * 0.5, foot], [cx + x - w, foot - tall * 0.7], [cx + x, foot - tall], [cx + x + w, foot - tall * 0.66]], c, (px) => (px < cx + x ? 0.95 : 0.46));
      p.line(cx + x - 2, foot - tall + 9, cx + x * 0.6 - 1, foot - 14, WHITE);
    }
  } else if (kind === 'mallet') {
    const [head, wood] = [ramp('#d8b078'), ramp('#8a5a3c')];
    p.limb(cx, foot - 34, cx + 14, 2, 3.4, 3, wood);
    p.poly([[8, foot - 40], [54, foot - 44], [58, foot - 4], [12, foot]], head, (x, y) => 0.8 - (x - 8) * 0.006 - (y - foot + 44) * 0.006 + (y % 6 === 0 ? -0.14 : 0));
    for (const x of [16, 46]) p.limb(x, foot - 41, x + 4, foot - 3, 2.4, 2.4, ramp('#ffd86a'));
    p.ball(33, foot - 21, 8, 8, ramp('#fff3c8'));
    p.ball(36, foot - 23, 6.5, 6.5, head);
  } else if (kind === 'star') {
    const c = ramp('#b88aff', 0.8);
    const points = Array.from({ length: 10 }, (_, i): [number, number] => { const a = -Math.PI / 2 + (i / 10) * TAU; const r = i % 2 ? 9 : 22; return [cx + Math.cos(a) * r, foot - 24 + Math.sin(a) * r]; });
    p.poly([[cx - 9, foot - 30], [cx + 2, 0], [cx + 9, foot - 30]], ramp('#6a48b0', 0.8));
    p.poly(points, c);
    p.ball(cx, foot - 24, 7, 7, ramp('#fff6c0', 0.5));
  } else if (kind === 'blood' || kind === 'water') {
    const c = ramp(kind === 'blood' ? '#d83058' : '#4ab0e8');
    p.ball(cx, foot - 18, 17, 17, c, { dither: 1 });
    p.limb(cx, foot - 24, cx, 6, 14, 0.6, c);
    p.ball(cx - 6, foot - 22, 3, 6, [c[5], WHITE]);
    if (kind === 'water') for (const [x, y] of [[10, 30], [54, 22], [48, 44]]) p.ball(x, y, 3, 4, c);
  } else if (kind === 'arrow' || kind === 'spear') {
    const long = kind === 'spear';
    p.limb(cx, foot - 12, cx, long ? 2 : 24, long ? 2 : 1.3, long ? 2 : 1.3, ramp('#a8704a'));
    p.poly([[cx, foot], [cx - (long ? 8 : 5), foot - (long ? 24 : 13)], [cx, foot - (long ? 18 : 10)], [cx + (long ? 8 : 5), foot - (long ? 24 : 13)]], ramp('#d6e2f0'));
    if (long) { p.limb(cx, foot - 22, cx + 14, foot - 34, 3, 1, ramp('#d84a5a')); p.ball(cx, foot - 23, 4, 3, ramp('#ffd24a')); }
    else for (const s of [-1, 1]) for (let i = 0; i < 4; i++) p.line(cx, 28 + i * 3, cx + s * 6, 22 + i * 3, i % 2 ? pack([246, 234, 210]) : pack([220, 130, 110]));
  }
  if (kind === 'sword') {
    p.poly([[cx, foot], [cx - 7, foot - 12], [cx - 6, 24], [cx + 6, 24], [cx + 7, foot - 12]], ramp('#d6e2f8'), (x) => (x < cx ? 0.95 : 0.55));
    p.line(cx, 26, cx, foot - 4, WHITE);
    p.limb(cx - 12, 23, cx + 12, 23, 2.6, 2.6, ramp('#ffc14a'));
    p.limb(cx, 21, cx, 9, 2.4, 2.4, ramp('#8a5a3c'));
    p.ball(cx, 7, 3.4, 3.4, ramp('#ff6a5a'));
  } else if (kind === 'berg') {
    const c = ramp('#a8e0fa');
    for (const [x, w, tall] of [[-17, 12, 42], [17, 12, 48], [0, 20, 74]]) p.poly([[cx + x * 0.9, foot], [cx + x - w, foot - tall * 0.5], [cx + x * 0.8 - 4, foot - tall], [cx + x + w * 0.5, foot - tall * 0.86], [cx + x + w, foot - tall * 0.4]], c, (px) => (px < cx + x ? 0.95 : 0.5));
    for (const [x0, y0, x1, y1] of [[28, 12, 24, 52], [38, 20, 42, 60], [20, 40, 30, 66]]) p.line(x0, y0, x1, y1, WHITE);
  }
  return p.outline(0.8);
}

// ---- obstacles ----

/** Radius the pictures are drawn for, in world units. */
export const BLOCK_SIZE = 16;
/** Damage from 0 to 2. Hard ones wear a band of iron and gold: nothing breaks them. */
export function block(kind: BlockKind, damage: number, hard: boolean): Pix {
  const p = new Pix(84, 92);
  const [cx, foot] = [42, 86];
  if (kind === 'rock') p.copy(rock(17, 77), 5, 8);
  else if (kind === 'moon') {
    const c = ramp('#cfd6f4');
    p.ball(cx, foot - 32, 34, 34, c, { bump: rough(5, 0.18), keep: (_, y) => y <= foot });
    for (const [x, y, r] of [[30, -44, 8], [54, -30, 10], [32, -18, 6], [58, -54, 5]]) { p.ball(x, foot + y, r, r * 0.8, [c[1], c[2]]); p.ball(x + 1, foot + y + 1.6, r * 0.8, r * 0.6, [c[2], c[3]]); }
  } else if (kind === 'coral') {
    const c = ramp('#ff8a9a');
    for (const [x, tall, lean, w] of [[24, 52, -10, 7], [42, 72, 2, 9], [60, 56, 12, 7], [34, 34, -4, 6], [52, 38, 4, 6]]) {
      p.limb(x, foot - 4, x + lean, foot - tall, w, w * 0.66, c, rough(8, 0.24));
      p.limb(x + lean * 0.5, foot - tall * 0.55, x + lean * 0.5 + (lean > 0 ? 11 : -11), foot - tall * 0.86, w * 0.6, w * 0.45, c);
      p.ball(x + lean, foot - tall, w * 0.5, w * 0.4, [c[5], WHITE]);
    }
  } else if (kind === 'bone') {
    const c = ramp('#efe0bc');
    p.limb(42, foot - 2, 42, foot - 66, 6, 4, c);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
      const y = foot - 14 - i * 14;
      p.limb(42, y, 42 + s * 26, y - 8, 4, 3.4, c);
      p.limb(42 + s * 26, y - 8, 42 + s * 31, y + 8, 3.4, 1, c);
    }
    p.ball(42, foot - 72, 13, 11, c);
    for (const x of [37, 48]) p.ball(x, foot - 71, 3, 3.6, [INK, INK]);
  } else if (kind === 'anvil') {
    const a = falling('anvil');
    for (let y = 0; y < 92; y++) for (let x = 0; x < 84; x++) { const v = a.get(Math.floor(x / 1.3), Math.floor((y - foot) / 1.3) + 76); if (v && y >= foot - 68) p.set(x, y, v); }
  } else if (kind === 'web') {
    const c = ramp('#e8def0', 0.8);
    p.ball(cx, foot - 32, 27, 34, c, { bump: (x, y) => (Math.abs(((x + y) % 12) - 6) < 1 || Math.abs(((x - y + 240) % 14) - 7) < 1 ? -0.3 : 0.04), keep: (_, y) => y <= foot });
    for (const [x, y] of [[4, 2], [80, 2], [2, -40], [82, -44]]) p.line(cx + (x - cx) * 0.5, foot - 30, x, foot + y, c[4]);
  } else if (kind === 'ice') {
    const c = ramp('#8fd8f6');
    for (const [x, w, tall] of [[18, 11, 42], [66, 11, 50], [30, 13, 64], [54, 13, 72], [42, 14, 46]]) {
      p.poly([[x - w, foot], [x - w * 0.8, foot - tall * 0.66], [x, foot - tall], [x + w * 0.8, foot - tall * 0.56], [x + w, foot]], c, (px) => (px < x ? 0.95 : 0.48));
      p.line(x - 3, foot - tall + 10, x - 5, foot - 10, WHITE);
    }
  } else if (kind === 'thorn' || kind === 'root') {
    const c = ramp(kind === 'thorn' ? '#6f8a3c' : '#7a5c46');
    const spike = ramp(kind === 'thorn' ? '#ffb0c0' : '#e8c890');
    for (let i = 0; i < 6; i++) {
      const [a, b] = [10 + i * 13, 74 - ((i * 29) % 66)];
      const top = 34 + ((i * 17) % 32);
      p.limb(a, foot - 1, (a + b) / 2, foot - top, 6.5, 5, c, rough(i, 0.3));
      p.limb((a + b) / 2, foot - top, b, foot - 5, 5, 3, c, rough(i, 0.3));
      const s = i % 2 ? 1 : -1;
      p.poly([[(a + b) / 2 - 4, foot - top], [(a + b) / 2 + s * 6, foot - top - 14], [(a + b) / 2 + 4, foot - top]], spike);
    }
    if (kind === 'root') for (const x of [34, 50]) p.ball(x, foot - 30, 3, 2, ramp('#d07ae8'));
  }
  p.outline();
  const solid = p.d.slice();
  const at = (x: number, y: number) => (x >= 0 && y >= 0 && x < p.w && y < p.h ? solid[y * p.w + x] : 0);
  if (hard) {
    const gold = ramp('#ffd05a');
    for (let x = 0; x < p.w; x++) for (let k = 0; k < 9; k++) {
      const y = Math.round(foot - 24 + k + Math.sin((x / p.w) * Math.PI) * 5);
      if (at(x, y)) p.set(x, y, k === 0 || k === 8 ? INK : k === 1 || k === 7 ? gold[k === 1 ? 5 : 2] : (x % 12 < 3 && k > 2 && k < 6 ? gold[5] : pack([74, 66, 96])));
    }
  }
  // Cracks run from the middle to the edge, and bits are missing at the end.
  for (let n = 0; n < damage * 3; n++) {
    let [x, y] = [cx + (hash(n, 1, 4) - 0.5) * 20, foot - 34 + (hash(n, 2, 4) - 0.5) * 20];
    let a = hash(n, 3, 4) * TAU;
    for (let i = 0; i < 18; i++) {
      a += (hash(n, i, 6) - 0.5) * 1.3;
      x += Math.cos(a) * 2; y += Math.sin(a) * 2;
      for (const [dx, dy, c] of [[0, 0, INK], [1, 0, INK], [0, 1, pack([255, 240, 210])]]) if (at(Math.round(x) + dx, Math.round(y) + dy)) p.set(x + dx, y + dy, c);
    }
  }
  if (damage > 1) for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (hash(x >> 3, y >> 3, 12) > 0.84 && y < foot - 30) p.set(x, y, 0);
  return p;
}

/** A spiked seed that blinks before it goes off. */
export function mine(colour: number, lit: boolean): Pix {
  const p = new Pix(40, 32);
  const c = ramp(mixRGB(hex(css(colour)), [60, 40, 70], 0.4));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; p.limb(20, 18, 20 + Math.cos(a) * 17, 18 + Math.sin(a) * 11, 3, 0.7, ramp('#d8ccd8')); }
  p.ball(20, 17, 11, 9, c);
  p.ball(20, 14, 5, 4, lit ? [pack([255, 90, 80]), WHITE] : [INK, c[1]]);
  return p.outline();
}

// ---- what bosses throw ----

/** Every boss throws something of its own. Flies to the right. */
export function bossShot(id: BossId, frame: number): Pix {
  const p = new Pix(40, 28);
  const [cx, cy] = [24, 14];
  const c = ramp(css(BOSSES[id].colour));
  const tail = (col: Ramp, wide = 6) => { for (let i = 1; i < 6; i++) p.ball(cx - i * 4, cy + Math.sin(frame * 2.1 + i * 1.4) * (1 + i * 0.4), wide - i, wide - 1 - i * 0.8, col, { lift: -i * 0.07 }); };
  const spun = (n: number, far: number, near: number, col: Ramp) => p.poly(Array.from({ length: n * 2 }, (_, i): [number, number] => { const a = (i / n) * Math.PI + frame * 0.35; const r = i % 2 ? near : far; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; }), col);
  if (id === 'mire') { tail(c, 8); p.ball(cx, cy, 10, 9 + (frame % 2), c); p.ball(cx + 3, cy - 3, 3, 2.4, [WHITE, WHITE]); p.ball(cx - 3, cy + 3, 2, 2, [c[1], c[0]]); }
  else if (id === 'bloom') { for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + frame * 0.42; p.ball(cx + Math.cos(a) * 7, cy + Math.sin(a) * 7, 5.5, 5, ramp('#e85d86')); } p.ball(cx, cy, 5, 5, ramp('#ffe08a')); p.rect(cx - 1, cy - 1, 3, 3, INK); }
  else if (id === 'stump') { spun(4, 12, 8.6, ramp('#a89888')); p.line(cx - 4, cy - 4, cx + 3, cy + 1, INK); }
  else if (id === 'crown') { p.limb(4, cy, 26, cy, 1.4, 4.6, ramp('#8a6a44')); p.poly([[24, cy - 8], [39, cy], [24, cy + 8]], ramp('#ffe9a0')); for (const s of [-1, 1]) p.line(12, cy, 8, cy + s * 6, c[4]); }
  else if (id === 'worm') { tail(ramp('#e0b060'), 5); p.poly([[14, cy - 8], [39, cy + 2], [14, cy + 8], [20, cy]], ramp('#fff0d0')); }
  else if (id === 'sun') { spun(8, 13, 7, ramp('#ff9a30')); p.ball(cx, cy, 7, 7, ramp('#ffe38a')); p.rect(cx - 2, cy - 3, 3, 3, WHITE); }
  else if (id === 'moon') { p.ball(cx, cy, 12, 12, ramp('#dfe8ff'), { keep: (x, y) => Math.hypot(x - cx + 6, y - cy) > 9 }); p.set(cx + 8, cy - 5, WHITE); tail(ramp('#5a70c0'), 4); }
  else if (id === 'forge') { tail(ramp('#ff7a30', 0.6), 7); p.poly([[14, cy - 6], [34, cy - 5], [38, cy], [34, cy + 5], [14, cy + 6]], ramp('#ffb04a', 0.6)); p.rect(20, cy - 2, 13, 3, WHITE); }
  else if (id === 'spider') { p.limb(2, cy, 38, cy, 1.2, 0.8, ramp('#fff3e0')); p.poly([[24, cy - 4], [39, cy], [24, cy + 4]], ramp('#d8e2f0')); for (let a = 0; a < 8; a++) p.set(6 + Math.cos(a * 0.8) * 4, cy + Math.sin(a * 0.8) * 4, WHITE); }
  else if (id === 'kraken') { p.ball(cx, cy, 11, 11, c); p.ball(cx, cy, 8, 8, [c[1], c[2]]); p.ball(cx - 4 + (frame % 2), cy - 4, 3, 3, [WHITE, WHITE]); for (const [x, y] of [[8, 8], [5, 18], [12, 21]]) p.ball(x + frame, y, 2, 2, c); }
  else if (id === 'hare') { tail(ramp('#aab6f0'), 4); p.ball(cx, cy, 10, 9, ramp('#f4f2ff')); for (const x of [-3, 3]) p.rect(cx + x, cy - 1, 2, 3, INK); p.ball(cx, cy + 5, 2, 1, ramp('#ff9ab8')); }
  else if (id === 'azure') { tail(ramp('#f4fbff', 0.5), 7); p.ball(cx, cy, 10, 8, ramp('#f4fbff', 0.5)); p.ball(cx - 7, cy + 3, 6, 5, ramp('#d8f4f0', 0.5)); p.ball(cx + 6, cy + 3, 7, 5, ramp('#f4fbff', 0.5)); }
  else if (id === 'tiger') { for (const d of [-7, 0, 7]) p.poly([[8 + Math.abs(d), cy + d - 2], [38 - Math.abs(d) * 0.6, cy + d * 0.7], [8 + Math.abs(d), cy + d + 2]], ramp('#dfe8ff')); }
  else if (id === 'scarlet') { tail(ramp('#ffb04a', 0.6), 7); p.ball(cx, cy, 9, 10, ramp('#e8402e'), { bump: (x) => (x % 4 === 0 ? -0.24 : 0) }); p.ball(cx, cy, 4, 5, ramp('#fff3b0', 0.5)); p.rect(cx - 5, cy - 11, 10, 2, ramp('#ffd24a')[4]); p.rect(cx - 5, cy + 9, 10, 2, ramp('#ffd24a')[4]); }
  else if (id === 'deep') { p.ball(cx, cy, 12, 11, ramp('#5ab8d8')); p.ball(cx, cy, 8, 7, [c[1], c[2]]); p.ball(cx - 3, cy - 4, 3, 2.4, [WHITE, WHITE]); for (const [x, y] of [[9, 9], [5, 17]]) p.ball(x + frame, y, 2.4, 2.4, ramp('#5ab8d8')); }
  else if (id === 'qilin') { spun(5, 13, 5.4, ramp('#ffe98a', 0.6)); p.ball(cx, cy, 4, 4, [WHITE, WHITE]); for (const [x, y] of [[7, 8], [4, 19], [11, 22]]) p.rect(x + frame, y, 2, 2, ramp('#8af0e0')[4]); }
  else if (id === 'rover') { p.ball(cx, cy, 11, 11, ramp('#ffc64a')); p.ball(cx - 3, cy - 4, 4, 3, [WHITE, ramp('#fff0b8')[5]]); p.limb(2, cy + 2, cx - 8, cy, 1, 1, ramp('#9a6238')); for (const [x, y] of [[5, 3], [4, -4]]) p.ball(cx + x, cy + y, 1.6, 1.6, ramp('#c86a2a')); }
  else if (id === 'tick') { spun(8, 12, 9, ramp('#e8b04a')); p.ball(cx, cy, 6, 6, ramp('#fff4dc')); p.limb(cx, cy, cx + 4, cy - 1, 1, 1, [INK, INK]); p.limb(cx, cy, cx, cy - 5, 0.8, 0.8, [INK, INK]); }
  else if (id === 'neon') { tail(ramp('#5af0ff', 0.5), 5); p.ball(cx, cy, 11, 11, ramp('#ff5ac0', 0.5)); p.ball(cx, cy, 7, 7, [pack([44, 28, 66]), pack([60, 40, 90])]); p.rect(cx - 3, cy - 4, 7, 1.6, WHITE); p.rect(cx - 3, cy + 3, 7, 1.6, WHITE); p.line(cx + 3, cy - 3, cx - 3, cy + 3, WHITE); }
  else if (id === 'red') { tail(ramp('#ff8a2a', 0.6), 8); p.ball(cx, cy, 9, 9, ramp('#e0382c')); p.rect(cx - 5, cy - 3, 11, 1.6, WHITE); p.rect(cx - 5, cy + 2, 11, 1.6, WHITE); p.rect(cx - 5, cy - 3, 1.6, 6, WHITE); p.rect(cx + 4, cy - 3, 1.6, 6, WHITE); p.rect(cx, cy - 7, 1.6, 14, WHITE); }
  else if (id === 'green') { const a = frame * 0.5; const corner = (k: number): [number, number] => [cx + Math.cos(a + k * 1.571) * 13, cy + Math.sin(a + k * 1.571) * 13]; p.poly([corner(0), corner(1), corner(2), corner(3)], ramp('#fff6e6')); for (const [x, y, c2] of [[0, 0, '#e0382c'], [-5, 0, '#1f3a6a'], [5, 0, '#1f3a6a'], [0, 5, '#1f3a6a'], [0, -5, '#1f3a6a']] as const) p.ball(cx + Math.cos(a) * x - Math.sin(a) * y, cy + Math.sin(a) * x + Math.cos(a) * y, 2, 2, ramp(c2)); }
  else if (id === 'white' || id === 'triad') { tail(id === 'white' ? ramp('#7ab8ff', 0.6) : ramp('#ffb04a', 0.6), 5); p.poly([[cx - 8, cy - 11], [cx + 9, cy - 11], [cx + 9, cy + 11], [cx - 8, cy + 11]], ramp('#fff6e6')); p.rect(cx - 8, cy + 9, 17, 3, pack([40, 150, 90])); if (id === 'white') { p.rect(cx - 5, cy - 8, 12, 1.4, pack([63, 122, 208])); p.rect(cx - 5, cy + 5, 12, 1.4, pack([63, 122, 208])); p.rect(cx - 5, cy - 8, 1.4, 14, pack([63, 122, 208])); p.rect(cx + 5.6, cy - 8, 1.4, 14, pack([63, 122, 208])); } else p.ball(cx, cy - 1, 5, 5, ramp(['#e0382c', '#1f9a54', '#3f7ad0'][frame % 3])); }
  else { tail(ramp('#7a3fb0'), 7); spun(4, 13, 5, c); p.ball(cx, cy, 5, 5, [INK, INK]); p.rect(cx - 1, cy - 1, 3, 3, WHITE); }
  return p.outline(0.6);
}

// ---- helpers ----

export function egg(colour: number, frame: number, cracked: boolean): Pix {
  const p = new Pix(48, 56);
  const c = ramp(css(colour));
  const beat = Math.sin((frame / 4) * TAU) * 1.4;
  for (const [x, y] of [[8, 51], [40, 51], [24, 53]]) p.ball(x, y, 8, 3, c, { lift: -0.2 });
  p.ball(24, 32 - beat * 0.4, 16 + beat, 21 - beat * 0.5, c, { dither: 1 });
  for (const [x, y, r] of [[17, 26, 4], [31, 34, 5], [22, 44, 3.4], [29, 18, 3]]) { p.ball(x, y, r, r, [c[1], c[2]]); p.set(x - 1, y - 1, c[5]); }
  p.ball(18, 20, 3, 5, [WHITE, c[5]]);
  if (cracked) { let [x, y] = [12, 30]; for (const [nx, ny] of [[18, 25], [23, 33], [29, 26], [36, 32]]) { p.limb(x, y, nx, ny, 1.3, 1.3, [INK, INK]); p.line(x, y + 2, nx, ny + 2, WHITE); [x, y] = [nx, ny]; } }
  return p.outline();
}

/** Heals, shields or shoots: the face and the light on top say which. */
export function helperTotem(kind: number, frame: number, hot: boolean): Pix {
  const p = new Pix(52, 88);
  const foot = 84;
  const light = ramp(['#7ae08a', '#7ab8ff', '#ff6a5a'][kind], 0.8);
  const wood = ramp(['#8a7a52', '#6a7490', '#8a5a4c'][kind]);
  p.ball(26, foot - 3, 20, 5, wood, { lift: -0.2 });
  for (let i = 0; i < 3; i++) p.poly([[11 + i, foot - 4 - i * 20], [9 + i, foot - 22 - i * 20], [43 - i, foot - 22 - i * 20], [41 - i, foot - 4 - i * 20]], wood, (x, y) => 0.8 - (x - 9) * 0.013 - ((y % 20) === 0 ? 0.3 : 0) + rough(4, 0.2)(x, y));
  for (const y of [22, 42]) p.rect(10, foot - y, 32, 2, INK);
  const glow = hot || frame % 4 < 2;
  if (kind === 0) for (const [x, y] of [[26, 52], [26, 13]]) { p.rect(x - 2, foot - y - 6, 5, 13, light[glow ? 5 : 3]); p.rect(x - 6, foot - y - 2, 13, 5, light[glow ? 5 : 3]); }
  else if (kind === 1) { p.poly([[14, foot - 58], [38, foot - 58], [37, foot - 44], [26, foot - 34], [15, foot - 44]], light); p.line(26, foot - 57, 26, foot - 37, WHITE); }
  else { p.ball(26, foot - 50, 10, hot ? 9 : 6, [INK, INK]); p.ball(26, foot - 50, 6, hot ? 7 : 4, light); p.rect(25, foot - 53, 3, 7, INK); }
  for (const x of [18, 32]) p.rect(x, foot - 33, 4, 4, light[4]);
  p.rect(18, foot - 26, 18, 2, INK);
  for (const s of [-1, 1]) p.poly([[26 + s * 16, foot - 60], [26 + s * 25, foot - 70 + (frame % 2)], [26 + s * 15, foot - 50]], wood);
  p.ball(26, foot - 70, 7 + (glow ? 1 : 0), 7 + (glow ? 1 : 0), light, { lift: 0.1 });
  p.rect(23, foot - 74, 2, 3, WHITE);
  return p.outline();
}

/** A limb in the colours of its owner. Up it sways; down it lies along its strike. */
export function limb(colour: number, pose: 'move' | 'wind' | 'act', frame: number): Pix {
  const c = ramp(css(colour));
  const pale = ramp(mixRGB(hex(css(colour)), [255, 226, 220], 0.6));
  if (pose === 'act') {
    const p = new Pix(224, 48);
    for (let i = 0; i <= 42; i++) { const k = i / 42; p.ball(8 + k * 204, 24 + Math.sin(k * 9 + frame) * 5 * k, 6, 15 * (1 - k) + 5, c); }
    for (let i = 1; i < 15; i++) p.ball(12 + i * 13, 32 - i * 0.5 + Math.sin(i * 0.6 + frame) * 3, 4 - i * 0.14, 3, pale);
    p.ball(213, 24, 9, 7, c, { lift: 0.1 });
    return p.outline();
  }
  const p = new Pix(76, 104);
  const t = (frame / 4) * TAU;
  const back = pose === 'wind' ? -16 : 0;
  for (let i = 0; i <= 34; i++) {
    const k = i / 34;
    const x = 36 + Math.sin(k * 4 + t) * 9 * k + back * k * k * 1.4;
    const y = 98 - k * 84;
    p.ball(x, y, 14 * (1 - k) + 4.6, 5.4, c);
    if (i % 4 === 2) p.ball(x + 7 * (1 - k) + 2, y, 3.6 * (1 - k) + 1.4, 2.8, pale);
  }
  p.ball(36 + Math.sin(4 + t) * 9 + back * 1.4, 14, 8, 8, pose === 'wind' ? ramp('#ff7a6a') : c);
  p.ball(36, 99, 22, 4, ramp(mixRGB(unpack(c[1]), [50, 40, 60], 0.4)));
  return p.outline();
}
