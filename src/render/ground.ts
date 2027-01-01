// Paints the land in square pieces, so a large world never has to be drawn all at once. Runs in the background.
import type { Biome, GameMap } from '../sim/map';
import { BIOMES } from '../sim/map';
import { hash, noise } from '../sim/noise';
import { massTone, wallTone } from './works';
import { INK, mixRGB, pack, Pix, ramp, type RGB, type Ramp } from './pix';

/** World units along one side of a piece. */
export const CHUNK = 240;
/** Pieces overlap a little, which hides seams when the camera zooms. */
const OVERLAP = 2;
/** Art pixels per world unit. */
export const DENSITY = 2;
/** The land is measured on this grid and blended in between. */
const GRID = 12;
/** Measured cells outside each edge, for things that stick out over it. */
const MARGIN = 5;

interface Soil { dark: RGB; mid: RGB; warm: RGB; dirt: RGB; petals: RGB[]; /** Share of ground that grass covers; everything when left out. */ grass?: number }

export const SOIL: Record<Biome, Soil> = {
  meadow: { dark: [30, 74, 66], mid: [74, 128, 66], warm: [176, 168, 74], dirt: [122, 84, 66], petals: [[243, 230, 255], [255, 217, 160], [255, 159, 138], [255, 243, 184]] },
  amber: { dark: [104, 64, 44], mid: [156, 96, 46], warm: [216, 156, 66], dirt: [104, 66, 56], petals: [[255, 214, 120], [232, 104, 62], [255, 240, 190]] },
  marsh: { dark: [24, 52, 78], mid: [42, 92, 98], warm: [98, 144, 118], dirt: [62, 58, 82], petals: [[150, 232, 226], [186, 164, 255], [226, 246, 255]] },
  slate: { dark: [66, 74, 88], mid: [106, 116, 104], warm: [156, 154, 120], dirt: [112, 104, 112], petals: [[236, 236, 244], [198, 176, 226]] },
  heart: { dark: [40, 90, 84], mid: [112, 162, 104], warm: [236, 222, 142], dirt: [146, 116, 86], petals: [[255, 255, 236], [255, 226, 140], [190, 244, 214]] },
  dune: { dark: [186, 128, 84], mid: [222, 172, 108], warm: [248, 212, 142], dirt: [170, 112, 82], petals: [[255, 236, 214], [240, 120, 110]], grass: 0.06 },
  oasis: { dark: [34, 96, 74], mid: [92, 156, 74], warm: [206, 196, 104], dirt: [196, 150, 100], petals: [[255, 180, 210], [255, 244, 200], [255, 130, 100]] },
  ruin: { dark: [148, 122, 104], mid: [184, 158, 126], warm: [214, 190, 148], dirt: [150, 118, 96], petals: [[214, 200, 240]], grass: 0.1 },
  ash: { dark: [52, 48, 60], mid: [82, 76, 86], warm: [116, 104, 104], dirt: [64, 52, 60], petals: [[232, 120, 90], [220, 210, 224]], grass: 0.16 },
  frost: { dark: [132, 168, 206], mid: [188, 212, 234], warm: [240, 246, 252], dirt: [120, 138, 170], petals: [[150, 200, 255], [214, 190, 255]], grass: 0.12 },
  ember: { dark: [48, 30, 42], mid: [76, 46, 52], warm: [122, 66, 56], dirt: [94, 48, 48], petals: [[255, 170, 80]], grass: 0.05 },
  timber: { dark: [112, 74, 54], mid: [150, 104, 70], warm: [196, 146, 92], dirt: [104, 68, 54], petals: [[255, 220, 150], [240, 150, 110]], grass: 0.08 },
  tide: { dark: [150, 176, 160], mid: [206, 206, 168], warm: [244, 230, 188], dirt: [170, 150, 128], petals: [[255, 190, 190], [190, 240, 255]], grass: 0.12 },
  coral: { dark: [44, 116, 130], mid: [84, 164, 158], warm: [240, 176, 160], dirt: [186, 160, 140], petals: [[255, 140, 150], [255, 214, 120], [200, 150, 255]], grass: 0.55 },
  lunar: { dark: [116, 124, 164], mid: [164, 172, 208], warm: [220, 222, 240], dirt: [130, 128, 160], petals: [[230, 240, 255]], grass: 0.05 },
  gloam: { dark: [38, 48, 98], mid: [70, 88, 150], warm: [140, 132, 206], dirt: [84, 80, 124], petals: [[214, 226, 255], [190, 160, 255], [150, 230, 255]] },
  dark: { dark: [34, 26, 48], mid: [56, 44, 74], warm: [92, 68, 108], dirt: [50, 38, 60], petals: [[214, 120, 240]], grass: 0.12 },
  blight: { dark: [50, 28, 62], mid: [88, 48, 96], warm: [156, 76, 132], dirt: [66, 40, 66], petals: [[255, 110, 190], [214, 150, 255]], grass: 0.7 },
  clock: { dark: [122, 86, 52], mid: [168, 124, 70], warm: [216, 174, 104], dirt: [112, 88, 76], petals: [[255, 230, 160]], grass: 0.02 },
  rust: { dark: [88, 58, 54], mid: [128, 82, 64], warm: [172, 116, 78], dirt: [84, 64, 66], petals: [[255, 190, 120], [200, 220, 170]], grass: 0.08 },
  neon: { dark: [40, 38, 68], mid: [58, 56, 94], warm: [82, 76, 122], dirt: [74, 70, 106], petals: [[255, 110, 200], [90, 240, 255]], grass: 0.01 },
  cotton: { dark: [172, 136, 196], mid: [222, 180, 216], warm: [255, 218, 228], dirt: [196, 168, 214], petals: [[255, 255, 255], [255, 180, 210], [180, 220, 255]], grass: 0.45 },
  comet: { dark: [76, 88, 152], mid: [108, 128, 198], warm: [184, 200, 242], dirt: [126, 130, 186], petals: [[255, 244, 190], [200, 230, 255]], grass: 0.05 },
  abyss: { dark: [34, 30, 72], mid: [56, 50, 110], warm: [96, 80, 164], dirt: [70, 64, 118], petals: [[255, 230, 150], [190, 170, 255]], grass: 0.12 },
};
const SOILS = BIOMES.map((b) => SOIL[b]);
const MASS = BIOMES.map((b) => massTone(b));

