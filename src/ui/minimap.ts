// The map: a small window that follows the players, and a full screen one where shrines can be chosen.
import { onPinch } from '../input/pinch';
import { fromFinger } from '../input/touch';
import { FOG, LANDS } from '../data/land';
import type { Nav } from '../input/input';
import { glyph, glyphUrl, type Glyph } from '../render/glyphs';
import { OVERVIEW, paintOverview } from '../render/ground';
import type { Give } from '../sim/orders';
import type { OpenWorld } from '../sim/openworld';
import type { Point } from '../sim/map';
import { button, el, picture, put } from './dom';
import { ATLAS, TALE_TEXT, TEXT } from './strings';
import { sizeNow } from './size';
import { found, roverAt } from '../sim/tales';
import { nookOf } from '../sim/secrets';

const SMALL = 176;
/** World units shown across the small map: at first, at least and at most. */
const WINDOW = { first: 1900, least: 900, most: 4600 };
/** How much larger than the whole land the big map gets. */
const CLOSEST = 7;
const COLOURS = ['#ffb04a', '#4fd6c4'];
const FEATURE_GLYPH: Partial<Record<string, Glyph>> = { folk: 'folk', smith: 'smith', fire: 'flame', bath: 'drop', spark: 'star' };

export class Minimap {
  /** True while the full screen map is open. The game waits meanwhile. */
  big = false;
  private canvas = el('canvas', 'minimap') as HTMLCanvasElement;
  private root = el('div', 'atlas');
  private chart = el('canvas', 'chart') as HTMLCanvasElement;
  private side = el('aside');
  private title = el('h2');
  private foot = el('p', 'say');
  private goButton: HTMLButtonElement;
  private land: HTMLCanvasElement;
  private fog = document.createElement('canvas');
  private known = -1;
  private built = '';
  private at = 0;
  private scale = 1;
  /** World units across the small map right now. */
  private window = WINDOW.first;
  /** The big map: how much larger than the whole land, and the middle of what is shown. */
  private near = 1;
  private mid = { x: 0, y: 0 };
  private corner = { left: 0, top: 0 };

  /** The player of this device, when the other one has their own. */
  only: 0 | 1 | null = null;

  constructor(parent: HTMLElement, private world: OpenWorld, private give: Give, private closed: () => void) {
    this.land = this.rebuild();
    this.root.hidden = true;
    const frame = el('div', 'frame');
    const main = el('div', 'main');
    const sizes = el('div', 'sizes');
    sizes.append(button('＋', () => this.zoom(1.5)), button('－', () => this.zoom(1 / 1.5)), button(ATLAS.me, () => this.find()));
    main.append(this.title, this.chart, sizes);
    this.goButton = button('', () => this.go(), 'first');
    this.side.append();
    frame.append(main, this.side, button(ATLAS.back, () => this.hide(), 'leave'));
    this.root.append(frame);
    parent.append(this.canvas, this.root);
    this.chart.addEventListener('mousemove', (e) => { if (fromFinger()) return; const i = this.under(e); if (i >= 0 && i !== this.at) { this.at = i; this.fill(); } });
    onPinch(this.chart, {
      zoom: (by, x, y) => { const box = this.chart.getBoundingClientRect(); this.zoom(by, x - box.left, y - box.top); },
      drag: (dx, dy) => { this.mid.x -= dx / this.scale; this.mid.y -= dy / this.scale; },
      tap: (e) => {
        const i = this.under(e);
        if (i < 0) return;
        // The first tap of a finger only chooses.
        if (e.pointerType !== 'mouse' && i !== this.at) { this.at = i; this.fill(); } else this.go();
      },
    });
    onPinch(this.canvas, { zoom: (by) => { this.window = Math.max(WINDOW.least, Math.min(WINDOW.most, this.window / by)); }, drag: () => {}, tap: () => this.show() });
  }

  /** The players may have walked into another land. */
  private rebuild() {
    const w = this.world;
    const key = `${w.landIndex}|${w.cycle}|${w.journey}`;
    if (key === this.built) return this.land;
    this.built = key;
    this.known = -1;
    this.fog.width = w.fogW;
    this.fog.height = w.fogH;
    return (this.land = paintOverview(w.map));
  }

