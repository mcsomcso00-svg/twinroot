// How bosses fight. Every move is a small script that runs one step at a time and pauses with yield.
// Red ground has to be left, blue waves and beams have to be jumped.
import { atan2, cos, hypot, sin } from './exact';
import { bodyOf, BOSSES, LATER, PARTS, REMATCH, TRIO, type BossPlan, type Move, type MoveName, type Stage } from '../data/bosses';
import { TAUNTS } from '../data/jokes';
import { BOSS, foeScale } from '../data/land';
import { ENEMIES, STEP } from '../data/tuning';
import { closeSeal } from './seals';
import { SEAL } from '../data/trials';
import { BODY_PARTS, POISE, SIGN } from '../data/ordeals';
import { SIGNATURES } from './signatures';
import { crew } from '../data/wilds';
import { bestow } from './traits';
import type { BlockKind, BossId, Enemy, EnemyKind, Player, Shot, SkyKind, Zone } from './types';
import type { World } from './world';

type Script = Generator<void, void, void>;
const TAU = Math.PI * 2;
/** Seconds a boss needs to grow a new body. Nothing can hurt it meanwhile. */
const CHANGE = 2.2;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => hypot(a.x - b.x, a.y - b.y);
const angleTo = (a: { x: number; y: number }, b: { x: number; y: number }) => atan2(b.y - a.y, b.x - a.x);

export class BossMind {
  private script: Script | null = null;
  private last = '';
  target!: Player;
  /** Seconds of frenzy left, after it has paid with its own health. */
  private fever = 0;
  /** Whose looks it borrows at the moment. */
  private mask: BossId | null = null;
  /** Time until the marks of a repeated fight act again. */
  private beat = { mines: 4, stars: 3, walls: 5 };

  /** Where everybody has walked during the last seconds. */
  private trail: [{ x: number; y: number }[], { x: number; y: number }[]] = [[], []];
  private clock = 0;
  /** Moves since the last time it used the one that is its own, and whether that has been explained. */
  private since = 1;
  /** Seconds since the last signature. Long moves do not put it off. */
  private signed = 0;
  private told = false;
  /** What it has learned for this fight, and seconds until the next helpers come. */
  private other: BossId | null = null;
  private crew = 9;
  private opened = false;

  constructor(readonly w: World, readonly e: Enemy, private plan: BossPlan) {}

  get stage(): Stage { return this.plan.stages[this.e.stage]; }
  get body() { return bodyOf(this.plan.id, this.e.stage); }
  /** How far the fight has come, from 0 to 3, whatever the number of stages. */
  get rage() { return (this.e.stage / Math.max(1, this.plan.stages.length - 1)) * 3; }
  get people() { return this.w.players.filter((p) => p.active && !p.downed); }
  hurt(share = 1) { return this.plan.damage * BOSS.damage * share * this.e.power * (1 + this.e.heat); }
  private get looks(): BossPlan { return this.mask ? BOSSES[this.mask] : this.plan; }
  has(mark: string) { return !this.e.role && this.w.marks.has(mark); }

  /** Calls out the name of something it does. */
  call(name: string) {
    this.w.events.push({ type: 'cast', x: this.e.x, y: this.e.y, enemy: this.e.id, name, colour: this.body.colour, boss: true });
  }

  shoot(x: number, y: number, dir: number, speed: number, share: number, extra: Partial<Shot> = {}) {
    this.w.addShot(-1, x, y, dir, speed, Math.round(this.hurt(share)), 0, { life: 3, look: this.mask ?? this.plan.id, ...extra });
  }

  step(target: Player | null) {
    const { e, plan, w } = this;
    if (!target) return;
    this.target = target;
    this.fever = Math.max(0, this.fever - STEP);
    this.signed += STEP;
    if (e.role) {
      this.script ??= this.think();
      if (this.script.next().done) this.script = null;
      return;
    }
    if (this.clock++ % 9 === 0) for (const p of w.players) { const t = this.trail[p.id]; t.push({ x: p.x, y: p.y }); if (t.length > 22) t.shift(); }
    if (e.down > 0) { this.lie(); return; }
    this.stepMarks();
    this.stepStyle();
    if (e.lord?.fall) { e.lord.fall = false; if (e.guard === 0) { if (w.turn === e.id) w.turn = -1; this.script = this.fall(); } }
    if (e.hp <= 1 && e.calls === 0 && !plan.trio && w.marks.has('again')) {
      e.calls = 1;
      this.script = this.roar(false, { at: 0, quick: 1, pause: 1, moves: [], fake: true, refill: 0.4, twist: ['還沒打倒', '回魂：牠又站了起來'] });
    }
    const next = plan.stages[e.stage + 1];
    // A stage at zero health starts when a partner has fallen, however far this one had come.
    const widowed = plan.stages.findIndex((s) => s.at === 0);
    if (e.stage < widowed && w.phaseT > 3 && !w.lords.some((o) => o !== e)) {
      this.advance(widowed);
    } else if (next && next.at > 0 && e.hp <= e.maxHp * next.at + 1) this.advance(e.stage + 1);
    this.script ??= this.think();
    if (this.script.next().done) this.script = null;
  }

  /** One of three has fallen. The others help it up, unless they fall as well. */
  lie() {
    const { e, w } = this;
    if (this.script) {
      this.script = null;
      if (w.turn === e.id) w.turn = -1;
      w.hush(e);
      e.z = 0;
      e.hidden = false;
      w.events.push({ type: 'twist', x: e.x, y: e.y, name: `${e.name.split('・')[0]}倒下了`, text: `${TRIO.wait} 秒內把其他的也打倒，不然牠們會扶牠起來` });
    }
    e.state = 'recover';
    e.t = 1;
    e.guard = 0.3;
    e.furious = true;
    e.down = Math.max(0, e.down - STEP);
    if (e.down > 0) return;
    e.furious = false;
    e.hp = Math.round(e.maxHp * TRIO.back);
    this.call('再來一圈');
    this.script = this.roar(false, { ...this.stage, twist: undefined });
  }

  advance(stage: number) {
    const { e } = this;
    const before = this.body.form;
    e.stage = stage;
    this.w.stageT = 0;
    if (e.lord) e.lord.fall = false;
    const { form, name } = this.body;
    e.name = name;
    this.script = this.roar(form !== before, this.stage);
    closeSeal(this.w, e);
  }

  *wait(time: number, each?: (share: number) => void): Script {
    const n = Math.max(1, Math.round(time / STEP));
    for (let i = 1; i <= n; i++) {
      each?.(i / n);
      yield;
    }
  }

  /** A pause that gets shorter in later stages. */
  quick(time: number) { return time * this.stage.quick * (slowed(this.e)) * (this.fever > 0 ? 0.78 : 1) * (this.has('haste') ? 0.84 : 1) * (this.mood === 'wild' ? 0.8 : 1); }

  /** Health share at which the next stage begins. */
  get nextAt() { return this.plan.stages[this.e.stage + 1]?.at ?? 0; }
  /** With one way of fighting it rages for a while and then has to catch its breath. */
  get mood(): 'wild' | 'tired' | '' { return this.e.role || this.w.ordeal.style !== 'tempo' ? '' : this.w.stageT % 13 < 9 ? 'wild' : 'tired'; }
  /** What it can choose from: its own moves, and in a repeated fight others as well. */
  get moves(): Move[] {
    const { stages } = this.plan;
    const style = this.e.role ? null : this.w.ordeal.style;
    if (style === 'flip') return stages[stages.length - 1 - this.e.stage].moves.filter((m) => m.do !== 'split' && m.do !== 'link');
    if (style !== 'borrow') return this.stage.moves;
    return [...this.stage.moves, ...this.foreign.slice(this.e.stage, this.e.stage + 4)];
  }
  /** Somebody else's moves. */
  get foreign(): Move[] { return BOSSES[this.stranger].stages.flatMap((s) => s.moves).filter((m) => m.name && !NOT_BORROWED.includes(m.do)); }
  /** Which other boss has to do with this fight. */
  get stranger(): BossId {
    if (this.other) return this.other;
    const ids = (Object.keys(BOSSES) as BossId[]).filter((id) => id !== this.plan.id && !BOSSES[id].trio && id !== 'triad' && (!LATER.includes(id) || LATER.includes(this.plan.id)));
    return (this.other = ids[Math.floor(this.w.random() * ids.length)]);
  }

  /** Lost its balance: whatever it was doing is over. */
  *fall(): Script {
    const { e, w } = this;
    w.hush(e);
    w.letGo(e);
    this.mask = null;
    e.z = 0;
    e.hidden = false;
    e.shell = 0;
    e.furious = true;
    e.state = 'recover';
    e.t = e.open = POISE.open;
    yield* this.wait(POISE.open);
    e.furious = false;
    e.open = 0;
    w.addRing(e, e.x, e.y, w.field.r * 1.3, this.hurt(0.7), 130, 0.5);
    yield* this.wait(0.5);
  }

