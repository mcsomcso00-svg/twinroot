// All bosses. Each has its own body, drawn for a calm, a warning and a striking pose.
import { hash } from '../sim/noise';
import type { BossId } from '../sim/types';
import type { Pose } from './foes';
import { BEASTS } from './beasts';
import { PAD, reshape } from './forms';
import { INK, pack, Pix, ramp, type Ramp } from './pix';

export const BOSS_FRAMES = 4;
const WHITE = pack([255, 255, 255]);
const ANGER = pack([255, 92, 74]);
const TAU = Math.PI * 2;
type Painter = (pose: Pose, t: number, late: boolean) => Pix;

const rough = (x: number, y: number) => (hash(x >> 1, y >> 3, 6) - 0.5) * 0.34 + (hash(x, y >> 5, 8) < 0.14 ? -0.22 : 0);
const pitted = (x: number, y: number) => (hash(x >> 1, y >> 1, 12) - 0.5) * 0.2;
const eye = (p: Pix, x: number, y: number, r: number, colour: number, wide = 1) => {
  p.ball(x, y, r * 1.5, r * 1.35 * wide, [INK, INK]);
  p.ball(x, y, r, r * wide, [colour, colour]);
  p.rect(x - r * 0.5, y - r * 0.6, 2, 2, WHITE);
};
const teeth = (p: Pix, x: number, y: number, half: number, step: number, tall: number, c: Ramp) => {
  for (let i = -half; i <= half; i += step) p.poly([[x + i - step / 2, y], [x + i + step / 2, y], [x + i, y + tall]], c);
};

/** The three tiles, written by hand. */
const GLYPHS: Record<'red' | 'green' | 'white', string[]> = {
  red: ['.....#.....', '.....#.....', '###########', '#....#....#', '#....#....#', '#....#....#', '###########', '.....#.....', '.....#.....', '.....#.....', '.....#.....'],
  green: ['.#######..#...', '.#...#..##..#.', '..#.#....#.#..', '...##.....##..', '######..######', '.....#..#..#..', '..####..#..##.', '..#....#......', '..#....######.', '..####.##..#..', '.....#...##...', '.....#...#.##.', '.####.###....#'],
  white: ['###########', '#.........#', '#.#######.#', '#.#.....#.#', '#.#.....#.#', '#.#.....#.#', '#.#.....#.#', '#.#.....#.#', '#.#######.#', '#.........#', '###########'],
};
const TILE = { red: '#e0382c', green: '#1f9a54', white: '#3f7ad0' };
type Tile = keyof typeof GLYPHS;
const glyph = (p: Pix, x: number, y: number, kind: Tile, wide: number, colour = ramp(TILE[kind]), size = Math.max(1, Math.round((wide * 11) / GLYPHS[kind][0].length))) => GLYPHS[kind].forEach((row, j) => [...row].forEach((c, i) => { if (c === '#') p.rect(x + (i - row.length / 2) * size, y + (j - GLYPHS[kind].length / 2) * size, size, size, colour[j < 4 ? 3 : 2]); }));

/** A tile standing up: ivory in front, green behind. */
function slab(p: Pix, x: number, y: number, w: number, h: number, lean: number, ivory = ramp('#f4ecd8')) {
  const back = ramp('#2f9a62');
  p.poly([[x - w + 9 + lean, y - 5], [x + w + 9 + lean, y - 5], [x + w + 9, y + h - 4], [x - w + 9, y + h - 4]], back, () => 0.5);
  p.poly([[x - w + lean, y], [x + w + lean, y], [x + w, y + h], [x - w, y + h]], ivory, (px, py) => 0.8 - (px - x + w) * 0.0022 - (py - y) * 0.0016 + (px < x - w + 3 + lean || py < y + 3 ? 0.2 : 0));
}

/** The head of a dragon from the side, looking right unless told otherwise. */
function dragon(p: Pix, x: number, y: number, side: number, skin: Ramp, mane: Ramp, pose: Pose, t: number, k = 1) {
  const at = (dx: number, dy: number): [number, number] => [x + side * dx * k, y + dy * k];
  const open = pose === 'act' ? 9 : pose === 'wind' ? 2 : 4;
  for (let i = 0; i < 6; i++) p.poly([at(-6 - i * 2, -12 + i * 6), at(-27 - (i % 2) * 6, -20 + i * 8 + Math.sin(t + i) * 2), at(-4 - i, -2 + i * 5)], mane);
  for (const d of [0, 7]) { p.limb(...at(-4 + d, -12), ...at(-13 + d, -27), 3.2 * k, 2 * k, ramp('#f0dca8')); p.limb(...at(-13 + d, -27), ...at(-9 + d, -36), 2 * k, 1 * k, ramp('#f0dca8')); p.limb(...at(-13 + d, -27), ...at(-21 + d, -31), 1.6 * k, 0.8 * k, ramp('#f0dca8')); }
  p.ball(...at(16, 10 + open), 14 * k, 5 * k, skin);
  p.ball(...at(15, 5 + open * 0.5), 13 * k, (4 + open) * k * 0.7, [INK, pack([110, 20, 40])]);
  p.ball(x, y, 17 * k, 15 * k, skin, { bump: (px, py) => ((px >> 1) + (py >> 1)) % 4 === 0 ? -0.12 : 0 });
  p.ball(...at(18, 0), 13 * k, 7.5 * k, skin);
  for (let i = 0; i < 4; i++) p.poly([at(10 + i * 5, 5), at(14 + i * 5, 5), at(12 + i * 5, 11)], [WHITE, WHITE]);
  p.ball(...at(28, -3), 3.4 * k, 3 * k, skin, { lift: 0.2 });
  p.ball(...at(29, -3), 1.2 * k, 1.2 * k, [INK, INK]);
  p.ball(...at(5, -6), 6 * k, 5.6 * k, [WHITE, WHITE]);
  p.ball(...at(7, -6), (pose === 'move' ? 2.6 : 3.4) * k, 3 * k, pose === 'move' ? [INK, INK] : [ANGER, ANGER]);
  p.limb(...at(-1, -13), ...at(12, -9), 2.4 * k, 1.8 * k, mane);
  let [wx, wy] = at(27, 1);
  for (let i = 1; i < 7; i++) { const [nx, ny] = at(27 + i * 3.4, 1 + Math.sin(t + i * 0.8) * 4 + i); p.limb(wx, wy, nx, ny, 1.4, 1.1, mane); [wx, wy] = [nx, ny]; }
  p.poly([at(6, 14 + open), at(16, 15 + open), at(9, 27 + open)], mane);
}

/** One of the three: a tile that has grown a dragon. */
function tileDragon(kind: Tile, pose: Pose, t: number, late: boolean): Pix {
  const p = new Pix(160, 172);
  const [cx, foot] = [74, 163];
  const skin = ramp(kind === 'white' ? '#c8d8f0' : TILE[kind]);
  const mane = ramp(kind === 'red' ? '#ffb03a' : kind === 'green' ? '#ffe07a' : '#5a7ad8');
  const lean = pose === 'wind' ? -6 : pose === 'act' ? 8 : Math.sin(t) * 2;
  // A tail that never lies still.
  let [x, y] = [cx - 24, foot - 22];
  for (let i = 1; i < 11; i++) { const [nx, ny] = [cx - 24 - i * 4.2, foot - 22 + Math.sin(t + i * 0.55) * 6 - i * i * 0.45]; p.limb(x, y, nx, ny, 7.4 - i * 0.6, 7 - i * 0.6, skin); if (i % 2) p.poly([[nx - 4, ny - 3], [nx + 4, ny - 3], [nx - 2, ny - 12]], mane); [x, y] = [nx, ny]; }
  p.ball(x, y, 6, 7, mane);
  for (const s of [-1, 1]) { const up = pose === 'move' ? Math.max(0, Math.sin(t) * s) * 6 : 0; p.limb(cx + s * 15, foot - 24, cx + s * 19, foot - 6 - up, 7.5, 6, skin); p.ball(cx + s * 19 + 4, foot - 4 - up, 10, 4.6, skin); for (const d of [-3, 3, 9]) p.poly([[cx + s * 19 + d, foot - 6 - up], [cx + s * 19 + d + 4, foot - 5 - up], [cx + s * 19 + d + 4, foot - up]], ramp('#fff0d0')); }
  slab(p, cx, foot - 92, 29, 72, lean);
  glyph(p, cx + lean * 0.4, foot - 52, kind, 4, late ? ramp(kind === 'white' ? '#8a4ae0' : TILE[kind]) : undefined);
  p.limb(cx + 4 + lean, foot - 92, cx + 10 + lean, foot - 108, 12, 11, skin);
  dragon(p, cx + 12 + lean, foot - 118, 1, skin, mane, pose, t);
  for (const s of [-1, 1]) {
    const [hx, hy] = pose === 'wind' ? [cx + s * 44, foot - 108] : pose === 'act' ? [cx + s * 50 + 5, foot - 62] : [cx + s * 42, foot - 54 + Math.sin(t) * s * 4];
    p.limb(cx + s * 28 + lean, foot - 78, hx, hy, 6.4, 5.4, skin);
    p.ball(hx, hy, 7, 6.6, skin);
    if (kind === 'red') { for (let i = 0; i < 5; i++) p.poly([[hx - 7 + i * 3, hy - 3], [hx - 3 + i * 3, hy - 3], [hx - 6 + i * 3 + Math.sin(t * 2 + i) * 3, hy - 15 - (i % 2) * 6]], ramp(i % 2 ? '#ffe07a' : '#ff8a2a', 0.6)); }
    else if (kind === 'green') { if (s > 0) { p.poly([[hx - 9, hy - 14], [hx + 13, hy - 14], [hx + 9, hy - 3], [hx - 5, hy - 3]], ramp('#ffd84a')); p.ball(hx + 2, hy - 14, 8, 5, ramp('#fff0a0')); } else { p.rect(hx - 8, hy - 17, 14, 14, ramp('#fff6e6')[4]); for (const [a, b] of [[-5, -14], [1, -8], [-5, -8], [1, -14], [-2, -11]]) p.rect(hx + a, hy + b, 3, 3, ramp('#e0382c')[2]); } }
    else if (s > 0) { slab(p, hx + 3, hy - 22, 9, 26, 0); p.rect(hx - 3, hy - 18, 12, 1, ramp('#3f7ad0')[3]); p.rect(hx - 3, hy, 12, 1, ramp('#3f7ad0')[3]); }
  }
  return p.outline();
}

