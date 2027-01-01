// Villages, things found off the road, the places of each land's task, helpers and spells.
import { hash, rng } from '../sim/noise';
import { INK, pack, Pix, ramp, type Ramp } from './pix';

const WOOD = ramp('#87583f');
const STONE = ramp('#8d8aa2');
const MOSS = ramp('#74a152');
const GOLD = ramp('#f0b84a');
const IRON = ramp('#767c94');
const WHITE = pack([255, 255, 255]);
const pitted = (x: number, y: number) => (hash(x >> 1, y >> 1, 12) - 0.5) * 0.22;
const grain = (x: number, y: number) => (hash(x >> 1, y >> 4, 6) - 0.5) * 0.34;

/** Flames in three layers, standing on `foot`. */
function flames(p: Pix, cx: number, foot: number, w: number, h: number, t: number, colours = ['#e8482a', '#ff9a30', '#fff0b0']) {
  colours.forEach((colour, n) => {
    const c = ramp(colour, 0.4);
    const k0 = 1 - n * 0.31;
    for (let y = 0; y < h * k0; y++) {
      const k = y / (h * k0);
      const half = w * k0 * Math.sin(Math.min(1, k * 1.5 + 0.35) * 1.95) * (1 - k ** 2.2);
      for (let x = -half; x <= half; x++) p.tone(cx + x + Math.sin(t + k * 5) * k * w * 0.35, foot - y, c, 0.56);
    }
  });
}

// ---- villages ----

