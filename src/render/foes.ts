// Enemies. Each region has its own colours, and every pose is drawn rather than stretched.
import { hash } from '../sim/noise';
import type { Biome } from '../sim/map';
import type { EnemyKind } from '../sim/types';
import { INK, pack, Pix, ramp, type Ramp } from './pix';
import { isWild } from '../data/wilds';
import { wild, WILD_FOOT } from './wilds';

/** 'odd' is a shape that only some of them have: curled up, blown up or in pieces. */
export type Pose = 'move' | 'wind' | 'act' | 'odd';
export const FOE_FRAMES = 4;
/** Height of the feet inside each picture, as a share. */
export const FOE_FOOT: Record<EnemyKind, number> = { ...WILD_FOOT, moss: 0.92, thorn: 0.93, stump: 0.94, horn: 0.92, wisp: 0.8, sentry: 0.95, shade: 0.93, mimic: 0.93, crab: 0.92, prism: 0.78, moth: 0.74, imp: 0.93, gaze: 0.8, cog: 0.94, sign: 0.86, ray: 0.72, mite: 0.9, puff: 0.92, bat: 0.72, thief: 0.94, nest: 0.92, furnace: 0.95, egg: 0.92, totem: 0.95, arm: 0.95, boss: 0.95 };

const WHITE = pack([255, 255, 255]);
const EYE = pack([255, 214, 96]);
const ANGER = pack([255, 92, 74]);

const COLOURS: Record<Biome, { slime: string; petal: string; bark: string; leaf: string; shell: string; flame: string }> = {
  meadow: { slime: '#7ec24a', petal: '#e85d86', bark: '#9a6a48', leaf: '#7ab84a', shell: '#4f8f6a', flame: '#9ff0c0' },
  amber: { slime: '#e8963a', petal: '#f2b63c', bark: '#8c553c', leaf: '#e8843a', shell: '#b8442f', flame: '#ffb45a' },
  marsh: { slime: '#3fa9a6', petal: '#a076e6', bark: '#5f5f78', leaf: '#4fae92', shell: '#3f6fae', flame: '#6fe6f0' },
  slate: { slime: '#9aa2b8', petal: '#c65a6a', bark: '#77707c', leaf: '#94a874', shell: '#6d6a86', flame: '#c8b8ff' },
  heart: { slime: '#e6cf66', petal: '#fff0c8', bark: '#b08a5c', leaf: '#d8e08a', shell: '#c79a3c', flame: '#fff3a8' },
  dune: { slime: '#e0b060', petal: '#f07a5a', bark: '#b08858', leaf: '#9aa85a', shell: '#a8603c', flame: '#ffe08a' },
  oasis: { slime: '#5ac88a', petal: '#ff7ab0', bark: '#9a7a4c', leaf: '#6abf5a', shell: '#3f8f8a', flame: '#9affd8' },
  ruin: { slime: '#c0a888', petal: '#b88ad8', bark: '#a08a74', leaf: '#a8a070', shell: '#7a6a58', flame: '#ffd890' },
  ash: { slime: '#847c90', petal: '#d8543a', bark: '#5a505c', leaf: '#7c7480', shell: '#4a4454', flame: '#ff9a6a' },
  frost: { slime: '#9ad0f0', petal: '#a8b8ff', bark: '#8898b0', leaf: '#c8e4f4', shell: '#5a7ab0', flame: '#c8f0ff' },
  ember: { slime: '#f0703a', petal: '#ffb04a', bark: '#5a3a3c', leaf: '#c84a34', shell: '#8a2c34', flame: '#ffc04a' },
  timber: { slime: '#d8a050', petal: '#f0c05a', bark: '#a8744c', leaf: '#b8a050', shell: '#8a5a34', flame: '#ffc87a' },
  tide: { slime: '#6ac8d8', petal: '#ff9a9a', bark: '#8a9088', leaf: '#6ab8a0', shell: '#e0684a', flame: '#a0f0ff' },
  coral: { slime: '#ff9ab0', petal: '#b48aff', bark: '#a87a80', leaf: '#4ab0a8', shell: '#d84a78', flame: '#8af0e0' },
  lunar: { slime: '#c8d0f0', petal: '#a0b0ff', bark: '#8088b0', leaf: '#c0c8e8', shell: '#6a70b0', flame: '#eef4ff' },
  gloam: { slime: '#7a88e0', petal: '#d0a8ff', bark: '#5a5c90', leaf: '#7a9ae0', shell: '#4a4a98', flame: '#b8c8ff' },
  dark: { slime: '#5c4078', petal: '#c84ad8', bark: '#4a3c5a', leaf: '#6a4a80', shell: '#3c2c54', flame: '#d880f0' },
  blight: { slime: '#a8448c', petal: '#ff5a9a', bark: '#5c3c60', leaf: '#8a3c80', shell: '#6a2458', flame: '#ff8ad0' },
  clock: { slime: '#e8b45a', petal: '#ff8a5a', bark: '#a87a4a', leaf: '#c8b070', shell: '#c08a3a', flame: '#ffe8a0' },
  rust: { slime: '#b87a5a', petal: '#d85a3a', bark: '#7a5048', leaf: '#8a9070', shell: '#8a4a38', flame: '#ffb46a' },
  neon: { slime: '#6a60c8', petal: '#ff5ac0', bark: '#5a5478', leaf: '#4ab0c0', shell: '#4a3c8a', flame: '#5af0ff' },
  cotton: { slime: '#f4b8d8', petal: '#a8b8ff', bark: '#b890b8', leaf: '#ffd8e8', shell: '#c878b8', flame: '#fff0b8' },
  comet: { slime: '#a8b8f8', petal: '#ffe08a', bark: '#7a84b8', leaf: '#c8d8ff', shell: '#5a68c0', flame: '#fff4c0' },
  abyss: { slime: '#6a58c0', petal: '#d8a0ff', bark: '#4c4680', leaf: '#7a68c8', shell: '#3a2f80', flame: '#ffd890' },
};

export function foe(kind: EnemyKind, biome: Biome, pose: Pose, frame: number): Pix {
  const c = COLOURS[biome];
  const t = (frame / FOE_FRAMES) * Math.PI * 2;
  if (isWild(kind)) return wild(kind, pose, t);
  if (kind === 'moss') return slime(ramp(c.slime), ramp(c.leaf), ramp(c.petal), pose, t);
  if (kind === 'thorn') return flower(ramp(c.petal), ramp(c.leaf), pose, t);
  if (kind === 'stump') return trunk(ramp(c.bark), ramp(c.leaf), pose, t);
  if (kind === 'horn') return beetle(ramp(c.shell), pose, t);
  if (kind === 'mimic') return box(ramp(c.bark), pose, t);
  if (kind === 'crab') return crab(ramp(c.shell), pose, t);
  if (kind === 'prism') return prism(ramp(c.flame), ramp(c.shell), pose, t);
  if (kind === 'moth') return moth(ramp(c.slime), ramp(c.flame), pose, t);
  if (kind === 'imp') return imp(ramp(c.shell), ramp(c.flame), pose, t);
  if (kind === 'gaze') return gaze(ramp(c.petal), ramp(c.bark), pose, t);
  if (kind === 'cog') return soldier(ramp(c.shell), ramp(c.petal), ramp(c.flame), pose, t);
  if (kind === 'sign') return board(ramp(c.bark), ramp(c.petal), ramp(c.flame), pose, t);
  if (kind === 'ray') return ray(ramp(c.shell), ramp(c.flame), pose, t);
  if (kind === 'mite') return mite(ramp(c.shell), ramp(c.petal), pose, t);
  if (kind === 'puff') return puff(ramp(c.petal), ramp(c.slime), pose, t);
  if (kind === 'bat') return bat(ramp(c.shell), ramp(c.flame), pose, t);
  if (kind === 'thief') return thief(ramp(c.flame), pose, t);
  if (kind === 'nest') return nest(ramp(c.bark), ramp(c.petal), pose, t);
  if (kind === 'furnace') return furnace(pose, t);
  if (kind === 'sentry') return statue(ramp(c.bark), ramp(c.leaf), ramp(c.flame), pose, t);
  if (kind === 'shade') return cloak(ramp(c.shell), ramp(c.flame), pose, t);
  return wisp(ramp(c.flame), pose, t);
}

