// What the lands do by themselves, drawn: tall grass, logs, tide pools, mounds, light circles, games and gates.
import type Phaser from 'phaser';
import { bitAt, bubbleAt, cupX, eruptsAt, gameOf, logAt, moleAt, stormAt, tideAt, windAt, type LiveSpot } from '../sim/lively';
import { CRYSTAL, FLOAT, HOLE, ICED, LOG, STALL } from '../data/lively';
import { hash } from '../sim/noise';
import type { OpenWorld } from '../sim/openworld';
import { FINE } from './art';
import { fuzz, grain, ink } from './layer';
import { hex, INK, mixRGB, pack, Pix, ramp } from './pix';
import type { GameScene } from './scene';

type Img = Phaser.GameObjects.Image;
const TAU = Math.PI * 2;
const WHITE = pack([255, 255, 255]);
const GATES = [0x6fe0ff, 0xff9ad8, 0xffd84a, 0x9dff9a, 0xb89aff];
const WARE = [ramp('#e86a5a'), ramp('#5ab4e8'), ramp('#b07ae0')];

// ---- pictures ----

/** One clump of grass that reaches up to the chest. */
function tuft(n: number, lean: number, burnt: boolean): Pix {
  const p = new Pix(54, 50);
  const c = burnt ? ramp('#4a3c40') : ramp(['#5f9a48', '#74a84a', '#4f8a50'][n]);
  const tip = burnt ? hex('#2c2430') : hex('#dcd88a');
  for (let i = 0; i < 15; i++) {
    const x = 5 + i * 3.1;
    const tall = (burnt ? 7 : 27) + hash(i, n, 401) * (burnt ? 9 : 17);
    const side = (hash(i, n, 402) - 0.5) * 10 + lean * 4;
    for (let k = 0; k <= tall; k++) {
      const t = k / tall;
      const at = x + side * t * t;
      p.tone(at, 47 - k, c, 0.32 + t * 0.5 + (i % 3) * 0.06);
      if (t < 0.6) p.tone(at + 1, 47 - k, c, 0.2 + t * 0.4);
    }
    if (!burnt && i % 4 === 1) for (let k = 0; k < 4; k++) p.set(x + side, 47 - tall - k, pack(mixRGB(tip, hex('#ffffff'), k * 0.08)));
  }
  return p.outline(0.6);
}
/** Seen from above, lying across its way. */
function log(frame: number): Pix {
  const p = new Pix(108, 46);
  const bark = ramp('#8a5a3c');
  for (let y = 4; y < 40; y++) for (let x = 8; x < 100; x++) {
    const v = (y - 22) / 18;
    if (v * v > 1) continue;
    const roll = Math.asin(v) * 9 + frame * 3.5;
    p.tone(x, y, bark, 0.64 - v * 0.34 + (hash(Math.floor(roll), x >> 3, 411) - 0.5) * 0.3 - (Math.abs(roll % 7) < 1 ? 0.16 : 0));
  }
  const cut = ramp('#e0b27a');
  for (const x of [8, 99]) { p.ball(x, 22, 7, 18, cut); for (const r of [5, 2.4]) for (let a = 0; a < 26; a++) p.set(x + Math.cos((a / 26) * TAU) * r, 22 + Math.sin((a / 26) * TAU) * r * 2.5, cut[1]); }
  const leaf = ramp('#7ab04a');
  const a = (frame / 4) * TAU;
  if (Math.cos(a) > -0.2) { p.limb(62, 22 + Math.sin(a) * 15, 70, 12 + Math.sin(a) * 15, 2, 1.4, bark); p.ball(73, 10 + Math.sin(a) * 15, 5, 3.4, leaf); }
  return p.outline();
}
function clam(open: boolean): Pix {
  const p = new Pix(34, 30);
  const c = ramp('#f0a8b8');
  p.ball(17, 21, 14, 7, c);
  if (!open) { p.ball(17, 16, 14, 9, c, { bump: (x) => (Math.abs(x - 17) % 5 < 1.4 ? -0.18 : 0) }); return p.outline(); }
  p.ball(17, 20, 11, 4, ramp('#8a3c5a'));
  p.ball(17, 9, 13, 8, c, { bump: (x) => (Math.abs(x - 17) % 5 < 1.4 ? -0.18 : 0) });
  p.ball(17, 18, 4.5, 4.5, ramp('#fff4e8'));
  p.set(15, 16, WHITE);
  return p.outline();
}
function mound(): Pix {
  const p = new Pix(50, 34);
  p.ball(25, 24, 22, 9, ramp('#d89a5a'), { bump: (x, y) => (hash(x, y, 421) - 0.5) * 0.14 });
  p.limb(23, 22, 30, 6, 2.2, 1.6, ramp('#9a7048'));
  p.ball(33, 13, 9, 7, ramp('#c8503c'));
  p.line(28, 9, 38, 17, WHITE); p.line(28, 17, 38, 9, WHITE);
  return p.outline();
}
function gem(lit: boolean, frame: number): Pix {
  const p = new Pix(38, 62);
  const c = ramp(lit ? '#ffe6a0' : '#7a6ab0');
  p.ball(19, 55, 15, 5, ramp('#4a4460'));
  for (const [x, y, w, h] of [[19, 30, 8, 25], [8, 40, 5, 14], [30, 42, 5, 13]] as const) {
    p.poly([[x, y - h], [x + w, y - h * 0.5], [x + w * 0.8, y + h * 0.8], [x - w * 0.8, y + h * 0.8], [x - w, y - h * 0.5]], c, (px, py) => (px < x ? 0.82 : 0.5) + (((px + py + frame * 7) % 23) < 3 ? 0.3 : 0));
  }
  return p.outline(0.7);
}
/** The booth of a game, with its sign. */
function booth(game: number): Pix {
  const p = new Pix(104, 92);
  const wood = ramp('#a8704a');
  const [a, b] = [WARE[game], ramp('#fff4e0')];
  for (const x of [10, 92]) p.limb(x, 30, x, 86, 3, 3, wood);
  for (let y = 58; y < 86; y++) for (let x = 8; x < 95; x++) p.tone(x, y, wood, 0.66 - (y - 58) * 0.011 - (x % 14 === 8 ? 0.2 : 0) + (hash(x >> 2, y, 431) - 0.5) * 0.1);
  p.rect(5, 55, 94, 5, wood[4]);
  for (let i = 0; i < 9; i++) for (let y = 14; y < 38; y++) for (let x = 0; x < 11; x++) if (y < 32 || (x - 5) ** 2 + (y - 32) ** 2 < 30) p.tone(3 + i * 11 + x, y, i % 2 ? b : a, 0.86 - (y - 14) * 0.012);
  p.rect(3, 11, 98, 5, a[2]);
  p.ball(52, 12, 17, 11, ramp('#3a3050'));
  const gold = ramp('#ffd86a');
  if (game === 0) { p.ball(52, 13, 7, 6, ramp('#fff0f8')); p.set(49, 12, INK); p.set(55, 12, INK); p.limb(59, 5, 64, 2, 1.6, 2.4, gold); }
  if (game === 1) { p.ball(52, 9, 6, 7, ramp('#ff8ab0')); p.line(52, 16, 50, 21, WHITE); }
  if (game === 2) for (const x of [44, 52, 60]) p.poly([[x - 3, 7], [x + 3, 7], [x + 4, 17], [x - 4, 17]], gold);
  // Prizes on the counter.
  p.ball(26, 50, 7, 6, ramp('#ffb0d0')); p.ball(22, 44, 2.5, 3, ramp('#ffb0d0')); p.ball(30, 44, 2.5, 3, ramp('#ffb0d0'));
  p.ball(76, 50, 6, 6, ramp('#8ae0d0'));
  return p.outline();
}
function mole(up: boolean, hit: boolean): Pix {
  const p = new Pix(42, 44);
  p.ball(21, 37, 18, 6, ramp('#3a2c48'));
  if (up) {
    const c = ramp('#fff0fa');
    p.ball(21, 24, 13, 14, c, { bump: (x, y) => ((x + y) % 9 === 0 ? -0.1 : 0) });
    for (const x of [9, 33]) p.limb(21 + (x - 21) * 0.7, 14, x, 7, 3, 2, c);
    if (hit) for (const x of [15, 26]) { p.line(x - 2, 20, x + 2, 24, INK); p.line(x + 2, 20, x - 2, 24, INK); } else for (const x of [15, 27]) { p.ball(x, 22, 2.2, 3, [INK, INK]); p.set(x, 21, WHITE); }
    p.ball(21, 29, 3, 2, ramp('#e85a8a'));
    for (let x = 6; x < 37; x++) for (let y = 37; y < 42; y++) p.tone(x, y, ramp('#6a5480'), 0.6 - Math.abs(x - 21) * 0.012);
  }
  return p.outline();
}
function balloon(n: number): Pix {
  const p = new Pix(30, 50);
  const c = ramp(['#ff6a8a', '#ffc84a', '#6ad0ff', '#a88aff'][n]);
  for (let y = 33; y < 48; y++) p.set(15 + Math.sin(y * 0.5) * 1.5, y, WHITE);
  p.ball(15, 17, 12, 15, c);
  p.poly([[12, 34], [18, 34], [15, 30]], c);
  p.ball(10, 11, 2.4, 3.6, [WHITE, WHITE]);
  return p.outline(0.7);
}
function cup(prize: boolean): Pix {
  const p = new Pix(36, 54);
  const c = ramp('#ffb85a');
  const y = prize ? 4 : 18;
  if (prize) { p.ball(18, 47, 6, 5, ramp('#9af0ff')); p.set(16, 45, WHITE); }
  p.poly([[10, y], [26, y], [31, y + 32], [5, y + 32]], c, (x, yy) => 0.8 - (x - 5) * 0.018 - (Math.abs(yy - y - 16) < 3 ? 0.25 : 0));
  return p.outline();
}
function spare(): Pix {
  const p = new Pix(36, 54);
  const c = ramp('#ffb85a');
  p.poly([[10, 4], [26, 4], [31, 36], [5, 36]], c, (x, y) => 0.8 - (x - 5) * 0.018 - (Math.abs(y - 20) < 3 ? 0.25 : 0));
  return p.outline();
}
function bit(): Pix {
  const p = new Pix(20, 20);
  p.ball(10, 10, 8, 8, ramp('#fff2b0'), { keep: (x, y) => (x - 14) ** 2 + (y - 7) ** 2 > 40 });
  return p.outline(0.6);
}
function art(scene: Phaser.Scene) {
  if (scene.textures.exists('tuft000')) return;
  const add = (key: string, p: Pix) => scene.textures.addCanvas(key, p.canvas());
  for (let n = 0; n < 3; n++) for (const b of [0, 1]) for (const l of [0, 1]) add(`tuft${n}${b}${l}`, tuft(n, l, !!b));
  for (let i = 0; i < 4; i++) { add(`log${i}`, log(i)); add(`balloon${i}`, balloon(i)); }
  for (const n of [0, 1]) { add(`clam${n}`, clam(!!n)); for (const f of [0, 1]) add(`lume${n}${f}`, gem(!!n, f)); }
  for (let g = 0; g < 3; g++) add(`booth${g}`, booth(g));
  add('mound', mound()); add('mole0', mole(false, false)); add('mole1', mole(true, false)); add('mole2', mole(true, true));
  add('cup0', cup(false)); add('cup1', cup(true)); add('cup2', spare()); add('moonbit', bit());
}

