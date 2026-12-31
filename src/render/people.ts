// The two heroes, what they wear and what they carry. Two art pixels cover one world unit.
import type { Item, WeaponKind } from '../sim/types';
import { hash } from '../sim/noise';
import { hex, INK, pack, Pix, ramp, type Ramp } from './pix';

export const HERO_SIZE = { w: 56, h: 66, foot: 60 };
export const WALK = 6;

/** Metal and trim by rarity: iron, blue steel, violet crystal, gold, old red bronze. */
const METAL = [ramp('#a9afbd'), ramp('#7fb2dc'), ramp('#a987e6'), ramp('#f2c259'), ramp('#d8604e')];
const TRIM = [ramp('#8a7f78'), ramp('#62aee6'), ramp('#b27cf0'), ramp('#ffc14a'), ramp('#ff7a62')];
const WOOD = ramp('#8b5a3c');
const LEATHER = ramp('#9a6238');
const BARK = ramp('#7d5a43');
const LEAF = ramp('#79b84a');
const STONE = ramp('#8d93a8');
const SILK = ramp('#4c4f9c');
const FEATHER = ramp('#e8ecf6');
const WHITE = pack([255, 255, 255]);

interface Face { hair: Ramp; skin: Ramp; cloth: Ramp; scarf: Ramp; eye: number; long: boolean }
const FACES: [Face, Face] = [
  { hair: ramp('#d9822f'), skin: ramp('#f3c79a', 0.8), cloth: ramp('#c9552d'), scarf: ramp('#ffb04a'), eye: pack([92, 48, 30]), long: false },
  { hair: ramp('#2f9c9a'), skin: ramp('#e3b48c', 0.8), cloth: ramp('#2f6fa6'), scarf: ramp('#4fd6c4'), eye: pack([28, 62, 92]), long: true },
];

export interface Look { head: Item | null; body: Item | null; feet?: Item | null }
export const lookKey = (l: Look) => [l.head, l.body, l.feet].map((i) => `${i?.base ?? 'x'}${i?.rarity ?? 0}`).join('');

