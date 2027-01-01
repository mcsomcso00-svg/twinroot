// How the arts of the weapons look while they last, and their small pictures for the keys and the book.
import { ART, type ArtId } from '../data/arts';
import type { WeaponKind } from '../sim/types';
import type { Mark } from '../sim/ults';
import { CELL, fuzz, ink, steps, type Layer } from './layer';
import { INK, pack, Pix, ramp, type Ramp } from './pix';

const TAU = Math.PI * 2;
const SQUASH = 0.62;

/** Draws one of them. Says whether it knew the shape. */
export function paintMark(m: Mark, floor: Layer, over: Layer, now: number): boolean {
  const c = steps(m.colour);
  const { x, y, r } = m;
  const shade = (wide: number) => floor.round(x, y + 3, 0, wide, (_d, _t, i, j) => ((i + j) % 2 ? ink(0x1a1028, 0.5) : 0), 0.45);
  const beat = Math.floor(now * 14);
  switch (m.shape) {
    case 'flame': {
      floor.round(x, y, 0, r, (d, _t, i, j) => (d < r * (0.7 + fuzz(i, j, beat >> 1) * 0.3) ? (fuzz(i, j) < 0.5 ? ink(0xff5a1a, 0.75) : ink(0x8a1a1a, 0.7)) : 0), SQUASH);
      for (let k = -3; k <= 3; k++) {
        const tall = (34 - Math.abs(k) * 6) * (0.7 + fuzz(k, beat, x) * 0.5);
        for (let h = 0; h < tall; h += CELL) {
          const w = (1 - h / tall) * 5;
          const sway = Math.sin(now * 9 + h * 0.2 + k) * (h / tall) * 4;
          for (let d = -w; d <= w; d += CELL) over.dot(x + k * (r / 3.6) + sway + d, y - h, h < tall * 0.3 && Math.abs(d) < w * 0.5 ? ink(0xfff6c0) : h < tall * 0.6 ? ink(0xffb030) : ink(0xff5a2a), 1);
        }
      }
      return true;
    }
    case 'lizard': {
      shade(8);
      const [cx, sx] = [Math.cos(m.angle), Math.sin(m.angle)];
      for (let k = 7; k >= 0; k--) { const bend = Math.sin(now * 16 - k * 0.8) * k * 0.55; over.round(x - cx * k * 3.4 - sx * bend, y - 4 - sx * k * 3.4 + cx * bend, 0, k ? 4.4 - k * 0.42 : 5.4, (d) => (d < 2 ? ink(0xfff0a0) : ink(k % 2 ? 0xff8a2a : 0xff5a1a))); }
      for (const s of [-1, 1]) over.dot(x + cx * 2.4 - sx * s * 2.6, y - 5 + sx * 2.4 + cx * s * 2.6, ink(0x2a0a14), 2);
      return true;
    }
    case 'wave': {
      const [cx, sx] = [Math.cos(m.angle), Math.sin(m.angle)];
      const high = Math.min(70, 12 + r * 0.42);
      for (let d = -r; d <= r; d += CELL) {
        const k = 1 - (d / r) ** 2;
        const [px, py] = [x - sx * d - cx * (1 - k) * r * 0.35, y + cx * d * 0.9 - sx * (1 - k) * r * 0.35];
        const tall = high * Math.sqrt(k) * (0.86 + Math.sin(now * 12 + d * 0.16) * 0.14);
        for (let h = 0; h < tall; h += CELL) {
          const t = h / tall;
          const curl = cx * t * t * 12;
          over.dot(px + curl, py - h, t > 0.88 ? ink(0xffffff) : t > 0.72 ? (fuzz(Math.round(d), Math.round(h), beat) < 0.5 ? ink(0xffffff) : ink(0xa8ecff)) : t > 0.4 ? ink(0x5ac0f4, 0.92) : ink(0x2a84d8, 0.9), 1);
        }
        if (fuzz(Math.round(d), beat) < 0.14) over.dot(px + cx * 14 + (fuzz(d, beat, 1) - 0.5) * 10, py - tall - fuzz(d, beat, 2) * 12, ink(0xe8fbff), 2);
      }
      return true;
    }
    case 'rain': case 'snowfall': {
      const snow = m.shape === 'snowfall';
      floor.round(x, y, 0, r, (d, t) => (d > r - 2.4 ? (Math.sin(t * 20 + now * 2) > -0.3 ? ink(snow ? 0xe8f8ff : 0x8adcff, 0.9) : 0) : snow && fuzz(Math.round(d / 3), Math.round(t * 9)) < 0.42 ? ink(0xd8f2ff, 0.45) : 0));
      for (let n = 0; n < (snow ? 90 : 70); n++) {
        const a = fuzz(n, 1) * TAU;
        const d = Math.sqrt(fuzz(n, 2)) * r;
        const fall = (fuzz(n, 3) + now * (snow ? 0.9 : 2.1)) % 1;
        const drift = snow ? Math.sin(now * 5 + n) * 8 + (1 - fall) * 30 : 0;
        const [px, py] = [x + Math.cos(a) * d + drift, y + Math.sin(a) * d - (1 - fall) * 120];
        if (snow) over.dot(px, py, n % 3 ? ink(0xffffff) : ink(0xb8e8ff), n % 4 ? 2 : 3); else over.line(px, py, px - 1, py - 8, n % 3 ? ink(0x7acfff, 0.85) : ink(0xffffff), 1);
      }
      if (!snow) for (let n = 0; n < 8; n++) { const k = (now * 1.6 + n * 0.37) % 1; floor.oval(x + (fuzz(n, Math.floor(now * 1.6 + n * 0.37)) - 0.5) * r * 1.4, y + (fuzz(n, Math.floor(now * 1.6 + n * 0.37), 5) - 0.5) * r * 1.2, 2 + k * 8, 1 + k * 4, ink(0xc8f2ff, 1 - k)); }
      return true;
    }
    case 'bubble': {
      shade(r * 0.7);
      over.round(x, y - r * 0.5, 0, r, (d, t) => (d > r - 2 ? ink(0xd8f8ff, 0.95) : d > r - 4 ? ink(0x6ac8ff, 0.6) : t > 3.6 && t < 4.4 && d > r * 0.6 ? ink(0xffffff) : (Math.round(d + t * 8) % 4 === 0 ? ink(0x9ae4ff, 0.3) : 0)));
      over.dot(x - r * 0.4, y - r * 0.95, ink(0xffffff), 3);
      return true;
    }
    case 'spout': {
      const tall = 74;
      floor.round(x, y, 0, r, (d, t) => (d > r - 2.4 || Math.sin(d * 0.9 - now * 14 + t) > 0.5 ? ink(0xa8ecff, 0.85) : ink(0x2a84d8, 0.55)), SQUASH);
      for (let h = 0; h < tall; h += CELL) {
        const w = r * (0.3 + (h / tall) ** 3 * 0.9) + Math.sin(now * 20 + h * 0.3) * 1.6;
        for (let d = -w; d <= w; d += CELL) { const e = Math.abs(d) / w; over.dot(x + d, y - h, e > 0.82 || (Math.round(h + d * 2 - now * 160) % 11 === 0) ? ink(0xffffff) : e > 0.45 ? ink(0x6acbff, 0.9) : ink(0x3a9ae8, 0.9)); }
      }
      return true;
    }
    case 'whirl': case 'typhoon': {
      const big = m.shape === 'typhoon';
      const light = steps(m.colour);
      floor.round(x, y, big ? 16 : 0, r, (d, t, i, j) => {
        const arm = Math.sin(t * (big ? 4 : 3) + d * 0.09 * (big ? 1 : 1.5) - m.angle * 4);
        if (d > r - 2.4) return fuzz(i, j, beat) < 0.7 ? light[1] : 0;
        return arm > 0.72 ? light[0] : arm > 0.35 ? light[1] : arm > 0 && fuzz(i, j) < 0.6 ? light[2] : big ? 0 : d < r * 0.2 ? ink(0x0a1a3a, 0.85) : ink(0x1a4a8a, 0.35);
      });
      if (big) for (let n = 0; n < 46; n++) {
        const a = fuzz(n, 1) * TAU + now * (3.4 - fuzz(n, 2) * 1.6);
        const d = r * (0.3 + fuzz(n, 2) * 0.7);
        const h = fuzz(n, 3) * 60;
        for (let k = 0; k < 10; k++) over.dot(x + Math.cos(a - k * 0.05) * d, y + Math.sin(a - k * 0.05) * d * SQUASH - h, k < 3 ? ink(0xffffff) : light[1], k < 2 ? 2 : 1);
      }
      return true;
    }
    case 'twister': {
      shade(r * 0.7);
      const tall = 96;
      for (let h = 0; h < tall; h += CELL) {
        const w = 5 + (h / tall) ** 1.3 * r;
        const off = Math.sin(now * 6 + h * 0.07) * (3 + h * 0.07);
        for (let d = -w; d <= w; d += CELL) {
          const s = Math.sin(Math.acos(Math.max(-1, Math.min(1, d / w))) * 2 + h * 0.34 - now * 22);
          if (s > 0.1 || Math.abs(d) > w - 2) over.dot(x + off + d, y - h, s > 0.8 ? ink(0xffffff, 0.95) : s > 0.45 ? c[1] : c[2]);
        }
      }
      return true;
    }
    case 'ring': {
      for (let n = 0; n < 5; n++) {
        const a = m.angle + (n / 5) * TAU;
        for (let k = 0; k < 26; k++) { const t = a - k * 0.032; over.dot(x + Math.cos(t) * r, y + Math.sin(t) * r * SQUASH - 8 - Math.sin(t * 3 + now * 5) * 5, k < 5 ? ink(0xffffff) : k < 14 ? c[1] : c[2], k < 9 ? 2 : 1); }
      }
      return true;
    }
    case 'coil': {
      shade(12);
      for (let h = 0; h < 26; h += CELL) { const w = 7 - h * 0.17; for (let d = -w; d <= w; d += CELL) over.dot(x + d, y - h, Math.floor(h / 4) % 2 ? ink(d < 0 ? 0xd8904a : 0x9a5a2a) : ink(d < 0 ? 0x6a6a8a : 0x4a4a68)); }
      const p = Math.sin(now * 18) * 1.2;
      over.round(x, y - 32, 0, 7 + p, (d) => (d < 3 ? ink(0xffffff) : d < 5.4 ? c[1] : c[2]));
      for (let n = 0; n < 3; n++) { const a = fuzz(n, beat) * TAU; over.line(x + Math.cos(a) * 6, y - 32 + Math.sin(a) * 6, x + Math.cos(a + 0.4) * 15, y - 32 + Math.sin(a + 0.4) * 13, ink(0xfff6b0), 1); }
      return true;
    }
    case 'cloud': {
      for (const [dx, dy, k] of [[-0.62, 8, 0.3], [0.62, 6, 0.32], [-0.3, -4, 0.4], [0.32, -6, 0.4], [0, 4, 0.44]] as const) {
        const q = r * k;
        over.round(x + dx * r + Math.sin(now * 1.4 + dx * 5) * 4, y + dy, 0, q, (d, t) => (d > q - 2 ? ink(0x2a2440) : Math.sin(t) < -0.2 ? ink(0x8a86a8, 0.96) : d < q * 0.6 ? ink(0x5a5478, 0.96) : ink(0x443e60, 0.96)), 0.66);
      }
      if (beat % 5 === 0) for (let k = 0; k < 4; k++) over.line(x + (fuzz(k, beat) - 0.5) * r * 1.3, y, x + (fuzz(k, beat, 1) - 0.5) * r * 1.3, y + 14, ink(0xfff0a0), 2);
      return true;
    }
    case 'bell': {
      const lean = m.angle * Math.sin(now * 9);
      for (let h = 0; h < 24; h += CELL) { const w = h < 5 ? 3 : 5 + (h / 24) ** 2 * 9; for (let d = -w; d <= w; d += CELL) over.dot(x + d + lean * (h - 4), y - 12 + h, h > 20 ? ink(0xfff0b0) : d < -w * 0.3 ? ink(0xffe08a) : d > w * 0.5 ? ink(0x9a6a2a) : ink(0xe0a83a)); }
      over.dot(x + lean * 26, y + 14, ink(0xfff6d0), 4);
      return true;
    }
    case 'lantern': {
      floor.round(x, y, 0, r, (d, t, i, j) => (d > r - 2.6 ? (Math.sin(t * 18 - now * 2) > -0.2 ? ink(0xffe0a0, 0.95) : ink(0xc88ad8, 0.9)) : Math.abs(d - ((now * 34) % r)) < 2 ? ink(0xffd0f0, 0.5) : fuzz(i, j) < 0.2 ? ink(0xffe0b0, 0.28) : 0));
      const bob = Math.sin(now * 3) * 2;
      over.line(x, y, x, y - 46, ink(0x6a4a34), 3);
      over.line(x, y - 46, x + 11, y - 46, ink(0x6a4a34), 2);
      over.round(x + 11, y - 34 + bob, 0, 9, (d, _t, i) => (d > 7.6 ? ink(0xb04a3a) : d < 4 ? ink(0xfffbe0) : i % 4 === 0 ? ink(0xff9a6a) : ink(0xffc08a)));
      over.line(x + 11, y - 25 + bob, x + 11, y - 18 + bob, ink(0xff6a5a), 2);
      return true;
    }
    case 'ghost': {
      shade(r * 0.6);
      const bob = Math.sin(now * 6 + x * 0.05) * 3;
      for (let h = 0; h < r * 2.4; h += CELL) {
        const k = h / (r * 2.4);
        const w = k < 0.4 ? Math.sqrt(1 - (1 - k / 0.4) ** 2) * r * 0.8 : r * 0.8 + Math.sin(k * 20 + now * 8) * 1.4;
        if (k > 0.86 && Math.floor((now * 4 + x) % 2) === 0 && h % 3 < 1) continue;
        for (let d = -w; d <= w; d += CELL) over.dot(x + d, y - r * 2.6 + h + bob, Math.abs(d) > w - 1.6 ? c[2] : k > 0.7 && (Math.round(d + h) % 3) ? 0 : c[1]);
      }
      for (const s of [-1, 1]) { over.dot(x + s * r * 0.3, y - r * 1.9 + bob, ink(0x2a1a3a), 3); over.dot(x + s * r * 0.5, y - r * 1.55 + bob, ink(0xff9ab0), 2); }
      over.round(x + r, y - r * 1.1 + bob, 0, 4, (d) => (d < 2 ? ink(0xfffbe0) : ink(0xff8a5a)));
      return true;
    }
    case 'scale': {
      shade(r);
      over.round(x, y - 12, 0, r, (d, t, i, j) => (d > r - 1.8 ? c[3] : Math.sin(t) < -0.4 && d > r * 0.3 ? c[0] : (i + j) % 4 === 0 ? c[3] : d < r * 0.5 ? c[1] : c[2]));
      // The head is the one that looks somewhere.
      if (m.angle !== 0) {
        const [cx, sx] = [Math.cos(m.angle), Math.sin(m.angle)];
        for (const s of [-1, 1]) {
          over.line(x + cx * r * 0.5 - sx * s * 4, y - 12 + sx * r * 0.5 + cx * s * 4, x + cx * (r + 9) - sx * s * 6, y - 12 + sx * (r + 9) + cx * s * 6, c[1], 3);
          over.line(x - cx * 2 - sx * s * r * 0.7, y - 14 - sx * 2 + cx * s * r * 0.7, x - cx * (r + 6) - sx * s * r * 1.2, y - 22 - sx * (r + 6) + cx * s * r * 1.2, ink(0xfff0c0), 2);
          over.dot(x + cx * r * 0.4 - sx * s * 5, y - 15 + sx * r * 0.4 + cx * s * 5, ink(0xffffff), 3);
        }
      }
      return true;
    }
    case 'sun': {
      over.round(x, y, 0, r + 12, (d, t, i, j) => {
        const edge = r + Math.sin(t * 9 + now * 7) * 5 + fuzz(Math.floor(t * 6), beat) * 5;
        return d > edge ? 0 : d > r ? (fuzz(i, j, beat) < 0.6 ? ink(0xff8a2a) : 0) : d > r * 0.8 ? ink(0xff9a30) : d > r * 0.5 ? ink(0xffc84a) : ink(0xfff8d0);
      });
      return true;
    }
    case 'dark': {
      floor.round(x, y, 0, r, (d, t) => (d > r - 2.2 ? ink(0xfff0c0, 0.9) : Math.sin(t * 7 + d * 0.1) > 0.94 ? ink(0x5a4a8a, 0.8) : ink(0x0a0618, 0.78)));
      over.round(x, y - r * 0.9, 0, 11, (d, _t, i) => (d > 9.6 ? ink(0xd8c070) : i % 9 === 0 ? 0 : ink(0xfff6d0)));
      return true;
    }
    case 'bomb': {
      const big = 7 + Math.sin(now * 20) * 1.4;
      over.round(x, y, 0, big, (d) => (d > big - 1.6 ? ink(0x1a1024) : d < 2.4 ? ink(0xffe08a) : ink(0xe83a2a)));
      over.line(x, y - big, x + 4, y - big - 7, ink(0xc8a070), 2);
      over.dot(x + 4, y - big - 8, beat % 2 ? ink(0xffffff) : ink(0xffb040), 4);
      return true;
    }
    default: return false;
  }
}

