// Which key does what. Every keyboard side and every gamepad has its own table, and players can change all of it.
import type { Device } from './input';

export const ACTS = ['up', 'down', 'left', 'right', 'attack', 'dodge', 'jump', 'swap', 'skill1', 'skill2', 'skill3', 'ult', 'lock', 'potion', 'interact', 'menu', 'ride'] as const;
export type Act = (typeof ACTS)[number];
/** Up to two keys for each action. Mouse buttons are called Mouse0 to Mouse4, gamepad buttons Pad0 and up. */
export type Binds = Record<Act, [string, string]>;

const one = (a: string, b = ''): [string, string] => [a, b];
const KBM: Binds = {
  up: one('KeyW'), down: one('KeyS'), left: one('KeyA'), right: one('KeyD'), attack: one('Mouse0', 'KeyG'), dodge: one('Space'), jump: one('KeyV'),
  swap: one('KeyQ'), skill1: one('Digit1', 'Mouse2'), skill2: one('Digit2', 'KeyR'), skill3: one('Digit3', 'KeyT'), ult: one('KeyZ', 'Mouse1'), lock: one('KeyX'), potion: one('KeyF'), interact: one('KeyE'), menu: one('KeyC'), ride: one('KeyB'),
};
const KB2: Binds = {
  up: one('ArrowUp'), down: one('ArrowDown'), left: one('ArrowLeft'), right: one('ArrowRight'), attack: one('Period', 'Numpad0'), dodge: one('Slash', 'NumpadDecimal'), jump: one('Semicolon', 'NumpadEnter'),
  swap: one('Comma', 'Numpad4'), skill1: one('KeyL', 'Numpad1'), skill2: one('KeyO', 'Numpad2'), skill3: one('KeyP', 'Numpad3'), ult: one('KeyJ', 'Numpad9'), lock: one('KeyI', 'Numpad7'), potion: one('KeyN', 'Numpad5'), interact: one('KeyM', 'Numpad6'), menu: one('KeyK', 'Numpad8'), ride: one('KeyU', 'NumpadAdd'),
};
const PAD: Binds = {
  up: one(''), down: one(''), left: one(''), right: one(''), attack: one('Pad2', 'Pad7'), dodge: one('Pad0'), jump: one('Pad6'),
  swap: one('Pad13'), skill1: one('Pad5'), skill2: one('Pad4'), skill3: one('Pad3'), ult: one('Pad15'), lock: one('Pad10'), potion: one('Pad12'), interact: one('Pad1'), menu: one('Pad11'), ride: one('Pad14'),
};
/** Directions on a gamepad always come from the stick. */
export const FIXED: Act[] = ['up', 'down', 'left', 'right'];
/** These always mean the same thing. */
const RESERVED = new Set(['Escape', 'Enter', 'Tab', 'F5', 'F11', 'F12', 'MetaLeft', 'MetaRight', 'Pad8', 'Pad9']);

export type Board = 'kbm' | 'kb2' | 'pad0' | 'pad1';
export const BOARDS: Board[] = ['kbm', 'kb2', 'pad0', 'pad1'];
export const boardOf = (d: Device): Board => (d === 'touch' ? 'kbm' : d === 'kbm' || d === 'kb2' ? d : d === 'pad0' || d === 'pad2' ? 'pad0' : 'pad1');
const DEFAULTS: Record<Board, Binds> = { kbm: KBM, kb2: KB2, pad0: PAD, pad1: PAD };
const copy = (b: Binds) => Object.fromEntries(ACTS.map((a) => [a, [...b[a]]])) as Binds;

const STORE = import.meta.env?.DEV && typeof location !== 'undefined' && new URLSearchParams(location.search).has('test') ? 'twinroot-keys-test' : 'twinroot-keys';

export class Keys {
  binds = Object.fromEntries(BOARDS.map((b) => [b, copy(DEFAULTS[b])])) as Record<Board, Binds>;
  /** Whether the first keyboard side aims with the mouse, or lets the game aim. */
  mouseAim = true;

  constructor(raw?: unknown) {
    const s = raw as { binds?: Partial<Record<Board, Partial<Binds>>>; mouseAim?: boolean } | null | undefined;
    if (!s?.binds) return;
    for (const b of BOARDS) {
      for (const a of ACTS) {
        const pair = s.binds[b]?.[a];
        if (Array.isArray(pair) && pair.length === 2 && pair.every((k) => typeof k === 'string')) this.binds[b][a] = [pair[0], pair[1]];
      }
    }
    this.mouseAim = s.mouseAim !== false;
    // Saved before an action existed: its usual key may be taken by now, and then it has to be chosen by hand.
    for (const b of BOARDS) {
      const shared: Board[] = b.startsWith('pad') ? [b] : ['kbm', 'kb2'];
      for (const a of ACTS) {
        if (s.binds[b]?.[a]) continue;
        const taken = new Set(shared.flatMap((o) => ACTS.filter((x) => s.binds![o]?.[x]).flatMap((x) => this.binds[o][x])));
        this.binds[b][a] = this.binds[b][a].map((k) => (taken.has(k) ? '' : k)) as [string, string];
      }
    }
  }

