// The name of the game, drawn stroke by stroke, and the evening behind the first screen.
import { hash, noise } from '../sim/noise';

/** A brush stroke: points with a width, joined by a soft curve. */
type Brush = [x: number, y: number, w: number][];
const r1 = (v: number) => Math.round(v * 10) / 10;

/** The outline of a stroke. `grow` makes it wider all around. */
function outline(b: Brush, grow = 0, shift = 0): string {
  const at = (i: number) => b[Math.max(0, Math.min(b.length - 1, i))];
  const line: Brush = [];
  for (let i = 0; i < b.length - 1; i++) {
    const steps = b.length === 2 ? 1 : 7;
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const mix = (k: 0 | 1) => {
        const [p, q, r, v] = [at(i - 1)[k], at(i)[k], at(i + 1)[k], at(i + 2)[k]];
        return 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - v) * t * t + (3 * q - p - 3 * r + v) * t * t * t);
      };
      line.push([mix(0), mix(1), at(i)[2] + (at(i + 1)[2] - at(i)[2]) * t]);
    }
  }
  line.push(b[b.length - 1]);
  const [left, right]: string[][] = [[], []];
  line.forEach(([x, y, w], i) => {
    const [a, c] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    const [dx, dy] = [(c[0] - a[0]) / len, (c[1] - a[1]) / len];
    const half = w / 2 + grow;
    const end = i === 0 ? -grow : i === line.length - 1 ? grow : 0;
    const [px, py] = [x + dx * end + shift, y + dy * end + shift];
    left.push(`${r1(px - dy * half)} ${r1(py + dx * half)}`);
    right.unshift(`${r1(px + dy * half)} ${r1(py - dx * half)}`);
  });
  return `M${left.join('L')}L${right.join('L')}Z`;
}

/** One bird of the first character. */
const bird = (x: number): Brush[] => [
  [[x + 34, 2, 15], [x + 24, 24, 13], [x + 4, 46, 6]],
  [[x + 23, 32, 15], [x + 23, 122, 14]],
  [[x + 52, 2, 8], [x + 62, 17, 15]],
  [[x + 20, 31, 12], [x + 92, 31, 13]],
  [[x + 28, 57, 10], [x + 86, 57, 10]],
  [[x + 28, 82, 10], [x + 86, 82, 10]],
  [[x + 20, 109, 12], [x + 95, 109, 13]],
  [[x + 59, 33, 12], [x + 59, 108, 12]],
];
const SEED: Brush[] = [
  ...bird(0), ...bird(104),
  [[26, 138, 13], [160, 138, 15]],
  // The two legs of the hand walk on as roots.
  [[157, 136, 15], [134, 170, 16], [92, 200, 14], [54, 224, 9], [22, 236, 5], [-14, 234, 2]],
  [[58, 146, 9], [96, 178, 16], [142, 206, 17], [188, 224, 13], [230, 246, 9], [258, 272, 6], [268, 300, 3], [262, 322, 1]],
];
const ROOT: Brush[] = [
  [[238, 52, 13], [326, 52, 14]],
  [[284, 2, 15], [284, 120, 15], [283, 186, 14], [274, 226, 10], [256, 254, 7], [256, 282, 5], [270, 312, 2]],
  [[280, 60, 14], [266, 92, 11], [236, 126, 5]],
  [[290, 74, 8], [306, 90, 12], [324, 108, 13]],
  [[346, 16, 14], [424, 16, 14]],
  [[420, 12, 15], [420, 98, 14]],
  [[350, 54, 10], [416, 54, 10]],
  [[350, 92, 12], [424, 92, 12]],
  [[350, 12, 15], [350, 186, 14]],
  [[346, 190, 13], [386, 166, 5]],
  [[430, 110, 12], [410, 128, 9], [388, 138, 5]],
  [[374, 98, 10], [392, 144, 15], [424, 184, 16], [462, 206, 11], [494, 212, 6], [522, 204, 2]],
];
/** Thin ones that only hang there. */
const HAIR: { first: Brush[]; second: Brush[] } = {
  first: [[[92, 200, 7], [84, 232, 5], [92, 262, 3], [84, 288, 1]], [[188, 224, 7], [182, 254, 5], [194, 284, 3], [188, 312, 1]]],
  second: [[[350, 186, 9], [342, 220, 6], [352, 254, 4], [344, 290, 1]], [[424, 184, 7], [416, 222, 5], [428, 252, 3], [422, 280, 1]]],
};