function slime(body: Ramp, leaf: Ramp, petal: Ramp, pose: Pose, t: number): Pix {
  const p = new Pix(52, 50);
  const foot = 46;
  const squash = pose === 'move' ? Math.sin(t) * 1.8 : pose === 'wind' ? 5 : -5;
  const rx = 18 + squash;
  const ry = 15 - squash;
  const cx = 26;
  const cy = foot - ry * 0.86;
  p.ball(cx, cy, rx, ry, body, { keep: (_, y) => y <= foot, dither: 0.8 });
  // Darker heart inside, and light passing through the lower edge.
  p.ball(cx + 2, cy + 3, rx * 0.5, ry * 0.45, body, { lift: -0.2 });
  for (let a = 0.35; a < 1.5; a += 0.04) p.set(cx + Math.cos(a) * (rx - 3), Math.min(foot - 1, cy + Math.sin(a) * (ry - 3)), body[5]);
  p.ball(cx - rx * 0.45, cy - ry * 0.5, 4, 2.6, [WHITE, WHITE]);
  p.rect(cx - rx * 0.62, cy - ry * 0.1, 2, 3, body[5]);
  for (let x = -rx + 3; x < rx - 2; x += 5) p.ball(cx + x + 1, foot - 0.5, 2.6, 1.8, body);
  // Moss and a small flower on top.
  for (let i = 0; i < 9; i++) {
    const x = cx - 8 + i * 2;
    const y = cy - ry * Math.sqrt(1 - ((x - cx) / rx) ** 2);
    p.limb(x, y + 2, x + (i - 4) * 0.5, y - 2 - hash(i, 2, 5) * 4, 1.6, 0.6, leaf);
  }
  p.ball(cx + 5, cy - ry - 2, 3, 2.6, petal);
  p.set(cx + 5, cy - ry - 2, EYE);
  const ey = cy + 1;
  for (const x of [cx + 1, cx + 10]) {
    p.ball(x, ey, 2.7, pose === 'wind' ? 2 : 3.6, [INK, INK]);
    p.rect(x - 1, ey - 2, 1, 2, WHITE);
    if (pose !== 'move') p.line(x - 3, ey - 5 + (x > cx + 5 ? 2 : 0), x + 3, ey - 5 + (x > cx + 5 ? 0 : 2), INK);
  }
  if (pose === 'act') p.ball(cx + 6, ey + 7, 4, 3, [INK, pack([120, 30, 50])]);
  else p.rect(cx + 4, ey + 6, 5, 1, INK);
  return p.outline();
}

function flower(petal: Ramp, leaf: Ramp, pose: Pose, t: number): Pix {
  const p = new Pix(56, 70);
  const foot = 65;
  const sway = Math.sin(t) * 2.5;
  const hx = 28 + sway + (pose === 'wind' ? -4 : pose === 'act' ? 4 : 0);
  const hy = 23 + Math.abs(Math.cos(t));
  const stem = leaf;
  for (const [dx, s] of [[-9, 1], [9, -1], [-4, -1], [5, 1]]) p.limb(28, foot - 8, 28 + dx + Math.sin(t) * s * 1.5, foot - 1, 2.6, 1.3, stem);
  for (let i = 0; i < 24; i++) {
    const k = i / 23;
    p.ball(28 + (hx - 28) * k * k + Math.sin(k * 5) * 2, foot - 8 - k * (foot - 14 - hy), 3 - k * 0.6, 3, stem);
  }
  for (const [y, side] of [[foot - 16, -1], [foot - 22, 1], [foot - 28, -1]]) p.poly([[28 + side * 2, y - 1], [28 + side * 6, y - 4], [28 + side * 2, y + 2]], ramp('#f0e0c0'));
  for (const side of [-1, 1]) {
    const y = foot - 14;
    p.poly([[28, y], [28 + side * 8, y - 9 - sway * side], [28 + side * 18, y - 6 - sway * side], [28 + side * 11, y + 1]], leaf, (x, yy) => 0.75 - Math.abs(x - 28) * 0.015 - (yy - y + 9) * 0.03);
    p.line(28, y - 1, 28 + side * 15, y - 5 - sway * side, leaf[1]);
  }
  const open = pose === 'wind' ? 14.5 : pose === 'act' ? 10 : 12.5;
  for (const layer of [0, 1]) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + layer * 0.39 + t * 0.06;
      const d = open - layer * 3.5;
      p.ball(hx + Math.cos(a) * d, hy + Math.sin(a) * d * 0.92, 5.6 - layer, 5 - layer, petal, { lift: layer * 0.12 - 0.06 });
    }
  }
  p.ball(hx, hy, 8.4, 8, ramp('#f6efe2', 0.7));
  const ix = hx + 2.5;
  p.ball(ix, hy + 0.5, 4.6, 4.8, pose === 'wind' ? ramp('#ff6a4a') : ramp('#7a4fb0'));
  p.ball(ix + 0.5, hy + 0.5, 2.2, 3, [INK, INK]);
  p.rect(ix - 2, hy - 3, 2, 2, WHITE);
  for (let x = -8; x <= 8; x++) p.set(hx + x, hy - Math.sqrt(Math.max(0, 66 - x * x)) + (pose === 'wind' ? 3 : 1), petal[1]);
  return p.outline();
}

function trunk(bark: Ramp, leaf: Ramp, pose: Pose, t: number): Pix {
  const p = new Pix(96, 92);
  const foot = 86;
  const cx = 48;
  const step = Math.sin(t);
  const rough = (x: number, y: number) => (hash(x >> 1, y >> 3, 6) - 0.5) * 0.34 + (hash(x, 1, 8) < 0.16 ? -0.22 : 0);
  for (const side of [-1, 1]) {
    p.limb(cx + side * 10, foot - 12, cx + side * 13 + step * side * 2, foot - 3 - Math.max(0, step * side) * 3, 7, 6, bark, rough);
    for (const d of [-5, 0, 5]) p.limb(cx + side * 13 + d, foot - 3, cx + side * 13 + d * 1.6, foot, 2.2, 1.2, bark);
  }
  const arm = (side: number) => {
    const up = pose === 'wind' ? -34 : pose === 'act' ? 14 : 4 + step * side * 4;
    const hx = cx + side * (pose === 'wind' ? 22 : 34);
    const hy = foot - 34 + up;
    p.limb(cx + side * 18, foot - 38, hx, hy, 6, 5, bark, rough);
    p.ball(hx, hy + 3, 9, 8.5, bark, { bump: rough });
    for (const d of [-5, 0, 5]) p.rect(hx + d, hy + 7, 2, 4, bark[0]);
    p.ball(hx - 3 * side, hy - 4, 4, 2.6, leaf);
  };
  arm(-1);
  // Body: a wide cylinder with grooves.
  for (let y = foot - 54; y <= foot - 8; y++) {
    const w = 21 + Math.sin((y - foot) * 0.11) * 1.6 + (y > foot - 16 ? (y - foot + 16) * 0.5 : 0);
    for (let x = Math.ceil(-w); x <= w; x++) p.tone(cx + x, y, bark, 0.62 - (x / w) * 0.34 - Math.abs(x / w) ** 3 * 0.2 + rough(cx + x, y));
  }
  p.ball(cx, foot - 54, 21, 8.5, ramp('#dfb67c'));
  for (const r of [0.8, 0.58, 0.34]) for (let a = 0; a < 6.3; a += 0.03) p.set(cx + Math.cos(a) * 21 * r, foot - 54 + Math.sin(a) * 8.5 * r, pack([156, 108, 70]));
  // Antler branches, moss and shelf mushrooms.
  for (const side of [-1, 1]) {
    p.limb(cx + side * 16, foot - 56, cx + side * 25, foot - 72, 3.4, 2, bark);
    p.limb(cx + side * 22, foot - 66, cx + side * 33, foot - 71, 2.2, 1, bark);
    for (const [x, y] of [[25, 74], [31, 72], [22, 70]]) p.ball(cx + side * x, foot - y, 4.6, 3.4, leaf);
  }
  for (let x = -19; x < 15; x += 3) p.limb(cx + x, foot - 48, cx + x, foot - 45 + hash(x, 3, 3) * 9, 2, 0.8, leaf);
  for (const [x, y] of [[-20, 24], [-18, 17]]) { p.ball(cx + x, foot - y, 6, 2.6, ramp('#e8794a')); p.rect(cx + x - 4, foot - y + 2, 8, 1, pack([255, 232, 196])); }
  const glow = pose === 'move' ? EYE : ANGER;
  for (const x of [cx - 3, cx + 13]) {
    p.ball(x, foot - 34, 6, 5.4, [INK, bark[0]]);
    p.ball(x + 1, foot - 34, 2.8, pose === 'wind' ? 2 : 3.2, [glow, glow]);
    p.set(x, foot - 35, WHITE);
    p.line(x - 6, foot - 41 + (x > cx ? 3 : 0), x + 6, foot - 41 + (x > cx ? 0 : 3), bark[0]);
  }
  const mouth = pose === 'wind' ? 7 : 4;
  p.ball(cx + 5, foot - 20, 12, mouth, [INK, pack([64, 24, 40])]);
  for (let x = -8; x <= 8; x += 4) p.poly([[cx + 5 + x - 2, foot - 20 - mouth + 1], [cx + 5 + x + 2, foot - 20 - mouth + 1], [cx + 5 + x, foot - 18]], ramp('#efe0bc'));
  arm(1);
  return p.outline();
}

