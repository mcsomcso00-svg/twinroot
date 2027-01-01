// Walls, bridges, traps and everything else in the lands that can be used, broken or walked into.
import type { FieldKind } from '../sim/types';
import type { Biome, FluidKind, PropKind } from '../sim/map';
import { hash, rng } from '../sim/noise';
import { hex, INK, mixRGB, pack, Pix, ramp, type Ramp, type RGB } from './pix';

const WOOD = ramp('#87583f');
const STONE = ramp('#8d8aa2');
const MOSS = ramp('#74a152');
const GOLD = ramp('#f0b84a');
const WHITE = pack([255, 255, 255]);
const pitted = (x: number, y: number) => (hash(x >> 1, y >> 1, 12) - 0.5) * 0.22;

type WallKind = 'hedge' | 'cliff' | 'brick' | 'ice' | 'plank' | 'sand' | 'coral' | 'basalt' | 'spire' | 'crystal' | 'wheels' | 'shop' | 'pillow';
const WALLS: Record<Biome, { kind: WallKind; body: string; top: string }> = {
  meadow: { kind: 'hedge', body: '#4c8a4a', top: '#9cc65a' },
  amber: { kind: 'hedge', body: '#b0602e', top: '#f0a84a' },
  marsh: { kind: 'hedge', body: '#2f6a7a', top: '#78b8b4' },
  slate: { kind: 'cliff', body: '#7c7a92', top: '#8aa06a' },
  heart: { kind: 'hedge', body: '#8a9a4c', top: '#fff2a6' },
  dune: { kind: 'sand', body: '#c98a54', top: '#f0cf8a' },
  oasis: { kind: 'hedge', body: '#3f8a56', top: '#a8d860' },
  ruin: { kind: 'brick', body: '#b89a78', top: '#dcc49a' },
  ash: { kind: 'basalt', body: '#5c5664', top: '#8c8490' },
  frost: { kind: 'ice', body: '#7aa8d8', top: '#eef6ff' },
  ember: { kind: 'basalt', body: '#5a3a44', top: '#8a5048' },
  timber: { kind: 'plank', body: '#94643f', top: '#dcaa6c' },
  tide: { kind: 'coral', body: '#3f8f9a', top: '#8fe0c8' },
  coral: { kind: 'coral', body: '#c8586a', top: '#ffb09a' },
  lunar: { kind: 'crystal', body: '#8088b8', top: '#e4e8fa' },
  gloam: { kind: 'hedge', body: '#3a4a8a', top: '#a8a4f0' },
  dark: { kind: 'spire', body: '#4a3a60', top: '#7a5c96' },
  blight: { kind: 'spire', body: '#6a3468', top: '#c85aa0' },
  clock: { kind: 'wheels', body: '#a8743c', top: '#ffd078' },
  rust: { kind: 'wheels', body: '#7a4a40', top: '#c88050' },
  neon: { kind: 'shop', body: '#4c4668', top: '#8a84b0' },
  cotton: { kind: 'pillow', body: '#d8a8d4', top: '#fff2fa' },
  comet: { kind: 'crystal', body: '#6a7cc8', top: '#f0f6ff' },
  abyss: { kind: 'crystal', body: '#4a3c98', top: '#c8b4ff' },
};