let drawn = '';
export function logo(name: string): HTMLElement {
  if (!drawn) {
    const all = (bs: Brush[], grow: number, shift = 0) => bs.map((b) => outline(b, grow, shift)).join('');
    const one = [...HAIR.first, ...SEED];
    const two = [...HAIR.second, ...ROOT];
    const thin = (bs: Brush[]) => bs.map((b) => b.map(([x, y, w]) => [x - w * 0.22, y - w * 0.24, Math.max(0.5, w * 0.16)] as [number, number, number]));
    drawn = `<svg viewBox="-20 -12 548 344" role="img" aria-label="${name}" xmlns="http://www.w3.org/2000/svg">
<defs>
<linearGradient id="seed-a" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="60" y2="350"><stop offset="0" stop-color="#ffe6a6"/><stop offset=".32" stop-color="#ffb44e"/><stop offset=".62" stop-color="#e2703a"/><stop offset="1" stop-color="#8a3a4a"/></linearGradient>
<linearGradient id="seed-b" gradientUnits="userSpaceOnUse" x1="260" y1="0" x2="320" y2="350"><stop offset="0" stop-color="#d4fff0"/><stop offset=".32" stop-color="#5fe0cc"/><stop offset=".62" stop-color="#2a98a4"/><stop offset="1" stop-color="#3a4a8a"/></linearGradient>
</defs>
<path d="${all(one, 6, 1)}${all(two, 6, 1)}" fill="#150e22" fill-opacity=".92"/>
<path d="${all(two, 0)}" fill="url(#seed-b)"/><path d="${all(thin(ROOT), 0)}" fill="#fff" fill-opacity=".34"/>
<path d="${all(one, 2.4)}" fill="#150e22"/><path d="${all(one, 0)}" fill="url(#seed-a)"/><path d="${all(thin(SEED), 0)}" fill="#fff" fill-opacity=".34"/>
<path class="sap a" d="M157 136C134 176 84 210 54 224S0 238-14 234M58 146C110 192 160 212 188 224S290 270 262 322" pathLength="100"/>
<path class="sap b" d="M284 2V186C280 240 240 250 270 312M374 98C392 160 440 212 522 204" pathLength="100"/>
</svg>`;
  }
  const box = document.createElement('div');
  box.className = 'logo';
  box.innerHTML = drawn;
  return box;
}

// ---- the evening ----

type RGB = [number, number, number];
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
/** From the top of the sky down to the edge of the land. */
const SKY: [number, RGB][] = [[0, [22, 17, 44]], [0.35, [46, 30, 78]], [0.62, [104, 50, 98]], [0.82, [196, 88, 92]], [0.94, [246, 152, 92]], [1, [255, 200, 120]]];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16 - 0.47);

