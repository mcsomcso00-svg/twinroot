// Finding each other: one device opens a room and gets a short code, the other one enters it.
// A free public service (PeerJS) introduces them; after that they talk to each other directly.
import type { DataConnection, Peer } from 'peerjs';
import { readCharacter } from '../sim/gear';
import type { OpenWorld } from '../sim/openworld';
import type { Character } from '../sim/types';
import { ICE } from './ice';
import { Lockstep, type Message } from './lockstep';

declare const __BUILD__: string;
/** Both devices must run exactly the same game. */
const BUILD = typeof __BUILD__ === 'string' ? __BUILD__ : 'dev';
const PREFIX = 'twinroot-land-';
/** Without letters that look like others. */
const LETTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const LENGTH = 5;
const MEMORY = 'twinroot-room';
/** A phone may need a while to build a new land, and says nothing meanwhile. */
const PATIENCE = { silent: 40, open: 20000, again: 3500, tries: 40 };

export type RoomState = 'off' | 'opening' | 'waiting' | 'joining' | 'playing' | 'broken';
export type Problem = '' | 'missing' | 'full' | 'version' | 'network' | 'blocked';
type Note = Message | { k: 'hello'; build: string; who: string; hero: Character; back?: boolean } | { k: 'no'; why: Problem } | { k: 'bye' };

export interface RoomHooks {
  /** Something to show has changed. */
  changed(): void;
  /** Both start from the same world now. Also called when they start over together. */
  started(): void;
  /** The hero to bring along as a guest. */
  hero(): Character;
  /** The other device is gone. The host plays on alone. */
  parted(): void;
}

export const cleanCode = (text: string) => [...text.toUpperCase()].filter((c) => LETTERS.includes(c)).join('').slice(0, LENGTH);
const newCode = () => [...crypto.getRandomValues(new Uint8Array(LENGTH))].map((n) => LETTERS[n % LETTERS.length]).join('');

export class Room {
  state: RoomState = 'off';
  problem: Problem = '';
  code = '';
  /** 0 opened the room, 1 came in. */
  me: 0 | 1 = 0;
  step: Lockstep | null = null;
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private guest = '';
  /** True for a guest who wants the hero they had as second player in the host's world, from before heroes travelled. */
  private back = false;
  private tries = 0;
  private timer = 0;
  private readonly who = newCode() + newCode();