/** Frame -1 stands still. Always faces right; the scene mirrors it. */
export function hero(id: 0 | 1, look: Look, back: boolean, frame: number): Pix {
  const p = new Pix(HERO_SIZE.w, HERO_SIZE.h);
  const f = FACES[id];
  const cx = 27;
  const foot = HERO_SIZE.foot;
  const walking = frame >= 0;
  const phase = (frame / WALK) * Math.PI * 2;
  const swing = walking ? Math.sin(phase) : 0;
  const bob = walking ? Math.round(Math.abs(Math.cos(phase)) * 1.6) : 0;
  const body = look.body?.base ?? 'tunic';
  const trim = TRIM[look.body?.rarity ?? 0];
  const feet = look.feet?.base ?? (body === 'plate' ? 'greaves' : 'boots');
  const shoe = { sandals: ramp('#c9a05c'), boots: LEATHER, greaves: STONE, feathers: ramp('#7a88b8') }[feet] ?? LEATHER;
  const cuff = TRIM[look.feet?.rarity ?? look.body?.rarity ?? 0];
  const top = foot - 26 - bob;

  // Legs, far one first.
  const leg = (side: number, s: number) => {
    const fx = cx + side * 3.2 + s * 5;
    const fy = foot - 3 - Math.max(0, s * side > 0 ? Math.abs(Math.cos(phase)) * 1 : Math.abs(s) * 2.4);
    p.limb(cx + side * 3, foot - 13 - bob, fx, fy - 1, 3.1, 2.6, body === 'plate' ? STONE : ramp('#5c4a5e'));
    p.ball(fx + 0.8, fy, 4.1, 3, shoe);
    if (feet === 'boots' || feet === 'greaves') p.limb(fx, fy - 2, fx - s, fy - 6, 3, 3.2, shoe);
    if (feet === 'sandals') { p.rect(fx - 1, fy - 2, 4, 1, f.skin[4]); p.rect(fx - 1, fy - 5, 4, 1, shoe[4]); }
    if (feet === 'greaves') { p.ball(fx + 0.5, fy - 7, 2.6, 2.4, STONE, { lift: 0.14 }); p.rect(fx + 1, fy - 5, 1, 4, STONE[5]); }
    if (feet === 'feathers') for (let i = 0; i < 3; i++) p.limb(fx - 2, fy - 2 - i, fx - 8 + i, fy - 5 - i * 2, 1.4, 0.7, FEATHER);
    p.rect(fx - 2, fy - (feet === 'boots' || feet === 'greaves' ? 7 : 3), 5, 1, cuff[3]);
  };
  leg(-1, back ? swing : -swing);
  leg(1, back ? -swing : swing);

  // The scarf tail flows out behind.
  const wave = Math.sin(phase * 2 + 1) * 1.6;
  if (!back) {
    p.limb(cx - 5, top + 3, cx - 14 - (walking ? 3 : 0), top + 9 + wave - (walking ? 3 : 0), 2.8, 1.6, f.scarf);
  }

  const arm = (side: number, s: number) => {
    const sleeve = body === 'plate' ? STONE : body === 'leather' ? LEATHER : body === 'robe' ? SILK : f.cloth;
    const hx = cx + side * 9.5 + s * 4;
    const hy = top + 14 - Math.abs(s) * 1.5;
    p.limb(cx + side * 7.5, top + 5, hx, hy, 3, 2.5, sleeve);
    p.ball(hx, hy + 2, 2.6, 2.5, body === 'plate' ? STONE : f.skin);
    p.rect(hx - 2, hy, 5, 1, trim[4]);
  };
  arm(-1, swing * 0.8);

  // Chest.
  const cloth = body === 'plate' ? STONE : body === 'bark' ? BARK : body === 'leather' ? LEATHER : body === 'robe' ? SILK : f.cloth;
  p.ball(cx, top + 9, 8.6, 9, cloth, {
    bump: body === 'bark' ? (x, y) => (hash(x, y >> 2, 3) - 0.5) * 0.35 : undefined,
    keep: (_, y) => y < foot - 10 - bob,
  });
  // Skirt of the coat, with folds.
  for (let x = -9; x <= 9; x++) {
    const fold = (x + 40 + (walking ? frame : 0)) % 4 === 0;
    const len = (body === 'robe' ? 9 + (walking ? Math.round(Math.sin(phase + x * 0.3)) : 0) : 4) + (Math.abs(x) < 3 ? 1 : 0) + (fold ? -1 : 0);
    for (let y = 0; y < len; y++) p.tone(cx + x, foot - 14 - bob + y, cloth, (fold ? 0.22 : 0.55) - x * 0.022, 0);
  }
  p.rect(cx - 8, foot - 15 - bob, 17, 2, LEATHER[1]);
  p.rect(cx - 8, foot - 15 - bob, 17, 1, LEATHER[3]);
  if (!back) {
    p.rect(cx, foot - 16 - bob, 4, 4, trim[4]);
    p.rect(cx + 1, foot - 15 - bob, 2, 2, trim[1]);
  }
  if (body === 'tunic') {
    p.line(cx + 1, top + 5, cx + 1, top + 11, cloth[1]);
    for (let i = 0; i < 3; i++) p.set(cx + 2, top + 6 + i * 2, trim[5]);
  } else if (body === 'leather') {
    for (let i = 0; i < 12; i++) { p.set(cx - 6 + i, top + 3 + i, LEATHER[5]); p.set(cx - 6 + i, top + 4 + i, LEATHER[0]); }
    p.ball(cx + 7, top + 4, 4, 3.4, LEATHER);
    p.set(cx + 7, top + 4, trim[5]);
  } else if (body === 'bark') {
    for (const [dx, dy] of [[-4, 6], [2, 5], [-1, 10], [5, 10]]) p.rect(cx + dx, top + dy, 1, 4, BARK[0]);
    for (const side of [-1, 1]) {
      p.ball(cx + side * 8, top + 3, 5, 3.5, LEAF);
      p.line(cx + side * 5, top + 3, cx + side * 11, top + 4, LEAF[1]);
    }
    p.rect(cx - 1, top + 7, 3, 3, trim[4]);
  } else if (body === 'robe') {
    p.line(cx, top + 4, cx, foot - 6 - bob, trim[4]);
    p.line(cx + 1, top + 4, cx + 1, foot - 6 - bob, SILK[1]);
    for (const [dx, dy] of [[-5, 7], [5, 5], [-3, 12], [6, 15], [-7, 18], [4, 20]]) { p.set(cx + dx, top + dy, WHITE); p.set(cx + dx - 1, top + dy, trim[4]); p.set(cx + dx + 1, top + dy, trim[4]); }
    for (const side of [-1, 1]) p.ball(cx + side * 8, top + 3, 4.6, 3, SILK, { lift: 0.1 });
  } else {
    for (let y = 0; y < 4; y++) {
      for (let x = -3; x <= 3; x++) {
        const sx = cx + x * 3 + (y % 2);
        p.set(sx, top + 6 + y * 3, STONE[1]);
        p.set(sx + 1, top + 5 + y * 3, STONE[5]);
      }
    }
    for (const side of [-1, 1]) {
      p.ball(cx + side * 9, top + 3, 5.4, 4.4, STONE);
      p.rect(cx + side * 9 - 4, top + 5, 9, 1, trim[4]);
    }
  }
  if (back) {
    // A short cape hangs from the shoulders.
    p.poly([[cx - 8, top + 1], [cx + 8, top + 1], [cx + 11, foot - 12 - bob + wave], [cx, foot - 9 - bob], [cx - 11, foot - 12 - bob - wave]], f.scarf,
      (x, y) => 0.72 - ((x - cx) % 5 === 0 ? 0.3 : 0) - (y - top) * 0.018);
  }
  arm(1, -swing * 0.8);
  p.ball(cx, top + 1, 7.4, 3, f.scarf);
  if (!back) p.rect(cx - 4, top + 2, 9, 1, f.scarf[1]);

  head(p, f, look, back, cx, top - 9);
  return p.outline();
}

