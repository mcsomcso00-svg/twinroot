// Everything that glows, warns or falls, painted cell by cell. It only reads the simulation.
import Phaser from 'phaser';
import type { Act } from '../sim/ults';
import type { Beam, Ring, SkyKind, Zone } from '../sim/types';
import type { World } from '../sim/world';
import { FINE } from './art';
import { paintMark } from './arts';
import { blend, CELL, fuzz, grain, ink, Layer, steps, type Ink } from './layer';
import { BLOCK_SIZE, SKY_COLOUR, STUCK } from './props';
import { PLAYER_COLOURS, type GameScene } from './scene';
import { PASSIVE } from '../data/ordeals';
import { nooseOf } from '../sim/ordeal';

const TAU = Math.PI * 2;
const FLOOR = -10000;
const SKY = 100000;
/** Everything with this colour on the ground hurts. */
const DANGER = 0xff3b4e;
/** Waves and beams along the ground: jump over them. */
const JUMP = 0x6fe0ff;
const SAFE = 0x9dff9a;
const PALE = 0xfffaf0;

const D = { faint: ink(DANGER, 0.2), mid: ink(DANGER, 0.34), deep: ink(DANGER, 0.52), edge: ink(0xffc4a8, 0.95), dark: ink(0xa01838, 0.9) };
const W = { crest: ink(0xffffff), pale: ink(0xd4f8ff), body: ink(JUMP, 0.92), deep: ink(0x2f8fd0, 0.8), low: ink(0x1c4a94, 0.55) };
const G = { faint: ink(SAFE, 0.2), mid: ink(SAFE, 0.42), edge: ink(0xd8ffd0, 0.9) };

/** Steps from the middle of a flash to its smoke. */


interface Burst { x: number; y: number; r: number; t: number; colour: number; seed: number }
interface Cut { x: number; y: number; x2: number; y2: number; colour: number; t: number; wide: number }
interface Bolt { points: { x: number; y: number }[]; t: number; colour: number }
interface Column { x: number; y: number; r: number; t: number; dur: number; bolt: boolean }
interface Fall { img: Phaser.GameObjects.Image; x: number; y: number; r: number; t: number; dur: number; sky: SkyKind; stay: number }

export class Fx {
  readonly floor: Layer;
  readonly over: Layer;
  /** The edges of everything dangerous once more, above the darkness. */
  readonly signal: Layer;
  private veil: Layer;
  /** How strongly the edges show, from 0 to 1. */
  lit = 0;
  private bursts: Burst[] = [];
  private cuts: Cut[] = [];
  private bolts: Bolt[] = [];
  private columns: Column[] = [];
  private falls: Fall[] = [];
  private drops = new Map<Zone, Phaser.GameObjects.Image>();
  private blocks = new Map<number, Phaser.GameObjects.Image>();
  private mines = new Map<number, Phaser.GameObjects.Image>();
  private trees = new Map<Act, Phaser.GameObjects.Image>();
  private seed = 0;

  constructor(private s: GameScene) {
    this.floor = new Layer(s, 'fx-floor', FLOOR + 1.2);
    this.veil = new Layer(s, 'fx-veil', SKY - 24, CELL * 2);
    this.signal = new Layer(s, 'fx-signal', SKY - 20);
    this.over = new Layer(s, 'fx-over', SKY - 1);
  }

  begin(x: number, y: number, w: number, h: number, dark: number) {
    this.lit = Math.max(0, Math.min(0.85, dark * 0.9 - 0.15));
    for (const l of [this.floor, this.over, this.signal, this.veil]) l.begin(x, y, w, h);
    this.signal.img.setAlpha(this.lit);
  }

  end() { for (const l of [this.floor, this.over, this.signal, this.veil]) l.end(); }

  // ---- what others ask for ----

  burst(x: number, y: number, r: number, colour: number, wait = 0) { if (this.bursts.length < 60) this.bursts.push({ x, y, r, colour, t: -wait, seed: this.seed++ }); }
  cut(x: number, y: number, x2: number, y2: number, colour: number, wide = 5) { this.cuts.push({ x, y, x2, y2, colour, t: 0, wide }); }
  zap(points: { x: number; y: number }[], colour = 0xffe86a) { this.bolts.push({ points, t: 0, colour }); }

  /** Something comes down here and arrives after this many seconds. */
  drop(x: number, y: number, r: number, dur: number, sky: SkyKind) {
    if (sky === 'bolt' || sky === 'light') { this.columns.push({ x, y, r, t: -dur, dur: sky === 'bolt' ? 0.26 : 0.4, bolt: sky === 'bolt' }); return; }
    if (this.falls.length > 60) return;
    this.falls.push({ img: this.sprite(sky, r), x, y, r, t: 0, dur, sky, stay: STUCK.has(sky) ? 0.55 : 0 });
  }

  private sprite(sky: SkyKind, r: number) {
    return this.s.add.image(0, -9999, `fall-${sky}`).setOrigin(0.5, 0.95).setScale(FINE * Math.max(0.55, Math.min(4.4, r / 24)));
  }

  // ---- one frame ----

  draw(w: World, delta: number, now: number) {
    this.ordeal(w, now);
    for (const z of w.zones) this.zone(w, z, now);
    this.dropsOf(w, now);
    for (const o of w.rings) this.ring(o, now);
    for (const o of w.beams) this.beam(w, o, now);
    this.things(w, now);
    this.weather(w, now);
    for (const a of w.acts) this.act(w, a, now);
    for (const [a, img] of this.trees) if (!w.acts.includes(a)) { img.destroy(); this.trees.delete(a); }
    this.flashes(delta, now);
  }

  // ---- warnings ----