  /** What a repeated fight brings along, whatever the boss itself is doing. */
  stepStyle() {
    const { w, e } = this;
    const { style } = w.ordeal;
    if (!style || e.guard > 0 || w.lords[0] !== e || (this.crew -= STEP) > 0) return;
    this.crew = 3;
    if (style === 'guests' && !w.enemies.some((o) => o.role === 'twin')) {
      this.crew = 24;
      const at = this.place();
      const o = w.addBoss(this.stranger, e.level, at.x, at.y, 'twin');
      o.kin = e.id;
      o.guard = o.t = 0.8;
      o.size = 0.62;
      o.power = e.power * 0.65;
      o.hp = o.maxHp = o.baseHp = Math.round(e.baseHp * 0.05);
      this.call(`請到${o.name.split('・')[0]}`);
      this.other = null;
    } else if (style === 'horde' && w.enemies.length < 7) {
      this.crew = 21;
      const kinds = crew(w.landIndex);
      const from = w.random() * TAU;
      for (let i = 0; i < (w.coop ? 5 : 3); i++) {
        const at = { x: w.field.x + cos(from + i) * w.field.r * 0.8, y: w.field.y + sin(from + i) * w.field.r * 0.8 };
        const o = this.bring(i ? 'mite' : kinds[Math.floor(w.random() * kinds.length)], at, i ? 0.7 : 1.6);
        if (i) continue;
        o.size = 1.25;
        o.name = '小頭目';
        bestow(w, o, 1);
      }
      this.call('兄弟們上');
    }
  }

  *think(): Script {
    const { e, w } = this;
    e.state = 'move';
    e.z = 0;
    e.hidden = false;
    this.mask = null;
    if (!this.opened && !e.role && e.stage === 0 && this.stage.first) { this.opened = true; yield* this.wait(0.6); this.last = this.stage.first.do; yield* this.perform(this.stage.first); return; }
    this.opened = true;
    // Whoever is busy with a seal gets more time between two moves, most of all when alone.
    const busy = w.seal && w.seal.kind !== 'evade' ? (w.coop ? SEAL.calm[1] : SEAL.calm[0]) : 1;
    yield* this.wait(this.stage.pause * (0.8 + w.random() * 0.4) * busy * (e.role ? 1.5 : 1) * this.crowd * (this.fever > 0 || this.has('haste') ? 0.6 : 1), () => this.stroll());
    // Copies and second bodies only know the simple things.
    // Of three together only one does something big at a time.
    const small = !!e.role || (this.plan.trio && w.turn >= 0 && w.turn !== e.id && w.lords.some((o) => o.id === w.turn));
    if (this.mood === 'tired') {
      e.state = 'recover';
      e.open = e.t = 13 - (w.stageT % 13);
      yield* this.wait(e.open);
    }
    if (!small && e.lord && (this.since >= (e.stage ? 4 : 5) || (this.since > 1 && this.signed > 22))) {
      const big = !!this.plan.trio;
      if (big) w.turn = e.id;
      this.since = 0;
      this.signed = 0;
      const id = w.ordeal.style === 'borrow' && w.random() < 0.5 ? this.stranger : this.plan.id;
      if (id !== this.plan.id) this.mask = id;
      this.call(SIGN[id].name);
      if (!this.told || id !== this.plan.id) { this.told = true; w.events.push({ type: 'twist', x: e.x, y: e.y, name: SIGN[id].name, text: SIGN[id].text }); yield* this.wait(0.7); }
      e.dir = angleTo(e, this.target);
      yield* SIGNATURES[id](this);
      this.mask = null;
      if (big) w.turn = -1;
      e.state = 'recover';
      e.t = 0.4;
      yield* this.wait(0.4);
      return;
    }
    this.since++;
    const moves = this.moves;
    const known = small ? moves.filter((m) => SIMPLE.includes(m.do)) : moves.filter((m) => this.fits(m));
    const pool = known.length ? known : [{ do: 'fan', n: 2 } as Move];
    const choices = pool.filter((m) => m.do !== this.last || pool.length === 1);
    let move = choices[Math.floor(w.random() * choices.length)] ?? pool[0];
    const mine = !!this.plan.trio && !small && !SIMPLE.includes(move.do);
    if (mine) w.turn = e.id;
    if (small) move = { ...move, n: Math.min(2, move.n ?? 1), rings: 0, name: undefined };
    this.last = move.do;
    e.dir = angleTo(e, this.target);
    yield* this.perform(move);
    if (!small && w.ordeal.style === 'chain') {
      const next = SIMPLE[Math.floor(w.random() * SIMPLE.length)];
      e.dir = angleTo(e, this.target);
      if (!(this.body.rooted && WALKS.includes(next))) yield* this.perform({ do: next, n: 2 });
    }
    if (mine) w.turn = -1;
    e.state = 'recover';
    e.t = 0.3;
    yield* this.wait(0.3);
  }

  *perform(m: Move): Script {
    if (m.name && !this.e.role) this.call(m.name);
    // Everybody has something to say while they do it.
    if (!this.e.role && this.w.random() < 0.34) { const lines = TAUNTS[this.plan.id]; this.w.events.push({ type: 'say', x: this.e.x, y: this.e.y - 50, text: lines[Math.floor(this.w.random() * lines.length)], who: this.e.id }); }
    yield* this[m.do](m);
  }

  /** The more of them are up, the longer each of them waits. */
  private get crowd() { return this.plan.trio && !this.e.role ? TRIO.pause[Math.min(3, Math.max(1, this.w.lords.filter((o) => o.down === 0).length)) - 1] : 1; }

  /** Whether a move makes sense right now. */
  fits(m: Move) {
    const { w, e } = this;
    const helpers = w.enemies.filter((o) => o.kin === e.id);
    const crowded = w.enemies.length > (w.lords.length > 1 ? 9 : 7);
    if (e.lord && BODY_PARTS[e.boss!].some((part, i) => e.lord!.gone[i] && part.stops.includes(m.do))) return false;
    if (this.body.rooted && WALKS.includes(m.do)) return false;
    switch (m.do) {
      case 'summon': case 'army': case 'eggs': return !crowded;
      case 'arms': return helpers.filter((o) => o.kind === 'arm').length < 2;
      case 'totems': return !helpers.some((o) => o.kind === 'totem');
      case 'clones': case 'twin': return !helpers.some((o) => o.role) && !crowded;
      case 'feast': return helpers.some((o) => !o.boss) || w.random() < 0.3;
      case 'drop': case 'fence': return w.blocks.length < 9;
      case 'mines': return w.mines.length < 4;
      case 'gloom': return w.gloom < 1;
      case 'drift': return !w.drift;
      case 'shell': return e.shell === 0;
      case 'split': return !helpers.some((o) => o.role);
      case 'mirror': return w.mirror === 0;
      case 'tether': return !w.ropes.length;
      case 'link': return w.lords.filter((o) => o.down === 0).length > 1;
      case 'rewind': return this.trail[this.target.id].length > 15;
      default: return true;
    }
  }

  /** What makes a repeated fight harder goes on whatever the boss is doing. */
  stepMarks() {
    const { w, e, beat } = this;
    if (!w.marks.size || e.guard > 0 || w.lords[0] !== e) return;
    const p = this.people[Math.floor(w.random() * this.people.length)];
    if (!p) return;
    const near = (far: number) => { const s = { x: p.x + (w.random() - 0.5) * far, y: p.y + (w.random() - 0.5) * far }; w.contain(s, 14); return s; };
    if (w.marks.has('mines') && (beat.mines -= STEP) <= 0) { beat.mines = REMATCH.mines; for (let i = 0; i < 2; i++) this.mine(near(170)); }
    if (w.marks.has('stars') && (beat.stars -= STEP) <= 0) { beat.stars = REMATCH.stars; const s = near(50); this.mark(s.x, s.y, 27, 1.15, { do: 'rain' }, 0.7); }
    if (w.marks.has('walls') && (beat.walls -= STEP) <= 0) { beat.walls = REMATCH.walls; const s = near(200); if (w.blocks.length < 8) this.boulder(s, 1.1, { do: 'drop' }); }
    if (w.marks.has('dark')) w.gloom = Math.max(w.gloom, 0.5);
    if (w.marks.has('clone') && w.phaseT > 6 && !w.enemies.some((o) => o.role) && Math.round(w.phaseT * 60) % 720 === 0) this.copy('clone', near(160));
  }

