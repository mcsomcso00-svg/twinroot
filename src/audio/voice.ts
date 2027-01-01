// Reads out what the bubbles say, in Cantonese where the device can, and in cheerful nonsense where it cannot.
import type { GameEvent, BossId, EnemyKind } from '../sim/types';
import { SKIN_IDS, type SkinId } from '../data/joy';
import { ENEMIES } from '../data/tuning';
import type { World } from '../sim/world';

/** What follows a joke. */
export type Sting = 'rimshot' | 'boing' | 'trombone' | 'whistle' | 'gong' | 'honk' | 'pop' | 'squeak' | 'bell' | 'drip' | 'cuckoo' | 'twang';
export const STINGS: Sting[] = ['rimshot', 'boing', 'trombone', 'whistle', 'gong', 'honk', 'pop', 'squeak', 'bell', 'drip', 'cuckoo', 'twang'];
/** How somebody speaks: 1 is an ordinary pitch and an ordinary pace. `sway` is how far the melody goes up and down. */
export interface Tone { male: boolean; pitch: number; rate: number; sway: number; sting: Sting }
const t = (male: boolean, pitch: number, rate: number, sway: number, sting: Sting): Tone => ({ male, pitch, rate, sway, sting });

export const BOSS_TONES: Record<BossId, Tone> = {
  mire: t(true, 0.5, 0.8, 0.14, 'drip'), bloom: t(false, 1.5, 0.94, 0.3, 'squeak'), stump: t(true, 0.42, 0.66, 0.06, 'gong'), crown: t(true, 0.82, 0.78, 0.2, 'trombone'),
  worm: t(true, 0.62, 1.42, 0.16, 'whistle'), sun: t(true, 1.06, 1.18, 0.3, 'bell'), moon: t(false, 0.86, 0.74, 0.16, 'twang'), forge: t(true, 0.58, 1.1, 0.22, 'gong'),
  nameless: t(true, 0.34, 0.9, 0.04, 'pop'), spider: t(false, 1.18, 1.3, 0.24, 'twang'), kraken: t(true, 0.7, 0.96, 0.34, 'drip'), hare: t(false, 1.82, 1.36, 0.28, 'boing'),
  tick: t(true, 0.92, 1, 0.02, 'cuckoo'), neon: t(false, 1.34, 1.08, 0.4, 'rimshot'), red: t(true, 0.76, 1.52, 0.36, 'rimshot'), green: t(true, 1.14, 1.24, 0.26, 'bell'),
  azure: t(true, 0.66, 0.86, 0.38, 'whistle'), tiger: t(true, 0.54, 1.34, 0.18, 'gong'), scarlet: t(false, 1.24, 0.98, 0.44, 'bell'), deep: t(true, 0.38, 0.56, 0.24, 'drip'),
  qilin: t(false, 1.42, 0.7, 0.34, 'twang'), rover: t(true, 1.22, 1.58, 0.3, 'honk'),
  white: t(false, 1.02, 0.62, 0.02, 'pop'), triad: t(true, 0.46, 1.2, 0.42, 'honk'),
};
/** An outfit changes the voice as well. Each of the two players keeps their own. */
const SKIN_TONES: Record<SkinId, [pitch: number, rate: number, sway: number, sting: Sting]> = {
  plain: [0, 1.06, 0.18, 'rimshot'], bunny: [0.34, 1.2, 0.26, 'boing'], bubble: [0.08, 0.98, 0.22, 'pop'], egg: [-0.06, 1.12, 0.3, 'bell'], shrimp: [0.24, 0.92, 0.28, 'squeak'], lion: [-0.16, 1.16, 0.36, 'gong'],
  neon: [-0.1, 1.28, 0.2, 'honk'], cake: [0.3, 1.02, 0.34, 'whistle'], flame: [0.42, 1.3, 0.24, 'twang'], peacock: [0.14, 0.86, 0.38, 'trombone'], moon: [0.18, 0.8, 0.16, 'cuckoo'], galaxy: [-0.2, 0.9, 0.12, 'drip'],
  steamer: [-0.12, 0.84, 0.32, 'pop'], shutter: [-0.24, 1.08, 0.14, 'gong'], lantern: [0.22, 1.1, 0.36, 'bell'], well: [-0.3, 0.74, 0.2, 'drip'], jade: [0.1, 0.78, 0.3, 'cuckoo'],
  hawker: [-0.04, 1.36, 0.42, 'honk'], weather: [0.04, 1.02, 0.12, 'whistle'], arcade: [0.38, 1.38, 0.32, 'twang'],
};
export const playerTone = (id: 0 | 1, skin: SkinId): Tone => { const [pitch, rate, sway, sting] = SKIN_TONES[skin]; return t(id === 0, (id ? 1.32 : 0.86) + pitch, rate + (id ? 0.03 : 0), sway, sting); };