  private zone(w: World, z: Zone, now: number) {
    const t = Math.min(1, z.t / z.dur);
    const run = Math.floor(now * 14);
    if (z.look === 'portal') { this.portal(z, t, now); return; }
    if (z.look === 'gaze') { this.gaze(w, z, t, now); return; }
    if (z.look === 'coin') {
      if (z.r < 1) return;
      const c = t > 0.7 && Math.floor(now * 10) % 2 ? 0xff8a5a : 0xffd84a;
      this.floor.round(z.x, z.y, 0, z.r, (d, a) => (d > z.r - 2.4 ? ink(0x8a5a14, 1) : d > z.r * 0.55 ? ink(c, 1) : Math.abs(Math.cos(a)) * d < 2 || Math.abs(Math.sin(a)) * d < 2 ? ink(0x8a5a14, 1) : ink(0xffec9a, 1)));
      this.floor.round(z.x, z.y, z.r + 3, z.r + 5, (_d, a) => (((a / (Math.PI * 2)) % 1 + 1) % 1 < 1 - t ? ink(0xffffff, 0.9) : 0));
      return;
    }
    if (z.look === 'crown') {
      const hot = Math.floor(now * (4 + t * 14)) % 2 ? 0xffd84a : 0xff7a3a;
      for (let k = -1; k < 2; k++) for (let y = 0; y < 8 - Math.abs(k) * 2; y++) this.over.dot(z.x + k * 5, z.y - 32 - y, ink(hot, 1), 2);
      for (let x = -7; x < 8; x++) this.over.dot(z.x + x, z.y - 31, ink(0xffb03a, 1), 2);
    }
    if (z.shape === 'circle') {
      const spin = now * 1.6;
      this.floor.round(z.x, z.y, 0, z.r, (d, a, i, j) => {
        if (d > z.r - 2.2) return Math.sin((a + spin) * Math.max(4, Math.round(z.r / 5))) > -0.35 ? D.edge : D.dark;
        const full = d < z.r * t;
        if (full && d > z.r * t - 2) return D.edge;
        return ((i + j + run) & 7) < 2 ? (full ? D.deep : D.mid) : full ? D.mid : D.faint;
      });
      if (this.lit) this.signal.oval(z.x, z.y, z.r, z.r, ink(0xff8a7a), 1, (a) => Math.sin((a + spin) * 8) > -0.4);
      return;
    }
    if (z.shape === 'line' && z.tile) {
      // It fills from its middle, like a tile being turned over.
      const half = z.len / 2;
      this.floor.strip(z.x, z.y, z.angle, z.len, z.r, (along, across, i, j) => {
        const d = Math.max(Math.abs(along - half), Math.abs(across));
        if (d > z.r - 2.4) return D.edge;
        if (d > z.r - 5) return D.dark;
        return Math.abs(d - z.r * t) < 1.8 ? D.edge : ((i + j) & 7) < 2 ? D.deep : d < z.r * t ? D.mid : D.faint;
      });
      return;
    }
    if (z.shape === 'line') {
      this.floor.strip(z.x + Math.cos(z.angle) * 8, z.y + Math.sin(z.angle) * 8, z.angle, z.len - 8, z.r, (along, across, i, j) => {
        if (Math.abs(across) > z.r - 1.8) return (Math.floor(along / 6) + run) % 3 ? D.edge : D.dark;
        const full = along < (z.len - 8) * t;
        // Arrows that run the way the strike goes.
        const arrow = ((along + Math.abs(across) * 0.8 - now * 90) % 26 + 26) % 26 < 5;
        return arrow ? (full ? ink(0xffa08a, 0.8) : D.deep) : full ? D.mid : grain(i, j) < 0.7 ? D.faint : 0;
      });
      if (this.lit) for (const s of [-1, 1]) {
        const [ox, oy] = [z.x - Math.sin(z.angle) * z.r * s, z.y + Math.cos(z.angle) * z.r * s];
        this.signal.line(ox, oy, ox + Math.cos(z.angle) * z.len, oy + Math.sin(z.angle) * z.len, ink(0xff8a7a));
      }
      return;
    }
    this.everything(w, z, t, now);
  }

  /** A way from here to somewhere else. */
  private portal(z: Zone, t: number, now: number) {
    const r = z.r * Math.min(1, t * 6, (1 - t) * 8);
    this.floor.round(z.x, z.y, 0, r, (d, a) => {
      const swirl = Math.sin(a * 3 + d * 0.55 - now * 11);
      if (d > r - 2.4) return ink(0xc8fff4, 1);
      return swirl > 0.35 ? ink(0x6affd8, 0.9) : swirl > -0.3 ? ink(0x2a8ad0, 0.85) : ink(0x14204a, 0.9);
    });
  }

  /** An eye that opens wider and wider. Whoever looks at it is tied to it by a line. */
  private gaze(w: World, z: Zone, t: number, now: number) {
    const [x, y, wide] = [z.x, z.y - 62, 26 + t * 14];
    const tall = wide * 0.55 * Math.min(1, t * 3) * (t > 0.94 ? 0.1 : 1);
    for (let i = -wide; i <= wide; i++) {
      const h = tall * Math.sqrt(1 - (i / wide) ** 2);
      for (let j = -h; j <= h; j++) {
        const d = Math.hypot(i, j);
        this.over.dot(x + i, y + j, d < 4 ? ink(0x14060e, 1) : d < 10 + Math.sin(now * 20) ? ink(0xff3a5a, 1) : Math.abs(j) > h - 2 ? ink(0x3a0a1e, 1) : ink(0xfff4e0, 1), 1);
      }
    }
    for (const p of w.players) {
      if (!p.active || p.downed) continue;
      const a = Math.atan2(z.y - p.y, z.x - p.x) - p.facing;
      const looks = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 1.35;
      if (looks) this.over.line(p.x, p.y - 12, x, y, ink(0xff3a5a, 0.5 + t * 0.5));
      this.floor.oval(p.x, p.y, 15, 15, ink(looks ? 0xff3a5a : 0x6affa0, 1), 2);
    }
  }

  /** Marks that want to be stepped on, and a ring that closes in. */
  private ordeal(w: World, now: number) {
    for (const d of w.ordeal.debts) {
      const c = PLAYER_COLOURS[d.who];
      const left = d.t / PASSIVE.debt.time;
      const r = PASSIVE.debt.r;
      this.floor.round(d.x, d.y, 0, r, (q, a) => (q > r - 2.4 ? ink(c, 1) : q > r - 5 ? (((a / (Math.PI * 2)) % 1 + 1) % 1 < left ? ink(0xffffff, 0.95) : 0) : ink(c, 0.25 + Math.sin(now * 9) * 0.12)));
    }
    const room = nooseOf(w);
    if (room === null || room > w.field.r - 1) return;
    const f = w.field;
    this.floor.round(f.x, f.y, room, f.r, (d, a, i, j) => (d < room + 2.6 ? ink(0xffb0ff, 1) : ((i + j + Math.floor(now * 8)) & 7) < 2 ? ink(0xa04ae0, 0.5) : ink(0x5a1a8a, 0.34 + Math.sin(a * 9 + now * 3) * 0.08)));
  }

