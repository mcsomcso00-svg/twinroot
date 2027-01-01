// A simple player used by the tests: fights the nearest enemy, steps out of red warnings, revives its partner.
import { keysOf } from '../src/sim/ways';
import { PLAYER } from '../src/data/tuning';
import { WEAPONS } from '../src/data/weapons';
import { OpenWorld } from '../src/sim/openworld';
import { itemScore, slotOf } from '../src/sim/gear';
import { idleCommand, type Command, type SkillId } from '../src/sim/types';
import { inGap, type World } from '../src/sim/world';
import { SKILLS } from '../src/data/skills';
import { heatAt } from '../src/sim/harsh';
import { lamp } from '../src/sim/seals';
import { spiky } from '../src/sim/gifts';

export function botCommand(w: World, id: 0 | 1, reaction = 0.3): Command {
  const c = think(w, id, reaction);
  // Whoever looks notices that every step goes the wrong way.
  if (w.mirror > 0 && reaction < 5) { c.mx = -c.mx; c.my = -c.my; }
  return c;
}

function think(w: World, id: 0 | 1, reaction: number): Command {
  const c = idleCommand();
  const p = w.players[id];
  if (!p.active || p.downed) return c;
  const go = (angle: number) => { c.mx = Math.cos(angle); c.my = Math.sin(angle); };

  if (p.hp < w.maxHp(p) * 0.45) c.potion = true;

  const seal = w.seal && w.seal.t > 0 && w.phase === 'fight' ? w.seal : null;
  // Nothing attacks during red and green light, so standing still is always right.
  if (seal?.kind === 'freeze') { if (lamp(seal) === 'green' && seal.beat < 1 && heatAt(w, p.x, p.y) !== 'cool') go(0); return c; }

  // Waves and beams along the ground are jumped just before they arrive, unless an opening passes by.
  for (const o of w.rings) {
    // Some come in from the edge.
    const speed = Math.abs(o.speed);
    const gap = (Math.hypot(p.x - o.x, p.y - o.y) - o.r) * Math.sign(o.speed);
    if (o.wait > 0 || inGap(o, Math.atan2(p.y - o.y, p.x - o.x), -0.08)) continue;
    if ((o.speed < 0 || o.r / speed > reaction * 0.5) && gap > 0 && gap < speed * 0.26 && !o.hits.includes(id)) c.jump = true;
  }
  for (const o of w.beams) {
    if (o.t < o.warn - 0.1) continue;
    const angle = Math.atan2(p.y - o.y, p.x - o.x);
    const far = Math.max(20, Math.hypot(p.x - o.x, p.y - o.y));
    const left = (((angle - o.angle) * Math.sign(o.spin)) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    // The hand of a clock stands still, and then jumps on by an hour.
    const hand = Math.abs(o.spin) < 0.001;
    if (hand && far < o.len && (left < 0.12 + 10 / far || left > Math.PI * 2 - 10 / far)) { go(o.angle - (Math.PI / 2) * Math.sign(o.spin)); c.jump = true; return c; }
    if (left / (hand ? 2.2 : Math.abs(o.spin)) < 0.16 + 8 / far) c.jump = true;
  }
  for (const f of w.fields) {
    if (Math.hypot(p.x - f.x, p.y - f.y) < f.r + 4) { go(Math.atan2(p.y - f.y, p.x - f.x)); return c; }
  }
  if (w instanceof OpenWorld) {
    for (const t of w.land.traps) {
      if (Math.hypot(p.x - t.x, p.y - t.y) < 26 && w.trapState(t) !== 'rest') c.jump = w.trapState(t) === 'on';
    }
  }

  // Tied to something: run until it tears.
  const rope = reaction < 5 && w.ropes.find((o) => (o.who === id || o.to === id) && o.t > reaction);
  if (rope) {
    const from = rope.to === undefined ? rope : w.players[rope.who === id ? rope.to : rope.who];
    let dir = Math.atan2(p.y - from.y, p.x - from.x);
    // Not against the edge of the ring.
    const f = w.field;
    if (rope.to === undefined && Math.hypot(rope.x - f.x, rope.y - f.y) > f.r - rope.need) dir = Math.atan2(f.y - rope.y, f.x - rope.x);
    go(around(w, p, dir));
    return c;
  }
  // A table of squares: onto the closest one that stays dark.
  const tiles = w.zones.filter((z) => z.tile && z.t > reaction);
  const lit = (x: number, y: number) => tiles.some((z) => x > z.x - 5 && x < z.x + z.len + 5 && Math.abs(y - z.y) < z.r + 5);
  if (lit(p.x, p.y)) {
    for (let r = 12; r < 150; r += 10) for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const [x, y] = [p.x + Math.cos(a) * r, p.y + Math.sin(a) * r];
      if (lit(x, y) || Math.hypot(x - w.field.x, y - w.field.y) > w.field.r - 12) continue;
      go(a);
      return c;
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
  // Only what is dodged at the last moment counts here.
  if (seal?.kind === 'evade') {
    const near = w.zones.find((z) => z.shape === 'circle' && Math.hypot(p.x - z.x, p.y - z.y) < z.r);
    if (near) { c.dodge = near.dur - near.t < 0.13 && near.dur - near.t > 0.02; return c; }
  }
  for (const m of w.mines) if (m.t > reaction && Math.hypot(p.x - m.x, p.y - m.y) < m.r + 12) { go(Math.atan2(p.y - m.y, p.x - m.x)); return c; }

  for (const z of w.zones) {
    if (z.t < reaction || z.tile) continue;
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

  // Away from ground that drains, or is about to.
  if (reaction < 5 && w.phase === 'fight' && heatAt(w, p.x, p.y) !== 'cool') {
    for (let r = 16; r < 170; r += 14) for (let k = 0; k < 12; k++) {
      const a = p.facing + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * (Math.PI / 6);
      const [x, y] = [p.x + Math.cos(a) * r, p.y + Math.sin(a) * r];
      if (heatAt(w, x, y) !== 'cool' || Math.hypot(x - w.field.x, y - w.field.y) > w.field.r - 14) continue;
      go(a);
      return c;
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

  if (seal) {
    const to = task(w, p, mate, reaction);
    if (to) {
      const gap = Math.hypot(to.x - p.x, to.y - p.y);
      if (gap > 5) go(around(w, p, Math.atan2(to.y - p.y, to.x - p.x)));
      // Numbers that are not next are walked around.
      if (seal.kind === 'order' || seal.kind === 'memory') for (const o of seal.spots) {
        const far = Math.hypot(o.x - p.x, o.y - p.y);
        if (o === to || o.on || far > 40 || gap < 40) continue;
        const side = Math.sin(Math.atan2(o.y - p.y, o.x - p.x) - Math.atan2(c.my, c.mx)) > 0 ? -1 : 1;
        go(Math.atan2(c.my, c.mx) + side * 1.3);
      }
      return c;
    }
  }

  // Nobody fights what is on the other side of a wall.
  const targets = w.enemies.filter((e) => e.state !== 'spawn' && e.awake && !e.hidden && (e.boss || Math.hypot(e.x - p.x, e.y - p.y) < 45 || w.sees(p, e)));
  if (!targets.length) return c;
  // What protects or feeds a boss comes first, and nobody hits what cannot be hurt.
  const first = targets.filter((t) => t.kind === 'totem' || t.kind === 'egg');
  const open = targets.filter((t) => t.guard <= 0.05 && !(reaction < 5 && spiky(w, t) && targets.length > 1));
  const e = first.length ? nearest(first, p) : open.length ? nearest(open.filter((t) => t.kind !== 'thief' || t.task >= 0).concat(open).slice(0, open.length), p) : targets.concat(targets).slice(0, targets.length).reduce((a, b) => (Math.hypot(a.x - p.x, a.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y) ? a : b));
  const spikes = reaction < 5 && spiky(w, e);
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
    if (skill === 'blink' || skill === 'wind' || skill === 'recall') return false;
    if (skill === 'stance') return gap < 40 && e.state === 'wind';
    return gap < 170 && (near > 2 || e.size > 1 || !!e.boss || p.mana > w.maxMana(p) * 0.8);
  };
  [c.skill, c.skill2, c.skill3] = keysOf(p).map(wants);
  c.ult = gap < 150 && (!!e.boss || e.size > 1 || near > 4);
  if (stats.type === 'shoot') {
    c.attack = gap < 270;
    if (gap < 80) go(toward + Math.PI);
    else if (gap > 190) go(toward);
  } else {
    if (gap > stats.range * 0.65 + w.radius(e)) go(around(w, p, toward));
    c.attack = gap < stats.range * 0.95 + w.radius(e) && p.stamina > 22 + stats.cost;
  }
  // Hands off while it is covered in spikes.
  if (spikes) { c.attack = c.ult = c.skill = c.skill2 = c.skill3 = false; if (gap < 90) go(toward + Math.PI); }
  return c;
}

/** Where the seal of the present boss wants this player, or null when hitting things is right. */
function task(w: World, p: World['players'][number], mate: World['players'][number], reaction: number): Spot | null {
  const s = w.seal!;
  const boss = w.enemies.find((e) => e.id === s.boss);
  // Somebody who watches nothing also reads nothing.
  if (!boss || reaction > 5) return null;
  const left = s.spots.filter((o) => !o.on);
  const both = mate.active && !mate.downed;
  switch (s.kind) {
    case 'plates': case 'together': case 'lights': {
      if (!left.length) return null;
      const sorted = [...left].sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
      // Whoever is closer takes it. The other one looks for something else.
      return (both && left.length > 1 ? sorted.find((o) => Math.hypot(o.x - p.x, o.y - p.y) <= Math.hypot(o.x - mate.x, o.y - mate.y)) : null) ?? sorted[0];
    }
    case 'order': case 'memory': {
      const next = s.spots.find((o) => o.n === s.step + 1);
      if (!next || (s.kind === 'memory' && s.beat < 3)) return { x: p.x, y: p.y };
      return both && Math.hypot(next.x - p.x, next.y - p.y) > Math.hypot(next.x - mate.x, next.y - mate.y) + 10 ? s.spots.find((o) => o.n === s.step + 2) ?? null : next;
    }
    case 'lure': case 'ring': return s.spots[0];
    case 'carry': {
      if (s.spots.some((o) => !o.on && o.by === p.id)) return boss;
      const free = left.filter((o) => o.by === undefined);
      return free.length ? nearest(free, p) : null;
    }
    case 'evade': return Math.hypot(boss.x - p.x, boss.y - p.y) > 90 ? boss : { x: p.x, y: p.y };
    default: return null;
  }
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