// ---- drawing ----

const TUFTS = 11;
export class LivelyView {
  private pics: Img[][] = [];
  private lamps: (Img | null)[] = [];
  private pool: Img[] = [];
  private used = 0;

  constructor(private s: GameScene, private w: OpenWorld) {
    art(s);
    this.pics = w.lively.spots.map((o, i) => this.build(o, i));
  }

  private build(o: LiveSpot, i: number): Img[] {
    const { s } = this;
    this.lamps[i] = null;
    switch (o.kind) {
      case 'grass': return Array.from({ length: TUFTS }, (_, k) => {
        const a = k * 2.4;
        const d = Math.sqrt((k + 0.5) / TUFTS) * (o.r - 7);
        return s.stand(o.x + Math.cos(a) * d, o.y + Math.sin(a) * d * 0.85 + 5, `tuft${k % 3}00`, 0.01);
      });
      case 'log': return [s.lay(o.x, o.y, 'log0').setRotation(o.a + Math.PI / 2)];
      case 'shoal': return [s.stand(o.x, o.y, 'clam0', 0.5)];
      case 'mound': return [s.stand(o.x, o.y + 4, 'mound', 0.01).setVisible(false)];
      case 'float': this.lamps[i] = s.lit(2.6, o.x, o.y, 0xc8d8ff); return Array.from({ length: FLOAT.bits }, (_, k) => { const at = bitAt(o, k); return s.stand(at.x, at.y, 'moonbit', 0.4); });
      case 'crystal': this.lamps[i] = s.lit(4.4, o.x, o.y - 14, 0xffe6a0); return [s.stand(o.x, o.y, 'lume00', 0.8)];
      case 'bubble': this.lamps[i] = s.lit(2.4, o.x, o.y, o.n ? 0xffd86a : 0x8ab8ff); return [];
      case 'stall': this.lamps[i] = s.lit(2.6, o.x, o.y - 24, 0xffc0e0); return [s.stand(o.x, o.y, `booth${o.group % 3}`, 2)];
      case 'portal': this.lamps[i] = s.lit(1.8, o.x, o.y - 6, GATES[o.group % GATES.length]); return [];
      case 'hole': return [];
    }
  }

