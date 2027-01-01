// Turns keyboards, the mouse and gamepads into one Command per player slot.
import { idleCommand, type Command } from '../sim/types';
import { boardOf, type Act, type Board, type Keys } from './keys';
import { FINGERS, fromFinger } from './touch';

export type Device = 'kbm' | 'kb2' | 'touch' | `pad${number}`;

type Edge = 'dodge' | 'jump' | 'swap' | 'potion' | 'confirm' | 'skill' | 'skill2' | 'skill3' | 'ult' | 'lock' | 'ride';
const EDGES: Edge[] = ['dodge', 'jump', 'swap', 'potion', 'confirm', 'skill', 'skill2', 'skill3', 'ult', 'lock', 'ride'];
const EDGE_ACTS: [Exclude<Edge, 'confirm'>, Act][] = [['dodge', 'dodge'], ['jump', 'jump'], ['swap', 'swap'], ['potion', 'potion'], ['skill', 'skill1'], ['skill2', 'skill2'], ['skill3', 'skill3'], ['ult', 'ult'], ['lock', 'lock'], ['ride', 'ride']];

/** One frame of menu input for a player. */
export interface Nav { dx: number; dy: number; ok: boolean; tab: boolean; salvage: boolean; upgrade: boolean; raise: boolean; raiseAll: boolean; close: boolean; /** 1 to 3 when one of the skill keys was pressed, otherwise 0. */ skill: number }

const PAD = { back: 8, start: 9 };
const DEAD_ZONE = 0.22;
const LEAVE_HOLD = 1;
/** Seconds before a held direction repeats in menus, and between repeats. */
const REPEAT = [0.34, 0.12];

export interface InputHooks {
  /** Converts a mouse position into an aim angle for a slot. */
  aimAt(slot: 0 | 1, screenX: number, screenY: number): number;
  onJoin(slot: 0 | 1, device: Device): void;
  onLeave(slot: 0 | 1): void;
  onPause(): void;
  onMap(): void;
  onMenu(slot: 0 | 1): void;
  /** True while Start on a gamepad should pause instead of confirm. */
  inPlay(): boolean;
}

export class Input {
  slots: [Device | null, Device | null] = [null, null];
  /** When the other player sits at another device: the only slot that belongs to this one. */
  only: 0 | 1 | null = null;
  private held = new Set<string>();
  private pressed = new Set<string>();
  private mouse = { x: 0, y: 0 };
  /** Someone is choosing a new key: the next press goes here instead of into the game. */
  private wanted: { board: Board; done: (code: string | null) => void } | null = null;
  private menuHeld = [{ key: '', wait: 0 }, { key: '', wait: 0 }];
  private padBefore = new Map<number, boolean[]>();
  private padBackHeld = new Map<number, number>();
  private padLeft = new Set<number>();
  /** Presses wait here until a simulation step uses them, so none are lost between frames. */
  private latched: [Set<Edge | 'attack'>, Set<Edge | 'attack'>] = [new Set(), new Set()];

  private stillAttacking = [false, false];

  constructor(private surface: HTMLElement, readonly keys: Keys, private hooks: InputHooks) {
    addEventListener('keydown', (e) => {
      if (this.wanted) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat && !this.wanted.board.startsWith('pad')) this.answer(e.code);
        else if (e.code === 'Escape') this.answer(null);
        return;
      }
      if (e.code === 'Tab' || keys.owned(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.press(e.code);
    }, true);
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('blur', () => this.clear());
    addEventListener('mousemove', (e) => { if (!fromFinger()) this.moveMouse(e); });
    addEventListener('mousedown', (e) => {
      if (this.wanted && !this.wanted.board.startsWith('pad')) {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.answer(`Mouse${e.button}`);
        return;
      }
      if (fromFinger() || (e.target !== surface && !surface.contains(e.target as Node))) return;
      this.moveMouse(e);
      if (e.button > 0) e.preventDefault();
      this.press(`Mouse${e.button}`);
    }, true);
    addEventListener('mouseup', (e) => this.held.delete(`Mouse${e.button}`));
    addEventListener('contextmenu', (e) => { if (this.wanted || surface.contains(e.target as Node)) e.preventDefault(); });
  }

  private press(code: string) {
    this.held.add(code);
    this.pressed.add(code);
  }

  /** The next key pressed is handed over instead of being used. Escape gives up and hands over null. */
  capture(board: Board, done: (code: string | null) => void) {
    this.clear();
    this.wanted = { board, done };
  }
  get capturing() { return !!this.wanted; }