function head(p: Pix, f: Face, look: Look, back: boolean, cx: number, cy: number) {
  const gear = look.head?.base ?? '';
  const trim = TRIM[look.head?.rarity ?? 0];
  if (f.long) {
    p.ball(cx - 3, cy + 4, 11, 11, f.hair, { bump: (x) => (x % 3 === 0 ? -0.14 : 0) });
  } else p.ball(cx - 1, cy, 12, 11, f.hair);
  if (!back) {
    p.ball(cx + 1, cy + 1.5, 10, 9.5, f.skin, { lift: 0.14 });
    // Eyes look towards the right.
    for (const x of [cx - 1, cx + 6]) {
      p.rect(x, cy, 3, 5, f.eye);
      p.rect(x, cy, 3, 1, INK);
      p.rect(x, cy + 1, 1, 2, WHITE);
      p.set(x + 2, cy + 4, pack([160, 110, 96]));
    }
    const blush = pack([240, 146, 118]);
    p.rect(cx - 4, cy + 6, 3, 1, blush);
    p.rect(cx + 8, cy + 6, 2, 1, blush);
    p.rect(cx + 3, cy + 7, 3, 1, pack([150, 78, 70]));
    p.set(cx + 5, cy + 4, f.skin[2]);
    p.ball(cx - 8, cy + 3, 2, 2.6, f.skin);
  }
  // Hair on top, combed in locks.
  p.ball(cx - 1, cy - 4, 11.6, 8.4, f.hair, {
    keep: (x, y) => back || y < cy - 3 + (hash(x >> 1, 1, 7) * 5 | 0) - (x > cx + 5 ? 1 : 0),
    bump: (x, y) => ((x + (y >> 1)) % 4 === 0 ? -0.2 : 0) + (y < cy - 7 && x < cx ? 0.12 : 0),
  });
  if (back) p.ball(cx - 1, cy + 1, 11.5, 10, f.hair, { bump: (x, y) => ((x + (y >> 2)) % 4 === 0 ? -0.2 : 0) });
  if (!f.long) {
    for (const [x, y, dx] of [[-9, -6, -3], [-4, -11, -2], [2, -12, 1], [8, -9, 3]]) p.limb(cx + x, cy + y + 3, cx + x + dx, cy + y - 1, 2.6, 0.8, f.hair);
  } else {
    p.limb(cx - 9, cy + 2, cx - 11, cy + 15, 3, 1.6, f.hair, (_, y) => (y % 4 === 0 ? -0.3 : 0));
    p.rect(cx - 13, cy + 12, 4, 2, f.scarf[4]);
  }

  if (gear === 'hood') {
    p.ball(cx - 1, cy - 1, 13.5, 13, ramp('#5d6b58'), { keep: (x, y) => back || (x - cx - 2) ** 2 / 86 + (y - cy - 3) ** 2 / 78 > 1 });
    p.limb(cx - 8, cy - 9, cx - 15, cy - 6, 3.5, 1, ramp('#5d6b58'));
    if (!back) for (let a = 0.2; a < Math.PI * 2; a += 0.09) p.set(cx + 2 + Math.cos(a) * 9.6, cy + 3 + Math.sin(a) * 9.2, trim[4]);
  } else if (gear === 'horn') {
    const steel = METAL[look.head!.rarity];
    p.ball(cx - 0.5, cy - 4, 12.6, 9.6, steel, { keep: (_, y) => y < cy - 1 || back });
    p.rect(cx - 12, cy - 2, 24, 2, trim[2]);
    p.rect(cx - 12, cy - 2, 24, 1, trim[5]);
    p.rect(cx, cy - 13, 2, 11, steel[5]);
    for (const side of [-1, 1]) {
      p.limb(cx + side * 10, cy - 6, cx + side * 16, cy - 11, 3.2, 2.2, ramp('#e8d6b0'));
      p.limb(cx + side * 16, cy - 11, cx + side * 15, cy - 18, 2.2, 0.8, ramp('#e8d6b0'));
    }
  } else if (gear === 'crown') {
    const petals = [ramp('#ff8fb0'), ramp('#ffe07a'), ramp('#b7a2ff'), ramp('#ffffff')];
    for (let i = 0; i < 6; i++) {
      const x = cx - 11 + i * 4.4;
      const y = cy - 5 - Math.sin((i / 5) * Math.PI) * 3;
      p.ball(x, y + 2, 2.6, 1.6, LEAF);
      p.ball(x, y, 3, 2.8, petals[(i + look.head!.rarity) % 4]);
      p.set(x, y, trim[5]);
    }
  } else if (gear === 'mask') {
    // Half a moon over the face, and a crescent above it.
    const bone = ramp('#f0ecff', 0.8);
    if (!back) {
      p.ball(cx + 2, cy - 0.5, 9.4, 6.6, bone, { keep: (_, y) => y < cy + 4 });
      for (const x of [cx - 2, cx + 5]) { p.ball(x + 1.5, cy + 0.5, 2.6, 2, [INK, INK]); p.rect(x + 1, cy, 2, 1, trim[5]); }
      p.line(cx + 2, cy - 6, cx + 2, cy + 2, trim[3]);
      for (const x of [cx - 5, cx + 9]) p.set(x, cy + 2, trim[4]);
    } else p.rect(cx - 11, cy - 1, 21, 2, trim[2]);
    for (let a = 0.35; a < Math.PI - 0.35; a += 0.06) p.ball(cx + Math.cos(a) * 9, cy - 19 + Math.sin(a) * 8, 1.7, 1.7, trim);
  } else if (gear === 'leaf') {
    p.poly([[cx - 15, cy - 3], [cx - 8, cy - 14], [cx + 4, cy - 17], [cx + 14, cy - 8], [cx + 10, cy - 5], [cx - 4, cy - 6]], LEAF,
      (x, y) => 0.8 - (y - cy + 16) * 0.035 - ((x + y) % 6 === 0 ? 0.2 : 0));
    p.line(cx - 14, cy - 4, cx + 11, cy - 10, LEAF[1]);
    p.line(cx - 14, cy - 5, cx + 11, cy - 11, LEAF[5]);
    p.set(cx + 13, cy - 9, trim[5]);
  }
  if (gear !== 'hood' && gear !== 'horn' && gear !== 'mask') {
    // The sprout that marks both heroes as seeds of the forest.
    const y = gear === 'leaf' ? cy - 15 : cy - 12;
    p.line(cx, y, cx + 1, y - 5, LEAF[2]);
    p.ball(cx - 2.5, y - 6, 3.6, 2, LEAF);
    p.ball(cx + 4.5, y - 7, 3.8, 2.2, LEAF);
  }
}