  leave() { for (const img of this.pool) img.destroy(); this.pool = []; }

  /** Something that is only there for a moment. */
  private show(key: string, x: number, y: number, depth = y): Img {
    const img = this.pool[this.used] ?? (this.pool[this.used] = this.s.add.image(0, 0, key));
    this.used++;
    return img.setVisible(true).setTexture(key).setOrigin(0.5, 0.94).setScale(FINE).setPosition(x, y).setDepth(depth).setRotation(0).setAlpha(1).clearTint();
  }

  move(now: number, x: number, y: number) {
    const { s, w } = this;
    const { floor, over } = s.fx;
    const L = w.lively;
    this.used = 0;
    const near = (o: { x: number; y: number }, r = 560) => Math.abs(o.x - x) < r && Math.abs(o.y - y) < r * 0.75;
    this.ice(now, near);
    L.spots.forEach((o, i) => {
      if (!near(o)) return;
      const pics = this.pics[i];
      const lamp = this.lamps[i];
      const beat = Math.floor(now * 1.7 + i * 0.37) % 2;
      switch (o.kind) {
        case 'grass': {
          const bare = o.rest > 0;
          const stir = w.players.find((p) => p.active && Math.hypot(p.x - o.x, p.y - o.y) < o.r + 12);
          pics.forEach((img, k) => {
            const shake = stir && Math.hypot(stir.x - img.x, stir.y - img.y) < 20 && stir.moving ? Math.sin(now * 26 + k) * 0.16 : Math.sin(now * 1.6 + k + o.x) * 0.03;
            img.setTexture(`tuft${k % 3}${+bare}${bare ? 0 : (beat + k) % 2}`).setRotation(shake).setTint(o.on > 0 ? 0xffb080 : 0xffffff).setAlpha(stir && Math.hypot(stir.x - img.x, stir.y - img.y) < 24 ? 0.72 : 1);
          });
          if (o.on > 0) {
            s.fx.area(o.x, o.y, o.r, 0xff5a2a, 0xffc4a8, Math.min(1, o.on), now);
            for (let k = 0; k < 7; k++) { const a = hash(k, i, 441) * TAU; const d = Math.sqrt(hash(k, i, 442)) * o.r; this.show(`fire${Math.floor(now * 9 + k) % 6}`, o.x + Math.cos(a) * d, o.y + Math.sin(a) * d * 0.85 + 6).setScale(FINE * (0.45 + hash(k, i, 443) * 0.35)); }
            if (Math.random() < 0.5) s.puff(o.x + (Math.random() - 0.5) * o.r * 1.5, o.y - 16, 1, Math.random() < 0.5 ? 0xffb050 : 0x5a5060, 40, 1);
          }
          break;
        }
        case 'log': {
          const at = logAt(o);
          const warn = o.on === 0 && o.rest < LOG.warn;
          pics[0].setPosition(at.x + (warn ? Math.sin(now * 60) * 1.2 : 0), at.y).setTexture(`log${((Math.floor(o.n / 7) % 4) + 4) % 4}`);
          // The worn way it takes.
          floor.strip(o.x, o.y, o.a, o.len, LOG.half, (d, v, a, b) => (Math.abs(v) > LOG.half - 2 ? (((d + 400) | 0) % 16 < 9 ? ink(0x6a4430, 0.5) : 0) : fuzz(a, b, 7) < 0.16 ? ink(0x6a4430, 0.26) : 0));
          if (o.on > 0 && Math.random() < 0.5) s.puff(at.x - Math.cos(o.a) * o.way * 12, at.y - Math.sin(o.a) * o.way * 12, 1, 0xc8a078, 30, 0.5);
          if (warn || (o.on > 0 && o.by < 0)) { const go = warn ? o.way : o.way; for (let k = 1; k < 4; k++) { const d = o.n + go * (18 + k * 14 + ((now * 40) % 14)); if (d > 0 && d < o.len) floor.dot(o.x + Math.cos(o.a) * d, o.y + Math.sin(o.a) * d, ink(0xffc4a8, 0.9 - k * 0.2), 3); } }
          break;
        }
        case 'shoal': {
          const level = tideAt(L.time);
          pics[0].setTexture(`clam${+(level === 0 && o.n === 0 && beat)}`).setVisible(o.n === 0 && level < 0.4);
          const frozen = o.on > 0;
          const r = o.r * (frozen ? 1 : level);
          floor.round(o.x, o.y, 0, o.r, (d, a, p, q) => {
            const edge = d + Math.sin(a * 5 + o.a) * 4 + Math.sin(a * 9) * 2;
            if (edge > o.r - 3) return 0;
            if (edge < r) {
              if (frozen) return Math.abs(Math.sin(a * 3 + d * 0.05)) < 0.03 + 0.4 / (d + 6) ? ink(0xffffff, 0.9) : fuzz(p >> 2, q >> 2, 3) < 0.14 ? ink(0xffffff, 0.75) : ink(0xa8dcf4, 0.72);
              if (edge > r - 3) return ink(0xe8ffff, 0.8);
              const wave = Math.sin(d * 0.16 - now * 2.2 + Math.sin(a * 3) * 1.4);
              return wave > 0.9 ? ink(0xd8fbff, 0.6) : ink(wave > 0 ? 0x4ab4d8 : 0x3a9cc8, 0.46);
            }
            return fuzz(p, q, 5) < 0.5 ? ink(0x5a6a7a, 0.3) : ink(0x6a8090, 0.2);
          }, 0.9);
          if (frozen && o.on < 2 && Math.random() < 0.3) s.puff(o.x + (Math.random() - 0.5) * o.r, o.y + (Math.random() - 0.5) * o.r, 1, 0xe0f8ff, 24, 0.5);
          break;
        }
        case 'mound':
          pics[0].setVisible(o.on > 0);
          if (o.on <= 0) break;
          if (Math.random() < 0.1) s.puff(o.x, o.y - 10, 1, 0xffe27a, 26, 0.8);
          if (o.n > 0) over.oval(o.x, o.y - 30, 10, 10, ink(0xffe27a), 2, (a) => a < (o.n / 0.7) * TAU);
          floor.oval(o.x, o.y + 2, 18 + Math.sin(now * 4) * 2, 11 + Math.sin(now * 4), ink(0xffe27a, 0.7), 1);
          break;
        case 'float':
          lamp!.setAlpha(0.3 + s.dark * 0.3);
          floor.round(o.x, o.y, 0, o.r, (d, a, p, q) => (d > o.r - 2 ? ink(0xe8ecff, 0.9) : Math.abs(d - ((now * 14) % o.r)) < 1.2 ? ink(0xc8d4ff, 0.5) : Math.sin(a * 6 + now * 0.6) > 0.96 && d > o.r - 12 ? ink(0xffffff, 0.8) : grain(p, q) < 0.28 ? ink(0xa8b8ff, 0.24) : 0));
          for (let k = 0; k < 9; k++) { const t = (now * 0.3 + hash(k, i, 451)) % 1; const a = hash(k, i, 452) * TAU; const d = Math.sqrt(hash(k, i, 453)) * o.r * 0.9; over.dot(o.x + Math.cos(a) * d, o.y + Math.sin(a) * d - t * 46, ink(0xe8ecff, (1 - t) * 0.9), k % 3 ? 1 : 2); }
          pics.forEach((img, k) => { const at = bitAt(o, k); img.setVisible(o.rest === 0 && !(o.n & (1 << k))).setPosition(at.x, at.y - 24 + Math.sin(now * 3 + k) * 3); });
          break;
        case 'crystal': {
          const lit = o.on > 0;
          pics[0].setTexture(`lume${+lit}${beat}`).setTint(o.rest > 0 ? 0x8a80a0 : 0xffffff);
          lamp!.setAlpha(lit ? Math.min(0.95, o.on * 0.6) : 0.12);
          if (!lit) break;
          const fade = Math.min(1, o.on / 2);
          floor.round(o.x, o.y, 0, CRYSTAL.r, (d, a, p, q) => (d > CRYSTAL.r - 2 ? ink(0xfff2c0, 0.8 * fade) : Math.sin(a * 8 + now * 0.5) > 0.8 && grain(p, q) < 0.6 ? ink(0xffe6a0, 0.24 * fade) : grain(p, q) < 0.3 ? ink(0xffe6a0, 0.2 * fade) : 0));
          break;
        }
        case 'bubble': {
          const at = bubbleAt(o, L.time);
          const gold = o.n === 1;
          const [pale, body] = gold ? [0xfff2b0, 0xffc84a] : [0xd8ecff, 0x6a9aff];
          lamp!.setPosition(at.x, at.y).setAlpha(0.3 + s.dark * 0.3);
          const hand = now * (gold ? 2.4 : 0.35);
          floor.round(at.x, at.y, 0, o.r, (d, a, p, q) => {
            if (d > o.r - 2.4) return ink(pale, 0.95);
            if (d > o.r - 9 && Math.abs(Math.sin(a * 6)) < 0.04 + 1.4 / d) return ink(0xffffff, 0.85);
            if (d < o.r * 0.7 && Math.abs(Math.sin(a - hand)) * d < 1.6 && Math.cos(a - hand) > 0) return ink(pale, 0.8);
            if (d < o.r * 0.45 && Math.abs(Math.sin(a - hand / 12)) * d < 2.2 && Math.cos(a - hand / 12) > 0) return ink(pale, 0.8);
            return grain(p, q) < 0.3 ? ink(body, 0.34) : ink(body, 0.14);
          });
          over.oval(at.x - o.r * 0.35, at.y - o.r * 0.45, 8, 4, ink(0xffffff, 0.7), 1);
          break;
        }
        case 'stall': this.stall(o, lamp!); break;
        case 'portal': {
          const c = GATES[o.group % GATES.length];
          lamp!.setAlpha(0.6);
          floor.round(o.x, o.y, 0, 20, (d, a) => { const arm = Math.sin(a * 3 + d * 0.5 - now * 6); return d > 17.5 ? ink(0xffffff, 0.95) : arm > 0.3 ? ink(c, 0.95) : ink(0x2a1a50, 0.85); }, 0.72);
          for (let k = 0; k < 6; k++) { const t = (now * 0.7 + k / 6) % 1; const a = k * 2.3 + now; over.dot(o.x + Math.cos(a) * 15, o.y + Math.sin(a) * 9 - t * 34, ink(k % 2 ? c : 0xffffff, 1 - t), 2); }
          break;
        }
        case 'hole': {
          if (o.rest > 0) { floor.oval(o.x, o.y, 9, 7, ink(0x8a70d0, 0.6), 1, (a) => Math.sin(a * 5 + now) > 0); break; }
          floor.round(o.x, o.y, 0, o.r, (d, a, p, q) => {
            if (d < HOLE.core - 2) return ink(0x07040f);
            if (d < HOLE.core + 1.5) return ink(0xffe0b0, 0.95);
            const t = 1 - d / o.r;
            const arm = Math.sin(a * 2 + 26 / (0.3 + d / 30) + now * 5);
            if (d > o.r - 1.6) return Math.sin(a * 18 - now * 3) > 0 ? ink(0xb89aff, 0.6) : 0;
            return arm > 0.55 - t * 0.6 && grain(p, q) < 0.3 + t * 0.9 ? ink(t > 0.55 ? 0xffb870 : 0x9a70f0, 0.3 + t * 0.6) : t > 0.4 ? ink(0x1a0c38, t * 0.8) : 0;
          }, 0.86);
          for (let k = 0; k < 3; k++) over.dot(o.x - 9 + k * 9, o.y + HOLE.core + 14, k < o.n ? ink(0xffc84a) : ink(0x3a2c60, 0.9), 3);
          break;
        }
      }
    });
    this.sky(now, near);
    for (let k = this.used; k < this.pool.length; k++) this.pool[k].setVisible(false);
  }