  stroll() {
    const { e, body: plan } = this;
    if (plan.rooted) return;
    const gap = dist(e, this.target);
    const toward = angleTo(e, this.target);
    e.dir = toward;
    if (gap > plan.gap + 25) this.w.walk(e, toward);
    else if (gap < plan.gap - 25) this.w.walk(e, toward + Math.PI);
    else this.w.walk(e, toward + (Math.PI / 2) * e.strafe, 0.7);
  }

  /** The start of a new stage: a moment of safety for everyone, and a wave to jump. A new body takes longer. */
  *roar(changed: boolean, stage: Stage): Script {
    const { e, w } = this;
    let time = changed ? CHANGE : 1.2;
    w.hush(e);
    w.drift = null;
    e.shell = 0;
    e.open = 0;
    if (stage.fake) {
      // It lies there as if it were over.
      e.guard = 9;
      e.hidden = false;
      e.z = 0;
      e.state = 'recover';
      e.t = 2.4;
      e.furious = true;
      w.events.push({ type: 'twist', x: e.x, y: e.y, name: stage.twist?.[0] ?? '倒下了……？', text: '' });
      for (const o of w.enemies) if (o.kin === e.id) o.hp = Math.min(o.hp, 0);
      yield* this.wait(2.4);
      e.furious = false;
      time = CHANGE;
    }
    if (stage.twist) w.events.push({ type: 'twist', x: e.x, y: e.y, name: stage.fake ? '……還沒結束' : stage.twist[0], text: stage.twist[1] });
    e.soft = stage.soft ?? 1;
    const longer = Math.round(e.maxHp * (stage.grow ?? 0));
    e.maxHp += longer;
    e.hp += longer;
    const [from, full] = [e.hp, Math.max(e.hp, Math.round(e.maxHp * (stage.refill ?? 0)))];
    e.guard = time + 0.5;
    e.hidden = false;
    e.z = 0;
    e.state = 'wind';
    e.t = time;
    w.events.push({ type: 'roar', x: e.x, y: e.y, boss: this.plan.id, stage: e.stage, changed });
    yield* this.wait(time, (k) => { if (full > from) e.hp = Math.round(lerp(from, full, k)); });
    e.state = 'recover';
    w.addRing(e, e.x, e.y, 330, this.hurt(0.7));
    if (changed) { yield* this.wait(0.5); w.addRing(e, e.x, e.y, 330, this.hurt(0.7), 150, 0.2); }
    yield* this.wait(0.6);
    if (stage.first) { this.last = stage.first.do; yield* this.perform(stage.first); }
  }

  wind(time: number) {
    this.e.state = 'wind';
    this.e.t = time;
  }

  /** A red circle that strikes by itself. */
  mark(x: number, y: number, r: number, time: number, move: Move, share = 1, extra: Partial<Zone> = {}) {
    this.w.warnCircle(this.e, x, y, r, time, { boom: { damage: Math.round(this.hurt(share)), push: 190, field: move.field }, ...extra });
  }

  lane(x: number, y: number, angle: number, len: number, r: number, time: number, boom?: Zone['boom']) {
    this.w.zones.push({ owner: this.e.id, shape: 'line', x, y, r, angle, len, t: 0, dur: time, boom });
  }

  *shockwaves(count: number, share = 0.8): Script {
    for (let i = 0; i < count; i++) {
      this.w.addRing(this.e, this.e.x, this.e.y, this.w.field.r * 1.7, this.hurt(share), 118 + i * 8, i ? 0.15 : 0.55);
      if (i < count - 1) yield* this.wait(0.62);
    }
  }

  // ---- moves ----

  /** Leaps onto its target. */
  *hop(m: Move): Script {
    const { e, w } = this;
    for (let i = 0; i < (m.n ?? 1); i++) {
      const spot = { x: this.target.x, y: this.target.y };
      w.contain(spot, w.radius(e) * 0.7);
      const up = this.quick(0.5);
      this.mark(spot.x, spot.y, w.radius(e) + 24, up + 0.42, m);
      this.wind(up);
      e.dir = angleTo(e, spot);
      yield* this.wait(up);
      const from = { x: e.x, y: e.y };
      e.state = 'leap';
      yield* this.wait(0.42, (k) => {
        e.x = lerp(from.x, spot.x, k);
        e.y = lerp(from.y, spot.y, k);
        e.z = sin(k * Math.PI) * 70;
      });
      e.z = 0;
      e.state = 'recover';
      e.t = 0.3;
      yield* this.shockwaves(m.rings ?? 0, 0.75);
      yield* this.wait(this.quick(0.35));
    }
  }

  /** A heavy blow in front, then waves. */
  *pound(m: Move): Script {
    const { e, w } = this;
    const up = this.quick(0.85);
    const reach = w.radius(e) + 16;
    e.dir = angleTo(e, this.target);
    this.mark(e.x + cos(e.dir) * reach, e.y + sin(e.dir) * reach, w.radius(e) + 30, up, m, 1.25);
    this.wind(up);
    yield* this.wait(up);
    e.state = 'leap';
    yield* this.shockwaves(m.rings ?? 1);
    yield* this.wait(0.4);
  }

  *fan(m: Move): Script {
    const { e } = this;
    this.wind(this.quick(0.55));
    yield* this.wait(this.quick(0.55));
    for (let v = 0; v < (m.n ?? 2); v++) {
      e.dir = angleTo(e, this.target);
      const count = 5 + (v % 2) + Math.round(this.rage * 1.4);
      for (let i = 0; i < count; i++) this.shoot(e.x, e.y, e.dir + (i - (count - 1) / 2) * 0.24, 150 + this.rage * 14, 0.65);
      e.state = 'leap';
      yield* this.wait(this.quick(0.5));
    }
  }

  *spiral(m: Move): Script {
    const { e, w } = this;
    this.wind(this.quick(0.6));
    yield* this.wait(this.quick(0.6));
    e.state = 'leap';
    const arms = m.arms ?? 2;
    const turn = (w.random() < 0.5 ? 1 : -1) * 0.21;
    let angle = w.random() * TAU;
    for (let t = 0; t < (m.time ?? 2.5); t += 0.13) {
      for (let a = 0; a < arms; a++) this.shoot(e.x, e.y, angle + (a / arms) * TAU, 120, 0.55, { life: 3.4 });
      angle += turn;
      yield* this.wait(0.13);
    }
  }

  /** Rings of shots with gaps that shift every time. */
  *burst(m: Move): Script {
    const { e } = this;
    this.wind(this.quick(0.5));
    yield* this.wait(this.quick(0.5));
    for (let v = 0; v < (m.n ?? 2); v++) {
      for (let i = 0; i < 16; i++) this.shoot(e.x, e.y, ((i + (v % 2) / 2) / 16) * TAU, 135, 0.6);
      e.state = 'leap';
      yield* this.wait(this.quick(0.55));
    }
  }

  *rain(m: Move): Script {
    const { e, w } = this;
    e.state = 'leap';
    for (let i = 0; i < (m.n ?? 6); i++) {
      const p = this.people[i % Math.max(1, this.people.length)];
      if (!p) return;
      const off = i % 3 === 2 ? 60 : 0;
      this.mark(p.x + (w.random() - 0.5) * off, p.y + (w.random() - 0.5) * off, 27, this.quick(0.95), m, 0.85, { sky: this.looks.sky });
      yield* this.wait(this.quick(0.34));
    }
    yield* this.wait(0.4);
  }

  *charge(m: Move): Script {
    const { e, w } = this;
    const speed = 460;
    for (let i = 0; i < (m.n ?? 1); i++) {
      const up = this.quick(i ? 0.5 : 0.7);
      e.dir = angleTo(e, this.target);
      const time = Math.min(0.62, (dist(e, this.target) + 90) / speed);
      const wide = w.radius(e) * 0.8;
      this.lane(e.x, e.y, e.dir, speed * time + 20, wide, up + time);
      this.wind(up);
      yield* this.wait(up);
      w.events.push({ type: 'charge', x: e.x, y: e.y });
      e.state = 'leap';
      let trail = 0;
      let crash = false;
      yield* this.wait(time, () => {
        if (crash) return;
        const hit = w.blocks.find((b) => dist(b, e) < b.r + wide * 0.8 && cos(angleTo(e, b) - e.dir) > 0);
        if (hit) { crash = true; if (hit.max) w.chip(hit, 9); return; }
        e.x += cos(e.dir) * speed * STEP;
        e.y += sin(e.dir) * speed * STEP;
        w.contain(e, w.radius(e) * 0.7);
        for (const p of w.players) if (dist(p, e) < wide + 4) w.hurtPlayer(p, this.hurt(), { x: e.x - cos(e.dir) * 12, y: e.y - sin(e.dir) * 12 }, 260);
        if (m.field && (trail += STEP) > 0.08) { trail = 0; w.addField(e, m.field, e.x, e.y, 19, 3.2, this.hurt(0.4)); }
      });
      e.state = 'recover';
      e.t = 0.2;
      if (crash) {
        // Whoever lures it into something hard gets time to hit back.
        this.call('撞暈了');
        w.events.push({ type: 'slam', x: e.x, y: e.y, r: 40 });
        e.open = 2.4;
        yield* this.wait(2.4);
        return;
      }
      yield* this.wait(this.quick(0.22));
    }
  }