  /** The whole ring is about to be struck, apart from the green places. */
  private everything(w: World, z: Zone, t: number, now: number) {
    const shade = z.cover ? w.blocks.map((b) => { const far = Math.hypot(b.x - z.x, b.y - z.y) || 1; return { cos: (b.x - z.x) / far, sin: (b.y - z.y) / far, far, r: b.r + 1 }; }) : [];
    const run = Math.floor(now * 16);
    this.floor.round(z.x, z.y, 0, z.r, (d, a, i, j) => {
      const [x, y] = [Math.cos(a) * d, Math.sin(a) * d];
      for (const s of z.safe ?? []) {
        const gap = Math.hypot(z.x + x - s.x, z.y + y - s.y);
        if (gap < s.r) return gap > s.r - 2.4 ? G.edge : (gap - now * 26) % 14 > -4 ? G.mid : G.faint;
      }
      for (const b of shade) if (x * b.cos + y * b.sin > b.far) {
        const side = Math.abs(y * b.cos - x * b.sin);
        if (side < b.r) return side > b.r - 2 ? G.edge : ((i - j + run) & 7) < 2 ? G.mid : G.faint;
      }
      if (d > z.r - 2.4) return D.edge;
      const wave = Math.abs(d - z.r * t) < 3;
      return wave ? D.edge : ((i + j + run) & 7) < 2 ? D.mid : d < z.r * t ? ink(DANGER, 0.3) : D.faint;
    });
    if (this.lit) for (const s of z.safe ?? []) this.signal.oval(s.x, s.y, s.r, s.r, ink(SAFE), 2);
  }

  /** What falls on a warning that comes from the sky. */
  private dropsOf(w: World, now: number) {
    for (const z of w.zones) {
      if (!z.sky) continue;
      const left = z.dur - z.t;
      const fly = Math.min(0.5, z.dur * 0.7);
      if (z.sky === 'light' || z.sky === 'bolt') {
        // A thin line from above shows where it will come down.
        const c = SKY_COLOUR[z.sky];
        for (let k = 0; k < 60; k++) if ((k + Math.floor(now * 30)) % 5 < 2) this.over.dot(z.x, z.y - k * 5, ink(c, 0.7), left < 0.25 ? 2 : 1);
        if (left <= 0.02) this.drop(z.x, z.y, z.r, 0, z.sky);
        continue;
      }
      if (left > fly) continue;
      let img = this.drops.get(z);
      if (!img) this.drops.set(z, (img = this.sprite(z.sky, z.r)));
      this.fly(img, z.x, z.y, z.r, 1 - left / fly, z.sky, now);
    }
    for (const [z, img] of this.drops) {
      if (w.zones.includes(z)) continue;
      this.drops.delete(z);
      // It has landed: some things stay stuck in the ground for a moment.
      if (STUCK.has(z.sky!) && !z.block && z.t >= z.dur - 0.04) this.falls.push({ img, x: z.x, y: z.y, r: z.r, t: 0, dur: 0, sky: z.sky!, stay: 0.6 });
      else img.destroy();
      if (z.t >= z.dur - 0.04) this.burst(z.x, z.y - 4, z.r * 1.15, SKY_COLOUR[z.sky!]);
    }
  }

  private fly(img: Phaser.GameObjects.Image, x: number, y: number, r: number, k: number, sky: SkyKind, now: number) {
    const up = (1 - k * k) * 250;
    const lean = sky === 'fire' || sky === 'star' ? 0.45 : sky === 'arrow' ? 0.18 : 0;
    img.setPosition(Math.round((x + up * lean) / CELL) * CELL, y + 3 - up).setDepth(up > 30 ? SKY - 30 : y + 1).setAngle(lean * -52 * Math.min(1, up / 90) * -1);
    const c = SKY_COLOUR[sky];
    const wide = Math.max(3, r * 0.42);
    // Broken streaks behind it.
    for (let n = 0; n < 5; n++) {
      const off = (n - 2) * wide * 0.5;
      const from = up + r * 1.1 + fuzz(n, Math.floor(now * 20), 3) * 14;
      const long = 26 + fuzz(n, 7, 4) * 46;
      for (let d = 0; d < long; d += CELL * 2) if (fuzz(n, d, Math.floor(now * 24)) > d / long) this.over.dot(x + (from + d) * lean + off, y - from - d, ink(d < 9 ? blend(c, 0xffffff, 0.5) : c, 0.9 - (d / long) * 0.5), n === 2 ? 2 : 1);
    }
    // Its shadow grows.
    this.floor.round(x, y, 0, r * (0.25 + k * 0.5), (_d, _a, i, j) => (grain(i, j) < 0.35 + k * 0.5 ? ink(0x1a1028, 0.55) : 0), 0.6);
  }

  // ---- waves and beams ----

  private ring(o: Ring, now: number) {
    const waiting = o.wait > 0;
    const fade = waiting ? 1 : Math.min(1, (o.max - o.r) / 40);
    const gap = (a: number) => {
      if (!o.gaps) return false;
      const step = TAU / o.gaps;
      const off = ((((a - o.turn) % step) + step * 1.5) % step) - step / 2;
      return Math.abs(off) < o.half;
    };
    // Green lanes show where to stand before the wave arrives.
    if (o.gaps) {
      const from = waiting ? 26 : o.r + 6;
      const to = Math.min(o.max, waiting ? 200 : o.r + 120);
      if (to > from) for (let n = 0; n < o.gaps; n++) {
        const a = o.turn + (n / o.gaps) * TAU;
        this.floor.strip(o.x, o.y, a, to, to * Math.sin(o.half) + 1, (along, across, i, j) => {
          if (along < from * 0.7) return 0;
          const d = Math.sqrt(along * along + across * across);
          if (d < from || d > to) return 0;
          const side = Math.abs(across) * Math.cos(o.half) - along * Math.sin(o.half);
          if (side > 0 || (fade < 1 && grain(i, j) > fade)) return 0;
          if (side > -1.8) return G.edge;
          return ((d + Math.abs(across) * 0.9 - now * 70) % 24 + 24) % 24 < 4 ? G.mid : G.faint;
        });
      }
    }
    if (waiting) {
      const beat = Math.floor(now * 12) % 3;
      if (o.speed < 0) { this.floor.round(o.x, o.y, o.r - 9, o.r, (d, a, i, j) => (gap(a) ? 0 : d < o.r - 6.5 + beat * 2 ? W.crest : grain(i, j) < 0.6 ? W.body : 0)); return; }
      this.floor.round(o.x, o.y, 18, 27, (d, a, i, j) => (gap(a) ? 0 : d > 24.5 - beat * 2 ? W.crest : grain(i, j) < 0.6 ? W.body : 0));
      return;
    }
    const thick = Math.min(17, 6 + o.r * 0.12);
    const inward = o.speed < 0;
    this.floor.round(o.x, o.y, Math.max(0, o.r - (inward ? 4 : thick)), o.r + (inward ? thick : 4), (d0, a, i, j) => {
      if (gap(a)) return 0;
      // One that closes in has its crest on the inside.
      const d = inward ? 2 * o.r - d0 : d0;
      // A crest that never looks the same twice, foam behind it, deep water at the back.
      const n = Math.floor((a * o.r) / 5);
      const top = o.r + 1 + fuzz(n, Math.floor(now * 14), o.id) * 3.2;
      if (d > top || grain(i, j) > fade + 0.05) return 0;
      const back = top - d;
      if (back < 1.9) return W.crest;
      if (back < 4) return fuzz(i, j, Math.floor(now * 14)) > 0.75 ? W.crest : W.pale;
      if (back < 8.5) return W.body;
      if (back < 12) return grain(i, j) < 0.7 ? W.deep : 0;
      return grain(i, j) < 0.4 ? W.low : 0;
    });
    if (this.lit) this.signal.round(o.x, o.y, Math.max(0, o.r - 1.6), o.r + 1.6, (_d, a) => (gap(a) ? 0 : ink(JUMP)));
    if (Math.random() < 0.7) { const a = Math.random() * TAU; if (!gap(a)) this.s.puff(o.x + Math.cos(a) * o.r, o.y + Math.sin(a) * o.r, 1, 0xc8f4ff, 40, 0.4); }
  }