// ---- small pictures ----

const WHITE = pack([255, 250, 236]);
const TINT: Record<WeaponKind, string> = {
  sword: '#9ac8ff', hammer: '#e0b080', daggers: '#c8a0ff', sabres: '#ffb07a', triple: '#8ad8b0', quad: '#ff8a9a', spear: '#ffd76a', bow: '#a8e07a',
  staff: '#ff8a3a', tide: '#4ab0f4', frost: '#a8e4ff', storm: '#ffe050', gale: '#8ae8c8', spirit: '#c8a0ff',
};
type Motif = 'slash' | 'blades' | 'rainblades' | 'spin' | 'rock' | 'puff' | 'shadow' | 'dragon' | 'foot' | 'arms' | 'dart' | 'hop' | 'burst' | 'wall' | 'lizard' | 'coat' | 'sun' | 'wave' | 'cloud' | 'bubble' | 'spout' | 'swirl' | 'flake' | 'berg' | 'bolt' | 'coil' | 'beam' | 'twister' | 'wings' | 'bell' | 'doll' | 'link' | 'lantern' | 'ghost' | 'butterfly';
const MOTIF: Record<ArtId, Motif> = {
  swallow: 'slash', bladering: 'blades', tenfold: 'rainblades', hurl: 'spin', furrow: 'wall', landslide: 'rock', fanknives: 'dart', smoke: 'puff', thousand: 'shadow',
  spindash: 'spin', bladewind: 'swirl', twindragon: 'dragon', threethrow: 'blades', sheath: 'slash', midnight: 'shadow', kickflurry: 'foot', top: 'twister', eightarms: 'arms',
  javelin: 'dart', vault: 'hop', dragonrise: 'dragon', bombarrow: 'burst', hopshot: 'hop', meteorarrows: 'rainblades',
  firewall: 'wall', salamander: 'lizard', backdraft: 'burst', magma: 'coat', fuse: 'burst', doomsday: 'sun', surge: 'wave', mercyrain: 'cloud', bubble: 'bubble', geyser: 'spout', abyss: 'swirl', deluge: 'wave',
  icelance: 'dart', shards: 'blades', skate: 'foot', icecoat: 'coat', blizzard: 'flake', iceage: 'berg', threebolts: 'bolt', tesla: 'coil', thunderstep: 'foot', railgun: 'beam', overload: 'coat', judgement: 'cloud',
  crescents: 'blades', twister: 'twister', updraft: 'wings', windwall: 'coat', vacuum: 'swirl', typhoon: 'swirl', butterflies: 'butterfly', bell: 'bell', paperdoll: 'doll', drainlink: 'link', lantern: 'lantern', parade: 'ghost',
};

