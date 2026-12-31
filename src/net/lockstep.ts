// Two devices, one world. Both calculate everything themselves from the same start, and only send each other
// what their player presses. A press takes effect a few steps later, at the same step on both sides.
import { STEP } from '../data/tuning';
import { readCharacter } from '../sim/gear';
import { OpenWorld, readSave } from '../sim/openworld';
import { carryOut, type Give } from '../sim/orders';
import { idleCommand, type Character, type Command } from '../sim/types';

const FLAGS = ['attack', 'interact', 'dodge', 'jump', 'swap', 'potion', 'confirm', 'skill', 'skill2', 'skill3', 'ult', 'lock', 'ride'] as const;
/** A command in as few characters as possible: walking in 64ths, aim in thousandths, one bit for each button. */
export type Packed = [number, number, number | null, number];

export function pack(c: Command): Packed {
  let bits = 0;
  FLAGS.forEach((f, i) => { if (c[f]) bits |= 1 << i; });
  return [Math.round(c.mx * 64), Math.round(c.my * 64), c.aim === null ? null : Math.round(c.aim * 1000), bits];
}

const whole = (v: unknown, most: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-most, Math.min(most, Math.round(v))) : 0);

export function unpack(raw: unknown): Command {
  const [x, y, aim, bits] = Array.isArray(raw) ? raw : [0, 0, null, 0];
  const c = idleCommand();
  c.mx = whole(x, 64) / 64;
  c.my = whole(y, 64) / 64;
  c.aim = typeof aim === 'number' ? whole(aim, 6300) / 1000 : null;
  FLAGS.forEach((f, i) => { c[f] = !!(whole(bits, 65535) & (1 << i)); });
  return c;
}

type SentOrder = [string, unknown[]];
export type Message =
  | { k: 'start'; e: number; seed: number; save: string; guest: string }
  | { k: 'c'; e: number; t: number; c: Packed[]; o?: SentOrder[] }
  | { k: 'h'; e: number; t: number; h: number }
  | { k: 'ping' | 'pong'; at: number };

/** Steps between two comparisons of both worlds. */
const CHECK = 90;
const DELAY = { least: 3, most: 14 };

/** A number that changes when anything important in the world differs. */
export function fingerprint(w: OpenWorld): number {
  let h = 17;
  const add = (v: number) => { h = (Math.imul(h, 31) + (Math.round(v * 1024) | 0)) | 0; };
  add(w.landIndex); add(w.level); add(w.xp); add(w.enemies.length); add(w.shots.length); add(w.time);
  for (const p of w.players) { add(p.x); add(p.y); add(p.hp); add(p.mana); add(p.rage); add(p.hero.bag.length); add(p.hero.essence); add(p.level); add(p.xp); }
  for (const e of w.enemies) { add(e.x); add(e.y); add(e.hp); }
  return h;
}

/** Puts the world into the state both devices start from. The object stays the same, so everything that shows it keeps working. */
export function settle(w: OpenWorld, epoch: number, seed: number, save: string, guest: string) {
  w.become(readSave(JSON.parse(save)), seed, epoch * 100000 + 1);
  const friend = readCharacter(JSON.parse(guest));
  if (friend) w.welcome(friend);
  w.join(0);
  w.join(1);
  const go = { ...idleCommand(), confirm: true };
  w.step([go, go]);
}

export class Lockstep {
  epoch = 0;
  /** Steps both sides have taken since the start. */
  tick = 0;
  /** Seconds without news from the other side while waiting for it. */
  waited = 0;
  /** Milliseconds for a message to the other side and back. */
  trip = 80;
  running = false;
  private clock = 0;
  private delay = 4;
  /** Commands for coming steps: mine and theirs. */
  private cmds: [Map<number, Command>, Map<number, Command>] = [new Map(), new Map()];
  /** The first step that nobody has a command for yet: mine and theirs. */
  private upTo: [number, number] = [0, 0];
  private orders: [Map<number, SentOrder[]>, Map<number, SentOrder[]>] = [new Map(), new Map()];
  private waiting: { order: SentOrder; then?: (r: never) => void }[] = [];
  private answers = new Map<number, (((r: never) => void) | undefined)[]>();
  private packet: { t: number; c: Packed[]; o?: SentOrder[] } | null = null;
  private prints: [Map<number, number>, Map<number, number>] = [new Map(), new Map()];
  private nextPing = 0;

  constructor(
    readonly world: OpenWorld,
    readonly me: 0 | 1,
    private send: (m: Message) => void,
    private hooks: { started?(): void; apart?(): void; now?(): number; seed?(): number } = {},
  ) {}

  private now() { return this.hooks.now?.() ?? performance.now(); }
  get mate(): 0 | 1 { return this.me ? 0 : 1; }

  /** The host decides what both start from, at the beginning and whenever the worlds have drifted apart. The guest brings a hero. */
  start(friend: Character | null = this.world.players[1].visitor ? this.world.character(1) : null) {
    const save = JSON.stringify(this.world.save());
    const seed = this.hooks.seed?.() ?? Math.floor(Math.random() * 1e9);
    const guest = JSON.stringify(friend);
    this.begin(this.epoch + 1, seed, save, guest);
    this.send({ k: 'start', e: this.epoch, seed, save, guest });
  }