  show() {
    const { phase } = this.world;
    if (this.big || phase === 'lobby' || phase === 'won' || phase === 'lost') return;
    this.big = true;
    this.root.hidden = false;
    // Start at the shrine closest to the players.
    const p = this.mine();
    const lit = this.world.land.shrines.map((s, i) => ({ i, d: Math.hypot(s.x - p.x, s.y - p.y) })).filter(({ i }) => this.world.shrines[i]).sort((a, b) => a.d - b.d);
    this.at = lit[0]?.i ?? 0;
    this.near = 1;
    this.fill();
    this.draw();
  }

  hide() {
    if (!this.big) return;
    this.big = false;
    this.root.hidden = true;
    this.closed();
  }

  /** Larger or smaller. What lies under the given point of the picture stays there. */
  zoom(by: number, x = this.chart.clientWidth / 2, y = this.chart.clientHeight / 2) {
    const near = Math.max(1, Math.min(CLOSEST, this.near * by));
    const at = { x: this.corner.left + x / this.scale, y: this.corner.top + y / this.scale };
    this.scale *= near / this.near;
    this.near = near;
    const [w, h] = this.frame();
    this.mid = { x: at.x + (w / 2 - x) / this.scale, y: at.y + (h / 2 - y) / this.scale };
    this.draw();
  }

  /** Looks at where the player is. */
  private find() {
    this.near = Math.max(this.near, 2.6);
    this.mid = { x: this.mine().x, y: this.mine().y };
  }

  /** The room there is for the big map, in points of the page. */
  private frame() {
    const box = this.chart.parentElement!.getBoundingClientRect();
    return [Math.max(80, box.width - 30), Math.max(80, box.height - this.title.offsetHeight - 30)];
  }

  /** One frame of menu keys from both players. */
  step(navs: [Nav, Nav]) {
    for (const n of navs) {
      if (n.close || n.tab) { this.hide(); return; }
      if (n.ok) { this.go(); return; }
      if (!n.dx && !n.dy) continue;
      const { shrines } = this.world.land;
      const from = shrines[this.at];
      let best = Infinity;
      let pick = this.at;
      shrines.forEach((s, i) => {
        if (i === this.at || !this.world.shrines[i]) return;
        const along = (s.x - from.x) * n.dx + (s.y - from.y) * n.dy;
        const across = Math.abs((s.x - from.x) * n.dy) + Math.abs((s.y - from.y) * n.dx);
        const cost = along + across * 1.6;
        if (along > 0 && cost < best) { best = cost; pick = i; }
      });
      if (pick !== this.at) { this.at = pick; this.mid = { x: shrines[pick].x, y: shrines[pick].y }; this.fill(); }
    }
  }

  /** Why the chosen shrine cannot be reached, or nothing. */
  private block(): string {
    const w = this.world;
    const p = this.mine();
    const s = w.land.shrines[this.at];
    if (!w.shrines[this.at]) return ATLAS.far;
    if (Math.hypot(s.x - p.x, s.y - p.y) < 60) return ATLAS.here;
    if (w.thing(p)?.kind !== 'shrine') return ATLAS.far;
    return w.together(p) ? '' : ATLAS.apart;
  }

  private go() {
    if (this.block()) return;
    this.give(this.mine().id, 'warp', [this.at], (ok) => { if (ok) this.hide(); });
  }

  private mine() { return this.world.players.find((q) => q.active && (this.only === null || q.id === this.only)) ?? this.world.players[0]; }

  /** The shrine under the mouse or a finger, or -1. */
  private under(e: MouseEvent): number {
    const box = this.chart.getBoundingClientRect();
    const [x, y] = [e.clientX - box.left, e.clientY - box.top];
    return this.world.land.shrines.findIndex((s, i) => this.world.shrines[i] && Math.hypot((s.x - this.corner.left) * this.scale - x, (s.y - this.corner.top) * this.scale - y) < (fromFinger() ? 24 : 16));
  }