const patch = noise(3, 95);
const warmth = noise(11, 140);
const fine = noise(19, 9);
const grit = noise(23, 2.6);
const streak = noise(29, 5);

/** Measurements kept for every spot. */
const W = 16;
const RUIN = BIOMES.indexOf('ruin');
const TIMBER = BIOMES.indexOf('timber');

/** Grass colour (0-2), earth colour (3-5), wear (6), distance to the shore (7), lava (8), chasm (9), grass cover (10), paving (11, below 0 for floorboards), distance to solid mass (12), colour of that mass (13-15). */
function measure(map: GameMap, x: number, y: number, out: Float32Array, at: number) {
  const land = map.ground(x, y);
  const p = patch(x, y);
  const w = Math.max(0, warmth(x, y) - 0.45) * 1.3;
  for (let i = 0; i < W; i++) out[at + i] = 0;
  for (let b = 0; b < SOILS.length; b++) {
    const m = land.mix[b];
    if (m < 0.004) continue;
    const s = SOILS[b];
    for (let c = 0; c < 3; c++) {
      const grass = s.dark[c] + (s.mid[c] - s.dark[c]) * p;
      out[at + c] += (grass + (s.warm[c] - grass) * w) * m;
      out[at + 3 + c] += s.dirt[c] * m;
      out[at + 13 + c] += MASS[b][c] * m;
    }
    out[at + 10] += (s.grass ?? 1) * m;
  }
  out[at + 6] = land.worn;
  out[at + 7] = land.shore;
  out[at + 8] = land.fluid === 'lava' ? 1 : 0;
  out[at + 9] = land.fluid === 'pit' ? 1 : 0;
  out[at + 11] = land.mix[RUIN] - land.mix[TIMBER];
  out[at + 12] = Math.min(200, land.rock);
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16 - 0.47);

/** Small things that lie about, drawn by hand. Letters run from dark (1) to light (5); s is a stem. */
const BITS: Record<string, string[]> = {
  cap: ['..2332..', '.234453.', '23w44353', '1223w332', '..swws..', '..swws..', '...ss...'],
  capSmall: ['.343.', '24w43', '12221', '..w..', '..s..'],
  leaf: ['..43.', '.4532', '35421', '.21..'],
  leafB: ['.34..', '35543', '.2443', '...12'],
  twig: ['......23..', '.3...32...', '..3332....', '443..2333.', '........32'],
  bone: ['.44......44.', '4543333334w4', '.32222222232', '.44......33.'],
  skull: ['.34443.', '34wwww3', '3w11w11', '3w11w11', '.3ww1w3', '..3w3w.', '..2323.'],
  shell: ['..343..', '.45543.', '3453432', '.22222.'],
  slab: ['.444444444..', '45555545554.', '455455555543', '355555455532', '.33333333321', '..1111111111'],
  slabB: ['..4444444...', '.45555155444', '455551555553', '355515555532', '.33133333321', '..11.1111111'],
  tile: ['4444.4444', '4554.4553', '4553.4533', '3332.3322', '.........', '4444.4443', '4553.4553', '3332.3322'],
};
const FLOWERS = [
  ['.p.', 'pyp', '.p.', '.s.', 'ss.', '.s.'],
  ['p.p', '.y.', 'p.p', '.s.', '.ss', '.s.'],
  ['.pp.', 'pppp', 'pyyp', '.ss.', '..s.', '.ss.'],
  ['p...', 'pp.p', '.s.p', '.sps', '..s.', '..s.'],
  ['.p.p.', 'pypyp', '.p.p.', '.s.s.', '..s..'],
];

/** How the top of solid mass is lit. `deep` is how far inside its edge a spot is, in world units. */
function massShade(style: string, gx: number, gy: number, deep: number, map: GameMap, grain: number): number {
  const fade = Math.max(0.2, 1 - Math.max(0, deep - 16) / 90);
  if (style === 'rings') {
    // Old heartwood, dense and dark.
    const far = Math.hypot(gx / 2 - map.w / 2, (gy / 2 - map.h / 2) * (map.w / map.h)) + (warmth(gx * 0.4, gy * 0.4) - 0.5) * 70;
    const at = far / 5 - Math.floor(far / 5);
    return (0.62 + (at < 0.24 ? -0.2 : at * 0.14) + (grain - 0.5) * 0.12) * Math.max(0.42, fade);
  }
  if (style === 'maze') {
    // Coral grown over coral: rounded heads with a dark seam between them.
    const [cx, cy] = [Math.floor(gx / 22), Math.floor(gy / 18)];
    let near = 9;
    let head = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const [hx, hy] = [(cx + i + hash(cx + i, cy + j, 305)) * 22, (cy + j + hash(cx + i, cy + j, 306)) * 18];
      const d = Math.hypot((gx - hx) / 15, (gy - hy) / 12);
      if (d < near) { near = d; head = hash(cx + i, cy + j, 307) - 0.5 - (gy - hy) * 0.022 - (gx - hx) * 0.012; }
    }
    return (near > 0.94 ? 0.42 : 0.86 + head * 0.44 - near * 0.16) * Math.max(0.5, fade);
  }
  if (style === 'city') {
    // Sand piled up by the wind, bright on its back.
    return 0.98 + Math.sin(gy * 0.42 + Math.sin(gx * 0.05) * 3 + grain * 2) * 0.09 + Math.min(0.2, deep * 0.008);
  }
  if (style === 'plates') {
    // Basalt breaks into six-sided columns.
    const row = Math.round(gy / 13);
    const col = Math.round((gx - (row % 2) * 8) / 16);
    const [dx, dy] = [Math.abs(gx - col * 16 - (row % 2) * 8), Math.abs(gy - row * 13)];
    const edge = Math.max(dx / 8, dx / 16 + dy / 9.6);
    return (edge > 0.9 ? 0.46 : 0.72 + hash(col, row, 308) * 0.42) * Math.max(0.5, fade);
  }
  if (style === 'market') {
    // Flat roofs seen from above: tiles, a parapet, and here and there a tank or a fan.
    const [cx, cy] = [Math.floor(gx / 64), Math.floor(gy / 52)];
    const [ux, uy] = [gx - cx * 64 - 32, gy - cy * 52 - 26];
    const what = hash(cx, cy, 309);
    if (what < 0.16 && ux * ux + uy * uy * 1.5 < 300) return ux * ux + uy * uy * 1.5 > 210 ? 1.5 : 0.95 - uy * 0.02 + (Math.abs(Math.sin(Math.atan2(uy, ux) * 2)) < 0.24 ? 0.4 : 0);
    if (what > 0.84 && Math.abs(ux) < 17 && Math.abs(uy) < 11) return uy < -5 ? 1.6 : 1.16 - (Math.floor(gx / 3) % 2) * 0.24;
    const row = Math.floor(gy / 14);
    return ((gy % 14) < 1 || (gx + (row % 2) * 12) % 24 < 1 ? 0.62 : 0.8 + hash(Math.floor((gx + (row % 2) * 12) / 24), row, 310) * 0.16) + (deep < 7 ? 0.34 : 0);
  }
  if (style === 'gears') { const d = Math.floor(gx / 6 + gy / 6) % 4; return 0.78 + (d === 0 ? 0.3 : 0) + (grain - 0.5) * 0.2; }
  // Bare rock that goes on into the dark.
  const rough = streak(gx * 0.12, gy * 0.2) * 0.5 + grit(gx * 0.3, gy * 0.3) * 0.3;
  return (0.5 + rough * 0.66) * fade ** 1.4;
}