function beetle(shell: Ramp, pose: Pose, t: number): Pix {
  const p = new Pix(88, 62);
  const foot = 56;
  const legs = ramp('#4a3b52');
  const down = pose === 'move' ? 0 : 5;
  const run = pose === 'act' ? 1.8 : 1;
  for (const [i, x] of [18, 30, 44].entries()) {
    const s = Math.sin(t + i * 2.1) * 5 * run;
    p.limb(x + 4, foot - 14, x - 4 + s, foot - 9, 2.6, 2, legs);
    p.limb(x - 4 + s, foot - 9, x - 1 + s, foot - 1, 2, 1.2, legs);
  }
  // Head and horn come first so the shell overlaps them.
  const hx = 61;
  const hy = foot - 18 + down;
  p.ball(hx, hy, 9.5, 8.5, shell, { lift: -0.14 });
  const horn = ramp('#eadcb8');
  const tip = pose === 'move' ? [80, hy - 26] : [86, hy - 7];
  p.limb(hx + 6, hy - 3, hx + 13, hy - (pose === 'move' ? 9 : 4), 4.4, 3.4, horn);
  p.limb(hx + 13, hy - (pose === 'move' ? 9 : 4), tip[0], tip[1], 3.4, 0.8, horn);
  p.limb(hx + 5, hy + 5, hx + 12, hy + 8, 2, 1, legs);
  p.ball(hx + 3, hy - 2, 2.8, 3, pose === 'move' ? [EYE, EYE] : [ANGER, ANGER]);
  p.set(hx + 2, hy - 3, WHITE);
  p.set(hx + 4, hy - 1, INK);
  p.ball(33, foot - 23, 26, 19, shell, { keep: (_, y) => y < foot - 9, dither: 0.7 });
  // Wing line, spots and gloss.
  for (let x = 9; x < 58; x++) {
    const y = foot - 27 - Math.sin(((x - 9) / 49) * Math.PI) * 5;
    p.set(x, y, shell[0]);
    p.set(x, y + 1, shell[5]);
  }
  for (const [x, y, r] of [[22, 34, 3.4], [36, 36, 3], [28, 20, 3], [44, 21, 3.4], [14, 23, 2.4]]) p.ball(x, foot - y, r, r * 0.85, [shell[0], shell[1]]);
  p.ball(24, foot - 37, 7, 1.8, [WHITE, shell[5]]);
  p.rect(8, foot - 11, 50, 2, shell[1]);
  p.ball(52, foot - 22, 6.5, 12, shell, { lift: 0.05 });
  return p.outline();
}

/** A crate that is not a crate. */
function box(wood: Ramp, pose: Pose, t: number): Pix {
  const p = new Pix(74, 74);
  const foot = 69;
  const cx = 37;
  const gape = pose === 'act' ? 17 : pose === 'wind' ? 12 : 4 + Math.abs(Math.sin(t)) * 4;
  const grain = (x: number, y: number) => ((x - 16) % 9 === 0 ? -0.26 : 0) + (hash(x >> 1, y, 5) - 0.5) * 0.14;
  for (const s of [-1, 1]) for (const d of [8, 16]) { const l = Math.sin(t + d) * 3 * s; p.limb(cx + s * d, foot - 10, cx + s * (d + 7), foot - 7 + l * 0.3, 2.4, 1.8, wood); p.limb(cx + s * (d + 7), foot - 7 + l * 0.3, cx + s * (d + 7) + l, foot, 1.8, 1, wood); }
  p.ball(cx, foot - 30 - gape / 2, 19, 7 + gape / 2, [INK, pack([96, 20, 50])]);
  for (let y = foot - 28; y < foot - 5; y++) for (let x = cx - 21; x <= cx + 21; x++) p.tone(x, y, wood, 0.7 - (x - cx + 21) * 0.006 - (y - foot + 28) * 0.008 + grain(x, y));
  p.rect(cx - 21, foot - 28, 43, 3, wood[4]);
  p.rect(cx - 21, foot - 8, 43, 3, wood[1]);
  const top = foot - 32 - gape;
  p.poly([[cx - 22, top], [cx - 19, top - 13], [cx + 19, top - 13], [cx + 22, top]], wood, (x, y) => 0.92 - (y - top + 13) * 0.02 + grain(x, y));
  p.rect(cx - 22, top - 1, 45, 3, wood[2]);
  const ivory = ramp('#fff0d0');
  for (let x = -16; x <= 16; x += 8) { p.poly([[cx + x - 4, top + 2], [cx + x + 4, top + 2], [cx + x, top + 10]], ivory); p.poly([[cx + x - 4, foot - 27], [cx + x + 4, foot - 27], [cx + x, foot - 35]], ivory); }
  p.limb(cx + 2, foot - 31, cx + 18, foot - 22 + Math.sin(t) * 2, 5, 3, ramp('#e8588c'));
  for (const x of [-7, 9]) { p.ball(cx + x, top - 6, 5, 4.4, [INK, INK]); p.ball(cx + x, top - 6, 2.8, pose === 'wind' ? 1.6 : 3, pose === 'move' ? [EYE, EYE] : [ANGER, ANGER]); }
  return p.outline();
}