  /** Beams that turn around the boss. */
  *sweep(m: Move): Script {
    const { e, w } = this;
    const arms = m.arms ?? 2;
    const time = m.time ?? 3;
    const warn = this.quick(1.1);
    const from = angleTo(e, this.target) + Math.PI / arms;
    const spin = (w.random() < 0.5 ? 1 : -1) * (1.15 + this.rage * 0.13);
    for (let a = 0; a < arms; a++) w.beams.push({ owner: e.id, x: e.x, y: e.y, angle: from + (a / arms) * TAU, spin, len: w.field.r * 0.95, t: 0, warn, dur: warn + time, damage: Math.round(this.hurt(0.85)) });
    this.wind(warn);
    yield* this.wait(warn);
    e.state = 'leap';
    yield* this.wait(time);
  }

  *summon(m: Move): Script {
    const { e, w } = this;
    this.wind(0.7);
    yield* this.wait(0.7);
    const count = (m.n ?? 2) + (this.people.length > 1 ? 1 : 0);
    for (let i = 0; i < count; i++) {
      const a = w.random() * TAU;
      const spot = { x: e.x + cos(a) * 80, y: e.y + sin(a) * 80 };
      w.contain(spot, 12);
      const help = w.addEnemy(m.kind ?? 'moss', spot.x, spot.y);
      help.level = e.level;
      // Helpers are weaker than wild ones, so the boss stays the main thing.
      help.hp = help.maxHp = Math.round(help.maxHp * (1 + 0.22 * (e.level - 1)));
      help.power = e.power * 0.75;
    }
    yield* this.wait(0.3);
  }

  /** Dives, follows from below, and breaks out under someone. */
  *burrow(m: Move): Script {
    const { e, w } = this;
    this.wind(0.45);
    yield* this.wait(0.45);
    e.hidden = true;
    for (let i = 0; i < (m.n ?? 1); i++) {
      const p = this.people[i % Math.max(1, this.people.length)] ?? this.target;
      yield* this.wait(this.quick(0.75), () => {
        const a = angleTo(e, p);
        const step = Math.min(dist(e, p), 250 * STEP);
        e.x += cos(a) * step;
        e.y += sin(a) * step;
      });
      const up = this.quick(0.62);
      this.mark(e.x, e.y, w.radius(e) + 26, up, m, 1.1);
      yield* this.wait(up);
      e.hidden = false;
      e.state = 'leap';
      for (let s = 0; s < 8; s++) this.shoot(e.x, e.y, ((s + 0.5) / 8) * TAU, 130, 0.55, { life: 2.4 });
      yield* this.shockwaves(m.rings ?? 0, 0.75);
      yield* this.wait(this.quick(0.75));
      if (i < (m.n ?? 1) - 1) { this.wind(0.3); yield* this.wait(0.3); e.hidden = true; }
    }
  }

  /** A row of shots across the whole ring, with one hole in it. */
  *walls(m: Move): Script {
    const { e, w } = this;
    const { x, y, r } = w.field;
    this.wind(this.quick(0.6));
    yield* this.wait(this.quick(0.6));
    e.state = 'leap';
    for (let i = 0; i < (m.n ?? 2); i++) {
      const dir = (Math.floor(w.random() * 4) / 4) * TAU;
      const [cx, sx] = [cos(dir), sin(dir)];
      const { target: p } = this;
      const across = (p.y - y) * cx - (p.x - x) * sx;
      const hole = Math.max(-r * 0.7, Math.min(r * 0.7, across + (w.random() - 0.5) * 190));
      for (let s = -r; s <= r; s += 21) {
        if (Math.abs(s - hole) < 36) continue;
        this.shoot(x - cx * r - sx * s, y - sx * r + cx * s, dir, 128, 0.7, { life: (r * 2) / 128 });
      }
      yield* this.wait(this.quick(1.25));
    }
  }

  /** Burning lanes, first one way, then the other. */
  *grid(m: Move): Script {
    const { e, w } = this;
    const { x, y, r } = w.field;
    const base = w.random() * Math.PI;
    this.wind(this.quick(0.5));
    for (let i = 0; i < (m.n ?? 2); i++) {
      const dir = base + (i % 2) * (Math.PI / 2);
      const [cx, sx] = [cos(dir), sin(dir)];
      const shift = w.random() * 78;
      const time = this.quick(1.05);
      for (let s = -r + shift; s < r; s += 78) {
        const half = Math.sqrt(Math.max(0, r * r - s * s));
        if (half < 40) continue;
        this.lane(x - cx * half - sx * s, y - sx * half + cx * s, dir, half * 2, 17, time, { damage: Math.round(this.hurt(0.9)), push: 60, field: m.field });
      }
      yield* this.wait(time);
      e.state = 'leap';
      yield* this.wait(0.15);
    }
  }

  /** Marks that follow each player. Standing together makes both explode on both. */
  *marks(m: Move): Script {
    for (let i = 0; i < (m.n ?? 1); i++) {
      const time = this.quick(1.7);
      for (const p of this.people) this.mark(p.x, p.y, 44, time, m, 1.05, { follow: p.id });
      this.wind(time);
      yield* this.wait(time * 0.72, () => this.stroll());
      yield* this.wait(time * 0.28);
      yield* this.wait(0.15);
    }
  }

  /** Drags everyone in, then slams. */
  *pull(m: Move): Script {
    const { e, w } = this;
    const time = this.quick(1.7);
    this.mark(e.x, e.y, 95, time, m, 1.4);
    this.wind(time);
    yield* this.wait(time, () => {
      for (const p of this.people) {
        if (p.dodge > 0) continue;
        const a = angleTo(p, e);
        if (dist(p, e) < w.radius(e) + 8) continue;
        p.x += cos(a) * 45 * STEP;
        p.y += sin(a) * 45 * STEP;
        w.contain(p, 7, p.air > 0);
      }
    });
    yield* this.wait(0.45);
  }

  /** Vanishes, returns behind someone, and strikes. */
  *blink(m: Move): Script {
    const { e, w } = this;
    this.wind(0.3);
    yield* this.wait(0.3);
    e.hidden = true;
    w.events.push({ type: 'charge', x: e.x, y: e.y });
    yield* this.wait(this.quick(0.5));
    const a = this.target.facing + Math.PI + (w.random() - 0.5);
    e.x = this.target.x + cos(a) * 62;
    e.y = this.target.y + sin(a) * 62;
    w.contain(e, w.radius(e));
    e.hidden = false;
    yield* this.pound({ ...m, rings: 1 });
  }

  /** The ground breaks open in a line that keeps turning towards someone. */
  *chase(m: Move): Script {
    const { e } = this;
    const up = this.quick(0.7);
    this.wind(up);
    for (let i = 0; i < (m.n ?? 2); i++) {
      const p = this.people[i % Math.max(1, this.people.length)];
      if (!p) return;
      const at = { x: e.x, y: e.y };
      let dir = angleTo(at, p);
      for (let k = 0; k < 9; k++) {
        const turn = atan2(sin(angleTo(at, p) - dir), cos(angleTo(at, p) - dir));
        dir += Math.max(-0.5, Math.min(0.5, turn));
        at.x += cos(dir) * 36;
        at.y += sin(dir) * 36;
        // Only every third piece burns on, so there is always a way out.
        this.mark(at.x, at.y, 23, up, k % 3 ? { ...m, field: undefined } : m, 0.85);
        yield* this.wait(0.09);
      }
      e.state = 'leap';
      yield* this.wait(this.quick(0.3));
    }
    yield* this.wait(up * 0.6);
  }

  /** Lanes in every direction out of its own body, then the same between them. */
  *star(m: Move): Script {
    const { e, w } = this;
    const arms = m.arms ?? 7;
    const base = angleTo(e, this.target);
    this.wind(this.quick(0.95));
    for (let i = 0; i < (m.n ?? 3); i++) {
      const time = this.quick(0.95);
      for (let a = 0; a < arms; a++) this.lane(e.x, e.y, base + ((a + (i % 2) / 2) / arms) * TAU, w.field.r * 1.8, 15, time, { damage: Math.round(this.hurt(0.9)), push: 60, field: a % 2 ? undefined : m.field });
      yield* this.wait(time);
      e.state = 'leap';
      yield* this.wait(0.12);
    }
    yield* this.wait(0.3);
  }

