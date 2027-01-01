// Short synthesised effects, so the prototype needs no sound files.
import { Music } from './music';
import { ART, type ArtId } from '../data/arts';
import type { Phrase, Sting, Tone } from './voice';
import type { GameEvent, SkillId, WeaponKind } from '../sim/types';

/** What an art sounds like comes from its weapon: a scale, and how the notes are played. */
const SCALES: Record<WeaponKind, { base: number; wave: OscillatorType }> = {
  sword: { base: 523, wave: 'triangle' }, hammer: { base: 110, wave: 'square' }, daggers: { base: 784, wave: 'square' }, sabres: { base: 587, wave: 'triangle' }, triple: { base: 440, wave: 'triangle' }, quad: { base: 220, wave: 'square' }, spear: { base: 392, wave: 'triangle' }, bow: { base: 659, wave: 'sine' },
  staff: { base: 196, wave: 'sawtooth' }, tide: { base: 330, wave: 'sine' }, frost: { base: 880, wave: 'sine' }, storm: { base: 440, wave: 'sawtooth' }, gale: { base: 494, wave: 'triangle' }, spirit: { base: 523, wave: 'sine' },
};
/** The six tones, from where to where, and what makes five vowels. */
const TONES = [[1.35, 1.32], [1.05, 1.34], [1.16, 1.15], [0.94, 0.78], [0.86, 1.02], [0.98, 0.95]];
const VOWELS = [[800, 1200], [400, 2100], [310, 2500], [480, 900], [340, 760]];
/** Steps of a scale without a wrong note. */
const STEPS = [0, 2, 4, 7, 9, 12, 14, 16];

/** A short tune for each skill: notes, and the pause between them. */
const TUNES: Partial<Record<SkillId, [number[], number]>> = {
  stance: [[294, 294], 0.08], turret: [[330, 262, 392], 0.06], slow: [[784, 659, 523, 392], 0.09], taunt: [[147, 196, 147], 0.07], recall: [[1175, 988, 784], 0.04],
  whirl: [[330, 440, 587], 0.05], leap: [[220, 330, 494], 0.06], cry: [[196, 262, 330, 392], 0.04], volley: [[659, 784, 988], 0.05], snare: [[330, 247], 0.07], rain: [[988, 880, 784, 659], 0.05],
  fireball: [[262, 392], 0.05], nova: [[1047, 1319, 1568, 2093], 0.03], chain: [[1175, 880, 1397], 0.03], blink: [[784, 1568], 0.03], meteor: [[175, 165, 147], 0.09],
  shield: [[330, 415, 494], 0.06], stone: [[131, 165], 0.08], quake: [[98, 82], 0.07], flower: [[392, 523, 659, 784], 0.05], wind: [[587, 659, 784, 988], 0.04], treant: [[196, 247, 294, 392], 0.07],
};

export class Sound {
  readonly music = new Music();
  private level = 0.7;
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private hiss: AudioBuffer | null = null;
  private lastPlayed = new Map<string, number>();

  /** From 0 to 1. */
  set volume(v: number) {
    this.level = v;
    if (this.out) this.out.gain.value = v * 0.5;
  }