function crab(shell: Ramp, pose: Pose, t: number): Pix {
  const p = new Pix(104, 72);
  const foot = 66;
  const cx = 52;
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const l = Math.sin(t + i * 2 + (s > 0 ? 1.5 : 0)) * 4; p.limb(cx + s * (12 + i * 5), foot - 16, cx + s * (25 + i * 6), foot - 19 + i * 2, 3, 2.2, shell); p.limb(cx + s * (25 + i * 6), foot - 19 + i * 2, cx + s * (28 + i * 6) + l, foot - 1, 2.2, 0.8, shell); }
  p.ball(cx, foot - 19, 28, 16, shell, { bump: (x, y) => (hash(x >> 2, y >> 2, 4) < 0.14 ? 0.24 : 0) });
  p.ball(cx, foot - 10, 22, 6, ramp('#ffe8c8'), { lift: -0.12 });
  for (const s of [-1, 1]) {
    const [hx, hy] = pose === 'wind' ? [cx + s * 33, foot - 50] : pose === 'act' ? [cx + s * 24, foot - 24] : [cx + s * 37, foot - 32 + Math.sin(t + s) * 2];
    p.limb(cx + s * 22, foot - 22, hx, hy + 6, 4.4, 4, shell);
    p.ball(hx, hy, 11, 10, shell);
    p.poly([[hx - s * 2, hy - 14], [hx + s * 3, hy - 1], [hx - s * 7, hy - 10]], [INK, INK]);
    p.poly([[hx - s * 9, hy - 6], [hx - s * 6, hy - 17], [hx - s * 1, hy - 8]], shell);
    p.limb(cx + s * 8, foot - 30, cx + s * 9, foot - 41, 2, 1.8, shell);
    p.ball(cx + s * 9, foot - 43, 4.6, 5, [WHITE, WHITE]);
    p.ball(cx + s * 9 + 1, foot - 43, 2.2, pose === 'wind' ? 1.6 : 3, pose === 'move' ? [INK, INK] : [ANGER, ANGER]);
  }
  p.rect(cx - 6, foot - 14, 13, 2, INK);
  if (pose !== 'move') for (const [x, y, r] of [[-7, -9, 3], [2, -7, 4], [9, -10, 2.6]]) p.ball(cx + x, foot + y, r, r, ramp('#d8f8ff'));
  return p.outline();
}

/** A mirror that remembers noon. */
function prism(light: Ramp, frame: Ramp, pose: Pose, t: number): Pix {
  const p = new Pix(76, 96);
  const cx = 38;
  const cy = 38;
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + t * 0.2; const far = pose === 'wind' ? 35 : 30; p.poly([[cx + Math.cos(a - 0.17) * 21, cy + Math.sin(a - 0.17) * 21], [cx + Math.cos(a) * far, cy + Math.sin(a) * far], [cx + Math.cos(a + 0.17) * 21, cy + Math.sin(a + 0.17) * 21]], ramp('#f0b84a')); }
  p.ball(cx, cy, 22, 22, frame);
  p.poly([[cx, cy - 17], [cx + 13, cy], [cx, cy + 17], [cx - 13, cy]], light, (x, y) => (x < cx ? 0.7 : 0.46) + (y < cy ? 0.24 : 0) + (pose === 'wind' ? 0.2 : 0));
  p.line(cx, cy - 17, cx, cy + 17, light[5]);
  p.line(cx - 13, cy, cx + 13, cy, light[5]);
  p.ball(cx, cy, 4.6, pose === 'wind' ? 3 : 6, pose === 'move' ? [INK, INK] : [ANGER, WHITE]);
  for (const [x, y, r] of [[-9, 66, 5], [7, 70, 4], [0, 78, 3]]) { const dy = Math.sin(t + x) * 2; p.poly([[cx + x - r, y + dy], [cx + x, y - r * 1.6 + dy], [cx + x + r, y + dy], [cx + x, y + r * 1.6 + dy]], light); }
  return p.outline(0.7);
}

function moth(fur: Ramp, light: Ramp, pose: Pose, t: number): Pix {
  const p = new Pix(112, 88);
  const cx = 56;
  const cy = 38;
  const flap = pose === 'wind' ? 0.34 : pose === 'act' ? 1.05 : 0.72 + Math.sin(t) * 0.3;
  for (const s of [-1, 1]) {
    p.poly([[cx + s * 5, cy + 4], [cx + s * 30 * flap, cy + 12], [cx + s * 34 * flap, cy + 31], [cx + s * 18 * flap, cy + 34], [cx + s * 4, cy + 14]], fur);
    p.poly([[cx + s * 5, cy - 4], [cx + s * 30 * flap, cy - 32], [cx + s * 51 * flap, cy - 28], [cx + s * 46 * flap, cy + 4], [cx + s * 20 * flap, cy + 13], [cx + s * 5, cy + 7]], fur, (x, y) => 0.8 - Math.abs(x - cx) * 0.006 + (Math.floor(Math.hypot(x - cx, y - cy) / 6) % 2 ? 0.1 : -0.06));
    p.ball(cx + s * 33 * flap, cy - 12, 8 * flap + 1, 8, light);
    p.ball(cx + s * 33 * flap, cy - 12, 5 * flap, 7, [INK, INK], { keep: (x) => (x - cx - s * 33 * flap) * s > -1 });
    p.limb(cx + s * 3, cy - 14, cx + s * 14, cy - 29, 1.8, 0.8, light);
    for (let i = 0; i < 4; i++) p.line(cx + s * (5 + i * 2.6), cy - 17 - i * 3.6, cx + s * (10 + i * 2.6), cy - 15 - i * 3.6, light[4]);
  }
  p.ball(cx, cy + 14, 7, 17, fur, { bump: (_, y) => (y % 6 < 2 ? -0.2 : 0) });
  p.ball(cx, cy - 1, 10, 9, light, { bump: (x, y) => (hash(x, y >> 1, 4) - 0.5) * 0.3 });
  p.ball(cx, cy - 11, 7.6, 7, fur);
  for (const s of [-1, 1]) p.ball(cx + s * 4.4, cy - 11, 3, pose === 'wind' ? 2 : 3.6, pose === 'move' ? [INK, INK] : [ANGER, ANGER]);
  return p.outline(0.7);
}

function imp(skin: Ramp, flame: Ramp, pose: Pose, t: number): Pix {
  const p = new Pix(64, 74);
  const foot = 69;
  const cx = 32;
  const hop = Math.abs(Math.sin(t)) * 3;
  p.limb(cx - 6, foot - 18 - hop, cx - 21, foot - 12 - hop, 2.4, 1.6, skin);
  p.limb(cx - 21, foot - 12 - hop, cx - 25, foot - 25 - hop, 1.6, 1.2, skin);
  p.poly([[cx - 30, foot - 24 - hop], [cx - 25, foot - 36 - hop], [cx - 20, foot - 24 - hop]], flame);
  for (const s of [-1, 1]) p.limb(cx + s * 5, foot - 14 - hop, cx + s * 8 + Math.sin(t) * 4 * s, foot - 1, 3.6, 2.6, skin);
  p.ball(cx, foot - 21 - hop, 10, 11, skin);
  p.ball(cx + 2, foot - 19 - hop, 6, 7, flame, { lift: -0.1 });
  for (const s of [-1, 1]) {
    const [hx, hy] = pose === 'wind' ? [cx + s * 9, foot - 58] : pose === 'act' ? [cx + 19, foot - 30 + s * 6] : [cx + s * 15, foot - 21 + s * Math.sin(t) * 3];
    p.limb(cx + s * 8, foot - 27 - hop, hx, hy, 3, 2.4, skin);
  }
  const hy = foot - 40 - hop;
  p.ball(cx + 1, hy, 14, 12, skin);
  for (const s of [-1, 1]) { p.limb(cx + 1 + s * 9, hy - 7, cx + 1 + s * 16, hy - 19, 3.4, 0.8, ramp('#f0dcb8')); p.poly([[cx + 1 + s * 12, hy - 3], [cx + 1 + s * 24, hy - 8], [cx + 1 + s * 13, hy + 5]], skin); }
  for (let i = -2; i <= 2; i++) p.poly([[cx + i * 4 - 3, hy - 9], [cx + i * 4 + Math.sin(t + i) * 2, hy - 20 + Math.abs(i) * 3], [cx + i * 4 + 3, hy - 9]], flame);
  for (const x of [-4, 7]) p.poly([[cx + x - 4, hy - 4], [cx + x + 4, hy - 1], [cx + x + 3, hy + 3], [cx + x - 3, hy + 2]], pose === 'move' ? [flame[4], flame[5]] : [WHITE, WHITE]);
  p.ball(cx + 2, hy + 6, 7, 3, [INK, INK]);
  for (let x = -3; x <= 6; x += 3) p.rect(cx + x, hy + 4, 2, 2, WHITE);
  if (pose === 'wind') { p.ball(cx, foot - 61, 8, 8, ramp('#ff7a30')); p.ball(cx, foot - 61, 4, 4, ramp('#fff0a0')); }
  return p.outline();
}