/** What makes the open floor of each land its own, on top of its colour. */
function floorLook(style: string, x: number, y: number, mud: number, grain: number): number {
  if (style === 'maze') {
    // Light that has come down through moving water, in a loose net.
    const a = Math.abs(patch(x * 3.1 + 90, y * 3.7) - 0.5);
    const b = Math.abs(patch(x * 2.7, y * 4.1 + 300) - 0.5);
    const net = Math.min(a, b);
    return (net < 0.02 ? 0.24 : net < 0.045 ? 0.1 : 0) - 0.03;
  }
  if (style === 'city') return (1 - mud) * Math.sin(y * 0.62 + Math.sin(x * 0.021) * 9 + warmth(x, y) * 14) * 0.06;
  if (style === 'plates') {
    const crack = Math.abs(fine(x * 0.5, y * 0.5) - 0.5);
    return crack < 0.022 ? -0.24 : 0;
  }
  if (style === 'gears') {
    // Riveted plates.
    const [px, py] = [((x % 58) + 58) % 58, ((y % 44) + 44) % 44];
    if (px < 1 || py < 1) return -0.26;
    if (px < 2 || py < 2) return 0.2;
    const [rx, ry] = [Math.min(px, 58 - px) - 6, Math.min(py, 44 - py) - 6];
    if (rx * rx + ry * ry < 3) return ry < 0 ? 0.3 : -0.2;
    return (hash(Math.floor(x / 58), Math.floor(y / 44), 311) - 0.5) * 0.2 + (streak(x * 0.05, y * 1.4) - 0.5) * 0.1;
  }
  if (style === 'market') {
    // It has just rained: the pavement mirrors what is above it.
    const [px, py] = [((x + Math.floor(y / 16) * 9) % 18 + 18) % 18, ((y % 16) + 16) % 16];
    const wet = patch(x * 1.3 + 50, y * 2.2);
    if (wet > 0.66) return 0.2 + (streak(x * 0.6, y * 0.12) - 0.5) * 0.4;
    return px < 0.7 || py < 0.7 ? -0.16 : (hash(Math.floor((x + Math.floor(y / 16) * 9) / 18), Math.floor(y / 16), 312) - 0.5) * 0.12;
  }
  if (style === 'spiral') return hash(Math.floor(x * 2), Math.floor(y * 2), 313) < 0.006 ? 1.4 : Math.abs(patch(x * 1.3, y * 1.6) - 0.5) < 0.016 ? 0.34 : (streak(x * 0.1, y * 0.24) - 0.5) * 0.18;
  if (style === 'caves') return (streak(x * 0.2, y * 0.34) - 0.5) * 0.34 - 0.04;
  if (style === 'islands') return Math.abs(patch(x * 1.7, y * 2.1) - 0.5) < 0.012 && grain > 0.4 ? 0.3 : 0;
  return 0;
}