/** One piece of wall. Pieces stand close enough to grow into each other. */
export function wall(biome: Biome, n: number): Pix {
  const p = new Pix(60, 86);
  const { kind, body, top } = WALLS[biome];
  const c = ramp(body);
  const cap = ramp(top);
  const rand = rng(500 + n * 13);
  const foot = 80;
  if (kind === 'brick') {
    const tall = [58, 62, 50, 60][n];
    for (let y = foot - tall; y <= foot; y++) {
      const row = Math.floor((y - foot + 90) / 9);
      for (let x = 7; x < 53; x++) {
        const joint = (y - foot + 90) % 9 === 0 || (x + (row % 2) * 8) % 16 === 0;
        p.tone(x, y, c, 0.66 - (x - 7) * 0.004 - ((y - foot + tall) / tall) * 0.22 + (hash((x + (row % 2) * 8) >> 4, row, n) - 0.5) * 0.18 + pitted(x, y) * 0.6 - (joint ? 0.3 : 0));
      }
    }
    for (let y = 0; y < 9; y++) for (let x = 5; x < 55; x++) if (n !== 2 || x < 24 || x > 40) p.tone(x, foot - tall - 9 + y, cap, 0.86 - y * 0.05 + pitted(x, y));
    if (n === 1) for (let i = 0; i < 18; i++) p.ball(12 + rand() * 14, foot - tall + i * 1.6, 3, 2, MOSS);
    if (n === 3) { p.ball(30, foot - 34, 9, 9, c, { lift: 0.12 }); p.ball(31, foot - 34, 5, 5, [c[0], c[1]]); }
    return p.outline();
  }
  if (kind === 'wheels') {
    // A case of metal with its wheels showing.
    const tall = 46 + (n % 2) * 6;
    for (let y = foot - tall; y <= foot; y++) for (let x = 5; x < 55; x++) p.tone(x, y, c, 0.7 - (x - 5) * 0.005 - ((y - foot + tall) / tall) * 0.26 + pitted(x, y) * 0.6 - ((y - foot + tall) % 23 === 0 ? 0.3 : 0));
    p.rect(3, foot - tall - 6, 54, 8, cap[3]);
    p.rect(3, foot - tall - 6, 54, 2, cap[5]);
    for (let x = 8; x < 54; x += 9) p.ball(x, foot - tall - 1, 1.6, 1.6, cap);
    const wheel = (x: number, y: number, size: number, m: Ramp) => { for (let i = 0; i < 10; i++) { const a = i * 0.628 + n; p.ball(x + Math.cos(a) * size, y + Math.sin(a) * size, 2.4, 2.4, m); } p.ball(x, y, size, size, m); p.ball(x, y, size * 0.62, size * 0.62, [m[0], m[1], m[2]]); for (let i = 0; i < 4; i++) { const a = i * 1.571 + n; p.limb(x, y, x + Math.cos(a) * size * 0.7, y + Math.sin(a) * size * 0.7, 1.5, 1.5, m); } p.ball(x, y, 2.6, 2.6, ramp('#fff0c8')); };
    if (n !== 2) wheel(20 + n * 6, foot - 24, 12, cap); else for (let i = 0; i < 4; i++) p.limb(12 + i * 12, foot - 4, 12 + i * 12, foot - 38, 3, 3, ramp(i % 2 ? top : '#8a8494'));
    if (n % 2) wheel(43, foot - 15, 8, ramp('#8a8494'));
    return p.outline();
  }
  if (kind === 'shop') {
    // A shutter, an awning, or a window with the light on. One in four has a sign.
    const tall = 62;
    for (let y = foot - tall; y <= foot; y++) for (let x = 4; x < 56; x++) p.tone(x, y, c, 0.66 - ((y - foot + tall) / tall) * 0.18 + pitted(x, y) * 0.5 - (x % 26 === 4 ? 0.2 : 0));
    p.rect(2, foot - tall - 5, 56, 7, cap[2]);
    p.rect(2, foot - tall - 5, 56, 2, cap[4]);
    const lit = [[255, 226, 140], [120, 236, 255], [255, 150, 210], [255, 226, 140]][n] as RGB;
    if (n % 2) {
      for (let y = foot - 34; y < foot - 2; y++) p.rect(10, y, 40, 1, pack([116, 110, 142], y % 4 ? 0.9 : 0.6));
      p.rect(14, foot - 54, 12, 12, pack(lit)); p.rect(34, foot - 54, 12, 12, pack([44, 38, 66]));
      p.rect(19, foot - 54, 1, 12, c[0]);
    } else {
      p.rect(9, foot - 32, 42, 30, pack(lit, 0.9));
      p.rect(9, foot - 32, 42, 5, pack(lit, 1.2));
      for (let i = 0; i < 6; i++) p.ball(14 + i * 6.4, foot - 8 - rand() * 4, 3.4, 4, ramp(['#e85a4a', '#5ab0a0', '#f0c04a', '#c86ab8'][(i + n) % 4]));
      p.rect(9, foot - 5, 42, 4, c[1]);
      for (let y = 0; y < 9; y++) for (let x = -y * 0.4; x < 46 + y * 0.8; x++) p.set(7 + x, foot - 42 + y, ramp(Math.floor((x + 40) / 7) % 2 ? '#f4ecf0' : n ? '#3a9ab0' : '#d8485a')[y > 6 ? 1 : 3]);
    }
    if (n === 3 || n === 0) {
      const glow = ramp(n ? '#ff5ac0' : '#5af0ff', 0.5);
      p.rect(n ? 6 : 30, foot - 78, 24, 17, glow[3]);
      p.rect(n ? 8 : 32, foot - 76, 20, 13, pack([30, 24, 50]));
      for (let i = 0; i < 5; i++) { const x = (n ? 10 : 34) + rand() * 12; const y = foot - 74 + rand() * 8; p.rect(x, y, i % 2 ? 5 : 1, i % 2 ? 1 : 5, glow[5]); }
    }
    return p.outline();
  }
  if (kind === 'pillow') {
    for (let i = 0; i < 8; i++) p.ball(9 + ((i * 17) % 44), foot - 9 - (i >> 1) * 10 - rand() * 4, 13 + rand() * 4, 11 + rand() * 2, i > 4 ? cap : c, { bump: (x, y) => (hash(x >> 1, y >> 1, n) - 0.5) * 0.1 });
    p.ball(30, foot - 44, 19, 11, cap);
    if (n === 1) { for (const x of [23, 34]) p.line(x, foot - 24, x + 5, foot - 24, INK); p.ball(31, foot - 18, 2, 1.4, ramp('#ff8ab0')); }
    if (n === 3) for (const [x, y] of [[14, 30], [44, 38]]) p.stamp(['..y..', 'yyyyy', '.yyy.', '.y.y.'], { y: ramp('#ffe27a')[4] }, x, foot - y);
    return p.outline(0.6);
  }
  if (kind === 'plank') {
    // Living trunks grown side by side.
    for (let i = 0; i < 3; i++) {
      const x = 14 + i * 16;
      const tall = 48 + rand() * 20;
      p.limb(x, foot - 6, x + (rand() - 0.5) * 3, foot - tall, 10, 9, c, (bx, by) => (hash(bx >> 1, by >> 4, 6) - 0.5) * 0.34);
      p.ball(x, foot - tall - 2, 9, 5, cap);
      for (const k of [0.7, 0.4]) for (let a = 0; a < 6.3; a += 0.1) p.set(x + Math.cos(a) * 9 * k, foot - tall - 2 + Math.sin(a) * 5 * k, c[2]);
    }
    if (n % 2) p.ball(30, foot - 34, 6, 3, ramp('#e8794a'));
    return p.outline();
  }
  if (kind === 'sand') {
    // The steep side of a dune, with sand running down it.
    const tall = 34 + n * 3;
    for (let x = 0; x < 60; x++) {
      const top = foot - tall - Math.sin((x / 59) * Math.PI) * 6 + Math.sin(x * 0.2 + n * 2) * 2;
      for (let y = Math.round(top); y <= foot; y++) {
        const k = (y - top) / (foot - top);
        p.tone(x, y, k < 0.14 ? cap : c, k < 0.14 ? 0.9 : 0.72 - k * 0.34 + Math.sin(x * 0.55 + Math.sin(y * 0.16 + n) * 2.4) * 0.07 + pitted(x, y) * 0.4);
      }
    }
    // No outline: neighbouring pieces run into one long dune.
    return p;
  }
  if (kind === 'coral') {
    p.ball(30, foot - 12, 28, 14, c, { bump: (x, y) => (hash(x >> 2, y >> 2, n) - 0.5) * 0.34 });
    if (n % 2) {
      for (let i = 0; i < 7; i++) {
        let [x, y] = [10 + i * 6.6, foot - 14];
        for (let k = 0; k < 5; k++) { const [nx, ny] = [x + (rand() - 0.5) * 9, y - 7 - rand() * 4]; p.limb(x, y, nx, ny, 5 - k * 0.7, 4.4 - k * 0.7, i % 2 ? cap : c); [x, y] = [nx, ny]; }
        p.ball(x, y, 3, 3, cap, { lift: 0.2 });
      }
    } else {
      for (const [x, y, w, h] of [[18, foot - 24, 17, 17], [42, foot - 22, 16, 15], [30, foot - 40, 18, 16]]) {
        p.ball(x, y, w, h, n ? cap : c, { bump: (px, py) => (Math.abs(Math.sin(px * 0.55 + Math.sin(py * 0.4 + n) * 2)) < 0.3 ? -0.24 : 0.06) });
      }
    }
    for (let i = 0; i < 4; i++) p.ball(8 + rand() * 44, foot - 4 - rand() * 12, 3, 2.4, ramp(['#ffd070', '#ff8aa0', '#b89aff'][i % 3]));
    return p.outline(0.7);
  }
  if (kind === 'basalt') {
    const hot = biome === 'ember';
    for (let i = 0; i < 5; i++) {
      const x = 5 + i * 11 + (rand() - 0.5) * 3;
      const tall = 34 + rand() * 30;
      p.poly([[x - 6, foot], [x - 6, foot - tall], [x, foot - tall - 3], [x + 6, foot - tall], [x + 6, foot]], c, (px, py) => (px < x - 1 ? 0.78 : 0.4) + pitted(px, py) * 0.7 - (Math.round(foot - py) % 17 === 0 ? 0.16 : 0));
      p.ball(x, foot - tall, 6, 3.4, cap, { lift: 0.1 });
      if (hot && rand() < 0.6) for (let y = foot - 2; y > foot - 6 - rand() * 18; y--) p.set(x + 6, y, ramp('#ff8a30')[3 + (y % 3)]);
    }
    return p.outline();
  }
  if (kind === 'spire' || kind === 'crystal') {
    const clear = kind === 'crystal';
    p.ball(30, foot - 6, 28, 9, c, { bump: pitted });
    for (let i = 0; i < 6; i++) {
      const x = 6 + ((i * 23) % 50);
      const tall = (clear ? 26 : 34) + rand() * 34;
      const w = 7 + rand() * 5;
      const lean = (rand() - 0.5) * (clear ? 14 : 5);
      p.poly([[x - w, foot - 2], [x + lean - (clear ? w * 0.6 : 1), foot - tall + (clear ? 7 : 0)], [x + lean, foot - tall - 3], [x + lean + (clear ? w * 0.6 : 1), foot - tall + (clear ? 7 : 0)], [x + w, foot - 2]], clear && i % 2 ? cap : c,
        (px, py) => (px < x + lean * 0.5 ? 0.78 : 0.4) + (clear ? 0 : pitted(px, py) - (Math.round(py + px * 0.3) % 9 === 0 ? 0.12 : 0)));
      if (!clear && i % 2) p.ball(x + lean * 0.6, foot - tall * 0.6, 3, 5, cap);
    }
    if (biome === 'blight') for (let i = 0; i < 4; i++) p.ball(10 + rand() * 40, foot - 10 - rand() * 30, 3.4, 3.4, ramp('#ff7ac0'));
    if (biome === 'dark' && n === 2) for (const x of [24, 32]) p.ball(x, foot - 26, 2, 1.6, ramp('#ffe27a'));
    return p.outline();
  }
  if (kind === 'hedge') {
    for (let i = 0; i < 9; i++) p.ball(14 + rand() * 32, foot - 10 - rand() * 36, 12 + rand() * 4, 11, c, { bump: (x, y) => (hash(x >> 1, y >> 1, n) - 0.5) * 0.44 });
    for (let i = 0; i < 5; i++) p.ball(14 + i * 8, foot - 46 - rand() * 8, 9, 7, cap, { bump: (x, y) => (hash(x >> 1, y >> 1, n + 3) - 0.5) * 0.4 });
    for (let i = 0; i < 26; i++) { const [x, y] = [8 + rand() * 44, foot - 4 - rand() * 52]; if (p.get(x, y)) { p.rect(x, y, 3, 1, cap[3]); p.rect(x, y + 1, 2, 1, c[1]); } }
    return p.outline(0.7);
  }
  const ice = kind === 'ice';
  const peaks = 3;
  for (let i = 0; i < peaks; i++) {
    const x = 15 + i * 15 + (rand() - 0.5) * 6;
    const tall = 46 + rand() * 22;
    const w = 15 + rand() * 3;
    p.poly([[x - w, foot], [x - w * 0.8, foot - tall * 0.66], [x - 4, foot - tall], [x + w * 0.5, foot - tall * 0.9], [x + w, foot - tall * 0.5], [x + w, foot]], c, (px, py) => {
      const face = px < x + (py % 23) * 0.3 ? 0.16 : -0.12;
      return 0.56 + face - (py - foot + tall) * 0.004 + pitted(px, py) + (hash(px >> 3, py >> 4, n + i) - 0.5) * 0.16;
    });
    if (ice) p.limb(x - 6, foot - tall + 10, x - 9, foot - 14, 1.6, 0.8, [WHITE, WHITE]);
    p.ball(x, foot - tall + 5, w * 0.8, 5, cap, { bump: pitted });
  }
  if (biome === 'ember') for (let i = 0; i < 4; i++) { let [x, y] = [14 + rand() * 32, foot - 40]; for (let k = 0; k < 6; k++) { const [nx, ny] = [x + (rand() - 0.5) * 9, y + 6]; p.limb(x, y, nx, ny, 1.2, 0.8, ramp('#ff8a30')); [x, y] = [nx, ny]; } }
  return p.outline();
}