const PAINT: Record<BossId, Painter> = {
  ...BEASTS,
  /** A swamp in the shape of a toad, with everything it has eaten floating inside. */
  mire(pose, t, late) {
    const p = new Pix(150, 140);
    const foot = 134;
    const body = ramp(late ? '#3f7fae' : '#3fa9a6');
    const belly = ramp('#a8e0c0');
    const squash = pose === 'wind' ? 8 : pose === 'act' ? -8 : Math.sin(t) * 3;
    const rx = 60 + squash;
    const ry = 47 - squash;
    const cy = foot - ry * 0.84;
    for (const s of [-1, 1]) {
      p.ball(75 + s * 50, foot - 9, 19, 10, body);
      for (const d of [-10, 0, 10]) p.ball(75 + s * 54 + d, foot - 2, 5, 3.4, body);
    }
    p.ball(75, cy, rx, ry, body, { keep: (_, y) => y <= foot, dither: 0.9, bump: (x, y) => (hash(x >> 2, y >> 2, 4) - 0.5) * 0.08 });
    p.ball(77, cy + 14, rx * 0.72, ry * 0.58, belly, { keep: (_, y) => y <= foot - 1, lift: -0.08 });
    const bone = ramp('#efe6cf');
    p.limb(52, cy + 20, 68, cy + 26, 2, 2, bone);
    p.ball(51, cy + 19, 3, 3, bone);
    p.ball(96, cy + 22, 7, 6, bone);
    p.rect(93, cy + 21, 2, 3, INK);
    p.rect(98, cy + 21, 2, 3, INK);
    for (const [x, y, r] of [[-42, -10, 6], [40, -14, 7], [-28, -30, 4], [30, -33, 4], [50, 4, 4]]) { p.ball(75 + x, cy + y, r, r * 0.8, body, { lift: 0.2 }); p.ball(75 + x, cy + y, r * 0.45, r * 0.4, ramp('#e6d96a')); }
    const top = cy - ry;
    for (const s of [-1, 1]) {
      p.ball(75 + s * 25, top + 7, 15, 14, body);
      eye(p, 77 + s * 25, top + 6, 7.5, late ? ANGER : pack([255, 214, 96]), pose === 'wind' ? 0.6 : 1);
      p.rect(76 + s * 25, top + 1, 3, 10, INK);
    }
    const open = pose === 'act' ? 13 : pose === 'wind' ? 3 : 5;
    p.ball(77, cy - 2, 35, open, [INK, pack([96, 24, 60])]);
    teeth(p, 77, cy - 1 - open * 0.8, 24, 12, 6, bone);
    if (pose === 'act') p.ball(80, cy + 6, 14, 5, ramp('#e8688c'));
    const reed = ramp('#7ca84a');
    for (let i = -4; i <= 4; i++) { const x = 75 + i * 5; p.limb(x, top + 6, x + i * 1.6 + Math.sin(t + i) * 2, top - 6 - (i % 2 ? 2 : 9), 1.6, 0.8, reed); if (i % 2 === 0) p.limb(x + i * 1.6 + Math.sin(t + i) * 2, top - 14, x + i * 1.6 + Math.sin(t + i) * 2, top - 8, 2.4, 2.4, ramp('#7a4a34')); }
    return p.outline();
  },

  /** A flower whose petals watch in every direction. */
  bloom(pose, t, late) {
    const p = new Pix(168, 176);
    const foot = 168;
    const petal = ramp(late ? '#e8483a' : '#f2a63c');
    const leaf = ramp('#6c8a3a');
    const cx = 84 + Math.sin(t) * 2;
    const cy = 72 + Math.cos(t) * 1.5;
    for (let i = 0; i < 9; i++) {
      const a = (i / 8) * Math.PI;
      const x = 84 + Math.cos(a) * 60;
      const y = foot - 8 + Math.sin(a) * 6;
      p.limb(84, foot - 20, (84 + x) / 2, foot - 24 - Math.sin(t + i) * 3, 8, 5, leaf, rough);
      p.limb((84 + x) / 2, foot - 24 - Math.sin(t + i) * 3, x, y, 5, 1.6, leaf);
    }
    for (let i = 0; i < 40; i++) p.ball(84 + (cx - 84) * (i / 39) + Math.sin(i * 0.16) * 4, foot - 14 - i * 1.6, 11 - i * 0.06, 6, leaf, { bump: rough });
    for (const [s, y] of [[-1, 34], [1, 44], [-1, 56]]) p.poly([[84 + s * 8, foot - y], [84 + s * 22, foot - y - 9], [84 + s * 8, foot - y + 5]], ramp('#efe0bc'));
    const open = pose === 'wind' ? 1.08 : pose === 'act' ? 0.9 : 1;
    const petals = 10;
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * TAU + 0.16 + Math.sin(t) * 0.03;
      const d = 47 * open;
      const [x, y] = [cx + Math.cos(a) * d, cy + Math.sin(a) * d];
      p.limb(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18, x, y, 13, 16, petal, (px, py) => (Math.abs(Math.sin(Math.atan2(py - cy, px - cx) * 18)) < 0.25 ? -0.14 : 0));
      p.ball(x, y, 9, 7, ramp('#fff3dc', 0.7));
      if (hash(i, Math.round(t), 9) < 0.86) { p.ball(x + 2, y + 1, 4.4, 5, late || pose === 'wind' ? ramp('#ff5a3a') : ramp('#7a4fb0')); p.ball(x + 2, y + 1, 2, 3, [INK, INK]); p.rect(x - 1, y - 3, 2, 2, WHITE); }
      else p.rect(x - 7, y, 14, 2, petal[0]);
    }
    p.ball(cx, cy, 28, 27, ramp('#7a3c2c'), { bump: (x, y) => ((x + y) % 5 === 0 || (x - y + 500) % 5 === 0 ? 0.2 : 0) });
    const gape = pose === 'act' ? 17 : pose === 'wind' ? 6 : 10;
    p.ball(cx, cy + 3, 19, gape, [INK, pack([88, 16, 40])]);
    teeth(p, cx, cy + 4 - gape, 14, 7, 7, ramp('#fff0d0'));
    for (let i = -14; i <= 14; i += 7) p.poly([[cx + i - 3, cy + 2 + gape], [cx + i + 3, cy + 2 + gape], [cx + i, cy - 4 + gape]], ramp('#fff0d0'));
    return p.outline();
  },

  /** A tree that has learnt to walk, with half a hillside on its back. */
  stump(pose, t, late) {
    const p = new Pix(190, 172);
    const foot = 165;
    const cx = 95;
    const bark = ramp('#8a7058');
    const stone = ramp('#8d8aa2');
    const leaf = ramp('#7f9a5a');
    const step = Math.sin(t);
    for (const s of [-1, 1]) {
      const lift = Math.max(0, step * s) * 5;
      p.limb(cx + s * 20, foot - 42, cx + s * 27, foot - 10 - lift, 14, 13, bark, rough);
      for (const d of [-11, 0, 11]) p.limb(cx + s * 27 + d * 0.5, foot - 8 - lift, cx + s * 27 + d * 1.4, foot - 1 - lift, 4.4, 2.4, bark);
    }
    const arm = (s: number) => {
      const [hx, hy] = pose === 'wind' ? [cx + s * 50, foot - 138] : pose === 'act' ? [cx + s * 56, foot - 22] : [cx + s * 70, foot - 48 + step * s * 6];
      const [ex, ey] = pose === 'wind' ? [cx + s * 68, foot - 104] : [cx + s * 68, foot - 80];
      p.limb(cx + s * 38, foot - 100, ex, ey, 14, 11, bark, rough);
      p.limb(ex, ey, hx, hy, 11, 13, bark, rough);
      p.ball(hx, hy, 19, 17, stone, { bump: pitted });
      for (const d of [-9, 0, 9]) p.ball(hx + d, hy + 13, 5, 6, stone);
      p.ball(hx - 5, hy - 12, 9, 4, leaf);
    };
    arm(-1);
    for (let y = foot - 128; y <= foot - 34; y++) {
      const k = (y - foot + 128) / 94;
      const w = 47 - k * 13 + Math.sin(k * 9) * 2;
      for (let x = Math.ceil(-w); x <= w; x++) p.tone(cx + x, y, bark, 0.64 - (x / w) * 0.34 - Math.abs(x / w) ** 3 * 0.2 + rough(cx + x, y));
    }
    for (const [x, y, r] of [[-34, 126, 21], [30, 128, 23], [-4, 137, 20], [-52, 112, 14], [52, 112, 15]]) p.ball(cx + x, foot - y, r, r * 0.8, stone, { bump: pitted });
    for (const [x, y, r] of [[-34, 141, 15], [28, 145, 17], [-2, 151, 13], [50, 122, 9]]) p.ball(cx + x, foot - y, r, r * 0.4, leaf, { bump: rough });
    for (const s of [-1, 1]) { p.limb(cx + s * 22, foot - 140, cx + s * 40, foot - 162, 4, 2, bark); p.limb(cx + s * 32, foot - 152, cx + s * 50, foot - 154, 3, 1.4, bark); }
    const glow = late || pose !== 'move' ? ANGER : pack([255, 214, 96]);
    for (const x of [cx - 13, cx + 19]) { p.ball(x, foot - 96, 12, 10, [INK, bark[0]]); p.ball(x + 1, foot - 95, 5, pose === 'wind' ? 3 : 6, [glow, glow]); p.rect(x - 1, foot - 99, 2, 2, WHITE); p.limb(x - 12, foot - 108 + (x > cx ? 7 : 0), x + 12, foot - 108 + (x > cx ? 0 : 7), 4, 4, bark); }
    const mouth = pose === 'act' ? 14 : pose === 'wind' ? 5 : 8;
    p.ball(cx + 4, foot - 66, 24, mouth, [INK, pack([64, 24, 40])]);
    teeth(p, cx + 4, foot - 66 - mouth * 0.9, 18, 9, 8, stone);
    if (late) for (const [x, y] of [[-26, 84], [-18, 72], [30, 76], [24, 52], [-20, 48]]) p.limb(cx + x, foot - y, cx + x + 5, foot - y - 11, 1.4, 1, [ANGER, pack([255, 180, 90])]);
    arm(1);
    return p.outline();
  },

  /** A mask of old wood under a crown of dead branches, floating on its own roots. */
  crown(pose, t, late) {
    const p = new Pix(176, 190);
    const cx = 88;
    const cy = 86 + Math.sin(t) * 3;
    const wood = ramp(late ? '#6a4a72' : '#8a6a4c');
    const gold = ramp('#e6cf66');
    const robe = ramp('#4a3a66');
    for (let i = 0; i < 9; i++) {
      const u = i / 4 - 1;
      let [px, py] = [cx + u * 22, cy + 34];
      for (let k = 1; k <= 12; k++) { const y = cy + 34 + k * 5.2 * (1 - Math.abs(u) * 0.24); const x = cx + u * (22 + k * 2.6) + Math.sin(t + k * 0.5 + i) * k * 0.5; p.limb(px, py, x, y, 9.5 - k * 0.6, 9 - k * 0.66, robe, rough); [px, py] = [x, y]; }
    }
    for (const s of [-1, 1]) {
      const up = pose === 'wind' ? -34 : pose === 'act' ? 22 : Math.sin(t + s) * 4;
      const [hx, hy] = [cx + s * (pose === 'act' ? 62 : 70), cy + 26 + up];
      p.limb(cx + s * 30, cy + 34, cx + s * 54, cy + 30 + up * 0.4, 7, 5, robe);
      p.limb(cx + s * 54, cy + 30 + up * 0.4, hx, hy, 5, 4, wood, rough);
      for (const d of [-0.7, -0.2, 0.3, 0.8]) p.limb(hx, hy, hx + s * Math.cos(d) * 14, hy + Math.sin(d) * 14 + 4, 2.6, 0.8, wood);
      for (let b = 0; b < 4; b++) {
        const a = -Math.PI / 2 + s * (0.22 + b * 0.3);
        const len = 58 - b * 9;
        const [bx, by] = [cx + s * (6 + b * 8), cy - 32 + b * 4];
        const [tx, ty] = [bx + Math.cos(a) * len, by + Math.sin(a) * len];
        p.limb(bx, by, tx, ty, 5, 1.4, wood, rough);
        p.limb(bx + (tx - bx) * 0.55, by + (ty - by) * 0.55, tx + s * 12, ty + 11, 2.6, 0.8, wood);
      }
    }
    p.poly([[cx - 35, cy - 26], [cx + 35, cy - 26], [cx + 40, cy + 6], [cx + 22, cy + 38], [cx, cy + 48], [cx - 22, cy + 38], [cx - 40, cy + 6]], wood, (x, y) => 0.8 - (x - cx + 40) * 0.0055 - (y - cy + 26) * 0.004 + rough(x, y));
    for (let i = -3; i <= 3; i++) p.poly([[cx + i * 11 - 6, cy - 25], [cx + i * 11, cy - 45 + Math.abs(i) * 3], [cx + i * 11 + 6, cy - 25]], gold);
    p.rect(cx - 37, cy - 27, 75, 6, gold[3]);
    p.rect(cx - 37, cy - 27, 75, 2, gold[5]);
    p.ball(cx, cy - 24, 6, 6, ramp(late ? '#ff5a6a' : '#7ae0c0'));
    const glow = pose === 'move' && !late ? pack([255, 236, 150]) : ANGER;
    for (const s of [-1, 1]) {
      p.poly([[cx + s * 6, cy + 2], [cx + s * 29, cy - 9], [cx + s * 27, cy + 9], [cx + s * 13, cy + 13]], [INK, INK]);
      p.ball(cx + s * 18, cy + 3, 5, pose === 'wind' ? 3 : 5.4, [glow, glow]);
      p.limb(cx + s * 18, cy + 13, cx + s * 16, cy + 26, 1.4, 0.6, [glow, glow]);
    }
    p.poly([[cx - 4, cy + 8], [cx + 5, cy + 8], [cx + 2, cy + 20]], wood, () => 0.9);
    const m = pose === 'act' ? 10 : 4;
    p.ball(cx, cy + 30, 13, m, [INK, pack([96, 24, 48])]);
    teeth(p, cx, cy + 30 - m, 9, 6, 5, gold);
    return p.outline();
  },

  /** The front half of something far longer, standing up out of the sand. */
  worm(pose, t, late) {
    const p = new Pix(160, 176);
    const foot = 168;
    const shell = ramp(late ? '#b8603a' : '#cf9450');
    const soft = ramp('#efcfa0');
    const lean = pose === 'act' ? 20 : pose === 'wind' ? -14 : Math.sin(t) * 5;
    for (let i = 0; i < 16; i++) p.ball(80 + Math.cos(i * 0.4) * 48, foot - 6 + Math.sin(i * 0.4) * 6, 13, 7, ramp('#d8b074'));
    let [hx, hy] = [80, foot];
    for (let i = 0; i < 9; i++) {
      const k = i / 8;
      const x = 80 + lean * k * k + Math.sin(t + k * 4) * 5 * k;
      const y = foot - 12 - i * 12.5;
      const r = 33 - k * 5;
      for (const s of [-1, 1]) { const sw = Math.sin(t * 2 + i * 1.3 + s) * 5; p.limb(x + s * r * 0.8, y, x + s * (r + 13), y + 6 + sw, 3.4, 1.8, shell); p.limb(x + s * (r + 13), y + 6 + sw, x + s * (r + 17), y + 15 + sw, 1.8, 0.6, ramp('#5a3a44')); }
      p.ball(x, y, r, 14, shell, { bump: pitted });
      p.ball(x + 3, y + 4, r * 0.56, 8, soft, { lift: -0.05 });
      p.poly([[x - r + 2, y - 4], [x - r - 7, y - 13], [x - r + 9, y - 10]], ramp('#6a4450'));
      p.poly([[x + r - 2, y - 4], [x + r + 7, y - 13], [x + r - 9, y - 10]], ramp('#6a4450'));
      [hx, hy] = [x, y];
    }
    hy -= 14;
    p.ball(hx, hy, 33, 29, shell, { bump: pitted });
    const gape = pose === 'act' ? 23 : pose === 'wind' ? 12 : 17;
    p.ball(hx + 2, hy + 3, gape + 3, gape, ramp('#c04a5a'));
    p.ball(hx + 2, hy + 4, gape * 0.62, gape * 0.56, [INK, pack([52, 12, 34])]);
    for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + ring * 0.26; const d = gape * (1 - ring * 0.28); const [x, y] = [hx + 2 + Math.cos(a) * d, hy + 3 + Math.sin(a) * d * 0.9]; p.limb(x, y, hx + 2 + Math.cos(a) * d * 0.66, hy + 3 + Math.sin(a) * d * 0.58, 2.6, 0.6, ramp('#fff0d0')); }
    for (const s of [-1, 1]) {
      p.limb(hx + s * 26, hy + 12, hx + s * (pose === 'act' ? 42 : 32), hy + 30, 6, 3, ramp('#5a3a44'));
      p.limb(hx + s * (pose === 'act' ? 42 : 32), hy + 30, hx + s * 15, hy + 38, 3.4, 0.8, ramp('#efe0bc'));
      for (const [x, y] of [[22, -18], [28, -8], [14, -24]]) p.ball(hx + s * x, hy + y, 3.6, 3.6, late || pose === 'wind' ? [ANGER, WHITE] : [INK, pack([255, 214, 96])]);
      p.limb(hx + s * 12, hy - 26, hx + s * 26 + Math.sin(t + s) * 4, hy - 46, 2, 0.8, shell);
    }
    return p.outline();
  },

  /** Heavy bronze armour with the noon sun behind its head. */
  sun(pose, t, late) {
    const p = new Pix(150, 160);
    guardian(p, t, pose, ramp('#d8963c'), ramp('#a83c34'), ramp(late ? '#ff7a3a' : '#ffd86a'), true);
    return p.outline();
  },

  /** The same armour in silver, carried by the night. */
  moon(pose, t, late) {
    const p = new Pix(150, 160);
    guardian(p, t, pose, ramp('#8fa2d8'), ramp('#3c3a78'), ramp(late ? '#e08aff' : '#cfe4ff'), false);
    return p.outline();
  },

  /** A furnace that built itself a body. */
  forge(pose, t, late) {
    const p = new Pix(196, 170);
    const foot = 163;
    const cx = 98;
    const iron = ramp('#5c5468');
    const rust = ramp('#94584a');
    const heat = ramp(late ? '#fff0a0' : '#ff8a30');
    const step = Math.sin(t);
    for (const s of [-1, 1]) {
      const lift = Math.max(0, step * s) * 5;
      p.limb(cx + s * 22, foot - 40, cx + s * 27, foot - 12 - lift, 13, 14, iron, pitted);
      p.poly([[cx + s * 27 - 19, foot - lift], [cx + s * 27 - 14, foot - 14 - lift], [cx + s * 27 + 14, foot - 14 - lift], [cx + s * 27 + 19, foot - lift]], rust, (x, y) => 0.75 - (y - foot + 14) * 0.03 + pitted(x, y));
    }
    const arm = (s: number) => {
      const [hx, hy] = pose === 'wind' ? [cx + s * 56, foot - 134] : pose === 'act' ? [cx + s * 60, foot - 24] : [cx + s * 74, foot - 52 + step * s * 5];
      const [ex, ey] = pose === 'wind' ? [cx + s * 74, foot - 98] : [cx + s * 72, foot - 78];
      p.limb(cx + s * 44, foot - 98, ex, ey, 11, 9, iron, pitted);
      p.limb(ex, ey, hx, hy, 9, 10, iron, pitted);
      p.ball(ex, ey, 9, 9, rust);
      if (s > 0) {
        const up = pose === 'wind' ? -1 : 1;
        p.limb(hx, hy - 14 * up, hx, hy + 12 * up, 4, 4, ramp('#87583f'));
        p.poly([[hx - 24, hy + 8 * up], [hx + 24, hy + 8 * up], [hx + 24, hy + 32 * up], [hx - 24, hy + 32 * up]], iron, (x, y) => 0.86 - (x - hx + 24) * 0.007 - Math.abs(y - hy) * 0.01 + pitted(x, y));
        p.rect(hx - 24, Math.min(hy + 28 * up, hy + 32 * up), 48, 4, heat[3]);
      } else { p.ball(hx, hy, 15, 14, iron, { bump: pitted }); for (const d of [-8, 0, 8]) p.ball(hx + d, hy + 11, 4.4, 5, rust); }
    };
    arm(-1);
    p.poly([[cx - 40, foot - 112], [cx + 40, foot - 112], [cx + 50, foot - 80], [cx + 36, foot - 34], [cx - 36, foot - 34], [cx - 50, foot - 80]], iron, (x, y) => 0.78 - (x - cx + 50) * 0.0052 - (y - foot + 112) * 0.0032 + pitted(x, y));
    // The mouth of the furnace is its belly.
    const beat = Math.sin(t * 2) * 1.5 + (pose === 'wind' ? 5 : 0);
    p.ball(cx + 2, foot - 62, 28, 23, [INK, INK]);
    p.ball(cx + 2, foot - 58, 23 + beat * 0.4, 18 + beat * 0.6, ramp('#e8482a'), { lift: 0.1 });
    p.ball(cx + 2, foot - 53, 16 + beat * 0.5, 11 + beat * 0.5, heat, { lift: 0.14 });
    p.ball(cx + 2, foot - 50, 8 + beat * 0.4, 6, [WHITE, WHITE]);
    for (let i = -2; i <= 2; i++) p.limb(cx + 2 + i * 10, foot - 84 + Math.abs(i) * 3, cx + 2 + i * 10, foot - 41 - Math.abs(i) * 3, 1.8, 1.8, iron);
    for (const s of [-1, 1]) {
      p.ball(cx + s * 46, foot - 106, 19, 15, rust, { bump: pitted });
      for (const d of [-9, 0, 9]) p.ball(cx + s * 46 + d, foot - 111, 2, 2, iron);
      p.limb(cx + s * 24, foot - 116, cx + s * 26, foot - 146, 6, 5, iron, pitted);
      p.ball(cx + s * 26, foot - 147, 7, 3, [heat[3], heat[4]]);
    }
    p.ball(cx + 2, foot - 122, 20, 17, iron, { bump: pitted });
    p.rect(cx - 14, foot - 128, 34, 9, INK);
    const glow = pose === 'move' && !late ? heat[4] : WHITE;
    for (const x of [-8, 8]) p.rect(cx + x, foot - 126, 7, pose === 'wind' ? 3 : 5, glow);
    for (let x = -12; x <= 14; x += 5) p.rect(cx + x, foot - 115, 2, 6, INK);
    for (let i = -2; i <= 2; i++) p.poly([[cx + 2 + i * 8 - 4, foot - 136], [cx + 2 + i * 8, foot - 150 + Math.abs(i) * 3], [cx + 2 + i * 8 + 4, foot - 136]], ramp('#e6cf66'));
    if (late) for (const [x, y] of [[-34, 96], [30, 100], [36, 58], [-34, 48]]) p.limb(cx + x, foot - y, cx + x + 7, foot - y + 12, 1.6, 0.8, heat);
    arm(1);
    return p.outline();
  },

  /** A weaver as wide as a house, still holding its needles. */
  spider(pose, t, late) {
    const p = new Pix(216, 152);
    const foot = 145;
    const cx = 108;
    const shell = ramp(late ? '#8a3c34' : '#94623c');
    const thread = ramp('#f4e4c0');
    const legs = (front: boolean) => {
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
        if (i < 2 === front) continue;
        const l = Math.sin(t + i * 1.7 + (s > 0 ? 1.4 : 0)) * 6;
        const raised = pose === 'wind' && i === 3;
        const [kx, ky] = [cx + s * (42 + i * 12), foot - (raised ? 116 : 84 - Math.abs(i - 1.5) * 8)];
        const [fx, fy] = raised ? [cx + s * 66, foot - 146] : pose === 'act' && i === 3 ? [cx + s * 38, foot - 1] : [cx + s * (58 + i * 14) + l, foot - Math.abs(i - 2) * 6];
        p.limb(cx + s * 20, foot - 48, kx, ky, 6, 4.4, shell, rough);
        p.limb(kx, ky, fx, fy, 4.4, 1, shell);
        p.ball(kx, ky, 5.4, 5.4, thread);
      }
    };
    legs(false);
    p.ball(cx - 6, foot - 72, 43, 37, shell, { bump: rough });
    for (let i = 0; i < 5; i++) for (let a = -2.8; a < -0.3; a += 0.02) p.set(cx - 6 + Math.cos(a) * (38 - i * 7), foot - 70 + Math.sin(a) * (32 - i * 6), thread[3]);
    for (const [x, y] of [[-6, 92], [-22, 76], [12, 78]]) { p.ball(cx + x, foot - y, 7, 7, ramp('#e6b04a')); p.ball(cx + x, foot - y, 3, 3, [INK, INK]); }
    legs(true);
    p.ball(cx + 2, foot - 42, 29, 24, shell, { bump: rough });
    const glow = late || pose !== 'move' ? ANGER : pack([255, 214, 96]);
    for (const [x, y, r] of [[-11, 48, 6], [13, 48, 6], [-20, 56, 3.4], [23, 56, 3.4], [-5, 59, 3], [8, 59, 3], [-22, 44, 2.6], [25, 44, 2.6]]) eye(p, cx + x, foot - y, r, glow, pose === 'wind' ? 0.6 : 1);
    for (const s of [-1, 1]) { const o = pose === 'act' ? 11 : 4; p.limb(cx + 2 + s * 10, foot - 30, cx + 2 + s * (12 + o), foot - 18, 6, 4, shell); p.limb(cx + 2 + s * (12 + o), foot - 18, cx + 2 + s * 5, foot - 6, 3.4, 0.7, thread); }
    return p.outline();
  },

  /** The part of the sea that looks back. */
  kraken(pose, t, late) {
    const p = new Pix(212, 184);
    const foot = 174;
    const cx = 106;
    const skin = ramp(late ? '#7a4ab8' : '#3f86c0');
    const pale = ramp('#ffc8c0');
    const arm = (i: number) => {
      const u = i / 3.5 - 1;
      const up = pose === 'wind' ? 1.5 : pose === 'act' ? 0.35 : 1;
      let [px, py] = [cx + u * 34, foot - 22];
      for (let k = 1; k <= 16; k++) {
        const q = k / 16;
        const x = cx + u * (34 + q * 62) + Math.sin(t + i + q * 5) * 9 * q;
        const y = foot - 22 - Math.sin(q * 2.5) * 52 * up * (0.6 + Math.abs(u) * 0.6) + q * 24;
        const r = 12 * (1 - q) + 2.4;
        p.limb(px, py, x, y, r + 0.6, r, skin);
        if (k % 2) p.ball(x - 1, y + r * 0.45, r * 0.42, r * 0.36, pale);
        [px, py] = [x, y];
      }
    };
    for (const i of [0, 7, 1, 6]) arm(i);
    p.ball(cx, foot - 98, 48, 60, skin, { bump: (x, y) => (hash(x >> 2, y >> 2, 4) < 0.1 ? 0.18 : 0) });
    p.ball(cx, foot - 48, 45, 32, skin);
    for (const [x, y, r] of [[-22, 140, 7], [8, 147, 8], [28, 128, 5], [-34, 118, 4]]) p.ball(cx + x, foot - y, r, r * 0.8, ramp(late ? '#e08aff' : '#8ae8f0'));
    const glow = late || pose !== 'move' ? ANGER : pack([255, 226, 110]);
    for (const s of [-1, 1]) { eye(p, cx + s * 25, foot - 74, 11, glow, pose === 'wind' ? 0.55 : 1); p.rect(cx + s * 25 - 9, foot - 75, 19, 4, INK); p.limb(cx + s * 9, foot - 88, cx + s * 40, foot - 94, 5, 4, skin); }
    const gape = pose === 'act' ? 15 : 7;
    p.ball(cx, foot - 44, 18, gape, [INK, pack([90, 16, 60])]);
    p.poly([[cx - 11, foot - 44 - gape * 0.7], [cx + 11, foot - 44 - gape * 0.7], [cx, foot - 36]], ramp('#f0dcb8'));
    p.poly([[cx - 8, foot - 44 + gape * 0.8], [cx + 8, foot - 44 + gape * 0.8], [cx, foot - 47]], ramp('#f0dcb8'));
    for (const i of [2, 5, 3, 4]) arm(i);
    for (let i = 0; i < 12; i++) p.ball(cx + Math.cos(i * 0.53) * 76, foot - 4 + Math.sin(i * 0.53) * 5, 11, 4, ramp('#b8f0ff'));
    return p.outline();
  },

  /** It was told to pound rice cakes, once, a very long time ago. */
  hare(pose, t, late) {
    const p = new Pix(176, 184);
    const foot = 177;
    const cx = 80;
    const fur = ramp(late ? '#c8b0f0' : '#e8ecff');
    const cloth = ramp('#3c3a78');
    const gold = ramp('#e6cf66');
    const wood = ramp('#94643f');
    const step = Math.sin(t);
    p.ball(cx - 31, foot - 34, 11, 11, fur);
    for (const s of [-1, 1]) { p.ball(cx + s * 17, foot - 24, 14, 18, fur); p.ball(cx + s * 20 + 5, foot - 6 - Math.max(0, s * step) * 5, 18, 7, fur); }
    p.ball(cx, foot - 52, 28, 33, fur);
    p.poly([[cx - 25, foot - 74], [cx + 25, foot - 74], [cx + 30, foot - 28], [cx - 30, foot - 28]], cloth, (x, y) => 0.66 - (x - cx) * 0.008 + pitted(x, y));
    p.poly([[cx - 7, foot - 74], [cx + 9, foot - 74], [cx + 1, foot - 52]], fur);
    p.rect(cx - 29, foot - 48, 59, 8, gold[3]);
    p.rect(cx - 29, foot - 48, 59, 2, gold[5]);
    p.ball(cx + 15, foot - 34, 7, 7, gold, { keep: (x, y) => Math.hypot(x - cx - 18, y - foot + 36) > 6 });
    const hy = foot - 100;
    for (const s of [-1, 1]) {
      const bend = pose === 'act' ? -16 : Math.sin(t + s) * 3;
      p.limb(cx + s * 9, hy - 18, cx + s * 14 + bend, hy - 48, 8, 9, fur);
      p.limb(cx + s * 14 + bend, hy - 48, cx + s * (s > 0 && !late ? 32 : 13) + bend, hy - (s > 0 && !late ? 50 : 70), 8.4, 3, fur);
      p.limb(cx + s * 9, hy - 22, cx + s * 14 + bend, hy - 46, 3.4, 4, ramp('#ffb0c8'));
    }
    p.ball(cx + 2, hy, 26, 23, fur);
    p.ball(cx + 11, hy + 9, 12, 8, ramp('#ffffff', 0.6));
    const glow = late || pose !== 'move' ? ANGER : pack([200, 40, 70]);
    for (const x of [-7, 16]) { p.ball(cx + x, hy - 3, 5.4, pose === 'wind' ? 2.6 : 7, [INK, INK]); p.ball(cx + x, hy - 3, 3.4, pose === 'wind' ? 1.6 : 5, [glow, glow]); p.rect(cx + x - 2, hy - 7, 2, 2, WHITE); p.limb(cx + x - 6, hy - 12 + (x > 0 ? 4 : 0), cx + x + 6, hy - 12 + (x > 0 ? 0 : 4), 1.8, 1.8, [INK, INK]); }
    p.ball(cx + 11, hy + 4, 3, 2, ramp('#ff8aa8'));
    if (pose === 'act') p.ball(cx + 11, hy + 13, 7, 5, [INK, pack([120, 24, 60])]);
    p.rect(cx + 8, hy + 9, 3, 6, WHITE);
    p.rect(cx + 12, hy + 9, 3, 6, WHITE);
    // The mallet is bigger than its owner.
    const [ax, ay, bx, by] = pose === 'wind' ? [cx - 8, foot - 88, cx + 24, foot - 152] : pose === 'act' ? [cx + 20, foot - 60, cx + 66, foot - 32] : [cx + 18, foot - 50, cx + 52, foot - 104 + step * 2];
    p.limb(ax, ay, bx, by, 3.4, 3.4, wood, rough);
    p.limb(cx - 20, foot - 66, ax, ay, 8, 6, cloth);
    p.limb(cx + 22, foot - 66, (ax * 2 + bx) / 3, (ay * 2 + by) / 3, 8, 6, cloth);
    p.ball(ax, ay, 6.4, 6.4, fur);
    p.ball((ax * 2 + bx) / 3, (ay * 2 + by) / 3, 6.4, 6.4, fur);
    const a = Math.atan2(by - ay, bx - ax) + Math.PI / 2;
    p.limb(bx - Math.cos(a) * 23, by - Math.sin(a) * 23, bx + Math.cos(a) * 23, by + Math.sin(a) * 23, 17, 17, wood, rough);
    for (const d of [-22, 22]) p.ball(bx + Math.cos(a) * d, by + Math.sin(a) * d, 12, 12, ramp('#dcaa6c'));
    p.ball(bx + 2, by, 9, 9, gold, { keep: (x, y) => Math.hypot(x - bx - 6, y - by + 3) > 8 });
    return p.outline();
  },

  /** Small, pale, and far too calm. A seed that nobody ever planted. */
  nameless(pose, t, late) {
    const p = new Pix(180, 176);
    const cx = 90;
    const cy = 78 + Math.sin(t) * 3;
    const skin = ramp('#efe6f6');
    const husk = ramp(late ? '#3a2038' : '#4c3a6a');
    const glow = ramp(late ? '#ff5a8a' : '#c77af0');
    // Six wings that are really cotyledons, opening as it attacks.
    for (const s of [-1, 1]) {
      for (let w = 0; w < 3; w++) {
        const open = pose === 'wind' ? 0.36 : pose === 'act' ? -0.18 : Math.sin(t + w) * 0.07;
        const a = -0.72 + w * 0.62 - open * (1 - w * 0.4);
        const len = 72 - w * 10;
        for (let k = 0; k <= 1; k += 0.05) {
          const r = Math.sin(k * Math.PI * 0.94 + 0.12) * (13 - w * 2);
          p.ball(cx + s * (12 + Math.cos(a) * len * k), cy + 14 + Math.sin(a) * len * k + k * k * 10, r, r * 0.8, husk, { lift: 0.06 });
        }
        for (let k = 0.1; k < 0.92; k += 0.02) p.set(cx + s * (12 + Math.cos(a) * len * k), cy + 14 + Math.sin(a) * len * k + k * k * 10, glow[4]);
        const [ex, ey] = [cx + s * (12 + Math.cos(a) * len * 0.72), cy + 14 + Math.sin(a) * len * 0.72 + 5];
        if (late || w === 0) { p.ball(ex, ey, 4.6, 5, glow); p.ball(ex, ey, 1.8, 3, [INK, INK]); }
      }
    }
    for (let i = 0; i < 5; i++) {
      let [px, py] = [cx + (i - 2) * 5, cy + 34];
      for (let k = 1; k <= 11; k++) { const x = cx + (i - 2) * (5 + k * 0.9) + Math.sin(t + k * 0.55 + i * 1.7) * k * 0.7; const y = cy + 34 + k * 4.6; p.limb(px, py, x, y, 5 - k * 0.36, 4.7 - k * 0.38, i % 2 ? husk : skin); [px, py] = [x, y]; }
    }
    p.limb(cx, cy + 8, cx, cy + 36, 12, 9, skin);
    p.ball(cx + 1, cy + 22, 5, 6, glow);
    p.ball(cx, cy + 21, 2, 3, [WHITE, WHITE]);
    for (const s of [-1, 1]) {
      const [hx, hy] = pose === 'wind' ? [cx + s * 26, cy - 24] : pose === 'act' ? [cx + s * 40, cy + 24] : [cx + s * 22, cy + 34 + Math.sin(t) * 2];
      p.limb(cx + s * 10, cy + 12, (cx + s * 12 + hx) / 2 + s * 5, (cy + 14 + hy) / 2, 4, 3, skin);
      p.limb((cx + s * 12 + hx) / 2 + s * 5, (cy + 14 + hy) / 2, hx, hy, 3, 2.4, skin);
      p.ball(hx, hy, 4, 4, pose === 'move' ? skin : glow);
    }
    p.ball(cx, cy - 10, 24, 25, skin, { dither: 0.7 });
    // The husk has split, and only one side was ever empty.
    p.ball(cx, cy - 12, 26, 26, husk, { keep: (x, y) => y < cy - 14 + Math.abs(x - cx) * 0.55 && !(Math.abs(x - cx) < 3 + (cy - 14 - y) * 0.12), bump: rough });
    for (const [s, d] of [[-1, 17], [1, 23]]) { p.limb(cx, cy - 34, cx + s * 8, cy - 34 - d * 0.7, 3, 2, ramp('#8ac46a')); p.ball(cx + s * 14, cy - 35 - d * 0.7, 9, 5, ramp('#a6e07a')); }
    for (const x of [-9, 10]) {
      p.ball(cx + x, cy - 4, 5, pose === 'wind' ? 2.4 : 7, [INK, INK]);
      if (late || pose !== 'move') p.ball(cx + x, cy - 3, 2.4, pose === 'wind' ? 1.4 : 4, glow);
      else p.rect(cx + x - 2, cy - 8, 2, 3, WHITE);
    }
    if (pose === 'act' || late) { p.ball(cx + 1, cy + 7, 8, 4, [INK, pack([96, 16, 60])]); teeth(p, cx + 1, cy + 4, 6, 4, 3, skin); }
    else p.rect(cx - 2, cy + 7, 6, 1, INK);
    return p.outline();
  },

  /** A clock on two legs. It still wears the hat it was hired in. */
  tick(pose, t, late) {
    const p = new Pix(168, 190);
    const [cx, foot] = [84, 181];
    const wood = ramp(late ? '#6a4a5a' : '#8f5c34');
    const gold = ramp('#ffcb58');
    const lean = pose === 'wind' ? -5 : pose === 'act' ? 7 : Math.sin(t) * 2;
    for (const s of [-1, 1]) { const up = Math.max(0, Math.sin(t) * s) * (pose === 'move' ? 7 : 0); p.limb(cx + s * 15, foot - 28, cx + s * 17, foot - 8 - up, 5, 4.4, gold); p.ball(cx + s * 17 + 4, foot - 5 - up, 12, 5.4, [INK, pack([60, 40, 60]), pack([92, 66, 88])]); }
    p.poly([[cx - 29 + lean, foot - 112], [cx + 29 + lean, foot - 112], [cx + 25, foot - 22], [cx - 25, foot - 22]], wood, (x, y) => 0.72 - (x - cx + 28) * 0.006 + rough(x, y));
    p.poly([[cx - 16 + lean * 0.7, foot - 90], [cx + 16 + lean * 0.7, foot - 90], [cx + 14, foot - 34], [cx - 14, foot - 34]], [INK, pack([52, 32, 48])]);
    const swing = Math.sin(t) * 11;
    p.limb(cx + lean * 0.6, foot - 90, cx + swing, foot - 50, 1.6, 1.6, gold);
    p.ball(cx + swing, foot - 47, 8.5, 8.5, gold);
    p.ball(cx + swing - 1, foot - 48, 4, 4, ramp('#fff2c0'));
    for (const y of [-26, -108]) p.rect(cx - 31 + (y < -99 ? lean : 0), foot + y, 62, 6, gold[3]);
    const [hx, hy] = [cx + lean * 1.3, foot - 126];
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + t * 0.1; p.ball(hx + Math.cos(a) * 36, hy + Math.sin(a) * 36, 4.6, 4.6, gold); }
    p.ball(hx, hy, 36, 36, gold);
    p.ball(hx, hy, 29, 29, ramp('#fff4dc', 0.5));
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; p.limb(hx + Math.cos(a) * 24, hy + Math.sin(a) * 24, hx + Math.cos(a) * 27.5, hy + Math.sin(a) * 27.5, i % 3 ? 0.8 : 1.6, i % 3 ? 0.8 : 1.6, [INK, INK]); }
    for (const x of [-9, 12]) eye(p, hx + x, hy - 6, 5, late || pose !== 'move' ? ANGER : pack([110, 190, 255]), pose === 'wind' ? 0.5 : 1);
    // Its moustache shows ten past ten, like every clock in a shop.
    const mo = pose === 'act' ? 0.5 : Math.sin(t) * 0.12;
    for (const s of [-1, 1]) { const a = -Math.PI / 2 + s * (1.02 + mo); p.limb(hx + 1, hy + 6, hx + 1 + Math.cos(a) * 20, hy + 6 + Math.sin(a) * 20 + 6, 3.4, 0.8, [INK, pack([70, 50, 84])]); }
    p.ball(hx + 1, hy + 6, 3.4, 3.4, gold);
    if (pose === 'act') p.ball(hx + 1, hy + 16, 6, 5, [INK, pack([110, 24, 50])]); else p.rect(hx - 3, hy + 15, 8, 2, INK);
    p.poly([[hx - 26, hy - 30], [hx + 26, hy - 30], [hx + 22, hy - 36], [hx - 22, hy - 36]], ramp('#3c3058'));
    p.poly([[hx - 15, hy - 35], [hx + 15, hy - 35], [hx + 17, hy - 54], [hx - 17, hy - 54]], ramp('#3c3058'));
    p.rect(hx - 15, hy - 41, 31, 4, ramp('#e0503a')[3]);
    for (const s of [-1, 1]) {
      const [ax, ay] = pose === 'wind' ? [cx + s * 50, foot - 128] : pose === 'act' ? [cx + s * 56, foot - 70] : [cx + s * 45, foot - 64 + Math.sin(t) * s * 3];
      p.limb(cx + s * 28 + lean, foot - 98, ax, ay, 5, 4.4, gold);
      p.ball(ax, ay, 6.4, 6.4, ramp('#fff4e4'));
      const [a, far] = s > 0 ? [pose === 'act' ? 0.5 : -1.2, 46] : [pose === 'act' ? 2.7 : -1.9, 28];
      const [tx, ty] = [ax + Math.cos(a) * far, ay + Math.sin(a) * far];
      p.limb(ax - Math.cos(a) * 10, ay - Math.sin(a) * 10, tx, ty, 2.6, 2.2, [INK, pack([60, 48, 84]), pack([98, 84, 130])]);
      p.poly([[tx + Math.cos(a) * 17, ty + Math.sin(a) * 17], [tx + Math.cos(a + 1.57) * 9, ty + Math.sin(a + 1.57) * 9], [tx - Math.cos(a) * 5, ty - Math.sin(a) * 5], [tx + Math.cos(a - 1.57) * 9, ty + Math.sin(a - 1.57) * 9]], [pack([60, 48, 84]), pack([98, 84, 130]), pack([150, 136, 190])]);
    }
    return p.outline();
  },

  /** An eater of dreams with a whole street of signs on its back. */
  neon(pose, t, late) {
    const p = new Pix(196, 168);
    const foot = 159;
    const [cx, cy] = [90, foot - 58];
    const dark = ramp(late ? '#3a3a78' : '#4a3a70');
    const light = ramp(late ? '#d0f4ff' : '#f4dcf0');
    const pink = ramp('#ff5ac0', 0.5);
    const cyan = ramp('#5af0ff', 0.5);
    const dip = pose === 'wind' ? 5 : pose === 'act' ? -6 : Math.sin(t) * 2;
    const walk = pose === 'move' ? Math.sin(t) * 6 : 0;
    for (const [x, s] of [[-42, 1], [-22, -1], [24, 1], [42, -1]]) { p.limb(cx + x, cy + 24, cx + x + walk * s, foot - 7, 11, 9, dark); p.ball(cx + x + walk * s + 2, foot - 5, 12, 5.6, dark); for (const d of [-5, 2, 8]) p.ball(cx + x + walk * s + d, foot - 3, 2.6, 2, light); }
    // Shops sleep on its back.
    for (const [x, w, h, c, r] of [[-38, 20, 28, pink, 1], [-12, 24, 40, cyan, 2], [16, 18, 26, ramp('#ffe45a', 0.5), 3]] as const) {
      const y = cy - 32 + dip - (x === -12 ? 5 : 0);
      p.limb(cx + x, y + 6, cx + x, y - 6, 2.4, 2.4, dark);
      p.rect(cx + x - w / 2 - 2, y - h - 4, w + 4, h + 4, c[3]);
      p.rect(cx + x - w / 2, y - h - 2, w, h, pack([30, 24, 50]));
      for (let i = 0; i < 8; i++) { const [a, b] = [cx + x - w / 2 + 3 + hash(i, r, 3) * (w - 9), y - h + 2 + hash(i, r, 4) * (h - 9)]; if (hash(i, Math.floor(t), 5) > 0.12) p.rect(a, b, i % 2 ? 6 : 1.6, i % 2 ? 1.6 : 6, c[5]); }
    }
    p.ball(cx, cy + dip, 60, 36, dark, { bump: (x, y) => (hash(x >> 1, y >> 1, 9) > 0.985 ? 0.9 : 0) });
    p.ball(cx - 8, cy + 4 + dip, 33, 33, light, { keep: (x) => Math.abs(x - cx + 8) < 27, bump: pitted });
    // Glass tubes run along its body.
    for (const [r, c] of [[0.9, pink], [0.66, cyan]] as const) for (let a = -2.7; a < -0.4; a += 0.02) p.rect(cx + Math.cos(a) * 60 * r, cy + dip + Math.sin(a) * 36 * r, 2, 2, c[(Math.floor(a * 9 + t * 1.6) & 3) === 0 ? 5 : 4]);
    const [hx, hy] = [cx + 56 + (pose === 'act' ? 8 : 0), cy - 13 + dip];
    for (const x of [-14, 2]) { p.ball(hx + x, hy - 21, 8, 10, dark); p.ball(hx + x + 1, hy - 20, 4, 6, pink); }
    p.ball(hx, hy, 25, 22, dark);
    // The trunk drinks what others dream.
    let [x, y] = [hx + 17, hy + 6];
    const curl = pose === 'wind' ? -1.1 : pose === 'act' ? -0.1 : 0.9 + Math.sin(t) * 0.1;
    for (let i = 1; i < 9; i++) { const a = 0.35 + curl * i * 0.17; const [nx, ny] = [x + Math.cos(a) * 5, y + Math.sin(a) * 5]; p.limb(x, y, nx, ny, 9.4 - i * 0.55, 9 - i * 0.55, i % 3 === 2 ? light : dark); [x, y] = [nx, ny]; }
    p.ball(x, y, 5, 5, pink);
    if (pose === 'act') for (let i = 0; i < 6; i++) p.ball(x + 6 + i * 3, y + Math.sin(i * 2 + t) * 6, 2.4, 2.4, i % 2 ? cyan : pink);
    // Half asleep, until it is not.
    const wide = pose === 'move' && !late ? 0.45 : 1;
    eye(p, hx + 5, hy - 5, 6.4, late || pose !== 'move' ? pack([90, 240, 255]) : pack([255, 226, 130]), wide);
    if (wide < 1) p.ball(hx + 5, hy - 10, 10, 4.4, dark);
    // A sleeping cap.
    p.poly([[hx - 21, hy - 14], [hx + 14, hy - 19], [hx - 14, hy - 48 - dip]], ramp('#6a7ae0'), (px, py) => (Math.floor((px + py) / 7) % 2 ? 0.7 : 0.4));
    p.limb(hx - 21, hy - 13, hx + 15, hy - 18, 4, 4, ramp('#fff4fa'));
    p.ball(hx - 15 + Math.sin(t) * 2, hy - 49 - dip, 6, 6, ramp('#fff4fa'));
    return p.outline();
  },

  red: (pose, t, late) => tileDragon('red', pose, t, late),
  green: (pose, t, late) => tileDragon('green', pose, t, late),
  white: (pose, t, late) => tileDragon('white', pose, t, late),

  /** Three tiles grown into one, and three heads that want to go different ways. */
  triad(pose, t, late) {
    const p = new Pix(236, 218);
    const [cx, foot] = [118, 208];
    const lean = pose === 'wind' ? -4 : pose === 'act' ? 6 : Math.sin(t) * 2;
    const kinds: Tile[] = ['red', 'green', 'white'];
    const skins = [ramp(TILE.red), ramp(TILE.green), ramp('#c8d8f0')];
    const manes = [ramp('#ffb03a'), ramp('#ffe07a'), ramp('#5a7ad8')];
    for (const s of [-1, 1]) { let [x, y] = [cx + s * 34, foot - 24]; for (let i = 1; i < 12; i++) { const [nx, ny] = [cx + s * (34 + i * 5), foot - 24 + Math.sin(t + i * 0.5 + s) * 6 - i * i * 0.4]; p.limb(x, y, nx, ny, 9 - i * 0.7, 8.4 - i * 0.7, skins[s < 0 ? 0 : 1]); [x, y] = [nx, ny]; } p.ball(x, y, 7, 8, manes[s < 0 ? 0 : 1]); }
    for (const s of [-1, 1]) { const up = pose === 'move' ? Math.max(0, Math.sin(t) * s) * 7 : 0; p.limb(cx + s * 24, foot - 32, cx + s * 30, foot - 8 - up, 11, 9, ramp('#e8b83a')); p.ball(cx + s * 32, foot - 5 - up, 15, 6, ramp('#e8b83a')); for (const d of [-8, 0, 8]) p.poly([[cx + s * 32 + d - 3, foot - 6 - up], [cx + s * 32 + d + 3, foot - 6 - up], [cx + s * 32 + d, foot + 1 - up]], ramp('#fff0d0')); }
    // Six arms, two for each.
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const from: [number, number] = [cx + s * 40 + lean, foot - 98 + i * 22];
      const a = (pose === 'wind' ? -1.2 : pose === 'act' ? 0.15 : -0.35) + i * 0.42 + Math.sin(t + i * 2 + s) * 0.1;
      const [ex, ey] = [from[0] + s * Math.cos(a - 0.5) * 22, from[1] + Math.sin(a - 0.5) * 22 + 6];
      const [hx, hy] = [ex + s * Math.cos(a) * 25, ey + Math.sin(a) * 25];
      const c = skins[(i + (s > 0 ? 1 : 0)) % 3];
      p.limb(...from, ex, ey, 7, 6, c);
      p.limb(ex, ey, hx, hy, 6, 5, c);
      p.ball(hx, hy, 7, 6.6, c);
      if (i === 1) { slab(p, hx + s * 2, hy - 23, 9, 25, 0); glyph(p, hx + s * 2, hy - 11, kinds[s > 0 ? 2 : 0], 1.4); }
      else if (i === 0) for (let k = 0; k < 4; k++) p.poly([[hx - 6 + k * 3, hy - 3], [hx - 2 + k * 3, hy - 3], [hx - 4 + k * 3 + Math.sin(t * 2 + k) * 3, hy - 17 - (k % 2) * 6]], ramp(s < 0 ? (k % 2 ? '#ffe07a' : '#ff8a2a') : k % 2 ? '#d8fbff' : '#5a9aff', 0.6));
    }
    slab(p, cx, foot - 122, 43, 104, lean);
    p.rect(cx - 41 + lean * 0.6, foot - 74, 84, 1.6, ramp('#c8b890')[3]);
    p.rect(cx - 41 + lean * 0.3, foot - 43, 84, 1.6, ramp('#c8b890')[3]);
    kinds.forEach((k, i) => glyph(p, cx + lean * (0.8 - i * 0.3) - 14, foot - 89 + i * 31, k, 2.5));
    // One eye and a mouth between the signs belong to all three.
    p.ball(cx + 22, foot - 84, 11, 9, [INK, INK]);
    p.ball(cx + 22, foot - 84, 7.4, pose === 'wind' ? 3 : 7, late || pose !== 'move' ? [ANGER, ANGER] : [pack([255, 214, 90]), pack([255, 214, 90])]);
    p.rect(cx + 21, foot - 88, 3, 9, INK);
    p.ball(cx + 21, foot - 52, 13, pose === 'act' ? 12 : 6, [INK, pack([110, 20, 44])]);
    teeth(p, cx + 21, foot - 52 - (pose === 'act' ? 10 : 5), 9, 6, 5, ramp('#fff0d0'));
    // Tall in the middle, one on each side.
    p.limb(cx - 22 + lean, foot - 120, cx - 48 + lean, foot - 143, 12, 10, skins[0]);
    dragon(p, cx - 52 + lean, foot - 150, -1, skins[0], manes[0], pose, t, 0.9);
    p.limb(cx + 22 + lean, foot - 120, cx + 48 + lean, foot - 143, 12, 10, skins[1]);
    dragon(p, cx + 52 + lean, foot - 150, 1, skins[1], manes[1], pose, t + 2, 0.9);
    p.limb(cx + lean, foot - 118, cx + lean, foot - 152, 13, 12, skins[2]);
    dragon(p, cx + lean, foot - 166, 1, skins[2], manes[2], pose, t + 4, 1.05);
    return p.outline();
  },
};

