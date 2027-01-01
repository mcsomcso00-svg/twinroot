// Trees, rocks, old roots and everything people have built. Two art pixels cover one world unit.
import type { Biome } from '../sim/map';
import { hash, noise, rng } from '../sim/noise';
import { hex, INK, mixRGB, pack, Pix, ramp, type Ramp, type RGB } from './pix';

const WOOD = ramp('#87583f');
const STONE = ramp('#8d8aa2');
const MOSS = ramp('#74a152');
const WHITE = pack([255, 255, 255]);
const barkLines = (x: number, y: number) => (hash(x >> 1, y >> 3, 6) - 0.5) * 0.4 + (hash(x, y >> 4, 8) < 0.15 ? -0.25 : 0);

type Shape = 'round' | 'pine' | 'willow' | 'birch' | 'palm' | 'cactus' | 'dead' | 'pillar' | 'kelp' | 'fan' | 'mushroom' | 'crystal' | 'spire' | 'sprout' | 'vent' | 'lamp' | 'cogs' | 'sign' | 'mobile';
interface Tree { r: number; dark: string; light: string; shape: Shape; fruit?: string }
export const TREES: Record<Biome, Tree[]> = {
  meadow: [
    { r: 38, dark: '#24594a', light: '#9cc65a', shape: 'round' }, { r: 32, dark: '#2c6a48', light: '#bcd25e', shape: 'round', fruit: '#ff6a5a' },
    { r: 27, dark: '#25665a', light: '#a4d07e', shape: 'round', fruit: '#fff0f4' },
  ],
  amber: [
    { r: 38, dark: '#8a3a34', light: '#ffb45a', shape: 'round' }, { r: 33, dark: '#96562a', light: '#ffd76a', shape: 'birch' },
    { r: 30, dark: '#7c2c38', light: '#f07a4c', shape: 'round' },
  ],
  marsh: [
    { r: 36, dark: '#24446e', light: '#78b8b4', shape: 'willow' }, { r: 30, dark: '#443a72', light: '#c0a0e4', shape: 'willow' },
    { r: 27, dark: '#1f5262', light: '#8cd4ba', shape: 'round', fruit: '#9af6ff' },
  ],
  slate: [
    { r: 27, dark: '#2e4a50', light: '#90a878', shape: 'pine' }, { r: 23, dark: '#3c4c54', light: '#aab494', shape: 'pine' },
    { r: 30, dark: '#28444e', light: '#84a694', shape: 'pine' },
  ],
  heart: [
    { r: 38, dark: '#7c8244', light: '#fff2a6', shape: 'birch', fruit: '#ffffff' }, { r: 32, dark: '#4c8a64', light: '#d8f4a4', shape: 'round', fruit: '#ffe27a' },
    { r: 28, dark: '#9c7c42', light: '#fff6cc', shape: 'birch' },
  ],
  dune: [
    { r: 20, dark: '#2f6a4a', light: '#8cc06a', shape: 'cactus' }, { r: 26, dark: '#3a7050', light: '#a4c878', shape: 'cactus', fruit: '#ff7a9a' },
    { r: 22, dark: '#8a6a50', light: '#c8a880', shape: 'dead' },
  ],
  oasis: [
    { r: 34, dark: '#1f6a4a', light: '#a8dc6a', shape: 'palm' }, { r: 29, dark: '#2a7a56', light: '#c8e07a', shape: 'palm', fruit: '#c8783c' },
    { r: 28, dark: '#2c6a48', light: '#b4d868', shape: 'round', fruit: '#ff9a5a' },
  ],
  ruin: [
    { r: 24, dark: '#8a705c', light: '#d8c09a', shape: 'pillar' }, { r: 17, dark: '#8a705c', light: '#d8c09a', shape: 'pillar' },
    { r: 24, dark: '#7a6450', light: '#b89a7c', shape: 'dead' },
  ],
  ash: [
    { r: 30, dark: '#3a3440', light: '#6a606c', shape: 'dead' }, { r: 24, dark: '#4a404a', light: '#8a7a80', shape: 'dead' },
    { r: 20, dark: '#3e3844', light: '#7a7280', shape: 'vent' },
  ],
  frost: [
    { r: 30, dark: '#3f6a90', light: '#f0f8ff', shape: 'pine' }, { r: 24, dark: '#4a7898', light: '#e0f0ff', shape: 'pine' },
    { r: 26, dark: '#8aa0c0', light: '#dce8f8', shape: 'dead' },
  ],
  ember: [
    { r: 28, dark: '#2c1c28', light: '#5a3a40', shape: 'dead', fruit: '#ff8a30' }, { r: 23, dark: '#34202c', light: '#6a3c3c', shape: 'dead', fruit: '#ffb04a' },
    { r: 18, dark: '#4a2e34', light: '#8a5448', shape: 'vent' },
  ],
  timber: [
    { r: 25, dark: '#8a5a30', light: '#ffc46a', shape: 'mushroom' }, { r: 26, dark: '#5a7a34', light: '#c8dc6a', shape: 'sprout' },
    { r: 19, dark: '#8a4a38', light: '#f09a6a', shape: 'mushroom' },
  ],
  tide: [
    { r: 27, dark: '#1f6a5a', light: '#8ad87a', shape: 'kelp' }, { r: 22, dark: '#2f5a7a', light: '#7ad8d0', shape: 'kelp' },
    { r: 20, dark: '#c0506a', light: '#ffb0a8', shape: 'fan' },
  ],
  coral: [
    { r: 24, dark: '#c04a6a', light: '#ffa0a0', shape: 'fan' }, { r: 26, dark: '#8a4ab8', light: '#d8a0ff', shape: 'dead', fruit: '#ffe8ff' },
    { r: 22, dark: '#c87a30', light: '#ffd080', shape: 'fan' },
  ],
  lunar: [
    { r: 22, dark: '#6a78c0', light: '#e8ecff', shape: 'crystal' }, { r: 25, dark: '#8a90c0', light: '#e4e8ff', shape: 'dead', fruit: '#ffffff' },
    { r: 17, dark: '#7a68c8', light: '#e4d4ff', shape: 'crystal' },
  ],
  gloam: [
    { r: 33, dark: '#2c3478', light: '#a09af0', shape: 'willow' }, { r: 28, dark: '#3a3080', light: '#c4b4ff', shape: 'round', fruit: '#e8f4ff' },
    { r: 23, dark: '#4a58c0', light: '#a8c8ff', shape: 'mushroom' },
  ],
  dark: [
    { r: 25, dark: '#3a2c58', light: '#8a6ab0', shape: 'spire' }, { r: 24, dark: '#3c3478', light: '#7ad8e8', shape: 'mushroom' },
    { r: 19, dark: '#342848', light: '#6a5484', shape: 'spire' },
  ],
  blight: [
    { r: 27, dark: '#6a2058', light: '#ff7ac0', shape: 'mushroom' }, { r: 22, dark: '#4a1c50', light: '#e07ab8', shape: 'mushroom' },
    { r: 27, dark: '#301840', light: '#7a3c80', shape: 'dead', fruit: '#ff5a9a' },
  ],
  clock: [
    { r: 25, dark: '#8a5a2c', light: '#ffd070', shape: 'cogs' }, { r: 24, dark: '#5a5468', light: '#ffe8a0', shape: 'lamp' },
    { r: 21, dark: '#9a6a34', light: '#e8c078', shape: 'cogs' },
  ],
  rust: [
    { r: 24, dark: '#6a3a30', light: '#c87a4a', shape: 'cogs' }, { r: 24, dark: '#5a3c38', light: '#a87050', shape: 'dead', fruit: '#ffb060' },
    { r: 23, dark: '#4a4450', light: '#ffb46a', shape: 'lamp' },
  ],
  neon: [
    { r: 27, dark: '#3a3654', light: '#ff5ac0', shape: 'sign' }, { r: 27, dark: '#34405a', light: '#5af0ff', shape: 'sign' },
    { r: 24, dark: '#484460', light: '#ffe48a', shape: 'lamp' },
  ],
  cotton: [
    { r: 31, dark: '#c890c8', light: '#fff4fa', shape: 'round', fruit: '#ffe27a' }, { r: 26, dark: '#90a8e0', light: '#f4faff', shape: 'round' },
    { r: 23, dark: '#e880b0', light: '#ffd8e8', shape: 'mushroom' },
  ],
  comet: [
    { r: 25, dark: '#5a6ac0', light: '#fff0a8', shape: 'mobile' }, { r: 21, dark: '#6a80d8', light: '#f0f6ff', shape: 'crystal' },
    { r: 24, dark: '#6a78b8', light: '#d8e4ff', shape: 'dead', fruit: '#fff0a0' },
  ],
  abyss: [
    { r: 25, dark: '#2c2a70', light: '#b8a0ff', shape: 'fan' }, { r: 22, dark: '#4a3aa8', light: '#c0a8ff', shape: 'crystal' },
    { r: 24, dark: '#4a4490', light: '#ffd890', shape: 'mobile' },
  ],
};

