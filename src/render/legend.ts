// The old stories, drawn: what waits at each place, what goes on during a chapter, the one with the cart, and the beasts
// that come along for a moment.
import type Phaser from 'phaser';
import { BOSSES, type BeastId } from '../data/bosses';
import { RIDDLES, TALE, TALES, type ChapterKind } from '../data/tales';
import type { Point } from '../sim/map';
import { hash } from '../sim/noise';
import type { OpenWorld } from '../sim/openworld';
import { found, roverAt, roverWins, type TaleRun } from '../sim/tales';
import { bossArt, FINE, mountArt } from './art';
import { bossFoot } from './bosses';
import { ink } from './layer';
import { INK, pack, Pix, ramp } from './pix';
import { RIDE_SIZE, STRIDE } from './rides';
import type { GameScene } from './scene';
import type { Stage } from './stage';

type Img = Phaser.GameObjects.Image;
const TAU = Math.PI * 2;
const WHITE = pack([255, 255, 255]);

// ---- pictures ----

/** A cloud that would rather sleep. */
function cloud(frame: number): Pix {
  const p = new Pix(104, 56);
  const c = ramp('#f6fbff', 0.5);
  const b = Math.sin((frame / 4) * TAU);
  for (const [x, y, r] of [[24, 34, 15], [42, 24, 18], [64, 25, 17], [82, 35, 14], [52, 37, 24]]) p.ball(x, y + b, r, r * 0.8, c);
  for (const x of [44, 64]) { p.line(x - 4, 31 + b, x, 33 + b, INK); p.line(x, 33 + b, x + 4, 31 + b, INK); }
  p.ball(54, 38 + b, 2 + frame % 2, 1.6 + frame % 2, [INK, INK]);
  for (const x of [38, 70]) p.ball(x, 37 + b, 3.4, 1.8, ramp('#ffb4c0'));
  return p.outline(0.5);
}
function valve(frame: number): Pix {
  const p = new Pix(46, 54);
  p.limb(23, 50, 23, 26, 6, 5, ramp('#8a94a8'), (_, y) => (y % 7 === 0 ? -0.3 : 0));
  p.ball(23, 49, 13, 4, ramp('#5a6478'));
  const red = ramp('#e8483a');
  for (let a = 0; a < TAU; a += 0.1) p.ball(23 + Math.cos(a) * 15, 18 + Math.sin(a) * 13, 2.6, 2.6, red);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + (frame / 4) * (TAU / 4); p.limb(23, 18, 23 + Math.cos(a) * 14, 18 + Math.sin(a) * 12, 2, 1.8, red); }
  p.ball(23, 18, 4, 4, ramp('#ffc83a'));
  return p.outline();
}
/** Stands in for somebody who has to be elsewhere. */
function statue(): Pix {
  const p = new Pix(34, 54);
  const c = ramp('#a8b0bc');
  const rough = { bump: (x: number, y: number) => (hash(x >> 1, y >> 1, 91) - 0.5) * 0.24 };
  p.ball(17, 50, 13, 3.6, ramp('#7a8290'));
  p.ball(17, 36, 9, 12, c, rough);
  for (const s of [-1, 1]) p.limb(17 + s * 8, 32, 17 + s * 10, 42, 3, 3, c);
  p.ball(17, 17, 11, 11, c, rough);
  for (const x of [13, 21]) p.line(x - 2, 17, x + 2, 17, INK);
  p.line(15, 23, 19, 23, INK);
  p.ball(13, 9, 5, 2, ramp('#7ab04a'));
  p.limb(23, 26, 28, 30, 2, 1, ramp('#7ab04a'));
  return p.outline();
}
function bed(hurt: boolean): Pix {
  const p = new Pix(76, 46);
  const quilt = ramp(hurt ? '#a86a8a' : '#ff9ac0');
  p.ball(38, 34, 32, 10, ramp('#c89a6a'));
  p.ball(16, 25, 12, 7, ramp('#ffffff', 0.5));
  p.ball(42, 27, 25, 11, quilt, { bump: (x, y) => (((x >> 3) + (y >> 3)) % 2 ? 0.16 : 0) });
  const fur = ramp('#f4f6fc', 0.6);
  p.ball(20, 18, 10, 9, fur);
  for (const x of [12, 27]) { p.ball(x, 10, 3.6, 3.6, fur); p.ball(x, 11, 1.8, 1.8, ramp('#ffb0b8')); }
  for (const d of [0, 3]) p.rect(17, 11 + d, 7, 1, ramp('#5a6478')[1]);
  if (hurt) { for (const x of [16, 24]) { p.ball(x, 19, 1.8, 2, [INK, INK]); } p.ball(20, 23, 2, 1.6, [INK, INK]); } else for (const x of [16, 24]) { p.line(x - 2, 18, x, 20, INK); p.line(x, 20, x + 2, 18, INK); }
  return p.outline();
}
/** A lantern with an appetite. */
function hungry(open: boolean): Pix {
  const p = new Pix(54, 72);
  const red = ramp('#f0482a');
  const gold = ramp('#ffc83a');
  p.limb(27, 2, 27, 12, 1.4, 1.4, ramp('#8a5a3c'));
  p.rect(18, 11, 19, 4, gold[3]);
  p.ball(27, 33, 23, 20, red, { bump: (x, y) => (Math.abs(x - 27) % 7 < 1 ? -0.2 : 0) + ((x - 27) ** 2 / 190 + (y - 33) ** 2 / 150 < 1 ? 0.24 : 0) });
  p.rect(18, 52, 19, 4, gold[3]);
  for (const x of [22, 27, 32]) p.line(x, 56, x, 66 + (x % 3), gold[2]);
  for (const x of [19, 35]) { p.ball(x, 29, 3.4, 4, [INK, INK]); p.set(x - 1, 27, WHITE); p.set(x, 27, WHITE); }
  if (open) { p.ball(27, 41, 8, 6, [INK, INK]); p.ball(27, 44, 5, 2.6, ramp('#ff8a9a')); } else { p.line(21, 41, 27, 43, INK); p.line(27, 43, 33, 41, INK); }
  return p.outline();
}
/** Whoever asks the questions: an owl behind a desk, far too old for this. */
function teacher(talk: boolean): Pix {
  const p = new Pix(66, 66);
  const c = ramp('#a87a4a');
  p.ball(33, 32, 17, 20, c, { bump: (x, y) => ((x * 2 + y * 3) % 9 === 0 ? -0.2 : 0) });
  p.ball(33, 38, 11, 12, ramp('#f0dcb4'));
  for (const s of [-1, 1]) { p.poly([[33 + s * 6, 14], [33 + s * 16, 5], [33 + s * 15, 20]], c); p.ball(33 + s * 7, 23, 7.4, 7.4, ramp('#fff8e8', 0.5)); p.ball(33 + s * 7, 23, 3.4, 3.6, [INK, INK]); p.set(33 + s * 7 - 1, 22, WHITE); for (let a = 0; a < TAU; a += 0.14) p.set(33 + s * 7 + Math.cos(a) * 8, 23 + Math.sin(a) * 8, ramp('#ffc83a')[3]); }
  p.poly([[30, 27], [36, 27], [33, talk ? 36 : 33]], ramp('#ff9a3a'));
  p.poly([[14, 8], [33, 1], [52, 8], [33, 14]], ramp('#3a3450'));
  p.line(50, 8, 52, 18, ramp('#ffc83a')[3]);
  p.poly([[4, 46], [62, 46], [60, 62], [6, 62]], ramp('#7a4a30'), (_, y) => 0.7 - (y % 6 === 0 ? 0.26 : 0));
  p.rect(2, 43, 62, 4, ramp('#b87a4a')[4]);
  p.rect(12, 39, 14, 4, WHITE);
  p.limb(48, 43, 52, 32, 1, 0.8, ramp('#ffffff', 0.5));
  return p.outline();
}
/** Seen from above, turning as it rolls. */
function lid(turn: number): Pix {
  const p = new Pix(52, 46);
  const c = ramp('#7a8490');
  p.ball(26, 24, 24, 20, c, { bump: (x, y) => { const a = Math.atan2(y - 24, x - 26) + (turn / 8) * (TAU / 8); const d = Math.hypot(x - 26, (y - 24) * 1.2); return (d > 19 && d < 21 ? -0.4 : 0) + (d < 18 && Math.abs(((a + TAU) % (TAU / 8)) - TAU / 16) < 0.1 ? -0.34 : 0) + (d < 6 ? 0.2 : 0); } });
  for (const x of [20, 32]) { p.ball(x, 21, 1.8, 2.2, [INK, INK]); p.set(x, 20, WHITE); }
  p.line(24, 27, 28, 27, INK);
  return p.outline();
}
/** A star that has grown legs. */
function runaway(frame: number): Pix {
  const p = new Pix(44, 44);
  const c = ramp('#ffe08a', 0.6);
  const s = Math.sin((frame / 4) * TAU) * 5;
  for (const [x, k] of [[17, s], [27, -s]]) { p.limb(x, 32, x + k, 40, 1.8, 1.6, ramp('#ffb04a')); p.ball(x + k + 1, 41, 3, 1.8, ramp('#ff6a5a')); }
  for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i / 5) * TAU; p.limb(22, 21, 22 + Math.cos(a) * 16, 21 + Math.sin(a) * 16, 7, 2, c); }
  p.ball(22, 21, 9, 9, c);
  for (const x of [20, 28]) { p.ball(x, 20, 1.8, 2.4, [INK, INK]); p.set(x, 19, WHITE); }
  p.ball(24, 25, 1.6, 1.2, [INK, INK]);
  return p.outline();
}
const PAINT: Record<string, (n: number) => Pix> = { cloud, valve, statue, bed: (n) => bed(!!n), hungry: (n) => hungry(!!n), teacher: (n) => teacher(!!n), lid, runaway };

