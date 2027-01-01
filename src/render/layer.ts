// A coarse picture over the visible part of the world. Everything that glows, bursts or warns is painted into it cell by
// cell, so light looks like hand-placed pixels instead of smooth curves.
import type Phaser from 'phaser';

/** World units in one cell. */
export const CELL = 1.5;
/** Painted colour: alpha, blue, green, red. 0 leaves the cell alone. */
export type Ink = number;

/** Turns 0xrrggbb into the byte order of the picture. */
export const ink = (c: number, alpha = 1): Ink => (((alpha * 255) << 24) | ((c & 255) << 16) | (c & 0xff00) | ((c >> 16) & 255)) >>> 0;
const part = (a: number, b: number, t: number) => Math.round(a + (b - a) * t);
export const blend = (a: number, b: number, t: number) => (part((a >> 16) & 255, (b >> 16) & 255, t) << 16) | (part((a >> 8) & 255, (b >> 8) & 255, t) << 8) | part(a & 255, b & 255, t);

const ORDER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
/** Pattern from 0 to 1 that decides which cells survive while something fades. */
export const grain = (i: number, j: number) => ORDER[(j & 3) * 4 + (i & 3)];
/** Cheap noise from 0 to 1. */
export const fuzz = (a: number, b: number, c = 0) => {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Gets the distance and angle from the middle and the cell, and gives the colour. */
type Round = (d: number, a: number, i: number, j: number) => Ink;
type Along = (along: number, across: number, i: number, j: number) => Ink;

/** White, pale, the colour itself, and two darker ones. */
export const steps = (colour: number) => [ink(0xffffff), ink(blend(colour, 0xffffff, 0.6)), ink(colour), ink(blend(colour, 0x3a1a4a, 0.4), 0.92), ink(blend(colour, 0x2a1438, 0.72), 0.7)];

export class Layer {
  readonly img: Phaser.GameObjects.Image;
  private tex: Phaser.Textures.CanvasTexture;
  private px!: Uint32Array;
  private w = 0;
  private h = 0;
  /** Cell in the upper left corner. */
  private ox = 0;
  private oy = 0;
  private dirty = false;
  private shown = false;

  constructor(scene: Phaser.Scene, key: string, depth: number, private u = CELL) {
    this.tex = scene.textures.createCanvas(key, Math.ceil((520 * CELL) / u), Math.ceil((300 * CELL) / u))!;
    this.img = scene.add.image(0, 0, key).setOrigin(0).setScale(this.u).setDepth(depth).setVisible(false);
    this.take();
  }

  private take() {
    this.px = this.tex.pixels as unknown as Uint32Array;
    this.w = this.tex.width;
    this.h = this.tex.height;
  }

  /** Starts a new picture around the camera. */
  begin(x: number, y: number, wide: number, tall: number) {
    const [w, h] = [Math.ceil(wide / this.u) + 14, Math.ceil(tall / this.u) + 14];
    if (w > this.w || h > this.h) {
      this.tex.setSize(Math.max(w + 40, this.w), Math.max(h + 30, this.h));
      this.tex.update();
      this.take();
      this.img.setTexture(this.tex.key);
    }
    if (this.dirty) this.px.fill(0);
    this.dirty = false;
    this.ox = Math.round(x / this.u - this.w / 2);
    this.oy = Math.round(y / this.u - this.h / 2);
  }

  end() {
    if (this.dirty) {
      this.tex.context.putImageData(this.tex.imageData, 0, 0);
      this.tex.refresh();
      this.img.setPosition(this.ox * this.u, this.oy * this.u);
    }
    if (this.shown !== this.dirty) this.img.setVisible((this.shown = this.dirty));
  }

  /** One cell, counted from the corner of the world. */
  cell(i: number, j: number, c: Ink) {
    const [x, y] = [i - this.ox, j - this.oy];
    if (!c || x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.dirty = true;
    const at = y * this.w + x;
    const top = c >>> 24;
    const under = this.px[at];
    if (top > 250 || !under) { this.px[at] = c; return; }
    // The usual way of laying one see-through colour over another, in whole numbers.
    const low = ((under >>> 24) * (255 - top) + 127) / 255 | 0;
    const all = top + low;
    const b = (((c >>> 16) & 255) * top + ((under >>> 16) & 255) * low) / all | 0;
    const g = (((c >>> 8) & 255) * top + ((under >>> 8) & 255) * low) / all | 0;
    const r = ((c & 255) * top + (under & 255) * low) / all | 0;
    this.px[at] = ((all << 24) | (b << 16) | (g << 8) | r) >>> 0;
  }

  dot(x: number, y: number, c: Ink, size = 1) {
    const [i, j] = [Math.round(x / this.u - size / 2), Math.round(y / this.u - size / 2)];
    for (let b = 0; b < size; b++) for (let a = 0; a < size; a++) this.cell(i + a, j + b, c);
  }

  /** Everything between two distances from a point. Squash flattens it. */
  round(x: number, y: number, r0: number, r1: number, paint: Round, squash = 1) {
    if (r1 <= 0) return;
    const tall = r1 * squash;
    const [j0, j1] = [Math.max(this.oy, Math.floor((y - tall) / this.u)), Math.min(this.oy + this.h - 1, Math.ceil((y + tall) / this.u))];
    const [lo, hi] = [this.ox, this.ox + this.w - 1];
    for (let j = j0; j <= j1; j++) {
      const dy = ((j + 0.5) * this.u - y) / squash;
      const out = r1 * r1 - dy * dy;
      if (out <= 0) continue;
      const far = Math.sqrt(out);
      const near = r0 > 0 && r0 * r0 > dy * dy ? Math.sqrt(r0 * r0 - dy * dy) : 0;
      const run = (from: number, to: number) => {
        for (let i = Math.max(lo, Math.ceil(from / this.u - 0.5)); i <= Math.min(hi, Math.floor(to / this.u - 0.5)); i++) {
          const dx = (i + 0.5) * this.u - x;
          const c = paint(Math.sqrt(dx * dx + dy * dy), Math.atan2(dy, dx), i, j);
          if (c) this.cell(i, j, c);
        }
      };
      if (near) { run(x - far, x - near); run(x + near + 0.001, x + far); } else run(x - far, x + far);
    }
  }

  /** A straight strip. Along runs from 0 to its length, across from minus half to half. */
  strip(x: number, y: number, angle: number, len: number, half: number, paint: Along) {
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const ys = [0, len].flatMap((d) => [-half, half].map((s) => y + sin * d + cos * s));
    const [j0, j1] = [Math.max(this.oy, Math.floor(Math.min(...ys) / this.u)), Math.min(this.oy + this.h - 1, Math.ceil(Math.max(...ys) / this.u))];
    for (let j = j0; j <= j1; j++) {
      const dy = (j + 0.5) * this.u - y;
      let [lo, hi] = [-1e9, 1e9];
      // Where this row lies inside the strip.
      const keep = (k: number, base: number, from: number, to: number) => {
        if (Math.abs(k) < 1e-6) { if (base < from || base > to) hi = -1e9; return; }
        const [a, b] = [(from - base) / k, (to - base) / k];
        lo = Math.max(lo, Math.min(a, b));
        hi = Math.min(hi, Math.max(a, b));
      };
      keep(cos, dy * sin, 0, len);
      keep(-sin, dy * cos, -half, half);
      for (let i = Math.max(this.ox, Math.ceil((x + lo) / this.u - 0.5)); i <= Math.min(this.ox + this.w - 1, Math.floor((x + hi) / this.u - 0.5)); i++) {
        const dx = (i + 0.5) * this.u - x;
        const c = paint(dx * cos + dy * sin, dy * cos - dx * sin, i, j);
        if (c) this.cell(i, j, c);
      }
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, c: Ink, size = 1) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / this.u));
    for (let k = 0; k <= n; k++) this.dot(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, c, size);
  }

  /** The edge of an ellipse, with gaps when it is dashed. */
  oval(x: number, y: number, rx: number, ry: number, c: Ink, size = 1, dash: (a: number) => boolean = () => true) {
    const n = Math.ceil(((rx + ry) * Math.PI) / this.u);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      if (dash(a)) this.dot(x + Math.cos(a) * rx, y + Math.sin(a) * ry, c, size);
    }
  }

  /** The whole visible picture. */
  all(paint: (x: number, y: number, i: number, j: number) => Ink) {
    for (let j = this.oy; j < this.oy + this.h; j++) for (let i = this.ox; i < this.ox + this.w; i++) {
      const c = paint((i + 0.5) * this.u, (j + 0.5) * this.u, i, j);
      if (c) this.cell(i, j, c);
    }
  }
}