  private answer(code: string | null) {
    const { board, done } = this.wanted!;
    if (code === 'Escape') code = null;
    if (code !== null && !this.keys.allowed(board, code)) return;
    this.wanted = null;
    done(code);
  }

  clear() {
    this.held.clear();
    this.pressed.clear();
    this.latched.forEach((s) => s.clear());
    FINGERS.taps.clear();
  }

  /** Takes this device's slot for the touch screen. */
  touch() { if (!this.slots.includes('touch')) this.claim('touch'); }

  /** Somebody begins with a click before anybody has joined: the keyboard and the mouse, or the fingers. */
  sit(fingers: boolean) { if (fingers) this.touch(); else if (!this.slots.some(Boolean)) this.claim('kbm'); }

  /** Like pressing Enter, for a button on the screen. */
  confirm() { this.slots.forEach((d, i) => { if (d) this.latched[i].add('confirm'); }); }

  /** From now on only one slot belongs to this device, or both again with null. */
  settle(only: 0 | 1 | null, device: Device) {
    this.only = only;
    const mine = this.slots.find((d) => d) ?? device;
    this.slots[0] = this.slots[1] = null;
    this.slots[only ?? 0] = mine;
    this.clear();
  }

  release(slot: 0 | 1) {
    this.slots[slot] = null;
    this.latched[slot].clear();
  }

  private hit(board: Board, act: Act) { return this.keys.binds[board][act].some((c) => c && this.pressed.has(c)); }
  private down(board: Board, act: Act) { return this.keys.binds[board][act].some((c) => c && this.held.has(c)); }
  private padButtons(pad: Gamepad, act: Act) { return this.keys.binds[boardOf(`pad${pad.index}`)][act].filter(Boolean).map((c) => Number(c.slice(3))); }
  private padHit(pad: Gamepad, act: Act) { return this.padButtons(pad, act).some((b) => this.padPressed(pad, b)); }
  private padDown(pad: Gamepad, act: Act) { return this.padButtons(pad, act).some((b) => pad.buttons[b]?.pressed); }

  /** Lets a gamepad answer while someone is choosing a button. Call every frame. */
  private listenPads(pads: Gamepad[]) {
    if (!this.wanted?.board.startsWith('pad')) return false;
    for (const pad of pads) {
      if (boardOf(`pad${pad.index}`) !== this.wanted?.board) continue;
      const b = pad.buttons.findIndex((_, i) => this.padPressed(pad, i));
      if (b >= 0) this.answer(`Pad${b}`);
    }
    pads.forEach((p) => this.rememberPad(p));
    return true;
  }

  /** Call once per drawn frame. */
  poll(delta: number): [Command, Command] {
    const pads = [...(navigator.getGamepads?.() ?? [])].filter((p): p is Gamepad => !!p?.connected);

    if (this.listenPads(pads)) return [idleCommand(), idleCommand()];

    // Joining is handled first and swallows the press, so it does not also attack or dodge.
    if (!this.slots.includes('kbm') && (['attack', 'dodge'] as const).some((a) => this.hit('kbm', a)) && this.claim('kbm')) this.swallow('kbm');
    if (!this.slots.includes('kb2') && (['attack', 'dodge'] as const).some((a) => this.hit('kb2', a)) && this.claim('kb2')) this.swallow('kb2');
    // Enter with nobody there brings in the first keyboard side.
    if (!this.slots.some(Boolean) && this.pressed.has('Enter') && this.claim('kbm')) this.pressed.delete('Enter');
    for (const pad of pads) {
      const id: Device = `pad${pad.index}`;
      if (this.slots.includes(id)) continue;
      if ((this.padHit(pad, 'dodge') || this.padHit(pad, 'attack') || this.padPressed(pad, PAD.start)) && this.claim(id)) this.rememberPad(pad);
    }
    // A gamepad that was unplugged gives its slot back.
    this.slots.forEach((d, i) => {
      if (d?.startsWith('pad') && !pads.some((p) => `pad${p.index}` === d)) this.hooks.onLeave(i as 0 | 1);
    });

    const cmds: [Command, Command] = [idleCommand(), idleCommand()];
    ([0, 1] as const).forEach((slot) => {
      const device = this.slots[slot];
      if (!device) return;
      if (device === 'touch') this.readTouch(slot, cmds[slot]);
      else if (device === 'kbm' || device === 'kb2') this.readBoard(slot, device, cmds[slot]);
      else this.readPad(slot, pads.find((p) => `pad${p.index}` === device)!, cmds[slot], delta);
      for (const edge of EDGES) {
        if (cmds[slot][edge]) this.latched[slot].add(edge);
        cmds[slot][edge] = this.latched[slot].has(edge);
      }
      if (cmds[slot].attack) this.latched[slot].add('attack');
      cmds[slot].attack = this.latched[slot].has('attack');
      this.stillAttacking[slot] = device === 'touch' ? FINGERS.held.has('attack') : device === 'kbm' || device === 'kb2' ? this.down(device, 'attack') : this.padDown(pads.find((p) => `pad${p.index}` === device)!, 'attack');
    });

    if (this.pressed.has('Escape')) this.hooks.onPause();
    if (this.pressed.has('Tab')) this.hooks.onMap();
    this.pressed.clear();
    FINGERS.taps.clear();
    pads.forEach((p) => this.rememberPad(p));
    return cmds;
  }