/** Colours from deep shade to sunlit, passing through both leaf colours. */
function foliage(dark: string, light: string): Ramp {
  const d = hex(dark);
  const l = hex(light);
  return [mixRGB(d, [20, 14, 44], 0.5), mixRGB(d, [20, 14, 44], 0.2), d, mixRGB(d, l, 0.4), mixRGB(d, l, 0.75), l, mixRGB(l, [255, 252, 220], 0.45)].map((c) => pack(c));
}

/** One ball of leaves, built from many small leaf marks. */
function leaves(p: Pix, cx: number, cy: number, rx: number, ry: number, c: Ramp, rand: () => number, lift: number) {
  p.ball(cx, cy, rx, ry, [c[0], c[0], c[1]]);
  const marks: [number, number, number][] = [];
  for (let i = 0; i < rx * ry * 0.34; i++) {
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand());
    marks.push([Math.cos(a) * d, Math.sin(a) * d, rand()]);
  }
  marks.sort((a, b) => a[1] - b[1]);
  for (const [nx, ny, k] of marks) {
    const lit = 0.5 - nx * 0.26 - ny * 0.42 + lift + (k - 0.5) * 0.3;
    const i = Math.max(0, Math.min(c.length - 1, Math.floor(lit * c.length)));
    const x = Math.round(cx + nx * rx);
    const y = Math.round(cy + ny * ry);
    const s = k < 0.5 ? 1 : -1;
    p.rect(x - 1, y, 4, 2, c[Math.max(0, i - 1)]);
    p.rect(x - 1, y - 1, 3, 2, c[i]);
    p.set(x - s, y + 1, c[i]);
    p.set(x, y - 1, c[Math.min(c.length - 1, i + 1)]);
  }
}

function trunk(p: Pix, cx: number, top: number, foot: number, w: number, c: Ramp, white = false) {
  p.limb(cx, top, cx, foot - 4, w * 0.75, w, c, white ? (x, y) => (hash(x >> 2, y >> 1, 4) < 0.13 ? -0.7 : 0.1) : barkLines);
  for (const [dx, len] of [[-1.9, 1], [-0.9, 2], [0.7, 2.4], [1.9, 0.6]]) p.limb(cx + dx * w * 0.35, foot - 7, cx + dx * w, foot - 2 + len, w * 0.5, w * 0.22, c);
}