/** A tin soldier with a key in its back. */
function soldier(metal: Ramp, coat: Ramp, glow: Ramp, pose: Pose, t: number): Pix {
  const p = new Pix(84, 90);
  const foot = 85;
  const cx = 42;
  const lean = pose === 'act' ? 7 : pose === 'wind' ? -3 : 0;
  // The key turns all the time, and faster before it runs.
  const turn = Math.abs(Math.cos(t * (pose === 'wind' ? 3 : 1))) * 9 + 2;
  p.limb(cx - 12, foot - 36, cx - 22, foot - 37, 2.4, 2.4, glow);
  for (const s of [-1, 1]) p.ball(cx - 25, foot - 37 + s * turn * 0.7, 4, turn * 0.6 + 1.6, glow, { keep: (x, y) => Math.hypot(x - cx + 25, y - foot + 37 - s * turn * 0.7) > 1.6 });
  for (const s of [-1, 1]) { const k = pose === 'move' ? Math.sin(t) * 5 * s : s * 4; p.limb(cx + s * 6, foot - 20, cx + s * 7 + k, foot - 5, 4.4, 4, metal); p.ball(cx + s * 7 + k + 2, foot - 3, 7, 3.6, [INK, INK, metal[1]]); }
  p.poly([[cx - 15 + lean, foot - 48], [cx + 15 + lean, foot - 48], [cx + 13, foot - 17], [cx - 13, foot - 17]], coat, (x) => 0.78 - (x - cx + 15) * 0.014);
  p.rect(cx - 13, foot - 24, 27, 4, [INK, metal[0]][0]);
  p.ball(cx, foot - 22, 3.4, 3, glow);
  p.ball(cx + 2 + lean * 0.5, foot - 36, 7, 7, metal);
  p.ball(cx + 2 + lean * 0.5, foot - 36, 5, 5, ramp('#fff6e0', 0.5));
  const a = pose === 'move' ? t : -Math.PI / 2;
  p.line(cx + 2 + lean * 0.5, foot - 36, cx + 2 + lean * 0.5 + Math.cos(a) * 4, foot - 36 + Math.sin(a) * 4, INK);
  for (const s of [-1, 1]) {
    const [hx, hy] = pose === 'act' ? [cx + 27, foot - 38 + s * 5] : pose === 'wind' ? [cx + s * 20, foot - 55] : [cx + s * 20, foot - 27 + Math.sin(t) * s * 5];
    p.ball(cx + s * 15 + lean, foot - 45, 5.4, 5, glow);
    p.limb(cx + s * 16 + lean, foot - 43, hx, hy, 3.6, 3.4, metal);
    p.ball(hx, hy, 4.4, 4.4, metal);
  }
  const hx = cx + 1 + lean;
  p.ball(hx, foot - 57, 11, 10, metal);
  for (const x of [-3, 6]) { p.ball(hx + x, foot - 58, 3.4, 3.6, [INK, INK]); p.ball(hx + x, foot - 58, 2, 2.2, pose === 'move' ? [glow[4], glow[5]] : [ANGER, ANGER]); }
  for (let i = 0; i < 4; i++) p.rect(hx - 4 + i * 4, foot - 51, 2, 3, INK);
  // A cogwheel for a hat.
  for (let i = -3; i <= 3; i++) p.rect(hx + i * 5 - 1, foot - 74 + Math.abs(i), 4, 5, glow[i % 2 ? 2 : 3]);
  p.poly([[hx - 15, foot - 70], [hx + 15, foot - 70], [hx + 12, foot - 64], [hx - 12, foot - 64]], glow);
  return p.outline();
}

/** The sign of a shop nobody has ever seen open. */
function board(frame: Ramp, tube: Ramp, other: Ramp, pose: Pose, t: number): Pix {
  const p = new Pix(92, 108);
  const cx = 46;
  const top = 14;
  const sway = Math.sin(t) * 2;
  const lit = pose === 'wind' ? [WHITE, WHITE, WHITE, WHITE, WHITE, WHITE] : pose === 'act' ? tube : Math.sin(t * 2) > -0.8 ? tube : frame;
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) p.ball(cx + s * 13 + sway * 0.3, top - 8 + i * 4, 1.8, 2.4, frame);
  p.poly([[cx - 25 + sway, top], [cx + 25 + sway, top], [cx + 25 - sway, top + 66], [cx - 25 - sway, top + 66]], frame, (x) => 0.74 - (x - cx + 25) * 0.008);
  p.poly([[cx - 20 + sway, top + 5], [cx + 20 + sway, top + 5], [cx + 20 - sway, top + 61], [cx - 20 - sway, top + 61]], [pack([26, 20, 44]), pack([34, 28, 56])]);
  // Two eyes and a mouth, in glass tubes.
  for (const s of [-1, 1]) { const [x, y] = [cx + s * 9, top + 21]; for (let a = 0; a < 6.3; a += 0.12) p.rect(x + Math.cos(a) * 6, y + Math.sin(a) * (pose === 'wind' ? 2.4 : 6), 2, 2, lit[4]); p.ball(x + 1, y, 2, pose === 'wind' ? 1 : 2.4, [lit[5], lit[5]]); }
  for (let i = -11; i <= 11; i++) p.rect(cx + i, top + 40 + (pose === 'act' ? Math.abs(i % 6) - 3 : Math.cos(i * 0.2) * 5), 1, 2, other[4]);
  for (const [x, y, w] of [[-13, 51, 9], [-1, 51, 5], [7, 51, 7], [-9, 56, 19]]) p.rect(cx + x, top + y, w, 1.6, other[i4(x)]);
  // Bulbs run around its edge.
  for (let i = 0; i < 26; i++) { const k = i / 26; const [x, y] = k < 0.25 ? [-22 + k * 176, 2] : k < 0.5 ? [22, 2 + (k - 0.25) * 248] : k < 0.75 ? [22 - (k - 0.5) * 176, 64] : [-22, 64 - (k - 0.75) * 248]; p.ball(cx + x, top + y, 1.7, 1.7, (i + Math.floor(t * 1.3)) % 3 ? other : [WHITE, WHITE]); }
  for (let i = 0; i < 4; i++) { let [x, y] = [cx - 12 + i * 8, top + 66]; for (let k = 0; k < 5; k++) { const [nx, ny] = [cx - 12 + i * 8 + Math.sin(t + k + i) * 3, top + 70 + k * 4]; p.limb(x, y, nx, ny, 1.2, 1, i % 2 ? frame : tube); [x, y] = [nx, ny]; } }
  return p.outline();
}
const i4 = (n: number) => 3 + (Math.abs(n) % 2);

/** Flat as a kite, with a sky full of stars on its back. */
function ray(skin: Ramp, star: Ramp, pose: Pose, t: number): Pix {
  const p = new Pix(120, 86);
  const [cx, cy] = [62, 36];
  const flap = pose === 'act' ? -4 : pose === 'wind' ? -15 : Math.sin(t) * 10;
  for (let k = 0, x = cx - 22, y = cy + 4; k < 9; k++) { const [nx, ny] = [cx - 22 - k * 4.4, cy + 4 + Math.sin(t + k * 0.6) * k * 0.7]; p.limb(x, y, nx, ny, 3 - k * 0.24, 2.6 - k * 0.24, skin); [x, y] = [nx, ny]; }
  const speck = (x: number, y: number) => (hash(x >> 1, y >> 1, 21) > 0.955 ? 0.8 : 0);
  p.poly([[cx + 22, cy - 2], [cx + 2, cy - 12], [cx - 24, cy - 26 + flap], [cx - 14, cy - 2]], skin, (x, y) => 0.56 + speck(x, y));
  p.poly([[cx + 22, cy + 4], [cx + 6, cy + 14], [cx - 16, cy + 36 - flap], [cx - 20, cy + 6]], skin, (x, y) => 0.72 + speck(x, y));
  p.ball(cx, cy + 1, 27, 12, skin, { bump: speck });
  p.ball(cx + 4, cy + 7, 18, 5, star, { lift: -0.1 });
  for (const s of [-1, 1]) p.limb(cx + 22, cy + 1 + s * 5, cx + 33, cy + 1 + s * 8, 3, 1.6, skin);
  p.ball(cx + 17, cy - 3, 4, 4, [WHITE, WHITE]);
  p.ball(cx + 18, cy - 3, 2.4, 2.8, pose === 'move' ? [INK, INK] : [ANGER, ANGER]);
  for (const [x, y] of [[-6, -4], [4, -6], [-14, 1]]) { p.rect(cx + x - 2, cy + y, 5, 1, star[5]); p.rect(cx + x, cy + y - 2, 1, 5, star[5]); }
  return p.outline(0.8);
}

