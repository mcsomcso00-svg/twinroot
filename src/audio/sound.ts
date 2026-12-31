// Short synthesised effects, so the prototype needs no sound files.
import { Music } from './music';
import type { GameEvent, SkillId } from '../sim/types';

/** A short tune for each skill: notes, and the pause between them. */
const TUNES: Record<SkillId, [number[], number]> = {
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
      case 'skill': return this.chord(...TUNES[e.skill]);
      case 'saved': return this.chord([262, 392, 784], 0.08);
      case 'loot': return this.chord([[523, 659], [587, 784], [659, 880, 1175], [523, 784, 1047, 1568], [392, 587, 784, 1175, 1568, 2093]][e.item.rarity], 0.07);
      case 'full': return this.tone(200, 150, 0.12, 0.2, 'square');
      case 'level': return this.chord([392, 523, 659, 784, 1047], 0.08);
      case 'down': return this.tone(330, 75, 0.7, 0.45, 'triangle');
      case 'revive': return this.chord([392, 523, 659], 0.09);
      case 'heal': return this.chord([523, 784], 0.07);
      case 'mana': return this.tone(700, 1050, 0.1, 0.13, 'sine');
      case 'essence': return this.tone(1250, 1700, 0.06, 0.08, 'sine');
      case 'dry': return this.tone(260, 200, 0.1, 0.18, 'triangle');
      case 'zap': this.tone(2400, 180, 0.12, 0.16, 'sawtooth'); return this.noise(0.12, 0.34, 3000);
      case 'ice': this.chord([1568, 2093, 1760], 0.025); return this.noise(0.25, 0.26, 4600);
      case 'guarded': return this.chord([784, 1175], 0.03);
      case 'task': return this.chord(e.done ? [262, 330, 392, 523, 659, 784] : [330, 392, 494, 659], 0.1);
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