/** How each land builds: the colours of the walls, the feet, the timber, the roofs and what grows on them. */
interface Build { walls: string[]; base: string; beam: string; roofs: string[]; moss: string; glass: [number, number, number]; shape: 'gable' | 'thatch' | 'log' | 'flat' | 'dome' | 'metal' | 'cap' }
const HOUSES: Build[] = [
  { shape: 'gable', walls: ['#e0c8a0', '#d0b89c', '#c8bfb0'], base: '#8d8aa2', beam: '#87583f', roofs: ['#c8604a', '#5a8a9a', '#c89a4a'], moss: '#74a152', glass: [255, 214, 120] },
  { shape: 'log', walls: ['#a8764a', '#96683f', '#b08254'], base: '#7a6a5a', beam: '#6a4430', roofs: ['#6f8a48', '#8a7a3c', '#5f7f58'], moss: '#93a84a', glass: [255, 206, 104] },
  { shape: 'thatch', walls: ['#c4d4cc', '#a8c8cc', '#d8d0b8'], base: '#6f8896', beam: '#8a7460', roofs: ['#d8bc74', '#c8ac70', '#e0c88c'], moss: '#5ab0a0', glass: [190, 250, 255] },
  { shape: 'flat', walls: ['#e0b880', '#d8a870', '#e8c898'], base: '#b08a60', beam: '#8a5a3a', roofs: ['#4a8ab0', '#c85a4a', '#7a9a4a'], moss: '#b8a860', glass: [90, 60, 60] },
  { shape: 'dome', walls: ['#9aa0cc', '#8c94c4', '#a8a8d4'], base: '#6c70a0', beam: '#5a5c90', roofs: ['#c8ccf0', '#b0b8e8', '#d0c8f0'], moss: '#8a90d0', glass: [220, 236, 255] },
  { shape: 'metal', walls: ['#6a5a60', '#5e5258', '#74625e'], base: '#4a4048', beam: '#3c343c', roofs: ['#8a4a3a', '#6a4a50', '#9a5a38'], moss: '#5a4a4a', glass: [255, 150, 60] },
  { shape: 'cap', walls: ['#d8c8d4', '#c8b8d0', '#e0d0c8'], base: '#5a4a74', beam: '#7a5a80', roofs: ['#8a4ab8', '#b04a90', '#5a5ac0'], moss: '#7a5ab0', glass: [170, 255, 220] },
  { shape: 'gable', walls: ['#c89a5c', '#b88850', '#d0a878'], base: '#6a5444', beam: '#8a5a2c', roofs: ['#8a6a8a', '#6a7a88', '#a05a40'], moss: '#d8b060', glass: [255, 236, 150] },
  { shape: 'flat', walls: ['#6a6490', '#78688c', '#5c6a94'], base: '#4a4668', beam: '#c8c0e0', roofs: ['#ff5ab8', '#3ab8c8', '#f0b84a'], moss: '#8a7ac0', glass: [255, 240, 170] },
  { shape: 'dome', walls: ['#6a74c0', '#7a6cc8', '#5c80c4'], base: '#4a4c90', beam: '#383a78', roofs: ['#e8eaff', '#c8d4ff', '#ffe8b8'], moss: '#b8a8ff', glass: [255, 246, 190] },
];
export function house(land: number, n: number): Pix {
  const b = HOUSES[land];
  const p = new Pix(176, 172);
  const foot = 164;
  const wide = [58, 50, 64][n % 3];
  const cx = 88;
  const { shape } = b;
  const wall = ramp(b.walls[n % 3]);
  const roof = ramp(b.roofs[n % 3]);
  const base = ramp(b.base);
  const beam = ramp(b.beam);
  const moss = ramp(b.moss);
  const top = foot - 126;
  p.poly([[cx - wide - 8, foot], [cx - wide - 6, foot - 8], [cx + wide + 6, foot - 8], [cx + wide + 8, foot]], base, (x, y) => 0.6 - (y - foot + 8) * 0.03 + ((x + (y > foot - 4 ? 6 : 0)) % 13 === 0 ? -0.3 : 0) + pitted(x, y));
  // Walls: plaster, logs or stones, each with its own shading.
  const high = shape === 'flat' ? 84 : 58;
  for (let y = foot - high; y < foot - 7; y++) {
    const bulge = shape === 'cap' ? Math.round(Math.sin(((y - foot + high) / high) * Math.PI) * 5) - 8 : shape === 'dome' ? -2 : 0;
    const half = wide + bulge;
    for (let x = cx - half; x <= cx + half; x++) {
      let light = 0.78 - ((x - cx + half) / (half * 2)) * 0.24 - (y < foot - high + 10 && shape !== 'flat' ? 0.24 : 0) + pitted(x, y) * 0.6;
      if (shape === 'log') { const k = ((y - foot + 100) % 9) / 9; light = 0.3 + Math.sin(k * Math.PI) * 0.46 + grain(y, x) * 0.5 - ((x - cx) / wide) * 0.1; }
      if (shape === 'dome' || shape === 'metal') { const row = Math.floor((y - foot + 100) / 9); if ((y - foot + 100) % 9 === 0 || (x + (row % 2) * 8 + 200) % 16 === 0) light -= 0.24; else light += (hash(Math.floor((x + (row % 2) * 8 + 200) / 16), row, n) - 0.5) * 0.18; }
      if (shape === 'cap' && (x + 200) % 7 === 0) light -= 0.09;
      p.tone(x, y, wall, light);
    }
  }
  if (shape === 'gable' || shape === 'thatch') {
    for (const x of [-wide, -wide * 0.36, wide * 0.36, wide]) p.limb(cx + x, foot - 58, cx + x, foot - 8, 2.8, 2.8, beam, grain);
    p.limb(cx - wide, foot - 34, cx + wide, foot - 34, 2.2, 2.2, beam, (x) => (x % 9 === 0 ? -0.2 : 0));
  }
  if (shape === 'log') for (const s of [-1, 1]) for (let i = 0; i < 6; i++) p.ball(cx + s * (wide + 3), foot - 12 - i * 9, 4.4, 4.4, beam, { bump: (x, y) => (Math.hypot(x - cx - s * (wide + 3), y - foot + 12 + i * 9) % 2.4 < 1 ? 0.2 : 0) });
  if (shape === 'metal') for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { p.rect(cx + s * wide - 3, foot - 58 + i * 8, 6, 3, IRON[3]); p.set(cx + s * wide - 1, foot - 57 + i * 8, IRON[6] ?? IRON[4]); }
  // Door and windows with light behind them.
  const door = ramp(shape === 'metal' ? '#5a5668' : shape === 'dome' ? '#5a6ab0' : shape === 'cap' ? '#7a4a70' : '#6a4438');
  for (let y = foot - 42; y < foot - 7; y++) for (let x = -12; x <= 12; x++) { const d = y > foot - 34 ? Math.abs(x) : Math.hypot(x, y - foot + 33); if (d > 10.2 && d <= 12.4) p.tone(cx + x, y, beam, 0.6 - x * 0.016); }
  for (let y = foot - 42; y < foot - 7; y++) for (let x = -10; x <= 10; x++) if (y > foot - 34 || Math.hypot(x, y - foot + 33) < 10.2) p.tone(cx + x, y, door, 0.66 - (x + 10) * 0.014 - ((x + 20) % 5 === 0 ? 0.24 : 0));
  p.ball(cx + 6, foot - 21, 1.6, 1.6, GOLD);
  const bright = pack(b.glass);
  const pale = pack(b.glass.map((v) => Math.min(255, v + 46)) as [number, number, number]);
  for (const s of [-1, 1]) {
    const x = Math.round(cx + s * wide * (shape === 'cap' ? 0.56 : 0.68));
    if (shape === 'dome' || shape === 'cap') {
      p.ball(x, foot - 42, 10, 10, beam);
      for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) if (i * i + j * j < 52) p.set(x + i, foot - 42 + j, j < -3 || i + j < -7 ? pale : bright);
      p.rect(x, foot - 49, 1, 14, beam[1]);
      p.rect(x - 7, foot - 42, 14, 1, beam[1]);
      continue;
    }
    p.rect(x - 9, foot - 52, 19, 17, beam[1]);
    p.rect(x - 7, foot - 50, 15, 13, bright);
    p.rect(x - 7, foot - 50, 15, 3, pale);
    p.rect(x, foot - 50, 1, 13, beam[2]);
    p.rect(x - 7, foot - 44, 15, 1, beam[2]);
    p.rect(x - 10, foot - 35, 21, 4, beam[4]);
    if (shape === 'metal') { for (let i = -6; i < 7; i += 3) p.rect(x + i, foot - 50, 1, 13, IRON[1]); continue; }
    if (shape === 'flat') { const cloth = ramp(b.roofs[(n + 1) % 3]); for (let j = 0; j < 8; j++) for (let i = -12 - j * 0.4; i <= 12 + j * 0.4; i++) p.tone(x + i, foot - 57 + j, Math.floor((i + 40) / 5) % 2 ? cloth : ramp('#f0e0c0'), 0.76 - j * 0.04); continue; }
    for (let i = 0; i < 6; i++) p.ball(x - 8 + i * 3.4, foot - 37, 2.4, 2, ramp((shape === 'thatch' ? ['#ff9ac0', '#a8f0e0', '#fff0c0'] : ['#ff8fb0', '#ffe07a', '#ffffff'])[(i + n) % 3]));
  }
  if (shape === 'flat') flatRoof(); else if (shape === 'dome') domeRoof(); else if (shape === 'cap') capRoof(); else gableRoof();

  /** Two slopes laid in rows: shingles, reeds, planks or plates. */
  function gableRoof() {
    const rows = shape === 'thatch' ? 5 : shape === 'metal' ? 6 : 9;
    const tile = shape === 'metal' ? 20 : 12;
    for (let y = top; y < foot - 54; y++) {
      const k = (y - top) / (foot - 54 - top);
      const half = 16 + (wide + 2) * k ** 0.92;
      const row = Math.floor(k * rows);
      for (let x = -half; x <= half; x++) {
        const at = x + 200 + (row % 2) * (tile / 2);
        const joint = Math.floor(at) % tile === 0;
        const lip = (k * rows) % 1 > 0.84;
        let light = 0.86 - ((x + half) / (half * 2)) * 0.3 - k * 0.12;
        if (shape === 'thatch') light += (hash(Math.floor(x + 200), row, n) - 0.5) * 0.36 - (((k * rows) % 1) > 0.8 - hash(Math.floor(x + 200), row, 7) * 0.24 ? 0.26 : 0);
        else light += -(joint ? 0.2 : 0) - (lip ? 0.3 : 0) + (hash(Math.floor(at / tile), row, n) - 0.5) * 0.2;
        p.tone(cx + x, y, roof, light);
      }
      // Reeds hang over the edge in uneven tips.
    }
    if (shape === 'thatch') for (let x = -wide - 14; x <= wide + 14; x += 1) { const long = 3 + hash(x + 90, n, 5) * 7; for (let j = 0; j < long; j++) p.tone(cx + x, foot - 55 + j, roof, 0.5 - j * 0.03 + (hash(x + 90, 1, 2) - 0.5) * 0.3); }
    if (shape === 'metal') { const hot = pack([255, 154, 70]); for (const [r, c] of [[1, 0], [3, 2], [4, -2], [2, -1]]) { const y = top + Math.round((r / rows) * (foot - 54 - top)); for (let i = 0; i < 13; i++) p.set(cx + c * 17 + i, y + 2 + Math.round(Math.sin(i * 1.3 + r) * 2), hot); } }
    p.limb(cx - 18, top + 1, cx + 18, top + 1, 3.4, 3.4, beam, grain);
    p.poly([[cx + 26, top + 34], [cx + 26, top - 8], [cx + 40, top - 8], [cx + 40, top + 44]], base, (x, y) => 0.7 - (x - cx - 26) * 0.02 - (y % 7 === 0 ? 0.24 : 0));
    p.rect(cx + 24, top - 11, 18, 4, base[4]);
  }

  /** Clay battlements with a ladder and a small dome behind. */
  function flatRoof() {
    const line = foot - 84;
    p.ball(cx - wide * 0.4, line - 2, 24, 24, roof, { keep: (_, y) => y < line, bump: (x) => ((x + 100) % 9 === 0 ? -0.16 : 0) });
    p.limb(cx - wide * 0.4, line - 34, cx - wide * 0.4, line - 24, 1.4, 1.8, GOLD);
    p.poly([[cx - wide - 5, line + 7], [cx - wide - 5, line - 2], [cx + wide + 5, line - 2], [cx + wide + 5, line + 7]], wall, (x, y) => 0.88 - (y - line) * 0.03 + pitted(x, y));
    for (let i = 0; i < 9; i++) p.poly([[cx - wide - 5 + i * (wide / 4.2), line - 2], [cx - wide - 3 + i * (wide / 4.2), line - 10], [cx - wide + 5 + i * (wide / 4.2), line - 10], [cx - wide + 7 + i * (wide / 4.2), line - 2]], wall, () => 0.86);
    // Beam ends poke out of the clay.
    for (let i = 0; i < 6; i++) p.ball(cx - wide + 12 + i * ((wide * 2 - 24) / 5), line + 15, 2.8, 2.8, beam);
    for (let i = 0; i < 7; i++) p.limb(cx + wide - 22, foot - 12 - i * 11, cx + wide - 8, foot - 12 - i * 11, 1, 1, WOOD);
    for (const x of [wide - 23, wide - 7]) p.limb(cx + x, foot - 6, cx + x, line - 6, 1.4, 1.4, WOOD);
  }

  /** Curved stones with a ring of stars and an opening for the moon. */
  function domeRoof() {
    const line = foot - 54;
    p.ball(cx, line, wide + 5, 66, roof, { keep: (_, y) => y < line + 2, bump: (x, y) => { const row = Math.floor((line - y) / 11); return ((line - y) % 11 < 1 ? -0.2 : 0) + (Math.floor(x - cx + 200 + (row % 2) * 9) % 18 === 0 ? -0.16 : 0) + (hash(Math.floor((x - cx + 200 + (row % 2) * 9) / 18), row, n) - 0.5) * 0.14; } });
    p.poly([[cx - wide - 8, line + 5], [cx - wide - 6, line - 3], [cx + wide + 6, line - 3], [cx + wide + 8, line + 5]], beam, (x) => 0.74 - ((x - cx) / wide) * 0.14);
    for (let i = 0; i < 9; i++) { const x = cx - wide + 6 + i * ((wide * 2 - 12) / 8); p.ball(x, line + 1, 1.8, 1.8, GOLD); }
    for (let j = -11; j <= 11; j++) for (let i = -11; i <= 11; i++) if (i * i + j * j < 120) p.set(cx + i, line - 34 + j, (i - 5) ** 2 + (j + 2) ** 2 > 86 ? pack([255, 246, 200]) : beam[1]);
    p.limb(cx, line - 80, cx, line - 64, 1.4, 2.4, GOLD);
    p.ball(cx, line - 80, 3.4, 3.4, GOLD);
  }

  /** A mushroom, still growing, with spots that shine. */
  function capRoof() {
    const line = foot - 50;
    for (let x = -wide - 12; x <= wide + 12; x++) { const drop = 9 * Math.sqrt(Math.max(0, 1 - (x / (wide + 13)) ** 2)); for (let j = 0; j < drop; j++) p.tone(cx + x, line - 2 + j, ramp('#e8d0e0'), 0.52 - j * 0.03 - ((x + 200) % 5 === 0 ? 0.22 : 0)); }
    p.ball(cx, line, wide + 16, 74, roof, { keep: (_, y) => y < line + 1, bump: pitted });
    const spots: [number, number, number][] = [[-38, -24, 9], [-8, -50, 11], [28, -36, 10], [50, -12, 7], [6, -18, 7], [-58, -7, 5], [36, -58, 5]];
    for (const [x, y, r] of spots) if ((x / (wide + 14)) ** 2 + (y / 72) ** 2 < 0.94) { p.ball(cx + x, line + y, r, r * 0.8, ramp('#c8f4e4')); p.ball(cx + x - 1, line + y - 1, r * 0.55, r * 0.4, ramp('#f4fffa')); }
    p.limb(cx + 34, line - 60, cx + 40, line - 78, 3, 2.4, beam);
    p.ball(cx + 41, line - 80, 4.4, 3, base);
  }

  if (land === 7) {
    // Every house has a clock, and all of them agree.
    p.ball(cx, foot - 78, 15, 15, GOLD);
    p.ball(cx, foot - 78, 12, 12, ramp('#fff6e0', 0.5));
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; p.rect(cx + Math.cos(a) * 9.6 - 0.5, foot - 78.5 + Math.sin(a) * 9.6, 2, 2, INK); }
    p.limb(cx, foot - 78, cx + 3.6, foot - 73, 1, 1, [INK, INK]);
    p.limb(cx, foot - 78, cx - 1, foot - 87, 0.9, 0.9, [INK, INK]);
  }
  if (land === 8) {
    const rand = rng(90 + n);
    for (const [x, y, w, h, colour] of [[wide - 4, 104, 22, 46, '#ff5ac0'], [-wide - 16, 88, 20, 32, '#5af0ff']] as const) {
      const glow = ramp(colour, 0.5);
      p.rect(cx + x - 2, foot - y - 2, w + 4, h + 4, glow[3]);
      p.rect(cx + x, foot - y, w, h, pack([30, 24, 50]));
      for (let i = 0; i < h / 3; i++) { const [sx, sy] = [cx + x + 3 + rand() * (w - 10), foot - y + 3 + rand() * (h - 9)]; p.rect(sx, sy, i % 2 ? 6 : 1, i % 2 ? 1 : 6, glow[5]); }
    }
  }
  // A lantern beside the door, growth at the feet, and a barrel at the largest house.
  p.limb(cx + 14, foot - 48, cx + 20, foot - 48, 1.2, 1.2, IRON);
  p.ball(cx + 20, foot - 42, 3.6, 4.4, ramp('#ffd06a'));
  const rand = rng(40 + n + land * 7);
  if (shape === 'gable' || shape === 'log') for (let i = 0; i < 7; i++) { const x = cx - wide + rand() * wide * 2; p.ball(x, foot - 58 - rand() * 20, 5 + rand() * 4, 2.4, moss); }
  if (shape !== 'flat' && shape !== 'metal') for (const s of [-1, 1]) { p.ball(cx + s * (wide - 2), foot - 8, 9, 7, moss, { bump: pitted }); p.ball(cx + s * (wide + 7), foot - 5, 6, 5, moss, { bump: pitted }); }
  if (shape === 'flat') for (const [x, r] of [[-wide + 6, 7], [-wide + 18, 5]]) { p.ball(cx + x, foot - r - 1, r, r, ramp('#c8704a'), { bump: (_, y) => (y % 6 === 0 ? -0.24 : 0) }); p.rect(cx + x - 3, foot - r * 2 - 3, 6, 3, ramp('#c8704a')[4]); }
  else if (n % 3 === 2) { p.ball(cx - wide + 16, foot - 14, 8, 10, beam, { bump: (_, y) => (y % 7 === 0 ? -0.3 : 0) }); p.rect(cx - wide + 9, foot - 16, 15, 1, IRON[4]); }
  return p.outline();
}

