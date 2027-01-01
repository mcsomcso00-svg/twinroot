// Everything in a land that is there to be found: villages, places off the road and the parts of its task.
// Also what the players call up: rain, meteors, snares, helpers and lightning.
import { grain, ink } from './layer';
import type Phaser from 'phaser';
import { CLOCK, HOLD, RACE, STARFALL, TOTEM } from '../data/land';
import type { Feature } from '../sim/map';
import type { OpenWorld } from '../sim/openworld';
import { handOf, notches, notchOf } from '../sim/quests';
import { hash } from '../sim/noise';
import type { World } from '../sim/world';
import { FINE } from './art';
import type { GameScene } from './scene';

type Img = Phaser.GameObjects.Image;
const TAU = Math.PI * 2;
const TINTS = [0xffb04a, 0x4fd6c4] as const;
const NEAR = 620;

export class Sights {
  private pics: Img[][] = [];
  private lamps: (Img | null)[] = [];
  private tasks: Img[] = [];
  private lights: Img[] = [];
  private bowl: Img | null = null;
  private marks: number[] = [];
  private glow: Img[] = [];

  constructor(private s: GameScene, private w: OpenWorld) {
    const { land, plan } = w;
    this.pics = land.features.map((f, i) => this.build(f, i));
    const { kind } = plan.quest;
    if (kind === 'trail') this.tasks = land.tasks.map((t) => s.stand(t.x, t.y, 'cocoon0', 1));
    if (kind === 'beacons') this.tasks = land.tasks.map((t) => s.stand(t.x, t.y, 'beacon00', 1.2));
    if (kind === 'dial') {
      this.marks = notches(w);
      this.tasks = land.tasks.map((t, i) => s.stand(t.x, t.y, `pillar${this.marks[i]}0`, 1));
    }
    if (kind === 'lights') {
      this.bowl = s.stand(land.home.x, land.home.y, 'brazier00', 1.4);
      this.lights = land.tasks.map((t) => s.stand(t.x, t.y, 'glimmer0', 0.5));
    }
    if (kind === 'clocks') this.tasks = land.tasks.map((t) => s.stand(t.x, t.y, 'bigclock0', 1.6));
    if (kind === 'stars') this.tasks = land.tasks.map((t) => s.lay(t.x, t.y, 'starfloor0').setDepth(s.floor.depth - 0.1));
    if (kind === 'sheep') { this.bowl = s.lay(land.home.x, land.home.y, 'fold'); this.lights = land.tasks.map((t, i) => s.stand(t.x, t.y, `sheep${i % 5}0`, 0.7)); }
    if (kind === 'beacons' || kind === 'lights') this.glow = land.tasks.map((t) => s.lit(3, t.x, t.y - 30, kind === 'lights' ? 0xc8a0ff : 0x7fe0ff));
  }

  private build(f: Feature, i: number): Img[] {
    const { s } = this;
    this.lamps[i] = null;
    switch (f.kind) {
      case 'house': {
        const img = s.stand(f.x, f.y + 6, `house${this.w.landIndex}-${f.variant % 3}`, 3.4);
        s.tall.push(img);
        this.lamps[i] = s.lit(2.2, f.x, f.y - 18);
        return [img];
      }
      case 'folk': return [s.stand(f.x, f.y, `folk${f.variant % 5}0`, 0.7)];
      case 'smith': this.lamps[i] = s.lit(1.8, f.x + 12, f.y - 18, 0xff9a50); return [s.stand(f.x, f.y, 'smith0', 1.4)];
      case 'fire': {
        this.lamps[i] = s.lit(3, f.x, f.y - 8, 0xffb060);
        const flame = s.stand(f.x, f.y, 'fire0', 0.7);
        return [s.stand(f.x, f.y + 4, 'kettle', 0.9).setDepth(f.y - 1), flame];
      }
      case 'bath': return [s.lay(f.x, f.y, 'bath0')];
      case 'well': return [s.stand(f.x, f.y, 'well', 1.4)];
      case 'cage': this.lamps[i] = s.lit(1.6, f.x, f.y - 20, 0xe8ff9a); return [s.stand(f.x, f.y, 'cage00', 1.1)];
      case 'totem': this.lamps[i] = s.lit(2.4, f.x, f.y - 30, 0xff8a50); { const img = s.stand(f.x, f.y, 'totem00', 1.1); s.tall.push(img); return [img]; }
      case 'race': return [s.stand(f.x, f.y, 'race0', 0.8)];
      case 'bells': return f.spots!.map((p) => s.stand(p.x, p.y, 'bell00', 1));
      case 'dig': return [s.lay(f.x, f.y, 'dig')];
      case 'spark': this.lamps[i] = s.lit(1.1, f.x, f.y - 8, 0xa8e8ff); return [s.stand(f.x, f.y, 'dew0', 0.4)];
      case 'tower': { const img = s.stand(f.x, f.y, 'tower', 1.7); s.tall.push(img); return [img]; }
    }
  }

