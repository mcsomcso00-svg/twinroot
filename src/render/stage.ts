// What fights, duels and celebrations put on the ground and into the air: seals, ground that drains, the ring of a duel,
// fireworks, hidden places and speech bubbles. It only reads the simulation.
import type Phaser from 'phaser';
import { DUEL, PARTY } from '../data/joy';
import { ACT } from '../data/secrets';
import { GIFT, GROUND, HARSH, SEAL } from '../data/trials';
import { hasGift, spiky } from '../sim/gifts';
import { harshOf, heatNow, marked } from '../sim/harsh';
import { hash } from '../sim/noise';
import { OpenWorld } from '../sim/openworld';
import { lamp, type Seal } from '../sim/seals';
import { actOf, isNight, nookOf } from '../sim/secrets';
import type { World } from '../sim/world';
import { blend, ink } from './layer';
import { LegendView } from './legend';
import type { GameScene } from './scene';

const TAU = Math.PI * 2;
const SKY = 100000;
const FONT = '"Microsoft JhengHei", "PingFang TC", "Noto Sans TC", sans-serif';
const CONFETTI = [0xff6a9a, 0xffd24a, 0x5ac8f0, 0x8ad86a, 0xc88aff, 0xffffff];
const SEALED = 0xffe08a;
const DONE = 0x8ff0a0;

interface Bubble { text: Phaser.GameObjects.Text; x: number; y: number; who: number; t: number; life: number }

export class Stage {
  private words = new Map<string, { text: Phaser.GameObjects.Text; used: boolean }>();
  private bubbles: Bubble[] = [];
  /** Cells of the arena that take part in the present turn. */
  private cells: { key: string; list: [number, number][] } = { key: '', list: [] };
  private nextRocket = 0;

  legend: LegendView;

  constructor(private s: GameScene) { this.legend = new LegendView(s, this); }

  draw(w: World, delta: number, now: number) {
    for (const o of this.words.values()) o.used = false;
    this.ground(w, now);
    for (const e of w.lords) {
      if (e.hidden) continue;
      const size = w.radius(e);
      if (spiky(w, e)) for (let i = 0; i < 14; i++) {
        // Thorns stand out while hitting it would hurt.
        const a = (i / 14) * TAU + now * 0.8;
        const [c, n] = [Math.cos(a), Math.sin(a) * 0.8];
        const out = size * (1.75 + Math.sin(now * 14 + i) * 0.12);
        this.s.over.fillStyle(0xff4a5a, 0.95).fillTriangle(e.x + c * size - n * 3, e.y - size * 0.7 + n * size + c * 3, e.x + c * size + n * 3, e.y - size * 0.7 + n * size - c * 3, e.x + c * out, e.y - size * 0.7 + n * out);
      }
      const aura = hasGift(e, 'burn') ? 0xff7a30 : hasGift(e, 'cold') ? 0x9adcff : 0;
      if (aura) this.s.fx.floor.oval(e.x, e.y, GIFT.aura + (aura === 0xff7a30 ? 0 : 30), (GIFT.aura + (aura === 0xff7a30 ? 0 : 30)) * 0.9, ink(aura, 0.75), 1, (a) => Math.sin(a * 9 + now * 3) > 0.1);
    }
    if (w.seal) this.seal(w, w.seal, now);
    if (w instanceof OpenWorld) {
      this.nook(w, now);
      this.legend.draw(w, delta, now);
      this.duel(w, now);
      this.party(w, now);
    }
    for (const [k, o] of this.words) if (!o.used) { o.text.destroy(); this.words.delete(k); }
    this.talk(w, delta);
  }

  /** A word that stays for as long as it is asked for in every frame. */
  word(key: string, x: number, y: number, label: string, colour: string, size: number, depth = SKY + 1) {
    let o = this.words.get(key);
    if (!o) {
      o = { used: true, text: this.s.add.text(0, 0, '', { fontFamily: FONT, fontSize: '10px', fontStyle: 'bold', stroke: '#1b1626', strokeThickness: 3, resolution: 6 }).setOrigin(0.5) };
      this.words.set(key, o);
    }
    o.used = true;
    if (o.text.text !== label) o.text.setText(label);
    if (o.text.style.color !== colour) o.text.setColor(colour);
    o.text.setPosition(x, y).setScale(size / 10).setDepth(depth);
  }