const PEOPLE = [
  { robe: '#7a9a5a', hair: '#e8e0d8', skin: '#e8b890', hat: '#c8a05a' },
  { robe: '#b85a6a', hair: '#6a4030', skin: '#d8a078', hat: '' },
  { robe: '#5a7ab8', hair: '#d8a050', skin: '#f0c8a0', hat: '#5a7ab8' },
  { robe: '#8a6ab0', hair: '#3a3448', skin: '#c08a68', hat: '' },
  { robe: '#c88a4a', hair: '#a84a3a', skin: '#f0c8a8', hat: '#7a9a5a' },
];
/** Someone who has a word for travellers. */
export function folk(n: number, frame: number): Pix {
  const p = new Pix(56, 74);
  const look = PEOPLE[n % PEOPLE.length];
  const foot = 69;
  const up = frame ? 1 : 0;
  const robe = ramp(look.robe);
  const hair = ramp(look.hair);
  const skin = ramp(look.skin, 0.8);
  for (const s of [-1, 1]) p.ball(27 + s * 5, foot - 2, 4.6, 3, WOOD);
  p.poly([[18, foot - 30 + up], [36, foot - 30 + up], [41, foot - 4], [13, foot - 4]], robe, (x, y) => 0.82 - (x - 13) * 0.014 - (y - foot + 30) * 0.006 - ((x + 40) % 6 === 0 ? 0.18 : 0));
  p.rect(16, foot - 17, 23, 3, WOOD[3]);
  p.rect(26, foot - 18, 4, 5, GOLD[4]);
  p.limb(18, foot - 26 + up, 13, foot - 14 + up, 3.4, 3, robe);
  p.ball(13, foot - 12 + up, 2.6, 2.6, skin);
  p.limb(36, foot - 26 + up, 42, foot - 20 + up * 2, 3.4, 3, robe);
  p.ball(43, foot - 20 + up * 2, 2.6, 2.6, skin);
  if (n % 5 === 0) p.limb(44, foot - 1, 44, foot - 42, 1.5, 1.8, WOOD, grain);
  if (n % 5 === 1) { p.ball(44, foot - 15, 6, 5, WOOD); for (const [x, c] of [[41, '#ff8a6a'], [45, '#ffd06a'], [48, '#8fdc6c']] as const) p.ball(x, foot - 19, 2.4, 2.4, ramp(c)); }
  if (n % 5 === 4) { p.rect(40, foot - 30, 9, 11, pack([240, 226, 190])); for (let i = 0; i < 3; i++) p.rect(42, foot - 28 + i * 3, 5, 1, pack([150, 110, 90])); }
  const cy = foot - 42 + up;
  p.ball(27, cy, 12, 11.5, hair);
  p.ball(28.5, cy + 2, 9.6, 9, skin, { lift: 0.14 });
  for (const x of [26, 33]) { p.rect(x, cy + 1, 2, 4, INK); p.set(x, cy + 1, WHITE); }
  p.rect(29, cy + 7, 3, 1, pack([150, 78, 70]));
  p.ball(26, cy - 5, 11.6, 6.4, hair, { bump: (x) => (x % 4 === 0 ? -0.2 : 0) });
  if (n % 5 === 0) p.ball(29, cy + 11, 6, 6, hair, { bump: (x) => (x % 3 === 0 ? -0.2 : 0) });
  if (n % 5 === 1 || n % 5 === 3) p.limb(17, cy, 14, cy + 14, 3.4, 1.6, hair);
  if (look.hat) {
    const hat = ramp(look.hat);
    p.ball(27, cy - 6, 17, 4, hat);
    p.poly([[18, cy - 6], [23, cy - 18], [31, cy - 18], [37, cy - 6]], hat);
    p.rect(19, cy - 9, 17, 2, WOOD[1]);
  }
  return p.outline();
}