// ---- on the stage ----

export class LegendView {
  private pool: Img[] = [];
  private used = 0;
  private ghosts: { boss: BeastId; x: number; y: number; t: number }[] = [];

  constructor(private s: GameScene, private stage: Stage) {}

  /** A sacred beast comes along for a moment. */
  come(boss: BeastId, x: number, y: number) { this.ghosts.push({ boss, x, y, t: 0 }); }

  private show(what: string, n: number, x: number, y: number, depth = y): Img {
    const key = `tale-${what}${n}`;
    if (!this.s.textures.exists(key)) this.s.textures.addCanvas(key, PAINT[what](n).canvas());
    return this.place(key, x, y, depth).setOrigin(0.5, 0.94);
  }
  private place(key: string, x: number, y: number, depth = y): Img {
    const img = this.pool[this.used] ?? (this.pool[this.used] = this.s.add.image(0, 0, key));
    this.used++;
    return img.setVisible(true).setTexture(key).setOrigin(0.5, 0.94).setScale(FINE).setPosition(x, y).setDepth(depth).setRotation(0).setAlpha(1).setFlipX(false).clearTint();
  }
  private cub(w: OpenWorld, s: Pick<TaleRun, 'id'>, x: number, y: number, now: number, running: boolean, left: boolean) {
    const frame = running ? Math.floor(now * 14) % STRIDE : -1;
    if (s.id === 'tiger') return this.place(mountArt(this.s, 'tabby', frame), x, y).setOrigin(0.5, RIDE_SIZE.foot / RIDE_SIZE.h).setScale(FINE * 0.62).setFlipX(left);
    void w;
    return this.show('runaway', running ? Math.floor(now * 12) % 4 : 0, x, y).setFlipX(left);
  }