/** The two gatekeepers share a suit of armour and nothing else. */
function guardian(p: Pix, t: number, pose: Pose, metal: Ramp, cloth: Ramp, light: Ramp, sun: boolean) {
  const cx = 75;
  const foot = 154;
  const hy = foot - 100;
  const step = Math.sin(t);
  if (sun) {
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + t * 0.1; const far = i % 2 ? 41 : 49; p.poly([[cx + Math.cos(a - 0.13) * 32, hy + Math.sin(a - 0.13) * 32], [cx + Math.cos(a) * far, hy + Math.sin(a) * far], [cx + Math.cos(a + 0.13) * 32, hy + Math.sin(a + 0.13) * 32]], light); }
    p.ball(cx, hy, 33, 33, light, { keep: (x, y) => Math.hypot(x - cx, y - hy) > 25 });
  } else p.ball(cx, hy, 45, 45, light, { keep: (x, y) => Math.hypot(x - cx - 5, y - hy + 13) > 39 });
  p.poly([[cx - 21, foot - 74], [cx + 21, foot - 74], [cx + 33 + step * 2, foot - 5], [cx - 33 + step * 2, foot - 5]], cloth, (x, y) => 0.62 - (x - cx) * 0.007 + (Math.floor((x - cx + 60) / 7) % 2 ? 0.1 : -0.06) - (y - foot + 74) * 0.001);
  p.rect(cx - 32 + step * 2, foot - 9, 65, 4, light[3]);
  for (const s of [-1, 1]) p.ball(cx + s * 12, foot - 4 - Math.max(0, step * s) * 4, 11, 5, metal);
  const arm = (s: number) => {
    const [hx, y] = pose === 'wind' ? [cx + s * 42, foot - 118] : pose === 'act' ? [cx + s * 48, foot - 42] : [cx + s * 41, foot - 50 + step * s * 3];
    p.limb(cx + s * 24, foot - 74, cx + s * 39, foot - 66 + (pose === 'wind' ? -18 : 0), 8, 6, cloth);
    p.limb(cx + s * 39, foot - 66 + (pose === 'wind' ? -18 : 0), hx, y, 7, 6, metal);
    p.ball(hx, y, 7, 7, metal);
    if (s < 0) return;
    if (sun) {
      p.limb(hx, y + 26, hx, y - 34, 2.4, 2.4, ramp('#7a4a34'));
      p.poly([[hx - 6, y - 32], [hx + 1, y - 56], [hx + 8, y - 32], [hx + 1, y - 26]], light);
      for (const d of [-1, 1]) p.poly([[hx, y - 34], [hx + d * 14, y - 42], [hx + d * 9, y - 28]], metal);
    } else {
      p.limb(hx, y + 34, hx, y - 44, 2.2, 2.2, ramp('#4a4468'));
      p.ball(hx - 13, y - 36, 24, 22, light, { keep: (x, yy) => Math.hypot(x - hx + 12, yy - y + 26) > 21 && x < hx + 5 });
    }
  };
  arm(-1);
  p.ball(cx, foot - 68, 25, 21, metal, { bump: (_, y) => (y % 9 === 0 ? -0.22 : 0) });
  p.ball(cx + 1, foot - 68, 8, 8, light);
  for (const s of [-1, 1]) { p.ball(cx + s * 26, foot - 81, 14, 10, metal); p.rect(cx + s * 26 - 12, foot - 76, 25, 2, light[4]); }
  p.ball(cx, hy + 2, 17, 19, metal);
  p.poly([[cx - 12, hy - 3], [cx + 15, hy - 3], [cx + 11, hy + 9], [cx - 7, hy + 9]], [INK, INK]);
  const glow = pose === 'move' ? light[5] : ANGER;
  for (const x of [-4, 8]) p.rect(cx + x - 2, hy, 5, pose === 'wind' ? 2 : 4, glow);
  p.poly(sun ? [[cx - 5, hy - 14], [cx + 1, hy - 34], [cx + 7, hy - 14]] : [[cx - 15, hy - 10], [cx - 23, hy - 32], [cx - 4, hy - 16]], cloth);
  if (!sun) p.poly([[cx + 15, hy - 10], [cx + 23, hy - 32], [cx + 4, hy - 16]], cloth);
  arm(1);
}

/** Form 0 is the first body. The later ones grow out of it. */
export function boss(id: BossId, pose: Pose, frame: number, form: number): Pix {
  const t = (frame / BOSS_FRAMES) * TAU;
  const first = PAINT[id](pose, t, form > 0);
  return form ? reshape(first, id, form, pose, t, BOSS_FOOT[id]) : first;
}
/** Where the feet are in a picture of this height. */
export const bossFoot = (id: BossId, form: number, height: number) => (form ? (PAD.top + BOSS_FOOT[id] * (height - PAD.top)) / height : BOSS_FOOT[id]);
/** Height of the feet inside each picture, as a share. The floating ones hang above it. */
export const BOSS_FOOT: Record<BossId, number> = { mire: 0.957, bloom: 0.94, stump: 0.95, crown: 0.93, worm: 0.95, sun: 0.95, moon: 0.95, forge: 0.95, nameless: 0.95, spider: 0.95, kraken: 0.94, hare: 0.95, tick: 0.953, neon: 0.946, red: 0.948, green: 0.948, white: 0.948, triad: 0.954,
  azure: 0.953, tiger: 0.953, scarlet: 0.954, deep: 0.955, qilin: 0.954, rover: 0.949 };