/** A badger with an anvil. */
export function smith(frame: number): Pix {
  const p = new Pix(124, 104);
  const foot = 98;
  const up = frame ? 0 : 1;
  // The anvil on its stump, with a glowing blade on it.
  p.limb(88, foot - 4, 88, foot - 22, 13, 12, WOOD, grain);
  p.poly([[68, foot - 40], [108, foot - 40], [114, foot - 36], [100, foot - 30], [98, foot - 22], [78, foot - 22], [76, foot - 30], [66, foot - 34]], IRON);
  p.rect(70, foot - 41, 38, 2, IRON[5]);
  p.limb(74, foot - 43, 104, foot - 43, 1.8, 1.2, ramp(frame ? '#ff8a30' : '#ffd06a'));
  const fur = ramp('#6a6478');
  for (const s of [-1, 1]) p.ball(40 + s * 9, foot - 3, 8, 4.4, WOOD);
  p.ball(40, foot - 26, 20, 23, fur);
  p.poly([[27, foot - 38], [53, foot - 38], [56, foot - 8], [24, foot - 8]], ramp('#9a5a3c'), (x, y) => 0.74 - (x - 24) * 0.012 - (y - foot + 38) * 0.004);
  p.rect(30, foot - 24, 11, 8, ramp('#9a5a3c')[1]);
  p.ball(42, foot - 56 + up, 15, 14, ramp('#efe8e0'));
  for (const x of [35, 49]) p.poly([[x - 3, foot - 69 + up], [x + 4, foot - 69 + up], [x + 5, foot - 48 + up], [x - 1, foot - 46 + up]], fur);
  for (const x of [30, 53]) p.ball(x, foot - 67 + up, 4.6, 4.6, fur);
  for (const x of [38, 51]) { p.ball(x, foot - 56 + up, 1.8, 2.4, [INK, INK]); p.set(x - 1, foot - 57 + up, WHITE); }
  p.ball(47, foot - 49 + up, 3.4, 2.4, [INK, INK]);
  // The hammer goes up and down.
  const [hx, hy] = frame ? [74, foot - 45] : [66, foot - 78];
  p.limb(54, foot - 40, hx - 6, hy + 3, 5.4, 4.4, fur);
  p.limb(hx - 7, hy + 4, hx + 7, hy - 3, 1.8, 1.8, WOOD);
  p.poly([[hx + 3, hy - 11], [hx + 12, hy - 11], [hx + 12, hy + 4], [hx + 3, hy + 4]], IRON);
  if (frame) for (const [x, y] of [[92, 56], [100, 52], [80, 60], [108, 60], [96, 64]]) p.rect(x, foot - y, 2, 2, pack([255, 220, 120]));
  return p.outline();
}

// ---- off the road ----

/** A warm spring. Lies flat. */
export function bath(frame: number): Pix {
  const p = new Pix(168, 124);
  const c = ramp('#6fd0d8');
  for (let y = 0; y < 124; y++) for (let x = 0; x < 168; x++) {
    const [nx, ny] = [(x - 84) / 70, (y - 62) / 48];
    const d = Math.hypot(nx, ny) / (1 + Math.sin(Math.atan2(ny, nx) * 3) * 0.05);
    if (d < 1) p.tone(x, y, c, 0.74 - d * 0.32 + Math.sin(d * 16 - frame * 1.6 + nx * 3) * 0.1 + pitted(x, y) * 0.3, 1);
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r = 6 + hash(i, 1, 4) * 4;
    p.ball(84 + Math.cos(a) * 72, 62 + Math.sin(a) * 50, r + 2, r, STONE, { bump: pitted });
    if (i % 3 === 0) p.ball(84 + Math.cos(a) * 72, 59 + Math.sin(a) * 50, r, 2.6, MOSS);
  }
  for (const [x, y] of [[62, 52], [104, 70], [88, 40]]) { p.ball(x, y, 6, 3, MOSS); p.ball(x + 1, y - 1, 2.4, 1.6, ramp('#ffb0d0')); }
  for (let i = 0; i < 9; i++) p.rect(40 + hash(i, frame, 5) * 88, 36 + hash(i, frame, 6) * 52, 5, 1, WHITE);
  return p.outline(0.6);
}

/** A tripod with a pot, to go over a fire. */
export function kettle(): Pix {
  const p = new Pix(76, 86);
  for (const x of [8, 68]) p.limb(x, 80, 38, 10, 2.2, 1.8, WOOD, grain);
  p.limb(38, 8, 38, 34, 0.9, 0.9, IRON);
  p.ball(38, 44, 15, 12, ramp('#4a4658'), { bump: pitted });
  p.ball(38, 35, 14, 3.4, IRON);
  p.ball(38, 35, 11, 2, ramp('#e8a04a'));
  for (const [x, c] of [[32, '#ff7a5a'], [40, '#8fdc6c'], [45, '#fff0c0']] as const) p.ball(x, 34.6, 2, 1.4, ramp(c));
  p.limb(48, 34, 56, 22, 1.2, 1.2, WOOD);
  return p.outline();
}

export function well(): Pix {
  const p = new Pix(100, 118);
  const foot = 110;
  p.ball(50, foot - 8, 36, 11, STONE);
  for (let y = foot - 34; y < foot - 6; y++) for (let x = 15; x < 86; x++) { const row = (y - foot + 60) >> 3; p.tone(x, y, STONE, 0.72 - ((x - 15) / 71) * 0.32 - ((x + (row % 2) * 8) % 16 === 0 || (y - foot + 60) % 8 === 0 ? 0.28 : 0) + pitted(x, y)); }
  p.ball(50, foot - 34, 36, 11, STONE, { lift: 0.2, bump: pitted });
  p.ball(50, foot - 34, 27, 7.6, ramp('#2f4a7a'));
  for (const [x, y] of [[40, -36], [54, -32], [60, -36], [48, -30]]) { p.rect(x, foot + y, 2, 2, GOLD[5]); p.set(x, foot + y, WHITE); }
  for (const x of [20, 80]) p.limb(x, foot - 34, x, foot - 84, 3.2, 3, WOOD, grain);
  p.poly([[8, foot - 78], [30, foot - 104], [70, foot - 104], [92, foot - 78]], ramp('#8a5a8a'), (x, y) => 0.86 - (x - 8) * 0.004 - ((y - foot + 104) % 7 === 0 ? 0.3 : 0) - ((x + ((y >> 3) % 2) * 5) % 10 === 0 ? 0.14 : 0));
  p.limb(20, foot - 70, 80, foot - 70, 2.4, 2.4, WOOD);
  p.line(50, foot - 70, 50, foot - 50, pack([220, 200, 160]));
  p.ball(50, foot - 46, 6, 6, WOOD, { bump: (_, y) => (y % 5 === 0 ? -0.3 : 0) });
  for (const [x, y] of [[16, -10], [82, -14], [70, -4]]) p.ball(x, foot + y, 8, 5, MOSS, { bump: pitted });
  return p.outline();
}