  draw(w: OpenWorld, delta: number, now: number) {
    this.used = 0;
    const { floor } = this.s.fx;
    const near = (o: Point, r = 620) => w.players.some((p) => p.active && Math.hypot(p.x - o.x, p.y - o.y) < r);
    if (w.phase === 'explore' && !w.party) {
      for (const f of found(w)) {
        if (!near(f)) continue;
        const c = TALES[f.id].colour;
        const busy = w.tale?.id === f.id && w.tale.n === f.n;
        // A ring that breathes, and light going up, so that it is seen from afar.
        if (!busy) {
          const r = 34 + Math.sin(now * 2) * 2;
          floor.oval(f.x, f.y, r, r * 0.72, ink(c, 0.9), 2, (a) => Math.sin(a * 10 + now * 2) > -0.2);
          floor.oval(f.x, f.y, r + 7, (r + 7) * 0.72, ink(0xffffff, 0.35), 1);
          for (let i = 0; i < 7; i++) { const t = (now * 0.5 + i / 7) % 1; this.s.fx.over.dot(f.x + Math.sin(i * 2.4 + now) * 22, f.y - t * 120, ink(i % 2 ? 0xffffff : c, 1 - t), 2); }
          this.stage.word(`tale-${f.id}`, f.x, f.y - 74, f.chapter.name, '#fff0c0', 11);
          this.waiting(w, f.id, f.chapter.kind, f, now);
        } else if (w.tale) this.going(w, w.tale, c, now);
      }
      const at = w.tale ? null : roverAt(w);
      if (at && near(at)) {
        this.place(mountArt(this.s, 'cart', -1), at.x + 30, at.y + 4).setOrigin(0.5, RIDE_SIZE.foot / RIDE_SIZE.h);
        const key = bossArt(this.s, 'rover', 'move', Math.floor(now * 3), 0);
        const img = this.place(key, at.x - 12, at.y);
        img.setOrigin(0.5, bossFoot('rover', 0, img.height)).setScale(FINE * 0.72);
        floor.oval(at.x, at.y, 46, 30, ink(0xffb04a, 0.8), 2, (a) => Math.sin(a * 14 - now * 2) > 0);
        this.stage.word('rover', at.x, at.y - 76, roverWins(w) ? `${BOSSES.rover.name}（輸過 ${roverWins(w)} 次）` : BOSSES.rover.name, '#ffd08a', 11);
      }
    }
    this.ghosts = this.ghosts.filter((g) => (g.t += delta) < 1.7);
    for (const g of this.ghosts) {
      const k = g.t / 1.7;
      const key = bossArt(this.s, g.boss, k < 0.25 ? 'move' : 'act', Math.floor(g.t * 9), 1);
      const img = this.place(key, g.x - 120 + k * 240, g.y - 26 - Math.sin(k * Math.PI) * 44, g.y + 400);
      img.setOrigin(0.5, bossFoot(g.boss, 1, img.height)).setScale(FINE * 1.25).setAlpha(Math.min(1, k * 6, (1 - k) * 4) * 0.82);
      if (Math.random() < 0.6) this.s.puff(img.x + (Math.random() - 0.5) * 90, img.y - Math.random() * 70, 1, BOSSES[g.boss].colour, 50, 0.9);
    }
    for (let i = this.used; i < this.pool.length; i++) this.pool[i].setVisible(false);
  }