/** Where a weapon is held, as a share of its picture. */
export const GRIP: Record<WeaponKind, [number, number]> = {
  sword: [0.13, 0.5], hammer: [0.16, 0.5], daggers: [0.16, 0.5], spear: [0.34, 0.5], bow: [0.62, 0.5], staff: [0.28, 0.5], frost: [0.28, 0.5], storm: [0.28, 0.5], spirit: [0.28, 0.5],
};

/** Weapons point right. */
export function weapon(kind: WeaponKind, rarity: number): Pix {
  const m = METAL[rarity];
  const t = TRIM[rarity];
  const grain = (x: number) => (x % 3 === 0 ? -0.15 : 0);
  if (kind === 'sword') {
    const p = new Pix(58, 20);
    p.limb(5, 10, 15, 10, 1.8, 1.8, LEATHER, grain);
    p.ball(4, 10, 3, 3, t);
    const wide = 3.4 + rarity * 0.7;
    p.poly([[17, 10 - wide], [46, 10 - wide * 0.8], [55, 10], [46, 10 + wide * 0.8], [17, 10 + wide]], m, (x, y) => (y < 10 ? 0.92 : 0.42) - (x % 9 === 0 ? 0.08 : 0));
    p.line(19, 10, 48, 10, m[1]);
    p.line(19, 9, 50, 9, m[5]);
    p.limb(16, 4, 16, 16, 1.8, 1.8, t);
    if (rarity >= 3) for (const x of [24, 32, 40]) p.ball(x, 10, 1.6, 1.6, ramp(rarity === 4 ? '#ffe08a' : '#ff7a4a'));
    if (rarity === 2 || rarity === 4) for (const x of [25, 34, 42]) p.poly([[x, 6], [x + 3, 2], [x + 5, 7]], m);
    return p.outline();
  }
  if (kind === 'hammer') {
    const p = new Pix(60, 34);
    p.limb(4, 17, 44, 17, 2, 2, WOOD, grain);
    p.rect(6, 15, 9, 5, LEATHER[2]);
    for (let x = 6; x < 15; x += 2) p.rect(x, 15, 1, 5, LEATHER[4]);
    const head = rarity === 0 ? BARK : m;
    p.poly([[37, 4], [54, 2], [57, 6], [57, 28], [54, 32], [37, 30]], head, (x, y) => 0.95 - (y - 2) * 0.022 - (x - 37) * 0.012 + (rarity === 0 ? (hash(x >> 1, y >> 2, 4) - 0.5) * 0.4 : 0));
    p.rect(40, 3, 3, 28, t[2]);
    p.rect(40, 3, 1, 28, t[5]);
    p.rect(51, 2, 3, 30, t[2]);
    p.rect(51, 2, 1, 30, t[5]);
    if (rarity >= 2) p.ball(47, 17, 3.6, 3.6, ramp(['', '', '#d58cff', '#ff7a4a', '#ffe08a'][rarity]));
    return p.outline();
  }
  if (kind === 'daggers') {
    const p = new Pix(34, 14);
    p.limb(4, 7, 10, 7, 1.6, 1.6, LEATHER, grain);
    p.poly([[12, 3.5], [24, 3], [32, 7], [24, 9.5], [12, 10]], m, (_, y) => (y < 7 ? 0.95 : 0.4));
    p.line(13, 6, 28, 6, m[5]);
    p.limb(11.5, 3, 11.5, 11, 1.3, 1.3, t);
    p.ball(3, 7, 2, 2, t);
    return p.outline();
  }
  if (kind === 'spear') {
    const p = new Pix(92, 18);
    p.limb(2, 9, 72, 9, 1.6, 1.6, WOOD, (x) => (x % 11 === 0 ? -0.3 : 0));
    p.poly([[70, 5], [78, 2 - rarity * 0.3], [90, 9], [78, 16 + rarity * 0.3], [70, 13]], m, (_, y) => (y < 9 ? 0.95 : 0.4));
    p.line(72, 9, 87, 9, m[5]);
    p.rect(67, 6, 3, 7, t[3]);
    p.rect(67, 6, 1, 7, t[5]);
    p.limb(67, 11, 60, 16, 1.8, 0.8, ramp(rarity > 1 ? '#b27cf0' : '#d9622b'));
    return p.outline();
  }
  if (kind === 'bow') {
    const p = new Pix(24, 62);
    const w = rarity === 0 ? WOOD : m;
    for (let a = -1.25; a <= 1.25; a += 0.02) {
      const x = 0 + Math.cos(a) * 18;
      const y = 31 + Math.sin(a) * 28;
      p.ball(x, y, 2.4 - Math.abs(a) * 0.6, 2.4 - Math.abs(a) * 0.6, w);
    }
    p.rect(15, 26, 5, 10, LEATHER[3]);
    for (let y = 26; y < 36; y += 2) p.rect(15, y, 5, 1, LEATHER[1]);
    for (const y of [5, 56]) p.ball(6, y, 2.2, 2.2, t);
    if (rarity > 0) for (const y of [16, 45]) p.ball(15, y, 2.6, 2.2, t);
    return p.outline();
  }
  const p = new Pix(68, 28);
  const wrapGrip = () => {
    p.rect(10, 12, 10, 5, LEATHER[2]);
    for (let x = 10; x < 20; x += 2) p.rect(x, 12, 1, 5, t[4]);
    p.ball(3, 14, 2.4, 2.4, t);
  };
  if (kind === 'frost') {
    // A shaft of pale wood that ends in grown ice.
    p.limb(3, 14, 46, 14, 1.7, 2, ramp('#b8c4d8'), (x) => (x % 8 === 0 ? -0.3 : 0));
    wrapGrip();
    const ice = ramp(['#8fd8f4', '#8fd8f4', '#b0b8ff', '#c8f0ff', '#ffb8c0'][rarity]);
    p.poly([[44, 14], [50, 4], [54, 11]], ice);
    p.poly([[44, 14], [50, 24], [54, 17]], ice);
    p.poly([[45, 14], [54, 9], [66, 14], [54, 19]], ice, (_, y) => (y < 14 ? 0.95 : 0.45));
    p.line(48, 13, 63, 14, WHITE);
    if (rarity > 1) for (const y of [7, 21]) p.poly([[40, 14], [38, y], [43, 14]], ice);
    p.limb(43, 10, 43, 18, 1.6, 1.6, t);
    return p.outline();
  }
  if (kind === 'storm') {
    // Two prongs with a spark caught between them.
    const iron = rarity ? m : ramp('#6c7494');
    p.limb(3, 14, 46, 14, 1.8, 2.1, ramp('#4c4668'), (x) => (x % 6 === 0 ? 0.24 : 0));
    wrapGrip();
    for (const side of [-1, 1]) {
      p.limb(45, 14, 50, 14 + side * 9, 2.2, 2, iron);
      p.limb(50, 14 + side * 9, 64, 14 + side * 6, 2, 0.8, iron);
    }
    const spark = ramp(['#fff07a', '#fff07a', '#e0b0ff', '#fff6b0', '#ffb08a'][rarity], 0.6);
    p.ball(56, 14, 3.4, 3.4, spark);
    for (const [x0, y0, x1, y1] of [[53, 11, 56, 8], [59, 16, 56, 20], [59, 12, 63, 10], [53, 17, 50, 18]]) p.line(x0, y0, x1, y1, spark[5]);
    p.set(55, 13, WHITE);
    p.limb(43, 10, 43, 18, 1.4, 1.4, t);
    return p.outline();
  }
  if (kind === 'spirit') {
    // A living branch curled around a light.
    const vine = rarity > 2 ? m : ramp('#7a9a52');
    p.limb(3, 14, 44, 14, 1.8, 2, WOOD, (x) => (x % 7 === 0 ? -0.3 : 0));
    for (let x = 20; x < 44; x++) p.ball(x, 14 + Math.sin(x * 0.55) * 2.6, 1.1, 1.1, vine);
    wrapGrip();
    for (let a = 0.5; a < 5.4; a += 0.05) p.ball(54 - Math.cos(a) * -9, 14 + Math.sin(a) * 9, 1.8 - a * 0.16, 1.8 - a * 0.16, vine);
    const glow = ramp(['#a8f0b8', '#a8f0e8', '#d0b0ff', '#fff0a0', '#ffb0a0'][rarity], 0.7);
    p.ball(54, 14, 4.2, 4.2, glow);
    p.ball(53, 13, 1.8, 1.8, [WHITE, WHITE]);
    for (const [x, y] of [[44, 5], [46, 24], [35, 9]]) p.ball(x, y, 3, 1.7, LEAF);
    return p.outline();
  }
  p.limb(3, 14, 48, 14, 1.7, 2.2, WOOD, (x) => (x % 7 === 0 ? -0.3 : 0));
  p.limb(46, 14, 56, 6, 2, 1, rarity ? m : WOOD);
  p.limb(46, 14, 56, 22, 2, 1, rarity ? m : WOOD);
  wrapGrip();
  p.ball(57, 14, 6, 6, ramp(['#ff8a3d', '#ff9a4a', '#ff6a9a', '#ffd24a', '#ff4a3a'][rarity]));
  p.ball(56, 13, 3, 3, ramp('#fff0b0'));
  for (const [x, y] of [[60, 8], [63, 11], [58, 5]]) p.rect(x, y, 2, 2, pack([255, 214, 110]));
  return p.outline();
}