  /** Closes in around each player and leaves one way out. */
  *cage(m: Move): Script {
    for (let i = 0; i < (m.n ?? 1); i++) {
      const time = this.quick(1.45);
      this.wind(time);
      for (const p of this.people) {
        const way = this.w.random() * TAU;
        this.mark(p.x, p.y, 46, time, m, 1.05);
        for (let k = 1; k < 9; k++) {
          const a = way + ((k + 0.5) / 10) * TAU;
          this.mark(p.x + cos(a) * 82, p.y + sin(a) * 82, 27, time * 0.8, { ...m, field: undefined }, 0.85);
        }
      }
      yield* this.wait(time);
      yield* this.wait(this.quick(0.35));
    }
  }

  /** Something falls, and bursts into shots where it lands. */
  *comet(m: Move): Script {
    const { e, w } = this;
    this.wind(this.quick(0.4));
    yield* this.wait(this.quick(0.4));
    e.state = 'leap';
    for (let i = 0; i < (m.n ?? 3); i++) {
      const p = this.people[i % Math.max(1, this.people.length)];
      if (!p) return;
      const at = { x: p.x, y: p.y };
      const time = this.quick(1);
      this.mark(at.x, at.y, 34, time, m, 1.05, { sky: this.looks.sky });
      yield* this.wait(time);
      const turn = w.random() * TAU;
      for (let k = 0; k < 8; k++) this.shoot(at.x, at.y, turn + (k / 8) * TAU, 120, 0.55, { life: 2 });
      yield* this.wait(0.1);
    }
    yield* this.wait(0.3);
  }

  /** Two moves at once. */
  *mix(m: Move): Script {
    let running = m.with!.map((part) => this[part.do](part));
    for (;;) {
      running = running.filter((s) => !s.next().done);
      if (!running.length) return;
      yield;
    }
  }

  // ---- the special ones ----

  /** Somewhere in the ring, away from its middle. */
  place(near?: Player, far = 120) {
    const { w } = this;
    const { x, y, r } = w.field;
    const a = w.random() * TAU;
    const d = near ? 50 + w.random() * (far - 50) : r * (0.3 + w.random() * 0.55);
    const at = near ?? { x, y };
    const spot = { x: at.x + cos(a) * d, y: at.y + sin(a) * d };
    w.contain(spot, 18);
    return spot;
  }

  /** Something it has brought along. Health is counted in hits of players at its level. */
  bring(kind: EnemyKind, at: { x: number; y: number }, share: number, life?: number): Enemy {
    const { e, w } = this;
    const o = w.addEnemy(kind, at.x, at.y);
    o.level = e.level;
    o.kin = e.id;
    o.hp = o.maxHp = Math.max(1, Math.round(ENEMIES[kind].hp * share * foeScale(e.level).hp * (this.people.length > 1 ? 1.5 : 1)));
    o.power = e.power * 0.75;
    o.life = life;
    return o;
  }

  /** A copy that looks the same but breaks quickly, or a second body with health of its own. */
  copy(role: 'clone' | 'twin', at: { x: number; y: number }) {
    const { e, w } = this;
    const o = w.addBoss(this.plan.id, e.level, at.x, at.y, role);
    o.stage = e.stage;
    o.name = e.name;
    o.kin = e.id;
    o.guard = 0.5;
    o.t = 0.5;
    o.power = e.power * (role === 'clone' ? 0.6 : 0.75);
    o.hp = o.maxHp = o.baseHp = Math.round(e.baseHp * (role === 'clone' ? 0.022 : 0.11));
    if (role === 'clone') o.life = 16;
    else o.size = 0.68;
    return o;
  }

  /** Copies step out of it, and nobody saw which one is real. */
  *clones(m: Move): Script {
    const { e, w } = this;
    this.wind(0.6);
    yield* this.wait(0.6);
    const { x, y, r } = w.field;
    const all = (m.n ?? 2) + 1;
    const mine = Math.floor(w.random() * all);
    const from = w.random() * TAU;
    w.events.push({ type: 'charge', x: e.x, y: e.y });
    for (let i = 0; i < all; i++) {
      const at = { x: x + cos(from + (i / all) * TAU) * r * 0.5, y: y + sin(from + (i / all) * TAU) * r * 0.5 };
      w.contain(at, w.radius(e));
      if (i === mine) [e.x, e.y] = [e.px, e.py] = [at.x, at.y];
      else this.copy('clone', at);
    }
    yield* this.wait(0.5);
  }

  *twin(_m: Move): Script {
    const { e, w } = this;
    this.wind(0.8);
    yield* this.wait(0.8);
    w.events.push({ type: 'slam', x: e.x, y: e.y, r: 50 });
    const a = angleTo(e, this.target) + Math.PI / 2;
    const at = { x: e.x + cos(a) * 60, y: e.y + sin(a) * 60 };
    w.contain(at, 20);
    this.copy('twin', at);
    yield* this.wait(0.4);
  }

  /** Hides behind a second bar. Broken in time, it is helpless; otherwise it heals and strikes back. */
  *shell(m: Move): Script {
    const { e, w } = this;
    this.wind(0.5);
    yield* this.wait(0.5);
    e.shell = e.shellMax = Math.round(e.baseHp * 0.06);
    w.events.push({ type: 'shell', x: e.x, y: e.y, r: w.radius(e), broken: false });
    const time = m.time ?? 8;
    for (let t = 0; t < time && e.shell > 0; t += STEP) {
      this.stroll();
      if (Math.floor(t / 1.7) !== Math.floor((t - STEP) / 1.7) && t > 0.5) {
        const turn = w.random() * TAU;
        for (let i = 0; i < 10; i++) this.shoot(e.x, e.y, turn + (i / 10) * TAU, 105, 0.5);
      }
      yield;
    }
    if (e.shell <= 0) {
      this.call('護甲碎了');
      e.state = 'recover';
      e.t = e.open = 3;
      yield* this.wait(3);
      return;
    }
    e.shell = 0;
    w.mend(e, this.roomToHeal(0.08));
    e.state = 'leap';
    yield* this.shockwaves(3);
  }

  /** Healing never leads back into an earlier stage. */
  roomToHeal(share: number) {
    const { e } = this;
    const top = this.stage.refill || e.stage === 0 ? 1 : Math.max(this.stage.at, 0.3);
    return Math.max(0, Math.min(e.maxHp * share, e.maxHp * top - e.hp));
  }

  /** Pays with its own health: blood rains from the sky, and for a while it knows no rest. */
  *sacrifice(m: Move): Script {
    const { e, w } = this;
    this.wind(0.9);
    const next = this.plan.stages[e.stage + 1];
    const least = next && next.at > 0 ? e.maxHp * next.at + 2 : e.maxHp * 0.02;
    const price = Math.max(0, Math.min(e.maxHp * 0.05, e.hp - least));
    const from = e.hp;
    yield* this.wait(0.9, (k) => { e.hp = Math.min(e.hp, Math.round(from - price * k)); });
    w.events.push({ type: 'twist', x: e.x, y: e.y, name: '', text: '牠用自己的血換力量，接下來十秒出手更快' }, { type: 'burst', x: e.x, y: e.y, r: 50 });
    this.fever = 10;
    e.state = 'leap';
    for (let i = 0; i < 9; i++) {
      const p = this.people[i % Math.max(1, this.people.length)];
      if (!p) return;
      const at = i % 3 ? this.place(p, 110) : { x: p.x, y: p.y };
      this.mark(at.x, at.y, 26, this.quick(0.9), m, 0.8, { sky: 'blood' });
      yield* this.wait(0.12);
    }
    yield* this.wait(0.7);
  }

  /** Eggs lie around for some seconds. Whatever is not broken in time hatches. */
  *eggs(m: Move): Script {
    this.wind(0.6);
    yield* this.wait(0.6);
    const count = (m.n ?? 3) + (this.people.length > 1 ? 1 : 0);
    const kinds = m.kinds ?? ['mite', 'mite'];
    for (let i = 0; i < count; i++) {
      const o = this.bring('egg', this.place(), i ? 0.8 : 1.6);
      // The first one is larger, and what comes out of it is stronger.
      o.size = i ? 1 : 1.35;
      o.cool = 6 + i * 0.5;
      o.brood = i ? kinds.slice(1) : [kinds[0]];
      yield* this.wait(0.12);
    }
  }

  *totems(m: Move): Script {
    this.wind(0.7);
    yield* this.wait(0.7);
    const count = (m.n ?? 2) + (this.people.length > 1 ? 1 : 0);
    for (let i = 0; i < count; i++) {
      const o = this.bring('totem', this.place(), 1, 20);
      o.stage = { heal: 0, guard: 1, gun: 2 }[m.totem ?? 'heal'];
      o.cool = 1 + i * 0.5;
    }
  }