/** A cage with somebody small inside. */
export function cage(open: boolean, frame: number): Pix {
  const p = new Pix(84, 100);
  const foot = 93;
  p.ball(42, foot - 5, 32, 7, WOOD);
  p.ball(42, foot - 9, 30, 6, WOOD, { lift: 0.14 });
  if (!open) {
    const y = foot - 34 + (frame ? -2 : 0);
    p.ball(42, y, 11, 10, ramp('#e8f09a'));
    for (const s of [-1, 1]) p.ball(42 + s * 13, y - 5 + (frame ? 3 : -2), 7, 4, ramp('#c8f0ff'));
    for (const x of [40, 47]) { p.rect(x, y - 2, 2, 4, INK); p.set(x, y - 2, WHITE); }
    p.line(42, y + 4, 45, y + 4, INK);
  }
  const bar = (x: number, lean: number) => p.limb(x, foot - 10, 42 + (x - 42) * 0.84 + lean, foot - 62, 1.7, 1.7, IRON);
  for (const x of [12, 24, 36, 48, 60, 72]) if (!open || x < 30) bar(x, 0);
  if (open) for (const x of [62, 72, 80]) p.limb(x, foot - 8, x + 2, foot - 58, 1.7, 1.7, IRON);
  p.ball(42, foot - 62, 27, 6, IRON);
  p.poly([[16, foot - 63], [42, foot - 84], [68, foot - 63]], IRON);
  p.ball(42, foot - 86, 4, 4, GOLD);
  if (!open) { p.rect(38, foot - 36, 9, 9, GOLD[3]); p.rect(41, foot - 34, 2, 4, INK); }
  return p.outline();
}

export function totem(awake: boolean, frame: number): Pix {
  const p = new Pix(80, 140);
  const foot = 132;
  const c = ramp(awake ? '#a8584a' : '#8a6a5a');
  p.ball(40, foot - 4, 28, 7, STONE, { bump: pitted });
  const eye = awake ? ramp(frame ? '#fff0a0' : '#ff9a4a', 0.5) : [INK, INK];
  for (const [n, w] of [[0, 19], [1, 17], [2, 15]] as const) {
    const y = foot - 24 - n * 34;
    p.limb(40, y + 13, 40, y - 14, w, w - 1, c, grain);
    p.rect(40 - w, y + 14, w * 2, 3, ramp(['#e8b04a', '#5aa0a8', '#c85a6a'][n])[3]);
    for (const s of [-1, 1]) { p.ball(40 + s * 7, y - 4, 4.6, n === 1 ? 3 : 4.6, [c[0], c[1]]); p.ball(40 + s * 7, y - 4, 2.6, n === 1 ? 1.6 : 2.6, eye); }
    if (n === 0) { p.ball(40, y + 7, 9, 4, [INK, INK]); for (const x of [34, 40, 46]) p.poly([[x - 2, y + 3], [x + 3, y + 3], [x, y + 8]], ramp('#f0e6d0')); }
    if (n === 1) p.limb(32, y + 6, 48, y + 6, 1.6, 1.6, [INK, INK]);
    if (n === 2) p.poly([[36, y], [44, y], [40, y + 10]], ramp('#e8b04a'));
  }
  for (const s of [-1, 1]) { p.poly([[40 + s * 13, foot - 100], [40 + s * 34, foot - 112], [40 + s * 30, foot - 98], [40 + s * 34, foot - 88], [40 + s * 14, foot - 86]], ramp('#5aa0a8')); p.limb(40 + s * 8, foot - 106, 40 + s * 14, foot - 122, 3.4, 1, ramp('#f0e6d0')); }
  return p.outline();
}

/** The stone where a race starts. */
export function raceStone(done: boolean): Pix {
  const p = new Pix(60, 84);
  p.poly([[12, 78], [16, 30], [30, 8], [44, 30], [48, 78]], ramp('#7f8cb0'), (x, y) => 0.84 - (x - 12) * 0.012 - (y - 8) * 0.004 + pitted(x, y));
  const glow = done ? STONE : ramp('#ffe27a', 0.6);
  p.poly([[30, 20], [34, 32], [45, 33], [36, 41], [39, 53], [30, 46], [21, 53], [24, 41], [15, 33], [26, 32]].map(([x, y]) => [30 + (x - 30) * 0.8, y] as [number, number]), glow);
  for (const [x, y] of [[24, 62], [30, 66], [36, 62]]) p.ball(x, y, 2, 2, glow);
  for (const [x, y] of [[13, 76], [44, 77], [22, 79]]) p.ball(x, y, 8, 4, MOSS);
  return p.outline();
}

export function bell(ringing: boolean, frame: number): Pix {
  const p = new Pix(76, 110);
  const foot = 103;
  for (const x of [12, 64]) { p.limb(x, foot - 2, x + (x < 38 ? 3 : -3), foot - 82, 4, 3.4, WOOD, grain); p.ball(x, foot - 2, 7, 4, STONE); }
  p.limb(6, foot - 84, 70, foot - 84, 4, 4, WOOD, (x) => (x % 11 === 0 ? -0.24 : 0));
  const sway = ringing ? (frame ? 6 : -6) : 0;
  const c = ramp(ringing ? '#ffd86a' : '#c8984a');
  p.limb(38, foot - 80, 38 + sway * 0.3, foot - 68, 1.6, 1.6, IRON);
  p.poly([[31 + sway * 0.4, foot - 68], [45 + sway * 0.4, foot - 68], [51 + sway, foot - 40], [56 + sway, foot - 33], [20 + sway, foot - 33], [25 + sway, foot - 40]], c, (x) => 0.96 - (x - 20 - sway) * 0.018);
  p.rect(24 + sway, foot - 42, 28, 2, c[1]);
  p.ball(38 + sway * 1.5, foot - 30, 3.6, 3.6, IRON);
  p.line(32 + sway * 0.6, foot - 64, 28 + sway, foot - 42, WHITE);
  return p.outline();
}

export function digSpot(): Pix {
  const p = new Pix(56, 34);
  p.ball(28, 20, 24, 11, ramp('#9a6e4c'), { bump: (x, y) => (hash(x >> 1, y >> 1, 3) - 0.5) * 0.4 });
  p.line(20, 14, 36, 24, pack([240, 214, 160]));
  p.line(36, 14, 20, 24, pack([240, 214, 160]));
  p.line(21, 14, 37, 24, pack([190, 140, 90]));
  p.line(37, 14, 21, 24, pack([190, 140, 90]));
  p.limb(44, 20, 48, 6, 1.4, 1.4, WOOD);
  p.ball(48, 5, 2.4, 2.4, ramp('#ff7a5a'));
  return p.outline(0.7);
}