  /** Call instead of poll while the gear and skill screen is open. */
  navigate(delta: number): [Nav, Nav] {
    const pads = [...(navigator.getGamepads?.() ?? [])].filter((p): p is Gamepad => !!p?.connected);
    const navs = ([0, 1] as const).map((slot): Nav => {
      const n: Nav = { dx: 0, dy: 0, ok: false, tab: false, salvage: false, upgrade: false, raise: false, raiseAll: false, close: false, skill: 0 };
      const device = this.slots[slot];
      if (!device || device === 'touch') return n;
      let [x, y] = [0, 0];
      const skills = ['skill1', 'skill2', 'skill3'] as const;
      if (device === 'kbm' || device === 'kb2') {
        // A tap shorter than one frame is only in the list of presses.
        x = this.axis(device, 'left', 'right') || (this.hit(device, 'right') ? 1 : 0) - (this.hit(device, 'left') ? 1 : 0);
        y = this.axis(device, 'up', 'down') || (this.hit(device, 'down') ? 1 : 0) - (this.hit(device, 'up') ? 1 : 0);
        n.ok = this.hit(device, 'attack') || (device === 'kbm' && this.pressed.has('Enter'));
        n.tab = this.hit(device, 'swap');
        n.salvage = this.hit(device, 'potion');
        n.upgrade = this.hit(device, 'interact');
        n.raise = this.hit(device, 'jump');
        n.raiseAll = this.hit(device, 'ult');
        n.close = this.hit(device, 'dodge') || this.hit(device, 'menu');
        n.skill = skills.findIndex((a) => this.hit(device, a)) + 1;
      } else {
        const pad = pads.find((p) => `pad${p.index}` === device);
        if (!pad) { this.hooks.onLeave(slot); return n; }
        const down = (b: number) => (pad.buttons[b]?.pressed ? 1 : 0);
        x = down(15) - down(14) || (Math.abs(pad.axes[0]) > 0.5 ? Math.sign(pad.axes[0]) : 0);
        y = down(13) - down(12) || (Math.abs(pad.axes[1]) > 0.5 ? Math.sign(pad.axes[1]) : 0);
        // In menus the buttons always mean the same, whatever they do in play.
        n.ok = this.padPressed(pad, 0);
        n.close = this.padPressed(pad, 1) || this.padPressed(pad, PAD.start) || this.padHit(pad, 'menu');
        n.salvage = this.padPressed(pad, 2);
        n.upgrade = this.padPressed(pad, 3);
        n.raise = this.padPressed(pad, 6);
        n.raiseAll = this.padPressed(pad, 10);
        n.tab = this.padPressed(pad, 8);
        n.skill = [5, 4, 7].findIndex((b) => this.padPressed(pad, b)) + 1;
      }
      const held = this.menuHeld[slot];
      const key = x || y ? `${x},${y}` : '';
      held.wait -= delta;
      if (key && (key !== held.key || held.wait <= 0)) {
        held.wait = key !== held.key ? REPEAT[0] : REPEAT[1];
        n.dx = x;
        n.dy = x ? 0 : y;
      }
      held.key = key;
      return n;
    }) as [Nav, Nav];
    if (this.pressed.has('Escape')) this.hooks.onPause();
    this.pressed.clear();
    pads.forEach((p) => this.rememberPad(p));
    return navs;
  }