  private beam(w: World, o: Beam, now: number) {
    if (o.t < o.warn) {
      const k = o.t / o.warn;
      const half = 1.4 + k * 5;
      const run = now * (60 + k * 160);
      this.floor.strip(o.x, o.y, o.angle, o.len, half, (along, across, i, j) => {
        if (Math.abs(across) < 1.1) return ((along - run) % 15 + 15) % 15 < 9 ? W.pale : 0;
        return Math.abs(across) > half - 1.6 && grain(i, j) < 0.3 + k * 0.5 ? W.body : grain(i, j) < k * 0.35 ? W.deep : 0;
      });
      // Little arrows on the side it will turn to.
      const side = Math.sign(o.spin);
      if (side) for (let d = 30; d < Math.min(o.len, 150); d += 24) {
        const a = o.angle + side * (0.07 + ((now * 1.5) % 1) * 0.07);
        this.floor.dot(o.x + Math.cos(a) * d, o.y + Math.sin(a) * d, W.pale, 2);
      }
      if (this.lit) this.signal.strip(o.x, o.y, o.angle, o.len, 1, (along) => (((along - run) % 15 + 15) % 15 < 9 ? ink(JUMP) : 0));
      return;
    }
    const reach = w.beamReach(o);
    const tick = Math.floor(now * 24);
    this.floor.strip(o.x, o.y, o.angle, reach, 11, (along, across, i, j) => {
      const part = Math.floor(along / 5);
      // Lumps of light race along it.
      const lump = ((along - now * 420) % 58 + 58) % 58 < 13 ? 2.4 : 0;
      const a = Math.abs(across) - lump + fuzz(part, tick, across > 0 ? 1 : 2) * 2.2 + Math.max(0, 5 - along * 0.3);
      if (a < 1.8) return W.crest;
      if (a < 3.6) return W.pale;
      if (a < 6) return W.body;
      if (a < 8) return grain(i, j) < 0.75 ? W.deep : 0;
      return a < 10 && grain(i, j) < 0.35 ? W.low : 0;
    });
    // It splashes where it ends, or where an obstacle stops it.
    const [ex, ey] = [o.x + Math.cos(o.angle) * reach, o.y + Math.sin(o.angle) * reach];
    const c = steps(JUMP);
    for (const [x, y, r] of [[ex, ey, 11], [o.x, o.y, 9]]) this.floor.round(x, y, 0, r + 4, (d, a) => {
      const edge = r * (0.55 + 0.45 * fuzz(Math.floor((a + 4) * 3), tick, 5));
      return d > edge ? 0 : c[Math.min(3, Math.floor((d / edge) * 4))];
    });
    if (Math.random() < 0.8) this.s.puff(ex, ey, 2, Math.random() < 0.5 ? 0xffffff : JUMP, 110, 0.35);
    if (this.lit) this.signal.strip(o.x, o.y, o.angle, reach, 3, () => ink(JUMP));
  }

  // ---- obstacles and mines ----

  private things(w: World, now: number) {
    for (const b of w.blocks) {
      let img = this.blocks.get(b.id);
      if (!img) this.blocks.set(b.id, (img = this.s.add.image(0, 0, 'dot').setOrigin(0.5, 0.92)));
      const harm = b.max ? Math.min(2, Math.floor((1 - b.hits / b.max) * 3)) : 0;
      const grow = Math.min(1, b.t / 0.22);
      const size = (b.r / BLOCK_SIZE) * FINE;
      const shiver = b.cool > 0.1 && b.t > 0.4 ? Math.sin(now * 80) * 1.4 : 0;
      const going = b.dur - b.t < 1.2 && Math.floor(now * 12) % 2 === 0;
      img.setTexture(`block-${b.kind}${harm}${b.max ? '' : 'h'}`).setPosition(b.x + shiver, b.y + b.r * 0.55).setDepth(b.y + b.r * 0.3).setScale(size * (1.15 - grow * 0.15), size * grow).setAlpha(going ? 0.45 : 1);
      this.floor.round(b.x, b.y + b.r * 0.35, 0, b.r * 1.25, (d, _a, i, j) => (d < b.r || grain(i, j) < 0.5 ? ink(0x1a1028, 0.45) : 0), 0.55);
    }
    this.sweep(this.blocks, new Set(w.blocks.map((b) => b.id)));
    for (const m of w.mines) {
      let img = this.mines.get(m.id);
      const colour = w.enemies.find((e) => e.id === m.owner)?.boss;
      if (!img) this.mines.set(m.id, (img = this.s.add.image(m.x, m.y, 'dot').setOrigin(0.5, 0.6).setDepth(FLOOR + 3)));
      const armed = m.t > 0.9;
      const lit = Math.floor(now * (armed ? 5 : 14)) % 2;
      img.setTexture(`mine-${colour ?? 'stump'}${lit}`).setScale(FINE * 1.25 * Math.min(1, m.t * 4)).setAlpha(m.dur - m.t < 1 && lit ? 0.4 : 1);
      this.floor.oval(m.x, m.y, m.r, m.r, armed ? ink(0xff9a8a, lit ? 0.9 : 0.5) : ink(0xffffff, 0.35), 1, (a) => Math.sin(a * 10 + now * 2) > 0);
    }
    this.sweep(this.mines, new Set(w.mines.map((m) => m.id)));
  }

  private sweep(all: Map<number, Phaser.GameObjects.Image>, seen: Set<number>) {
    for (const [id, img] of all) if (!seen.has(id)) { img.destroy(); all.delete(id); }
  }

  // ---- wind and darkness ----