/** Dew that fell from a star. */
export function dew(frame: number): Pix {
  const p = new Pix(30, 34);
  const c = ramp('#a8e8ff', 0.7);
  const r = 5 + (frame ? 1 : 0);
  p.poly([[15, 2], [20, 13], [15, 19], [10, 13]], c);
  p.ball(15, 17, r + 2, r + 2, c);
  p.ball(13, 14, 2.4, 2.4, [WHITE, WHITE]);
  for (const s of [-1, 1]) p.poly([[15, 32], [15 + s * 5, 25], [15 + s * 12, 25], [15 + s * 7, 31]], MOSS);
  return p.outline(0.5);
}

export function tower(): Pix {
  const p = new Pix(120, 214);
  const foot = 206;
  for (const [x0, x1] of [[16, 32], [104, 88]]) p.limb(x0, foot - 2, x1, foot - 140, 4.6, 3.8, WOOD, grain);
  for (const [x0, x1] of [[34, 44], [86, 76]]) p.limb(x0, foot - 14, x1, foot - 136, 3.4, 3, ramp('#6a4438'), grain);
  for (let i = 0; i < 3; i++) {
    const y = foot - 22 - i * 40;
    const w = 42 - i * 5;
    p.limb(60 - w, y, 60 + w, y - 32, 2, 2, WOOD);
    p.limb(60 + w, y, 60 - w, y - 32, 2, 2, WOOD);
    p.limb(60 - w - 2, y, 60 + w + 2, y, 2.4, 2.4, WOOD);
  }
  for (let y = foot - 6; y > foot - 138; y -= 9) p.rect(54, y, 13, 2, ramp('#d8a878')[3]);
  for (const x of [53, 67]) p.rect(x, foot - 138, 2, 134, ramp('#d8a878')[2]);
  p.poly([[20, foot - 138], [100, foot - 138], [104, foot - 146], [16, foot - 146]], WOOD, (x) => 0.8 - ((x % 9) === 0 ? 0.3 : 0));
  for (const x of [20, 40, 60, 80, 100]) p.limb(x, foot - 146, x, foot - 162, 1.8, 1.8, WOOD);
  p.limb(18, foot - 162, 102, foot - 162, 2, 2, WOOD);
  for (const x of [26, 94]) p.limb(x, foot - 160, x, foot - 178, 2.2, 2.2, WOOD);
  p.poly([[8, foot - 174], [60, foot - 202], [112, foot - 174]], ramp('#5a8a9a'), (x, y) => 0.88 - (x - 8) * 0.004 - ((y - foot + 202) % 7 === 0 ? 0.28 : 0));
  p.ball(60, foot - 170, 4, 5, ramp('#ffd06a'));
  return p.outline();
}

// ---- tasks ----

export function cocoon(cut: boolean, frame: number): Pix {
  const p = new Pix(84, 116);
  const silk = ramp('#dcd6e6');
  for (const [x, y] of [[4, 14], [80, 10], [2, 70], [82, 74], [16, 112], [68, 112]]) p.limb(42, 54, x, y, 1.6, 0.8, silk);
  if (cut) {
    p.poly([[22, 40], [34, 14], [44, 34], [36, 60], [44, 100], [28, 98]], silk);
    p.poly([[62, 36], [52, 16], [48, 44], [54, 66], [48, 100], [60, 96]], silk);
    p.ball(42, 104, 18, 6, silk);
    return p.outline();
  }
  const beat = frame ? 1.4 : 0;
  p.ball(42, 60, 23 + beat, 40 + beat, silk, { bump: (x, y) => (Math.sin(y * 0.5 + x * 0.16) > 0.7 ? -0.2 : 0) + pitted(x, y) * 0.5 });
  p.ball(44, 64, 12, 20, ramp('#8a78a8'), { lift: 0.1 });
  p.ball(44, 60, 5, 6 + beat, ramp('#c77af0'));
  for (let i = 0; i < 9; i++) p.limb(20, 32 + i * 7, 64, 28 + i * 8, 1, 1, silk);
  return p.outline();
}

export function beacon(lit: boolean, frame: number): Pix {
  const p = new Pix(96, 158);
  const foot = 150;
  const c = ramp('#6f96a0');
  p.ball(48, foot - 6, 38, 9, c, { bump: pitted });
  p.ball(48, foot - 13, 30, 7, c, { bump: pitted, lift: 0.1 });
  p.limb(48, foot - 12, 48, foot - 74, 15, 10, c, (x, y) => pitted(x, y) - (y % 14 === 0 ? 0.26 : 0));
  for (const s of [-1, 1]) p.ball(48 + s * 13, foot - 30, 6, 5, ramp('#e8b0a0'), { bump: (x) => (x % 3 === 0 ? -0.24 : 0) });
  p.ball(48, foot - 80, 26, 9, c, { lift: 0.08 });
  p.ball(48, foot - 84, 24, 7, GOLD);
  p.ball(48, foot - 84, 19, 5, [INK, c[0]]);
  if (lit) flames(p, 48, foot - 82, 18, 58, frame * 2.1, ['#2f8ad8', '#6fe0f0', '#f0ffff']);
  else for (const [x, l] of [[40, 10], [48, 14], [56, 9]]) p.limb(x, foot - 84, x + 2, foot - 84 - l, 2.4, 1.4, ramp('#4a4454'));
  return p.outline(lit ? 0.6 : 0.78);
}

/** A pillar of the dial with one to four notches. */
export function pillar(n: number, lit: boolean): Pix {
  const p = new Pix(72, 126);
  const c = ramp('#d8b07a');
  const foot = 118;
  p.ball(36, foot - 4, 28, 7, c, { bump: pitted });
  for (let y = foot - 90; y < foot - 5; y++) for (let x = 18; x < 55; x++) p.tone(x, y, c, 0.84 - (x - 18) * 0.013 - (x % 9 === 0 ? 0.12 : 0) - (y > foot - 16 ? 0.1 : 0) + pitted(x, y));
  p.rect(14, foot - 96, 45, 8, c[4]);
  p.rect(14, foot - 96, 45, 1, c[5]);
  p.rect(14, foot - 89, 45, 1, c[1]);
  const mark = lit ? pack([255, 236, 140]) : c[0];
  for (let i = 0; i < n; i++) {
    const y = foot - 30 - i * 14;
    p.rect(25, y, 23, 5, mark);
    p.rect(25, y + 5, 23, 1, c[5]);
  }
  const sun = lit ? ramp('#ffc83a', 0.6) : ramp('#a8845c');
  p.ball(36, foot - 104, 9, 9, sun);
  for (let i = 0; i < 8; i++) p.limb(36 + Math.cos(i * 0.785) * 10, foot - 104 + Math.sin(i * 0.785) * 10, 36 + Math.cos(i * 0.785) * 15, foot - 104 + Math.sin(i * 0.785) * 13, 1.8, 0.6, sun);
  return p.outline();
}

/** One of the last lights, small enough to carry. */
export function glimmer(frame: number): Pix {
  const p = new Pix(40, 48);
  flames(p, 20, 42, 12, 36, frame * 2.1, ['#8a5ae0', '#d8b0ff', '#ffffff']);
  p.rect(17, 28, 2, 4, INK);
  p.rect(23, 28, 2, 4, INK);
  return p.outline(0.4);
}

/** The bowl in front of the last root, with the lights brought so far. */
export function brazier(lights: number, frame: number): Pix {
  const p = new Pix(120, 120);
  const c = ramp('#6a5a80');
  p.ball(60, 110, 40, 8, c, { bump: pitted });
  p.limb(60, 108, 60, 76, 16, 9, c, pitted);
  p.poly([[14, 58], [106, 58], [88, 82], [32, 82]], c, (x, y) => 0.76 - (x - 14) * 0.004 - (y - 58) * 0.012 + pitted(x, y));
  p.ball(60, 58, 47, 9, GOLD);
  p.ball(60, 58, 40, 6.6, [INK, c[0]]);
  [30, 60, 90].slice(0, lights).forEach((x, i) => flames(p, x, 58, 11, 38, frame * 2.1 + i * 2, ['#8a5ae0', '#d8b0ff', '#ffffff']));
  for (let i = lights; i < 3; i++) p.ball(30 + i * 30, 57, 7, 2.4, [c[1], c[2]]);
  return p.outline();
}

