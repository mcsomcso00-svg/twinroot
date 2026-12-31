// A simple player used by the tests: fights the nearest enemy, steps out of red warnings, revives its partner.
import { PLAYER } from '../src/data/tuning';
import { WEAPONS } from '../src/data/weapons';
import { OpenWorld } from '../src/sim/openworld';
import { itemScore, slotOf } from '../src/sim/gear';
import { idleCommand, type Command, type SkillId } from '../src/sim/types';
import { inGap, type World } from '../src/sim/world';
import { SKILLS } from '../src/data/skills';

export function botCommand(w: World, id: 0 | 1, reaction = 0.3): Command {
  const c = idleCommand();
  const p = w.players[id];
  if (!p.active || p.downed) return c;
  const go = (angle: number) => { c.mx = Math.cos(angle); c.my = Math.sin(angle); };

  if (p.hp < w.maxHp(p) * 0.45) c.potion = true;

  // Waves and beams along the ground are jumped just before they arrive, unless an opening passes by.
  for (const o of w.rings) {
    const gap = Math.hypot(p.x - o.x, p.y - o.y) - o.r;
    if (o.wait > 0 || inGap(o, Math.atan2(p.y - o.y, p.x - o.x), -0.08)) continue;
    if (o.r / o.speed > reaction * 0.5 && gap > 0 && gap < o.speed * 0.26 && !o.hits.includes(id)) c.jump = true;
  }
  for (const o of w.beams) {
    if (o.t < o.warn - 0.1) continue;
    const angle = Math.atan2(p.y - o.y, p.x - o.x);
    const far = Math.max(20, Math.hypot(p.x - o.x, p.y - o.y));
    const left = (((angle - o.angle) * Math.sign(o.spin)) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    if (left / Math.abs(o.spin) < 0.16 + 8 / far) c.jump = true;
  }
  for (const f of w.fields) {
    if (Math.hypot(p.x - f.x, p.y - f.y) < f.r + 4) { go(Math.atan2(p.y - f.y, p.x - f.x)); return c; }
  }
  if (w instanceof OpenWorld) {
    for (const t of w.land.traps) {
      if (Math.hypot(p.x - t.x, p.y - t.y) < 26 && w.trapState(t) !== 'rest') c.jump = w.trapState(t) === 'on';
    }
  }

  // A strike on everything: into the light, or behind something.
  for (const z of w.zones) {
    if (z.shape !== 'all' || z.t < reaction) continue;
    const spots = z.cover
      ? w.blocks.map((b) => { const a = Math.atan2(b.y - z.y, b.x - z.x); return { x: b.x + Math.cos(a) * (b.r + 12), y: b.y + Math.sin(a) * (b.r + 12), r: 7 }; })
      : z.safe ?? [];
    if (!spots.length) continue;
    const s = spots.reduce((a, b) => (Math.hypot(a.x - p.x, a.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y) ? a : b));
    const gap = Math.hypot(s.x - p.x, s.y - p.y);
    if (gap > s.r * 0.6) { go(around(w, p, Math.atan2(s.y - p.y, s.x - p.x))); return c; }
    c.attack = true;
    return c;
  }
  for (const m of w.mines) if (m.t > reaction && Math.hypot(p.x - m.x, p.y - m.y) < m.r + 12) { go(Math.atan2(p.y - m.y, p.x - m.x)); return c; }

  for (const z of w.zones) {
    if (z.t < reaction) continue;
    const gap = Math.hypot(p.x - z.x, p.y - z.y);
    const away = Math.atan2(p.y - z.y, p.x - z.x);
    if (z.shape === 'circle' && gap < z.r + 6) {
      go(gap < 1 ? p.facing + Math.PI : away);
      c.dodge = z.dur - z.t < 0.2 || (z.r > 80 && gap > z.r - 75);
      return c;
    }
    if (z.shape === 'line' && gap < z.len && (z.r > 7 || z.dur - z.t < 0.3)) {
      const off = Math.sin(away - z.angle) * gap;
      if (Math.cos(away - z.angle) > 0 && Math.abs(off) < z.r + 7) {
        go(z.angle + (off >= 0 ? Math.PI / 2 : -Math.PI / 2));
        return c;
      }
    }
  }

  const mate = w.players[id === 0 ? 1 : 0];
  if (mate.active && mate.downed) {
    const gap = Math.hypot(mate.x - p.x, mate.y - p.y);
    if (gap > PLAYER.revive.range - 6) go(Math.atan2(mate.y - p.y, mate.x - p.x));
    else c.interact = true;
    return c;
  }

  // Step aside for shots that are about to land.
  for (const s of w.shots) {
    if (s.owner !== -1) continue;
    const dx = p.x - s.x, dy = p.y - s.y;
    const speed = Math.hypot(s.vx, s.vy);
    const ahead = (dx * s.vx + dy * s.vy) / speed;
    const side = (dy * s.vx - dx * s.vy) / speed;
    if (ahead < 0 || ahead > speed * (0.75 - reaction * 0.8) || Math.abs(side) > 13) continue;
    const dir = Math.atan2(s.vy, s.vx);
    go(dir + (side >= 0 ? Math.PI / 2 : -Math.PI / 2));
    c.dodge = ahead < 16 && p.stamina > 50;
    return c;
  }

  // Nobody fights what is on the other side of a wall.
  const targets = w.enemies.filter((e) => e.state !== 'spawn' && e.awake && !e.hidden && (e.boss || Math.hypot(e.x - p.x, e.y - p.y) < 45 || w.sees(p, e)));
  if (!targets.length) return c;
  // What protects or feeds a boss comes first, and nobody hits what cannot be hurt.
  const first = targets.filter((t) => t.kind === 'totem' || t.kind === 'egg');
  const open = targets.filter((t) => t.guard <= 0.05);
  const e = first.length ? nearest(first, p) : open.length ? nearest(open.filter((t) => t.kind !== 'thief' || t.task >= 0).concat(open).slice(0, open.length), p) : targets.concat(targets).slice(0, targets.length).reduce((a, b) => (Math.hypot(a.x - p.x, a.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y) ? a : b));
  const gap = Math.hypot(e.x - p.x, e.y - p.y);
  const toward = Math.atan2(e.y - p.y, e.x - p.x);
  c.aim = toward;
  const { main, off } = p.hero.gear;
  // The first bot likes to fight up close, the second from afar.
  const wanted = id === 1 ? 'shoot' : 'melee';
  const other = p.hand ? main : off;
  if (WEAPONS[p.weapon].type !== wanted && WEAPONS[other.kind!].type === wanted) c.swap = true;
  const stats = WEAPONS[p.weapon];
  const hurt = p.hp < w.maxHp(p) * 0.65;
  const near = targets.filter((t) => Math.hypot(t.x - p.x, t.y - p.y) < 130).length;
  const wants = (skill: SkillId | null) => {
    if (!skill) return false;
    if (skill === 'flower' || skill === 'shield' || skill === 'stone') return hurt;
    if (skill === 'whirl' || skill === 'nova' || skill === 'quake') return gap < 45 && (near > 1 || e.size > 1 || !!e.boss);
    if (skill === 'blink' || skill === 'wind') return false;
    return gap < 170 && (near > 2 || e.size > 1 || !!e.boss || p.mana > w.maxMana(p) * 0.8);
  };
  [c.skill, c.skill2, c.skill3] = p.hero.actives.map(wants);
  c.ult = gap < 150 && (!!e.boss || e.size > 1 || near > 4);
  if (stats.type === 'shoot') {
    c.attack = gap < 270;
    if (gap < 80) go(toward + Math.PI);
    else if (gap > 190) go(toward);
  } else {
    if (gap > stats.range * 0.65 + w.radius(e)) go(around(w, p, toward));
    c.attack = gap < stats.range * 0.95 + w.radius(e) && p.stamina > 22 + stats.cost;
  }
  return c;
}

type Spot = { x: number; y: number };
const nearest = <T extends Spot>(list: T[], p: Spot) => list.reduce((a, b) => (Math.hypot(a.x - p.x, a.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y) ? a : b));
/** Walks past obstacles instead of into them. */
function around(w: World, p: Spot, dir: number) {
  const b = w.blockBetween(p, { x: p.x + Math.cos(dir) * 34, y: p.y + Math.sin(dir) * 34 });
  if (!b) return dir;
  const side = Math.sin(Math.atan2(b.y - p.y, b.x - p.x) - dir) > 0 ? -1 : 1;
  return dir + side * 1.2;
}

const PATHS = [
  'b1 b1 b1 b2 b3 b3 r1 b5 r1 b4 b4 r4 r4 g2 b10 b10 b12 b14 r4 b9 b9 b9 r3 r2 b8 b11 b6 g3 g4 g6 g7 t2 r5',
  's1 s1 s1 s2 s3 s3 r1 s5 s8 s8 r1 s7 s4 r3 r2 s9 s9 s10 s12 s6 s11 t2 r5 m1 m1 m2 m3 m5 s13 g2 r4 r4',
].map((s) => s.split(' '));

/** Spends points and wears better things, the way a sensible player would. */
export function manage(w: World, id: 0 | 1) {
  const p = w.players[id];
  while (w.points(p) > 0) {
    const spent = { ...p.hero.skills };
    const next = PATHS[id].find((s) => (spent[s] = (spent[s] ?? 0) - 1) < 0);
    // After the favourites, whatever comes next in the tree.
    if (next && w.learn(id, next)) continue;
    if (!SKILLS.some((s) => w.learn(id, s.id))) break;
  }
  const { gear } = p.hero;
  for (const item of [...p.hero.bag]) {
    const slot = slotOf(item);
    if (slot === 'weapon') {
      if (item.kind === w.held(p).kind && itemScore(item) > itemScore(w.held(p))) w.equip(id, item.id);
    } else if (!gear[slot] || itemScore(item) > itemScore(gear[slot]!)) w.equip(id, item.id);
  }
  while (p.hero.bag.length > 12) w.salvage(id, p.hero.bag[0].id);
  w.upgrade(id, w.held(p).id);
}
