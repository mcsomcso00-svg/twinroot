// What monsters with a special trait do on top of their normal way of fighting.
import { cos, hypot, sin } from './exact';
import { TRAIT, TRAIT_IDS, TRAITS, type TraitId } from '../data/traits';
import { ENEMIES, SMALL, STEP } from '../data/tuning';
import type { Enemy, EnemyKind, Player } from './types';
import type { Point } from './map';
import { hatch } from './small';
import type { World } from './world';

const TAU = Math.PI * 2;
const dist = (a: Point, b: Point) => hypot(a.x - b.x, a.y - b.y);

/** Monsters that keep to their own trick. */
const PLAIN: EnemyKind[] = ['thief', 'nest', 'furnace', 'puff', 'mimic', 'boss', 'egg', 'totem', 'arm'];
/** Traits that ask for something that walks and fights by itself. */
const HEAVY: TraitId[] = ['shell', 'healer', 'caller', 'warden', 'blink', 'storm', 'frost'];

/** Chooses traits for a monster and makes it tougher. */
export function bestow(w: World, e: Enemy, count: number) {
  if (PLAIN.includes(e.kind) || count < 1) return;
  const small = SMALL.includes(e.kind);
  const pool = TRAIT_IDS.filter((t) => !e.traits.includes(t) && !(small && HEAVY.includes(t)));
  for (let i = 0; i < count && pool.length; i++) grant(w, e, pool.splice(Math.floor(w.random() * pool.length), 1)[0]);
}

export function grant(w: World, e: Enemy, id: TraitId) {
  if (!e.traits.length) e.hp = e.maxHp = Math.round(e.maxHp * TRAIT.hp);
  e.traits.push(id);
  e.trick = 1.5 + w.random() * 3;
}

/** How likely an ordinary monster is to be special. */
export const traitChance = (level: number, lead: boolean) => (lead ? TRAIT.lead : 0) + Math.min(TRAIT.most, TRAIT.chance + TRAIT.each * level);

const call = (w: World, e: Enemy, id: TraitId) => w.events.push({ type: 'cast', x: e.x, y: e.y, enemy: e.id, name: TRAITS[id].cast, colour: TRAITS[id].colour, boss: false });

/** Runs once per step for every awake monster that has a trait. */
export function stepTraits(w: World, e: Enemy, p: Player) {
  if (e.traits.includes('rage') && !e.furious && e.hp < e.maxHp * 0.5) {
    e.furious = true;
    e.power *= 1.3;
    call(w, e, 'rage');
  }
  e.trick = Math.max(0, e.trick - STEP);
  if (e.trick > 0 || e.stun > 0 || e.state !== 'move' || dist(e, p) > TRAIT.sees) return;
  const ready = e.traits.filter((t) => TRAITS[t].every > 0);
  if (!ready.length) { e.trick = 1; return; }
  const id = ready[Math.floor(w.random() * ready.length)];
  // Two traits share one clock, so a named one does not do everything at once.
  e.trick = TRAITS[id].every * (0.85 + w.random() * 0.4);
  if (use(w, e, p, id) && id !== 'venom') call(w, e, id);
}

function use(w: World, e: Enemy, p: Player, id: TraitId): boolean {
  const stats = ENEMIES[e.kind];
  const damage = (share: number) => Math.max(1, Math.round((9 + stats.damage * 0.4) * share * e.power));
  switch (id) {
    case 'shell': e.guard = 1.6; return true;
    case 'healer': {
      const hurt = w.enemies.filter((o) => o !== e && !o.boss && o.hp > 0 && o.hp < o.maxHp && dist(o, e) < 150);
      if (!hurt.length) { e.trick = 1; return false; }
      for (const o of hurt) {
        const back = Math.round(Math.min(o.maxHp * 0.14, o.maxHp - o.hp));
        o.hp += back;
        w.events.push({ type: 'mend', x: o.x, y: o.y, amount: back });
      }
      return true;
    }
    case 'blink': {
      const a = w.random() * TAU;
      const spot = { x: p.x + cos(a) * 58, y: p.y + sin(a) * 58 };
      w.contain(spot, w.radius(e));
      if (dist(spot, p) > 110 || !w.sees(p, spot)) return false;
      w.events.push({ type: 'charge', x: e.x, y: e.y });
      [e.x, e.y] = [e.px, e.py] = [spot.x, spot.y];
      // A moment to react before it bites.
      e.cool = Math.max(e.cool, 0.45);
      return true;
    }
    case 'flame': {
      const turn = w.random() * TAU;
      for (let i = 0; i < 9; i++) w.addShot(-1, e.x, e.y, turn + (i / 9) * TAU, 115, damage(0.8), 0, { life: 1.9, look: 'forge' });
      return true;
    }
    case 'frost':
      for (let i = 0; i < 3; i++) w.warnCircle(e, p.x + (i ? (w.random() - 0.5) * 110 : 0), p.y + (i ? (w.random() - 0.5) * 110 : 0), 22, 0.95 + i * 0.2, { sky: 'ice', boom: { damage: damage(1), push: 60 } });
      return true;
    case 'storm':
      for (let i = 0; i < 3; i++) w.warnCircle(e, p.x, p.y, 21, 0.8 + i * 0.45, { sky: 'bolt', follow: p.id, boom: { damage: damage(1.1), push: 80 } });
      return true;
    case 'venom': w.addField(e, 'slime', e.x, e.y, 15 * Math.min(1.5, e.size), 4.5, damage(0.5)); return true;
    case 'caller': {
      if (e.calls >= 2 || w.enemies.length > 80) return false;
      e.calls++;
      const kinds: EnemyKind[] = ['mite', 'bat', 'puff'];
      const kind = kinds[Math.floor(w.random() * kinds.length)];
      for (let i = 0; i < 2; i++) {
        const o = hatch(w, e, kind, w.random() * TAU, 30);
        o.kin = e.id;
      }
      return true;
    }
    default: return false;
  }
}

/** Share of a hit that gets through while a protector stands close by. */
export function guardedBy(w: World, e: Enemy): number {
  if (e.boss) return 1;
  return w.enemies.some((o) => o !== e && o.hp > 0 && o.traits.includes('warden') && dist(o, e) < TRAIT.warden.r) ? TRAIT.warden.share : 1;
}

/** Last tricks of a monster that has just been beaten. */
export function lastWords(w: World, e: Enemy) {
  if (e.traits.includes('volatile')) {
    w.zones.push({ owner: -1, shape: 'circle', x: e.x, y: e.y, r: 38 * Math.min(1.5, e.size), angle: 0, len: 0, t: 0, dur: 0.85, boom: { damage: Math.round((10 + ENEMIES[e.kind].damage * 0.7) * e.power), push: 180 } });
    call(w, e, 'volatile');
  }
  if (e.traits.includes('split')) {
    for (const side of [0, Math.PI]) {
      const o = hatch(w, e, e.kind, side + w.random(), 14);
      o.size = Math.max(0.7, e.size * 0.66);
      o.hp = o.maxHp = Math.max(1, Math.round(e.maxHp * 0.3));
      o.power = e.power * 0.75;
      o.kin = e.id;
    }
    call(w, e, 'split');
  }
}
