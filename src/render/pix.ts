// A tiny pixel painter. Shapes are lit from the upper left and use short colour ramps, which gives the look of
// hand-placed pixel art. Works without a page, so the ground can be painted in the background.

export type RGB = [number, number, number];
/** Colours from darkest to lightest, packed for direct pixel writes. */
export type Ramp = number[];

const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export const mixRGB = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const pack = (c: RGB, k = 1) =>
  ((255 << 24) | (clamp(c[2] * k, 0, 255) << 16) | (clamp(c[1] * k, 0, 255) << 8) | (clamp(c[0] * k, 0, 255) | 0)) >>> 0;
export const unpack = (c: number): RGB => [c & 255, (c >> 8) & 255, (c >> 16) & 255];
export const hex = (s: string): RGB => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];

const SHADE: RGB = [34, 18, 62];
const LIGHT: RGB = [255, 244, 190];

/** Six steps around one colour. Shadows lean violet and highlights lean warm. */
export function ramp(base: string | RGB, contrast = 1): Ramp {
  const c = typeof base === 'string' ? hex(base) : base;
  return [
    mixRGB(c, SHADE, 0.72 * contrast), mixRGB(c, SHADE, 0.48 * contrast), mixRGB(c, SHADE, 0.22 * contrast),
    c, mixRGB(c, LIGHT, 0.3 * contrast), mixRGB(c, LIGHT, 0.62 * contrast),
  ].map((v) => pack(v));
}

export const INK = pack([27, 20, 38]);
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16 - 0.47);

export class Pix {
  readonly d: Uint32Array<ArrayBuffer>;

  constructor(readonly w: number, readonly h: number) {
    this.d = new Uint32Array(w * h);
  }

  set(x: number, y: number, c: number) {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c;
  }

  get(x: number, y: number) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : 0;
  }

  rect(x: number, y: number, w: number, h: number, c: number) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(Math.round(x) + i, Math.round(y) + j, c);
  }

  line(x0: number, y0: number, x1: number, y1: number, c: number) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) this.set(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c);
  }

  /** Picks a ramp colour for a brightness from 0 to 1, with a little ordered dithering between steps. */
  tone(x: number, y: number, c: Ramp, t: number, dither = 0.5) {
    const i = Math.floor(clamp(t, 0, 0.999) * c.length + BAYER[(y & 3) * 4 + (x & 3)] * dither);
    this.set(x, y, c[clamp(i, 0, c.length - 1)]);
  }

  /** A rounded form. `bump` can add texture to the lighting, `keep` can cut parts away. */
  ball(cx: number, cy: number, rx: number, ry: number, c: Ramp, o: { bump?: (x: number, y: number) => number; keep?: (x: number, y: number) => boolean; lift?: number; dither?: number } = {}) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x - cx) / rx;
        const ny = (y - cy) / ry;
        const r = nx * nx + ny * ny;
        if (r > 1 || (o.keep && !o.keep(x, y))) continue;
        const light = 0.36 - nx * 0.3 - ny * 0.42 + Math.sqrt(1 - r) * 0.24;
        this.tone(x, y, c, light + (o.lift ?? 0) + (o.bump?.(x, y) ?? 0), o.dither);
      }
    }
  }

  /** A tapering limb. */
  limb(x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, c: Ramp, bump?: (x: number, y: number) => number) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = dx * dx + dy * dy || 1;
    const r = Math.max(r0, r1);
    for (let y = Math.floor(Math.min(y0, y1) - r); y <= Math.ceil(Math.max(y0, y1) + r); y++) {
      for (let x = Math.floor(Math.min(x0, x1) - r); x <= Math.ceil(Math.max(x0, x1) + r); x++) {
        const t = clamp(((x - x0) * dx + (y - y0) * dy) / len);
        const rr = r0 + (r1 - r0) * t;
        const nx = (x - x0 - dx * t) / rr;
        const ny = (y - y0 - dy * t) / rr;
        const d = nx * nx + ny * ny;
        if (d > 1) continue;
        this.tone(x, y, c, 0.44 - nx * 0.34 - ny * 0.3 + Math.sqrt(1 - d) * 0.16 + (bump?.(x, y) ?? 0));
      }
    }
  }

  /** A filled shape. Brightness comes from the function, or runs from the upper left to the lower right. */
  poly(points: [number, number][], c: Ramp, light?: (x: number, y: number) => number) {
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
      for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) {
        let inside = false;
        for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
          const [ax, ay] = points[i];
          const [bx, by] = points[j];
          if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
        }
        if (inside) this.tone(x, y, c, light ? light(x, y) : 0.85 - ((x - x0) / (x1 - x0 + 1)) * 0.35 - ((y - y0) / (y1 - y0 + 1)) * 0.4);
      }
    }
  }

  /** Letter grids, for small things that are easier to place by hand. */
  stamp(rows: string[], colours: Record<string, number>, x: number, y: number, flip = false) {
    rows.forEach((row, j) => [...row].forEach((ch, i) => {
      if (colours[ch]) this.set(x + (flip ? row.length - 1 - i : i), y + j, colours[ch]);
    }));
  }

  copy(from: Pix, x: number, y: number, flip = false) {
    for (let j = 0; j < from.h; j++) {
      for (let i = 0; i < from.w; i++) {
        const c = from.d[j * from.w + i];
        if (c) this.set(x + (flip ? from.w - 1 - i : i), y + j, c);
      }
    }
  }

  /** A thin light along the upper left rim and a shadow along the lower right one. */
  private rim() {
    const before = this.d.slice();
    const at = (x: number, y: number) => (x >= 0 && y >= 0 && x < this.w && y < this.h ? before[y * this.w + x] : 0);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const c = at(x, y);
        if (!c) continue;
        const up = !at(x, y - 1) || !at(x - 1, y);
        const down = !at(x, y + 1) || !at(x + 1, y);
        if (up !== down) this.d[y * this.w + x] = pack(mixRGB(unpack(c), up ? LIGHT : SHADE, up ? 0.24 : 0.26));
      }
    }
  }

  /** Dark edge around everything, tinted by the colour it borders. */
  outline(strength = 0.78): this {
    this.rim();
    const before = this.d.slice();
    const at = (x: number, y: number) => (x >= 0 && y >= 0 && x < this.w && y < this.h ? before[y * this.w + x] : 0);
    const ink = unpack(INK);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (at(x, y)) continue;
        const next = at(x, y + 1) || at(x + 1, y) || at(x - 1, y) || at(x, y - 1);
        if (next) this.set(x, y, pack(mixRGB(unpack(next), ink, strength)));
      }
    }
    return this;
  }

  canvas(): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = this.w;
    canvas.height = this.h;
    canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(this.d.buffer), this.w, this.h), 0, 0);
    return canvas;
  }
}