/** An eye that left its owner. */
function gaze(iris: Ramp, lid: Ramp, pose: Pose, t: number): Pix {
  const p = new Pix(80, 96);
  const cx = 40;
  const cy = 36;
  for (let i = 0; i < 6; i++) { let [px, py] = [cx - 15 + i * 6, cy + 14]; for (let k = 1; k <= 8; k++) { const x = cx - 15 + i * 6 + Math.sin(t + k * 0.7 + i * 1.4) * k * 0.7; const y = cy + 14 + k * (4 + (i % 2)); p.limb(px, py, x, y, 3.4 - k * 0.32, 3 - k * 0.32, lid); [px, py] = [x, y]; } }
  p.ball(cx, cy, 25, 24, ramp('#f0e4f0'));
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3; p.line(cx + Math.cos(a) * 23, cy + Math.sin(a) * 22, cx + Math.cos(a + 0.2) * 15, cy + Math.sin(a + 0.2) * 14, pack([210, 80, 110])); }
  p.ball(cx + 3, cy + 1, 13, 13, iris);
  p.ball(cx + 3, cy + 1, pose === 'wind' ? 2.4 : 5, pose === 'act' ? 11 : 9, [INK, INK]);
  p.ball(cx - 2, cy - 5, 3, 3, [WHITE, WHITE]);
  const shut = pose === 'wind' ? cy + 3 : pose === 'act' ? cy - 19 : cy - 9;
  p.ball(cx, cy - 1, 27, 26, lid, { keep: (x, y) => y < shut - Math.abs(x - cx) * 0.12 || y > cy + 17 });
  for (let i = -3; i <= 3; i++) p.limb(cx + i * 7, cy - 22 + Math.abs(i) * 3, cx + i * 11, cy - 32 + Math.abs(i) * 4, 1.8, 0.7, lid);
  return p.outline();
}

/** A statue that stamps. */
function statue(stone: Ramp, moss: Ramp, glow: Ramp, pose: Pose, t: number): Pix {
  const p = new Pix(92, 100);
  const foot = 95;
  const cx = 46;
  const step = Math.sin(t);
  const pitted = (x: number, y: number) => (hash(x >> 1, y >> 1, 12) - 0.5) * 0.24;
  for (const s of [-1, 1]) {
    const lift = pose === 'wind' && s > 0 ? 12 : Math.max(0, step * s) * 4;
    p.limb(cx + s * 11, foot - 26, cx + s * 13, foot - 8 - lift, 8, 9, stone, pitted);
    p.rect(cx + s * 13 - 11, foot - 8 - lift, 22, 8, stone[2]);
    p.rect(cx + s * 13 - 11, foot - 8 - lift, 22, 2, stone[4]);
  }
  p.poly([[cx - 22, foot - 62], [cx + 22, foot - 62], [cx + 17, foot - 22], [cx - 17, foot - 22]], stone, (x, y) => 0.74 - (x - cx + 22) * 0.008 - (y - foot + 62) * 0.005 + pitted(x, y));
  p.ball(cx + 1, foot - 44, 8, 8, [INK, stone[0]]);
  p.ball(cx + 1, foot - 44, 5, 5, pose === 'move' ? glow : [ANGER, WHITE]);
  for (const s of [-1, 1]) {
    const hy = pose === 'wind' ? foot - 82 : pose === 'act' ? foot - 20 : foot - 34 + step * s * 3;
    p.ball(cx + s * 25, foot - 58, 11, 10, stone, { bump: pitted });
    p.limb(cx + s * 28, foot - 56, cx + s * 33, hy, 6, 7, stone, pitted);
    p.ball(cx + s * 33, hy, 9, 9, stone, { bump: pitted });
    p.ball(cx + s * 25, foot - 67, 8, 3, moss);
  }
  p.poly([[cx - 13, foot - 84], [cx + 14, foot - 84], [cx + 16, foot - 62], [cx - 14, foot - 62]], stone, (x, y) => 0.86 - (x - cx + 14) * 0.012 - (y - foot + 84) * 0.01 + pitted(x, y));
  p.rect(cx - 9, foot - 77, 22, 6, INK);
  for (const x of [-4, 7]) p.rect(cx + x, foot - 76, 5, 4, pose === 'move' ? glow[4] : ANGER);
  p.rect(cx - 2, foot - 67, 9, 1, INK);
  p.ball(cx - 4, foot - 85, 10, 3.4, moss);
  return p.outline();
}

/** A cloak with nobody inside it, and two knives. */
function cloak(cloth: Ramp, glow: Ramp, pose: Pose, t: number): Pix {
  const p = new Pix(80, 78);
  const foot = 72;
  const lean = pose === 'act' ? 12 : pose === 'wind' ? -6 : Math.sin(t) * 2;
  const cx = 38;
  for (let i = -4; i <= 4; i++) {
    const drag = pose === 'act' ? -14 : Math.sin(t + i) * 3;
    p.limb(cx + i * 3, foot - 30, cx + i * 4.4 + drag, foot - 2 - (i % 2 ? 5 : 0), 6, 1.6, cloth);
  }
  p.ball(cx + lean * 0.5, foot - 32, 15, 17, cloth);
  p.poly([[cx + lean - 15, foot - 36], [cx + lean - 9, foot - 60], [cx + lean + 3, foot - 67], [cx + lean + 15, foot - 54], [cx + lean + 15, foot - 36]], cloth);
  p.ball(cx + lean + 4, foot - 47, 9, 10, [INK, INK]);
  const eye = pose === 'move' ? glow[4] : ANGER;
  p.rect(cx + lean + 1, foot - 49, 4, pose === 'wind' ? 2 : 4, eye);
  p.rect(cx + lean + 8, foot - 49, 4, pose === 'wind' ? 2 : 4, eye);
  p.ball(cx + lean * 0.7, foot - 34, 12, 4, ramp('#b8443a'));
  p.limb(cx + lean * 0.7 - 8, foot - 33, cx - 22 + Math.sin(t) * 3 - (pose === 'act' ? 8 : 0), foot - 38, 3.4, 1, ramp('#b8443a'));
  for (const s of [-1, 1]) {
    const [hx, hy, a] = pose === 'act' ? [cx + 26, foot - 32 + s * 7, 0] : pose === 'wind' ? [cx - 4 + s * 16, foot - 30, 2.6] : [cx + s * 17, foot - 22, s > 0 ? 0.6 : 2.5];
    p.ball(hx, hy, 4, 4, cloth);
    p.limb(hx, hy, hx + Math.cos(a) * 17, hy + Math.sin(a) * 17, 2.6, 0.7, ramp('#d6e2f0'));
  }
  return p.outline();
}