export function bridge(len: number, stone: boolean): Pix {
  const p = new Pix(len * 2, 84);
  const c = stone ? ramp('#a89a90') : WOOD;
  p.rect(0, 14, p.w, 58, INK);
  for (let x = 0; x < p.w; x += 12) {
    const off = Math.floor(hash(x, 1, 3) * 4);
    for (let y = 10 + off; y < 71 - Math.floor(hash(x, 2, 3) * 4); y++) for (let i = 0; i < 11; i++) p.tone(x + i, y, c, 0.66 - i * 0.02 + (hash(x, y >> 3, 7) - 0.5) * 0.2 + (hash(x + i, 1, 5) < 0.2 ? -0.16 : 0));
    if (hash(x, 5, 3) < 0.16) p.rect(x + 1, 26, 9, 16, INK);
  }
  for (const y of [8, 72]) {
    p.limb(4, y, p.w - 5, y, 2.6, 2.6, stone ? STONE : ramp('#c8a070'));
    for (let x = 8; x < p.w; x += 36) p.ball(x, y - 2, 5, 6, stone ? STONE : WOOD);
  }
  return p.outline(0.6);
}

export function prop(kind: PropKind, n = 0): Pix {
  const p = new Pix(40, 48);
  if (kind === 'pot') {
    const c = ramp(n ? '#c8744a' : '#5a8fa8');
    p.ball(20, 31, 13, 13, c, { bump: (_, y) => (y % 7 === 0 ? 0.14 : 0) });
    for (let x = 10; x <= 30; x += 4) p.poly([[x - 2, 29], [x, 25], [x + 2, 29]], ramp('#f0dcae'));
    p.rect(14, 15, 12, 5, c[2]);
    p.ball(20, 15, 9, 3, c);
    p.ball(20, 15, 6, 1.6, [INK, INK]);
  } else if (kind === 'crate') {
    for (let y = 12; y < 43; y++) for (let x = 5; x < 36; x++) p.tone(x, y, WOOD, (y < 21 ? 0.86 : 0.6) - (x - 5) * 0.006 - (y > 21 && (y - 21) % 7 === 0 ? 0.3 : 0) - (y < 21 && (x - 5) % 8 === 0 ? 0.26 : 0) + pitted(x, y) * 0.5);
    for (const x of [5, 32]) p.rect(x, 21, 4, 22, WOOD[4]);
    p.rect(5, 20, 31, 2, WOOD[1]);
    p.line(9, 40, 31, 23, WOOD[4]);
    p.line(9, 41, 31, 24, WOOD[4]);
  } else if (kind === 'crystal') {
    const c = ramp(n ? '#c77af0' : '#6fe0f0');
    p.ball(20, 41, 15, 5, STONE);
    for (const [x, lean, tall, w] of [[11, -7, 20, 4], [29, 7, 22, 4.4], [16, -2, 31, 5.4], [23, 2, 36, 6]]) {
      p.poly([[x - w, 41], [x + lean - w, 41 - tall + 7], [x + lean, 41 - tall], [x + lean + w, 41 - tall + 7], [x + w, 41]], c, (px) => (px < x + lean * 0.5 ? 0.86 : 0.42));
      p.line(x + lean - 1, 41 - tall + 4, x - 1, 38, WHITE);
    }
  } else {
    const c = ramp('#b8443a');
    for (const [x, y, r] of [[20, 30, 12], [11, 34, 6], [29, 35, 6]]) p.ball(x, y, r, r * 0.95, c, { bump: (a, b) => (hash(a >> 2, b >> 2, 5) < 0.18 ? 0.34 : 0) });
    p.ball(20, 31, 5, 6, ramp('#ffb04a'));
    p.ball(20, 31, 2, 3, [WHITE, WHITE]);
    p.limb(20, 19, 24, 9, 2, 1.4, MOSS);
    p.ball(25, 7, 3, 3, ramp('#ffe27a'));
  }
  return p.outline();
}