/** Paints one piece. Everything is placed on a world-wide grid, so neighbouring pieces agree at their edges. */
export function paintChunk(map: GameMap, x0: number, y0: number): Pix {
  const units = CHUNK + OVERLAP;
  const size = units * DENSITY;
  const pix = new Pix(size, size);
  const n = Math.ceil(units / GRID) + MARGIN * 2 + 1;
  const field = new Float32Array(n * n * W);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) measure(map, x0 + (i - MARGIN) * GRID, y0 + (j - MARGIN) * GRID, field, (j * n + i) * W);

  const v = new Float32Array(W);
  /** Blended measurement at a spot in this piece, in world units, left in v. */
  const read = (x: number, y: number) => {
    const fx = x / GRID + MARGIN;
    const fy = y / GRID + MARGIN;
    const i = Math.max(0, Math.min(n - 2, fx | 0));
    const j = Math.max(0, Math.min(n - 2, fy | 0));
    const tx = fx - i;
    const ty = fy - j;
    const a = (j * n + i) * W;
    const b = a + n * W;
    for (let k = 0; k < W; k++) {
      const top = field[a + k] + (field[a + W + k] - field[a + k]) * tx;
      const low = field[b + k] + (field[b + W + k] - field[b + k]) * tx;
      v[k] = top + (low - top) * ty;
    }
  };
  const style = map.style;
  const sky = style === 'islands' || style === 'spiral';
  const works = style === 'gears';
  /** How far below the edge of the land a spot is, when it is over a hole: 1 right under it, 0 out of sight. */
  const CLIFF = sky ? 46 : 20;
  const under = (x: number, y: number): number => {
    for (let up = 3; up <= CLIFF; up += 3) {
      const j = (y - up) / GRID + MARGIN;
      const i = x / GRID + MARGIN;
      if (j < 0) return 0;
      const a = ((j | 0) * n + (i | 0)) * W + 7;
      const [tx, ty] = [i - (i | 0), j - (j | 0)];
      const top = field[a] + (field[a + W] - field[a]) * tx;
      const low = field[a + n * W] + (field[a + n * W + W] - field[a + n * W]) * tx;
      if (top + (low - top) * ty >= 0) return 1 - up / (CLIFF + 3);
    }
    return 0;
  };
  const grass = (): RGB => [v[0], v[1], v[2]];
  const earth = (): RGB => [v[3], v[4], v[5]];
  const d = pix.d;

  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const ux = x / DENSITY;
      const uy = y / DENSITY;
      read(ux, uy);
      const wx = x0 + ux;
      const wy = y0 + uy;
      const grain = fine(wx, wy);
      const water = v[7] < 0;
      const bank = !water && v[7] < 9 ? 1 - v[7] / 9 : 0;
      // Grass and earth meet along a ragged edge a few pixels wide.
      const worn = Math.min(1, Math.max(0, v[6] * 4 + (grit(wx, wy) - 0.5) * 1.3 + (grain - 0.5) * 0.9));
      const lava = v[8] > 0.5;
      const pit = v[9] > 0.5;
      const paved = v[11] > 0.55 && !water && worn < 0.85;
      const boards = v[11] < -0.55 && !water && worn < 0.85;
      const mud = Math.max(bank, v[6] <= 0 ? 0 : worn);
      // Solid mass: what the walls along its edge are the front of.
      const mass = v[12] < 3;
      const cliff = water && pit && !mass ? under(ux, uy) : 0;
      const base: RGB = mass ? [v[13], v[14], v[15]] : cliff > 0 ? mixRGB(earth(), [v[13], v[14], v[15]], 0.5) : water && pit && sky ? mixRGB([38, 40, 92], [104, 84, 150], patch(wx * 0.4, wy * 0.6)) : water && lava ? [255, 122, 44] : water && pit ? [52, 38, 74] : water
        ? [40 + v[0] * 0.14, 104 + v[1] * 0.12, 138 + v[2] * 0.12]
        : mixRGB(grass(), earth(), mud * 0.88);
      for (let q = 0; q < 4; q++) {
        const px = x + (q & 1);
        const py = y + (q >> 1);
        const gx = x0 * DENSITY + px;
        const gy = y0 * DENSITY + py;
        const dither = BAYER[(gy & 3) * 4 + (gx & 3)];
        let k: number;
        if (mass) {
          k = massShade(style, gx, gy, -v[12], map, grain) + dither * 0.06;
          k = Math.round(k * 14) / 14;
        } else if (cliff > 0) {
          // The broken edge of the land, seen from the front: layers of rock that fade into the depth.
          const layer = streak(gx * 0.14, gy * 0.75);
          k = 0.3 + cliff * 0.62 + (layer - 0.5) * 0.5 + (hash(gx >> 3, gy >> 4, 301) - 0.5) * 0.16;
          if (cliff > 0.9) k = 1.3;
          if (sky && cliff < 0.4 && hash(gx >> 2, 5, 302) > cliff * 2.4) k = 0.24;
          k += dither * 0.06;
        } else if (water && pit && sky) {
          // Night below and all around, with stars and slow banks of cloud.
          const cloud = patch(wx * 0.7 + 400, wy * 1.6) * 0.7 + fine(wx * 0.16, wy * 0.42) * 0.3;
          k = cloud > 0.66 ? 1.5 + (cloud - 0.66) * 3 + dither * 0.24 : cloud > 0.58 ? 1.16 + dither * 0.2 : 0.78 + dither * 0.05;
          const star = hash(gx >> 1, gy >> 1, 303);
          if (star < 0.0016 && cloud < 0.58) k = 5;
          else if (star < 0.004 && cloud < 0.58) k = 2.2;
        } else if (water && lava) {
          // A dark crust in plates, with the glow in between.
          const crust = streak(gx * 0.16, gy * 0.2) + (grain - 0.5) * 0.3;
          k = crust > 0.56 ? 0.36 + dither * 0.1 : crust > 0.49 ? 0.78 : 1.12 + dither * 0.2;
          if (v[7] > -2.6) k = 1.5 + dither * 0.3;
        } else if (water && pit && works) {
          // Far below the great wheels of the works stand still.
          k = 0.3 + dither * 0.05;
          for (const [size, seed, tone] of [[300, 314, 0.34], [470, 315, 0.2]] as const) {
            const [cx, cy] = [Math.floor(gx / size), Math.floor(gy / size)];
            const [wx, wy] = [gx - (cx + 0.5) * size, gy - (cy + 0.5) * size];
            const far = Math.hypot(wx, wy) / (size * 0.44);
            const a = Math.atan2(wy, wx) + hash(cx, cy, seed) * 6;
            const rim = 0.9 + (Math.sin(a * 18) > 0 ? 0.1 : 0);
            if (far < rim && (far > 0.68 || far < 0.2 || Math.abs(Math.sin(a * 2.5)) * far < 0.12)) k += tone * (far > rim - 0.03 ? 1.6 : 1);
          }
          if (v[7] > -1.6) k = 2.1;
        } else if (water && pit) {
          const deep = Math.min(1, -v[7] / 16);
          k = Math.max(0.16, 1.25 - deep * 1.35 + (streak(gx * 0.5, gy * 0.12) - 0.5) * (1 - deep) * 1.1 + dither * 0.12);
          if (v[7] > -1.6) k = 2.3;
        } else if (paved) {
          const row = Math.floor(gy / 26);
          const col = Math.floor((gx + (row % 2) * 18) / 36);
          const joint = ((gy % 26) + 26) % 26 < 2 || (((gx + (row % 2) * 18) % 36) + 36) % 36 < 2;
          const slab = hash(col, row, 211);
          k = joint ? 0.66 : 0.88 + slab * 0.24 + (grit(gx * 0.5, gy * 0.5) - 0.5) * 0.14;
          if (slab < 0.16 && !joint) k = 0.76 + grain * 0.2;
          k = Math.round((k + dither * 0.05) * 14) / 14;
        } else if (boards && style === 'rings') {
          // Inside the trunk the floor is one single cut: every ring is a year.
          const dx = wx - map.w / 2;
          const dy = (wy - map.h / 2) * (map.w / map.h);
          const far = Math.hypot(dx, dy) + (warmth(wx * 0.8, wy * 0.8) - 0.5) * 70 + (fine(wx * 0.4, wy * 0.4) - 0.5) * 5;
          const year = Math.floor(far / 9);
          const at = far / 9 - year;
          k = 0.86 + (hash(year, 4, 304) - 0.5) * 0.24 + at * 0.12 - (at < 0.14 ? 0.24 : 0);
          // Rays run outward and split now and then.
          const ray = Math.abs(streak(Math.atan2(dy, dx) * 260, far * 0.012) - 0.5);
          if (ray < 0.018) k -= 0.2;
          k = Math.round((k + dither * 0.05) * 14) / 14;
        } else if (boards) {
          // The floor is the wood itself: long grain with a seam now and then.
          const row = Math.floor(gy / 22);
          const seam = ((gy % 22) + 22) % 22 < 2 || (((gx + hash(row, 1, 212) * 190) % 120) + 120) % 120 < 2;
          k = seam ? 0.62 : 0.9 + (hash(row, 2, 212) - 0.5) * 0.2 + (streak(gx * 0.05, gy * 0.9) - 0.5) * 0.44;
          k = Math.round((k + dither * 0.05) * 14) / 14;
        } else if (water) {
          const depth = Math.min(4, -v[7] / 9 + dither * 0.8);
          k = 1.12 - Math.max(0, Math.floor(depth)) * 0.12;
          // Slow curved glints, and a pale line where the water meets the bank.
          const glint = Math.abs(streak(gx * 0.22, gy * 0.9) - 0.5) < 0.035 && grain > 0.5;
          if (glint) k = 1.5;
          if (v[7] > -2.2) k = 1.85 + dither * 0.4;
          else if (v[7] > -4.5 && dither > 0.1) k = 1.4;
        } else {
          const speck = grit(gx * 0.5, gy * 0.5);
          const rough = mud > 0.5 ? (speck - 0.5) * 0.34 : (speck - 0.5) * 0.2;
          k = 0.76 + grain * 0.26 + rough + bank * 0.1;
          // Few flat steps with dithered edges read as painted pixels instead of noise.
          k += floorLook(style, wx + (q & 1) * 0.5, wy + (q >> 1) * 0.5, mud, grain);
          k = Math.round((k + dither * 0.05) * 14) / 14;
        }
        if (px < size && py < size) d[py * size + px] = pack(base, k);
      }
    }
  }

  const stamp = (rows: string[], colours: Record<string, number>, x: number, y: number, flip = false) => pix.stamp(rows, colours, Math.round(x * DENSITY), Math.round(y * DENSITY), flip);
  const shades = (r: Ramp, extra: Record<string, number> = {}): Record<string, number> => ({ 1: r[0], 2: r[1], 3: r[2], 4: r[3], 5: r[4], w: r[5], ...extra });
  const cells = (step: number, reach: number, seed: number, chance: number, visit: (x: number, y: number, h: (n: number) => number) => void) => {
    for (let cy = Math.floor((y0 - reach) / step); cy * step < y0 + units + reach; cy++) {
      for (let cx = Math.floor((x0 - reach) / step); cx * step < x0 + units + reach; cx++) {
        if (hash(cx, cy, seed) > chance) continue;
        const h = (i: number) => hash(cx, cy, seed + i);
        const x = (cx + h(1)) * step - x0;
        const y = (cy + h(2)) * step - y0;
        read(x, y);
        if (v[12] > 6) visit(x, y, h);
      }
    }
  };

  // Pebbles, cracks and old paving on bare earth.
  cells(9, 4, 41, 0.42, (x, y, h) => {
    if (v[6] < 0.2 || v[7] < 6) return;
    const r = 1 + h(3) * 2.4;
    const stone = ramp(mixRGB(earth(), [214, 200, 196], 0.25 + h(4) * 0.3));
    pix.ball(x * 2 + 1, y * 2 + 1.5, r + 0.8, r * 0.6 + 0.6, [stone[0], stone[0]]);
    pix.ball(x * 2, y * 2, r + 0.4, r * 0.7 + 0.4, stone);
  });
  cells(34, 12, 151, 0.5, (x, y, h) => {
    if (v[6] < 0.32 || v[7] < 8) return;
    const stone = ramp(mixRGB(earth(), [186, 180, 190], 0.55));
    if (h(3) < 0.55) stamp(h(4) < 0.5 ? BITS.slab : BITS.slabB, shades(stone), x, y, h(5) < 0.5);
    else {
      const crack = pack(earth(), 0.55);
      let [px, py] = [x * 2, y * 2];
      for (let i = 0; i < 9; i++) {
        const nx = px + (h(10 + i) - 0.3) * 6;
        const ny = py + (h(30 + i) - 0.5) * 5;
        pix.line(px, py, nx, ny, crack);
        [px, py] = [nx, ny];
      }
    }
  });

  // Grass, in clumps of curved blades. Later rows overlap earlier ones.
  cells(3.4, 6, 51, 0.9, (x, y, h) => {
    if (v[6] > 0.05 + h(3) * 0.32 || v[7] < 4 + h(4) * 5 || h(11) > v[10]) return;
    const lush = patch(x0 + x, y0 + y);
    if (h(5) > 0.45 + lush * 0.6) return;
    const c = ramp(mixRGB(grass(), [230, 224, 120], h(6) * 0.16), 0.75);
    const blades = 2 + ((h(7) * 3) | 0);
    for (let b = 0; b < blades; b++) {
      const tall = 4 + hash(b, h(8) * 999, 5) * 9 * (0.6 + lush * 0.6);
      const lean = (b - (blades - 1) / 2) * 2.4 + (h(9) - 0.5) * 3;
      for (let t = 0; t < tall; t++) {
        const k = t / tall;
        pix.set(x * 2 + b * 1.6 + lean * k * k, y * 2 - t, c[Math.min(5, Math.floor(0.8 + k * 3.6 + h(6)))]);
      }
    }
  });
  // Low round leaves fill the gaps between blades.
  cells(17, 8, 171, 0.5, (x, y, h) => {
    if (v[6] > 0 || v[7] < 10 || h(41) > v[10]) return;
    const c = ramp(mixRGB(grass(), [90, 170, 110], 0.35), 0.8);
    for (let i = 0; i < 7; i++) {
      const lx = x * 2 + (h(10 + i) - 0.5) * 20;
      const ly = y * 2 + (h(20 + i) - 0.5) * 12;
      pix.rect(lx - 1, ly, 4, 2, c[1]);
      pix.rect(lx - 1, ly - 1, 2, 2, c[3]);
      pix.rect(lx + 2, ly - 1, 1, 1, c[4]);
      pix.rect(lx, ly - 2, 2, 1, c[4]);
    }
  });

  // Reeds on the banks, lily pads on the water.
  cells(9, 14, 181, 0.55, (x, y, h) => {
    if (v[8] > 0.2 || v[9] > 0.2 || v[10] < 0.5) return;
    if (v[7] > -7 && v[7] < 5) {
      if (fine(x0 * 0.2 + x * 0.2, y0 * 0.2 + y * 0.2) < 0.45) return;
      const c = ramp(mixRGB(grass(), [120, 160, 90], 0.4));
      for (let i = 0; i < 4; i++) {
        const tall = 14 + h(10 + i) * 14;
        const lean = (h(20 + i) - 0.5) * 7;
        pix.limb(x * 2 + i * 3, y * 2, x * 2 + i * 3 + lean, y * 2 - tall, 1, 0.6, c);
        if (i % 2 === 0) pix.limb(x * 2 + i * 3 + lean, y * 2 - tall - 5, x * 2 + i * 3 + lean, y * 2 - tall, 1.4, 1.6, ramp('#7a4a34'));
      }
    } else if (v[7] < -9 && h(3) < 0.4) {
      const r = 4 + h(4) * 4;
      const cut = h(5) * 6.3;
      pix.ball(x * 2, y * 2 + 1, r + 1, r * 0.6 + 1, [pack([24, 58, 84]), pack([24, 58, 84])]);
      pix.ball(x * 2, y * 2, r, r * 0.6, ramp('#5fa858'), { keep: (px, py) => Math.abs(Math.atan2(py - y * 2, px - x * 2) + Math.PI - cut) > 0.35 });
      if (h(6) < 0.3) stamp(['.p.p.', 'ppypp', '.ppp.'], { p: pack([255, 196, 220]), y: pack([255, 236, 150]) }, x - 1, y - 2);
    }
  });

  // Flowers grow in drifts of one or two colours.
  for (let cy = Math.floor((y0 - 40) / 70); cy * 70 < y0 + units + 40; cy++) {
    for (let cx = Math.floor((x0 - 40) / 70); cx * 70 < x0 + units + 40; cx++) {
      if (hash(cx, cy, 61) > 0.66) continue;
      const mx = (cx + hash(cx, cy, 62)) * 70;
      const my = (cy + hash(cx, cy, 63)) * 70;
      const { mix } = map.ground(mx, my);
      const { petals } = SOILS[mix.indexOf(Math.max(...mix))];
      const kind = FLOWERS[(hash(cx, cy, 67) * FLOWERS.length) | 0];
      for (let j = 0; j < 13; j++) {
        const x = mx + (hash(cx * 31 + j, cy, 65) + hash(cx * 17 + j, cy, 68) - 1) * 30 - x0;
        const y = my + (hash(cx, cy * 31 + j, 66) + hash(cx, cy * 17 + j, 69) - 1) * 20 - y0;
        if (x < -8 || y < -8 || x > units + 8 || y > units + 8) continue;
        read(x, y);
        if (v[6] > 0.08 || v[7] < 8 || v[12] < 8 || hash(j, cx + cy, 70) > v[10] + 0.1) continue;
        const petal = petals[((hash(cx, cy, 64) + (j % 3 ? 0 : 0.34)) * petals.length | 0) % petals.length];
        pix.rect(x * 2 - 1, y * 2 + 5, 4, 1, pack(grass(), 0.6));
        stamp(kind, { p: pack(petal), y: pack(mixRGB(petal, [255, 190, 70], 0.7)), s: pack(mixRGB(grass(), [40, 90, 50], 0.5)) }, x, y, j % 2 === 0);
      }
    }
  }

  // Odds and ends that give every region its own floor.
  cells(27, 10, 191, 0.62, (x, y, h) => {
    if (v[7] < 9) return;
    const bare = v[6] > 0.15;
    const { mix } = map.ground(x0 + x, y0 + y);
    const biome = BIOMES[mix.indexOf(Math.max(...mix))];
    const r = h(3);
    const flip = h(4) < 0.5;
    const wood = ramp('#8a5f44');
    const stem = { s: pack([196, 172, 148]), w: pack([255, 246, 226]) };
    const mushroom = (colour: string) => {
      stamp(BITS.cap, shades(ramp(colour), stem), x, y, flip);
      stamp(BITS.capSmall, shades(ramp(colour), stem), x + (flip ? -3 : 4.5), y + 1.5);
    };
    const fern = (colour: RGB) => {
      const c = ramp(colour);
      for (let f = -3; f <= 3; f++) {
        const len = 15 - Math.abs(f) * 1.5;
        for (let t = 0; t < len; t++) {
          const px = x * 2 + (f / 3) * t * 0.95;
          const py = y * 2 - Math.sin((t / len) * 2.2) * (11 - Math.abs(f) * 2);
          pix.set(px, py, c[1]);
          const leaf = t % 2 ? Math.max(0, 3 - t * 0.17) : 0;
          for (let l = 1; l <= leaf; l++) { pix.set(px + l * 0.4, py - l, c[4]); pix.set(px - l * 0.4, py + l, c[2]); }
        }
      }
    };
    const litter = (colours: string[], count: number) => {
      for (let i = 0; i < count; i++) stamp(i % 2 ? BITS.leaf : BITS.leafB, shades(ramp(colours[i % colours.length])), x + (h(10 + i) - 0.5) * 20, y + (h(20 + i) - 0.5) * 13, i % 3 === 0);
    };
    if (biome === 'amber' && r < 0.6) return litter(['#e8843a', '#d85a34', '#f2b63c', '#b8442f'], 3 + ((h(5) * 5) | 0));
    if (biome === 'timber') {
      if (r < 0.3) stamp(BITS.twig, shades(wood), x, y, flip);
      else if (r < 0.46) mushroom('#e8a04a');
      else if (r < 0.6) litter(['#c8883a', '#e8b45a'], 3);
      return;
    }
    if (biome === 'tide' || biome === 'coral') {
      if (r < 0.3) stamp(BITS.shell, shades(ramp(h(5) < 0.5 ? '#ffb4a8' : '#f4e4c0')), x, y, flip);
      else if (r < 0.42) stamp(BITS.bone, shades(ramp('#efe6d8')), x, y, flip);
      else if (r < (biome === 'coral' ? 0.9 : 0.55)) {
        const c = ramp(['#ff7a8a', '#ffb04a', '#b48aff'][(h(6) * 3) | 0]);
        for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (i - 2.5) * 0.36; const len = 10 + h(10 + i) * 9; pix.limb(x * 2, y * 2, x * 2 + Math.cos(a) * len, y * 2 + Math.sin(a) * len, 2.4, 1.8, c); }
      }
      return;
    }
    if (biome === 'lunar' || biome === 'gloam') {
      if (r < 0.34 && biome === 'lunar') { pix.ball(x * 2, y * 2, 11 + h(5) * 8, 5 + h(5) * 4, [pack(grass(), 0.72), pack(grass(), 0.8)]); pix.ball(x * 2 + 1, y * 2 + 2, 9 + h(5) * 7, 3.4 + h(5) * 3, [pack(grass(), 0.9), pack(grass(), 1.04)]); }
      else if (r < 0.56) for (let i = 0; i < 3; i++) { const lx = x * 2 + h(10 + i) * 14; pix.poly([[lx - 3, y * 2], [lx + (h(20 + i) - 0.5) * 6, y * 2 - 8 - h(30 + i) * 8], [lx + 3, y * 2]], ramp('#cfdcff')); }
      else if (r < 0.8 && biome === 'gloam') mushroom('#8ab4ff');
      return;
    }
    if (biome === 'clock' || biome === 'rust') {
      const metal = ramp(biome === 'clock' ? '#d8a850' : '#a8684a');
      if (r < 0.3) {
        // A small wheel that has come off somewhere.
        const size = 5 + h(5) * 6;
        for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283 + h(6); pix.ball(x * 2 + Math.cos(a) * size, y * 2 + Math.sin(a) * size * 0.8, 1.9, 1.7, metal); }
        pix.ball(x * 2, y * 2, size, size * 0.8, metal);
        pix.ball(x * 2, y * 2, size * 0.36, size * 0.3, [INK, INK]);
      } else if (r < 0.42) for (let i = 0; i < 5; i++) pix.ball(x * 2 + i * 3, y * 2 + (i % 2) * 2, 2.2, 3, [metal[1 + (i % 3)], metal[4]]);
      else if (r < 0.52) { pix.limb(x * 2, y * 2, x * 2 + 12 * (flip ? -1 : 1), y * 2 + 4, 1.4, 1.2, metal); pix.ball(x * 2, y * 2, 3, 2.6, metal); }
      return;
    }
    if (biome === 'neon') {
      if (r < 0.34) {
        // A puddle with a sign in it.
        const c = [[255, 90, 190], [70, 230, 255], [255, 220, 90], [130, 120, 255]][(h(5) * 4) | 0] as RGB;
        for (let i = 0; i < 9; i++) { const w = 12 - Math.abs(i - 4) * 2 + h(10 + i) * 5; for (let t = -w; t < w; t++) if ((t + i) % 5) pix.set(x * 2 + t, y * 2 + i, pack(mixRGB(grass(), c, 0.3 + h(20 + i) * 0.35))); }
      } else if (r < 0.44) stamp(['.ww.', 'w33w', 'w3ww', '.ww3'], shades(ramp('#e8e0d0')), x, y, flip);
      else if (r < 0.52) { pix.ball(x * 2, y * 2, 9, 6, ramp('#6a6a86')); for (let i = -2; i <= 2; i++) pix.rect(x * 2 + i * 3, y * 2 - 4, 1, 8, INK); }
      return;
    }
    if (biome === 'cotton') {
      const c = ramp(h(5) < 0.6 ? '#fff4fa' : '#c8dcff', 0.6);
      if (r < 0.5) for (let i = 0; i < 4; i++) pix.ball(x * 2 + (i - 1.5) * 7, y * 2 - (i % 3 ? 3 : 0), 6 + h(10 + i) * 3, 4.4 + h(20 + i) * 2, c);
      else if (r < 0.64) stamp(['..y..', 'yyyyy', '.yyy.', '.y.y.'], { y: pack([255, 230, 130]) }, x, y);
      return;
    }
    if (biome === 'comet' || biome === 'abyss') {
      if (r < 0.26) for (let i = 0; i < 3; i++) { const lx = x * 2 + h(10 + i) * 14; pix.poly([[lx - 3, y * 2], [lx + (h(20 + i) - 0.5) * 6, y * 2 - 9 - h(30 + i) * 9], [lx + 3, y * 2]], ramp(biome === 'comet' ? '#e8f0ff' : '#9a80f0')); }
      else if (r < 0.46) stamp(['..y..', '..y..', 'yywyy', '..y..', '..y..'], { y: pack(biome === 'comet' ? [255, 236, 150] : [200, 180, 255]), w: pack([255, 255, 255]) }, x, y);
      else if (r < 0.56) { let [px, py] = [x * 2, y * 2]; for (let i = 0; i < 3; i++) { const [nx, ny] = [px + (h(10 + i) - 0.3) * 26, py + (h(20 + i) - 0.5) * 18]; pix.line(px, py, nx, ny, pack(grass(), 1.5)); pix.rect(nx - 1, ny - 1, 2, 2, pack([255, 250, 220])); [px, py] = [nx, ny]; } }
      return;
    }
    if (biome === 'dark' || biome === 'blight') {
      if (r < 0.16) stamp(BITS.skull, shades(ramp('#9a8aa8')), x, y, flip);
      else if (r < 0.3) stamp(BITS.bone, shades(ramp('#9a8aa8')), x, y, flip);
      else if (r < 0.44) { pix.ball(x * 2, y * 2, 7, 5, [INK, INK]); pix.ball(x * 2, y * 2, 4.4, 3.4, ramp('#d86ae8')); pix.ball(x * 2, y * 2, 1.4, 3, [INK, INK]); }
      else if (r < 0.75 && biome === 'blight') mushroom('#e0487a');
      return;
    }
    if (biome === 'dune' || biome === 'ruin') {
      if (r < 0.1) stamp(BITS.skull, shades(ramp('#efe2c8')), x, y, flip);
      else if (r < 0.24) stamp(BITS.bone, shades(ramp('#efe2c8')), x, y, flip);
      else if (r < 0.36) stamp(BITS.shell, shades(ramp('#e8b48a')), x, y, flip);
      else if (r < 0.62 && biome === 'ruin') stamp(r < 0.5 ? BITS.slab : BITS.slabB, shades(ramp('#c8ae8c')), x, y, flip);
      else if (biome === 'dune') {
        // Ripples left by the wind.
        const c = ramp(grass());
        for (let i = 0; i < 3; i++) for (let t = 0; t < 34; t++) { const py = y * 2 + i * 7 + Math.sin(t * 0.2 + h(5) * 6) * 2.4; pix.set(x * 2 + t, py, c[2]); pix.set(x * 2 + t, py - 1, c[4]); }
      }
      return;
    }
    if (biome === 'ash' || biome === 'ember') {
      if (r < 0.14) stamp(BITS.skull, shades(ramp('#b8a8a8')), x, y, flip);
      else if (r < 0.3) stamp(BITS.twig, shades(ramp('#4a3c48')), x, y, flip);
      else if (r < (biome === 'ember' ? 0.8 : 0.42)) {
        let [px, py] = [x * 2, y * 2];
        const hot = ramp('#ff8a30');
        for (let i = 0; i < 8; i++) { const nx = px + (h(10 + i) - 0.3) * 8; const ny = py + (h(30 + i) - 0.5) * 7; pix.line(px, py + 1, nx, ny + 1, hot[0]); pix.line(px, py, nx, ny, hot[h(50 + i) < 0.5 ? 3 : 4]); [px, py] = [nx, ny]; }
      }
      return;
    }
    if (biome === 'frost') {
      if (r < 0.4) for (let i = 0; i < 4; i++) { const lx = x * 2 + h(10 + i) * 16; pix.poly([[lx - 2, y * 2], [lx + (h(20 + i) - 0.5) * 6, y * 2 - 6 - h(30 + i) * 9], [lx + 3, y * 2]], ramp('#a8d4ff')); }
      else if (r < 0.7) { pix.ball(x * 2, y * 2, 12, 5, ramp('#f4f8ff')); }
      else if (r < 0.78) stamp(BITS.bone, shades(ramp('#cfd8e8')), x, y, flip);
      return;
    }
    if (biome === 'oasis') {
      if (r < 0.42) fern([80, 160, 90]);
      else if (r < 0.55) mushroom('#f08a5a');
      else if (r < 0.66) stamp(BITS.shell, shades(ramp('#f0c8a0')), x, y, flip);
      return;
    }
    if (bare) {
      if (r < 0.25) stamp(BITS.twig, shades(wood), x, y, flip);
      else if (r < 0.4 && (biome === 'slate' || biome === 'heart')) stamp(BITS.tile, shades(ramp('#a09aac')), x, y);
      return;
    }
    if (biome === 'meadow') {
      if (r < 0.34) fern([84, 150, 84]);
      else if (r < 0.52) mushroom('#e0604a');
      else if (r < 0.66) stamp(BITS.twig, shades(wood), x, y, flip);
      else if (r < 0.74) stamp(BITS.shell, shades(ramp('#d8a46a')), x, y, flip);
    } else if (biome === 'amber') {
      if (r < 0.78) mushroom('#d8883c');
      else stamp(BITS.twig, shades(wood), x, y, flip);
    } else if (biome === 'marsh') {
      if (r < 0.34) mushroom('#5a8fe0');
      else if (r < 0.62) fern([64, 140, 140]);
      else if (r < 0.7) stamp(BITS.bone, shades(ramp('#cfc8c0')), x, y, flip);
    } else if (biome === 'slate') {
      if (r < 0.3) { stamp(BITS.slab, shades(ramp('#9490a4')), x, y, flip); stamp(BITS.slabB, shades(ramp('#8a869c')), x + 4, y + 4); }
      else if (r < 0.44) stamp(BITS.skull, shades(ramp('#d6cfc2')), x, y, flip);
      else if (r < 0.56) stamp(BITS.bone, shades(ramp('#d6cfc2')), x, y, flip);
      else if (r < 0.72) fern([112, 134, 112]);
    } else if (r < 0.3) mushroom('#f0c04a');
    else if (r < 0.55) fern([170, 200, 110]);
    else if (r < 0.7) stamp(BITS.tile, shades(ramp('#d8cca8')), x, y);
  });
  return pix;
}