function wisp(flame: Ramp, pose: Pose, t: number): Pix {
  const p = new Pix(52, 70);
  const cx = 26;
  const cy = 32;
  const big = pose === 'wind' ? 2.5 : 0;
  // Tail of smoke, waving.
  for (let i = 0; i < 26; i++) {
    const k = i / 25;
    p.ball(cx + Math.sin(t + k * 5) * (2 + k * 5), cy + 8 + k * 26, 10 * (1 - k) + 0.8, 5 * (1 - k) + 1, flame, { lift: -0.16 - k * 0.2 });
  }
  p.ball(cx, cy, 14 + big, 14 + big, flame, { lift: 0.04, dither: 1 });
  for (let i = 0; i < 5; i++) {
    const x = cx - 10 + i * 5;
    p.limb(x, cy - 8, x + Math.sin(t + i) * 3, cy - 18 - (i % 2 ? 6 : 1) - big * 2 - Math.sin(t + i * 2) * 2, 4, 0.8, flame);
  }
  p.ball(cx + 1, cy + 1, 9 + big, 9 + big, [flame[4], flame[5], WHITE]);
  // A mask of old wood gives the light a face.
  const mask = ramp('#5b4468');
  p.poly([[cx - 7, cy - 7], [cx + 10, cy - 7], [cx + 12, cy + 1], [cx + 5, cy + 11], [cx - 3, cy + 9], [cx - 9, cy + 1]], mask);
  const eye = pose === 'move' ? flame[5] : ANGER;
  p.poly([[cx - 5, cy - 2], [cx, cy], [cx - 1, cy + 3], [cx - 5, cy + 2]], [eye, eye]);
  p.poly([[cx + 10, cy - 2], [cx + 5, cy], [cx + 6, cy + 3], [cx + 10, cy + 2]], [eye, eye]);
  p.line(cx + 2, cy - 7, cx + 3, cy - 2, mask[5]);
  if (pose !== 'move') p.ball(cx + 3, cy + 6, 2.4, 2, [eye, eye]);
  return p.outline(0.6);
}

/** A seed with legs. The smallest thing that bites. */
function mite(shell: Ramp, spot: Ramp, pose: Pose, t: number): Pix {
  const p = new Pix(36, 32);
  const foot = 29;
  const cy = foot - 10 - (pose === 'act' ? 3 : 0) + (pose === 'wind' ? 2 : 0);
  for (let i = 0; i < 3; i++) for (const side of [-1, 1]) {
    const step = Math.sin(t + i * 2 + (side > 0 ? Math.PI : 0)) * 2;
    p.limb(17 + side * 3, cy + 3, 17 + side * (8 + i) + step, foot - 1 - Math.max(0, step) * 0.6, 1.4, 0.8, shell);
  }
  p.ball(15, cy, 11, 8.6, shell, { bump: (x, y) => (hash(x >> 2, y >> 2, 4) < 0.16 ? 0.24 : 0) });
  p.line(7, cy - 5, 21, cy - 7, shell[5]);
  for (const [x, y, r] of [[9, -2, 2.2], [15, -5, 2], [14, 1, 1.6]]) p.ball(x, cy + y, r, r * 0.8, spot);
  p.ball(25, cy + 1, 6, 5.6, shell, { lift: 0.1 });
  p.ball(27, cy, 2.6, 2.8, [WHITE, WHITE]);
  p.ball(28, cy + 0.4, 1.4, 1.8, pose === 'move' ? [INK, INK] : [ANGER, ANGER]);
  const jaw = pose === 'wind' ? 3 : pose === 'act' ? 0.5 : 1.4;
  p.limb(29, cy + 4 - jaw * 0.4, 34, cy + 4 - jaw, 1.2, 0.6, ramp('#f0e0c0'));
  p.limb(29, cy + 5 + jaw * 0.4, 34, cy + 5 + jaw, 1.2, 0.6, ramp('#f0e0c0'));
  for (const side of [0, 3]) p.limb(24 + side, cy - 4, 25 + side * 2 + Math.sin(t + side), cy - 10, 0.8, 0.5, shell);
  return p.outline();
}

/** A walking puffball that swells until it bursts. */
function puff(skin: Ramp, spore: Ramp, pose: Pose, t: number): Pix {
  const p = new Pix(44, 46);
  const foot = 42;
  const big = pose === 'wind' ? 5 + Math.sin(t * 2) * 1.5 : Math.sin(t) * 0.8;
  const cy = foot - 14 - big * 0.7;
  for (const side of [-1, 1]) p.limb(22 + side * 5, foot - 6, 22 + side * 6 + Math.sin(t) * side * 1.6, foot - 1, 3, 2.6, ramp('#e8d8c0'));
  p.ball(22, cy, 13 + big, 12 + big, skin, { bump: (x, y) => (hash(x >> 1, y >> 1, 8) - 0.5) * 0.2, dither: 0.9 });
  for (const [a, d, r] of [[-2.4, 0.66, 2.6], [-1.3, 0.72, 3], [-0.4, 0.74, 2.2], [2.6, 0.6, 2.4], [-1.9, 0.2, 2]]) {
    const [x, y] = [22 + Math.cos(a) * (13 + big) * d, cy + Math.sin(a) * (12 + big) * d];
    p.ball(x, y, r, r * 0.8, pose === 'wind' ? ramp('#fff0a0') : spore);
    p.set(x, y, INK);
  }
  p.ball(22, cy - 12 - big, 4, 2.4, spore);
  p.ball(22, cy - 12 - big, 2, 1.2, [INK, INK]);
  for (let i = 0; i < 4; i++) p.set(18 + i * 3 + Math.sin(t + i) * 2, cy - 16 - big - ((i * 3 + t) % 5), spore[5]);
  for (const x of [21, 30]) {
    p.ball(x, cy + 1, 2.4, pose === 'wind' ? 1.2 : 3, [INK, INK]);
    if (pose !== 'wind') p.rect(x - 1, cy - 1, 1, 2, WHITE);
  }
  if (pose === 'wind') p.ball(26, cy + 7, 3, 3, [INK, INK]);
  else p.line(24, cy + 6, 28, cy + 6, INK);
  for (const x of [17, 34]) p.rect(x, cy + 4, 3, 1, skin[5]);
  return p.outline();
}

/** Big ears, leathery wings. */
function bat(skin: Ramp, glow: Ramp, pose: Pose, t: number): Pix {
  const p = new Pix(60, 46);
  const cy = 24;
  const flap = pose === 'act' ? 0.75 : pose === 'wind' ? -1 : Math.sin(t);
  for (const side of [-1, 1]) {
    const [ex, ey] = [30 + side * (pose === 'act' ? 21 : 26), cy - flap * 13];
    const mid: [number, number] = [30 + side * 14, cy - 5 - flap * 9];
    p.poly([[30, cy - 3], mid, [ex, ey], [30 + side * 21, cy + 6 - flap * 4], [30 + side * 16, cy + 3 - flap * 2], [30 + side * 11, cy + 9], [30 + side * 6, cy + 5]], skin, (x, y) => 0.44 - Math.abs(x - 30) * 0.006 + (y < cy - 4 ? 0.14 : 0));
    p.limb(30 + side * 3, cy - 2, mid[0], mid[1], 1.8, 1.4, skin);
    p.limb(mid[0], mid[1], ex, ey, 1.4, 0.8, skin);
    p.line(mid[0], mid[1], 30 + side * 16, cy + 3 - flap * 2, skin[4]);
  }
  p.ball(30, cy + 1, 7.6, 8.4, skin, { bump: (x, y) => (hash(x, y >> 1, 3) - 0.5) * 0.26, lift: 0.1 });
  for (const side of [-1, 1]) { p.poly([[30 + side * 2, cy - 5], [30 + side * 8, cy - 16], [30 + side * 8, cy - 2]], skin); p.line(30 + side * 6, cy - 11, 30 + side * 6, cy - 5, glow[2]); }
  const eye = pose === 'move' ? glow[5] : ANGER;
  p.rect(29, cy - 2, 3, 3, eye);
  p.rect(34, cy - 2, 3, 3, eye);
  p.set(31, cy, INK);
  p.set(36, cy, INK);
  p.rect(30, cy + 4, 7, pose === 'act' ? 4 : 1, INK);
  p.rect(31, cy + 4, 1, 3, WHITE);
  p.rect(35, cy + 4, 1, 3, WHITE);
  return p.outline();
}