  /** Everything beside the map. */
  private fill() {
    const w = this.world;
    const { plan, land } = w;
    put(this.title, ATLAS.title(plan.element, plan.name));
    const block = this.block();
    const part = (name: string) => el('h3', '', name);
    const seen = w.explored.reduce((a, b) => a + b, 0) / w.explored.length;
    const count = (name: string, icon: Glyph, n: number, all: number) => {
      const line = el('div', n >= all ? 'count full' : 'count');
      line.append(picture(glyphUrl(icon), ''), el('span', '', name), el('b', '', `${n} / ${all}`));
      return line;
    };
    const lit = (list: boolean[]) => list.filter(Boolean).length;
    const counts = el('div', 'counts');
    const sparks = land.features.map((f, i) => ({ f, i })).filter(({ f }) => f.kind === 'spark');
    counts.append(
      count(ATLAS.counts.sites, 'root', lit(w.sites), w.sites.length), count(ATLAS.counts.shrines, 'shrine', lit(w.shrines), w.shrines.length),
      count(ATLAS.counts.chests, 'chest', lit(w.chests), w.chests.length), count(ATLAS.counts.altars, 'altar', lit(w.altars), w.altars.length),
      count(ATLAS.counts.sparks, 'star', sparks.filter(({ i }) => w.found.has(i)).length, sparks.length),
    );
    const legend = el('div', 'legend');
    for (const [name, icon] of [[ATLAS.marks.task, 'bolt'], [ATLAS.marks.gate, 'gate'], [ATLAS.marks.merchant, 'merchant'], [ATLAS.marks.tale, 'beast'], [ATLAS.marks.folk, 'folk'], [ATLAS.marks.feature, 'spot']] as [string, Glyph][]) {
      const line = el('span');
      line.append(picture(glyphUrl(icon), ''), document.createTextNode(name));
      legend.append(line);
    }
    const { quest } = plan;
    const tasks = quest.kind === 'roots' ? [lit(w.sites.slice(0, -1)), w.sites.length - 1] : [lit(w.tasks), w.tasks.length];
    put(this.foot, block);
    put(this.goButton, block === ATLAS.here ? land.shrines[this.at].name : ATLAS.go(land.shrines[this.at].name));
    this.goButton.disabled = !!block;
    this.side.replaceChildren(
      part(ATLAS.quest), el('b', 'task', `${quest.title}　${tasks[0]} / ${tasks[1]}`), el('p', '', w.ready ? `${plan.sites[plan.sites.length - 1].name}已經可以進入。` : quest.about),
      part(ATLAS.progress), el('p', '', ATLAS.explored(Math.round(seen * 100))), counts,
      el('p', 'about', ATLAS.refill(Math.ceil(w.refill / 60))),
      part(ATLAS.legend), legend, this.goButton, this.foot, button(ATLAS.close, () => this.hide()),
    );
  }

  draw() {
    const w = this.world;
    const away = w.phase === 'lobby' || w.phase === 'won' || w.phase === 'lost';
    this.canvas.hidden = away || this.big;
    if (away) return;
    this.rebuild();
    this.drawFog();
    const { plan } = w;
    if (this.big) {
      const [fw, fh] = this.frame();
      this.scale = Math.min(fw / plan.w, fh / plan.h) * this.near;
      // The picture grows until it fills the frame, and from then on shows a part of the land.
      const [cw, ch] = [Math.min(fw, plan.w * this.scale), Math.min(fh, plan.h * this.scale)];
      const [w2, h2] = [cw / this.scale / 2, ch / this.scale / 2];
      this.mid = { x: Math.max(w2, Math.min(plan.w - w2, this.mid.x)), y: Math.max(h2, Math.min(plan.h - h2, this.mid.y)) };
      this.corner = { left: this.mid.x - w2, top: this.mid.y - h2 };
      this.paint(this.chart, cw, ch, this.scale, this.corner.left, this.corner.top);
      return;
    }
    const here = w.players.filter((p) => p.active);
    if (!here.length) return;
    const mid = (k: 'x' | 'y') => here.reduce((s, p) => s + p[k], 0) / here.length;
    const wide = this.window;
    const left = Math.max(0, Math.min(plan.w - wide, mid('x') - wide / 2));
    const top = Math.max(0, Math.min(plan.h - wide, mid('y') - wide / 2));
    this.paint(this.canvas, SMALL, SMALL, SMALL / wide, left, top);
  }