/** A small picture of the whole land for the map. One pixel covers this many world units. */
export const OVERVIEW = 24;
const overviews = new WeakMap<GameMap, HTMLCanvasElement>();

export function paintOverview(map: GameMap): HTMLCanvasElement {
  const old = overviews.get(map);
  if (old) return old;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(map.w / OVERVIEW);
  canvas.height = Math.ceil(map.h / OVERVIEW);
  const g = canvas.getContext('2d')!;
  const image = g.createImageData(canvas.width, canvas.height);
  const px = new Uint32Array(image.data.buffer);
  const v = new Float32Array(W);
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      measure(map, (x + 0.5) * OVERVIEW, (y + 0.5) * OVERVIEW, v, 0);
      const road = v[6] > 0;
      px[y * canvas.width + x] = v[12] < 2 ? pack([v[13], v[14], v[15]], map.style === 'caves' ? 0.34 : 0.62) : v[7] < 4 ? pack(v[8] > 0.5 ? [255, 122, 48] : v[9] > 0.5 ? map.style === 'islands' || map.style === 'spiral' ? [46, 48, 104] : [44, 32, 62] : [70, 140, 170]) : road ? pack([214, 180, 134]) : pack([v[0], v[1], v[2]], 1.12);
    }
  }
  g.putImageData(image, 0, 0);
  g.globalAlpha = 0.35;
  for (const d of map.decor) {
    if (map.style !== 'plains' && d.kind !== 'wall') continue;
    g.globalAlpha = d.kind === 'wall' ? 0.8 : 0.35;
    g.fillStyle = d.kind === 'tree' ? '#12242a' : d.kind === 'wall' ? wallTone(d.biome) : '#e6e0ee';
    g.fillRect(d.x / OVERVIEW, d.y / OVERVIEW, 1, 1);
  }
  overviews.set(map, canvas);
  return canvas;
}