  private stall(o: LiveSpot, lamp: Img) {
    const { s } = this;
    const { floor, over } = s.fx;
    const game = gameOf(o);
    const play = o.on > 0;
    lamp.setAlpha(o.rest > 0 ? 0.1 : 0.45);
    // The mat to stand on.
    if (!play) {
      const open = o.rest === 0;
      floor.round(o.x, o.y + 34, 0, 16, (d, _a, i, j) => (d > 13.5 ? ink(open ? 0xffe27a : 0x6a6078, 0.9) : ((i + j) & 3) < 2 ? ink(open ? 0xff8ac0 : 0x5a5068, 0.6) : ink(0xfff0e0, 0.4)), 0.7);
      if (open && o.n > 0) floor.oval(o.x, o.y + 34, 20, 14, ink(0xffffff), 2, (a) => a < (o.n / STALL.start) * TAU);
      return;
    }
    if (game === 'mole') {
      for (let k = 0; k < 5; k++) {
        const at = moleAt(o, k);
        const t = o.list.find((m) => m.k === k);
        this.show(t ? (t.up ? 'mole1' : 'mole2') : 'mole0', at.x, at.y + 4);
      }
    } else if (game === 'balloon') for (const b of o.list) this.show(`balloon${b.k}`, b.x, b.y + 12, b.y + 20).setAlpha(Math.min(1, b.t * 3));
    else o.list.forEach((c) => this.show(c.up ? (c.k ? 'cup1' : 'cup2') : 'cup0', c.x, c.y + 6));
    if (game === 'cups') { for (let i = 0; i < 3; i++) floor.oval(cupX(o, i), o.y + 66, 13, 6, ink(0xffe27a, 0.35), 1); return; }
    for (let k = 0; k < STALL.need[2]; k++) over.dot(o.x - (STALL.need[2] - 1) * 3 + k * 6, o.y - 50, k < o.n ? ink(0xffe27a) : ink(0x2a2038, 0.9), STALL.need.includes(k + 1) ? 4 : 3);
  }