/** The fractions of multiples of the golden ratio never meet, so no two of these ever sound the same. */
const spread = (i: number, k: number) => (i * k) % 1;
const numbered = (i: number): Tone => t(i % 2 === 0, (i % 2 ? 1.1 : 0.42) + spread(i + 1, 0.618034) * 0.72, 0.84 + spread(i + 1, 0.754878) * 0.66, 0.08 + spread(i + 1, 0.56984) * 0.3, STINGS[i % STINGS.length]);
const KINDS = Object.keys(ENEMIES) as EnemyKind[];
export const kindTone = (kind: EnemyKind) => numbered(Math.max(0, KINDS.indexOf(kind)));
const hash = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.codePointAt(0)!) >>> 0; return h; };
/** People in villages: by their name. */
export const folkTone = (name: string) => numbered(200 + (hash(name) % 5000));
const HAWKER_TONE = t(true, 0.98, 1.46, 0.44, 'bell');

export interface Phrase { text: string; pitch: number; rate: number; /** Seconds of silence before it. */ pause: number }
/** Cuts a line into pieces that go up and down. The last one is the point of the joke: it comes late, and slower. */
export function phrases(line: string, tone: Tone): Phrase[] {
  const clean = line.replace(/Boss/gi, '波士').replace(/[「」『』（）()]/g, '');
  const parts = (clean.match(/[^，。！？…、：；,!?]+[，。！？…、：；,!?]*/g) ?? []).filter((p) => /[\p{L}\p{N}]/u.test(p));
  const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
  return parts.map((text, i) => {
    const last = i === parts.length - 1 && parts.length > 1;
    const end = text.slice(-1);
    // Up, down, up: and whatever its mark asks for.
    let pitch = tone.pitch * (1 + tone.sway * (i % 2 ? -0.55 : 0.45));
    let rate = tone.rate * (i % 2 ? 0.96 : 1.05);
    if (/[？?]/.test(end)) { pitch *= 1 + tone.sway * 0.9; rate *= 0.95; }
    else if (/[！!]/.test(end)) { pitch *= 1 + tone.sway * 0.6; rate *= 1.14; }
    else if (/…/.test(text)) { pitch *= 1 - tone.sway * 0.7; rate *= 0.72; }
    if (last) { pitch *= hash(line) % 2 ? 1 + tone.sway * 0.8 : 1 - tone.sway * 0.8; rate *= 0.86; }
    return { text, pitch: clamp(pitch, 0.1, 2), rate: clamp(rate, 0.5, 2), pause: i === 0 ? 0 : last ? 0.3 : 0.07 };
  });
}

const WOMEN = /hiugaai|hiumaan|tracy|sin-?ji|google|female|曉佳|曉曼|善怡/i;
const MEN = /wanlung|danny|aasing|(^|\W)male|雲龍/i;
const cantonese = (v: SpeechSynthesisVoice) => /^yue|^zh[-_]hk|^zh[-_]hant[-_]hk/i.test(v.lang) || /cantonese|粵|粤|廣東/i.test(v.name);

/** How much it matters. A louder thing interrupts a quieter one. */
const [MUTTER, TALK, SHOW] = [1, 2, 3];
interface Line { text: string; tone: Tone; weight: number; joke: boolean }

export class Voice {
  private level = 0.8;
  private voices: SpeechSynthesisVoice[] = [];
  private now: Line | null = null;
  private next: Line | null = null;
  private turn = 0;
  private quiet = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private woken = false;
  private readonly synth = typeof speechSynthesis === 'undefined' ? null : speechSynthesis;
  /** Set from outside: how to make a noise, how to babble, and what makes the music step back. */
  sting: (kind: Sting, volume: number) => void = () => {};
  babble: (phrase: Phrase, tone: Tone, volume: number) => number = () => 0;
  hush: (on: boolean) => void = () => {};

