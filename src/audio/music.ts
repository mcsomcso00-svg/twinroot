// Background music, written as short original loops and played by a small synthesiser. No sound files.

export type Mood = 'title' | 'grass' | 'wood' | 'water' | 'sun' | 'moon' | 'fire' | 'dark' | 'time' | 'dream' | 'star' | 'fight' | 'boss' | 'rage' | 'dance' | 'victory'
  // Resting places, markets, chapters of a story, and fights that do not all sound the same.
  | 'camp' | 'market' | 'tale' | 'guard' | 'quiz' | 'skirmish' | 'brawl' | 'captain' | 'duel' | 'beast' | 'myth' | 'rover' | 'crown' | 'nightmare';

interface Song {
  /** Beats a minute. */
  pace: number;
  /** The lowest note of the key, as a MIDI number, and the steps of its scale. */
  root: number;
  scale: number[];
  /** One chord a bar, as steps of the scale. */
  chords: number[];
  /** Eight steps a bar: a step of the scale, or a dot to rest and a dash to hold. */
  tune: string[];
  lead: OscillatorType;
  /** Sixteen steps a bar: k is a kick, s a snare, h a hat, x a kick with a hat. */
  drums: string;
  /** How the bass walks: eight or sixteen steps a bar, 0 the root, 4 the fifth, 7 the octave. */
  bass: string;
  /** Broken chords above everything. */
  sparkle: boolean;
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const DESERT = [0, 1, 4, 5, 7, 8, 10];
const LYDIAN = [0, 2, 4, 6, 7, 9, 11];
const PENTA = [0, 2, 4, 7, 9, 12, 14];

export const SONGS: Record<Mood, Song> = {
  title: { pace: 84, root: 57, scale: MAJOR, chords: [0, 4, 5, 3], tune: ['4-..5-4.', '6--4..2.', '7--6.5-4', '5---....'], lead: 'triangle', drums: '................', bass: '0---4---', sparkle: true },
  grass: { pace: 104, root: 55, scale: MAJOR, chords: [0, 3, 0, 4, 5, 3, 4, 0], tune: ['4.5.7-5.', '4.2.3---', '4.5.7.9.', '8---6...', '7.6.5-4.', '3.4.5---', '6.5.4.1.', '2-0-....'], lead: 'triangle', drums: 'k...h...s...h.h.', bass: '0..04.0.', sparkle: true },
  wood: { pace: 96, root: 52, scale: DORIAN, chords: [0, 3, 0, 6, 0, 3, 6, 0], tune: ['0.2.4.2.', '3.5.4---', '7.6.4.2.', '1---....', '4.4.5.4.', '3.2.3-5-', '6.5.4.3.', '4---....'], lead: 'square', drums: 'k..hk...s..h..h.', bass: '0.0.4.7.', sparkle: false },
  water: { pace: 76, root: 53, scale: LYDIAN, chords: [0, 1, 5, 4], tune: ['7---6-4-', '8---....', '5-7-9---', '6---4...'], lead: 'sine', drums: 'k.......h.....h.', bass: '0---4---', sparkle: true },
  sun: { pace: 112, root: 50, scale: DESERT, chords: [0, 0, 1, 0, 3, 0, 1, 0], tune: ['4.5.4.2.', '1.2.0---', '5.4.5.7.', '4---....', '7.8.7.5.', '4.5.4.2.', '1.2.3.1.', '0---....'], lead: 'sawtooth', drums: 'k..hs.k.k..hs.hh', bass: '0.70.47.', sparkle: false },
  moon: { pace: 70, root: 57, scale: PENTA, chords: [0, 3, 1, 4], tune: ['4---..6-', '5---....', '2-3-5---', '4---....'], lead: 'sine', drums: '........h.......', bass: '0-------', sparkle: true },
  fire: { pace: 126, root: 48, scale: MINOR, chords: [0, 5, 6, 0, 3, 5, 4, 4], tune: ['0.0.2.4.', '5-4-2...', '6.5.4.2.', '4---....', '3.3.5.7.', '7-5-4...', '6.4.2.1.', '4---....'], lead: 'square', drums: 'k.h.s.h.k.k.s.h.', bass: '0.00.047', sparkle: false },
  dark: { pace: 66, root: 45, scale: MINOR, chords: [0, 5, 1, 4], tune: ['..4---..', '3---1...', '..5---4.', '2---....'], lead: 'triangle', drums: 'k.........k.....', bass: '0-----1-', sparkle: false },
  // A clock that ticks on every step, a slow evening with neon lights, and the end of the sky.
  time: { pace: 120, root: 52, scale: DORIAN, chords: [0, 0, 3, 3, 5, 3, 0, 6], tune: ['0.4.7.4.', '0.4.8.4.', '3.7.9.7.', '8-7-....', '5.7.9.7.', '8.7.5.3.', '4.2.0.2.', '1---....'], lead: 'triangle', drums: 'h.h.h.h.h.h.s.h.', bass: '0...4...', sparkle: true },
  dream: { pace: 88, root: 53, scale: DORIAN, chords: [0, 3, 6, 2, 0, 3, 4, 0], tune: ['4--5.7-.', '6-5-3...', '5--6.8-.', '7---....', '7.9.7.5.', '6.5.3.5.', '4--3.1-.', '0---....'], lead: 'sine', drums: 'k..h.hs...k.h.s.', bass: '0..70.4.', sparkle: true },
  star: { pace: 72, root: 50, scale: LYDIAN, chords: [0, 4, 1, 5], tune: ['7-----9-', '11---8-..', '10---6-..', '9-7-4---'], lead: 'sine', drums: 'k...............', bass: '0---4---', sparkle: true },
  // Fights are written in sixteenths: a galloping bass under a drum that never stops.
  fight: { pace: 142, root: 50, scale: DORIAN, chords: [0, 0, 6, 3, 0, 0, 5, 6], tune: ['7..7.9.7', '6.4.6-4.', '8..8.6.8', '7-5-3...', '7..7.9.11', '10.9.7-..', '9.8.7.5.', '6-8-6-4.'], lead: 'square', drums: 'x.h.s.hkx.hks.h.', bass: '0.000.000.000.70', sparkle: false },
  boss: { pace: 160, root: 45, scale: MINOR, chords: [0, 0, 5, 6, 0, 2, 3, 4], tune: ['7.77.79.', '11-9-7-..', '9.99.97.', '8-10-8-6.', '7.77.79.', '11.9.11.9.', '10.8.10.7.', '8.8.8-6-'], lead: 'sawtooth', drums: 'x.hks.hkx.kks.hs', bass: '0070007000700474', sparkle: false },
  rage: { pace: 178, root: 47, scale: MINOR, chords: [0, 5, 6, 0, 3, 5, 4, 4], tune: ['7.9.11.9.', '9-7.5.7.', '10.8.6.8.', '7.7.9.11.', '10.10.8.7.', '9.9.7.5.', '8.6.8.11.', '11-11-8-..'], lead: 'square', drums: 'xhksxhkkxhksxsss', bass: '0070077000700747', sparkle: true },
  dance: { pace: 128, root: 55, scale: MAJOR, chords: [0, 5, 3, 4], tune: ['7.7.9.7.', '5.5.7.4.', '3.5.7.8.', '9.8.6.4.'], lead: 'square', drums: 'k.h.s.h.k.hks.h.', bass: '0.7.0.7.', sparkle: true },
  victory: { pace: 100, root: 57, scale: MAJOR, chords: [0, 3, 4, 0], tune: ['4.4.4-7-', '9---7...', '8.7.6-8-', '11----...'], lead: 'triangle', drums: 'k...s...k.k.s...', bass: '0-4-7-4-', sparkle: true },
  // By the fire, and where things are sold: a slow lullaby and a cha-cha with too much cowbell.
  camp: { pace: 80, root: 55, scale: PENTA, chords: [0, 3, 2, 0], tune: ['2---4-3-', '5---4...', '3-2-1-2-', '0---....'], lead: 'sine', drums: '............h...', bass: '0---4---', sparkle: true },
  market: { pace: 124, root: 53, scale: MAJOR, chords: [0, 0, 3, 4, 0, 5, 1, 4], tune: ['4.44.5.7', '..7.5.4.', '5.55.7.8', '..8.7.6.', '9.7.9.7.', '..5.7.5.', '3.33.5.3', '6.5.4...'], lead: 'square', drums: 'k.hhs.h.k.hhs.hs', bass: '0..4.70.', sparkle: true },
  // Something sneaks around: short notes, long gaps.
  tale: { pace: 116, root: 52, scale: DORIAN, chords: [0, 0, 5, 3], tune: ['0.2.4...', '4.3.2...', '5.4.5.7.', '6...4...'], lead: 'triangle', drums: 'k..h..k.h..hs..h', bass: '0..4..0.', sparkle: true },
  guard: { pace: 134, root: 48, scale: MINOR, chords: [0, 0, 5, 5, 3, 3, 4, 4], tune: ['0.0.0.2.', '4.4.3.2.', '5.5.5.7.', '8-7-5...', '3.3.3.5.', '7.7.5.3.', '4.4.6.8.', '8-6-4...'], lead: 'square', drums: 'k.hhk.hhk.hhkshh', bass: '00700070', sparkle: false },
  quiz: { pace: 108, root: 55, scale: LYDIAN, chords: [0, 1, 0, 4], tune: ['4.4.4.7.', '3.3.3.5.', '2.2.2.4.', '6...6...'], lead: 'sine', drums: 'h...h...h...h.h.', bass: '0...4...', sparkle: false },
  // The same hurry in the middle lands and at the end of the sky.
  skirmish: { pace: 146, root: 48, scale: DESERT, chords: [0, 0, 1, 1, 3, 3, 1, 0], tune: ['7.8.7.5.', '4-5-7...', '8.8.9.8.', '7.5.4...', '10.9.8.10.', '11-10-8...', '8.7.5.4.', '7---....'], lead: 'sawtooth', drums: 'x.hkshh.x.hks.hk', bass: '0070007000700470', sparkle: false },
  brawl: { pace: 150, root: 52, scale: LYDIAN, chords: [0, 1, 4, 5, 0, 1, 2, 4], tune: ['7..9..11.', '10..8..7.', '11.11.9.7.', '9-11-9...', '7..9..11.', '11..10..8.', '9.9.7.9.', '11---8...'], lead: 'triangle', drums: 'x.h.shkhx.hks.hh', bass: '0.0070.00.007047', sparkle: true },
  captain: { pace: 152, root: 50, scale: MINOR, chords: [0, 6, 5, 4], tune: ['7.7.77.9', '8-6-4...', '7.7.77.5', '4-6-8...'], lead: 'square', drums: 'x.ksx.ksx.ksxkss', bass: '0070070000700740', sparkle: false },
  duel: { pace: 156, root: 52, scale: PENTA, chords: [0, 3, 0, 4], tune: ['7.8.7.5.', '8.10.8.7.', '7.8.10.11.', '9-7-5...'], lead: 'sawtooth', drums: 'x.hks.hkxkhks.ss', bass: '0070070700700707', sparkle: true },
  // Drums like a festival for the sacred ones, higher with every body.
  beast: { pace: 158, root: 50, scale: PENTA, chords: [0, 0, 3, 3, 4, 4, 3, 0], tune: ['7-8-9...', '11.9.8.7.', '10-9-8...', '8.7.5.4.', '9.9.11.9.', '8-9-11...', '10.9.8.7.', '7-----..'], lead: 'sawtooth', drums: 'xkkhskkhxkkhskss', bass: '0000700070007077', sparkle: true },
  myth: { pace: 174, root: 52, scale: PENTA, chords: [0, 4, 3, 0, 1, 4, 3, 4], tune: ['11.11.9.11.', '9-8-7...', '10.10.8.10.', '9.8.7.5.', '8.9.11.9.', '11-9-11...', '10.9.8.10.', '11-----..'], lead: 'square', drums: 'xkshxkshxkshxsss', bass: '0070770000707707', sparkle: true },
  // He runs. His wheels squeak. So does the melody.
  rover: { pace: 168, root: 53, scale: MAJOR, chords: [0, 4, 0, 4, 3, 0, 4, 0], tune: ['7.9.7.9.', '8.6.4...', '7.9.11.9.', '8-6-....', '10.8.10.8.', '9.7.5...', '8.8.6.8.', '7.7.7...'], lead: 'square', drums: 'x.s.x.s.x.s.xsss', bass: '0.4.0.4.0.4.0.47', sparkle: true },
  // The last bosses of the middle lands and beyond.
  crown: { pace: 164, root: 43, scale: DESERT, chords: [0, 1, 0, 1, 3, 3, 1, 0], tune: ['7.8.9.8.', '7-5-4...', '7.8.9.11.', '8-9-8...', '10.9.8.7.', '8.10.11...', '9.8.7.5.', '7-----..'], lead: 'sawtooth', drums: 'xkhks.hkxkhks.ks', bass: '0077007000770747', sparkle: false },
  nightmare: { pace: 168, root: 47, scale: DORIAN, chords: [0, 3, 6, 2, 5, 3, 1, 4], tune: ['11-9-7...', '10.9.8.10.', '9-8-6...', '9.11.9.7.', '8-7-5...', '10.10.8.7.', '8.9.10.11.', '11---9...'], lead: 'triangle', drums: 'x.hxs.hkx.xks.ss', bass: '0700070007000747', sparkle: true },
};

/** Reads one bar of a tune into eight entries: a number is a note, null a rest, '-' goes on. Steps of 10 and more have two digits. */
export function readBar(bar: string): (number | null | '-')[] {
  const out: (number | null | '-')[] = [];
  for (let i = 0; i < bar.length && out.length < 8; i++) {
    const c = bar[i];
    if (c === '.') out.push(null);
    else if (c === '-') out.push('-');
    // Only 10 and 11 are ever written with two digits.
    else if (c === '1' && (bar[i + 1] === '0' || bar[i + 1] === '1')) { out.push(10 + Number(bar[i + 1])); i++; }
    else out.push(Number(c));
  }
  while (out.length < 8) out.push(null);
  return out;
}

/** The pitch of a step of a scale, in hertz. */
export function pitch(song: Song, step: number, octave = 0): number {
  const n = song.scale.length;
  const note = song.root + song.scale[((step % n) + n) % n] + 12 * (Math.floor(step / n) + octave);
  return 440 * 2 ** ((note - 69) / 12);
}

/** How loud everything is together, next to the effects. */
const LOUD = 0.9;
/** Where the heavy chords of a fight fall: long, long, short. */
const STABS = [0, 6, 12];
/** Seconds of music that are planned ahead. More than a hidden tab waits between two timers. */
const AHEAD = 1.3;

export class Music {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private bus: GainNode | null = null;
  private hiss: AudioBuffer | null = null;
  private level = 0.5;
  private mood: Mood | null = null;
  private step = 0;
  private next = 0;
  private bars: (number | null | '-')[][] = [];