/** A mushroom that throws people. */
export function spring(pressed: boolean): Pix {
  const p = new Pix(60, 46);
  const drop = pressed ? 8 : 0;
  p.limb(30, 38, 30, 24 + drop, 8, 7, ramp('#f0dcc4'));
  p.ball(30, 22 + drop, 26, 14 - drop * 0.4, ramp('#e85d86'), { keep: (_, y) => y < 28 + drop });
  for (const [x, y, r] of [[18, 17, 4], [32, 13, 5], [44, 20, 3.6], [26, 23, 2.6]]) p.ball(x, y + drop, r, r * 0.7, ramp('#fff3dc'));
  p.ball(30, 27 + drop, 22, 3, ramp('#f0dcc4'), { lift: -0.2 });
  return p.outline();
}

export function trap(state: 'rest' | 'warn' | 'on', fire: boolean): Pix {
  const p = new Pix(72, 72);
  const plate = ramp(fire ? '#5a4650' : '#8a8294');
  for (let y = 24; y < 64; y++) for (let x = 8; x < 64; x++) if (Math.abs(x - 36) + Math.abs(y - 44) < 42) p.tone(x, y, plate, 0.6 - (x - 8) * 0.004 - (x % 14 === 8 || y % 13 === 11 ? 0.26 : 0) + pitted(x, y) * 0.7);
  for (const [x, y] of [[22, 34], [36, 34], [50, 34], [22, 47], [36, 47], [50, 47], [29, 58], [43, 58]]) {
    p.ball(x, y, 4, 2.6, [INK, INK]);
    if (fire) { if (state !== 'rest') p.ball(x, y, 3, 2, ramp('#ff8a30')); continue; }
    const tall = state === 'on' ? 24 : state === 'warn' ? 5 : 0;
    if (tall) p.poly([[x - 3, y + 1], [x, y - tall], [x + 3, y + 1]], ramp('#d6e2f0'), (px) => (px < x ? 0.92 : 0.45));
  }
  if (fire && state === 'on') for (const [x, y, h] of [[22, 38, 24], [50, 38, 26], [36, 50, 38], [28, 60, 22], [44, 60, 24]]) for (const [colour, k] of [['#e8482a', 1], ['#ffb03a', 0.66], ['#fff4c0', 0.32]] as [string, number][]) p.poly([[x - 7 * k, y], [x - 5 * k, y - h * k * 0.5], [x + 1, y - h * k], [x + 6 * k, y - h * k * 0.45], [x + 7 * k, y]], ramp(colour, 0.4));
  return p.outline(0.6);
}