/** Paints the sky, the hills, two lone trees and what is under the ground. `edge` is where the ground begins, from 0 to 1. */
export function paintEvening(canvas: HTMLCanvasElement, width: number, height: number, edge: number, lights: { x: number; on: boolean; second?: boolean }[]) {
  const size = Math.max(2, Math.min(4, Math.round(Math.min(width, height) / 260)));
  const [w, h] = [Math.ceil(width / size), Math.ceil(height / size)];
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d')!;
  const image = g.createImageData(w, h);
  const ground = Math.round(h * edge);
  const px = (x: number, y: number, c: RGB, a = 1) => {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const at = (y * w + x) * 4;
    for (let i = 0; i < 3; i++) image.data[at + i] = image.data[at + i] * (1 - a) + c[i] * a;
    image.data[at + 3] = 255;
  };
  const rough = noise(7, 46);
  const fine = noise(19, 11);
  const clouds = noise(31, 70);
  // A sky in steps, mixed like old posters, with long thin clouds that catch the last light.
  const sky = (k: number): RGB => { let i = 1; while (i < SKY.length - 1 && SKY[i][0] < k) i++; const [a, b] = [SKY[i - 1], SKY[i]]; return mix(a[1], b[1], Math.max(0, Math.min(1, (k - a[0]) / (b[0] - a[0])))); };
  const sun = { x: w * 0.5, y: ground - h * 0.045, r: Math.max(12, h * 0.085) };
  const hill = (x: number, far: number, tall: number) => ground - tall * (0.35 + rough(x * far + far * 900, far * 300)) - fine(x * far, far * 77) * tall * 0.16;
  const layers = [{ f: 0.55, t: h * 0.2, c: [122, 58, 104] as RGB }, { f: 0.9, t: h * 0.13, c: [82, 42, 88] as RGB }, { f: 1.6, t: h * 0.07, c: [50, 30, 68] as RGB }];
  const tops = layers.map((l) => Array.from({ length: w }, (_, x) => hill(x, l.f, l.t)));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const grain = BAYER[(y & 3) * 4 + (x & 3)];
    if (y < ground) {
      const k = Math.max(0, Math.min(1, Math.round((y / ground) * 22 + grain) / 22));
      let c = sky(k);
      const d = Math.hypot(x - sun.x, y - sun.y);
      if (d < sun.r) c = [255, 236, 178];
      else if (d < sun.r * 3.4) c = mix(c, [255, 190, 110], Math.max(0, Math.round((1 - d / (sun.r * 3.4)) * 5 + grain) / 5) * 0.42);
      const cloud = clouds(x * 0.7, y * 3.4) + fine(x * 0.6, y * 2.2) * 0.3;
      if (cloud + grain * 0.06 > 0.86 && k > 0.2) c = mix(c, k > 0.6 ? [255, 190, 130] : [124, 74, 122], 0.4);
      layers.forEach((l, i) => { if (y > tops[i][x]) c = y - tops[i][x] < 1.4 ? mix(l.c, [255, 170, 110], 0.3) : mix(l.c, [255, 160, 110], Math.max(0, (1 - (ground - y) / l.t) * 0.1)); });
      px(x, y, c);
    } else {
      // Under the ground: layers of earth that get darker and bluer.
      const deep = (y - ground) / Math.max(1, h - ground);
      const band = Math.round((deep + (rough(x * 0.8, y * 2.6) - 0.5) * 0.34 + grain * 0.05) * 7) / 7;
      let c = mix([72, 42, 52], [23, 17, 38], Math.max(0, Math.min(1, band)));
      if (fine(x * 1.5, y * 1.5) > 0.8) c = mix(c, [124, 82, 78], 0.28);
      if (y - ground < 2) c = [150, 176, 84];
      else if (y - ground < 4 + fine(x * 2.4, 3) * 5) c = [78, 108, 66];
      px(x, y, c);
    }
  }
  for (let i = 0; i < w * 0.2; i++) { const [x, y] = [hash(i, 1, 5) * w, hash(i, 2, 5) ** 1.5 * ground * 0.55]; px(x, y, [255, 236, 214], 0.35 + hash(i, 3, 5) * 0.6); }
  for (let x = 0; x < w; x++) { const n = Math.floor(hash(x, 4, 9) * 4); for (let i = 1; i <= n; i++) px(x + (i > 2 ? 1 : 0), ground - i, i === n ? [186, 196, 104] : [78, 108, 66]); }
  // Roots: thick near the top, fewer and thinner below, each with a light side.
  const root = (x: number, y: number, dir: number, thick: number, long: number, tint: RGB, seed: number, depth = 0) => {
    for (let i = 0; i < long && y < h; i++) {
      const left = 1 - i / long;
      dir += (hash(i >> 2, seed, 13) - 0.5) * 0.5 - (dir - Math.PI / 2) * 0.045;
      x += Math.cos(dir); y += Math.sin(dir);
      const t = Math.max(1, thick * left);
      for (let d = 0; d < t; d++) px(x + d - t / 2, y, d < 1 ? mix(tint, [255, 255, 255], 0.25) : mix(tint, [30, 20, 42], 0.25 + (d / t) * 0.5), 0.3 + 0.7 * left);
      if (depth < 2 && i > 6 && hash(i, seed, 21) < 0.06) root(x, y, dir + (hash(i, seed, 23) < 0.5 ? -0.9 : 0.9), t * 0.6, long * 0.5 * left + 8, tint, seed * 7 + i, depth + 1);
    }
  };
  for (const [i, o] of lights.entries()) {
    const at = o.x / size;
    const tint: RGB = o.on ? (o.second ? [88, 214, 194] : [255, 176, 84]) : [112, 82, 96];
    for (let n = 0; n < 5; n++) root(at + (n - 2) * 3, ground + 1, Math.PI / 2 + (n - 2) * 0.5, o.on ? 3.4 : 2.2, (h - ground) * (o.on ? 1.1 : 0.7), tint, 40 + i * 11 + n);
  }
  g.putImageData(image, 0, 0);
}