/** Trees without a round crown. */
function oddTree(t: Tree, rand: () => number): Pix {
  const r = t.r * 2;
  const p = new Pix(r * 2 + 20, Math.round(r * 2.5) + 12);
  const cx = r + 10;
  const foot = p.h - 5;
  const c = ramp(mixRGB(hex(t.dark), hex(t.light), 0.45));
  if (t.shape === 'pillar') {
    const tall = r * 1.7;
    for (let y = foot - tall; y < foot; y++) {
      const broken = y < foot - tall + 14;
      for (let x = -13; x <= 13; x++) {
        if (broken && y < foot - tall + 7 + Math.sin(x * 0.7 + t.r) * 7) continue;
        p.tone(cx + x, y, c, 0.66 - x * 0.02 + (x % 6 === 0 ? -0.2 : 0) + (hash(x >> 1, y >> 1, 12) - 0.5) * 0.18 - (Math.round(foot - y) % 26 === 0 ? 0.3 : 0));
      }
    }
    for (const [y, w] of [[foot - 4, 19], [foot - 10, 16]]) p.rect(cx - w, y, w * 2, 6, c[3]);
    p.ball(cx + 20, foot - 3, 9, 6, c);
    return p.outline();
  }
  if (t.shape === 'kelp') {
    const f = foliage(t.dark, t.light);
    for (let i = 0; i < 7; i++) {
      const x0 = cx + (i - 3) * 7;
      const tall = r * (1.3 + rand() * 0.9);
      const wave = rand() * 6;
      for (let k = 0; k < tall; k++) {
        const x = x0 + Math.sin(k * 0.075 + wave) * (3 + k * 0.05);
        const half = 1 + Math.abs(Math.sin(k * 0.16 + i)) * 5 * (1 - (k / tall) * 0.6);
        for (let j = -half; j <= half; j++) p.set(x + j, foot - k, f[Math.max(0, Math.min(f.length - 1, Math.round(1.4 + (k / tall) * 3 - j * 0.24 + (i % 2) * 0.5)))]);
      }
    }
    p.ball(cx, foot - 3, 24, 6, ramp('#7a8a80'));
    return p.outline(0.7);
  }
  if (t.shape === 'fan') {
    const f = foliage(t.dark, t.light);
    const top = foot - r * 1.5;
    for (let y = Math.round(top); y < foot - 8; y++) for (let x = cx - r; x <= cx + r; x++) {
      const [nx, ny] = [(x - cx) / r, (y - (foot - 10)) / (r * 1.4)];
      const d = Math.hypot(nx, ny);
      const a = Math.atan2(ny, nx);
      if (d > 0.96 + Math.sin(a * 13) * 0.05 || d < 0.08) continue;
      const vein = Math.abs(Math.sin(a * 11 + Math.sin(d * 7) * 0.7)) < 0.24 || Math.abs(Math.sin(d * 21 + a * 3)) < 0.2;
      if (!vein && hash(x >> 1, y >> 1, t.r) < 0.42) continue;
      p.set(x, y, f[Math.max(0, Math.min(f.length - 1, Math.round((vein ? 3.4 : 1.8) + d * 1.6 - nx * 0.8)))]);
    }
    p.limb(cx, foot - 26, cx, foot, 3, 5, ramp(t.dark));
    p.ball(cx, foot - 2, 14, 5, ramp('#8a8a88'));
    return p.outline(0.6);
  }
  if (t.shape === 'mushroom') {
    const cap = foliage(t.dark, t.light);
    const stem = ramp(mixRGB(hex(t.light), [255, 244, 224], 0.6));
    const one = (x: number, base: number, size: number, tall: number) => {
      p.limb(x, base - tall, x + size * 0.1, base - 2, size * 0.24, size * 0.34, stem);
      const y = base - tall;
      p.ball(x, y + size * 0.16, size * 0.92, size * 0.22, [cap[0], cap[0], cap[1]]);
      for (let k = -7; k <= 7; k++) p.line(x, y + size * 0.1, x + k * size * 0.12, y + size * 0.32, cap[1]);
      p.ball(x, y, size, size * 0.72, cap, { keep: (_, py) => py < y + size * 0.14, bump: (px, py) => (hash(px >> 2, py >> 2, t.r) - 0.5) * 0.14 });
      for (let i = 0; i < 9; i++) { const a = -Math.PI * rand(); const d = 0.2 + rand() * 0.6; p.ball(x + Math.cos(a) * size * d, y + Math.sin(a) * size * 0.66 * d, 1.6 + rand() * 3, 1.2 + rand() * 2, ramp(t.light, 0.4)); }
    };
    one(cx - r * 0.5, foot - 2, r * 0.42, r * 0.6);
    one(cx + r * 0.62, foot - 1, r * 0.32, r * 0.42);
    one(cx, foot, r * 0.86, r * 1.3);
    return p.outline(0.7);
  }
  if (t.shape === 'crystal') {
    const [a, b] = [ramp(t.dark), ramp(t.light)];
    p.ball(cx, foot - 4, r * 0.8, 8, a);
    for (const [dx, lean, tall, w] of [[-0.5, -0.5, 0.9, 0.18], [0.56, 0.46, 1.0, 0.2], [-0.2, -0.16, 1.6, 0.24], [0.22, 0.14, 1.9, 0.26]]) {
      const [x, h, half] = [cx + dx * r, tall * r, w * r];
      const tip = x + lean * r * 0.6;
      p.poly([[x - half, foot - 4], [tip - half * 0.8, foot - h + half], [tip, foot - h - half * 0.6], [tip, foot - 4]], b, () => 0.8);
      p.poly([[x, foot - 4], [tip, foot - h - half * 0.6], [tip + half * 0.8, foot - h + half], [x + half, foot - 4]], a, (_, y) => 0.4 + ((foot - y) / h) * 0.3);
      p.line(tip, foot - h, x, foot - 8, WHITE);
    }
    return p.outline();
  }
  if (t.shape === 'spire') {
    for (const [dx, tall, w] of [[-0.56, 0.9, 0.26], [0.6, 1.1, 0.26], [0, 2, 0.44]]) {
      const [x, h, half] = [cx + dx * r, tall * r, w * r];
      for (let y = Math.round(foot - h); y < foot; y++) {
        const k = (y - foot + h) / h;
        const wide = half * (k ** 1.3) + 1 + (Math.sin(y * 0.3 + dx * 9) + 1) * 1.1;
        for (let i = -wide; i <= wide; i++) p.tone(x + i, y, c, 0.62 - (i / wide) * 0.26 - (Math.round(y + i * 0.4) % 11 === 0 ? 0.18 : 0) + (hash((x + i) >> 1, y >> 1, 4) - 0.5) * 0.14 + (k < 0.12 ? 0.2 : 0));
      }
    }
    return p.outline();
  }
  if (t.shape === 'vent') {
    // A small chimney that has not gone out yet.
    for (let y = Math.round(foot - r * 1.3); y < foot; y++) {
      const k = (y - foot + r * 1.3) / (r * 1.3);
      const wide = r * (0.3 + k * 0.62) + Math.sin(y * 0.4) * 1.4;
      for (let i = -wide; i <= wide; i++) p.tone(cx + i, y, c, 0.6 - (i / wide) * 0.28 + (hash((cx + i) >> 2, y >> 2, 9) - 0.5) * 0.24);
    }
    p.ball(cx, foot - r * 1.3, r * 0.34, r * 0.14, ramp('#ffb03a'));
    for (let i = 0; i < 3; i++) { let [x, y] = [cx + (i - 1) * 6, foot - r * 1.24]; for (let k = 0; k < 7; k++) { const [nx, ny] = [x + (rand() - 0.5) * 7 + (i - 1), y + 4 + rand() * 3]; p.limb(x, y, nx, ny, 1.8, 1.4, ramp('#ff7a2a')); [x, y] = [nx, ny]; } }
    return p.outline();
  }
  if (t.shape === 'sprout') {
    // A young branch that has found its way in from outside.
    const f = foliage(t.dark, t.light);
    let [x, y] = [cx, foot];
    for (let k = 1; k <= 9; k++) {
      const [nx, ny] = [cx + Math.sin(k * 0.8 + t.r) * r * 0.2, foot - (k / 9) * r * 1.8];
      p.limb(x, y, nx, ny, 5 - k * 0.4, 4.6 - k * 0.4, ramp('#7a9a4a'));
      if (k > 2) for (const side of [-1, 1]) {
        const len = r * (0.62 - k * 0.03);
        for (let q = 0; q < 1; q += 0.03) { const half = Math.sin(q * Math.PI) * 7; for (let j = -half; j <= half; j++) p.set(nx + side * len * q, ny - Math.sin(q * 2) * 9 + j * 0.8, f[Math.max(0, Math.min(6, Math.round(3.6 - j * 0.3 - (side > 0 ? 0.9 : 0))))]); }
      }
      [x, y] = [nx, ny];
    }
    return p.outline(0.7);
  }
  if (t.shape === 'lamp') {
    const post = ramp(t.dark);
    const tall = r * 1.85;
    p.ball(cx, foot - 2, 9, 5, post);
    p.limb(cx, foot - 4, cx, foot - tall, 3.4, 2.4, post);
    for (const y of [0.3, 0.62]) p.ball(cx, foot - tall * y, 4.4, 2.4, post);
    for (const s of [-1, 1]) {
      p.limb(cx, foot - tall, cx + s * 15, foot - tall - 5, 2, 1.8, post);
      p.ball(cx + s * 16, foot - tall + 3, 6.6, 7.4, ramp(t.light, 0.5));
      p.ball(cx + s * 16 - 1, foot - tall + 2, 2.8, 3.4, [WHITE, WHITE]);
      p.poly([[cx + s * 16 - 8, foot - tall - 3], [cx + s * 16, foot - tall - 9], [cx + s * 16 + 8, foot - tall - 3]], post);
    }
    return p.outline();
  }
  if (t.shape === 'cogs') {
    // Wheels stacked on a shaft, as if they had grown there.
    const [a, b] = [ramp(t.dark), ramp(t.light)];
    p.limb(cx, foot - 3, cx, foot - r * 1.9, 5, 3.6, a);
    p.ball(cx, foot - 3, 17, 6, a);
    const wheel = (x: number, y: number, size: number, metal: Ramp) => {
      const teeth = Math.round(size * 0.62);
      for (let i = 0; i < teeth; i++) { const q = (i / teeth) * Math.PI * 2; p.ball(x + Math.cos(q) * size, y + Math.sin(q) * size, 3.4, 3.4, metal); }
      p.ball(x, y, size, size, metal, { bump: (px, py) => { const d = Math.hypot(px - x, py - y) / size; return d > 0.8 ? 0.1 : d > 0.7 ? -0.24 : 0; } });
      for (let i = 0; i < 5; i++) { const q = (i / 5) * Math.PI * 2 + size; p.ball(x + Math.cos(q) * size * 0.46, y + Math.sin(q) * size * 0.46, size * 0.17, size * 0.17, [INK, metal[0]]); }
      p.ball(x, y, size * 0.17, size * 0.17, ramp('#f8f0d8'));
    };
    wheel(cx - r * 0.42, foot - r * 0.78, r * 0.36, a);
    wheel(cx + r * 0.42, foot - r * 1.14, r * 0.4, b);
    wheel(cx - r * 0.1, foot - r * 1.76, r * 0.46, ramp(mixRGB(hex(t.dark), hex(t.light), 0.6)));
    return p.outline();
  }
  if (t.shape === 'sign') {
    // A post with signs on both sides. What they say cannot be read, as in any dream.
    const post = ramp(t.dark);
    p.ball(cx, foot - 2, 10, 5, post);
    p.limb(cx, foot - 3, cx, foot - r * 2.1, 3.4, 3, post);
    const tubes = [t.light, t.r % 2 ? '#ffe45a' : '#7affb0', '#ff6a6a'];
    const board = (x: number, y: number, w: number, h: number, n: number) => {
      const glow = ramp(tubes[n % 3], 0.5);
      p.rect(x - 2, y - 2, w + 4, h + 4, glow[3]);
      p.rect(x, y, w, h, pack([34, 28, 54]));
      const rows = Math.floor(h / 13);
      for (let k = 0; k < rows; k++) for (let i = 0; i < 7; i++) {
        const [sx, sy] = [x + 3 + rand() * (w - 9), y + 3 + k * 13 + rand() * 8];
        if (i % 2) p.rect(sx, sy, 5, 1, glow[5]); else p.rect(sx + 1, sy, 1, 5, glow[4]);
      }
    };
    board(cx + 5, foot - r * 2.05, 19, 52, 0);
    board(cx - 27, foot - r * 1.6, 23, 30, 1);
    board(cx + 5, foot - r * 0.98, 15, 17, 2);
    return p.outline();
  }
  if (t.shape === 'mobile') {
    // A bent stem that carries stars, each on its own thread.
    const stem = ramp(t.dark);
    let [x, y] = [cx, foot];
    for (let k = 1; k <= 12; k++) { const [nx, ny] = [cx + Math.sin(k * 0.27) * r * 0.5 - (k > 8 ? (k - 8) * 5 : 0), foot - Math.min(k, 9.4) * r * 0.21]; p.limb(x, y, nx, ny, 5 - k * 0.3, 4.6 - k * 0.3, stem); [x, y] = [nx, ny]; }
    const shine = ramp(t.light, 0.5);
    for (const [dx, dy, size] of [[0.34, -1.2, 8], [-0.1, -1.3, 6], [-0.42, -1.05, 9], [0.62, -0.86, 6]]) {
      const [sx, sy] = [cx + dx * r, foot + dy * r];
      p.line(sx, foot - r * 1.94, sx, sy, stem[4]);
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i / 5) * Math.PI * 2; p.poly([[sx + Math.cos(a - 0.63) * size * 0.46, sy + Math.sin(a - 0.63) * size * 0.46], [sx + Math.cos(a) * size, sy + Math.sin(a) * size], [sx + Math.cos(a + 0.63) * size * 0.46, sy + Math.sin(a + 0.63) * size * 0.46]], shine); }
      p.ball(sx, sy, size * 0.5, size * 0.5, shine);
    }
    return p.outline(0.7);
  }
  if (t.shape === 'cactus') {
    const rib = (x: number) => (x % 5 === 0 ? -0.2 : 0);
    p.limb(cx, foot - 4, cx, foot - r * 1.7, 11, 9, c, rib);
    for (const s of [-1, 1]) { const y = foot - r * (0.6 + rand() * 0.4); p.limb(cx, y, cx + s * 23, y - 4, 6, 6, c, rib); p.limb(cx + s * 23, y - 4, cx + s * 23, y - 24 - rand() * 14, 6, 5, c, rib); }
    for (let i = 0; i < 30; i++) { const [x, y] = [cx - 26 + rand() * 52, foot - 6 - rand() * r * 1.7]; if (p.get(x, y)) p.rect(x, y, 1, 2, WHITE); }
    if (t.fruit) for (const [x, y] of [[0, 1.76], [-23, 1.2]]) p.ball(cx + x, foot - r * y, 5, 4, ramp(t.fruit));
    return p.outline();
  }
  if (t.shape === 'palm') {
    let [x, y] = [cx - 12, foot];
    const lean = rand() * 14 + 6;
    for (let k = 0.05; k <= 1; k += 0.05) { const nx = cx - 12 + lean * k * k * 1.6; const ny = foot - k * r * 1.6; p.limb(x, y, nx, ny, 7 - k * 2, 6.6 - k * 2, WOOD, (_, by) => (by % 6 === 0 ? -0.26 : 0)); [x, y] = [nx, ny]; }
    const f = foliage(t.dark, t.light);
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + 0.2;
      const len = r * (0.78 + rand() * 0.2);
      for (let k = 0; k <= 1; k += 0.025) {
        const lx = x + Math.cos(a) * len * k;
        const ly = y + Math.sin(a) * len * 0.42 * k + k * k * r * 0.42 - Math.sin(k * 3) * 10;
        const w = Math.sin(k * Math.PI) * 9 + 1;
        for (let j = -w; j <= w; j++) p.set(lx + Math.abs(j) * 0.5 * Math.sign(Math.cos(a)), ly + j * 0.8, f[Math.max(0, Math.min(f.length - 1, Math.round(4 - Math.sin(a) * 1.4 - (j > 0 ? 1.6 : 0) - k)))]);
      }
    }
    if (t.fruit) for (const d of [-6, 1, 7]) p.ball(x + d, y + 8, 5, 5, ramp(t.fruit));
    return p.outline();
  }
  const grow = (x: number, y: number, a: number, len: number, w: number) => {
    const [nx, ny] = [x + Math.cos(a) * len, y + Math.sin(a) * len];
    p.limb(x, y, nx, ny, w, w * 0.66, c, barkLines);
    if (w < 1.4) { if (t.fruit && rand() < 0.5) p.ball(nx, ny, 2.4, 2.4, ramp(t.fruit)); return; }
    for (const s of [-1, 1]) grow(nx, ny, a + s * (0.3 + rand() * 0.45), len * (0.62 + rand() * 0.16), w * 0.62);
  };
  for (const d of [-13, -5, 6, 14]) p.limb(cx + d * 0.3, foot - 9, cx + d, foot, 4, 1.6, c);
  grow(cx, foot - 4, -Math.PI / 2 + (rand() - 0.5) * 0.2, r * 0.72, 8);
  return p.outline();
}