// ---- helpers and spells ----

/** A crossbow on three legs that shoots by itself. It points right. */
export function turretTop(): Pix {
  const p = new Pix(54, 40);
  const [wood, iron, gold] = [ramp('#9a6a44'), ramp('#d6e2f0'), ramp('#ffc14a')];
  p.limb(8, 20, 42, 20, 4, 3.4, wood);
  for (const s of [-1, 1]) { p.limb(34, 20, 26, 20 + s * 15, 3, 1.8, wood); p.line(26, 20 + s * 15, 14, 20, pack([246, 234, 210])); }
  p.limb(14, 20, 44, 20, 1.2, 1.2, iron);
  p.poly([[44, 15], [53, 20], [44, 25]], iron);
  p.ball(12, 20, 4.4, 4.4, gold);
  return p.outline();
}
export function turretLegs(): Pix {
  const p = new Pix(40, 34);
  const wood = ramp('#8a5a3c');
  for (const x of [7, 20, 33]) p.limb(20, 6, x, x === 20 ? 31 : 27, 3, 2, wood);
  p.ball(20, 6, 6, 4.4, ramp('#a8b0c8'));
  return p.outline();
}

export function treant(frame: number, swing: boolean): Pix {
  const p = new Pix(76, 84);
  const foot = 78;
  const bark = ramp('#8a6248');
  const leaf = ramp('#86cc5a');
  const step = swing ? 0 : Math.sin((frame / 4) * Math.PI * 2);
  for (const s of [-1, 1]) { p.limb(36 + s * 7, foot - 16, 36 + s * 9 + step * s * 3, foot - 3, 5, 5, bark, grain); p.ball(37 + s * 9 + step * s * 3, foot - 2, 6, 3, bark); }
  p.limb(36, foot - 14, 37, foot - 40, 12, 11, bark, grain);
  p.limb(26, foot - 34, swing ? 40 : 14, swing ? foot - 26 : foot - 16 - step * 3, 4.4, 4, bark, grain);
  p.limb(46, foot - 36, swing ? 66 : 58, swing ? foot - 30 : foot - 18 + step * 3, 4.8, 5, bark, grain);
  p.ball(swing ? 67 : 58, swing ? foot - 29 : foot - 15 + step * 3, 7, 6.6, bark, { bump: grain });
  for (const x of [35, 44]) { p.ball(x, foot - 34, 3, 3.6, [INK, INK]); p.rect(x, foot - 36, 2, 3, pack([200, 255, 150])); }
  p.line(36, foot - 26, 44, foot - 26, bark[0]);
  for (const [x, y, r] of [[22, -50, 11], [38, -58, 14], [54, -50, 11], [36, -48, 12]]) p.ball(x, foot + y, r, r * 0.8, leaf, { bump: (a, b) => (hash(a >> 1, b >> 1, 3) - 0.5) * 0.4 });
  for (const [x, y] of [[26, -56], [46, -62], [56, -50]]) p.ball(x, foot + y, 2.6, 2.4, ramp('#ffb0d0'));
  return p.outline();
}

export function firefly(frame: number): Pix {
  const p = new Pix(30, 24);
  for (const s of [-1, 1]) p.ball(15 + s * 6, frame ? 7 : 11, 5, 3, ramp('#d8f4ff'));
  p.ball(12, 14, 6, 5, ramp('#f0ff8a', 0.6));
  p.ball(18, 13, 4, 4, ramp('#5a4a3c'));
  p.set(19, 12, WHITE);
  p.set(21, 12, WHITE);
  return p.outline(0.5);
}

export function snare(shut: boolean): Pix {
  const p = new Pix(64, 44);
  const c = ramp('#9a7a52');
  p.ball(32, 26, 26, 13, [c[0], c[1]]);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const [x, y] = [32 + Math.cos(a) * 25, 26 + Math.sin(a) * 12];
    p.limb(x, y, 32 + Math.cos(a) * (shut ? 6 : 24), 26 + Math.sin(a) * (shut ? 4 : 11) - (shut ? 20 : 9), 2.4, 0.7, ramp('#e8dcc0'));
  }
  p.ball(32, 26, 6, 4, ramp('#8fdc6c'));
  return p.outline(0.7);
}

export function meteor(): Pix {
  const p = new Pix(56, 56);
  p.ball(28, 30, 21, 20, ramp('#7a4450'), { bump: (x, y) => (hash(x >> 2, y >> 2, 7) - 0.5) * 0.5 });
  for (const [x0, y0, x1, y1] of [[16, 22, 30, 28], [30, 28, 26, 44], [30, 28, 42, 34], [38, 18, 30, 28]]) p.limb(x0, y0, x1, y1, 1.8, 1.4, ramp('#ffa030', 0.4));
  p.ball(30, 28, 3.6, 3.6, [WHITE, WHITE]);
  return p.outline(0.5);
}

/** Ice around something that cannot move. */
export function iceBlock(): Pix {
  const p = new Pix(72, 64);
  const c = ramp('#9adcf4');
  for (const [x, w, h] of [[14, 9, 30], [58, 9, 34], [26, 10, 44], [46, 10, 48], [36, 9, 26]]) {
    p.poly([[x - w, 60], [x - w * 0.8, 60 - h * 0.6], [x, 60 - h], [x + w * 0.8, 60 - h * 0.5], [x + w, 60]], c, (px) => (px < x ? 0.92 : 0.5));
    p.line(x - 2, 60 - h + 8, x - 4, 54, WHITE);
  }
  return p.outline(0.5);
}

// ---- shots and pickups ----

export function iceShot(): Pix {
  const p = new Pix(36, 14);
  p.poly([[4, 7], [16, 1], [34, 7], [16, 13]], ramp('#9adcf4'), (_, y) => (y < 7 ? 0.95 : 0.5));
  p.line(10, 6, 30, 7, WHITE);
  p.poly([[1, 3], [10, 6], [2, 8]], ramp('#d8f4ff'));
  return p.outline(0.5);
}

export function sparkShot(frame: number): Pix {
  const p = new Pix(44, 20);
  const c = ramp('#ffe86a', 0.5);
  let [x, y] = [3, 10];
  for (let i = 0; i < 6; i++) { const [nx, ny] = [x + 6, 10 + (hash(i, frame, 6) - 0.5) * 13]; p.limb(x, y, nx, ny, 1.6, 1.6, c); [x, y] = [nx, ny]; }
  p.ball(37, 10, 5, 5, c);
  p.ball(37, 10, 2.6, 2.6, [WHITE, WHITE]);
  return p.outline(0.4);
}

export function spiritShot(frame: number): Pix {
  const p = new Pix(30, 18);
  const c = ramp('#a0f0c0', 0.7);
  for (let i = 0; i < 6; i++) p.ball(18 - i * 2.8, 9 + Math.sin(i * 1.1 + frame * 2) * i * 0.6, 5 - i * 0.7, 4.4 - i * 0.6, c, { lift: -i * 0.05 });
  p.ball(21, 9, 5.4, 5.4, c);
  p.ball(22, 8, 2.4, 2.4, [WHITE, WHITE]);
  return p.outline(0.4);
}

