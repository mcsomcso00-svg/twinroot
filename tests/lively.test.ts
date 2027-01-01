import { describe, expect, it } from 'vitest';
import { LANDS, RING } from '../src/data/land';
import { CRYSTAL, FLOAT, GRASS, ICED, LAND_SPOTS, SAND, SPOT_HINTS, STALL, TIDE, VOLCANO, type SpotKind } from '../src/data/lively';
import { bitAt, freshLively, gameOf, logAt, moleAt, tideAt, unseen } from '../src/sim/lively';
import { hollow, openLand } from '../src/sim/map';
import { OpenWorld } from '../src/sim/openworld';
import { idleCommand, type Command } from '../src/sim/types';

const KINDS = Object.keys(SPOT_HINTS) as SpotKind[];
function open(land: number, seed = 5) {
  const w = new OpenWorld(seed);
  w.join(0);
  w.step([{ ...idleCommand(), confirm: true }, idleCommand()]);
  (w as unknown as { unlocked: number }).unlocked = land;
  if (land) (w as unknown as { travel(i: number): void }).travel(land);
  run(w, 2);
  return { w, p: w.players[0] };
}
/** Nobody disturbs these checks. */
const calm = (w: OpenWorld) => { w.enemies = []; (w as unknown as { swarmT: number }).swarmT = 99; (w as unknown as { packs: { beaten: boolean; readyAt: number; live: boolean }[] }).packs.forEach((p) => { p.live = false; p.beaten = true; p.readyAt = 1e9; }); };
const seen: string[] = [];
function run(w: OpenWorld, steps: number, each: (i: number) => Partial<Command> = () => ({})) {
  for (let i = 0; i < steps; i++) { w.events = []; w.step([{ ...idleCommand(), ...each(i) }, idleCommand()]); for (const e of w.events) seen.push(e.type === 'lively' ? e.what : e.type); }
}
const put = (w: OpenWorld, at: { x: number; y: number }) => { const p = w.players[0]; p.x = p.px = p.safeX = at.x; p.y = p.py = p.safeY = at.y; p.kx = p.ky = 0; };
const find = (w: OpenWorld, kind: SpotKind) => w.lively.spots.find((s) => s.kind === kind)!;
const foe = (w: OpenWorld, at: { x: number; y: number }) => { const e = w.addEnemy('stump', at.x, at.y); e.state = 'move'; e.stun = 99; e.hp = e.maxHp = 1e6; return e; };