  *arms(m: Move): Script {
    this.wind(0.6);
    yield* this.wait(0.6);
    for (let i = 0; i < (m.n ?? 3); i++) {
      const p = this.people[i % Math.max(1, this.people.length)];
      this.bring('arm', this.place(p, 110), 0.8, 18).cool = 0.7 + i * 0.4;
      yield* this.wait(0.15);
    }
  }

  /** Strong ones and weak ones together. */
  *army(m: Move): Script {
    const { e, w } = this;
    this.wind(0.8);
    yield* this.wait(0.8);
    const kinds = [...(m.kinds ?? ['moss', 'mite', 'mite'])];
    if (this.people.length > 1) kinds.push(...kinds.slice(1));
    kinds.forEach((kind, i) => {
      const a = (i / kinds.length) * TAU;
      const at = { x: e.x + cos(a) * 85, y: e.y + sin(a) * 85 };
      w.contain(at, 12);
      const o = this.bring(kind, at, i ? 0.7 : 1.7);
      if (i) return;
      o.size = 1.25;
      o.power = e.power * 0.9;
      bestow(w, o, 1);
    });
    yield* this.wait(0.3);
  }

  /** Something heavy lands and stays there. */
  boulder(at: { x: number; y: number }, time: number, m: Move) {
    const { block, sky } = this.looks;
    this.mark(at.x, at.y, 26, time, m, 0.95, { sky: SOLID[block] ?? sky, block: { kind: block, r: 15, hits: m.hard ? 0 : 3, dur: m.hard ? 13 : 20 } });
  }

  *drop(m: Move): Script {
    this.wind(this.quick(0.5));
    yield* this.wait(this.quick(0.5));
    this.e.state = 'leap';
    const count = m.n ?? 4;
    for (let i = 0; i < count; i++) {
      const p = this.people[i % Math.max(1, this.people.length)];
      if (!p) return;
      this.boulder(i < 2 ? { x: p.x, y: p.y } : this.place(), this.quick(1.15), m);
      yield* this.wait(0.22);
    }
    yield* this.wait(0.8);
  }

  /** Light from the boss fills the whole ring. Only the shadow of an obstacle is safe. */
  *cover(m: Move): Script {
    const { e, w } = this;
    const short = 3 - w.blocks.length;
    if (short > 0) {
      for (let i = 0; i < short + 1; i++) this.boulder(this.place(this.people[i % Math.max(1, this.people.length)], 100), this.quick(1), { ...m, hard: false });
      yield* this.wait(this.quick(1) + 0.2);
    }
    const time = Math.max(2, this.quick(2.7));
    this.wind(time);
    this.everywhere(time, 1.5, { cover: true });
    yield* this.wait(time + 0.3);
    e.state = 'recover';
    yield* this.wait(0.7);
  }

  everywhere(time: number, share: number, extra: Partial<Zone>) {
    const { e, w } = this;
    w.zones.push({ owner: e.id, shape: 'all', x: e.x, y: e.y, r: w.field.r, angle: 0, len: 0, t: 0, dur: time, boom: { damage: Math.round(this.hurt(share)), push: 220 }, ...extra });
  }

  /** Everything is struck apart from a few bright circles. With two players, one of them moves along with somebody. */
  *safe(m: Move): Script {
    const { w } = this;
    for (let i = 0; i < (m.n ?? 1); i++) {
      const time = Math.max(1.6, this.quick(i ? 2.1 : 2.6));
      const crew = this.people;
      const spots: NonNullable<Zone['safe']> = crew.map((p) => ({ ...this.place(p, 105), r: 31 }));
      if (crew.length > 1 && i % 2) {
        const lead = crew[Math.floor(w.random() * crew.length)];
        spots.splice(0, 9, { x: lead.x, y: lead.y, r: 40, follow: lead.id });
      }
      this.wind(time);
      this.everywhere(time, 1.35, { safe: spots });
      yield* this.wait(time + 0.35);
    }
    yield* this.wait(0.3);
  }

  /** A flood or a storm pushes everybody, and brings things along. */
  *drift(m: Move): Script {
    const { e, w } = this;
    const { x, y, r } = w.field;
    const time = m.time ?? 5;
    const dir = Math.floor(w.random() * 4) * (Math.PI / 2);
    this.wind(1);
    yield* this.wait(1);
    e.state = 'leap';
    w.drift = { dir, speed: 46 + this.rage * 5, t: time };
    for (let t = 0; t < time; t += 0.42) {
      const s = (w.random() - 0.5) * 1.7 * r;
      this.shoot(x - cos(dir) * r - sin(dir) * s, y - sin(dir) * r + cos(dir) * s, dir, 165, 0.6, { life: (r * 2) / 165 });
      yield* this.wait(0.42);
    }
  }

  *gloom(m: Move): Script {
    this.wind(0.8);
    yield* this.wait(0.8);
    this.w.gloom = m.time ?? 12;
  }

  mine(at: { x: number; y: number }) {
    const { w, e } = this;
    w.mines.push({ id: w.newId(), x: at.x, y: at.y, r: 21, t: 0, dur: 15, damage: Math.round(this.hurt(0.9)), owner: e.id });
  }

  *mines(m: Move): Script {
    this.wind(0.6);
    yield* this.wait(0.6);
    for (let i = 0; i < (m.n ?? 6); i++) {
      this.mine(this.place(i % 2 ? undefined : this.people[(i / 2) % Math.max(1, this.people.length)], 130));
      yield* this.wait(0.08);
    }
  }

  /** Walls right across the ring, each with two ways through. */
  *fence(m: Move): Script {
    const { w } = this;
    const { x, y, r } = w.field;
    const { block } = this.looks;
    const base = w.random() * Math.PI;
    this.wind(0.9);
    for (let i = 0; i < (m.n ?? 1); i++) {
      const dir = base + i * (Math.PI / 2);
      const holes = [-0.5, 0.45].map((h) => (h + (w.random() - 0.5) * 0.3) * r);
      for (let s = -r + 22; s < r - 10; s += 27) {
        if (holes.some((h) => Math.abs(h - s) < 34) || (i && Math.abs(s) < 30)) continue;
        this.mark(x + cos(dir) * s, y + sin(dir) * s, 15, 1, m, 0.7, { block: { kind: block, r: 13, hits: m.hard ? 0 : 2, dur: m.hard ? 9 : 13 } });
      }
    }
    yield* this.wait(1.1);
  }

  /** Strikes from the sky walk outward in turning arms. */
  *march(m: Move): Script {
    const { e, w } = this;
    const arms = m.arms ?? 4;
    const from = w.random() * TAU;
    const spin = (w.random() < 0.5 ? 1 : -1) * 0.2;
    const at = { x: e.x, y: e.y };
    this.wind(this.quick(0.7));
    yield* this.wait(this.quick(0.7));
    e.state = 'leap';
    for (let k = 1; k < 11; k++) {
      for (let a = 0; a < arms; a++) {
        const turn = from + (a / arms) * TAU + k * spin;
        const spot = { x: at.x + cos(turn) * k * 33, y: at.y + sin(turn) * k * 33 };
        if (dist(spot, w.field) < w.field.r + 10) this.mark(spot.x, spot.y, 21, this.quick(0.8), m, 0.85, { sky: this.looks.sky });
      }
      yield* this.wait(this.quick(0.2));
    }
    yield* this.wait(0.7);
  }

  /** Discs that slow down and come back. */
  *discs(m: Move): Script {
    const { e } = this;
    this.wind(this.quick(0.55));
    yield* this.wait(this.quick(0.55));
    e.state = 'leap';
    const n = m.n ?? 4;
    for (let v = 0; v < 2; v++) {
      e.dir = angleTo(e, this.target);
      for (let i = 0; i < n; i++) this.shoot(e.x, e.y, e.dir + (i - (n - 1) / 2) * (n > 5 ? TAU / n : 0.42), 265, 0.75, { life: 2.7, back: 200, r: 5 });
      yield* this.wait(this.quick(0.9));
    }
    yield* this.wait(0.7);
  }

  /** Slow ones that follow. Obstacles catch them. */
  *seek(m: Move): Script {
    const { e } = this;
    this.wind(this.quick(0.5));
    yield* this.wait(this.quick(0.5));
    e.state = 'leap';
    const n = m.n ?? 4;
    for (let i = 0; i < n; i++) {
      this.shoot(e.x, e.y, e.dir + (i / n) * TAU, 86, 0.65, { life: 5, seek: 1.25, r: 3 });
      yield* this.wait(0.14);
    }
  }