  move(now: number, x: number, y: number) {
    const { w, s } = this;
    const near = (p: { x: number; y: number }, r = NEAR) => Math.abs(p.x - x) < r && Math.abs(p.y - y) < r;
    const beat = (speed: number, i: number) => Math.floor(now * speed + i * 0.37) % 2;
    w.land.features.forEach((f, i) => {
      if (!near(f)) return;
      const [img, second] = this.pics[i];
      const lamp = this.lamps[i];
      const found = w.found.has(i);
      switch (f.kind) {
        case 'house': lamp!.setAlpha(s.dark * 0.5); break;
        case 'folk': img.setTexture(`folk${f.variant % 5}${beat(1.6, i)}`).setFlipX(w.players.some((p) => p.active && Math.hypot(p.x - f.x, p.y - f.y) < 90 && p.x < f.x)); break;
        case 'smith': {
          const down = beat(2.2, i);
          if (down && img.texture.key === 'smith0') s.puff(f.x + 13, f.y - 24, 4, 0xffc060, 60, 0.35);
          img.setTexture(`smith${down}`);
          lamp!.setAlpha(0.2 + s.dark * 0.4);
          break;
        }
        case 'fire': {
          const hot = w.time >= (w.around.ready[i] ?? 0);
          second.setVisible(hot).setTexture(`fire${Math.floor(now * 9) % 6}`).setScale(FINE * 0.8);
          lamp!.setAlpha(hot ? 0.15 + s.dark * 0.35 : 0);
          if (hot && Math.random() < 0.1) s.puff(f.x, f.y - 32, 1, 0xe8e0f0, 14, 1);
          break;
        }
        case 'bath':
          img.setTexture(`bath${beat(1.5, i)}`);
          if (Math.random() < 0.14) s.puff(f.x + (Math.random() - 0.5) * 60, f.y + (Math.random() - 0.5) * 36, 1, 0xe8fcff, 16, 1.4);
          break;
        case 'well': if (Math.random() < 0.05) s.puff(f.x + (Math.random() - 0.5) * 20, f.y - 24, 1, 0xffe08a, 16, 0.9); break;
        case 'cage':
          img.setTexture(`cage${+found}${beat(3, i)}`);
          lamp!.setAlpha(found ? 0 : 0.2 + s.dark * 0.3);
          break;
        case 'totem': {
          const awake = w.around.frenzy?.index === i;
          img.setTexture(`totem${+awake}${beat(6, i)}`);
          lamp!.setAlpha(awake ? 0.6 : 0);
          if (!awake) break;
          s.floor.lineStyle(2, 0xff8a50, 0.4 + Math.sin(now * 5) * 0.15).strokeCircle(f.x, f.y, TOTEM.r);
          if (Math.random() < 0.6) s.puff(f.x + (Math.random() - 0.5) * 26, f.y - 20 - Math.random() * 40, 1, 0xff9a50, 40, 0.7);
          break;
        }
        case 'race': img.setTexture(`race${+found}`); break;
        case 'bells': [img, second].forEach((b, k) => b.setTexture(`bell${found || (w.around.bells[i]?.[k] ?? 0) > 0 ? 1 : 0}${beat(8, 0)}`)); break;
        case 'dig': img.setVisible(!found); break;
        case 'spark':
          img.setVisible(!found).setTexture(`dew${beat(2, i)}`);
          lamp!.setAlpha(found ? 0 : 0.35 + Math.sin(now * 3 + i) * 0.12);
          if (!found && Math.random() < 0.06) s.puff(f.x, f.y - 10, 1, 0xc8f0ff, 16, 0.8);
          break;
        default: break;
      }
    });
    this.race(now);
    this.quest(now, near, beat);
  }