/** Bag pictures for things that are worn. */
export function gearIcon(item: Item): Pix {
  const p = new Pix(36, 36);
  const t = TRIM[item.rarity];
  if (['leaf', 'hood', 'horn', 'crown', 'mask'].includes(item.base)) {
    // Drawn on a head and on a bare one: whatever differs is the thing itself.
    const [on, bare] = [item, null].map((worn) => {
      const doll = new Pix(56, 66);
      head(doll, FACES[0], { head: worn, body: null }, item.base !== 'mask', 27, 34);
      return doll;
    });
    const low = item.base === 'hood' ? 99 : item.base === 'mask' ? 40 : 33;
    on.d.forEach((c, i) => { if (c && c !== bare.d[i] && i / 56 < low) p.set((i % 56) - 9, Math.floor(i / 56) - (['horn', 'hood', 'mask'].includes(item.base) ? 14 : 10), c); });
    return p.outline();
  }
  if (['tunic', 'leather', 'bark', 'plate', 'robe'].includes(item.base)) {
    const c = { tunic: ramp('#c98a5a'), leather: LEATHER, bark: BARK, plate: STONE, robe: SILK }[item.base as 'tunic'];
    p.poly([[8, 7], [14, 4], [22, 4], [28, 7], [34, 15], [28, 19], [27, 32], [9, 32], [8, 19], [2, 15]], c, (x, y) => 0.88 - (x + y) * 0.009 + (item.base === 'bark' ? (hash(x, y >> 2, 3) - 0.5) * 0.4 : 0));
    p.poly([[14, 4], [22, 4], [18, 10]], ramp('#3b3148'));
    p.rect(9, 23, 18, 3, LEATHER[1]);
    p.rect(16, 22, 5, 5, t[4]);
    p.rect(8, 31, 20, 1, t[4]);
    if (item.base === 'plate') for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) { p.set(10 + x * 3 + (y % 2), 12 + y * 3, STONE[1]); p.set(11 + x * 3 + (y % 2), 11 + y * 3, STONE[5]); }
    if (item.base === 'leather') for (let i = 0; i < 14; i++) p.rect(9 + i, 8 + i, 2, 1, LEATHER[5]);
    if (item.base === 'robe') { p.poly([[10, 26], [26, 26], [31, 34], [5, 34]], SILK); for (const [x, y] of [[12, 12], [24, 14], [20, 20], [11, 29], [25, 30]]) { p.rect(x - 1, y, 3, 1, t[4]); p.rect(x, y - 1, 1, 3, t[4]); p.set(x, y, WHITE); } }
    if (item.base === 'bark') for (const x of [6, 29]) p.ball(x, 11, 5.5, 4, LEAF);
    return p.outline();
  }
  if (['sandals', 'boots', 'greaves', 'feathers'].includes(item.base)) { shoes(p, item.base, t); return p.outline(); }
  if (['twine', 'opal', 'thorn', 'clover'].includes(item.base)) { band(p, item.base, t); return p.outline(); }
  if (RELICS[item.base]) {
    RELICS[item.base](p, t);
    for (const [x, y] of [[3, 5], [31, 4], [32, 30]]) { p.set(x, y, t[5]); p.set(x - 1, y, t[3]); p.set(x + 1, y, t[3]); p.set(x, y - 1, t[3]); p.set(x, y + 1, t[3]); }
    return p.outline();
  }
  for (let a = 0.5; a < Math.PI - 0.5; a += 0.05) p.set(18 - Math.cos(a) * 13, 14 - Math.sin(a) * 11, t[4]);
  if (item.base === 'seed') { p.ball(18, 21, 7, 9, ramp('#b98550')); p.line(16, 14, 16, 27, pack(hex('#7a4f30'))); p.ball(21, 10, 4, 2.4, LEAF); }
  if (item.base === 'lantern') {
    p.ball(18, 22, 8, 9, ramp('#5a8fa8'));
    p.ball(18, 23, 5, 5, ramp('#fff27a'));
    p.rect(14, 11, 9, 3, t[3]);
  }
  if (item.base === 'claw') for (const x of [11, 18, 25]) p.poly([[x - 3, 13], [x + 3, 13], [x + 2, 24], [x - 2, 32]], ramp('#efe2c4'));
  if (item.base === 'rune') {
    p.poly([[10, 13], [26, 12], [29, 26], [18, 33], [8, 27]], STONE);
    p.stamp(['..x..', '.xxx.', 'x.x.x', '..x..', '.x.x.', 'x...x'], { x: t[5] }, 16, 18);
  }
  if (item.base === 'bell') {
    p.poly([[13, 13], [23, 13], [27, 26], [9, 26]], ramp('#8fd0e8'), (x) => 0.95 - (x - 9) * 0.032);
    p.rect(8, 25, 21, 2, t[4]);
    p.ball(18, 29, 2.6, 2.6, t);
    p.line(13, 16, 11, 24, WHITE);
  }
  p.rect(16, 11, 5, 2, t[5]);
  return p.outline();
}