  /** Like a spiral, but the shots bend on their way. */
  *curl(m: Move): Script {
    const { e, w } = this;
    this.wind(this.quick(0.6));
    yield* this.wait(this.quick(0.6));
    e.state = 'leap';
    const arms = m.arms ?? 3;
    const way = w.random() < 0.5 ? 1 : -1;
    let angle = w.random() * TAU;
    let beat = 0;
    for (let t = 0; t < (m.time ?? 2.5); t += 0.17) {
      // Every eighth beat it changes its mind.
      const bend = way * (Math.floor(beat++ / 8) % 2 ? -0.62 : 0.62);
      for (let a = 0; a < arms; a++) this.shoot(e.x, e.y, angle + (a / arms) * TAU, 128, 0.55, { life: 3.2, turn: bend });
      angle += way * 0.19;
      yield* this.wait(0.17);
    }
  }

  /** Climbs out of sight and comes down where somebody stands. */
  *dive(m: Move): Script {
    const { e, w } = this;
    this.wind(0.4);
    yield* this.wait(0.4);
    e.state = 'leap';
    yield* this.wait(0.35, (k) => { e.z = k * 190; });
    e.hidden = true;
    for (let i = 0; i < (m.n ?? 2); i++) {
      const p = this.people[i % Math.max(1, this.people.length)] ?? this.target;
      const time = this.quick(1.25);
      this.mark(p.x, p.y, w.radius(e) + 24, time + 0.22, m, 1.2, { follow: p.id });
      const zone = w.zones[w.zones.length - 1];
      yield* this.wait(time);
      [e.x, e.y] = [e.px, e.py] = [zone.x, zone.y];
      e.hidden = false;
      e.state = 'leap';
      yield* this.wait(0.22, (k) => { e.z = (1 - k) * 190; });
      e.z = 0;
      w.addRing(e, e.x, e.y, w.field.r * 1.3, this.hurt(0.7), 125, 0.12);
      yield* this.wait(this.quick(0.75));
      if (i < (m.n ?? 2) - 1) { yield* this.wait(0.25, (k) => { e.z = k * 190; }); e.hidden = true; }
    }
    e.z = 0;
    e.hidden = false;
  }

  /** Trades places with somebody, and leaves something unpleasant where it stood. */
  *swap(m: Move): Script {
    const { e, w } = this;
    const p = this.target;
    this.wind(0.7);
    yield* this.wait(0.7);
    if (p.downed || !p.active) return;
    const [here, there] = [{ x: e.x, y: e.y }, { x: p.x, y: p.y }];
    w.events.push({ type: 'charge', x: here.x, y: here.y }, { type: 'charge', x: there.x, y: there.y });
    [e.x, e.y] = [e.px, e.py] = [there.x, there.y];
    [p.x, p.y] = [p.px, p.py] = [here.x, here.y];
    w.contain(p, 7);
    [p.safeX, p.safeY] = [p.x, p.y];
    p.invuln = Math.max(p.invuln, 0.4);
    const time = Math.max(0.85, this.quick(1.15));
    this.mark(here.x, here.y, 62, time, m, 1.2);
    this.mark(there.x, there.y, 50, time + 0.35, m, 1);
    this.wind(time);
    yield* this.wait(time + 0.5);
  }

  /** Eats its own helpers to heal. Beaten in time, they feed nobody. */
  *feast(m: Move): Script {
    const { e, w } = this;
    const food = () => w.enemies.filter((o) => o.kin === e.id && !o.boss && o.hp > 0);
    if (!food().length) { yield* this.pull(m); return; }
    this.wind(2);
    yield* this.wait(2, () => {
      for (const o of food()) {
        if (dist(o, e) < w.radius(e)) continue;
        const a = angleTo(o, e);
        o.x += cos(a) * 62 * STEP;
        o.y += sin(a) * 62 * STEP;
      }
    });
    let eaten = 0;
    for (const o of food()) if (dist(o, e) < w.radius(e) + 40) { o.hp = 0; eaten++; w.events.push({ type: 'burst', x: o.x, y: o.y, r: 16 }); }
    if (eaten) w.mend(e, this.roomToHeal(0.025 * eaten));
    e.state = 'leap';
    yield* this.shockwaves(1);
  }

  /** Remembers somebody else's trick. */
  *echo(m: Move): Script {
    const { w } = this;
    for (let i = 0; i < (m.n ?? 1); i++) {
      const others = (Object.keys(BOSSES) as BossId[]).filter((id) => id !== this.plan.id && id !== this.mask && (!LATER.includes(id) || LATER.includes(this.plan.id)));
      const id = others[Math.floor(w.random() * others.length)];
      const moves = BOSSES[id].stages.flatMap((s) => s.moves).filter((o) => o.name && !NOT_BORROWED.includes(o.do) && this.fits(o));
      const move = moves[Math.floor(w.random() * moves.length)];
      if (!move) continue;
      this.mask = id;
      this.call(`學你的・${move.name!.split('・')[0]}`);
      yield* this[move.do](move);
      yield* this.wait(0.25);
    }
    this.mask = null;
  }

  // ---- what only the last ones know ----

  /** Time runs back: everything strikes where somebody has just walked, in the same order. */
  *rewind(m: Move): Script {
    const { e } = this;
    for (let i = 0; i < (m.n ?? 1); i++) {
      const time = this.quick(0.95);
      this.wind(time);
      for (const p of this.people) {
        const path = this.trail[p.id];
        let last = { x: 1e9, y: 0 };
        path.forEach((at, k) => {
          if (dist(at, last) < 15 && k < path.length - 1) return;
          last = at;
          this.mark(at.x, at.y, 22, time + k * 0.045, m, 0.9);
        });
      }
      yield* this.wait(time);
      e.state = 'leap';
      yield* this.wait(1.15);
    }
  }

  /** Shots fly out, hang in the air, and then all of them go for somebody. */
  *stop(m: Move): Script {
    const { e, w } = this;
    for (let i = 0; i < (m.n ?? 1); i++) {
      this.wind(this.quick(0.5));
      yield* this.wait(this.quick(0.5));
      e.state = 'leap';
      const from = w.shots.length;
      const turn = w.random() * TAU;
      const n = 11 + Math.round(this.rage) + (this.people.length > 1 ? 3 : 0);
      for (let k = 0; k < n; k++) this.shoot(e.x, e.y, turn + (k / n) * TAU, 150 + (k % 3) * 95, 0.5, { life: 5.2 });
      const mine = w.shots.slice(from);
      yield* this.wait(0.62);
      for (const s of mine) s.vx = s.vy = 0;
      w.events.push({ type: 'charge', x: e.x, y: e.y });
      yield* this.wait(Math.max(0.6, this.quick(0.9)));
      // Not all at once, or there would be no way through.
      for (const [k, s] of mine.entries()) {
        const p = this.people[k % Math.max(1, this.people.length)];
        if (!p) return;
        const dir = angleTo(s, p) + (w.random() - 0.5) * 0.3;
        s.vx = cos(dir) * 235;
        s.vy = sin(dir) * 235;
        if (k % 2) yield* this.wait(0.06);
      }
      yield* this.wait(this.quick(0.7));
    }
  }

  /** The hands of a clock: they stand still, then jump on by an hour. */
  *hands(m: Move): Script {
    const { e, w } = this;
    const warn = this.quick(1.1);
    const way = w.random() < 0.5 ? 1 : -1;
    const from = angleTo(e, this.target) - way * 0.9;
    const count = m.n ?? 9;
    const rest = Math.max(0.34, this.quick(0.52));
    const jump = 0.24;
    const arms = m.arms ?? 1;
    const all = Array.from({ length: arms + 1 }, (_, i) => {
      const short = i === arms;
      const o = { owner: e.id, x: e.x, y: e.y, angle: short ? from + Math.PI * 0.75 : from + (i / arms) * TAU, spin: (short ? -way : way) * 1e-5, len: w.field.r * (short ? 0.62 : 1), t: 0, warn, dur: warn + count * (rest + jump) + 0.1, damage: Math.round(this.hurt(0.7)) };
      w.beams.push(o);
      return { o, by: ((short ? -20 : 30) * way * Math.PI) / 180 };
    });
    this.wind(warn);
    yield* this.wait(warn);
    e.state = 'leap';
    const steps = Math.round(jump / STEP);
    for (let i = 0; i < count; i++) {
      yield* this.wait(rest);
      w.events.push({ type: 'plate', x: e.x, y: e.y });
      yield* this.wait(jump, () => { for (const { o, by } of all) o.angle += by / steps; });
    }
  }