export function tree(t: Tree, seed: number): Pix {
  const rand = rng(seed);
  if (!['round', 'pine', 'willow', 'birch'].includes(t.shape)) return oddTree(t, rand);
  const r = t.r * 2;
  const c = foliage(t.dark, t.light);
  const p = new Pix(r * 2 + 16, Math.round(r * (t.shape === 'pine' ? 3.1 : 2.35)) + 12);
  const cx = r + 8;
  const foot = p.h - 5;
  if (t.shape === 'pine') {
    trunk(p, cx, foot - r * 0.8, foot, 6, WOOD);
    const layers = 6;
    for (let i = layers - 1; i >= 0; i--) {
      const k = i / (layers - 1);
      const base = foot - r * 0.42 - (1 - k) * r * 2.05;
      const half = r * (0.24 + k * 0.62);
      const tall = r * 0.72;
      p.poly([[cx, base - tall], [cx + half * 0.8, base], [cx - half * 0.8, base]], [c[0], c[1], c[1]]);
      for (let j = 0; j < half * 6; j++) {
        const u = rand() * 2 - 1;
        const v = rand();
        const x = cx + u * half * v;
        const y = base - tall * (1 - v) + Math.abs(u) * v * 7;
        const lit = 0.52 - u * 0.3 - v * 0.34 + (rand() - 0.5) * 0.3 + (1 - k) * 0.12;
        const n = Math.max(0, Math.min(c.length - 1, Math.floor(lit * c.length)));
        const s = Math.sign(u) || 1;
        for (let l = 0; l < 8; l++) p.set(x + s * l * 0.8, y + l * 0.75, c[Math.max(0, n - (l > 4 ? 1 : 0))]);
        for (let l = 0; l < 6; l++) p.set(x + s * l * 0.8, y + l * 0.75 + 1, c[Math.max(0, n - 1)]);
      }
    }
    return p.outline(0.7);
  }
  const birch = t.shape === 'birch';
  const cy = r * 0.86 + 6;
  const bark = birch ? ramp('#e6ddd4') : WOOD;
  trunk(p, cx, cy, foot, birch ? 5 : 7.5, bark, birch);
  for (const side of [-1, 1]) p.limb(cx, cy + r * 0.62, cx + side * r * 0.42, cy + r * 0.2, 3.6, 2, bark, birch ? undefined : barkLines);
  const lobes: [number, number, number][] = [[0, 0.12, 0.62]];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + rand() * 0.5;
    lobes.push([Math.cos(a) * 0.58, Math.sin(a) * 0.44, 0.34 + rand() * 0.1]);
  }
  lobes.push([-0.2, -0.3, 0.42]);
  lobes.sort((a, b) => a[1] - b[1]);
  for (const [x, y, s] of lobes) leaves(p, cx + x * r, cy + y * r, s * r, s * r * 0.86, c, rand, -y * 0.26 - x * 0.12 - 0.02);
  leaves(p, cx - r * 0.2, cy - r * 0.32, r * 0.36, r * 0.27, c, rand, 0.2);
  if (t.shape === 'willow') {
    for (let i = 0; i < 26; i++) {
      const u = (i / 25) * 2 - 1;
      const x = cx + u * r * 0.93;
      const y = cy + Math.sqrt(1 - u * u * 0.9) * r * 0.34;
      const len = r * (0.45 + rand() * 0.45);
      const n = 4 - Math.round((u + 1) * 1.2);
      for (let l = 0; l < len; l++) {
        const px = x + Math.sin(l * 0.09 + i) * 2.2;
        p.set(px, y + l, c[Math.max(0, n - 1)]);
        if (l % 3 !== 2) { p.set(px + (l % 6 < 3 ? 1 : -1), y + l, c[Math.max(1, n + (l % 5 === 0 ? 1 : 0))]); }
      }
    }
  }
  if (t.fruit) {
    const f = ramp(t.fruit);
    for (let i = 0; i < 15; i++) {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * 0.82;
      const x = cx + Math.cos(a) * d * r;
      const y = cy + Math.sin(a) * d * r * 0.8;
      p.ball(x, y + 1, 2.6, 2.6, [c[0], c[0]]);
      p.ball(x, y, 2, 2, f);
    }
  }
  return p.outline(0.7);
}