  // ---- ground that drains ----

  private ground(w: World, now: number) {
    const h = harshOf(w);
    if (!h) return;
    const { turn, heat, k } = heatNow(w);
    if (heat === 'cool') return;
    const f = w.field;
    const key = `${h.kind}${turn}${Math.round(f.x)},${Math.round(f.y)}`;
    const { cell } = GROUND;
    if (key !== this.cells.key) {
      const list: [number, number][] = [];
      const n = Math.ceil(f.r / cell);
      for (let j = -n; j < n; j++) for (let i = -n; i < n; i++) {
        const [x, y] = [(i + 0.5) * cell, (j + 0.5) * cell];
        if (Math.hypot(x, y) < f.r + cell * 0.2 && marked(h.kind, turn, x, y, f.r)) list.push([x, y]);
      }
      this.cells = { key, list };
    }
    const g = this.s.floor;
    const hot = heat === 'hot';
    const pale = blend(h.colour, 0xffffff, 0.45);
    const blink = hot ? 1 : 0.35 + 0.65 * Number(Math.sin(k * k * 46) > 0);
    for (const [cx, cy] of this.cells.list) {
      const [x, y] = [f.x + cx - cell / 2, f.y + cy - cell / 2];
      if (hot) {
        // It bubbles: a few lumps of light that wander about in every cell.
        g.fillStyle(blend(h.colour, 0x2a1030, 0.35), 0.72).fillRect(x + 1, y + 1, cell - 2, cell - 2);
        g.fillStyle(h.colour, 0.6 + Math.sin(now * 6 + cx) * 0.12).fillRect(x + 4, y + 4, cell - 8, cell - 8);
        for (let i = 0; i < 3; i++) {
          const t = (now * 0.9 + hash(cx | 0, cy | 0, i)) % 1;
          const size = 3 + t * 4;
          g.fillStyle(pale, 0.85 * (1 - t)).fillRect(x + 5 + hash(cx | 0, cy | 0, i + 5) * (cell - 15), y + 6 + hash(cx | 0, cy | 0, i + 9) * (cell - 16) - t * 5, size, size);
        }
        if (Math.random() < 0.012) this.s.puff(x + cell / 2, y + cell / 2, 2, h.colour, 36, 0.7);
      } else {
        const inset = 2 + (1 - k) * (cell / 2 - 5);
        g.fillStyle(h.colour, 0.2 * blink).fillRect(x + 1, y + 1, cell - 2, cell - 2);
        g.lineStyle(2, pale, 0.95 * blink).strokeRect(x + 2, y + 2, cell - 4, cell - 4);
        g.fillStyle(h.colour, 0.34 * blink).fillRect(x + inset, y + inset, cell - inset * 2, cell - inset * 2);
      }
      if (this.s.fx.lit) for (const [a, b, c, d] of [[0, 0, 1, 0], [1, 0, 1, 1], [1, 1, 0, 1], [0, 1, 0, 0]]) this.s.fx.signal.line(x + 2 + a * (cell - 4), y + 2 + b * (cell - 4), x + 2 + c * (cell - 4), y + 2 + d * (cell - 4), ink(pale, blink));
    }
  }

  // ---- seals ----