  private race(now: number) {
    const r = this.w.around.race;
    if (!r) return;
    const { s } = this;
    const spots = this.w.land.features[r.index].spots!;
    spots.slice(r.next, r.next + 3).forEach((p, n) => {
      const a = [1, 0.45, 0.2][n];
      const beat = 1 + Math.sin(now * 6) * 0.08;
      s.floor.lineStyle(2.4, 0xffe27a, a).strokeCircle(p.x, p.y, RACE.r * beat);
      s.over.fillStyle(0xffe27a, a * 0.8).fillCircle(p.x, p.y - 14 + Math.sin(now * 4) * 3, 6);
      s.over.fillStyle(0xffffff, a).fillCircle(p.x, p.y - 14 + Math.sin(now * 4) * 3, 3);
      if (n === 0) s.puff(p.x + (Math.random() - 0.5) * 20, p.y - 10, 1, 0xffe9a0, 30, 0.6);
    });
  }

  private quest(now: number, near: (p: { x: number; y: number }, r?: number) => boolean, beat: (speed: number, i: number) => number) {
    const { w, s } = this;
    const { kind } = w.plan.quest;
    const { tasks, trails, home } = w.land;
    if (kind === 'trail') {
      const at = w.tasks.indexOf(false);
      tasks.forEach((t, i) => { if (near(t)) this.tasks[i].setTexture(w.tasks[i] ? 'cocoonC' : `cocoon${beat(1.8, i)}`); });
      // The silk that shows the way, as far as it has been followed.
      const upTo = at < 0 ? trails.length - 1 : at;
      for (let n = 0; n <= upTo; n++) {
        const fresh = n === upTo;
        trails[n].forEach((p, i) => {
          const next = trails[n][i + 1];
          if (!next || !near(p)) return;
          s.floor.lineStyle(1.4, 0xf0eaff, fresh ? 0.7 : 0.25).lineBetween(p.x, p.y, next.x, next.y);
          s.floor.lineStyle(0.8, 0xf0eaff, fresh ? 0.5 : 0.15).lineBetween(p.x + 5, p.y - 4, next.x - 4, next.y + 5);
          if (fresh) {
            const k = (now * 0.9 - i * 0.12) % 1;
            if (k > 0) s.floor.fillStyle(0xffffff, 0.8 * (1 - k)).fillCircle(p.x + (next.x - p.x) * k, p.y + (next.y - p.y) * k, 1.8);
          }
        });
      }
    } else if (kind === 'beacons') {
      tasks.forEach((t, i) => {
        if (!near(t)) return;
        const hold = w.quest.hold[i];
        const lit = w.tasks[i] || hold > 0;
        this.tasks[i].setTexture(`beacon${+lit}${beat(8, 0)}`);
        this.glow[i].setAlpha(lit ? 0.3 + s.dark * 0.3 : 0);
        if (w.tasks[i] || !hold) return;
        s.floor.fillStyle(0x6fe0f0, 0.1).fillCircle(t.x, t.y, HOLD.r);
        s.floor.lineStyle(2, 0x6fe0f0, 0.35).strokeCircle(t.x, t.y, HOLD.r);
        s.floor.lineStyle(4, 0xc8fbff, 0.95).beginPath();
        s.floor.arc(t.x, t.y, HOLD.r, -Math.PI / 2, -Math.PI / 2 + (hold / HOLD.time) * TAU);
        s.floor.strokePath();
      });
    } else if (kind === 'dial') {
      tasks.forEach((t, i) => {
        if (!near(t)) return;
        const lit = w.tasks[i] || this.marks[i] <= w.quest.turned;
        this.tasks[i].setTexture(`pillar${this.marks[i]}${+lit}`);
        if (lit && Math.random() < 0.1) s.puff(t.x, t.y - 44, 1, 0xffe27a, 24, 0.8);
      });
    } else if (kind === 'clocks') {
      tasks.forEach((t, i) => {
        if (!near(t)) return;
        this.tasks[i].setTexture(`bigclock${+w.tasks[i]}`);
        const [x, y] = [t.x, t.y - 54];
        const hand = w.tasks[i] ? now * 0.5 : handOf(w, i);
        if (!w.tasks[i]) {
          const notch = notchOf(w, i);
          s.over.lineStyle(6, 0xffb020, 0.95).beginPath();
          s.over.arc(x, y, 17.5, notch - CLOCK.near, notch + CLOCK.near);
          s.over.strokePath();
          for (let k = 0; k < CLOCK.hits; k++) s.over.fillStyle(k < w.quest.count[i] ? 0xffd23a : 0x4a3a50, 1).fillCircle(x - 9 + k * 9, y + 33, 3);
          s.floor.lineStyle(2, 0xffd070, 0.4).strokeCircle(t.x, t.y, 62);
        }
        s.over.lineStyle(2.6, 0x2a1a34, 1).lineBetween(x, y, x + Math.cos(hand) * 19, y + Math.sin(hand) * 19);
        s.over.fillStyle(0x2a1a34, 1).fillCircle(x, y, 2.6);
      });
    } else if (kind === 'sheep') {
      const pace = Math.floor(now * 7);
      this.lights.forEach((img, i) => {
        const at = w.quest.lights[i];
        // Those that are home hop over the fence in their sleep.
        const spot = w.tasks[i] ? { x: home.x + Math.cos(i * 1.26) * 38, y: home.y + Math.sin(i * 1.26) * 18 } : at;
        const { by, fear } = w.quest.flock[i];
        const goes = !w.tasks[i] && (by >= 0 || fear > 0);
        const lead = by >= 0 ? w.players[by as 0 | 1] : null;
        const up = goes ? Math.abs(Math.sin(now * 11 + i)) * 5 : w.tasks[i] ? Math.max(0, Math.sin(now * 1.6 - i * 1.26)) * 13 : 0;
        img.setPosition(spot.x, spot.y - up).setDepth(spot.y).setTexture(`sheep${i % 5}${goes ? pace % 2 : 0}`);
        if (lead) img.setFlipX(lead.x < spot.x);
        if (goes || w.tasks[i] || !near(at)) return;
        s.floor.lineStyle(2, 0xffb0e0, 0.5 + Math.sin(now * 4 + i) * 0.25).strokeEllipse(at.x, at.y + 1, 34, 16);
        if (Math.random() < 0.03) s.puff(at.x + 10, at.y - 22, 1, 0xffffff, 14, 1.4);
      });
      if (w.quest.flock.some((f) => f.by >= 0) && near(home, 900)) s.floor.lineStyle(2, 0xffb0e0, 0.5 + Math.sin(now * 4) * 0.2).strokeCircle(home.x, home.y, 72);
    } else if (kind === 'stars') {
      tasks.forEach((t, i) => {
        if (!near(t)) return;
        this.tasks[i].setTexture(`starfloor${+(w.tasks[i] || w.quest.sky === i)}`);
        const n = w.quest.count[i];
        if (!w.tasks[i]) for (let k = 0; k < STARFALL.need; k++) s.over.fillStyle(k < n ? 0xffe27a : 0x3a3a68, 1).fillCircle(t.x - 25 + k * 10, t.y + 54, 3.2);
      });
      for (const f of w.quest.falls) {
        const k = Math.min(1, f.t / STARFALL.fall);
        const colour = f.good ? 0xffd84a : 0xff4a3a;
        s.floor.fillStyle(colour, 0.12 + k * 0.2).fillCircle(f.x, f.y, STARFALL.r);
        s.floor.lineStyle(2, colour, 0.95).strokeCircle(f.x, f.y, STARFALL.r);
        s.floor.lineStyle(2, colour, 0.7).strokeCircle(f.x, f.y, Math.max(1, STARFALL.r * (1 - k)));
        const [x, y] = [f.x + (1 - k) * 90, f.y - (1 - k) * 260 - 6];
        s.over.lineStyle(4, colour, 0.5).lineBetween(x, y, x + 16, y - 44);
        s.over.fillStyle(colour, 1).fillCircle(x, y, f.good ? 6 : 9);
        s.over.fillStyle(f.good ? 0xffffff : 0x5a1a20, 1).fillCircle(x, y, f.good ? 3 : 5);
        s.puff(x + 3, y - 8, 1, colour, 26, 0.5);
      }
    } else if (kind === 'lights') {
      this.bowl!.setTexture(`brazier${w.tasks.filter(Boolean).length}${beat(8, 0)}`);
      if (w.quest.carry && near(home, 900)) s.floor.lineStyle(2, 0xc8a0ff, 0.5 + Math.sin(now * 4) * 0.2).strokeCircle(home.x, home.y, 62);
      this.lights.forEach((img, i) => {
        const at = w.quest.lights[i];
        const held = w.quest.carry?.index === i;
        const y = at.y - (held ? 30 : 0) + Math.sin(now * 3 + i) * 2;
        img.setVisible(!w.tasks[i]).setPosition(at.x + (held ? 9 : 0), y).setDepth(at.y + (held ? 2 : 0)).setTexture(`glimmer${beat(8, i)}`).setScale(held ? FINE * 0.8 : FINE);
        this.glow[i].setPosition(at.x, y - 12).setAlpha(w.tasks[i] ? 0 : 0.5);
        if (!w.tasks[i] && near(at) && Math.random() < 0.2) s.puff(at.x, y - 10, 1, 0xd8b0ff, 22, 0.8);
      });
    }
    // The last root stays closed until the task is done.
    const last = w.plan.sites[w.plan.sites.length - 1];
    if (!w.ready && near(last)) {
      for (const [r, turn] of [[74, 0.4], [92, -0.3]]) {
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU + now * turn;
          s.floor.lineStyle(2.4, 0xa070d8, 0.55).beginPath();
          s.floor.arc(last.x, last.y, r, a, a + 0.5);
          s.floor.strokePath();
        }
      }
    }
  }
}