export function rock(r: number, seed: number): Pix {
  const s = r * 2;
  const p = new Pix(s * 2 + 8, Math.round(s * 2.05) + 8);
  const rand = rng(seed);
  const cx = s + 4;
  const cy = p.h - s * 0.92 - 4;
  const lump = noise(seed, 13);
  const tone = noise(seed + 1, 4);
  // Flat faces: every spot takes the light of the face it is closest to.
  const faces: { x: number; y: number; k: number }[] = [];
  for (let i = 0; i < 7 + (r >> 1); i++) {
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand());
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    faces.push({ x, y, k: 0.52 - x * 0.24 - y * 0.42 + (rand() - 0.5) * 0.16 });
  }
  for (let y = 0; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      const nx = (x - cx) / s;
      const ny = (y - cy) / (y < cy ? s * 1.05 : s * 0.86);
      const d = Math.hypot(nx, ny) + (lump(x, y) - 0.5) * 0.22;
      if (d > 0.98) continue;
      const near = faces.map((f) => (f.x - nx) ** 2 + (f.y - ny) ** 2);
      let [a, b] = [0, -1];
      near.forEach((v, i) => { if (v < near[a]) { b = a; a = i; } else if (i !== a && (b < 0 || v < near[b])) b = i; });
      const edge = Math.sqrt(near[b]) - Math.sqrt(near[a]);
      const ridge = edge < 0.035 ? (faces[a].k > faces[b].k ? 0.2 : -0.16) : 0;
      const light = faces[a].k + ridge + (tone(x, y) - 0.5) * 0.14 + (d > 0.86 && ny > 0 ? -0.16 : 0);
      const mossy = ny + (tone(x + 40, y) - 0.5) * 0.5 < -0.42 && faces[a].k > 0.45;
      p.tone(x, y, mossy ? MOSS : STONE, light, 0.7);
    }
  }
  for (let i = 0; i < 3; i++) {
    let x = cx + (rand() - 0.5) * s;
    let y = cy + (rand() - 0.4) * s * 0.8;
    for (let k = 0; k < 5; k++) {
      const [nx, ny] = [x + (rand() - 0.4) * 7, y + rand() * 5];
      if (p.get(nx, ny)) p.line(x, y, nx, ny, STONE[0]);
      [x, y] = [nx, ny];
    }
  }
  return p.outline();
}