  private weather(w: World, now: number) {
    const cam = this.s.cameras.main;
    const { x: cx, y: cy, width, height } = cam.worldView;
    if (w.drift) {
      const { dir } = w.drift;
      const [cos, sin] = [Math.cos(dir), Math.sin(dir)];
      const span = Math.max(width, height) * 1.3;
      for (let n = 0; n < 60; n++) {
        const along = ((fuzz(n, 1, 8) + now * (0.5 + fuzz(n, 2, 8) * 0.5)) % 1 - 0.5) * span;
        const across = (fuzz(n, 3, 8) - 0.5) * span;
        const [x, y] = [cx + width / 2 + cos * along - sin * across, cy + height / 2 + sin * along + cos * across];
        const long = 14 + fuzz(n, 4, 8) * 34;
        for (let d = 0; d < long; d += CELL) this.over.dot(x - cos * d, y - sin * d, ink(d < 5 ? 0xffffff : 0xcfeaf6, 0.8 * (1 - d / long)), d < 8 && n % 3 === 0 ? 2 : 1);
      }
    }
    for (const o of w.ropes) {
      const p = w.players[o.who];
      const [x0, y0, x1, y1] = [o.x, o.y - 8, p.x, p.y - 8];
      const long = Math.hypot(x1 - x0, y1 - y0);
      const k = Math.min(1, long / o.need);
      const late = o.dur - o.t < 0.8 && Math.floor(now * 14) % 2 === 0;
      // The tighter it gets, the straighter it is.
      const colour = late ? 0xffffff : k > 0.75 ? 0x7affb0 : 0xff5ac0;
      for (let d = 0; d < long; d += CELL) { const u = d / Math.max(1, long); const s = Math.sin(u * 14 + now * 16) * 7 * (1 - k) + (fuzz(Math.floor(d / 5), Math.floor(now * 20), 4) - 0.5) * 4; this.over.dot(x0 + (x1 - x0) * u - ((y1 - y0) / Math.max(1, long)) * s, y0 + (y1 - y0) * u + ((x1 - x0) / Math.max(1, long)) * s, ink(colour), 2); }
      if (o.to === undefined) {
        this.floor.oval(o.x, o.y, o.need, o.need, ink(0x7affb0, 0.8), 1, (a) => Math.sin(a * 24 + now * 3) > 0);
        this.floor.round(o.x, o.y, 0, 6, () => ink(colour));
      }
      const left = 1 - o.t / o.dur;
      for (let d = -12; d <= 12; d += CELL) this.over.dot(p.x + d, p.y - 38, d / 12 < left * 2 - 1 ? ink(0xff5ac0) : ink(0x2a1a34), 1);
    }
    if (w.mirror > 0) for (const p of w.players) {
      if (!p.active || p.downed) continue;
      const beat = Math.sin(now * 7) * 2;
      const c = ink(w.mirror < 1 && Math.floor(now * 10) % 2 ? 0xffffff : 0xc88aff);
      for (const s of [-1, 1]) for (let d = 0; d < 6; d++) { this.over.dot(p.x + s * (18 + beat - d), p.y - 56 - d * 0.8, c, 3); this.over.dot(p.x + s * (18 + beat - d), p.y - 56 + d * 0.8, c, 3); }
      for (let d = -14; d < 14; d += CELL) this.over.dot(p.x + d, p.y - 56, c, 2);
    }
    if (w.gloom > 0) {
      const deep = Math.min(1, w.gloom);
      // Middle and one over the squared reach of everything that gives light.
      const lights = [
        ...w.players.filter((p) => p.active).map((p) => [p.x, p.y - 6, 1 / 78 ** 2]),
        ...[...w.shots.filter((s) => s.owner >= 0).slice(0, 12), ...w.beams, ...w.rings.filter((r) => r.r < 20)].map((o) => [o.x, o.y, 1 / 34 ** 2]),
      ];
      const dark = [ink(0x0c0818, 0.92), ink(0x120c22, 0.8), ink(0x1a1230, 0.55)];
      this.veil.all((x, y, i, j) => {
        let k = 9;
        for (const o of lights) { const dx = x - o[0], dy = y - o[1]; const d = (dx * dx + dy * dy) * o[2]; if (d < k) k = d; }
        k = Math.sqrt(k);
        k += (grain(i, j) - 0.5) * 0.22;
        if (k < 1 || grain(i, j) > deep) return 0;
        return k < 1.18 ? dark[2] : k < 1.4 ? dark[1] : dark[0];
      });
    }
  }

  // ---- ultimates that stay for a while ----

