// What the sacred beasts do for whoever they come along with: each joins in with every ultimate.
import type { BeastId } from '../data/bosses';
import { PATRONS } from '../data/tales';
import { ULT, type Infusion } from '../data/ults';
import { type ArtHand, line, runPlan, type Script } from './arts';
import { angleTo, cos, dist, sin } from './exact';
import { wait } from './twists';
import type { Player } from './types';
import type { World } from './world';

const TAU = Math.PI * 2;
const MADE: Record<BeastId, Infusion> = { azure: 'storm', tiger: 'none', scarlet: 'fire', deep: 'water', qilin: 'spirit' };
const PLANS: Record<BeastId, (h: ArtHand) => Script> = {
  *azure(h) {
    const { p, w } = h;
    const dir = p.facing;
    const from = line(p, dir + Math.PI, 150);
    for (let i = 0; i < 9; i++) {
      const at = line(from, dir, i * 42);
      const e = h.foe(at, 90);
      h.bolt(e ? { x: e.x, y: e.y } : at, 42 * h.wide, 26);
      yield* wait(0.1);
    }
    for (const q of h.friends()) q.mana = Math.min(w.maxMana(q), q.mana + w.maxMana(q) * 0.25);
  },
  *tiger(h) {
    const { p, w } = h;
    for (let i = 0; i < 3; i++) {
      const e = h.foe(p, 260);
      const at = e ? { x: e.x, y: e.y } : line(p, p.facing + (i - 1) * 0.7, 80);
      const m = h.mark('cart', at.x, at.y - 160, 30, Math.PI / 2, 0xe8ecf4);
      yield* wait(0.28, (k) => { m.y = at.y - 160 * (1 - k * k); });
      h.drip(m);
      h.cut(at, i * 1.1 + 0.4, 60, 0xe8ecf4);
      h.slam(at, 70 * h.wide, 62);
      for (const o of h.foes(at, 70 * h.wide)) w.daze(o, 1.3);
    }
  },
  *scarlet(h) {
    const { p, w } = h;
    for (const q of w.players) {
      if (!q.active || dist(p, q) > 420) continue;
      if (q.downed) w.raiseUp(q); else w.heal(q, w.maxHp(q) * 0.2);
    }
    const up = Array.from({ length: 12 }, (_, i) => h.mark('lantern', p.x + cos((i / 12) * TAU) * 60, p.y + sin((i / 12) * TAU) * 50 - 8, 9, 0, 0xff5a3a));
    yield* wait(0.5, () => { for (const m of up) m.y -= 0.6; });
    for (const m of up) { const e = h.foe(m, 300); h.drip(m); h.shot(e ? angleTo(m, e) : angleTo(p, m), 300, 24, { kind: 'orb', life: 1.3, home: 8, burst: 30, burn: true }, m); yield* wait(0.03); }
  },
  *deep(h) {
    const { p, w } = h;
    for (const q of h.friends()) { q.shield = Math.max(q.shield, w.maxHp(q) * 0.35); q.shieldT = Math.max(q.shieldT, 9); }
    for (let i = 0; i < 3; i++) {
      const r = (80 + i * 46) * h.wide;
      w.events.push({ type: 'slam', x: p.x, y: p.y, r });
      for (const e of h.foes(p, r)) { h.hit(e, 34, p, true); e.wet = 6; h.shove(e, angleTo(p, e), 420); }
      yield* wait(0.34);
    }
  },
  *qilin(h) {
    const { p, w } = h;
    const c = { x: p.x, y: p.y };
    const marks = [];
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; marks.push(h.mark('pool', c.x + cos(a) * 96, c.y + sin(a) * 82, 13, 0, 0xffe08a)); yield* wait(0.05); }
    for (const m of marks) { h.drip(m); h.boom(m, 54 * h.wide, 34); w.events.push({ type: 'fall-in', x: m.x, y: m.y, r: 24, dur: 0.01, sky: 'star' }); yield* wait(0.03); }
    p.cools = {};
    p.rage = Math.min(ULT.full, p.rage + ULT.full * 0.3);
  },
};

/** The beast joins in, if somebody has chosen one. */
export function comeAlong(w: World, p: Player) {
  const { patron } = p.hero;
  if (!patron || !PATRONS[patron]) return;
  w.events.push({ type: 'patron', player: p.id, boss: patron, x: p.x, y: p.y });
  runPlan(w, p, [MADE[patron]], (h) => PLANS[patron](h));
}