/** A huge old root. Blighted ones are bare and violet; cleansed ones carry a crown of leaves. */
export function oldRoot(blighted: boolean, heart: boolean): Pix {
  const p = new Pix(340, 300);
  const c = blighted ? ramp('#7c4a92') : ramp('#b07c52');
  const cx = 170;
  const cy = 224;
  const again = rng(9);
  const arms = Array.from({ length: 11 }, (_, i) => ({ turn: (i / 11) * Math.PI * 2 + again() * 0.4, len: 96 + again() * 52, wave: again() * 6 }));
  arms.sort((a, b) => Math.sin(a.turn) - Math.sin(b.turn));
  const draw = (list: typeof arms) => {
    for (const { turn, len, wave } of list) {
      let [px, py] = [cx, cy];
      for (let t = 0.04; t <= 1.001; t += 0.04) {
        const a = turn + Math.sin(t * 5 + wave) * 0.3;
        const x = cx + Math.cos(a) * len * t;
        const y = cy + Math.sin(a) * len * t * 0.5 - Math.sin(t * Math.PI) * 14;
        const r = 15 * (1 - t) + 2;
        p.ball(x, y + r * 0.8, r + 1, r * 0.5, [INK, INK]);
        p.limb(px, py, x, y, r + 0.6, r, c, barkLines);
        [px, py] = [x, y];
      }
    }
  };
  draw(arms.filter((a) => Math.sin(a.turn) < 0));
  const tall = heart ? 148 : 112;
  let [px, py] = [cx, cy];
  for (let t = 0; t <= 1; t += 0.05) {
    const x = cx + Math.sin(t * 4) * 10;
    const y = cy - t * tall;
    p.limb(px, py, x, y, 35 - t * 12, 34 - t * 12, c, (bx, by) => (hash((bx + by * 0.15) >> 2, by >> 5, 6) - 0.5) * 0.46 + (hash((bx + by * 0.12) | 0, by >> 4, 8) < 0.16 ? -0.24 : 0));
    [px, py] = [x, y];
  }
  draw(arms.filter((a) => Math.sin(a.turn) >= 0));
  // A hollow with a face-like glow.
  p.ball(cx + 4, cy - 40, 15, 20, [INK, INK, c[0]]);
  p.ball(cx + 5, cy - 38, blighted ? 7 : 5, blighted ? 10 : 6, ramp(blighted ? '#ff7ad0' : '#ffe27a'));
  if (blighted) {
    for (let i = 0; i < 7; i++) {
      const turn = -Math.PI / 2 + (i - 3) * 0.42;
      let [bx, by] = [px, py];
      for (let t = 0.1; t <= 1; t += 0.1) {
        const x = px + Math.cos(turn + Math.sin(t * 6 + i) * 0.16) * 74 * t;
        const y = py + Math.sin(turn) * 58 * t;
        p.limb(bx, by, x, y, 9.5 * (1 - t) + 1.6, 9 * (1 - t) + 1, c, barkLines);
        [bx, by] = [x, y];
      }
    }
    const glow = ramp('#ff7ad0');
    const rand = rng(77);
    for (let i = 0; i < 16; i++) {
      const x = cx - 20 + rand() * 40;
      const y = cy + 6 - rand() * tall * 0.95;
      if (!p.get(x, y)) continue;
      p.ball(x, y, 4.4, 5.4, [c[0], c[0]]);
      p.ball(x, y, 2.8, 3.8, glow);
    }
    for (let i = 0; i < 10; i++) {
      const a = arms[i % arms.length];
      const x = cx + Math.cos(a.turn) * a.len * 0.6;
      const y = cy + Math.sin(a.turn) * a.len * 0.3 - 12;
      p.poly([[x - 3, y + 6], [x + rand() * 6 - 3, y - 10 - rand() * 8], [x + 4, y + 6]], ramp('#c77af0'));
    }
  } else {
    const leaf = heart ? foliage('#96783a', '#fff0a8') : foliage('#2f6c4a', '#c4e47a');
    const rand = rng(300);
    const r = heart ? 92 : 78;
    const top = py + 4;
    const lobes: [number, number, number][] = [[0, 0.1, 0.6]];
    for (let i = 0; i < 9; i++) lobes.push([Math.cos(i * 0.7) * 0.62, Math.sin(i * 0.7) * 0.4, 0.38 + rand() * 0.08]);
    lobes.sort((a, b) => a[1] - b[1]);
    for (const [x, y, s] of lobes) leaves(p, cx + x * r, Math.max(s * r * 0.8 + 4, top - r * 0.2 + y * r * 0.8), s * r, s * r * 0.76, leaf, rand, -y * 0.26 - x * 0.1);
    for (let i = 0; i < 8; i++) {
      const x = cx - 26 + rand() * 52;
      p.limb(x, cy - 30 - rand() * 50, x + 2, cy - 12 - rand() * 24, 2, 1, MOSS);
    }
  }
  return p.outline(0.86);
}