/** A pale hare with a sack that is much too full. */
function thief(glow: Ramp, pose: Pose, t: number): Pix {
  const p = new Pix(64, 66);
  const foot = 61;
  const fur = ramp('#e6e4f4');
  const run = pose === 'act';
  const hop = run ? Math.abs(Math.sin(t)) * 5 : 0;
  const kick = run ? Math.cos(t) * 7 : 0;
  // The sack, with things poking out.
  p.ball(20, foot - 24 - hop, 14, 15, ramp('#a87a52'), { bump: (x) => (x % 6 === 0 ? -0.18 : 0) });
  p.ball(14, foot - 38 - hop, 4, 4, ramp('#ffd24a'));
  p.poly([[20, foot - 36 - hop], [23, foot - 49 - hop], [27, foot - 36 - hop]], glow);
  p.limb(26, foot - 36 - hop, 36, foot - 27 - hop, 1.4, 1.4, ramp('#e8d2a0'));
  p.limb(32, foot - 10 - hop, 30 - kick, foot - 2, 5, 3, fur);
  p.limb(38, foot - 10 - hop, 41 + kick, foot - 2, 4.4, 3, fur);
  p.ball(35, foot - 17 - hop, 10, 11, fur);
  p.poly([[27, foot - 22 - hop], [44, foot - 24 - hop], [45, foot - 14 - hop], [28, foot - 11 - hop]], ramp('#5a5ca8'));
  p.ball(28, foot - 10 - hop, 4, 3.6, [WHITE, fur[4]]);
  const back = run ? -10 : 0;
  for (const d of [0, 6]) { p.limb(41 + d, foot - 38 - hop, 38 + d + back + Math.sin(t + d) * 1.4, foot - 55 - hop - (run ? -6 : 0), 3, 2, fur); p.limb(41 + d, foot - 40 - hop, 39 + d + back * 0.8, foot - 50 - hop - (run ? -5 : 0), 1.2, 0.8, ramp('#f0a8c0')); }
  p.ball(45, foot - 32 - hop, 9.6, 8.6, fur);
  // A mask, of course.
  p.rect(41, foot - 36 - hop, 14, 5, ramp('#3c3a6a')[2]);
  for (const x of [45, 51]) { p.rect(x, foot - 35 - hop, 2, 3, WHITE); p.set(x + 1, foot - 34 - hop, INK); }
  p.rect(54, foot - 30 - hop, 2, 2, ramp('#f0a8c0')[3]);
  p.line(50, foot - 27 - hop, 53, foot - 27 - hop, INK);
  p.limb(40, foot - 20 - hop, 33, foot - 30 - hop, 2.6, 2.4, fur);
  if (pose === 'wind') for (const [x, y] of [[57, 44], [60, 38]]) p.rect(x, foot - y, 2, 3, pack([150, 220, 255]));
  return p.outline();
}

/** A lump of bark full of holes, with something moving inside. */
function nest(bark: Ramp, brood: Ramp, pose: Pose, t: number): Pix {
  const p = new Pix(72, 72);
  const foot = 66;
  const beat = Math.sin(t) * 1.4 + (pose === 'wind' ? 3 : 0);
  for (const [x0, x1] of [[20, 4], [52, 68], [30, 20], [44, 54]]) p.limb(x0, foot - 10, x1, foot - 1, 5, 2, bark);
  p.ball(36, foot - 24, 25 + beat, 25 + beat, bark, { bump: (x, y) => (hash(x >> 1, y >> 3, 6) - 0.5) * 0.34 - (y % 9 === 0 ? 0.14 : 0), keep: (_, y) => y <= foot });
  for (const [x, y, r] of [[24, -30, 5.6], [44, -34, 6.6], [35, -17, 7.4], [52, -18, 4.6], [18, -14, 4]]) {
    p.ball(x, foot + y, r + 1.4, r + 0.6, bark, { lift: 0.24 });
    p.ball(x, foot + y, r, r - 1, [INK, INK]);
    p.ball(x, foot + y + 1, r * 0.56, r * 0.5, pose === 'wind' ? ramp('#fff0a0', 0.6) : brood);
    p.set(x - 1, foot + y, WHITE);
  }
  for (const [x0, y0, x1, y1] of [[14, -40, 4, -52], [58, -42, 68, -50], [36, -50, 34, -64]]) p.limb(x0, foot + y0, x1, foot + y1, 2.6, 0.9, bark);
  for (let i = 0; i < 5; i++) p.line(12 + i * 11, foot - 44 + (i % 2) * 8, 18 + i * 9, foot - 30 + (i % 3) * 6, pack([226, 216, 232]));
  return p.outline();
}

/** A squat stone oven with a mouth, chained to the ground. */
function furnace(pose: Pose, t: number): Pix {
  const p = new Pix(120, 132);
  const foot = 125;
  const stone = ramp('#6a4a58');
  const iron = ramp('#8a7f98');
  const rough = (x: number, y: number) => (hash(x >> 2, y >> 2, 9) - 0.5) * 0.26 - (y % 15 === 0 || (x + ((y / 15) | 0) * 9) % 20 === 0 ? 0.2 : 0);
  p.ball(60, foot - 5, 52, 9, stone, { bump: rough });
  p.poly([[18, foot - 4], [22, foot - 66], [38, foot - 88], [82, foot - 88], [98, foot - 66], [102, foot - 4]], stone, (x, y) => 0.66 - (x - 18) * 0.0034 - (y - foot + 88) * 0.002 + rough(x, y));
  for (const [x, tall] of [[34, 30], [86, 38]]) {
    p.limb(x, foot - 82, x, foot - 84 - tall, 9, 8, stone, rough);
    p.ball(x, foot - 86 - tall, 10, 4, iron);
    p.ball(x, foot - 86 - tall, 6, 2, ramp('#ff7a30'));
    for (let i = 0; i < 3; i++) p.ball(x + Math.sin(t + i * 2) * 3, foot - 92 - tall + i * -1 + 2, 3 - i * 0.6, 3 - i * 0.6, ramp(i ? '#7a6a7a' : '#ffb04a'));
  }
  const heat = pose === 'move' ? 0 : 0.2;
  // The mouth, with fire behind iron teeth.
  p.ball(60, foot - 30, 30, 23, iron);
  p.ball(60, foot - 30, 26, 19, [INK, INK]);
  p.ball(60, foot - 25, 24, 14, ramp('#d8402a'), { lift: heat });
  for (let i = 0; i < 6; i++) {
    const x = 42 + i * 7;
    const h = 13 + Math.sin(t + i * 1.9) * 5 + heat * 30;
    p.poly([[x - 6, foot - 15], [x - 2, foot - 15 - h * 0.6], [x + 1, foot - 15 - h], [x + 5, foot - 15 - h * 0.5], [x + 6, foot - 15]], ramp('#ffa030', 0.5));
    p.poly([[x - 3, foot - 15], [x + 1, foot - 15 - h * 0.55], [x + 4, foot - 15]], ramp('#fff0a0', 0.4));
  }
  for (const x of [44, 55, 66, 77]) p.poly([[x - 5, foot - 49], [x + 4, foot - 49], [x, foot - 38]], iron);
  for (const x of [50, 61, 72]) p.poly([[x - 5, foot - 11], [x + 4, foot - 11], [x, foot - 21]], iron);
  for (const side of [-1, 1]) p.poly([[60 + side * 21, foot - 68], [60 + side * 8, foot - 61], [60 + side * 9, foot - 56], [60 + side * 19, foot - 57]], ramp(pose === 'move' ? '#ffb04a' : '#fff0a0', 0.5));
  for (const side of [-1, 1]) for (let i = 0; i < 5; i++) p.ball(60 + side * (40 + i * 3.4), foot - 44 + i * 9, 3.4, 4, iron, { lift: i % 2 ? -0.16 : 0.1 });
  return p.outline();
}