  /** From 0 to 1. */
  set volume(v: number) {
    this.level = v;
    if (this.out) this.out.gain.value = v * LOUD * (this.back ? 0.4 : 1);
  }
  private back = false;
  /** Steps back while somebody speaks. */
  duck(on: boolean) {
    this.back = on;
    if (this.out && this.ctx) this.out.gain.setTargetAtTime(this.level * LOUD * (on ? 0.4 : 1), this.ctx.currentTime, on ? 0.08 : 0.35);
  }

  /** Browsers only allow sound after a key press or a tap, so the effects hand over what they have opened. */
  start(ctx: AudioContext) {
    if (this.ctx) return;
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = this.level * LOUD;
    this.out.connect(ctx.destination);
    this.hiss = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate);
    const data = this.hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    if (this.mood) this.begin();
  }

  /** What should be heard now. Asking for the same again changes nothing. */
  play(mood: Mood) {
    if (mood === this.mood) return;
    this.mood = mood;
    if (this.ctx) this.begin();
  }

  private begin() {
    const { ctx } = this;
    const now = ctx!.currentTime;
    // The old song fades away while the new one starts.
    const old = this.bus;
    if (old) {
      old.gain.cancelScheduledValues(now);
      old.gain.setValueAtTime(old.gain.value, now);
      old.gain.linearRampToValueAtTime(0, now + 0.6);
      setTimeout(() => old.disconnect(), 2500);
    }
    this.bus = ctx!.createGain();
    this.bus.gain.setValueAtTime(0, now);
    this.bus.gain.linearRampToValueAtTime(1, now + 0.7);
    this.bus.connect(this.out!);
    this.bars = SONGS[this.mood!].tune.map(readBar);
    this.step = 0;
    this.next = now + 0.12;
  }