export function plate(down: boolean): Pix {
  const p = new Pix(64, 46);
  const c = ramp('#a89ac0');
  p.ball(32, 26, 28, 15, [c[0], c[1]]);
  p.ball(32, down ? 26 : 21, 24, 12, c, { bump: pitted });
  const mark = pack(down ? [150, 255, 224] : [92, 74, 120]);
  for (let a = 0; a < 6.3; a += 0.03) p.rect(32 + Math.cos(a) * 15, (down ? 26 : 21) + Math.sin(a) * 7, 2, 1, mark);
  p.rect(30, down ? 23 : 18, 4, 6, mark);
  return p.outline(0.7);
}

/** Bars across a vault. */
export function bars(): Pix {
  const p = new Pix(52, 80);
  const c = ramp('#6a5a88');
  for (const x of [8, 20, 32, 44]) { p.limb(x, 74, x, 14, 3.2, 3, c, pitted); p.poly([[x - 5, 16], [x, 4], [x + 5, 16]], GOLD); }
  for (const y of [28, 56]) p.limb(3, y, 49, y, 2.8, 2.8, c);
  p.ball(26, 42, 7, 7, GOLD);
  p.rect(25, 40, 3, 6, INK);
  return p.outline();
}

export function portal(open: boolean): Pix {
  const p = new Pix(150, 164);
  const c = STONE;
  p.ball(75, 150, 66, 11, c, { bump: pitted });
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) p.ball(75 + s * (54 - i * 1.4), 140 - i * 17, 15 - i * 0.5, 11, c, { bump: pitted });
  for (let i = 0; i <= 8; i++) { const a = Math.PI + (i / 8) * Math.PI; p.ball(75 + Math.cos(a) * 46, 52 + Math.sin(a) * 38, 13, 12, c, { bump: pitted }); }
  const inside = (x: number, y: number) => Math.abs(x - 75) < 37 && (y > 52 ? y < 148 : Math.hypot((x - 75) / 36, (y - 52) / 29) < 1);
  const glow: Ramp = open ? ramp('#6f5ae0') : [INK, c[0]];
  for (let y = 20; y < 148; y++) for (let x = 36; x < 114; x++) if (inside(x, y)) p.tone(x, y, glow, open ? 0.5 + Math.sin(Math.hypot(x - 75, (y - 86) * 0.7) * 0.3 + Math.atan2(y - 86, x - 75) * 2) * 0.32 : 0.4 + pitted(x, y));
  if (open) for (let i = 0; i < 26; i++) { const [x, y] = [42 + hash(i, 1, 3) * 66, 30 + hash(i, 2, 3) * 112]; if (inside(x, y)) p.rect(x, y, 2, 2, WHITE); }
  else for (let i = 0; i < 6; i++) p.limb(38, 50 + i * 17, 112, 40 + i * 20, 4, 3, ramp('#6a3c8c'));
  p.ball(75, 14, 10, 10, open ? ramp('#8ff0dc') : c);
  for (const [x, y] of [[20, 100], [128, 74], [36, 30], [110, 24], [14, 146], [132, 148]]) p.ball(x, y, 9, 4, MOSS);
  return p.outline();
}