  private plate(x: number, y: number, r: number, on: boolean, now: number, left = 1) {
    const c = on ? DONE : SEALED;
    const { floor } = this.s.fx;
    floor.round(x, y, 0, r + 3, (d, a, i, j) => {
      if (d > r) return ink(0x1b1626, 0.75);
      if (d > r - 2.6) return on && (a + Math.PI) / TAU > left ? ink(0x5a4a6a) : ink(blend(c, 0xffffff, 0.35));
      return ((i + j + Math.floor(now * 8)) & 7) < 2 ? ink(c, 0.75) : ink(blend(c, 0x2a1a3a, on ? 0.35 : 0.6), 0.85);
    }, 0.86);
    if (this.s.fx.lit) this.s.fx.signal.oval(x, y, r, r * 0.86, ink(c));
    // A light above it, so it is found from the other side of the ring.
    if (!on) for (let n = 0; n < 16; n++) if ((n + Math.floor(now * 16)) % 4 < 2) this.s.fx.over.dot(x, y - 8 - n * 4, ink(c, 0.8 - n * 0.045), n < 5 ? 2 : 1);
  }

  private seal(w: World, s: Seal, now: number) {
    const boss = w.enemies.find((e) => e.id === s.boss);
    if (!boss) return;
    const { fx, over } = this.s;
    const waiting = s.t === 0;
    // A chain of light closes round the boss.
    const size = w.radius(boss) * 1.9;
    if (!boss.hidden) for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + now * 1.4;
      const [x, y] = [boss.x + Math.cos(a) * size, boss.y - size * 0.35 + Math.sin(a) * size * 0.42];
      if (Math.sin(a) > -0.2) over.fillStyle(0x1b1626, 0.9).fillRect(x - 5.2, y - 3.4, 10.4, 6.8).fillStyle(i % 2 ? SEALED : 0xffffff, 1).fillRect(x - 3.8, y - 2, 7.6, 4);
    }
    if (waiting) return;
    switch (s.kind) {
      case 'plates': for (const o of s.spots) this.plate(o.x, o.y, SEAL.plate, o.on, now); break;
      case 'together': for (const o of s.spots) this.plate(o.x, o.y, SEAL.plate, o.on, now, o.v / SEAL.stay); break;
      case 'order': case 'memory': s.spots.forEach((o, i) => {
        this.plate(o.x, o.y, SEAL.plate, o.on, now);
        const told = s.kind === 'order' || o.on || s.beat < 3;
        this.word(`n${i}`, o.x, o.y - 1, told ? String(o.n) : '？', told ? '#ffffff' : '#c9c2d8', 17, o.y - 14);
      }); break;
      case 'lure': {
        const [o] = s.spots;
        fx.floor.round(o.x, o.y, 0, SEAL.lure, (d, a, i, j) => {
          if (d > SEAL.lure - 2.5) return ink(0xffffff, 0.95);
          if (d < SEAL.lure * s.done) return ink(DONE, 0.6);
          return ((d + now * 34) % 17) < 3 && Math.sin(a * 10) > -0.2 ? ink(SEALED, 0.85) : ((i + j) & 3) === 0 ? ink(SEALED, 0.35) : 0;
        });
        const top = o.y - 30 + Math.sin(now * 5) * 4;
        over.fillStyle(0x1b1626, 0.9).fillTriangle(o.x - 10, top - 13, o.x + 10, top - 13, o.x, top + 4).fillStyle(SEALED, 1).fillTriangle(o.x - 7, top - 11, o.x + 7, top - 11, o.x, top);
        break;
      }
      case 'ring': {
        const [o] = s.spots;
        fx.floor.round(o.x, o.y, 0, SEAL.ring, (d, a, i, j) => {
          if (d > SEAL.ring - 2.6) return (a + Math.PI) / TAU < s.done ? ink(DONE) : ink(0xfff6d0);
          return ((i + j) & 1) === 0 ? ink(0xfff0b0, 0.5) : ink(0xfff0b0, 0.25);
        });
        over.fillStyle(0xfff4c0, 0.09).fillPoints([{ x: o.x - 13, y: o.y - 270 }, { x: o.x + 13, y: o.y - 270 }, { x: o.x + SEAL.ring, y: o.y }, { x: o.x - SEAL.ring, y: o.y }] as Phaser.Math.Vector2[], true);
        break;
      }
      case 'lights': case 'carry': s.spots.forEach((o, i) => {
        if (o.on) return;
        const c = s.kind === 'carry' ? 0xffc14a : 0x9ae8ff;
        const y = o.y - 8 + Math.sin(now * 6 + i) * 2;
        fx.floor.round(o.x, o.y, 0, 9, () => ink(c, 0.35), 0.5);
        fx.spark(o.x, y, 9, c, now);
        over.fillStyle(c, 0.4).fillCircle(o.x, y, 7).fillStyle(0xffffff, 1).fillCircle(o.x, y, 3.6);
        if (Math.random() < 0.3) this.s.puff(o.x, y, 1, c, 20, 0.5);
      }); break;
      case 'pillars': for (const e of w.enemies) {
        if (e.kin !== s.boss || e.kind !== 'totem' || e.hp <= 0) continue;
        fx.floor.oval(e.x, e.y, 20, 10, ink(SEALED), 2, (a) => Math.sin(a * 6 + now * 5) > -0.2);
        if (Math.random() < 0.3) this.s.puff(e.x + (Math.random() - 0.5) * 16, e.y - 6, 1, SEALED, 40, 0.8);
        // A thread to the one it protects.
        for (let n = 0; n < 20; n++) { const k = (n / 20 + now * 0.5) % 1; fx.over.dot(e.x + (boss.x - e.x) * k, e.y - 26 + (boss.y - 14 - e.y + 26) * k - Math.sin(k * Math.PI) * 18, ink(SEALED, 0.75), n % 4 ? 1 : 2); }
      } break;
      case 'freeze': {
        // A traffic light over its head.
        const state = lamp(s);
        const [x, y] = [boss.x, boss.y - size - 58];
        over.fillStyle(0x1b1626, 0.95).fillRect(x - 25, y - 11, 50, 22).fillStyle(0x3a3448, 1).fillRect(x - 23, y - 9, 46, 18);
        (['red', 'amber', 'green'] as const).forEach((l, i) => {
          const c = { red: 0xff3a4a, amber: 0xffc83a, green: 0x5af07a }[l];
          over.fillStyle(l === state ? c : blend(c, 0x1b1626, 0.75), 1).fillCircle(x - 14 + i * 14, y, 5.6);
          if (l === state) over.fillStyle(c, 0.3).fillCircle(x - 14 + i * 14, y, 10);
        });
        this.word('lamp', x, y - 19, state === 'red' ? '不要動！' : state === 'amber' ? '準備停…' : '走！', state === 'red' ? '#ff8a8a' : state === 'amber' ? '#ffe08a' : '#a8ffb8', 12);
        for (const p of w.players) if (p.active && state === 'red') fx.floor.oval(p.x, p.y, 15, 8, ink(0xff3a4a), 2);
        break;
      }
      default: break;
    }
  }

  // ---- hidden places ----

  private nook(w: OpenWorld, now: number) {
    const at = nookOf(w);
    if (!at || w.phase !== 'explore' || w.party) return;
    const near = Math.min(...w.players.filter((p) => p.active).map((p) => Math.hypot(p.x - at.x, p.y - at.y)), 9999);
    if (near > 460) return;
    const act = actOf(w);
    const asleep = act === 'night' && !isNight(w.time);
    const c = asleep ? 0x8a84c0 : w.secret.stage === 3 ? 0xff6a8a : 0xf0b0ff;
    const strong = 1 - Math.min(1, near / 460) * 0.6;
    this.s.fx.floor.round(at.x, at.y, 0, ACT.r, (d, a, i, j) => {
      if (d > ACT.r - 1.8) return Math.sin(a * 12 + now * 2) > 0 ? ink(c, strong) : 0;
      const star = Math.abs(((a + now * 0.3 + TAU * 2) % (TAU / 5)) - TAU / 10) < 0.14;
      return star && ((i + j) & 1) ? ink(c, 0.8 * strong) : ((i * 3 + j * 5) & 15) === 0 ? ink(0xffffff, 0.5 * strong) : 0;
    }, 0.72);
    if (!asleep && Math.random() < 0.3) this.s.puff(at.x + (Math.random() - 0.5) * 50, at.y + (Math.random() - 0.5) * 30, 1, c, 24, 1.3);
    const share = act === 'still' || act === 'night' ? w.secret.t / ACT.still : act === 'jump' ? w.secret.n / ACT.jumps : act === 'roll' ? w.secret.n / ACT.rolls : 0;
    if (share > 0) this.s.fx.over.oval(at.x, at.y - 46, 9, 9, ink(0xffffff), 3, (a) => (a + Math.PI) / TAU < share);
  }

  // ---- a duel ----

  private duel(w: OpenWorld, now: number) {
    const d = w.duel;
    if (!d || d.state === 'ask') return;
    this.s.fx.floor.oval(d.x, d.y, d.r, d.r, ink(0xffffff, 0.9), 3, (a) => Math.sin(a * 40 + now * 4) > 0);
    this.s.fx.floor.oval(d.x, d.y, d.r + 6, d.r + 6, ink(0xffb04a, 0.8), 2, (a) => Math.cos(a) < 0);
    this.s.fx.floor.oval(d.x, d.y, d.r + 6, d.r + 6, ink(0x4fd6c4, 0.8), 2, (a) => Math.cos(a) >= 0);
    if (d.state === 'count') { const n = Math.ceil(d.t); this.word('count', d.x, d.y - 44, String(n), '#fff3d6', 40 + (d.t % 1) * 26); }
    if (d.state === 'on' && d.t < 0.8) this.word('count', d.x, d.y - 44, '開打！', '#ff8a6a', 40 - d.t * 14);
    if (d.state === 'over' && d.winner !== null) {
      const p = w.players[d.winner];
      this.word('win', p.x, p.y - 58 - Math.abs(Math.sin(now * 5)) * 5, '贏了！', '#ffe08a', 16);
      if (Math.random() < 0.7) this.s.puff(p.x + (Math.random() - 0.5) * 60, p.y - 50, 2, CONFETTI[Math.floor(Math.random() * CONFETTI.length)], 50, 1);
      if (d.t < DUEL.over && Math.random() < 0.05) this.s.fx.burst(p.x + (Math.random() - 0.5) * 120, p.y - 70, 34, CONFETTI[Math.floor(Math.random() * 5)]);
    }
  }

  // ---- after a boss: a dance floor, then fireworks ----

  private party(w: OpenWorld, now: number) {
    const o = w.party;
    if (!o) return;
    const { floor, fx } = this.s;
    if (o.t < PARTY.dance) {
      const beat = Math.floor(o.t / 0.47);
      const tile = 26;
      const open = Math.min(1, o.t * 2.5);
      for (let j = -3; j <= 3; j++) for (let i = -5; i <= 5; i++) {
        if (Math.hypot(i, j * 1.5) > 5.6 * open) continue;
        const c = CONFETTI[Math.floor(hash(i, j, beat) * 5)];
        const [x, y] = [o.x + (i - 0.5) * tile, o.y + (j - 0.5) * tile * 0.7];
        floor.fillStyle(blend(c, 0x1b1626, 0.25), 0.9).fillRect(x, y, tile - 1.5, tile * 0.7 - 1.5);
        floor.fillStyle(blend(c, 0xffffff, 0.35), (i + j + beat) % 2 ? 0.85 : 0.25).fillRect(x + 3, y + 3, tile - 7.5, tile * 0.7 - 7.5);
      }
      // Two moving spotlights and a mirror ball.
      for (const k of [-1, 1]) {
        const x = o.x + Math.sin(now * 1.7 * k) * 80;
        this.s.over.fillStyle(CONFETTI[(beat + (k > 0 ? 2 : 0)) % 5], 0.12).fillPoints([{ x: o.x + k * 70 - 5, y: o.y - 190 }, { x: o.x + k * 70 + 5, y: o.y - 190 }, { x: x + 34, y: o.y + 8 }, { x: x - 34, y: o.y + 8 }] as Phaser.Math.Vector2[], true);
      }
      const by = o.y - 128 + Math.max(0, 1 - o.t * 2) * -80;
      this.s.over.lineStyle(1, 0xffffff, 0.7).lineBetween(o.x, by - 100, o.x, by - 14).fillStyle(0x6a7090, 1).fillCircle(o.x, by, 14);
      for (let n = 0; n < 22; n++) { const [a, b] = [hash(n, 1, 6) * 2 - 1, hash(n, 2, 6) * 2 - 1]; if (a * a + b * b < 0.86) this.s.over.fillStyle(CONFETTI[Math.floor(hash(n, 3, Math.floor(now * 6)) * 6)], 0.95).fillRect(o.x + a * 12 - 1.5, by + b * 12 - 1.5, 3, 3); }
      if (Math.random() < 0.5) this.s.puff(o.x + (Math.random() - 0.5) * 220, o.y - 90 - Math.random() * 40, 1, CONFETTI[Math.floor(Math.random() * 6)], 26, 1.6);
      for (const p of w.players) if (p.active && Math.floor(now * 4 + p.id * 2) !== Math.floor((now - 0.016) * 4 + p.id * 2)) this.s.note(p.x + (Math.random() - 0.5) * 36, p.y - 40);
      return;
    }
    if (now < this.nextRocket) return;
    this.nextRocket = now + 0.16 + Math.random() * 0.14;
    const c = CONFETTI[Math.floor(Math.random() * 5)];
    const [x, y] = [o.x + (Math.random() - 0.5) * 320, o.y - 40 - Math.random() * 110];
    fx.burst(x, y, 34 + Math.random() * 34, c);
    this.s.puff(x, y, 26, c, 190, 1.2);
  }

  // ---- speech bubbles ----

  say(x: number, y: number, label: string, who: number) {
    // One mouth, one bubble.
    this.bubbles = this.bubbles.filter((b) => { if (b.who !== who || who === -1) return true; b.text.destroy(); return false; });
    if (this.bubbles.length > 4) this.bubbles.shift()!.text.destroy();
    const text = this.s.add.text(0, 0, label, {
      fontFamily: FONT, fontSize: '9px', fontStyle: 'bold', color: '#2a2036', align: 'center', resolution: 6, lineSpacing: 1, wordWrap: { width: 118, useAdvancedWrap: true },
    }).setOrigin(0.5, 1).setDepth(SKY + 3);
    this.bubbles.push({ text, x, y, who, t: 0, life: 2.4 + label.length * 0.09 });
  }

  private talk(w: World, delta: number) {
    this.bubbles = this.bubbles.filter((b) => {
      b.t += delta;
      if (b.t < b.life) return true;
      b.text.destroy();
      return false;
    });
    for (const b of this.bubbles) {
      // It follows whoever said it.
      const e = b.who > 0 ? w.enemies.find((o) => o.id === b.who) : null;
      const p = b.who <= -10 ? w.players[-10 - b.who] : null;
      if (e) { b.x = e.x; b.y = e.y - w.radius(e) * 3 - 8; }
      if (p) { b.x = p.x; b.y = p.y - 40; }
      const pop = Math.min(1, b.t * 7) * Math.min(1, (b.life - b.t) * 6);
      const [tw, th] = [b.text.width * pop + 10, b.text.height * pop + 6];
      const g = this.s.talk;
      const [x, y] = [b.x, b.y];
      g.fillStyle(0x1b1626, 1).fillRoundedRect(x - tw / 2 - 1.5, y - th - 1.5, tw + 3, th + 3, 6).fillTriangle(x - 6, y, x + 6, y, x, y + 8);
      g.fillStyle(0xfffaf0, 1).fillRoundedRect(x - tw / 2, y - th, tw, th, 5).fillTriangle(x - 4, y - 0.5, x + 4, y - 0.5, x, y + 5.5);
      b.text.setPosition(x, y - 3).setScale(pop);
    }
  }
}

/** The name of the ground of a fight, for the interface. */
export const groundOf = (w: World) => { const h = harshOf(w); return h ? HARSH[w.lords[0].boss!].name : ''; };