  /** Call after the first simulation step of a frame has used the presses. */
  consumed(cmds: [Command, Command]) {
    cmds.forEach((c, i) => {
      this.latched[i].clear();
      for (const edge of EDGES) c[edge] = false;
      c.attack = this.stillAttacking[i];
    });
  }

  private claim(device: Device): boolean {
    if (this.only !== null) {
      // Playing with someone far away: whatever is pressed last is what this player uses.
      this.slots[this.only] = device;
      return true;
    }
    const slot = this.slots.indexOf(null);
    if (slot < 0) return false;
    this.slots[slot] = device;
    this.hooks.onJoin(slot as 0 | 1, device);
    return true;
  }

  /** Only the joining keys are used up, so another key pressed at the same moment still counts. */
  private swallow(board: Board) {
    for (const act of ['attack', 'dodge'] as const) for (const c of this.keys.binds[board][act]) { this.pressed.delete(c); this.held.delete(c); }
  }

  private moveMouse(e: MouseEvent) {
    const box = this.surface.getBoundingClientRect();
    this.mouse.x = e.clientX - box.left;
    this.mouse.y = e.clientY - box.top;
  }

  private axis(board: Board, neg: Act, pos: Act) {
    return (this.down(board, pos) ? 1 : 0) - (this.down(board, neg) ? 1 : 0);
  }

  private readBoard(slot: 0 | 1, board: 'kbm' | 'kb2', c: Command) {
    c.mx = this.axis(board, 'left', 'right');
    c.my = this.axis(board, 'up', 'down');
    if (board === 'kbm' && this.keys.mouseAim) c.aim = this.hooks.aimAt(slot, this.mouse.x, this.mouse.y);
    // A click shorter than one frame still counts.
    c.attack = this.down(board, 'attack') || this.hit(board, 'attack');
    c.interact = this.down(board, 'interact') || this.hit(board, 'interact');
    for (const [edge, act] of EDGE_ACTS) c[edge] = this.hit(board, act);
    if (this.hit(board, 'menu')) this.hooks.onMenu(slot);
    c.confirm = this.pressed.has('Enter');
  }

  private readTouch(slot: 0 | 1, c: Command) {
    c.mx = FINGERS.mx;
    c.my = FINGERS.my;
    c.aim = FINGERS.aim;
    c.attack = FINGERS.held.has('attack') || FINGERS.taps.has('attack');
    c.interact = FINGERS.held.has('interact') || FINGERS.taps.has('interact');
    for (const [edge, act] of EDGE_ACTS) c[edge] = FINGERS.taps.has(act);
    if (FINGERS.taps.has('menu')) this.hooks.onMenu(slot);
  }

  private readPad(slot: 0 | 1, pad: Gamepad, c: Command, delta: number) {
    const down = (b: number) => !!pad.buttons[b]?.pressed;
    const [lx = 0, ly = 0, rx = 0, ry = 0] = pad.axes;
    if (Math.hypot(lx, ly) > DEAD_ZONE) { c.mx = lx; c.my = ly; }
    if (Math.hypot(rx, ry) > 0.4) c.aim = Math.atan2(ry, rx);
    c.attack = this.padDown(pad, 'attack');
    c.interact = this.padDown(pad, 'interact');
    for (const [edge, act] of EDGE_ACTS) c[edge] = this.padHit(pad, act);
    if (this.padHit(pad, 'menu')) this.hooks.onMenu(slot);
    if (this.padPressed(pad, PAD.start)) {
      if (this.hooks.inPlay()) this.hooks.onPause();
      else c.confirm = true;
    }
    // A tap on Back opens the map, holding it leaves the game.
    const before = this.padBackHeld.get(pad.index) ?? 0;
    if (!down(PAD.back)) {
      if (before > 0 && !this.padLeft.delete(pad.index)) this.hooks.onMap();
      this.padBackHeld.set(pad.index, 0);
      return;
    }
    this.padBackHeld.set(pad.index, before + delta);
    if (before + delta > LEAVE_HOLD && !this.padLeft.has(pad.index)) {
      this.padLeft.add(pad.index);
      this.hooks.onLeave(slot);
    }
  }

  private padPressed(pad: Gamepad, b: number) {
    return !!pad.buttons[b]?.pressed && !this.padBefore.get(pad.index)?.[b];
  }

  private rememberPad(pad: Gamepad) {
    this.padBefore.set(pad.index, pad.buttons.map((b) => b.pressed));
  }
}