  /** What an ultimate puts into the world: hammers, moons, dolls, pools. */
  private marks(w: World, a: Act, now: number) {
    for (const m of a.marks) {
      const c = steps(m.colour);
      const { x, y, r } = m;
      if (paintMark(m, this.floor, this.over, now)) continue;
      const shade = (wide: number) => this.floor.round(x, y + 3, 0, wide, (_d, _t, i, j) => (grain(i, j) < 0.6 ? ink(0x1a1028, 0.5) : 0), 0.45);
      switch (m.shape) {
        case 'pool':
          this.floor.round(x, y, 0, r, (d, t, i, j) => {
            const edge = r - 3 + Math.sin(t * 5 + x + now * 2) * 2.4;
            if (d > edge) return 0;
            if (d > edge - 2.2) return c[1];
            const swirl = (d - now * 16 + t * 5 + 200) % 11;
            return swirl < 1.8 ? ink(m.colour, 0.75) : grain(i, j) < 0.55 ? ink(m.colour, 0.34) : 0;
          });
          if (Math.random() < 0.12) this.s.puff(x + (Math.random() - 0.5) * r, y + (Math.random() - 0.5) * r, 1, m.colour, 40, 0.5);
          break;
        case 'ball':
          shade(r);
          this.over.round(x, y - 8, 0, r + 2, (d, _t, i, j) => (d < r * 0.45 ? c[0] : d < r * 0.8 ? c[1] : d < r ? c[2] : grain(i, j) < 0.5 ? c[3] : 0));
          break;
        case 'blade':
          shade(r * 0.8);
          // A crescent that spins.
          this.over.round(x, y - 10, 0, r, (d, t) => {
            const turn = Math.cos(t - m.angle);
            const inner = r * (0.86 - 0.5 * Math.max(0, turn));
            return turn < -0.25 || d < inner ? 0 : d > r - 2.2 ? c[0] : d > inner + 2 ? c[1] : c[3];
          });
          break;
        case 'hammer': {
          shade(r);
          const p = w.players[a.by];
          const [bx, by] = Math.hypot(p.x - x, p.y - y) < 90 ? [p.x, p.y - 10] : [x - Math.cos(m.angle) * 26, y - 10 - Math.sin(m.angle) * 26];
          this.over.line(bx, by, x, y - 10, ink(0x8a5a34), 4);
          this.over.round(x, y - 10, 0, r, (d, t) => (d > r * (0.8 + 0.2 * Math.abs(Math.cos((t - m.angle) * 2))) ? 0 : d > r * 0.72 ? c[1] : Math.sin(t) < -0.2 ? ink(0xb8b4cc) : ink(0x7a7690)));
          break;
        }
        case 'nail': {
          const [cx, sx] = [Math.cos(m.angle), Math.sin(m.angle)];
          const blink = Math.floor(now * 12) % 2;
          this.over.line(x - cx * r, y - sx * r, x + cx * 3, y + sx * 3, ink(0xe8e4f4), 2);
          this.over.dot(x - cx * r, y - sx * r, blink ? c[0] : c[2], 4);
          break;
        }
        case 'snow':
          shade(r);
          this.over.round(x, y - r * 0.7, 0, r, (d, t, i, j) => {
            if (d > r - 1.6) return ink(0x9ac0e0);
            const spot = fuzz(Math.floor((t + m.angle) * 3), Math.floor(d / 5), 3) < 0.2;
            return spot ? ink(0xc0dcf0) : Math.sin(t) > 0.35 && d > r * 0.45 ? ink(0xb8d8ee) : grain(i, j) < 0.1 ? ink(0xd8ecf8) : ink(0xffffff);
          });
          if (Math.random() < 0.5) this.s.puff(x, y, 1, 0xffffff, 60, 0.4);
          break;
        case 'pole':
          shade(6);
          this.over.line(x, y, x, y - 24, ink(0x6a6488), 4);
          this.over.line(x - 1, y, x - 1, y - 24, ink(0xb0acd0), 1);
          this.over.round(x, y - 27, 0, 5 + Math.sin(now * 18 + r) * 0.8, (d) => (d < 2.4 ? c[0] : c[1]));
          break;
        case 'doll': {
          shade(5);
          const bob = Math.sin(now * 9 + r) * 2;
          const paper = ink(0xfff6e4);
          for (const [dx, dy, s] of [[0, -20, 7], [0, -13, 5], [0, -9, 7], [-5, -13, 3], [5, -13, 3], [-3, -4, 3], [3, -4, 3]]) this.over.dot(x + dx, y + dy + bob, paper, s / CELL | 0 || 1);
          this.over.dot(x, y - 10 + bob, c[1], 2);
          break;
        }
        case 'spear': {
          shade(12);
          this.over.line(x, y + 2, x, y - 74, ink(0x8a5a34), 5);
          this.over.line(x - 1.4, y + 2, x - 1.4, y - 74, ink(0xc89058), 1);
          for (let k = 0; k < 9; k++) this.over.line(x - 9 + k, y - 74 - k * 2.4, x + 9 - k, y - 74 - k * 2.4, k < 2 ? c[2] : ink(k % 2 ? 0xd8e0f0 : 0xffffff), 2);
          for (const s of [-1, 1]) this.over.line(x, y - 70, x + s * 12, y - 60 + Math.sin(now * 5) * 2, c[1], 3);
          break;
        }
        case 'cart': {
          shade(15);
          const [cx, sx] = [Math.cos(m.angle), Math.sin(m.angle)];
          for (const s of [-1, 1]) this.over.round(x + s * 10, y - 2, 0, 6, (d) => (d > 4.2 ? ink(0x5a3a22) : d < 1.4 ? c[1] : ink(0xa8743e)));
          this.over.line(x - 9, y - 8, x + 9, y - 8, ink(0x7a4e2a), 4);
          this.over.line(x - cx * 12, y - 13 - sx * 12, x + cx * 16, y - 13 + sx * 16, ink(0xc89058), 4);
          for (const s of [-1, 1]) this.over.line(x + cx * 13, y - 13 + sx * 13, x + cx * 2 - sx * s * 15, y - 13 + sx * 2 + cx * s * 15, c[2], 2);
          this.over.line(x, y - 13, x + cx * 18, y - 13 + sx * 18, ink(0xffffff), 1);
          break;
        }
        case 'hero': {
          shade(7);
          const lean = Math.cos(m.angle) * 5;
          // A shadow of its owner in one colour, leg first.
          this.over.round(x - lean, y - 17, 0, 6, () => ink(m.colour, 0.75));
          this.over.line(x - lean * 0.6, y - 12, x, y - 5, ink(m.colour, 0.7), 6);
          this.over.line(x, y - 6, x + Math.cos(m.angle) * 13, y - 6 + Math.sin(m.angle) * 9, ink(m.colour, 0.85), 3);
          this.over.dot(x - lean + Math.sign(lean) * 2, y - 18, ink(0xffffff), 1);
          break;
        }
        case 'edge': {
          const [cx, sx] = [Math.cos(m.angle), Math.sin(m.angle)];
          for (let k = 0; k < r; k += CELL * 2) this.over.dot(x + cx * (12 + k), y - 12 + sx * (12 + k), Math.random() < 0.5 ? c[0] : c[1], 3);
          this.over.line(x + cx * 10, y - 12 + sx * 10, x + cx * (10 + r), y - 12 + sx * (10 + r), c[0], 2);
          break;
        }
      }
    }
  }

