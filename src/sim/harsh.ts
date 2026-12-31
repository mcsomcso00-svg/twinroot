// Ground of a boss arena that drains whoever stands on it. It follows a fixed beat, so it can be learned.
import { atan2, cos, hypot, sin, sq } from './exact';
import { GROUND, HARSH, type Harsh } from '../data/trials';
import { STEP } from '../data/tuning';
import type { World } from './world';

export type Heat = 'cool' | 'warn' | 'hot';
const TAU = Math.PI * 2;

/** The ground of the present fight, or null when nothing is wrong with it. */
export function harshOf(w: World): Harsh | null {
  if (w.phase !== 'fight' || w.seal?.kind === 'freeze') return null;
  const boss = w.lords[0];
  if (!boss?.boss || boss.state === 'spawn') return null;
  const h = HARSH[boss.boss];
  return boss.stage >= h.from ? h : null;
}

/** Where the ground is in its beat: which turn it is, and what the marked cells do. */
export function heatNow(w: World): { turn: number; heat: Heat; k: number } {
  const t = w.phaseT % GROUND.cycle;
  const turn = Math.floor(w.phaseT / GROUND.cycle);
  const rest = GROUND.cycle - GROUND.warn - GROUND.hot;
  if (t < rest) return { turn, heat: 'cool', k: 0 };
  if (t < rest + GROUND.warn) return { turn, heat: 'warn', k: (t - rest) / GROUND.warn };
  return { turn, heat: 'hot', k: (t - rest - GROUND.warn) / GROUND.hot };
}

/** Whether a cell takes part in this turn. The place is given from the middle of the ring. */
export function marked(kind: Harsh['kind'], turn: number, x: number, y: number, r: number): boolean {
  const far = hypot(x, y);
  switch (kind) {
    case 'check': return (Math.floor(x / GROUND.cell) + Math.floor(y / GROUND.cell) + turn) % 2 === 0;
    case 'lanes': return (Math.floor((turn % 2 ? x : y) / GROUND.cell) + (turn >> 1)) % 2 === 0;
    case 'edge': return turn % 3 === 2 ? far < r * 0.45 : far > r * 0.62;
    case 'core': return turn % 3 === 2 ? far > r * 0.72 : far < r * 0.42;
    case 'sector': {
      const a = ((atan2(y, x) + turn * 0.9) % TAU + TAU) % TAU;
      return far > 26 && a % (TAU / 3) < TAU / 6;
    }
    case 'isles': {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU + turn * 1.1;
        if (sq(x - cos(a) * r * 0.55) + sq(y - sin(a) * r * 0.55) < sq(58)) return false;
      }
      return far > 44;
    }
  }
}

/** The middle of the cell a place belongs to, so that what is drawn is what hurts. */
export const cellOf = (v: number) => (Math.floor(v / GROUND.cell) + 0.5) * GROUND.cell;

export function heatAt(w: World, x: number, y: number): Heat {
  const h = harshOf(w);
  if (!h) return 'cool';
  const { turn, heat } = heatNow(w);
  if (heat === 'cool') return 'cool';
  const f = w.field;
  return marked(h.kind, turn, cellOf(x - f.x), cellOf(y - f.y), f.r) ? heat : 'cool';
}

export function stepHarsh(w: World) {
  if (Math.floor(w.phaseT / GROUND.beat) === Math.floor((w.phaseT - STEP) / GROUND.beat)) return;
  for (const p of w.players) {
    if (p.active && !p.downed && p.air === 0 && heatAt(w, p.x, p.y) === 'hot') w.drain(p, w.maxHp(p) * GROUND.share);
  }
}