function shoes(p: Pix, kind: string, t: Ramp) {
  const c = { sandals: ramp('#c9a05c'), boots: LEATHER, greaves: STONE, feathers: ramp('#7a88b8') }[kind as 'boots'];
  for (const [x, y] of [[4, 0], [15, 5]]) {
    if (kind === 'sandals') {
      p.limb(x + 3, y + 25, x + 14, y + 26, 3, 2.6, c);
      for (const d of [2, 7]) p.limb(x + d, y + 23, x + d + 4, y + 18, 1.2, 1.2, t);
      p.limb(x + 2, y + 18, x + 8, y + 17, 1.4, 1.4, c);
      continue;
    }
    p.limb(x + 5, y + 8, x + 5, y + 21, 4.6, 4.2, c);
    p.limb(x + 5, y + 23, x + 13, y + 25, 4, 3, c);
    p.rect(x + 1, y + 27, 16, 2, INK);
    p.rect(x, y + 6, 10, 3, t[3]);
    p.rect(x, y + 6, 10, 1, t[5]);
    if (kind === 'greaves') { p.ball(x + 5, y + 11, 4, 4, STONE, { lift: 0.16 }); p.rect(x + 6, y + 12, 1, 9, STONE[5]); p.rect(x + 9, y + 23, 4, 1, t[4]); }
    if (kind === 'boots') for (const d of [12, 16, 20]) p.rect(x + 5, y + d, 4, 1, LEATHER[5]);
    if (kind === 'feathers') for (let i = 0; i < 4; i++) p.limb(x + 3, y + 18 - i * 2, x - 5 + i, y + 13 - i * 3, 1.8, 0.8, FEATHER);
  }
}