  private paint(canvas: HTMLCanvasElement, cssW: number, cssH: number, scale: number, left: number, top: number) {
    const w = this.world;
    const { plan, land } = w;
    const { big } = this;
    const ratio = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(cssW * ratio) || canvas.height !== Math.round(cssH * ratio)) {
      canvas.width = Math.round(cssW * ratio);
      canvas.height = Math.round(cssH * ratio);
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
    }
    const g = canvas.getContext('2d')!;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#1b1626';
    g.fillRect(0, 0, cssW, cssH);
    const place = (img: HTMLCanvasElement, unit: number) => g.drawImage(img, -left * scale, -top * scale, img.width * unit * scale, img.height * unit * scale);
    place(this.land, OVERVIEW);
    g.imageSmoothingEnabled = true;
    place(this.fog, FOG);
    g.imageSmoothingEnabled = false;

    const spot = (p: Point): [number, number] => [(p.x - left) * scale, (p.y - top) * scale];
    const seen = (p: Point) => w.explored[Math.floor(p.y / FOG) * w.fogW + Math.floor(p.x / FOG)] === 1;
    const mark = (p: Point, icon: Glyph, size = big ? 18 : 13, dim = false) => {
      const [x, y] = spot(p);
      if (x < -9 || y < -9 || x > cssW + 9 || y > cssH + 9) return;
      g.globalAlpha = dim ? 0.45 : 1;
      g.drawImage(glyph(icon), Math.round(x - size / 2), Math.round(y - size / 2), size, size);
      g.globalAlpha = 1;
    };
    this.written = [];
    const name = (p: Point, text: string, down = 21) => { if (big) { const [x, y] = spot(p); this.label(g, text, x, y + down); } };

    land.features.forEach((f, i) => {
      if (f.kind === 'house' || !seen(f)) return;
      const used = w.found.has(i);
      if (used && (f.kind === 'dig' || f.kind === 'spark')) return;
      const icon = FEATURE_GLYPH[f.kind] ?? 'spot';
      mark(f, icon, big ? 13 : 9, used);
    });
    for (const s of w.lively.spots) if ((s.kind === 'stall' || s.kind === 'portal') && seen(s)) mark(s, s.kind === 'stall' ? 'game' : 'gate', big ? 13 : 9, s.rest > 0);
    land.chests.forEach((c, i) => { if (!w.chests[i] && (seen(c) || w.sniffs(c))) mark(c, 'chest', big ? 14 : 11); });
    plan.altars.forEach((a, i) => { if (seen(a)) { mark(a, 'altar', undefined, w.altars[i]); name(a, a.name); } });
    if (seen(w.shop)) { mark(w.shop, 'merchant'); name(w.shop, ATLAS.marks.merchant); }
    // Somebody has talked: a wide circle, not a place.
    const nook = w.secret.heard ? nookOf(w) : null;
    if (nook) { const [x, y] = spot({ x: nook.x + 130 * Math.sin(w.secret.stage * 5 + 1), y: nook.y + 130 * Math.cos(w.secret.stage * 5 + 1) }); this.ring(g, x, y, 330 * scale, '#f0b0ff', true); if (big) this.label(g, TEXT.secretHint, x, y + 4); }
    // Places of the old stories, and where the one with the cart has been heard.
    if (w.phase === 'explore') for (const f of found(w)) {
      const followed = w.track === f.id;
      const [x, y] = spot(f);
      if (followed) this.edge(g, x, y, cssW, cssH, 'beast', big); else mark(f, 'beast', big ? 18 : 13);
      name(f, f.chapter.name);
    }
    const cart = roverAt(w);
    if (cart && (w.rover.heard >= 0 || seen(cart))) { mark(cart, 'cart', big ? 20 : 14); name(cart, TALE_TEXT.rover); }
    plan.gates.forEach((gate, i) => {
      if (!seen(gate) && !w.gateOpen(i)) return;
      mark(gate, 'gate', undefined, !w.gateOpen(i));
      name(gate, LANDS[gate.to].name);
    });
    land.shrines.forEach((s, i) => {
      if (!w.shrines[i] && !seen(s)) return;
      if (big && i === this.at) { const [x, y] = spot(s); this.ring(g, x, y, 15 + Math.sin(performance.now() / 160) * 1.5, '#fff3d6'); }
      mark(s, 'shrine', undefined, !w.shrines[i]);
      name(s, s.name);
    });