export function altar(state: 0 | 1): Pix {
  const p = new Pix(110, 92);
  const c = ramp(state ? '#7a7488' : '#7a5a78');
  p.ball(55, 78, 48, 11, c, { bump: pitted });
  p.poly([[22, 76], [28, 46], [82, 46], [88, 76]], c, (x, y) => 0.6 - (x - 22) * 0.004 - (y - 46) * 0.005 + pitted(x, y));
  p.ball(55, 45, 36, 9, c, { lift: 0.14, bump: pitted });
  p.ball(55, 44, 23, 5, [INK, c[0]]);
  for (const s of [-1, 1]) { p.limb(55 + s * 42, 78, 55 + s * 46, 34, 6, 4, c, pitted); p.limb(55 + s * 46, 34, 55 + s * 33, 16, 4, 1, c); }
  if (!state) {
    const flame = ramp('#ff5a8a');
    for (const [x, h] of [[43, 20], [55, 33], [67, 22]]) { p.poly([[x - 7, 44], [x - 4, 44 - h * 0.6], [x + 1, 44 - h], [x + 6, 44 - h * 0.5], [x + 7, 44]], flame); p.poly([[x - 3, 44], [x, 44 - h * 0.55], [x + 4, 44]], ramp('#ffe0b0')); }
  } else p.ball(55, 42, 14, 4, ramp('#8ff0a0'));
  p.ball(55, 62, 8, 8, [INK, INK]);
  p.ball(55, 62, 4, 5, state ? ramp('#8ff0a0') : ramp('#ff5a8a'));
  return p.outline();
}