  constructor(private world: OpenWorld, private hooks: RoomHooks) {
    // A phone that was put away has often lost its line.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden || !this.peer) return;
      if (this.peer.disconnected && !this.peer.destroyed) this.peer.reconnect();
      if (this.me === 1 && this.state !== 'playing') this.again(0);
    });
    addEventListener('pagehide', () => this.tell({ k: 'bye' }));
  }

  get playing() { return this.state === 'playing'; }
  /** The address that leads straight into this room. */
  get link() { const u = new URL(location.href); u.searchParams.set('room', this.code); return u.href; }

  private set(state: RoomState, problem: Problem = '') {
    this.state = state;
    this.problem = problem;
    this.hooks.changed();
  }

  private async load(id?: string): Promise<Peer> {
    const { Peer } = await import('peerjs');
    return id ? new Peer(id, { config: ICE }) : new Peer({ config: ICE });
  }

  /** Opens a room. After reloading the page it is the same one again, so the friend finds back by themself. */
  async open(fresh = false) {
    this.close();
    this.me = 0;
    this.code = (!fresh && cleanCode(sessionStorage.getItem(MEMORY) ?? '')) || newCode();
    sessionStorage.setItem(MEMORY, this.code);
    this.set('opening');
    const { code } = this;
    let peer: Peer;
    try { peer = await this.load(PREFIX + code); } catch { this.set('off', 'network'); return; }
    if (this.code !== code || this.state !== 'opening') { peer.destroy(); return; }
    this.peer = peer;
    peer.on('open', () => { if (this.state === 'opening') this.set('waiting'); });
    peer.on('disconnected', () => { if (!peer.destroyed && this.peer === peer) setTimeout(() => { if (peer.disconnected && !peer.destroyed) peer.reconnect(); }, 2000); });
    peer.on('error', (e) => {
      if (this.peer !== peer || this.state !== 'opening') return;
      if (e.type === 'unavailable-id') void this.open(true);
      else { this.close(); this.set('off', 'network'); }
    });
    peer.on('connection', (conn) => {
      conn.on('data', (raw) => this.hear(conn, raw));
      // A friend has found the room, but no way leads from them to here.
      setTimeout(() => { if (this.peer === peer && this.state === 'waiting' && !conn.open) this.set('waiting', 'blocked'); }, PATIENCE.open);
    });
  }

  async join(code: string, back = false) {
    this.close();
    this.back = back;
    this.me = 1;
    this.code = cleanCode(code);
    if (this.code.length !== LENGTH) { this.set('off', 'missing'); return; }
    this.tries = 0;
    this.set('joining');
    await this.dial();
  }

  /** Calls the host, again and again: they may have put their phone away to send the code. */
  private async dial() {
    const { code } = this;
    if (this.state !== 'joining' && this.state !== 'broken') return;
    // The host answered, yet the line never opened: the networks keep the two apart.
    if (this.conn && !this.conn.open && this.conn.peerConnection?.remoteDescription) this.set(this.state, 'blocked');
    if (this.tries++ > PATIENCE.tries) { const why = this.problem === 'blocked' ? 'blocked' : 'missing'; this.close(); this.set('off', why); return; }
    this.peer?.destroy();
    this.peer = this.conn = null;
    let peer: Peer;
    try { peer = await this.load(); } catch { this.fail('network'); return; }
    if (this.code !== code || !['joining', 'broken'].includes(this.state)) { peer.destroy(); return; }
    this.peer = peer;
    this.again(PATIENCE.open);
    peer.on('open', () => {
      if (this.peer !== peer) return;
      const conn = peer.connect(PREFIX + code, { reliable: true });
      this.conn = conn;
      conn.on('open', () => this.tell({ k: 'hello', build: BUILD, who: this.who, hero: this.hooks.hero(), back: this.back }));
      conn.on('data', (raw) => this.hear(conn, raw));
      conn.on('close', () => { if (this.conn === conn) this.lost(); });
      conn.on('error', (e) => { if (this.conn === conn && e.type === 'negotiation-failed') this.fail('blocked'); });
    });
    peer.on('error', (e) => { if (this.peer === peer) this.fail(e.type === 'peer-unavailable' ? 'missing' : 'network'); });
  }

  private again(wait: number) {
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.dial(), wait);
  }

  private fail(problem: Problem) {
    if (this.state === 'playing') return;
    this.set(this.state, problem);
    this.again(PATIENCE.again);
  }

  private tell(note: Note) {
    if (this.conn?.open) this.conn.send(JSON.stringify(note));
  }

  private hear(conn: DataConnection, raw: unknown) {
    let note: Note;
    try { note = JSON.parse(String(raw)) as Note; } catch { return; }
    if (!note || typeof note !== 'object') return;
    if (this.me === 0 && note.k === 'hello') { this.welcome(conn, note); return; }
    if (conn !== this.conn) return;
    if (note.k === 'bye') { this.lost(); return; }
    if (note.k === 'no') { this.close(); this.set('off', note.why === 'version' || note.why === 'full' ? note.why : 'network'); return; }
    if (note.k === 'hello') return;
    if (this.me === 1 && note.k === 'start' && !this.step) {
      clearTimeout(this.timer);
      this.step = this.together();
    }
    this.step?.receive(note);
  }

  private welcome(conn: DataConnection, note: { build: string; who: string; hero: unknown; back?: boolean }) {
    const no = (why: Problem) => { conn.send(JSON.stringify({ k: 'no', why })); setTimeout(() => conn.close(), 800); };
    if (note.build !== BUILD) { no('version'); return; }
    // The same guest may come back before we noticed that they were gone.
    if (this.playing && note.who !== this.guest) { no('full'); return; }
    const old = this.conn;
    this.conn = conn;
    if (old && old !== conn) old.close();
    this.guest = String(note.who);
    conn.on('close', () => { if (this.conn === conn) this.lost(); });
    const epoch = this.step?.epoch ?? this.lastEpoch;
    this.step = this.together();
    this.step.epoch = epoch;
    this.step.start(readCharacter(note.back === true ? JSON.parse(JSON.stringify(this.world.character(1))) : note.hero));
  }
  private lastEpoch = 0;

  private together() {
    return new Lockstep(this.world, this.me, (m) => this.tell(m), {
      started: () => { this.tries = 0; this.back = false; this.set('playing'); this.hooks.started(); },
    });
  }

  /** Call once per frame while playing together. */
  watch() {
    if (this.playing && this.step && this.step.waited > PATIENCE.silent) this.lost();
  }

  private lost() {
    if (!this.playing) return;
    this.lastEpoch = this.step?.epoch ?? this.lastEpoch;
    this.step = null;
    const { conn } = this;
    this.conn = null;
    conn?.close();
    if (this.me === 0) this.set('waiting');
    else { this.tries = 0; this.set('broken'); this.again(1500); }
    this.hooks.parted();
  }

  /** Leaves for good. */
  close() {
    clearTimeout(this.timer);
    this.tell({ k: 'bye' });
    const { peer } = this;
    this.lastEpoch = this.step?.epoch ?? this.lastEpoch;
    this.step = this.conn = this.peer = null;
    this.state = 'off';
    this.problem = '';
    // The goodbye needs a moment to get out.
    if (peer) setTimeout(() => peer.destroy(), 300);
  }
}
