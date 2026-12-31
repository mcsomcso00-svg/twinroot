// What a boss can do the whole time, next to its moves.
import { atan2, cos, hypot } from './exact';
import { BOSS_GIFTS, GIFT, type GiftId } from '../data/trials';
import { STEP } from '../data/tuning';
import type { Enemy, Player } from './types';
import type { World } from './world';

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => hypot(a.x - b.x, a.y - b.y);
/** Only the real boss has them, not its copies. */
export const hasGift = (e: Enemy, id: GiftId) => !!e.boss && !e.role && BOSS_GIFTS[e.boss].includes(id);
/** Whether it is covered in spikes right now. */
export const spiky = (w: World, e: Enemy) => hasGift(e, 'thorns') && w.phaseT % GIFT.thorns.every > GIFT.thorns.every - GIFT.thorns.dur;

export function stepGifts(w: World) {
  for (const e of w.lords) {
    e.calm += STEP;
    const beat = (every: number) => Math.floor(w.phaseT / every) !== Math.floor((w.phaseT - STEP) / every);
    if (hasGift(e, 'mend') && e.calm > GIFT.mend.wait && e.guard === 0 && beat(1)) w.mend(e, Math.min(e.maxHp * GIFT.mend.share, w.room(e)));
    if (hasGift(e, 'fury') && beat(GIFT.fury.every) && w.phaseT > 1 && e.heat < GIFT.fury.most) {
      e.heat += GIFT.fury.more;
      w.events.push({ type: 'cast', x: e.x, y: e.y, enemy: e.id, name: '越打越火大', colour: 0xff6a4a, boss: true });
    }
    if (!hasGift(e, 'burn') || !beat(GIFT.burn.every)) continue;
    for (const p of w.players) {
      const near = p.active && !p.downed && !e.hidden && dist(p, e) < GIFT.aura + w.radius(e) * 0.5;
      w.scorch[p.id] = near ? w.scorch[p.id] + GIFT.burn.every : 0;
      if (near && w.scorch[p.id] > GIFT.burn.wait) w.drain(p, w.maxHp(p) * GIFT.burn.share);
    }
  }
}

/** How much of a hit gets through, depending on where it comes from. */
export function giftShare(e: Enemy, by: Player): number {
  let share = 1;
  const gap = dist(e, by);
  if (hasGift(e, 'front')) share *= GIFT.front[cos(atan2(by.y - e.y, by.x - e.x) - e.dir) > 0.1 ? 0 : 1];
  if (hasGift(e, 'far') && gap > GIFT.far.from) share *= GIFT.far.share;
  if (hasGift(e, 'near') && gap < GIFT.near.to) share *= GIFT.near.share;
  return share;
}

/** What comes back when a boss full of spikes is hit. */
export function prick(w: World, e: Enemy, by: Player) {
  if (!spiky(w, e) || by.pricked > 0) return;
  by.pricked = GIFT.thorns.again;
  w.drain(by, w.maxHp(by) * GIFT.thorns.share);
}

/** What a boss gains when it has hurt somebody. */
export function bitten(w: World, p: Player) {
  for (const e of w.lords) {
    if (hasGift(e, 'leech')) w.mend(e, Math.min(e.maxHp * GIFT.leech, w.room(e)));
    if (hasGift(e, 'thief')) { p.mana = Math.max(0, p.mana - w.maxMana(p) * GIFT.thief.mana); p.stamina = Math.max(0, p.stamina - GIFT.thief.stamina); }
  }
}

/** Cold around a boss makes people slow. */
export const chilled = (w: World, p: Player) => w.phase === 'fight' && w.lords.some((e) => hasGift(e, 'cold') && !e.hidden && dist(e, p) < GIFT.aura + 30);