export function tablet(): Pix {
  const p = new Pix(56, 66);
  p.poly([[9, 60], [7, 18], [18, 6], [38, 5], [48, 17], [47, 60]], STONE, (x, y) => 0.82 - (x - 7) * 0.008 - (y - 5) * 0.005 + pitted(x, y));
  for (let y = 19; y < 50; y += 7) for (let x = 15; x < 40; x += 5) if (hash(x, y, 4) < 0.8) p.rect(x, y, 3, hash(x, y, 5) < 0.5 ? 3 : 1, pack([150, 236, 226]));
  p.ball(14, 58, 9, 4, MOSS);
  p.ball(44, 58, 8, 4, MOSS);
  p.ball(20, 9, 7, 3, MOSS);
  return p.outline();
}

/** A travelling hedgehog with far too much luggage. */
export function merchant(frame: number): Pix {
  const p = new Pix(110, 112);
  const nod = frame ? 1 : 0;
  const coat = ramp('#3f7f9a');
  const fur = ramp('#d8b48a');
  for (let i = 0; i < 22; i++) { const a = Math.PI * (0.62 + (i / 21) * 0.95); p.limb(50 + Math.cos(a) * 14, 66 + Math.sin(a) * 18, 50 + Math.cos(a) * 34, 66 + Math.sin(a) * 38, 4, 0.8, ramp('#6a4a3a')); }
  p.ball(34, 42 + nod, 19, 21, ramp('#b8683c'), { bump: (x) => (x % 9 === 0 ? -0.2 : 0) });
  p.rect(16, 42 + nod, 37, 4, GOLD[3]);
  p.limb(16, 22 + nod, 52, 16 + nod, 5, 5, ramp('#e8d2a0'));
  p.limb(58, 26, 58, 8, 1.4, 1.4, WOOD);
  p.ball(58, 28 + nod, 7, 8, ramp('#ffb04a'));
  p.ball(58, 28 + nod, 3, 4, [WHITE, WHITE]);
  p.ball(58, 80, 20, 23, coat);
  p.poly([[44, 82], [74, 82], [82, 104], [36, 104]], coat);
  p.rect(56, 74, 3, 28, GOLD[3]);
  p.ball(67, 54 + nod, 16, 15, fur);
  p.limb(76, 58 + nod, 87, 60 + nod, 6, 3, fur);
  p.ball(89, 60 + nod, 3, 3, [INK, INK]);
  p.ball(72, 52 + nod, 2.6, 3.4, [INK, INK]);
  p.rect(71, 50 + nod, 1, 1, WHITE);
  p.ball(58, 43 + nod, 5, 6, fur);
  p.poly([[46, 46 + nod], [60, 30 + nod], [82, 40 + nod], [86, 47 + nod]], ramp('#8a3c5a'));
  p.limb(66, 78, 80, 84, 5, 4, coat);
  p.ball(82, 84, 4.4, 4.4, fur);
  p.ball(85, 78, 5, 5, ramp('#c77af0'));
  for (const x of [48, 70]) p.ball(x, 105, 9, 4, WOOD);
  return p.outline();
}