function band(p: Pix, kind: string, t: Ramp) {
  const c = { twine: ramp('#7a9a52'), opal: ramp('#c8cede'), thorn: ramp('#8a5a48'), clover: ramp('#d8b060') }[kind as 'opal'];
  for (let a = 0; a < Math.PI * 2; a += 0.04) p.ball(18 + Math.cos(a) * 10, 22 + Math.sin(a) * 9.4, 2.4, 2.4, c, { lift: kind === 'twine' ? Math.sin(a * 9) * 0.2 : 0 });
  if (kind === 'twine') { p.ball(14, 10, 4.6, 2.8, LEAF); p.ball(23, 9, 4.6, 2.8, LEAF); p.ball(18, 11, 2.2, 2.2, t); }
  if (kind === 'opal') { p.ball(18, 10, 6.4, 6, ramp('#a8c8ff')); p.ball(16, 8, 2, 1.8, [WHITE, WHITE]); p.ball(21, 12, 2, 1.6, ramp('#ffb0e0')); for (const x of [11, 25]) p.rect(x, 11, 2, 4, t[4]); }
  if (kind === 'thorn') { for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; p.limb(18 + Math.cos(a) * 11, 22 + Math.sin(a) * 10, 18 + Math.cos(a) * 16, 22 + Math.sin(a) * 14.6, 1.8, 0.5, c); } p.ball(18, 11, 3.6, 3.4, t); }
  if (kind === 'clover') { for (const [x, y] of [[14, 6], [22, 6], [14, 13], [22, 13]]) p.ball(x, y, 4.2, 3.8, LEAF); p.ball(18, 9.5, 2, 2, t); }
}