  /** Before it begins. */
  private waiting(w: OpenWorld, id: BeastId, kind: ChapterKind, at: Point, now: number) {
    switch (kind) {
      case 'shade': this.show('cloud', Math.floor(now * 3) % 4, at.x, at.y - 26, at.y + 60); break;
      case 'lever': for (const s of [-1, 1]) this.show('valve', 0, at.x + s * TALE.lever.apart, at.y + 6); break;
      case 'catch': this.cub(w, { id }, at.x, at.y, now, false, Math.sin(now) > 0); break;
      case 'guard': this.show('bed', 0, at.x, at.y + 8); break;
      case 'feed': this.show('hungry', Math.floor(now * 2) % 2, at.x, at.y - 4); break;
      case 'riddle': this.show('teacher', 0, at.x, at.y); break;
      case 'push': this.hole(at, now); break;
      case 'duel': {
        // Only an outline, until it has been woken.
        const img = this.place(bossArt(this.s, id, 'move', Math.floor(now * 3), 0), at.x, at.y);
        img.setOrigin(0.5, bossFoot(id, 0, img.height)).setTint(TALES[id].colour).setAlpha(0.42 + Math.sin(now * 2) * 0.12);
        break;
      }
    }
  }
  private hole(at: Point, now: number) {
    this.s.fx.floor.round(at.x, at.y, 0, TALE.push.r + 6, (d, a) => (d > TALE.push.r + 3 ? (Math.sin(a * 9 + now * 3) > 0 ? ink(0x8ad0c8, 0.95) : 0) : d > TALE.push.r - 2 ? ink(0x4a5660, 0.95) : ink(0x10161e, 0.85)), 0.8);
  }