  /** Frozen water and lava. */
  private ice(now: number, near: (o: { x: number; y: number }) => boolean) {
    const { w, s } = this;
    for (const [o, t] of w.iced) {
      if (!near(o)) continue;
      const k = Math.min(1, (ICED - t) * 5, t);
      const weak = t < 2 && Math.sin(now * 16) > 0;
      s.fx.floor.round(o.x, o.y, 0, o.r + 5, (d, a, i, j) => {
        if (grain(i, j) > k + 0.05) return 0;
        if (Math.abs(Math.sin(a * 2.5 + o.x)) < 0.02 + 0.5 / (d + 5)) return ink(0xffffff, 0.9);
        return d > o.r + 2 ? ink(0xf0fcff, 0.8) : fuzz(i >> 2, j >> 2, 9) < 0.15 ? ink(0xffffff, 0.8) : ink(weak ? 0xd8f0ff : 0xa4d8f4, 0.82);
      });
    }
  }

  private sky(now: number, near: (o: { x: number; y: number }) => boolean) {
    const { s, w } = this;
    const { floor, over } = s.fx;
    for (const o of w.lively.pools) {
      if (!near(o)) continue;
      const fade = Math.min(1, o.t);
      floor.round(o.x, o.y, 0, o.r, (d, a, i, j) => {
        const edge = d + Math.sin(a * 5 + o.x) * 2.6;
        if (edge > o.r || grain(i, j) > fade + 0.05) return 0;
        if (o.stone) return edge > o.r - 3 ? ink(0x2a2434) : Math.abs(Math.sin(a * 3 + d * 0.1)) < 0.06 ? ink(0xffb060, 0.9) : ink(fuzz(i >> 1, j >> 1, 4) < 0.5 ? 0x5a5268 : 0x6c6480);
        if (edge > o.r - 3) return ink(0xffe0a0, 0.95);
        return fuzz(i >> 1, j >> 1, Math.floor(now * 3)) < 0.2 ? ink(0xfff0a0) : ink(Math.sin(d * 0.3 - now * 3) > 0 ? 0xff8a2a : 0xe8481e);
      }, 0.85);
    }
    if (stormAt(w)) {
      const a = windAt(w.lively.time);
      const [c, n] = [Math.cos(a), Math.sin(a)];
      const view = s.look();
      over.all((x, y, i, j) => {
        const along = x * c + y * n - now * 420;
        const across = -x * n + y * c;
        const streak = fuzz(Math.floor(along / 34), Math.floor(across / 4), 11);
        if (streak < 0.08) return ink(0xffe0a8, 0.5);
        const far = Math.hypot(x - view.x, (y - view.y) * 1.5) / 330;
        return grain(i, j) < 0.16 + far * 0.5 && fuzz(Math.floor(along / 90), Math.floor(across / 30), 12) < 0.3 + far * 0.5 ? ink(0xd8a060, 0.42) : 0;
      });
    }
    if (eruptsAt(w)) {
      const view = s.look();
      for (let k = 0; k < 26; k++) { const t = (now * (0.35 + hash(k, 1, 461) * 0.4) + hash(k, 2, 461)) % 1; over.dot(view.x + (hash(k, 3, 461) - 0.5) * 760 + Math.sin(now * 2 + k) * 8, view.y - 260 + t * 520, ink(k % 3 ? 0xff8a3a : 0x8a8090, 0.9), k % 4 ? 1 : 2); }
    }
  }
}