  private act(w: World, a: Act, now: number) {
    if (a.marks.length) this.marks(w, a, now);
    if (a.id === 'serpent') {
      const c = steps(a.colour === 0xffffff ? 0xff8a3a : a.colour);
      for (let k = 21; k >= 0; k--) {
        const t = a.t - k * 0.035;
        if (t < 0) continue;
        const turn = t * 4.4;
        const far = 46 + Math.sin(t * 2.2) * 24;
        const [x, y] = [a.at.x + Math.cos(turn) * far, a.at.y + Math.sin(turn) * far - 10];
        const r = k === 0 ? 11 : 9.5 * (1 - k / 24);
        this.over.round(x, y, 0, r, (d, _a, i, j) => (d < r * 0.4 ? c[k < 4 ? 0 : 1] : d < r * 0.72 ? c[1 + +(k > 8)] : grain(i, j) < 0.8 ? c[2 + +(k > 12)] : 0));
        if (k % 4 === 1) for (const s of [-1, 1]) this.over.dot(x + Math.cos(turn) * s * (r + 3), y + Math.sin(turn) * s * (r + 3), c[3], 2);
        if (k === 0) {
          // Jaws and an eye.
          const go = turn + Math.PI / 2;
          for (const s of [-0.5, 0.5]) this.over.line(x, y, x + Math.cos(go + s) * 17, y + Math.sin(go + s) * 17, c[1], 3);
          this.over.dot(x + Math.cos(go) * 5, y + Math.sin(go) * 5 - 3, ink(0x3a0a1a), 2);
        }
      }
      if (Math.random() < 0.7) this.s.puff(a.at.x + (Math.random() - 0.5) * 120, a.at.y + (Math.random() - 0.5) * 100, 1, 0xffb04a, 50, 0.5);
    } else if (a.id === 'orb') {
      const c = steps(0xffe86a);
      const r = 17 + Math.sin(now * 20) * 1.6;
      const tick = Math.floor(now * 18);
      this.over.round(a.at.x, a.at.y - 14, 0, r + 6, (d, turn, i, j) => {
        const edge = r + fuzz(Math.floor((turn + 4) * 4), tick, 6) * 6;
        return d > edge ? 0 : d < r * 0.4 ? c[0] : d < r * 0.68 ? c[1] : d < r ? c[2] : grain(i, j) < 0.5 ? c[2] : 0;
      });
      for (let n = 0; n < 2; n++) { const t = fuzz(n, tick, 9) * TAU; this.bolt([{ x: a.at.x, y: a.at.y - 14 }, { x: a.at.x + Math.cos(t) * 40, y: a.at.y - 14 + Math.sin(t) * 32 }], 0, 0xffe86a, n); }
      this.floor.round(a.at.x, a.at.y + 4, 0, 22, (_d, _a, i, j) => (grain(i, j) < 0.6 ? ink(0x1a1028, 0.5) : 0), 0.45);
    } else if (a.id === 'grove') {
      let img = this.trees.get(a);
      if (!img) this.trees.set(a, (img = this.s.add.image(a.at.x, a.at.y + 4, 'rootH').setOrigin(0.5, 0.8).setDepth(a.at.y)));
      const grown = Math.min(1, a.t * 3, Math.max(0, 6.2 - a.t) * 3);
      img.setScale(FINE * grown).setAlpha(0.95);
      const wide = 95 * (1 + w.players[a.by].build.area / 100);
      this.floor.round(a.at.x, a.at.y, 0, wide, (d, turn, i, j) => {
        if (d > wide - 2.4) return Math.sin(turn * 24 + now * 3) > -0.2 ? ink(0xd8ffd0, 0.95) : ink(0x4a9a5a, 0.9);
        return Math.abs(d - ((now * 46) % wide)) < 2.4 ? ink(SAFE, 0.6) : grain(i, j) < 0.3 ? ink(SAFE, 0.3) : 0;
      });
    } else if (a.id === 'duo') {
      const [p, q] = w.players;
      if (a.t < 1.6) this.bolt([{ x: p.x, y: p.y - 10 }, { x: q.x, y: q.y - 10 }], a.t / 1.6, 0xfff0c0, Math.floor(now * 26));
    }
  }

  // ---- what is over in a moment ----

  private flashes(delta: number, now: number) {
    this.falls = this.falls.filter((f) => {
      f.t += delta;
      if (f.t < f.dur) { this.fly(f.img, f.x, f.y, f.r, f.t / f.dur, f.sky, now); return true; }
      const after = f.t - f.dur;
      if (after > f.stay) {
        if (f.stay) this.s.puff(f.x, f.y - 8, 8, SKY_COLOUR[f.sky], 60, 0.4);
        f.img.destroy();
        return false;
      }
      const sink = Math.max(0, after - f.stay * 0.6) * 24;
      f.img.setPosition(f.x, f.y + 4 + sink).setDepth(f.y + 1).setAngle(f.sky === 'arrow' ? 10 : 0).setAlpha(after > f.stay * 0.6 && Math.floor(now * 24) % 2 ? 0.4 : 1);
      return true;
    });

    this.columns = this.columns.filter((c) => (c.t += delta) < c.dur);
    for (const c of this.columns) {
      if (c.t < 0) continue;
      const k = c.t / c.dur;
      if (c.bolt) {
        const n = Math.floor(c.t * 30) + Math.round(c.x);
        this.bolt([{ x: c.x + (fuzz(n, 1, 2) - 0.5) * 60, y: c.y - 270 }, { x: c.x, y: c.y }], k * 0.8, 0xffe86a, n, 2);
      } else {
        const half = c.r * 0.8 * (1 - k * k);
        const s = steps(SKY_COLOUR.light);
        this.over.strip(c.x, c.y + 3, -Math.PI / 2, 290, half, (along, across, i, j) => {
          const a = Math.abs(across) / Math.max(1, half) + fuzz(Math.floor(along / 7), Math.floor(now * 26), 3) * 0.25;
          if (grain(i, j) < (along / 290) * 0.9 - 0.1) return 0;
          return a < 0.36 ? s[0] : a < 0.62 ? s[1] : a < 0.9 ? ink(0xffc860, 0.85) : grain(i, j) < 0.5 ? ink(0xff9a40, 0.7) : 0;
        });
      }
    }

    this.bursts = this.bursts.filter((b) => (b.t += delta * 3.4) < 1);
    for (const b of this.bursts) {
      if (b.t < 0) continue;
      const c = steps(b.colour);
      const out = b.r * (0.35 + 0.65 * Math.sqrt(b.t));
      const hole = b.t < 0.22 ? 0 : out * Math.min(0.94, (b.t - 0.22) * 1.35);
      this.over.round(b.x, b.y, hole * 0.8, out * 1.1, (d, a, i, j) => {
        const lump = fuzz(Math.floor((a + 4) * Math.max(3, b.r * 0.12)), b.seed, 1);
        const edge = out * (0.82 + lump * 0.26);
        if (d > edge || d < hole * (0.8 + lump * 0.2)) return 0;
        // Holes open up in it while it cools down.
        if (b.t > 0.35 && grain(i, j) < (b.t - 0.35) * 1.5) return 0;
        const heat = b.t * 3.4 + (d / edge) * 1.7 - 0.7 + fuzz(i >> 1, j >> 1, b.seed) * 0.8;
        return c[Math.max(0, Math.min(4, Math.floor(heat)))];
      }, 0.88);
    }

    this.cuts = this.cuts.filter((c) => (c.t += delta * 5) < 1);
    for (const c of this.cuts) {
      const len = Math.hypot(c.x2 - c.x, c.y2 - c.y) || 1;
      const a = Math.atan2(c.y2 - c.y, c.x2 - c.x);
      const long = len * 1.3;
      const s = steps(c.colour);
      const [x, y] = [c.x - Math.cos(a) * len * 0.15, c.y - Math.sin(a) * len * 0.15 - 8];
      this.over.strip(x, y, a, long, c.wide + 2, (along, across, i, j) => {
        const k = along / long;
        if (k < c.t * 1.2 - 0.4) return 0;
        const half = c.wide * Math.sin(Math.min(1, k * 1.02) * Math.PI) ** 0.7 * (1 - c.t * 0.75);
        const d = Math.abs(across);
        return d > half ? 0 : d < half * 0.4 ? s[0] : d < half * 0.75 ? s[1] : grain(i, j) < 0.85 ? s[2] : 0;
      });
    }

    this.bolts = this.bolts.filter((z) => (z.t += delta * 5) < 1);
    for (const z of this.bolts) this.bolt(z.points, z.t, z.colour, Math.floor(now * 30));
  }