/** A drop of water on its way. */
export function dropShot(frame: number): Pix {
  const p = new Pix(32, 20);
  const c = ramp('#4ab0f4', 0.7);
  p.limb(4, 10 + (frame - 1) * 2, 20, 10, 1, 6, c);
  p.ball(21, 10, 7.4, 7, c);
  p.ball(23, 7, 2.6, 2, [WHITE, WHITE]);
  for (const [x, y] of [[6, 4], [3, 15], [10, 17]]) p.ball(x + frame * 2, y, 1.4, 1.4, c);
  return p.outline(0.4);
}
/** A blade of wind. */
export function gustShot(frame: number): Pix {
  const p = new Pix(34, 30);
  const c = ramp('#a8f0d8', 0.8);
  for (let a = -1.25; a < 1.25; a += 0.02) { const k = Math.cos(a * 1.2); for (let d = 0; d < 6 * k; d += 0.5) p.set(10 + Math.cos(a) * (19 - d), 15 + Math.sin(a) * (14 - d * 0.7), d < 1.6 ? WHITE : c[4 - Math.min(3, Math.floor(d / 1.6))]); }
  for (const y of [8, 15, 22]) p.line(2 + ((frame * 5 + y) % 7), y, 14, y, c[4]);
  return p.outline(0.3);
}

function gem(c: Ramp, shape: [number, number][], w: number, h: number): Pix {
  const p = new Pix(w, h);
  p.poly(shape, c, (x, y) => (x < w / 2 ? 0.92 : 0.5) - (y / h) * 0.2);
  p.rect(w * 0.32, h * 0.3, 2, 3, WHITE);
  return p.outline();
}
export const manaDrop = () => {
  const p = new Pix(18, 22);
  const c = ramp('#4f9cff');
  p.poly([[9, 1], [14, 9], [4, 9]], c);
  p.ball(9, 13, 6.6, 6.6, c);
  p.ball(6.6, 11, 1.8, 2.2, [WHITE, WHITE]);
  return p.outline();
};
export const essenceGem = () => gem(ramp('#c77af0'), [[8, 1], [14, 8], [12, 16], [8, 20], [4, 16], [2, 8]], 17, 22);

/** A clock on a post, without its hand: that one is drawn while it turns. */
export function bigClock(done: boolean): Pix {
  const p = new Pix(112, 172);
  const [cx, cy, foot] = [56, 58, 166];
  const metal = ramp(done ? '#ffcf60' : '#b0803c');
  p.poly([[cx - 22, foot], [cx - 14, foot - 14], [cx + 14, foot - 14], [cx + 22, foot]], STONE);
  p.limb(cx, foot - 12, cx, cy + 40, 8, 6, metal, (_, y) => (y % 13 === 0 ? -0.3 : 0));
  for (const s of [-1, 1]) p.limb(cx, foot - 40, cx + s * 20, foot - 58, 3, 2, metal);
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; p.ball(cx + Math.cos(a) * 48, cy + Math.sin(a) * 48, 4.4, 4.4, metal); }
  p.ball(cx, cy, 48, 48, metal);
  p.ball(cx, cy, 41, 41, ramp(done ? '#fffbe8' : '#e8dcc4', 0.5));
  for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2; const big = i % 5 === 0; p.limb(cx + Math.cos(a) * (big ? 33 : 37), cy + Math.sin(a) * (big ? 33 : 37), cx + Math.cos(a) * 38.5, cy + Math.sin(a) * 38.5, big ? 1.4 : 0.5, big ? 1.4 : 0.5, [INK, INK]); }
  p.ball(cx, cy, 4, 4, metal);
  return p.outline();
}

/** A sheep that somebody is counting. */
export function sheep(n: number, frame: number): Pix {
  const p = new Pix(64, 56);
  const foot = 51;
  const step = frame ? 3 : -3;
  const wool = ramp(['#fff6fa', '#ffd8e8', '#d8e4ff', '#fff0c8', '#dcf4e0'][n % 5], 0.7);
  for (const [x, s] of [[20, 1], [27, -1], [38, 1], [44, -1]]) p.limb(x, foot - 12, x + step * s * 0.6, foot - 1, 2.2, 1.8, [INK, pack([70, 58, 86])]);
  for (const [x, y, r] of [[20, 22, 10], [30, 18, 11], [41, 21, 10], [24, 27, 9], [37, 28, 9], [31, 26, 11]]) p.ball(x, foot - y + 3 - (frame ? 1 : 0), r, r * 0.86, wool, { bump: (px, py) => (hash(px >> 1, py >> 1, n) - 0.5) * 0.16 });
  const face = ramp('#5a4a68');
  p.ball(51, foot - 25, 7.4, 7.8, face);
  p.limb(46, foot - 29, 41, foot - 27, 2.6, 1.6, face);
  p.ball(49, foot - 33, 6, 4, wool);
  p.rect(51, foot - 27, 4, 1, WHITE);
  p.ball(55, foot - 22, 1.6, 1.2, ramp('#ff9ab8'));
  return p.outline();
}

/** The fold in the middle of the market, seen from above. */
export function fold(): Pix {
  const p = new Pix(300, 210);
  const [cx, cy] = [150, 112];
  p.ball(cx, cy, 128, 76, ramp('#b8dc9a', 0.6), { bump: (x, y) => (hash(x >> 1, y >> 1, 5) - 0.5) * 0.2 });
  for (let i = 0; i < 40; i++) { const a = hash(i, 1, 6) * 6.28; const d = Math.sqrt(hash(i, 2, 6)) * 0.86; p.ball(cx + Math.cos(a) * 120 * d, cy + Math.sin(a) * 70 * d, 2, 1.6, ramp(['#ffffff', '#ffb0d0', '#ffe88a'][i % 3])); }
  const posts: [number, number][] = [];
  for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2 - Math.PI / 2; if (Math.abs(Math.cos(a)) < 0.3 && Math.sin(a) > 0) continue; posts.push([cx + Math.cos(a) * 130, cy + Math.sin(a) * 78]); }
  posts.sort((a, b) => a[1] - b[1]);
  for (const [x, y] of posts) for (const [u, v] of posts) if (Math.hypot(x - u, y - v) < 36 && x < u) for (const h of [9, 17]) p.limb(x, y - h, u, v - h, 1.8, 1.8, ramp('#f0dcc0'));
  for (const [x, y] of posts) { p.limb(x, y, x, y - 23, 3, 2.6, ramp('#d8a878')); p.ball(x, y - 24, 3, 2.4, ramp('#fff0d8')); }
  return p.outline(0.6);
}

/** A round floor of dark glass that looks at the sky. */
export function starFloor(on: boolean): Pix {
  const p = new Pix(260, 190);
  const [cx, cy] = [130, 95];
  p.ball(cx, cy + 5, 122, 82, STONE);
  p.ball(cx, cy, 120, 80, ramp(on ? '#5a68c8' : '#363a74', 0.6), { bump: (x, y) => (hash(x, y, 8) > 0.988 ? 1 : 0) });
  const line = pack(on ? [255, 240, 170] : [130, 140, 210]);
  for (const k of [0.94, 0.62, 0.3]) for (let a = 0; a < 6.283; a += 0.008) p.set(cx + Math.cos(a) * 120 * k, cy + Math.sin(a) * 80 * k, line);
  const stars = [[-0.6, -0.3], [-0.28, -0.5], [0.05, -0.34], [0.3, -0.05], [0.18, 0.36], [0.62, 0.42], [0.72, -0.02]];
  stars.forEach(([x, y], i) => { const next = stars[i + 1]; if (next) p.line(cx + x * 120, cy + y * 80, cx + next[0] * 120, cy + next[1] * 80, line); });
  for (const [x, y] of stars) { p.ball(cx + x * 120, cy + y * 80, 4, 3.4, ramp('#fff0a8', 0.5)); p.ball(cx + x * 120, cy + y * 80, 1.6, 1.4, [WHITE, WHITE]); }
  return p.outline();
}
