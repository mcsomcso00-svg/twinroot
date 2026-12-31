// The hidden quest of a land: three places, something odd to do at each, a keeper, and a weapon with a name.
import { hypot } from './exact';
import { DAY } from '../data/land';
import { ACT, GUARD, legendOf, SECRETS, type Act } from '../data/secrets';
import { STEP } from '../data/tuning';
import { legendItem } from './gear';
import type { OpenWorld } from './openworld';
import type { Enemy, Player } from './types';

type Point = { x: number; y: number };
const dist = (a: Point, b: Point) => hypot(a.x - b.x, a.y - b.y);

export interface SecretState {
  /** 0 to 2: which place is next. 3: the keeper waits. 4: over. */
  stage: number;
  /** Somebody has told the players about it. */
  heard: boolean;
  t: number; n: number;
  /** What players did a moment ago, to notice when they start something. */
  was: [boolean, boolean];
  guard: number;
}
/** What is kept in a save: twice the stage, plus one once it is known. */
export const freshSecret = (kept: number): SecretState => ({ stage: Math.min(4, kept >> 1), heard: kept % 2 === 1, t: 0, n: 0, was: [false, false], guard: -1 });
export const keepSecret = (s: SecretState) => s.stage * 2 + (s.heard ? 1 : 0);

export const isNight = (time: number) => { const t = (time % DAY) / DAY; return t > 0.66 && t < 0.97; };
/** Where it goes on, or null when there is nothing left to find. */
export const nookOf = (w: OpenWorld): Point | null => (w.secret.stage > 3 ? null : w.land.nooks[Math.min(2, w.secret.stage)] ?? null);
export const actOf = (w: OpenWorld): Act | null => (w.secret.stage > 2 ? null : SECRETS[w.landIndex].acts[w.secret.stage]);

/** Somebody gives the present hint. */
export function hintOf(w: OpenWorld): string | null {
  const s = w.secret;
  if (s.stage > 3 || !w.land.nooks.length) return null;
  s.heard = true;
  return s.stage === 3 ? '聽說那個地方有東西在等你，小心點' : SECRETS[w.landIndex].hints[s.stage];
}

function further(w: OpenWorld, at: Point) {
  const s = w.secret;
  const plan = SECRETS[w.landIndex];
  s.stage++;
  s.t = s.n = 0;
  s.heard = true;
  w.shower(at.x, at.y, 1, 2, 5);
  w.events.push({ type: 'secret', stage: s.stage, x: at.x, y: at.y, name: s.stage < 3 ? `隱藏任務 ${s.stage} / 3` : plan.guard.name, text: s.stage < 3 ? plan.hints[s.stage] : '有東西從地底站了起來' });
}

/** The interact key at a place that wants a gift. */
export function offer(w: OpenWorld, p: Player) {
  if (p.hero.essence < ACT.offer) { w.events.push({ type: 'feature', kind: 'dig', x: p.x, y: p.y, player: p.id, text: `這裡想要 ${ACT.offer} 點精華` }); return; }
  p.hero.essence -= ACT.offer;
  further(w, nookOf(w)!);
}

export function stepSecret(w: OpenWorld, here: Player[]) {
  const s = w.secret;
  const at = nookOf(w);
  if (!at) return;
  if (s.stage === 3) {
    if (w.enemies.some((e) => e.keeper) || !here.some((p) => !p.downed && dist(p, at) < 170)) return;
    const { guard } = SECRETS[w.landIndex];
    const e = w.settleEnemy(guard.kind, at.x, at.y - 20, w.regionLevel(at) + GUARD.levels);
    w.crownEnemy(e, guard.name, GUARD.size, GUARD.hp, GUARD.damage);
    e.keeper = true;
    e.awake = true;
    w.events.push({ type: 'slam', x: at.x, y: at.y, r: 80 });
    return;
  }
  const act = actOf(w);
  const near = here.filter((p) => !p.downed && dist(p, at) < ACT.r);
  if (!near.length) { s.t = Math.max(0, s.t - STEP); return; }
  if (act === 'still' || act === 'night') {
    if (act === 'night' && !isNight(w.time)) return;
    s.t = near.some((p) => !p.moving && p.air === 0 && p.dodge === 0 && p.swing === 0) ? s.t + STEP : 0;
    if (s.t >= ACT.still) further(w, at);
    return;
  }
  if (act === 'offer') return;
  for (const p of near) {
    const doing = act === 'jump' ? p.air > 0 : p.dodge > 0;
    if (doing && !s.was[p.id]) { s.n++; w.events.push({ type: 'plate', x: at.x, y: at.y }); }
    s.was[p.id] = doing;
  }
  if (s.n >= (act === 'jump' ? ACT.jumps : ACT.rolls)) further(w, at);
}

/** Returns whether it was the keeper. */
export function secretKilled(w: OpenWorld, e: Enemy): boolean {
  if (!e.keeper) return false;
  const s = w.secret;
  if (s.stage !== 3) return true;
  s.stage = 4;
  const id = legendOf(w.landIndex, w.cycle);
  for (const p of w.players) {
    if (!p.active) continue;
    w.dropItem(p.id, e.x + (p.id ? 14 : -14), e.y + 8, legendItem(w.random, id, Math.max(p.level, e.level - GUARD.levels)));
    w.feat(p, 'secret');
  }
  w.shower(e.x, e.y, 3, 3, 16);
  w.events.push({ type: 'secret', stage: 4, x: e.x, y: e.y, name: SECRETS[w.landIndex].name, text: '隱藏任務完成，傳說武器到手' });
  return true;
}