/** Spells, helpers and lightning. Works in every kind of world. */
export class Calls {
  private images = new Map<number, Img>();

  constructor(private s: GameScene) {}

  private image(id: number, seen: Set<number>, key: string): Img {
    seen.add(id);
    let img = this.images.get(id);
    if (!img) this.images.set(id, (img = this.s.add.image(0, 0, key).setScale(FINE)));
    return img.setTexture(key);
  }

  draw(w: World, blend: number, now: number) {
    const { s } = this;
    const seen = new Set<number>();
    for (const p of w.spells) {
      const colour = TINTS[p.owner];
      const left = p.dur - p.t;
      if (p.kind === 'rain') {
        const fade = Math.min(1, left * 3, p.t * 5);
        s.fx.area(p.x, p.y, p.r, 0x7fc8ff, colour, fade, now);
        for (let i = 0; i < 16; i++) {
          const run = now * 3.4 + hash(i, 1, 9);
          const k = run % 1;
          const n = Math.floor(run);
          const a = hash(i, n, 10) * TAU;
          const d = Math.sqrt(hash(i, n, 11)) * p.r;
          const [x, y] = [p.x + Math.cos(a) * d, p.y + Math.sin(a) * d];
          if (k < 0.7) {
            const up = (1 - k / 0.7) * 150;
            s.fx.over.line(x + up * 0.2, y - up - 13, x + up * 0.2 - 2, y - up, ink(0xe8f4ff, 0.9 * fade));
          } else s.fx.over.oval(x, y, (k - 0.7) * 20, (k - 0.7) * 10, ink(0xc8ecff, Math.min(1, (1 - k) * 3) * fade));
        }
      } else if (p.kind === 'meteor') {
        const k = Math.min(1, p.t / p.dur);
        s.fx.area(p.x, p.y, p.r, 0xff7a30, colour, 0.4 + k * 0.6, now);
        const up = (1 - k) * 260;
        const small = p.r < 45;
        this.image(p.id, seen, 'meteor').setPosition(p.x + up * 0.55, p.y - up - 10).setDepth(99000).setScale(FINE * (small ? 0.7 : 1.5)).setAngle(now * 260);
        s.puff(p.x + up * 0.55 + 5, p.y - up - 18, 3, Math.random() < 0.5 ? 0xff8a30 : 0xffd76a, 50, 0.5);
      } else if (p.kind === 'slow') {
        const fade = Math.min(1, left * 2, p.t * 4);
        const hand = now * 0.8;
        s.fx.floor.round(p.x, p.y, 0, p.r, (d, a, i, j) => {
          if (d > p.r - 2.6) return ink(0xe0d0ff, 0.95 * fade);
          if (d > p.r - 13 && Math.abs(Math.sin(a * 6)) < 0.05 + 1.2 / d) return ink(0xffffff, 0.9 * fade);
          if (Math.abs(Math.sin(a - hand)) * d < 1.8 && Math.cos(a - hand) > 0 && d < p.r * 0.8) return ink(0xfff0c0, fade);
          if (Math.abs(Math.sin(a - hand / 12)) * d < 2.4 && Math.cos(a - hand / 12) > 0 && d < p.r * 0.5) return ink(0xfff0c0, fade);
          return grain(i, j) < 0.3 ? ink(colour, 0.4 * fade) : ink(0x5a48a0, 0.3 * fade);
        });
      } else if (p.kind === 'snare') {
        const open = Math.min(1, p.t / 0.35);
        this.image(p.id, seen, 'snare0').setPosition(p.x, p.y).setDepth(p.y - 12).setScale(FINE * (0.6 + open * 0.4)).setAlpha(Math.min(1, left * 2));
        s.fx.floor.oval(p.x, p.y, p.r, p.r, ink(colour, 0.6), 1, (a) => Math.sin(a * 12) > 0);
      } else {
        const fade = Math.min(1, left * 2);
        s.fx.floor.round(p.x, p.y, 0, p.r, (d, _a, i, j) => (grain(i, j) < fade * (1.2 - d / p.r) ? ink(d < p.r * 0.5 ? 0xffd76a : 0xff7a30, 0.7) : 0), 0.65);
        if (Math.random() < 0.4) s.puff(p.x + (Math.random() - 0.5) * p.r, p.y, 1, 0xffb04a, 34, 0.4);
      }
    }
    for (const a of w.allies) {
      const x = a.px + (a.x - a.px) * blend;
      const y = a.py + (a.y - a.py) * blend;
      if (a.kind === 'sprite') {
        this.image(a.id, seen, `firefly${Math.floor(now * 16) % 2}`).setPosition(x, y).setDepth(y + 20).setFlipX(Math.cos(a.dir) < 0);
        if (Math.random() < 0.3) s.puff(x, y, 1, 0xf0ffa0, 10, 0.5);
        continue;
      }
      if (a.kind === 'turret') {
        s.floor.fillStyle(0x120c22, 0.35).fillEllipse(x, y + 1, 22, 9);
        s.floor.lineStyle(1.4, TINTS[a.owner], 0.8).strokeEllipse(x, y + 1, 24, 10);
        this.image(a.id, seen, 'turretLegs').setOrigin(0.5, 0.92).setPosition(x, y + 2).setDepth(y).setFlipY(false).setRotation(0).setScale(FINE);
        const back = Math.max(0, a.swing) * 14;
        this.image(a.id + 0.5, seen, 'turretTop').setOrigin(0.3, 0.5).setPosition(x - Math.cos(a.dir) * back, y - 15 - Math.sin(a.dir) * back).setDepth(y + 1).setRotation(a.dir).setScale(FINE);
        if (a.t < 2 && Math.random() < 0.3) s.puff(x, y - 8, 1, 0xcbb79a, 30, 0.4);
        continue;
      }
      s.floor.fillStyle(0x120c22, 0.35).fillEllipse(x, y + 1, 26, 10);
      s.floor.lineStyle(1.4, TINTS[a.owner], 0.8).strokeEllipse(x, y + 1, 26, 11);
      const walking = Math.hypot(a.x - a.px, a.y - a.py) > 0.2;
      const grown = Math.min(1, (14 - a.t) * 3, a.t * 2);
      this.image(a.id, seen, a.swing > 0 ? 'treantS' : `treant${walking ? Math.floor(now * 8) % 4 : 0}`).setOrigin(0.48, 0.94).setPosition(x, y + 2).setDepth(y)
        .setFlipX(Math.cos(a.dir) < 0).setScale(FINE, FINE * Math.max(0.1, grown));
    }
    for (const [id, img] of this.images) if (!seen.has(id)) { img.destroy(); this.images.delete(id); }
  }
}