export function tuft(seed: number, colour: RGB): Pix {
  const p = new Pix(28, 28);
  const rand = rng(seed);
  const c = ramp(colour, 0.85);
  for (let i = 0; i < 15; i++) {
    const tall = 11 + rand() * 14;
    const lean = (i - 7) * 0.75 + (rand() - 0.5) * 3;
    for (let k = 0; k < tall; k++) {
      const t = k / tall;
      const x = 6 + i * 1.1 + lean * t * t;
      p.set(x, 27 - k, c[Math.min(5, Math.floor(t * 5 + rand() * 0.6))]);
      if (t < 0.55) p.set(x + 1, 27 - k, c[Math.floor(t * 3)]);
    }
  }
  if (seed % 2) for (let i = 0; i < 3; i++) p.ball(7 + i * 6 + rand() * 3, 6 + rand() * 7, 1.4, 2.6, ramp(mixRGB(colour, [255, 236, 170], 0.7)));
  return p;
}

/** One stalk of the wall that closes off a root during its fight. */
export function briar(n: number): Pix {
  const p = new Pix(34, 64);
  const c = ramp(n % 2 ? '#8a4aa8' : '#6a3c8c');
  const rand = rng(40 + n);
  const tall = 38 + n * 7;
  let [px, py] = [17, 61];
  for (let t = 0.1; t <= 1.001; t += 0.1) {
    const x = 17 + Math.sin(t * 5 + n * 2) * 5 * t;
    const y = 61 - t * tall;
    p.limb(px, py, x, y, 6 * (1 - t) + 1.4, 5.4 * (1 - t) + 0.7, c, barkLines);
    if (t < 0.9) {
      const side = rand() < 0.5 ? -1 : 1;
      p.poly([[x, y - 2], [x + side * (7 + rand() * 4), y - 5 - rand() * 4], [x, y + 3]], ramp('#d8a8e8'));
    }
    [px, py] = [x, y];
  }
  for (const side of [-1, 1]) p.limb(17, 58, 17 + side * 9, 61, 3, 1, c);
  return p.outline(0.85);
}

// ---- things people made ----

export function tent(): Pix {
  const p = new Pix(120, 78);
  const cloth = ramp('#d9622b');
  const pale = ramp('#ffdca4');
  p.poly([[60, 4], [116, 70], [4, 70]], cloth, (x, y) => {
    const stripe = Math.floor(Math.abs(x - 60) / (4 + y * 0.12)) % 2;
    return 0.72 - (x - 60) * 0.006 - stripe * 0.14 + (hash(x >> 1, y >> 3, 3) - 0.5) * 0.1;
  });
  for (let y = 6; y < 70; y++) {
    const half = (y - 4) * 0.36;
    for (let x = -half; x <= half; x++) p.tone(60 + x, y, pale, 0.76 - x * 0.012 - (Math.abs(x) > half - 2 ? 0.25 : 0));
    const open = (y - 18) * 0.24;
    for (let x = -open; x <= open; x++) p.set(60 + x, y, y > 58 ? pack([88, 48, 48]) : pack([52, 28, 46]));
  }
  p.limb(60, 2, 60, 12, 1.4, 1.4, WOOD);
  p.poly([[61, 1], [78, 4], [61, 9]], ramp('#4fd6c4'));
  for (const [x, dx] of [[6, -4], [114, 4]]) { p.line(x, 66, x + dx, 73, pale[4]); p.limb(x + dx, 70, x + dx, 75, 1.2, 1.2, WOOD); }
  for (const x of [30, 88]) { p.rect(x, 50, 9, 9, pale[2]); p.rect(x + 1, 51, 7, 7, ramp('#4f86c4')[3]); p.line(x, 50, x + 8, 58, pale[5]); }
  p.ball(52, 72, 9, 3.4, ramp('#7a8fc4'));
  p.ball(44, 71, 3.5, 3.6, pale);
  return p.outline();
}

export function fire(frame: number): Pix {
  const p = new Pix(56, 60);
  for (let i = 0; i < 9; i++) p.ball(28 + Math.cos(i * 0.7) * 20, 51 + Math.sin(i * 0.7) * 5, 4.4, 3.6, STONE);
  p.limb(14, 52, 40, 44, 3.2, 3, WOOD, barkLines);
  p.limb(42, 52, 16, 44, 3.2, 3, WOOD, barkLines);
  const t = (frame / 6) * Math.PI * 2;
  const layers: [string, number, number][] = [['#e8482a', 15, 40], ['#ff8a30', 11, 31], ['#ffc840', 7.5, 22], ['#fff4c0', 4, 12]];
  for (const [colour, w, h] of layers) {
    const c = ramp(colour, 0.4);
    for (let y = 0; y < h; y++) {
      const k = y / h;
      const half = w * Math.sin(Math.min(1, k * 1.5 + 0.35) * Math.PI * 0.62) * (1 - k ** 2.2);
      const sway = Math.sin(t + k * 5) * k * 5;
      for (let x = -half; x <= half; x++) p.tone(28 + x + sway, 49 - y, c, 0.55 + (hash(x | 0, y + frame * 7, 3) - 0.5) * 0.3);
    }
  }
  for (let i = 0; i < 4; i++) p.rect(16 + ((i * 11 + frame * 5) % 26), 14 - ((i * 7 + frame * 4) % 13), 2, 2, pack([255, 214, 110]));
  return p.outline(0.35);
}