  /** Call once per frame. Plans the notes that come next. */
  update() {
    const { ctx, mood } = this;
    if (!ctx || !mood || !this.bus || ctx.state !== 'running' || this.level === 0) return;
    const song = SONGS[mood];
    const sixteenth = 60 / song.pace / 4;
    // After a long pause it goes on from here instead of catching up.
    if (this.next < ctx.currentTime - 0.1) this.next = ctx.currentTime + 0.05;
    while (this.next < ctx.currentTime + AHEAD) {
      this.sound(song, this.step, this.next, sixteenth);
      this.step++;
      this.next += sixteenth;
    }
  }

  private sound(song: Song, step: number, at: number, len: number) {
    const bar = Math.floor(step / 16);
    const s = step % 16;
    const chord = song.chords[bar % song.chords.length];
    const drum = song.drums[s];
    if (drum === 'k' || drum === 'x') this.kick(at);
    const fast = song.bass.length === 16;
    // A roll leads into every fourth bar's end, and a cymbal opens the next part.
    if (fast && bar % 4 === 3 && s >= 12) this.hit(at, 0.09, 0.12 + (s - 12) * 0.04, 1500);
    if (fast && bar % 4 === 0 && s === 0) this.hit(at, 0.9, 0.16, 5200);
    if (drum === 'x') this.hit(at, 0.035, 0.08, 7000);
    if (drum === 's') this.hit(at, 0.13, 0.2, 1700);
    else if (drum === 'h') this.hit(at, 0.035, 0.09, 7000);
    // The beat that makes a fight push forward.
    if (fast && song.pace > 150 && STABS.includes(s)) for (const [k, octave] of [[0, 0], [4, 0], [0, 1]]) this.note(pitch(song, chord + k, octave), at, len * 1.7, 0.05, 'sawtooth', 0.004);
    const run = song.bass[s];
    if (fast && run !== '.') this.note(pitch(song, chord + Number(run), -1), at, len * 0.95, 0.17, 'sawtooth', 0.004);
    if (s % 2 === 0) {
      const e = s / 2;
      const low = song.bass[e];
      if (!fast && low !== '.' && low !== '-') this.note(pitch(song, chord + Number(low), -1), at, len * (song.bass[e + 1] === '-' ? 6 : 1.8), 0.2, 'triangle');
      const line = this.bars[bar % this.bars.length];
      const n = line[e];
      // Every second time round the tune rests, so that it does not wear out.
      const rests = song.pace < 120 && Math.floor(bar / this.bars.length) % 3 === 2;
      if (typeof n === 'number' && !rests) {
        let hold = 1;
        while (line[e + hold] === '-') hold++;
        const soft = song.lead === 'sawtooth' || song.lead === 'square' ? 0.055 : 0.14;
        this.note(pitch(song, n, 1), at, len * 2 * hold * 0.95, soft, song.lead);
        this.note(pitch(song, n, 1), at + len * 3, len * 2 * hold * 0.8, soft * 0.28, song.lead);
      }
    }
    if (s === 0) for (const k of [0, 2, 4]) this.note(pitch(song, chord + k), at, len * 15, 0.035, 'triangle', 0.12);
    if (song.sparkle && s % 4 === 2) this.note(pitch(song, chord + [0, 2, 4, 7][Math.floor(s / 4)], 2), at, len * 1.6, 0.03, 'sine');
  }