/** A picture of an art: a shape for what it does, in the colour of its weapon, with a frame of gold for the showpieces. */
export function artIcon(id: ArtId): Pix {
  const { kind, grand, from } = ART[id];
  const p = new Pix(36, 36);
  const c = ramp(TINT[kind], 0.9);
  const deep = ramp(TINT[kind], 0.35);
  const gold = ramp('#ffc14a');
  const wood = ramp('#8b5a3c');
  const arc = (cx: number, cy: number, r: number, a0: number, a1: number, w: number, col: number) => { for (let a = a0; a <= a1; a += 0.02) { const k = Math.sin(((a - a0) / (a1 - a0)) * Math.PI); for (let d = 0; d <= w * k; d += 0.5) p.set(cx + Math.cos(a) * (r - d), cy + Math.sin(a) * (r - d), col); } };
  const blade = (x: number, y: number, a: number, len: number, col: Ramp = c) => { const [u, v] = [Math.cos(a), Math.sin(a)]; p.poly([[x + u * len, y + v * len], [x - v * 3, y + u * 3], [x - u * 3, y - v * 3], [x + v * 3, y - u * 3]], col); p.line(x, y, x + u * (len - 2), y + v * (len - 2), WHITE); };
  const eye = (x: number, y: number) => p.rect(x, y, 2, 3, INK);
  if (grand) { for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; p.limb(18 + Math.cos(a) * 13, 18 + Math.sin(a) * 13, 18 + Math.cos(a) * 17.5, 18 + Math.sin(a) * 17.5, 1.6, 0.6, gold); } p.ball(18, 18, 14.5, 14.5, gold); p.ball(18, 18, 13, 13, [deep[0], deep[0]]); }
  switch (MOTIF[id]) {
    case 'slash': arc(10, 28, 24, -1.7, 0.1, 7, c[3]); arc(10, 28, 24, -1.7, 0.1, 3, WHITE); if (from < 4) arc(28, 8, 16, 1.4, 3.3, 4, c[4]); else blade(5, 31, -0.78, 20); break;
    case 'blades': for (let i = 0; i < 3; i++) blade(18 + Math.cos(i * 2.09 - 1.57) * 5, 18 + Math.sin(i * 2.09 - 1.57) * 5, i * 2.09 - 0.9, 12); arc(18, 18, 16, 0.2, 1.6, 2, WHITE); arc(18, 18, 16, 3.4, 4.8, 2, WHITE); break;
    case 'rainblades': for (const [x, y] of [[9, 4], [18, 1], [27, 5], [13, 15], [24, 17]]) blade(x, y + 3, 1.45, 13); break;
    case 'spin': arc(18, 18, 15, -2.4, 1.6, 4, c[3]); arc(18, 18, 11, 0.8, 4.6, 3, WHITE); p.limb(12, 24, 24, 12, 2, 2, wood); p.rect(20, 7, 10, 8, c[4]); break;
    case 'rock': for (const [x, y, r] of [[10, 12, 6], [25, 10, 5], [18, 24, 9]]) { p.ball(x, y, r, r * 0.9, c); p.line(x - r * 0.4, y - 2, x + 1, y + r * 0.4, INK); } break;
    case 'puff': for (const [x, y, r] of [[11, 22, 8], [24, 23, 8], [18, 13, 9]]) p.ball(x, y, r, r * 0.9, ramp('#b8a8d0')); eye(14, 13); eye(20, 13); break;
    case 'shadow': for (const [x, k] of [[9, deep], [27, deep], [18, c]] as const) { p.ball(x, 11, 4.6, 4.6, k); p.limb(x, 16, x, 25, 4, 3, k); p.limb(x, 18, x + 7, 14, 1.6, 1, k); } for (const a of [0.5, 2.4]) p.line(18 - Math.cos(a) * 16, 20 - Math.sin(a) * 12, 18 + Math.cos(a) * 16, 20 + Math.sin(a) * 12, WHITE); break;
    case 'dragon': for (let i = 0; i < 22; i++) { const t = i / 21; p.ball(5 + t * 24, 20 + Math.sin(t * 7) * 9 - t * 4, 2 + t * 3, 2 + t * 3, i % 2 ? c : deep); } p.ball(29, 11, 5.4, 4.6, c); p.limb(32, 8, 35, 2, 1.2, 0.6, gold); p.limb(27, 7, 25, 1, 1.2, 0.6, gold); eye(29, 9); break;
    case 'foot': p.limb(10, 5, 17, 18, 4, 3.6, c); p.limb(17, 20, 28, 22, 4, 3, wood); for (const [x, y] of [[3, 24], [6, 29], [4, 15]]) p.rect(x, y, 8, 2, WHITE); if (kind === 'frost' || kind === 'storm') for (const [x, y] of [[29, 9], [25, 30], [32, 27]]) p.ball(x, y, 2.4, 2.4, c); break;
    case 'arms': for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.39; blade(18 + Math.cos(a) * 4, 18 + Math.sin(a) * 4, a, 12); } p.ball(18, 18, 4.6, 4.6, gold); break;
    case 'dart': if (from < 2 || kind === 'spear') { blade(5, 30, -0.78, 32); p.limb(3, 32, 12, 23, 1.6, 1.6, wood); } else for (const a of [-1.3, -0.95, -0.6, -0.25]) blade(8, 29, a, 22); break;
    case 'hop': arc(18, 30, 17, -2.9, -0.3, 3, c[4]); p.ball(8, 26, 3, 2, c); p.poly([[27, 20], [35, 22], [31, 30]], c); p.ball(18, 9, 4.4, 4.4, wood); p.limb(18, 13, 17, 20, 3, 2.4, c); p.ball(18, 32, 14, 2, deep); break;
    case 'burst': p.poly(Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * TAU; const d = i % 2 ? 8 : 16; return [18 + Math.cos(a) * d, 18 + Math.sin(a) * d] as [number, number]; }), c); p.ball(18, 18, 7, 7, ramp('#fff0b0')); if (from > 4) p.ball(18, 18, 3.4, 3.4, ramp('#e83a2a')); break;
    case 'wall': for (let i = 0; i < 5; i++) { const h = [18, 26, 30, 24, 16][i]; p.poly([[2 + i * 7, 33], [5.5 + i * 7, 33 - h], [9 + i * 7, 33]], kind === 'staff' && i % 2 ? gold : c); } p.ball(18, 33, 16, 2.4, deep); break;
    case 'lizard': for (let i = 0; i < 14; i++) p.ball(7 + i * 1.5, 28 - i * 1.3 + Math.sin(i * 0.9) * 3, 1.4 + i * 0.22, 1.4 + i * 0.22, c); p.ball(28, 9, 5.4, 4.6, c); eye(28, 7); for (const [x, y] of [[13, 30], [20, 14], [17, 26], [24, 20]]) p.ball(x, y, 1.8, 1.8, gold); break;
    case 'coat': p.ball(18, 11, 5, 5, wood); p.poly([[10, 16], [26, 16], [29, 32], [7, 32]], c); for (const s of [-1, 1]) { arc(18, 20, 16, s > 0 ? -1 : 2.1, s > 0 ? 1 : 4.1, 3, WHITE); } p.ball(18, 23, 3, 3, gold); break;
    case 'sun': for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; p.limb(18 + Math.cos(a) * 8, 18 + Math.sin(a) * 8, 18 + Math.cos(a) * 14, 18 + Math.sin(a) * 14, 2, 0.6, c); } p.ball(18, 18, 8.6, 8.6, gold); p.ball(16, 16, 4, 4, [WHITE, WHITE]); break;
    case 'wave': p.poly([[2, 33], [3, 20], [9, 9], [20, 4], [30, 9], [32, 17], [25, 14], [20, 18], [22, 27], [34, 33]], c); arc(22, 15, 12, -2.7, 0.2, 2.4, WHITE); for (const [x, y] of [[31, 21], [28, 24], [33, 12]]) p.ball(x, y, 1.6, 1.6, [WHITE, WHITE]); break;
    case 'cloud': for (const [x, y, r] of [[10, 13, 7], [25, 13, 7], [18, 9, 8]]) p.ball(x, y, r, r * 0.8, ramp(kind === 'storm' ? '#8a84a8' : '#d8ecff')); for (const x of [9, 18, 27]) if (kind === 'storm') p.poly([[x + 2, 17], [x - 3, 26], [x, 26], [x - 2, 34], [x + 5, 24], [x + 1, 24]], c); else p.limb(x, 21, x - 2, 30, 1.6, 0.8, c); break;
    case 'bubble': p.ball(18, 18, 14, 14, deep); p.ball(18, 18, 12, 12, [deep[0], deep[1]]); arc(18, 18, 12, 3.3, 4.9, 3, WHITE); p.ball(18, 20, 5, 5, ramp('#8fd45a')); eye(15, 18); eye(20, 18); break;
    case 'spout': p.poly([[14, 33], [15, 12], [7, 5], [18, 8], [29, 5], [21, 12], [22, 33]], c); p.line(18, 10, 18, 32, WHITE); p.ball(18, 33, 13, 2.6, c); for (const [x, y] of [[5, 10], [31, 11], [18, 2]]) p.ball(x, y, 2, 2.4, c); break;
    case 'swirl': arc(18, 18, 16, -0.4, 3.2, 4, c[4]); arc(18, 18, 16, 2.7, 6.3, 4, c[2]); arc(18, 18, 9, 0.6, 4.4, 3, WHITE); p.ball(18, 18, 3.4, 3.4, [INK, INK]); break;
    case 'flake': for (const [x, y, r] of [[13, 14, 11], [27, 25, 7]]) for (let i = 0; i < 6; i++) { const a = i * 1.047; p.limb(x, y, x + Math.cos(a) * r, y + Math.sin(a) * r, 1.4, 0.8, c); p.ball(x + Math.cos(a) * r * 0.66, y + Math.sin(a) * r * 0.66, 1.6, 1.6, c); } break;
    case 'berg': p.poly([[6, 30], [10, 12], [17, 3], [24, 11], [30, 30]], c, (x) => (x < 17 ? 0.95 : 0.45)); p.line(17, 5, 15, 29, WHITE); p.ball(18, 31, 14, 2.4, deep); break;
    case 'bolt': for (const [x, k] of [[8, 0.7], [27, 0.8], [17, 1.1]]) p.poly([[3, -14], [-8, 2], [-1, 2], [-5, 14], [8, -3], [1, -3], [7, -14]].map(([a, b]) => [x + a * k, 18 + b * k] as [number, number]), c); break;
    case 'coil': for (let i = 0; i < 5; i++) p.ball(18, 32 - i * 4, 9 - i * 1.2, 2.6, i % 2 ? wood : deep); p.ball(18, 9, 6, 6, c); for (const a of [-2.4, -1.5, -0.6]) p.line(18 + Math.cos(a) * 6, 9 + Math.sin(a) * 6, 18 + Math.cos(a) * 15, 11 + Math.sin(a) * 11, WHITE); break;
    case 'beam': p.poly([[2, 23], [34, 3], [35, 13], [6, 31]], c); p.line(4, 27, 34, 8, WHITE); p.line(4, 28, 34, 9, WHITE); p.ball(6, 27, 6, 6, gold); break;
    case 'twister': for (let i = 0; i < 8; i++) { const w = 15 - i * 1.7; p.ball(18 + Math.sin(i) * 2, 5 + i * 4, w, 2.2, i % 2 ? c : deep); } break;
    case 'wings': for (const s of [-1, 1]) for (let i = 0; i < 4; i++) p.limb(18 + s * 3, 20 + i * 2, 18 + s * (16 - i * 2), 7 + i * 6, 2.4, 1, i % 2 ? c : deep); p.poly([[18, 4], [24, 14], [12, 14]], gold); p.rect(16, 14, 5, 12, gold[3]); break;
    case 'bell': p.poly([[14, 6], [22, 6], [27, 26], [31, 30], [5, 30], [9, 26]], gold); p.ball(18, 31, 3, 3, gold); p.ball(18, 5, 2.4, 2.4, gold); for (const s of [-1, 1]) arc(18, 18, 17, s > 0 ? -0.6 : 2.5, s > 0 ? 0.6 : 3.7, 2, c[4]); break;
    case 'doll': { const w = ramp('#fff2dc'); p.ball(18, 9, 6, 6, w); p.poly([[13, 15], [23, 15], [27, 32], [9, 32]], w); p.rect(5, 17, 26, 4, w[4]); p.rect(16, 20, 4, 8, c[2]); eye(15, 8); eye(20, 8); break; }
    case 'link': for (let i = 0; i < 5; i++) p.ball(6 + i * 6, 29 - i * 5.4, 4, 3, i % 2 ? deep : c); p.ball(29, 7, 4.4, 4.4, ramp('#ff6a7a')); break;
    case 'lantern': p.ball(18, 20, 11, 11, ramp('#ff8a5a')); p.ball(18, 20, 6, 9, ramp('#ffe0a0')); p.rect(12, 8, 12, 3, gold[3]); p.rect(12, 30, 12, 3, gold[3]); p.line(18, 2, 18, 8, WHITE); break;
    case 'ghost': for (const [x, y, k] of [[11, 14, 0.7], [26, 13, 0.7], [18, 20, 1]]) { p.ball(x, y - 3, 7 * k, 7 * k, ramp('#e8dcff')); p.poly([[x - 7 * k, y - 3], [x + 7 * k, y - 3], [x + 8 * k, y + 11 * k], [x + 3 * k, y + 7 * k], [x, y + 11 * k], [x - 4 * k, y + 7 * k], [x - 8 * k, y + 11 * k]], ramp('#e8dcff')); eye(x - 4 * k, y - 4); eye(x + 2 * k, y - 4); } break;
    case 'butterfly': for (const s of [-1, 1]) { p.ball(18 + s * 8, 12, 7, 8, c); p.ball(18 + s * 6, 24, 5, 6, deep); p.ball(18 + s * 9, 11, 2.6, 3, gold); } p.limb(18, 8, 18, 29, 1.6, 1, wood); break;
  }
  return p.outline();
}