const RELICS: Record<string, (p: Pix, t: Ramp) => void> = {
  blood(p, t) {
    p.poly([[18, 4], [28, 13], [25, 28], [18, 33], [10, 27], [8, 13]], ramp('#c8283e'), (x, y) => 0.9 - (x - 8) * 0.024 - (y - 4) * 0.012 + ((x + y) % 11 === 0 ? -0.2 : 0));
    p.line(14, 10, 12, 22, pack([255, 190, 180]));
    p.ball(18, 20, 3.4, 4.4, t);
    for (const y of [8, 28]) p.rect(12, y, 13, 2, t[3]);
  },
  star(p, t) {
    p.ball(18, 19, 14, 14, ramp('#39406e'));
    for (let a = 0; a < Math.PI * 2; a += 0.03) { p.set(18 + Math.cos(a) * 13, 19 + Math.sin(a) * 13, t[4]); p.set(18 + Math.cos(a) * 8, 19 + Math.sin(a) * 8, t[2]); }
    for (let i = 0; i < 8; i++) p.rect(18 + Math.cos(i * 0.785) * 11, 19 + Math.sin(i * 0.785) * 11, 1, 1, WHITE);
    p.poly([[18, 8], [21, 19], [18, 30], [15, 19]], t);
    p.poly([[8, 19], [18, 17], [28, 19], [18, 21]], ramp('#f0f4ff'));
  },
  ice(p, t) {
    p.poly([[18, 33], [5, 18], [7, 8], [14, 6], [18, 11], [23, 6], [30, 8], [31, 18]], ramp('#8fd8f4'), (x, y) => (x < 18 ? 0.9 : 0.55) - (y - 6) * 0.01 + ((x * 2 + y) % 13 === 0 ? 0.2 : 0));
    p.line(12, 9, 9, 18, WHITE);
    p.line(18, 12, 18, 30, pack([90, 150, 200]));
    p.ball(18, 19, 3.6, 4, t);
  },
  conch(p, t) {
    for (let i = 0; i < 34; i++) { const a = i * 0.32; const r = 13 - i * 0.36; p.ball(19 + Math.cos(a) * r, 18 + Math.sin(a) * r * 0.86, 4.6 - i * 0.11, 4.6 - i * 0.11, ramp(i % 4 ? '#f2c9a8' : '#e08a78')); }
    p.poly([[6, 20], [15, 18], [12, 32], [4, 28]], ramp('#ffb0a8'));
    p.ball(19, 18, 2, 2, t);
  },
  drum(p, t) {
    p.poly([[5, 12], [31, 12], [27, 30], [9, 30]], ramp('#5a4a86'));
    p.ball(18, 12, 13, 5, ramp('#f0dcb0'));
    for (let i = 0; i < 6; i++) p.line(6 + i * 5, 15, 9 + i * 4 + (i % 2 ? 3 : -1), 29, t[4]);
    p.rect(8, 29, 20, 2, t[3]);
    p.poly([[20, 6], [14, 14], [18, 14], [15, 21], [24, 11], [19, 11]], ramp('#fff07a', 0.5));
  },
  jar(p, t) {
    p.ball(18, 21, 12, 12, ramp('#4a7a7c'));
    p.ball(18, 22, 10, 9.6, ramp('#2f5a60'));
    for (const [x, y, r] of [[13, 20, 2.6], [22, 17, 2.2], [20, 26, 3], [14, 27, 1.8]]) { p.ball(x, y, r, r, ramp('#e8ff8a', 0.6)); p.set(x, y, WHITE); }
    p.rect(11, 5, 14, 5, t[3]);
    p.rect(11, 5, 14, 1, t[5]);
    p.line(10, 15, 9, 24, WHITE);
  },
  ash(p, t) {
    p.poly([[7, 17], [29, 17], [25, 32], [11, 32]], ramp('#5c5268'));
    p.ball(18, 17, 12, 4, ramp('#7a6e88'));
    p.ball(18, 17, 9, 2.6, ramp('#ff7a30'));
    for (const [x, h] of [[13, 9], [18, 14], [23, 10]]) p.poly([[x - 3, 17], [x, 17 - h], [x + 3, 17]], ramp('#ffb04a', 0.5));
    p.rect(10, 23, 16, 2, t[4]);
    for (const x of [9, 25]) p.limb(x, 31, x - (x < 18 ? 2 : -2), 34, 1.8, 1.2, ramp('#5c5268'));
  },
};

const TRIMMED = new Map<string, string>();
/** Picture of an item for the menus. */
export function itemIcon(item: Item): string {
  const key = `${item.base}${item.rarity}`;
  let url = TRIMMED.get(key);
  if (!url) TRIMMED.set(key, (url = (item.kind ? weapon(item.kind, item.rarity) : gearIcon(item)).canvas().toDataURL()));
  return url;
}