  private note(hz: number, at: number, len: number, volume: number, type: OscillatorType, rise = 0.012) {
    const osc = this.ctx!.createOscillator();
    const gain = this.ctx!.createGain();
    osc.type = type;
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(volume, at + rise);
    gain.gain.exponentialRampToValueAtTime(0.0008, at + Math.max(rise + 0.03, len));
    osc.connect(gain);
    gain.connect(this.bus!);
    osc.start(at);
    osc.stop(at + Math.max(rise + 0.04, len + 0.02));
  }

  private kick(at: number) {
    const osc = this.ctx!.createOscillator();
    const gain = this.ctx!.createGain();
    osc.frequency.setValueAtTime(130, at);
    osc.frequency.exponentialRampToValueAtTime(42, at + 0.12);
    gain.gain.setValueAtTime(0.34, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.16);
    osc.connect(gain);
    gain.connect(this.bus!);
    osc.start(at);
    osc.stop(at + 0.18);
  }

  private hit(at: number, len: number, volume: number, hz: number) {
    const src = this.ctx!.createBufferSource();
    const filter = this.ctx!.createBiquadFilter();
    const gain = this.ctx!.createGain();
    src.buffer = this.hiss;
    filter.type = 'highpass';
    filter.frequency.value = hz;
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + len);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.bus!);
    src.start(at);
    src.stop(at + len + 0.01);
  }
}