  /** Browsers only allow sound after a key press or click. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    this.ctx = new AudioContext();
    this.music.start(this.ctx);
    this.out = this.ctx.createGain();
    this.out.gain.value = this.level * 0.5;
    this.out.connect(this.ctx.destination);
    this.hiss = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.5, this.ctx.sampleRate);
    const data = this.hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }

  play(e: GameEvent) {
    switch (e.type) {
      case 'swing':
        if (e.weapon === 'hammer') return this.noise(0.26, 0.34, 420 - e.combo * 90);
        if (e.weapon === 'daggers') return this.noise(0.06, 0.2, 2600 + e.combo * 300);
        if (e.weapon === 'quad') return this.noise(e.combo === 4 ? 0.24 : 0.07, 0.22, e.combo > 1 ? 900 : 2300);
        if (e.weapon === 'sabres' || e.weapon === 'triple') return this.noise(e.combo === 3 ? 0.18 : 0.08, 0.22, 2000 - e.combo * 260);
        if (e.weapon === 'spear') return this.noise(0.12, 0.22, 1900 - e.combo * 200);
        return this.noise(e.combo === 2 ? 0.16 : 0.1, 0.22, 1400 - e.combo * 250);
      case 'shoot':
        if (e.enemy) return this.tone(300, 520, 0.12, 0.16, 'triangle');
        switch (e.kind) {
          case 'orb': this.tone(180, 420, 0.2, 0.2, 'sawtooth'); return this.noise(0.18, 0.22, 600);
          case 'ice': this.tone(1500, 2300, 0.09, 0.1, 'triangle'); return this.noise(0.08, 0.16, 4200);
          case 'spark': this.tone(1900, 300, 0.09, 0.12, 'square'); return this.noise(0.07, 0.24, 3300);
          case 'spirit': return this.tone(620, 930, 0.18, 0.14, 'sine');
          case 'star': return this.tone(1400, 500, 0.25, 0.14, 'triangle');
          case 'wave': return this.noise(0.2, 0.26, 1500);
          case 'drop': this.tone(900, 320, 0.1, 0.16, 'sine'); return this.noise(0.08, 0.12, 1800);
          case 'gust': return this.noise(0.16, 0.24, 900);
          default: return this.noise(0.09, 0.28, 2600);
        }
      case 'hit':
        if (e.burn) return;
        if (e.crit) this.tone(880, 1500, 0.08, 0.25, 'square');
        this.tone(e.heavy ? 170 : 240, 70, e.heavy ? 0.16 : 0.09, 0.4, 'square');
        return this.noise(0.05, 0.3, 900);
      case 'hurt': return this.tone(190, 60, 0.22, 0.5, 'sawtooth');
      case 'evade': return this.tone(760, 1250, 0.13, 0.2, 'sine');
      case 'kick':
        if (!e.hit) return this.noise(0.12, 0.2, 1100);
        this.tone(170, 60, 0.12, 0.3, 'square');
        return this.noise(0.08, 0.3, 700);
      case 'dodge': return this.noise(0.14, 0.16, 700);
      case 'die': return this.tone(320, 50, 0.28, 0.35, 'triangle');
      case 'slam':
        this.tone(95, 32, 0.4, 0.9, 'sine');
        return this.noise(0.25, 0.4, 260);
      case 'burst': this.tone(120, 45, 0.3, 0.6, 'sine'); return this.noise(0.22, 0.4, 420);
      case 'charge': this.tone(110, 240, 0.35, 0.4, 'sawtooth'); return this.noise(0.3, 0.3, 320);
      case 'skill': { const t = TUNES[e.skill]; if (t) return this.chord(...t); return this.art(e.skill as ArtId); }
      case 'mix': this.tone(520, 1400, 0.16, 0.22, 'triangle'); return this.noise(0.12, 0.2, 2400);
      case 'mastery': return this.chord([523, 659, 784, 1047, 1319], 0.07);
      case 'saved': return this.chord([262, 392, 784], 0.08);
      case 'loot': return this.chord([[523, 659], [587, 784], [659, 880, 1175], [523, 784, 1047, 1568], [392, 587, 784, 1175, 1568, 2093]][e.item.rarity], 0.07);
      case 'full': return this.tone(200, 150, 0.12, 0.2, 'square');
      case 'level': return this.chord([392, 523, 659, 784, 1047], 0.08);
      case 'down': return this.tone(330, 75, 0.7, 0.45, 'triangle');
      case 'revive': return this.chord([392, 523, 659], 0.09);
      case 'heal': return this.chord([523, 784], 0.07);
      case 'mana': return this.tone(700, 1050, 0.1, 0.13, 'sine');
      case 'gem': return this.chord([1319, 1760, 2093], 0.04);
      case 'spoil': return this.chord([220, 330, 440], 0.03);
      case 'food': return this.chord([784, 988], 0.05);
      case 'trick': this.noise(0.4, 0.3, 500); return this.chord([392, 523, 659, 784], 0.045);
      case 'grown': return this.chord([523, 659, 784, 1047, 1568], 0.08);
      case 'slip': return;
      case 'essence': return this.tone(1250, 1700, 0.06, 0.08, 'sine');
      case 'dry': return this.tone(260, 200, 0.1, 0.18, 'triangle');
      case 'zap': this.tone(2400, 180, 0.12, 0.16, 'sawtooth'); return this.noise(0.12, 0.34, 3000);
      case 'ice': this.chord([1568, 2093, 1760], 0.025); return this.noise(0.25, 0.26, 4600);
      case 'guarded': return this.chord([784, 1175], 0.03);
      case 'task': return this.chord(e.done ? [262, 330, 392, 523, 659, 784] : [330, 392, 494, 659], 0.1);
      case 'hint': return this.chord([784, 988], 0.06);
      case 'warp': this.tone(300, 1500, 0.3, 0.25, 'sine'); return this.chord([784, 1175, 1568], 0.05);
      case 'sky': return e.what === 'erupt' ? (this.noise(1.4, 0.7, 160), this.tone(70, 32, 1.3, 0.8, 'sawtooth')) : e.what === 'storm' ? this.noise(1.6, 0.35, 900) : this.chord(e.what === 'tideUp' ? [262, 330, 392] : [392, 330, 262], 0.12);
      case 'game': return this.chord(e.state === 'start' ? [523, 659, 523, 784] : e.state === 'won' ? [659, 784, 988, 1175, 1568] : [392, 370, 349, 262], e.state === 'lost' ? 0.14 : 0.08);
      case 'lively': return this.land(e.what, e.n);
      case 'swarm': return this.chord([165, 156, 165, 156, 131], 0.1);
      case 'race': return e.state === 'lost' ? this.chord([330, 262], 0.1) : this.chord(e.state === 'won' ? [659, 784, 988, 1319] : [880, 1175], 0.05);
      case 'feature': return e.kind === 'bells' ? this.chord([1319, 1976], 0.02) : this.chord(e.kind === 'folk' ? [440, 523] : [440, 554, 659], 0.06);
      case 'tired': return this.tone(130, 110, 0.08, 0.2, 'square');
      case 'shrine': return this.chord([523, 659, 784, 1047], 0.1);
      case 'chest': return this.chord([440, 554, 659, 880], 0.07);
      case 'cast':
        if (!e.boss) return this.tone(420, 640, 0.14, 0.12, 'triangle');
        this.tone(140, 210, 0.4, 0.4, 'sawtooth');
        return this.chord([294, 277, 220], 0.07);
      case 'mend': return this.chord([349, 440, 523], 0.05);
      case 'tick': return this.tone(e.high ? 1180 : 860, e.high ? 1100 : 800, 0.05, 0.3, 'square');
      case 'twist': this.tone(70, 34, 1.2, 0.8, 'sawtooth'); this.noise(0.6, 0.5, 260); return this.chord([233, 220, 185, 117], 0.11);
      case 'shell':
        if (!e.broken) return this.chord([523, 494], 0.05);
        this.noise(0.3, 0.5, 2600);
        return this.chord([1047, 1397, 1760], 0.04);
      case 'wall': return this.noise(e.gone ? 0.24 : 0.16, 0.4, e.gone ? 620 : 300);
      case 'fall-in': return this.tone(1500, 260, Math.min(0.9, e.dur), 0.07, 'sine');
      case 'cut': return this.noise(0.08, 0.3, 3000);
      case 'ready': return this.chord([659, 988, 1319], 0.05);
      case 'ult':
        this.tone(60, 170, 0.5, 0.8, 'sawtooth');
        this.noise(0.4, 0.45, e.duo ? 900 : 500);
        return this.chord(e.duo ? [392, 523, 659, 784, 1047, 1319] : [330, 494, 659, 988], 0.05);
      case 'rematch': return this.chord([392, 494, 587, 784, 988, 1175], 0.1);
      case 'cleanse': return this.chord([262, 330, 392, 523, 659, 784, 1047], 0.13);
      case 'region': return this.chord([330, 392], 0.16);
      case 'site': return this.chord([196, 185, 147], 0.18);
      case 'jump': return e.spring ? this.tone(180, 760, 0.3, 0.35, 'sine') : this.tone(260, 480, 0.12, 0.2, 'sine');
      case 'fall': this.tone(520, 90, 0.45, 0.35, 'sine'); return this.noise(0.3, 0.3, 500);
      case 'ring': this.tone(150, 50, 0.32, 0.55, 'sine'); return this.tone(620, 300, 0.2, 0.12, 'triangle');
      case 'roar': this.tone(120, 48, 0.9, 0.8, 'sawtooth'); this.tone(83, 38, 1.1, 0.6, 'square'); return this.noise(0.5, 0.5, 340);
      case 'block': return this.tone(1300, 900, 0.06, 0.14, 'square');
      case 'break':
        if (e.kind === 'crystal') return this.chord([1047, 1319, 1568], 0.04);
        return this.noise(0.14, 0.35, e.kind === 'pot' ? 2100 : 700);
      case 'trap': return e.fire ? this.noise(0.3, 0.16, 500) : this.tone(1100, 500, 0.08, 0.1, 'square');
      case 'plate': return this.tone(220, 330, 0.12, 0.3, 'triangle');
      case 'vault': this.noise(0.5, 0.35, 240); return this.chord([392, 523, 698, 1047], 0.08);
      case 'altar': return e.done ? this.chord([330, 415, 494, 659, 831], 0.1) : this.chord([208, 196, 156], 0.16);
      case 'refill': return this.chord([523, 784, 659, 1047], 0.06);
      case 'mount': return this.chord([392, 523, 659, 784, 1047, 1319, 1568], 0.09);
      case 'ride': return e.on ? this.chord([330, 440, 587], 0.05) : this.tone(520, 260, 0.14, 0.2, 'sine');
      case 'title': case 'skin': return this.chord([659, 784, 988, 1319, 1568], 0.07);
      case 'say': for (let i = 0; i < 4; i++) this.tone(420 + ((e.text.charCodeAt(i) || 7) % 9) * 38, 390, 0.055, 0.1, 'square', i * 0.07); return;
      case 'legend': return this.chord([988, 1480], 0.03);
      case 'drain': return this.tone(300, 170, 0.12, 0.26, 'sawtooth');
      case 'tale': return e.state === 'fail' ? this.chord([330, 262], 0.1) : this.chord(e.state === 'note' ? [880, 1175] : e.state === 'start' ? [294, 440, 587] : [294, 370, 440, 587, 740, 880], 0.12);
      case 'patron': return this.chord([147, 294, 440, 587], 0.06);
      case 'secret': return this.chord([370, 466, 554, 740, 932], 0.14);
      case 'seal':
        if (e.state === 'start') { this.tone(90, 45, 0.6, 0.5, 'sawtooth'); return this.chord([587, 554, 440], 0.09); }
        if (e.state === 'step') return this.chord([784, 1175], 0.05);
        if (e.state === 'wrong') return this.chord([233, 175], 0.1);
        this.noise(0.4, 0.5, 2200);
        return this.chord([523, 784, 1047, 1568], 0.06);
      case 'duel':
        if (e.state === 'ask') return this.chord([523, 523, 784], 0.1);
        if (e.state === 'go') { this.tone(180, 70, 0.4, 0.6, 'sawtooth'); return this.chord([784, 1047], 0.05); }
        return e.state === 'off' ? this.tone(330, 220, 0.16, 0.2, 'triangle') : this.chord(e.state === 'start' ? [392, 392, 392, 587] : [523, 659, 784, 1047, 1319], 0.12);
      case 'trade': return e.ok ? this.chord([784, 988, 1319], 0.06) : this.tone(200, 150, 0.12, 0.2, 'square');
      case 'travel': return this.chord([262, 392, 523, 659, 988], 0.07);
      case 'join': return this.chord([330, 494], 0.08);
      case 'phase':
        if (e.phase === 'fight') return this.chord([220, 220, 330], 0.14);
        if (e.phase === 'rest') return this.chord([392, 494, 587], 0.1);
        if (e.phase === 'won') return this.chord([392, 494, 587, 784, 988], 0.14);
        if (e.phase === 'lost') return this.chord([330, 294, 220, 165], 0.2);
        return;
      default: return;
    }
  }

  private ready(key: string) {
    if (!this.ctx || !this.out || this.level === 0 || this.ctx.state !== 'running') return false;
    // The same sound twice in a few milliseconds is only louder, not better.
    if (this.ctx.currentTime - (this.lastPlayed.get(key) ?? -1) < 0.03) return false;
    this.lastPlayed.set(key, this.ctx.currentTime);
    return true;
  }

  private tone(from: number, to: number, time: number, volume: number, type: OscillatorType, delay = 0) {
    if (!this.ready(`${from}${type}`)) return;
    const at = this.ctx!.currentTime + delay;
    const osc = this.ctx!.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + time);
    osc.connect(this.fade(volume, time, at));
    osc.start(at);
    osc.stop(at + time);
  }

  private noise(time: number, volume: number, pitch: number) {
    if (!this.ready(`n${pitch}`)) return;
    const at = this.ctx!.currentTime;
    const src = this.ctx!.createBufferSource();
    src.buffer = this.hiss;
    const filter = this.ctx!.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = pitch;
    src.connect(filter);
    filter.connect(this.fade(volume, time, at));
    src.start(at);
    src.stop(at + time);
  }

  /** A slide or a knock that always sounds, however often. */
  private bend(points: [at: number, hz: number][], volume: number, type: OscillatorType, delay = 0) {
    if (!this.ctx || !this.out || !volume) return;
    const now = this.ctx.currentTime + delay;
    const end = points[points.length - 1][0];
    const osc = this.ctx.createOscillator();
    osc.type = type;
    points.forEach(([at, hz], i) => { if (i) osc.frequency.linearRampToValueAtTime(hz, now + at); else osc.frequency.setValueAtTime(hz, now); });
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.setValueAtTime(volume, now + end * 0.6);
    gain.gain.linearRampToValueAtTime(0.0001, now + end);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + end + 0.02);
  }
  private tap(at: number, time: number, pitch: number, volume: number) {
    if (!this.ctx || !this.hiss || !volume) return;
    const now = this.ctx.currentTime + at;
    const src = this.ctx.createBufferSource();
    src.buffer = this.hiss;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = pitch;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + time);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + time);
  }

  /** What follows a joke. */
  /** Small noises the land makes. */
  private land(what: string, n: number) {
    switch (what) {
      case 'prize': return this.chord(n > 2 ? [659, 784, 988, 1319, 1568] : n > 1 ? [659, 880, 1175] : [659, 880], 0.06);
      case 'ignite': return this.noise(0.5, 0.4, 700);
      case 'steam': return this.noise(0.7, 0.35, 5200);
      case 'creak': this.tone(190, 120, 0.3, 0.2, 'sawtooth'); return this.tone(110, 160, 0.3, 0.15, 'sawtooth', 0.25);
      case 'bonk': return this.tone(300, 110, 0.14, 0.5, 'triangle');
      case 'thud': return this.tone(110, 46, 0.2, 0.5, 'sine');
      case 'kicked': return this.tone(180, 520, 0.18, 0.35, 'triangle');
      case 'freeze': case 'stone': return this.chord([1760, 2349, 2093], 0.03);
      case 'crack': case 'melt': return this.noise(0.16, what === 'melt' ? 0.06 : 0.4, 2600);
      case 'clam': return this.chord([587, 784, 1175], 0.05);
      case 'scrape': return this.noise(0.08, 0.2, 1500);
      case 'trouble': return this.chord([196, 185, 175], 0.09);
      case 'bit': return this.chord([[784], [988], [1175]][n] ?? [784], 0.05);
      case 'lit': return this.chord([880, 1319, 1760], 0.05);
      case 'spit': return this.tone(90, 420, 0.25, 0.4, 'square');
      case 'chew': return this.tone(240, 60, 0.2, 0.35, 'square');
      case 'pop': return this.tone(500 + n * 45, 900 + n * 60, 0.07, 0.3, 'square');
      case 'miss': return this.tone(300, 180, 0.25, 0.3, 'triangle');
      default: return;
    }
  }

  sting(kind: Sting, v: number) {
    const q = v * 0.22;
    switch (kind) {
      case 'rimshot': this.tap(0, 0.09, 420, v * 0.7); this.bend([[0, 190], [0.08, 110]], q, 'sine'); this.tap(0.14, 0.09, 420, v * 0.7); this.bend([[0, 150], [0.08, 90]], q, 'sine', 0.14); this.tap(0.34, 0.4, 7000, v * 0.6); return;
      case 'boing': return this.bend([[0, 180], [0.06, 420], [0.14, 220], [0.22, 380], [0.3, 240], [0.38, 330], [0.5, 270]], q, 'triangle');
      case 'trombone': [311, 294, 277].forEach((hz, i) => this.bend([[0, hz], [0.24, hz]], q * 0.6, 'sawtooth', i * 0.28)); return this.bend([[0, 262], [0.2, 250], [0.3, 262], [0.42, 244], [0.55, 255], [0.8, 196]], q * 0.6, 'sawtooth', 0.84);
      case 'whistle': return this.bend([[0, 600], [0.35, 1900], [0.42, 1900], [0.8, 420]], q * 0.6, 'sine');
      case 'gong': this.bend([[0, 98], [1.1, 92]], q * 1.2, 'triangle'); this.bend([[0, 263], [0.9, 250]], q * 0.5, 'sine'); return this.tap(0, 0.7, 900, v * 0.4);
      case 'honk': this.bend([[0, 233], [0.13, 220]], q * 0.7, 'square'); return this.bend([[0, 185], [0.24, 174]], q * 0.7, 'square', 0.17);
      case 'pop': this.bend([[0, 300], [0.05, 1200]], q, 'sine'); return this.bend([[0, 260], [0.05, 900]], q, 'sine', 0.12);
      case 'squeak': this.bend([[0, 900], [0.08, 1500]], q * 0.6, 'triangle'); return this.bend([[0, 1500], [0.1, 800]], q * 0.6, 'triangle', 0.11);
      case 'bell': this.bend([[0, 1568], [0.5, 1566]], q * 0.7, 'sine'); return this.bend([[0, 2093], [0.7, 2090]], q * 0.7, 'sine', 0.13);
      case 'drip': this.bend([[0, 500], [0.06, 1400]], q, 'sine'); this.bend([[0, 420], [0.06, 1100]], q, 'sine', 0.2); return this.bend([[0, 620], [0.06, 1700]], q * 0.8, 'sine', 0.34);
      case 'cuckoo': this.bend([[0, 784], [0.16, 784]], q * 0.8, 'triangle'); return this.bend([[0, 622], [0.24, 622]], q * 0.8, 'triangle', 0.22);
      case 'twang': return this.bend([[0, 120], [0.04, 160], [0.08, 108], [0.13, 150], [0.19, 112], [0.27, 138], [0.4, 120]], q, 'sawtooth');
    }
  }

  /** One sound for every sign, with a tune like the six tones of Cantonese. Says how long it takes. */
  babble(p: Phrase, tone: Tone, volume: number): number {
    const signs = [...p.text].filter((c) => /[\p{L}\p{N}]/u.test(c));
    const each = 0.115 / p.rate;
    if (!this.ctx) return signs.length * each;
    const base = (tone.male ? 150 : 205) * p.pitch;
    signs.forEach((c, i) => {
      const n = c.codePointAt(0)!;
      const [from, to] = TONES[n % 6];
      const at = this.ctx!.currentTime + i * each;
      const osc = this.ctx!.createOscillator();
      osc.type = tone.male ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(base * from, at);
      osc.frequency.linearRampToValueAtTime(base * to * (i === signs.length - 1 ? 0.9 : 1), at + each * 0.85);
      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.linearRampToValueAtTime(volume * 0.5, at + 0.012);
      gain.gain.linearRampToValueAtTime(0.0001, at + each * 0.92);
      // Two hollows of the mouth make a vowel.
      for (const hz of VOWELS[(n >> 3) % VOWELS.length]) {
        const mouth = this.ctx!.createBiquadFilter();
        mouth.type = 'bandpass';
        mouth.frequency.value = hz * (tone.male ? 1 : 1.17);
        mouth.Q.value = 7;
        osc.connect(mouth);
        mouth.connect(gain);
      }
      gain.connect(this.ctx!.destination);
      osc.start(at);
      osc.stop(at + each);
    });
    return signs.length * each;
  }

  /** Every art has its own little run of notes: which ones comes from its place in its school. */
  private art(id: ArtId) {
    const a = ART[id];
    const { base, wave } = SCALES[a.kind];
    const many = a.grand ? 6 : 3;
    for (let n = 0; n < many; n++) {
      const note = base * 2 ** (STEPS[(n * (a.from + 1) + a.from) % STEPS.length] / 12);
      setTimeout(() => this.tone(note, note * (a.grand ? 1.3 : 1.05), a.grand ? 0.3 : 0.16, 0.2, wave), n * (a.grand ? 85 : 50));
    }
    this.noise(a.grand ? 0.7 : 0.2, a.grand ? 0.4 : 0.2, a.grand ? 240 : 900);
    if (a.grand) this.tone(140, 30, 0.9, 0.7, 'sine');
  }

  private chord(notes: number[], gap: number) {
    notes.forEach((n, i) => {
      this.lastPlayed.delete(`${n}triangle`);
      this.tone(n, n * 1.001, 0.24, 0.3, 'triangle', i * gap);
    });
  }

  private fade(volume: number, time: number, at: number): GainNode {
    const gain = this.ctx!.createGain();
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + time);
    gain.connect(this.out!);
    return gain;
  }
}