    // Where the task asks to go. A rough guess is shown as a wide circle.
    const { goal } = w;
    if (goal && goal.act !== 'gate' && goal.act !== 'fight') {
      const [x, y] = spot(goal);
      if (goal.rough) this.ring(g, x, y, goal.rough * scale, '#ffe08a', true);
      else this.edge(g, x, y, cssW, cssH, 'bolt', big);
    }
    plan.sites.forEach((s, i) => {
      const hidden = i === plan.sites.length - 1 && !w.ready && !w.sites[i];
      // Until the task is done nobody knows where the last root is.
      if (hidden && plan.quest.kind !== 'roots' && !seen(s)) return;
      const [x, y] = spot(s);
      const next = goal?.act === 'fight' && goal.index === i;
      if (next && !big) this.edge(g, x, y, cssW, cssH, 'root', false);
      else mark(s, 'root', big ? 22 : 15, w.sites[i] || hidden);
      if (w.sites[i]) { g.fillStyle = '#8fdc6c'; g.fillRect(x + 4, y + 2, 5, 5); }
      if (w.sites[i] || w.open(i) || big) name(s, s.name, 24);
    });
    for (const p of w.players) {
      if (!p.active) continue;
      const [x, y] = spot(p);
      this.player(g, x, y, p.facing, COLOURS[p.id], big ? 7 : 5.5);
    }
  }

  /** Something important stays visible at the edge of the small map. */
  private edge(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, icon: Glyph, big: boolean) {
    const size = big ? 22 : 16;
    const [px, py] = [Math.max(10, Math.min(w - 10, x)), Math.max(10, Math.min(h - 10, y))];
    this.ring(g, px, py, size * 0.62 + Math.sin(performance.now() / 200) * 1.2, '#ffe08a');
    g.drawImage(glyph(icon), Math.round(px - size / 2), Math.round(py - size / 2), size, size);
  }

  private ring(g: CanvasRenderingContext2D, x: number, y: number, r: number, colour: string, filled = false) {
    g.beginPath();
    g.arc(x, y, Math.max(1, r), 0, Math.PI * 2);
    if (filled) { g.globalAlpha = 0.2; g.fillStyle = colour; g.fill(); g.globalAlpha = 1; }
    g.lineWidth = 2;
    g.strokeStyle = colour;
    g.stroke();
  }

  private player(g: CanvasRenderingContext2D, x: number, y: number, turn: number, colour: string, r: number) {
    g.save();
    g.translate(x, y);
    g.rotate(turn);
    g.beginPath();
    g.moveTo(r * 1.5, 0);
    g.lineTo(-r * 0.9, r);
    g.lineTo(-r * 0.4, 0);
    g.lineTo(-r * 0.9, -r);
    g.closePath();
    g.lineWidth = 3;
    g.strokeStyle = '#1b1626';
    g.stroke();
    g.fillStyle = colour;
    g.fill();
    g.restore();
  }

  /** Where names already stand in this picture. */
  private written: { x: number; y: number; wide: number }[] = [];
  private label(g: CanvasRenderingContext2D, text: string, x: number, y: number) {
    const tall = Math.round(13 * sizeNow());
    g.font = `700 ${tall}px "Noto Sans TC", "Microsoft JhengHei", sans-serif`;
    g.textAlign = 'center';
    // Whole words, also at the sides, and never one over another.
    const wide = g.measureText(text).width / 2 + 3;
    const side = g.canvas.width / g.getTransform().a;
    if (x + wide < 0 || x - wide > side) return;
    x = Math.max(wide, Math.min(side - wide, x));
    for (let n = 0; n < 4 && this.written.some((o) => Math.abs(o.x - x) < o.wide + wide && Math.abs(o.y - y) < tall); n++) y += tall + 1;
    this.written.push({ x, y, wide });
    // Names of places near the lower edge move up a little, so they can be read.
    const end = g.canvas.height / g.getTransform().d;
    if (y > end - 5 && y < end + 21) y = end - 5;
    g.lineWidth = 4;
    g.lineJoin = 'round';
    g.strokeStyle = '#1b1626';
    g.strokeText(text, x, y);
    g.fillStyle = '#fff3d6';
    g.fillText(text, x, y);
  }

  private drawFog() {
    const w = this.world;
    const count = w.explored.reduce((a, b) => a + b, 0);
    if (count === this.known) return;
    this.known = count;
    const g = this.fog.getContext('2d')!;
    const image = g.createImageData(w.fogW, w.fogH);
    w.explored.forEach((v, i) => image.data.set([27, 22, 38, v ? 0 : 232], i * 4));
    g.putImageData(image, 0, 0);
  }
}