  constructor() {
    const look = () => { this.voices = (this.synth?.getVoices() ?? []).filter(cantonese); };
    look();
    this.synth?.addEventListener?.('voiceschanged', look);
  }

  /** Whether this device knows Cantonese. */
  get real() { return this.voices.length > 0; }
  set volume(v: number) { this.level = v; if (!v) this.stop(); }

  /** Phones only let a page speak after a touch. */
  unlock() {
    if (this.woken || !this.synth) return;
    this.woken = true;
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    this.synth.speak(u);
  }

  stop() {
    this.turn++;
    clearTimeout(this.timer);
    if (this.now && this.real) this.synth?.cancel();
    if (this.now) this.hush(false);
    this.now = this.next = null;
  }

  hear(e: GameEvent, w: World) {
    if (e.type === 'feature' && e.kind === 'folk' && e.text) {
      const [, name, said] = /^(.*?)(?:壓低聲音)?：「(.*)」$/s.exec(e.text) ?? [];
      if (said) this.say({ text: said, tone: folkTone(name), weight: SHOW, joke: said.length < 34 });
      return;
    }
    if (e.type !== 'say') return;
    if (e.who <= -10) { const p = w.players[-10 - e.who]; return this.say({ text: e.text, tone: playerTone(p.id, p.hero.skin), weight: SHOW, joke: true }); }
    if (e.who === -2) return this.say({ text: e.text, tone: HAWKER_TONE, weight: TALK, joke: true });
    const foe = w.enemies.find((o) => o.id === e.who);
    if (foe?.boss) return this.say({ text: e.text, tone: BOSS_TONES[foe.boss], weight: TALK, joke: true });
    this.say({ text: e.text, tone: foe ? kindTone(foe.kind) : numbered(900 + (hash(e.text) % 400)), weight: MUTTER, joke: false });
  }

  /** For trying it out in the menu. */
  try(text: string, skin: SkinId = SKIN_IDS[0], id: 0 | 1 = 0) { this.stop(); this.say({ text, tone: playerTone(id, skin), weight: SHOW, joke: true }); }

  private say(line: Line) {
    if (!this.level || (typeof document !== 'undefined' && document.hidden)) return;
    if (this.now) {
      if (line.weight > this.now.weight) this.stop();
      else { if (line.weight > MUTTER) this.next = line; return; }
    } else if (line.weight === MUTTER && performance.now() < this.quiet) return;
    this.now = line;
    this.hush(true);
    this.speak(line, phrases(line.text, line.tone), ++this.turn);
  }

  private speak(line: Line, list: Phrase[], turn: number) {
    const p = list.shift();
    if (!p) return this.finish(line, turn);
    const loud = this.level * (line.weight === MUTTER ? 0.55 : 1);
    const go = () => {
      if (turn !== this.turn) return;
      let gone = false;
      const on = () => { if (gone || turn !== this.turn) return; gone = true; clearTimeout(this.timer); this.speak(line, list, turn); };
      if (this.real) {
        const u = new SpeechSynthesisUtterance(p.text);
        const own = this.voices.filter((v) => (line.tone.male ? MEN : WOMEN).test(v.name));
        // A device with only one voice still gives men and women: one is turned down, the other up.
        const v = own[0] ?? this.voices[0];
        u.voice = v;
        u.lang = v.lang;
        u.pitch = own.length ? Math.max(0.3, Math.min(2, line.tone.male ? p.pitch * 1.25 : p.pitch * 0.82)) : p.pitch;
        u.rate = p.rate;
        u.volume = loud;
        u.onend = on;
        u.onerror = on;
        this.synth!.speak(u);
        // Some browsers forget to say when they are done.
        this.timer = setTimeout(on, 1800 + (p.text.length * 420) / p.rate);
      } else this.timer = setTimeout(on, this.babble(p, line.tone, loud) * 1000);
    };
    if (p.pause) this.timer = setTimeout(go, p.pause * 1000);
    else go();
  }

  private finish(line: Line, turn: number) {
    if (turn !== this.turn) return;
    if (line.joke) this.sting(line.tone.sting, this.level);
    this.now = null;
    this.quiet = performance.now() + 2600;
    this.hush(false);
    const { next } = this;
    this.next = null;
    if (next) this.timer = setTimeout(() => this.say(next), line.joke ? 650 : 200);
  }
}