  private going(w: OpenWorld, s: TaleRun, c: number, now: number) {
    const { floor, over } = this.s.fx;
    switch (s.kind) {
      case 'shade': {
        const under = w.players.some((p) => p.active && !p.downed && Math.hypot(p.x - s.at.x, p.y - s.at.y) < TALE.shade.r);
        floor.round(s.at.x, s.at.y, 0, TALE.shade.r, (d, _a, i, j) => (d > TALE.shade.r - 2 ? ink(under ? 0xa8ffd0 : 0xffffff, 0.9) : (i + j) & 1 ? ink(0x1b2636, 0.42) : ink(0x1b2636, 0.24)), 0.8);
        this.show('cloud', Math.floor(now * 4) % 4, s.at.x, s.at.y - 62 + Math.sin(now * 2) * 3, s.at.y + 400);
        if (under && Math.random() < 0.3) this.s.puff(s.at.x + (Math.random() - 0.5) * 60, s.at.y - 10, 1, 0xa8ffd0, 30, 0.9);
        break;
      }
      case 'lever': s.spots.forEach((v, i) => {
        const on = !!s.held[i];
        floor.oval(v.x, v.y, TALE.lever.r, TALE.lever.r * 0.72, ink(on ? 0x8ff0a0 : 0xffd27a, 0.95), 3, (a) => on || Math.sin(a * 8 + now * 3) > 0);
        this.show('valve', on ? Math.floor(now * 10) % 4 : 0, v.x, v.y - 8);
        if (s.statue === i) {
          this.show('statue', 0, v.x + 14, v.y + 8).setAlpha(Math.min(1, s.stays * 1.5));
          this.stage.word('statue', v.x + 14, v.y - 34, `${Math.ceil(s.stays)}`, '#ffe08a', 13);
        }
        if (on && Math.random() < 0.3) this.s.puff(v.x, v.y - 30, 1, 0xffffff, 60, 0.8);
      }); break;
      case 'catch': {
        const rest = s.breath < 0;
        floor.oval(s.at.x, s.at.y, 15, 10, ink(rest ? 0x8ff0a0 : 0xffffff, 0.8), rest ? 3 : 1);
        this.cub(w, s, s.at.x, s.at.y, now, !rest, s.to.x < s.at.x);
        if (rest) this.stage.word('pant', s.at.x, s.at.y - 42, '呼…呼…', '#ffffff', 11);
        break;
      }
      case 'guard': {
        const hurt = w.enemies.some((e) => Math.hypot(e.x - s.x, e.y - s.y) < TALE.guard.near);
        floor.oval(s.x, s.y, TALE.guard.near, TALE.guard.near * 0.76, ink(hurt ? 0xff6a6a : c, 0.85), 2, (a) => Math.sin(a * 16 + now * 2) > 0);
        this.show('bed', hurt ? 1 : 0, s.x + (hurt ? Math.sin(now * 40) : 0), s.y + 8);
        if (!hurt) this.stage.word('zzz', s.x + 18 + Math.sin(now * 2) * 3, s.y - 42, 'Z z z', '#d8ecff', 10);
        break;
      }
      case 'feed': {
        this.show('hungry', Math.floor(now * 4) % 2, s.x, s.y - 4);
        for (let i = 0; i < TALE.feed.need; i++) over.dot(s.x - 25 + i * 10, s.y + 10, ink(i < s.count ? 0x8ae05a : 0x4a3a40, 1), 5);
        break;
      }
      case 'riddle': {
        this.show('teacher', Math.floor(now * 5) % 2, s.x, s.y - 20);
        const r = RIDDLES[s.ask];
        this.stage.word('ask', s.x, s.y - 92, r[0], '#fff3d6', 15);
        s.spots.forEach((v, i) => {
          const right = s.order[i] === 0;
          const on = w.players.some((p) => p.active && Math.hypot(p.x - v.x, p.y - v.y) < TALE.riddle.r);
          const tint = s.verdict ? (right ? 0x8ff0a0 : 0xff6a6a) : on ? 0xffe08a : 0xd8d0e8;
          floor.round(v.x, v.y, 0, TALE.riddle.r, (d, _a, x, y) => (d > TALE.riddle.r - 2.5 ? ink(tint, 1) : (x + y) & 1 ? ink(tint, on || s.verdict ? 0.5 : 0.22) : 0), 0.8);
          this.stage.word(`answer${i}`, v.x, v.y + 2, r[1 + s.order[i]], s.verdict ? (right ? '#a8ffb8' : '#ff9a9a') : '#ffffff', 13);
        });
        if (!s.verdict) this.stage.word('clock', s.x, s.y - 74, `${Math.ceil(s.breath)}`, s.breath < 4 ? '#ff8a8a' : '#ffe08a', 14);
        break;
      }
      case 'push': {
        this.hole(s, now);
        const gap = Math.hypot(s.x - s.at.x, s.y - s.at.y);
        // Dots show which way it has to go.
        for (let d = 30; d < gap - 20; d += 18) over.dot(s.at.x + ((s.x - s.at.x) * d) / gap, s.at.y + ((s.y - s.at.y) * d) / gap, ink(0xffe08a, 0.6 + 0.4 * Math.sin(now * 6 - d * 0.1)), 3);
        floor.round(s.at.x, s.at.y, TALE.push.r + 3, TALE.push.r + 9 + Math.sin(now * 5) * 2, () => ink(0xffe08a, 0.9), 0.8);
        this.show('lid', Math.floor(s.breath / 5) % 8, s.at.x, s.at.y + 20, s.at.y);
        break;
      }
      case 'duel': break;
    }
  }
}