  static load(): Keys {
    try { return new Keys(JSON.parse(localStorage.getItem(STORE) ?? 'null')); } catch { return new Keys(); }
  }

  store() {
    try { localStorage.setItem(STORE, JSON.stringify({ binds: this.binds, mouseAim: this.mouseAim })); } catch { /* Private windows may refuse. */ }
  }

  /** Whether a key may be used on this board at all. */
  allowed(board: Board, code: string) {
    return !!code && !RESERVED.has(code) && code.startsWith('Pad') === board.startsWith('pad') && (board === 'kbm' || !code.startsWith('Mouse'));
  }

  /**
   * Gives a key to an action. If something else had that key, it gets the old one in exchange, so nothing is left
   * without a key. Both sides of the keyboard are looked through, because they share it.
   */
  set(board: Board, act: Act, place: 0 | 1, code: string): { board: Board; act: Act } | null {
    if (!this.allowed(board, code)) return null;
    const mine = this.binds[board][act];
    const old = mine[place];
    const shared: Board[] = board.startsWith('pad') ? [board] : ['kbm', 'kb2'];
    let moved: { board: Board; act: Act } | null = null;
    for (const b of shared) {
      for (const a of ACTS) {
        for (const n of [0, 1] as const) {
          if (this.binds[b][a][n] !== code || (b === board && a === act && n === place)) continue;
          // A key from the other side can only take one it is able to use.
          this.binds[b][a][n] = b === board || this.allowed(b, old) ? old : '';
          if (b !== board || a !== act) moved = { board: b, act: a };
        }
      }
    }
    mine[place] = code;
    return moved;
  }

  clear(board: Board, act: Act, place: 0 | 1) {
    const pair = this.binds[board][act];
    if (pair[place ? 0 : 1]) pair[place] = '';
  }

  /** Back to how it was, for one board. Keys the other keyboard side took from it are taken back. */
  reset(board: Board) {
    this.binds[board] = copy(DEFAULTS[board]);
    if (board.startsWith('pad')) return;
    const other: Board = board === 'kbm' ? 'kb2' : 'kbm';
    const used = new Set(ACTS.flatMap((a) => this.binds[board][a]).filter(Boolean));
    for (const a of ACTS) {
      const pair = this.binds[other][a];
      for (const n of [0, 1] as const) if (used.has(pair[n])) pair[n] = '';
      if (!pair[0] && !pair[1]) this.binds[other][a] = [...DEFAULTS[other][a]];
    }
  }

  /** Everything the browser should not react to by itself. */
  owned(code: string) {
    return ['kbm', 'kb2'].some((b) => ACTS.some((a) => this.binds[b as Board][a].includes(code)));
  }

  /** The key to show for an action. */
  name(board: Board, act: Act): string {
    const [a, b] = this.binds[board][act];
    return keyName(a || b);
  }
}

/** The one set of keys the whole game uses. */
export const KEYS = Keys.load();

const NAMES: Record<string, string> = {
  Space: '空白鍵', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Period: '.', Comma: ',', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']',
  Backslash: '\\', Minus: '-', Equal: '=', Backquote: '`', ShiftLeft: '左 Shift', ShiftRight: '右 Shift', ControlLeft: '左 Ctrl', ControlRight: '右 Ctrl', AltLeft: '左 Alt', AltRight: '右 Alt',
  CapsLock: 'Caps', Backspace: '⌫', Delete: 'Del', Insert: 'Ins', Home: 'Home', End: 'End', PageUp: 'PgUp', PageDown: 'PgDn',
  Mouse0: '左鍵', Mouse1: '中鍵', Mouse2: '右鍵', Mouse3: '側鍵一', Mouse4: '側鍵二',
  NumpadDecimal: '數字 .', NumpadEnter: '數字 Enter', NumpadAdd: '數字 +', NumpadSubtract: '數字 -', NumpadMultiply: '數字 *', NumpadDivide: '數字 /',
  Pad0: 'A', Pad1: 'B', Pad2: 'X', Pad3: 'Y', Pad4: 'LB', Pad5: 'RB', Pad6: 'LT', Pad7: 'RT', Pad10: '左搖桿按下', Pad11: '右搖桿按下', Pad12: '十字上', Pad13: '十字下', Pad14: '十字左', Pad15: '十字右',
};
export function keyName(code: string): string {
  if (!code) return '—';
  return NAMES[code] ?? (code.startsWith('Key') ? code.slice(3) : code.startsWith('Digit') ? code.slice(5) : code.startsWith('Numpad') ? `數字 ${code.slice(6)}` : code);
}