  /** Ties everybody to a post, or two players to each other. Running tears it. */
  *tether(m: Move): Script {
    const { e, w } = this;
    for (let i = 0; i < (m.n ?? 1); i++) {
      const time = Math.max(2.3, this.quick(2.8));
      const damage = Math.round(this.hurt(1.05));
      const [a, b] = this.people;
      if (a && b && i % 2 === 0) w.ropes.push({ owner: e.id, who: a.id, to: b.id, x: b.x, y: b.y, t: 0, dur: time, need: 170, damage });
      else for (const p of this.people) w.ropes.push({ owner: e.id, who: p.id, x: p.x, y: p.y, t: 0, dur: time, need: 122, damage });
      this.wind(0.5);
      yield* this.wait(0.5);
      e.state = 'leap';
      const turn = w.random() * TAU;
      for (let k = 0; k < 10; k++) this.shoot(e.x, e.y, turn + (k / 10) * TAU, 115, 0.45);
      yield* this.wait(time - 0.4, () => this.stroll());
    }
  }

  /** Shots that come back from the edge of the ring. */
  *bounce(m: Move): Script {
    const { e, w } = this;
    this.wind(this.quick(0.55));
    yield* this.wait(this.quick(0.55));
    e.state = 'leap';
    const n = m.n ?? 6;
    const turn = angleTo(e, this.target);
    for (let i = 0; i < n; i++) {
      this.shoot(e.x, e.y, turn + (i / n) * TAU + (w.random() - 0.5) * 0.3, 165, 0.7, { life: 6.5, bounce: 3, r: 4 });
      yield* this.wait(0.09);
    }
    yield* this.wait(this.quick(0.6));
  }

  /** For a while every step goes the wrong way. */
  *mirror(m: Move): Script {
    const { e, w } = this;
    this.wind(0.8);
    yield* this.wait(0.8);
    e.state = 'leap';
    w.mirror = m.time ?? 5;
    w.events.push({ type: 'burst', x: e.x, y: e.y, r: 60 });
    yield* this.wait(0.7);
  }

  /** The ring becomes a table of squares. Most of them strike, and every round it is others. */
  *board(m: Move): Script {
    const { e, w } = this;
    const f = w.field;
    const size = 66;
    const half = Math.ceil(f.r / size);
    const key = (x: number, y: number) => `${Math.floor((x - f.x) / size)},${Math.floor((y - f.y) / size)}`;
    for (let i = 0; i < (m.n ?? 3); i++) {
      const time = Math.max(0.95, this.quick(i ? 1.25 : 1.55));
      const safe = new Set<string>();
      // One free square close to everybody, but never the one they stand on.
      for (const p of this.people) {
        const near: string[] = [];
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
          const at = { x: (Math.floor((p.x - f.x) / size) + dx + 0.5) * size + f.x, y: (Math.floor((p.y - f.y) / size) + dy + 0.5) * size + f.y };
          if (dist(at, f) < f.r - 30) near.push(key(at.x, at.y));
        }
        if (near.length) safe.add(near[Math.floor(w.random() * near.length)]);
      }
      this.wind(time);
      for (let x = -half; x < half; x++) for (let y = -half; y < half; y++) {
        const at = { x: f.x + (x + 0.5) * size, y: f.y + (y + 0.5) * size };
        const lucky = w.random() < 0.26;
        if (dist(at, f) > f.r + 16 || lucky || safe.has(key(at.x, at.y))) continue;
        this.lane(at.x - size / 2 + 2, at.y, 0, size - 4, size / 2 - 3, time, { damage: Math.round(this.hurt(0.85)), push: 60 });
        w.zones[w.zones.length - 1].tile = true;
      }
      yield* this.wait(time);
      e.state = 'leap';
      yield* this.wait(this.quick(0.3));
    }
  }

  /** Light between all who are still standing: a triangle that nobody should be on the edge of. */
  *link(m: Move): Script {
    const { e, w } = this;
    for (let i = 0; i < (m.n ?? 2); i++) {
      const all = w.lords.filter((o) => o.down === 0 && !o.hidden);
      const time = this.quick(1.2);
      this.wind(time);
      for (let a = 0; a < all.length; a++) for (let b = a + 1; b < all.length; b++) {
        const dir = angleTo(all[a], all[b]);
        // The light goes on behind them to the edge.
        this.lane(all[a].x - cos(dir) * 70, all[a].y - sin(dir) * 70, dir, dist(all[a], all[b]) + 140, 19, time, { damage: Math.round(this.hurt(1.1)), push: 120 });
      }
      yield* this.wait(time);
      e.state = 'leap';
      for (const o of all) for (let k = 0; k < 6; k++) this.shoot(o.x, o.y, e.dir + (k / 6) * TAU, 120, 0.5, { life: 2.2 });
      yield* this.wait(this.quick(0.6));
    }
  }

  /** Waves that come in from the edge. */
  *close(m: Move): Script {
    const { e, w } = this;
    this.wind(this.quick(0.7));
    yield* this.wait(this.quick(0.7));
    e.state = 'leap';
    for (let i = 0; i < (m.n ?? 2); i++) {
      w.addRing(e, w.field.x, w.field.y, w.field.r + 6, this.hurt(0.8), -(125 + i * 6), i ? 0.1 : 0.45);
      yield* this.wait(Math.max(0.62, this.quick(1)));
    }
    yield* this.wait(0.5);
  }

  /** Falls apart into the three it was made of. Whatever is left of them when the time is up heals it. */
  *split(m: Move): Script {
    const { e, w } = this;
    this.wind(1);
    yield* this.wait(1);
    const f = w.field;
    w.events.push({ type: 'slam', x: e.x, y: e.y, r: 90 }, { type: 'charge', x: e.x, y: e.y });
    e.hidden = true;
    const from = w.random() * TAU;
    const parts = PARTS.map((id, i) => {
      const at = { x: f.x + cos(from + (i / 3) * TAU) * f.r * 0.5, y: f.y + sin(from + (i / 3) * TAU) * f.r * 0.5 };
      const o = w.addBoss(id, e.level, at.x, at.y, 'twin');
      o.kin = e.id;
      o.guard = o.t = 0.7;
      o.power = e.power * 0.85;
      o.hp = o.maxHp = o.baseHp = Math.round(e.baseHp * 0.042);
      return o;
    });
    const left = () => parts.filter((o) => o.hp > 0);
    const time = m.time ?? 16;
    for (let t = 0; t < time && left().length; t += STEP) {
      e.guard = 0.3;
      e.x = f.x;
      e.y = f.y;
      // The two or three that are left share a triangle of light from time to time.
      if (left().length > 1 && Math.floor(t / 4.5) !== Math.floor((t - STEP) / 4.5) && t > 3) {
        const all = left();
        for (let a = 0; a < all.length; a++) for (let b = a + 1; b < all.length; b++) this.lane(all[a].x, all[a].y, angleTo(all[a], all[b]), dist(all[a], all[b]), 17, 1.15, { damage: Math.round(this.hurt(0.95)), push: 100 });
      }
      yield;
    }
    const rest = left();
    for (const o of rest) { o.hp = 0; w.events.push({ type: 'charge', x: o.x, y: o.y }); }
    e.hidden = false;
    e.guard = 0;
    w.events.push({ type: 'slam', x: e.x, y: e.y, r: 70 });
    if (!rest.length) {
      this.call('散了散了');
      const next = this.plan.stages[e.stage + 1];
      e.hp = Math.max(next && next.at > 0 ? Math.ceil(e.maxHp * next.at) + 1 : 1, Math.round(e.hp - e.maxHp * 0.03));
      e.state = 'recover';
      e.t = e.open = 4.5;
      yield* this.wait(4.5);
      return;
    }
    this.call('合體');
    w.mend(e, this.roomToHeal(0.02 * rest.length));
    e.state = 'leap';
    yield* this.shockwaves(2);
  }
}

/** Whoever has lost a part that it needs for this is slower. */
const slowed = (e: Enemy) => 1 + (e.lord && e.boss ? BODY_PARTS[e.boss].reduce((n, part, i) => n + (e.lord!.gone[i] ? part.slow ?? 0 : 0), 0) : 0);
/** Not for somebody with roots. */
const WALKS: MoveName[] = ['hop', 'charge', 'burrow', 'blink', 'dive', 'swap'];
/** What copies and second bodies can do. */
const SIMPLE: MoveName[] = ['hop', 'fan', 'burst', 'rain', 'charge', 'chase', 'comet', 'burrow', 'seek'];
const NOT_BORROWED: MoveName[] = ['mix', 'twin', 'clones', 'feast', 'echo', 'gloom', 'shell', 'sacrifice', 'split', 'link'];
/** Obstacles that look like themselves while they fall. */
const SOLID: Partial<Record<BlockKind, SkyKind>> = { rock: 'rock', anvil: 'anvil', root: 'root', web: 'web', ice: 'ice', moon: 'rock', bone: 'rock', coral: 'rock' };