export function shrine(lit: boolean): Pix {
  const p = new Pix(96, 104);
  const rough = (x: number, y: number) => (hash(x >> 1, y >> 1, 12) - 0.5) * 0.2;
  const block = (x: number, y: number, w: number, h: number, k = 0) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) p.tone(x + i, y + j, STONE, 0.74 - (i / w) * 0.22 - (j / h) * 0.3 + k + rough(x + i, y + j) + (j === 0 ? 0.25 : 0));
    p.rect(x, y + h - 1, w, 1, STONE[0]);
  };
  block(4, 88, 88, 12, -0.1);
  block(12, 78, 72, 11);
  for (const x of [16, 66]) {
    block(x, 32, 14, 47);
    for (let y = 40; y < 78; y += 11) p.rect(x, y, 14, 1, STONE[1]);
    block(x - 3, 28, 20, 6, 0.1);
    block(x - 3, 73, 20, 6);
  }
  const stem = ramp(lit ? '#3fc9b0' : '#4c4766');
  p.ball(48, 56, 15, 21, lit ? ramp('#1e5a66') : [STONE[0], STONE[1]]);
  // The seed inside opens once the shrine wakes.
  p.ball(48, 60, 8, 11, stem);
  p.ball(46, 56, 3, 4, lit ? [WHITE, WHITE] : [stem[4], stem[4]]);
  if (lit) {
    for (const side of [-1, 1]) { p.limb(48, 50, 48 + side * 9, 40, 2, 1, MOSS); p.ball(48 + side * 11, 39, 5, 3, MOSS); }
    for (const [x, y] of [[36, 46], [60, 50], [40, 72], [57, 68]]) p.rect(x, y, 2, 2, pack([190, 255, 236]));
  }
  p.poly([[48, 2], [88, 24], [88, 30], [8, 30], [8, 24]], STONE, (x, y) => 0.92 - (y - 2) * 0.014 - (x - 8) * 0.0035 + rough(x, y) - ((y % 7) === 0 ? 0.16 : 0));
  p.ball(48, 19, 5, 5, lit ? ramp('#8ff0dc') : [STONE[1], STONE[2]]);
  for (const [x, y, r] of [[18, 25, 8], [30, 17, 6], [78, 28, 6], [14, 90, 7], [72, 80, 6], [88, 90, 5]]) p.ball(x, y, r, r * 0.45, MOSS);
  for (const [x, len] of [[14, 14], [20, 22], [80, 17]]) for (let y = 0; y < len; y++) { p.set(x + Math.sin(y * 0.6) * 1.4, 28 + y, MOSS[2]); if (y % 4 === 1) p.rect(x + (y % 8 < 4 ? 1 : -2), 28 + y, 2, 2, MOSS[4]); }
  return p.outline();
}

export function chest(open: boolean): Pix {
  const p = new Pix(52, 48);
  const gold = ramp('#f0b84a');
  const plank = (x: number, y: number) => ((x - 6) % 8 === 0 ? -0.3 : 0) + (hash(x >> 1, y, 5) - 0.5) * 0.12;
  if (open) {
    p.poly([[7, 4], [45, 4], [48, 20], [4, 20]], WOOD, (x, y) => 0.42 + plank(x, y));
    p.rect(6, 17, 40, 7, INK);
    for (const [x, y] of [[13, 20], [22, 18], [31, 20], [39, 19]]) p.ball(x, y, 4, 2.6, gold);
  } else {
    p.poly([[5, 23], [8, 9], [15, 4], [37, 4], [44, 9], [47, 23]], WOOD, (x, y) => 0.95 - (y - 4) * 0.026 + plank(x, y));
  }
  for (let y = 23; y < 44; y++) for (let x = 5; x < 47; x++) p.tone(x, y, WOOD, 0.7 - (y - 23) * 0.017 - (x - 5) * 0.004 + plank(x, y));
  p.rect(4, 22, 44, 3, gold[3]);
  p.rect(4, 22, 44, 1, gold[5]);
  p.rect(4, 41, 44, 3, gold[2]);
  for (const x of [8, 40]) { p.rect(x, open ? 24 : 7, 4, open ? 20 : 37, gold[3]); p.rect(x, open ? 24 : 7, 1, open ? 20 : 37, gold[5]); p.rect(x + 1, 30, 2, 2, gold[0]); }
  if (!open) { p.ball(26, 26, 5, 6, gold); p.rect(25, 25, 2, 4, INK); }
  return p.outline();
}

// ---- small things ----

export function arrow(): Pix {
  const p = new Pix(30, 9);
  p.line(3, 4, 23, 4, WOOD[4]);
  p.line(3, 5, 23, 5, WOOD[1]);
  p.poly([[21, 1], [29, 4.5], [21, 8]], ramp('#d6e2f0'));
  for (let i = 0; i < 4; i++) { p.line(1 + i * 2, 1, 4 + i * 2, 4, pack([246, 234, 210])); p.line(1 + i * 2, 8, 4 + i * 2, 5, pack([200, 176, 150])); }
  return p;
}

export function bolt(core: string, edge: string, frame: number): Pix {
  const p = new Pix(30, 20);
  for (let i = 0; i < 5; i++) p.ball(12 - i * 2.4, 10 + Math.sin(frame * 1.6 + i * 1.4) * (1 + i * 0.5), 7 - i * 1.2, 6 - i, ramp(edge));
  p.ball(18, 10, 7.5, 7.5, ramp(edge));
  p.ball(19, 9.5, 4.6, 4.6, ramp(core));
  p.rect(18, 7, 2, 2, WHITE);
  return p.outline(0.4);
}

export function seedShot(): Pix {
  const p = new Pix(22, 12);
  p.ball(12, 6, 7, 4, ramp('#a6e06a'));
  p.limb(7, 6, 1, 3, 1.6, 0.6, MOSS);
  p.rect(12, 3, 4, 1, WHITE);
  return p.outline(0.6);
}

export function heart(): Pix {
  const p = new Pix(20, 19);
  const c = ramp('#ff5470');
  p.poly([[1, 6], [4, 2], [7, 2], [10, 5], [13, 2], [16, 2], [19, 6], [18, 10], [10, 18], [2, 10]], c, (x, y) => 0.85 - x * 0.016 - y * 0.03);
  p.ball(5.5, 5.5, 1.8, 1.6, [WHITE, WHITE]);
  return p.outline();
}

export function bloom(frame: number): Pix {
  const p = new Pix(64, 72);
  const petal = ramp('#a6f0c0');
  const open = Math.min(1, frame / 3);
  for (const side of [-1, 1]) p.poly([[32, 66], [32 + side * 14, 54], [32 + side * 27, 60], [32 + side * 14, 69]], MOSS);
  p.limb(32, 68, 32, 34, 3, 2.2, MOSS);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const d = 5 + open * 11;
    p.ball(32 + Math.cos(a) * d, 24 + Math.sin(a) * d * 0.72, 4 + open * 4, 3.4 + open * 2.6, petal);
  }
  p.ball(32, 23, 7, 6, ramp('#ffe27a'));
  p.ball(30, 21, 2.4, 2, [WHITE, WHITE]);
  return p.outline(0.6);
}