  private begin(epoch: number, seed: number, save: string, guest: string) {
    settle(this.world, epoch, seed, save, guest);
    this.epoch = epoch;
    this.tick = this.clock = this.waited = 0;
    this.cmds = [new Map(), new Map()];
    this.upTo = [0, 0];
    this.orders = [new Map(), new Map()];
    this.waiting = [];
    this.answers.clear();
    this.packet = null;
    this.prints = [new Map(), new Map()];
    this.running = true;
    this.hooks.started?.();
  }

  give: Give = (_id, name, args, then) => {
    if (this.running) this.waiting.push({ order: [name, args as unknown[]], then: then as ((r: never) => void) | undefined });
  };

  receive(m: Message) {
    if (!m || typeof m !== 'object') return;
    if (m.k === 'ping') { this.send({ k: 'pong', at: m.at }); return; }
    if (m.k === 'pong') {
      this.trip += (Math.max(0, Math.min(2000, this.now() - m.at)) - this.trip) * 0.25;
      this.delay = Math.max(DELAY.least, Math.min(DELAY.most, Math.ceil(this.trip / 2 / 1000 / STEP) + 2));
      return;
    }
    if (m.k === 'start') {
      // Only the host says where to start.
      if (this.me === 1 && m.e > this.epoch && readSave(JSON.parse(m.save))) this.begin(m.e, m.seed, m.save, m.guest);
      return;
    }
    if (!this.running || (m.k !== 'c' && m.k !== 'h') || m.e !== this.epoch) return;
    if (m.k === 'c') {
      if (m.t !== this.upTo[1] || !Array.isArray(m.c) || m.c.length > 600) return;
      if (Array.isArray(m.o)) this.orders[1].set(m.t, m.o.slice(0, 60));
      m.c.forEach((c) => this.cmds[1].set(this.upTo[1]++, unpack(c)));
      this.waited = 0;
    } else if (m.k === 'h') {
      this.prints[1].set(m.t, m.h);
      this.compare(m.t);
    }
  }

  /**
   * Runs as many steps as time and the other side allow. `ask` gives this player's command,
   * and `used` is told once its presses have been taken.
   */
  frame(delta: number, ask: () => Command, used: () => void): number {
    const now = this.now();
    if (now >= this.nextPing) { this.nextPing = now + 1000; this.send({ k: 'ping', at: now }); }
    if (!this.running) return 0;
    // Whoever is behind runs a little faster until both are level again.
    const behind = this.upTo[1] - this.tick - this.delay;
    this.clock += Math.min(delta, 0.25) * (behind > 40 ? 2.5 : behind > 3 ? 1.12 : 1);
    let steps = 0;
    this.prepare(ask, used);
    while (this.clock >= STEP && steps < 12) {
      if (this.upTo[1] <= this.tick) {
        this.clock = STEP;
        this.waited += delta;
        break;
      }
      this.clock -= STEP;
      this.step();
      steps++;
      this.prepare(ask, used);
      if (!this.running) break;
    }
    this.flush();
    return steps;
  }

  /** Where between two steps the picture is. */
  get blend() { return Math.min(1, this.clock / STEP); }

  /** Decides what this player does in the steps that come next. */
  private prepare(ask: () => Command, used: () => void) {
    while (this.upTo[0] <= this.tick + this.delay) {
      const t = this.upTo[0]++;
      const small = pack(ask());
      used();
      this.cmds[0].set(t, unpack(small));
      this.packet ??= { t, c: [] };
      if (this.waiting.length && !this.packet.c.length) {
        this.packet.o = this.waiting.map((w) => w.order);
        // Sent through the same form the other side gets, so both read exactly the same.
        this.orders[0].set(t, JSON.parse(JSON.stringify(this.packet.o)) as SentOrder[]);
        this.answers.set(t, this.waiting.map((w) => w.then));
        this.waiting = [];
      }
      this.packet.c.push(small);
    }
  }

  private flush() {
    if (this.packet) this.send({ k: 'c', e: this.epoch, ...this.packet });
    this.packet = null;
  }

  private step() {
    const t = this.tick++;
    const w = this.world;
    // The host's orders always come first, on both sides.
    for (const slot of [0, 1] as const) {
      const side = slot === this.me ? 0 : 1;
      const answers = side === 0 ? this.answers.get(t) : undefined;
      this.orders[side].get(t)?.forEach((o, i) => {
        let result: unknown = false;
        try { if (Array.isArray(o)) result = carryOut(w, slot, String(o[0]), Array.isArray(o[1]) ? o[1] : []); } catch { /* A broken order does nothing. */ }
        answers?.[i]?.(result as never);
      });
      this.orders[side].delete(t);
    }
    this.answers.delete(t);
    const both: [Command, Command] = [idleCommand(), idleCommand()];
    for (const side of [0, 1] as const) {
      both[side === 0 ? this.me : this.mate] = this.cmds[side].get(t) ?? idleCommand();
      this.cmds[side].delete(t);
    }
    w.step(both);
    if (this.tick % CHECK === 0) {
      const h = fingerprint(w);
      this.prints[0].set(this.tick, h);
      this.send({ k: 'h', e: this.epoch, t: this.tick, h });
      this.compare(this.tick);
    }
  }

  private compare(t: number) {
    const [mine, theirs] = [this.prints[0].get(t), this.prints[1].get(t)];
    if (mine === undefined || theirs === undefined) return;
    this.prints[0].delete(t);
    this.prints[1].delete(t);
    if (mine === theirs) return;
    this.hooks.apart?.();
    if (this.me === 0) this.start();
  }
}