  /** Lightning in straight little steps, with a branch or two. */
  private bolt(points: { x: number; y: number }[], t: number, colour: number, seed: number, wide = 1) {
    const [edge, core] = [ink(blend(colour, 0x6a8aff, 0.25), 1 - t * 0.6), ink(t < 0.5 ? 0xffffff : blend(colour, 0xffffff, 0.5))];
    for (let n = 1; n < points.length; n++) {
      const [from, to] = [points[n - 1], points[n]];
      const count = Math.max(2, Math.round(Math.hypot(to.x - from.x, to.y - from.y) / 15));
      let [x, y] = [from.x, from.y];
      const path: [number, number, number, number][] = [];
      for (let i = 1; i <= count; i++) {
        const k = i / count;
        const off = i === count ? 0 : (fuzz(i, n, seed) - 0.5) * 18;
        const [nx, ny] = [from.x + (to.x - from.x) * k + off, from.y + (to.y - from.y) * k - off * 0.7];
        path.push([x, y, nx, ny]);
        if (fuzz(i, seed, 4) > 0.72 && t < 0.5) path.push([nx, ny, nx + (fuzz(i, seed, 5) - 0.5) * 34, ny + fuzz(i, seed, 6) * 20]);
        [x, y] = [nx, ny];
      }
      for (const p of path) this.over.line(...p, edge, 2 + wide);
      for (const p of path) this.over.line(...p, core, wide);
    }
  }

  // ---- weapons ----

  /** A crescent that is thin at the start of a cut and thick at the blade. */
  arc(x: number, y: number, from: number, tip: number, outer: number, thick: number, fade: number, glow: number, rim: number) {
    const span = tip - from;
    if (Math.abs(span) < 0.02) return;
    const c = [ink(PALE), ink(blend(glow, 0xffffff, 0.45)), ink(glow, 0.92), ink(blend(glow, 0x2a1438, 0.45), 0.75)];
    this.over.round(x, y, outer - thick - 3, outer + 1.5, (d, a, i, j) => {
      // How far along the cut this cell is, from its start to the blade.
      let k = (a - from) / span;
      const turn = TAU / Math.abs(span);
      k = ((k % turn) + turn) % turn;
      if (k > 1) return 0;
      const back = outer - d;
      const wide = 1.6 + thick * k;
      if (back > wide || grain(i, j) > fade * (0.35 + k * 1.1)) return 0;
      if (back < 0.4) return ink(rim);
      return back < wide * 0.36 ? c[0] : back < wide * 0.58 ? c[1] : back < wide * 0.84 ? c[2] : c[3];
    }, 0.92);
  }

  thrust(x: number, y: number, angle: number, range: number, fade: number, glow: number) {
    const c = [ink(PALE), ink(blend(glow, 0xffffff, 0.4)), ink(glow, 0.9)];
    this.over.strip(x + Math.cos(angle) * 14, y + Math.sin(angle) * 14, angle, range - 7, 6, (along, across, i, j) => {
      const k = along / (range - 7);
      const half = k > 0.8 ? (1 - k) * 27 : 1.6 + k * 4.4;
      const d = Math.abs(across);
      if (d > half || grain(i, j) > fade * (0.4 + k)) return 0;
      return d < half * 0.35 ? c[0] : d < half * 0.7 ? c[1] : c[2];
    });
  }

  /** A small ball of light, such as the one at the tip of a staff. */
  spark(x: number, y: number, r: number, colour: number, now: number) {
    const c = steps(colour);
    this.over.round(x, y, 0, r, (d, _a, i, j) => (d < r * 0.36 ? c[0] : d < r * 0.66 ? c[1] : grain(i, j) < 0.62 + Math.sin(now * 9) * 0.1 ? ink(colour, 0.75) : 0));
  }

  /** Marks the enemy a player has chosen: four corners that breathe. */
  lock(x: number, y: number, r: number, colour: number, now: number) {
    const [w, h] = [r * 1.5 + 5 + Math.sin(now * 6) * 1.6, r * 0.8 + 5 + Math.sin(now * 6)];
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const [c, off] of [[ink(0x1b1626), 1.5], [ink(colour), 0]] as const) {
      this.floor.line(x + sx * w, y + sy * h + off, x + sx * (w - 8), y + sy * h + off, c, 2);
      this.floor.line(x + sx * w, y + sy * h + off, x + sx * w, y + sy * (h - 6) + off, c, 2);
    }
  }

  /** Plates around something that has to be cracked first. */
  shell(x: number, y: number, r: number, share: number, colour: number, now: number) {
    const c = [ink(0xffffff, 0.95), ink(blend(colour, 0xffffff, 0.45), 0.85), ink(colour, 0.6)];
    const n = 14;
    this.over.round(x, y, r - 4, r + 3, (d, a, i, j) => {
      const part = ((a + now * 0.4 + TAU * 2) % TAU) / TAU * n;
      if (part % 1 < 0.12 || Math.floor(part) / n > share) return 0;
      return d > r + 1 ? c[0] : d > r - 1.5 ? c[1] : grain(i, j) < 0.7 ? c[2] : 0;
    }, 1.06);
  }

  /** A soft-looking bubble made of hard pixels. */
  bubble(x: number, y: number, rx: number, ry: number, colour: number, strong: number, now: number) {
    this.over.round(x, y, 0, rx, (d, a, i, j) => {
      if (d > rx - 2) return ink(blend(colour, 0xffffff, 0.5), 0.45 + strong * 0.5);
      if (a < -1.9 && a > -2.8 && d > rx * 0.6 && d < rx * 0.78) return ink(0xffffff, 0.8);
      return ((i + j + Math.floor(now * 8)) & 7) === 0 ? ink(colour, 0.4) : grain(i, j) < 0.22 ? ink(colour, 0.24) : 0;
    }, ry / rx);
  }

  /** A mark on the ground that shows how far something of the players reaches. */
  area(x: number, y: number, r: number, colour: number, rim: number, fade: number, now: number) {
    this.floor.round(x, y, 0, r, (d, a, i, j): Ink => {
      if (grain(i, j) > fade + 0.02) return 0;
      if (d > r - 2) return Math.sin(a * 14 + now * 2) > -0.3 ? ink(rim, 0.9) : 0;
      return ((i - j + Math.floor(now * 6)) & 7) < 2 ? ink(colour, 0.3) : ink(colour, 0.12);
    });
  }
}