/** What is left on the ground after some attacks. */
export function puddle(kind: FieldKind, frame: number): Pix {
  const p = new Pix(96, 80);
  const c = ramp({ slime: '#3fa9a6', fire: '#e8602a', sand: '#c98a54', void: '#5a2a86', ice: '#9ad8f4', ink: '#2c2450' }[kind]);
  const lump = (a: number) => 1 + Math.sin(a * 3 + frame) * 0.07 + Math.sin(a * 5 - frame * 2) * 0.05;
  for (let y = 0; y < 80; y++) for (let x = 0; x < 96; x++) {
    const [nx, ny] = [(x - 48) / 44, (y - 40) / 36];
    const d = Math.hypot(nx, ny) / lump(Math.atan2(ny, nx));
    if (d < 1) p.tone(x, y, c, 0.36 + d * 0.34 + (hash(x >> 1, y >> 1, frame + 2) - 0.5) * 0.24 + (kind === 'sand' ? Math.sin(d * 20 + Math.atan2(ny, nx) * 3 - frame) * 0.2 : 0), 1);
  }
  const top = { slime: '#d0fff0', fire: '#ffe08a', sand: '#ffe8b8', void: '#ff8af0', ice: '#ffffff', ink: '#6a5ac8' }[kind];
  for (let i = 0; i < 9; i++) { const x = 18 + hash(i, frame, 6) * 60; const y = 16 + hash(i, frame, 7) * 46; p.ball(x, y, 2.6, 2.2, ramp(top, 0.4)); }
  if (kind === 'ice') for (let i = 0; i < 6; i++) { const x = 16 + hash(i, 1, 9) * 60; const y = 20 + hash(i, 2, 9) * 40; p.line(x - 8, y + 4, x + 6, y - 4, pack([255, 255, 255])); p.line(x + 6, y - 4, x + 12, y + 3, pack([210, 244, 255])); }
  if (kind === 'fire') for (let i = 0; i < 7; i++) { const x = 16 + i * 10; const y = 40 + Math.sin(i * 2.4) * 15; const h = 14 + hash(i, frame, 8) * 14; p.poly([[x - 5, y], [x + 1, y - h], [x + 5, y]], ramp('#ffb03a', 0.5)); }
  return p;
}

export const FLUIDS: Record<FluidKind, string> = { water: '#468caa', lava: '#ff7a30', pit: '#2a1e3c' };
export const wallTone = (biome: Biome) => WALLS[biome].body;
/** Colour of the top of solid mass behind the walls. */
export const massTone = (biome: Biome): RGB => { const { kind, body, top } = WALLS[biome]; return mixRGB(hex(body), hex(top), kind === 'sand' ? 0.7 : kind === 'spire' ? 0.1 : 0.3); };

/** The notice board of a camp: paper, pins and an arrow that points somewhere. */
export function board(): Pix {
  const p = new Pix(72, 78);
  for (const x of [14, 57]) p.limb(x, 74, x, 20, 3, 3, WOOD);
  p.poly([[5, 14], [67, 11], [67, 50], [5, 52]], WOOD, (x, y) => 0.72 - ((y + (x >> 4)) % 9 === 0 ? 0.3 : 0));
  p.poly([[1, 12], [36, 1], [71, 10], [70, 15], [36, 7], [2, 17]], ramp('#c8503a'), (x) => (x % 7 === 0 ? 0.4 : 0.75));
  const paper = ramp('#fff4d8', 0.7);
  for (const [x, y, w, h] of [[10, 19, 20, 24], [34, 17, 14, 14], [51, 18, 12, 17], [35, 34, 15, 13]]) {
    p.rect(x, y, w, h, paper[4]);
    p.rect(x, y + h - 1, w, 1, paper[2]);
    p.rect(x + (w >> 1), y - 1, 2, 2, ramp('#e8362e')[3]);
    for (let n = 4; n < h - 4; n += 3) p.rect(x + 3, y + n, w - 6 - (n % 2) * 3, 1, paper[1]);
  }
  p.poly([[13, 33], [22, 33], [22, 29], [28, 35], [22, 41], [22, 37], [13, 37]], ramp('#e8362e'));
  p.ball(12, 73, 8, 4, MOSS);
  p.ball(59, 73, 7, 4, MOSS);
  return p.outline();
}