describe('what the lands do', () => {
  it.each(LANDS.map((l, i) => [l.name, i] as const))('%s has its own things, in the same places for everybody, out of the way', (_n, i) => {
    const land = openLand(i);
    const [a, b] = [freshLively(land).spots, freshLively(land).spots];
    expect(a.map((s) => [s.x, s.y])).toEqual(b.map((s) => [s.x, s.y]));
    for (const rule of LAND_SPOTS[i]) {
      const mine = a.filter((s) => s.kind === rule.kind);
      expect(new Set(mine.map((s) => s.group)).size, rule.kind).toBeGreaterThanOrEqual(Math.ceil((rule.groups * 0.6) / (rule.kind === 'portal' ? 2 : 1)));
    }
    for (const s of a) {
      expect(land.map.free(s.x, s.y, 4), `${s.kind} ${s.x} ${s.y}`).toBe(true);
      for (const q of land.plan.sites) expect(Math.hypot(q.x - s.x, q.y - s.y)).toBeGreaterThan(RING.site + 60);
    }
    if (i === 9) for (const s of a.filter((o) => o.kind === 'portal')) expect(a.filter((o) => o.kind === 'portal' && o.group === s.group)).toHaveLength(2);
  });
  it('gives every land something nobody else has', () => {
    expect(new Set(LAND_SPOTS.flat().map((r) => r.kind)).size).toBe(KINDS.length);
  });

  it('burns grass from tuft to tuft, hurts whoever stands there, and grows it again', () => {
    const { w } = open(0);
    calm(w);
    const s = find(w, 'grass');
    const e = foe(w, s);
    put(w, { x: s.x + 200, y: s.y });
    expect(unseen(w, w.players[0])).toBe(false);
    put(w, s);
    expect(unseen(w, w.players[0])).toBe(true);
    put(w, { x: s.x + 260, y: s.y });
    w.soil(s.x, s.y, 10, 'fire', 0);
    expect(s.on).toBeGreaterThan(0);
    run(w, 60 * 2);
    expect(e.hp).toBeLessThan(1e6);
    expect(w.lively.spots.filter((o) => o.group === s.group && o.kind === 'grass' && o.on > 0).length).toBeGreaterThan(1);
    run(w, 60 * (GRASS.burn + 1));
    expect(s.on).toBe(0);
    expect(s.rest).toBeGreaterThan(0);
  });
  it('rolls logs both ways, and a kick sends one into monsters', () => {
    const { w } = open(1);
    calm(w);
    const s = find(w, 'log');
    put(w, { x: s.x + 300, y: s.y + 200 });
    const ends = new Set<number>();
    for (let i = 0; i < 60 * 20; i++) { w.players[0].hp = 999; calm(w); run(w, 1); if (s.on === 0) ends.add(Math.round(s.n)); }
    expect([...ends].sort((a, b) => a - b)).toEqual([0, Math.round(s.len)]);
    s.on = 0; s.n = 0; s.rest = 4; s.way = 1;
    const e = foe(w, { x: s.x + Math.cos(s.a) * s.len * 0.6, y: s.y + Math.sin(s.a) * s.len * 0.6 });
    w.players[0].x = s.x - Math.cos(s.a) * 20;
    w.smash(logAt(s).x, logAt(s).y, 20, 0);
    expect(s.by).toBe(0);
    run(w, 90);
    expect(e.hp).toBeLessThan(1e6);
  });
  it('fills and empties the tide pools, and lightning and ice work in them', () => {
    const { w, p } = open(2);
    expect(tideAt(0)).toBe(0);
    expect(tideAt(TIDE.low + TIDE.turn + 1)).toBe(1);
    calm(w);
    const s = find(w, 'shoal');
    put(w, s);
    const gems = w.pickups.length;
    run(w, 3);
    expect(w.pickups.length).toBeGreaterThan(gems);
    w.lively.time = TIDE.low + TIDE.turn + 1;
    const two = [foe(w, { x: s.x + 20, y: s.y }), foe(w, { x: s.x - 30, y: s.y })];
    w.soil(s.x, s.y, 10, 'storm', 0);
    for (const e of two) expect(e.hp).toBeLessThan(1e6);
    w.soil(s.x, s.y, 10, 'ice', 0);
    expect(s.on).toBe(TIDE.ice);
    expect(p.hp).toBeGreaterThan(0);
  });
  it('lets people walk on frozen water, and brings them back when it melts', () => {
    const { w, p } = open(2);
    calm(w);
    const ways = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => (k / 8) * Math.PI * 2);
    const shore = (q: { x: number; y: number; r: number }, a: number) => ({ x: q.x + Math.cos(a) * (q.r + 12), y: q.y + Math.sin(a) * (q.r + 12) });
    const o = w.map.obstacles.find((q) => q.kind === 'water' && ways.some((a) => w.map.free(shore(q, a).x, shore(q, a).y, 8)))!;
    const way = ways.find((a) => w.map.free(shore(o, a).x, shore(o, a).y, 8))!;
    put(w, shore(o, way));
    run(w, 1);
    w.soil(o.x, o.y, 30, 'ice', 0);
    expect(w.iced.has(o)).toBe(true);
    run(w, 16, () => ({ mx: -Math.cos(way), my: -Math.sin(way) }));
    expect(Math.hypot(p.x - o.x, p.y - o.y)).toBeLessThan(o.r + 2);
    run(w, 60 * (ICED + 1));
    expect(w.iced.size).toBe(0);
    for (const q of w.map.near(p.x, p.y)) if (hollow(q)) expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(q.r - 3);
  });
  it('uncovers treasure after a sandstorm', () => {
    const { w } = open(3);
    calm(w);
    const s = find(w, 'mound');
    put(w, { x: s.x + 60, y: s.y });
    w.lively.time = SAND.calm + SAND.storm - 0.05;
    run(w, 8);
    expect(s.on).toBeGreaterThan(0);
    put(w, s);
    const before = seen.length;
    run(w, 60);
    expect(seen.slice(before).some((e) => e === 'prize' || e === 'trouble')).toBe(true);
  });
  it('is light in the circles on the moon', () => {
    const { w, p } = open(4);
    calm(w);
    const s = find(w, 'float');
    put(w, s);
    run(w, 1, () => ({ jump: true }));
    const high = p.airTime;
    for (let k = 0; k < FLOAT.bits; k++) { put(w, bitAt(s, k)); p.air = 0.5; run(w, 1); }
    expect(s.rest).toBeGreaterThan(0);
    const other = open(4);
    calm(other.w);
    run(other.w, 1, () => ({ jump: true }));
    expect(high).toBeGreaterThan(other.p.airTime * 1.5);
  });
  it('throws rocks out of the volcano, and ice turns them to stone with something inside', () => {
    const { w, p } = open(5);
    calm(w);
    const far = w.land.packs.find((q) => w.land.shrines.every((s) => Math.hypot(q.x - s.x, q.y - s.y) > 400))!;
    put(w, far);
    w.lively.time = VOLCANO.calm - 0.1;
    for (let i = 0; i < 60 * 5; i++) { p.hp = 999; calm(w); run(w, 1); }
    expect(w.lively.pools.length).toBeGreaterThan(0);
    const o = w.lively.pools.at(-1)!;
    w.soil(o.x, o.y, 10, 'ice', 0);
    expect(o.stone).toBe(true);
    const n = w.pickups.length;
    w.smash(o.x, o.y, 10, 0);
    expect(w.pickups.length).toBeGreaterThan(n);
  });
  it('rewards three crystals that shine together', () => {
    const { w } = open(6);
    calm(w);
    const group = w.lively.spots.filter((s) => s.kind === 'crystal' && s.group === 0);
    for (const s of group) w.smash(s.x, s.y, 8, 0);
    expect(group.every((s) => s.rest === CRYSTAL.rest)).toBe(true);
    expect(w.events.some((e) => e.type === 'lively' && e.what === 'prize')).toBe(true);
  });
  it('slows shots in blue bubbles and recharges people', () => {
    const { w, p } = open(7);
    calm(w);
    const s = w.lively.spots.find((o) => o.kind === 'bubble' && o.n === 0)!;
    put(w, s);
    p.cools.meteor = 9;
    run(w, 60);
    expect(p.cools.meteor).toBeLessThan(7.2);
  });
  it.each([0, 1, 2])('plays game %i at the market to the end', (g) => {
    const { w, p } = open(8);
    calm(w);
    const s = w.lively.spots.find((o) => o.kind === 'stall' && o.group % 3 === g)!;
    put(w, { x: s.x, y: s.y + 34 });
    run(w, 60);
    expect(s.on).toBeGreaterThan(0);
    const before = seen.length;
    const feats = p.hero.feats.play ?? 0;
    for (let i = 0; i < 60 * 20 && s.on > 0; i++) {
      calm(w);
      const at = gameOf(s) === 'cups' ? (s.on < STALL.think - 0.2 ? s.list.find((c) => c.k) : undefined) : s.list.find((o) => o.up);
      if (at) { w.events = []; w.smash(at.x, at.y, 4, 0); for (const e of w.events) if (e.type === 'lively') seen.push(e.what); }
      run(w, 1);
    }
    expect(p.hero.feats.play).toBe(feats + 1);
    expect(seen.slice(before)).toContain('prize');
    expect(s.rest).toBeGreaterThan(0);
    expect(moleAt(s, 0).y).toBeGreaterThan(s.y);
  });
  it('leads from one gate to the other, and black holes eat what they catch', () => {
    const { w, p } = open(9);
    calm(w);
    const s = find(w, 'portal');
    const t = w.lively.spots.find((o) => o !== s && o.kind === 'portal' && o.group === s.group)!;
    put(w, s);
    run(w, 1);
    expect(Math.hypot(p.x - t.x, p.y - t.y)).toBeLessThan(60);
    run(w, 60);
    expect(Math.hypot(p.x - t.x, p.y - t.y)).toBeLessThan(60);
    const h = find(w, 'hole');
    put(w, { x: h.x + 200, y: h.y });
    for (let i = 0; i < 3; i++) { const e = foe(w, { x: h.x + 30 + i * 6, y: h.y }); e.hp = e.maxHp = 4000; }
    run(w, 60 * 9);
    expect(h.rest).toBeGreaterThan(0);
  });
});
