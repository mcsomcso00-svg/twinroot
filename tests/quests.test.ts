import { describe, expect, it } from 'vitest';
import { GROWTH, grown, LAGGING } from '../src/data/gear';
import { CLOCK, HOLD, LANDS, ROAM, SPRING } from '../src/data/land';
import { pointsAt } from '../src/data/skills';
import { LEASH, PLAYER } from '../src/data/tuning';
import { openLand } from '../src/sim/map';
import { OpenWorld } from '../src/sim/openworld';
import { handOf, notches, notchOf } from '../src/sim/quests';
import { idleCommand, type Command } from '../src/sim/types';
import { flowTo } from './paths';

const kinds = LANDS.map((l) => l.quest.kind);
const at = (kind: (typeof kinds)[number]) => {
  const w = new OpenWorld(3);
  w.join(0);
  w.join(1);
  const go = { ...idleCommand(), confirm: true };
  w.step([go, go]);
  const index = kinds.indexOf(kind);
  w.unlocked = index;
  if (index) w.travel(index);
  return w;
};
const calm = (w: OpenWorld) => { for (const p of w.players) { p.hp = w.maxHp(p); p.invuln = 1; } };
const steps = (w: OpenWorld, n: number, c: Partial<Command> = {}, mate: Partial<Command> = {}) => {
  for (let i = 0; i < n; i++) { calm(w); w.step([{ ...idleCommand(), ...c }, { ...idleCommand(), ...mate }]); }
};
const put = (w: OpenWorld, x: number, y: number) => w.players.forEach((p, i) => { p.x = p.px = x + i * 12; p.y = p.py = y; });
const use = (w: OpenWorld) => { steps(w, 1, { interact: true }); steps(w, 2); };
const last = (w: OpenWorld) => w.plan.sites.length - 1;

it('has a different way to the boss in every land', () => {
  expect(new Set(kinds).size).toBe(LANDS.length);
});

describe('the task of each land', () => {
  it('can be walked to everywhere', { timeout: 90000 }, () => {
    LANDS.forEach((plan, i) => {
      const l = openLand(i);
      const flow = flowTo(l.map, l.map.start);
      for (const t of l.tasks) expect(flow.reach(t.x, t.y + 26) || flow.reach(t.x, t.y - 26) || flow.reach(t.x + 26, t.y), `${plan.name} ${t.x},${t.y}`).toBe(true);
    });
  });

  it('hides nothing where nobody can go', { timeout: 90000 }, () => {
    LANDS.forEach((plan, i) => {
      const l = openLand(i);
      const flow = flowTo(l.map, l.map.start);
      const things = [
        ...l.packs, ...l.chests.slice(0, l.chests.length - l.vaults.length), ...l.vaults.flatMap((v) => v.plates),
        ...l.features.filter((f) => !['house', 'smith', 'folk'].includes(f.kind)).flatMap((f) => [f, ...(f.spots ?? [])]),
      ];
      for (const t of things) expect(flow.reach(t.x, t.y), `${plan.name} ${t.x},${t.y}`).toBe(true);
    });
  });

  it('cuts the cocoons in the order of the silk trail', () => {
    const w = at('trail');
    expect(w.open(last(w))).toBe(false);
    put(w, w.land.tasks[1].x, w.land.tasks[1].y + 28);
    use(w);
    expect(w.tasks[1]).toBe(false);
    w.land.tasks.forEach((t, i) => {
      put(w, t.x, t.y + 28);
      use(w);
      expect(w.tasks[i], `cocoon ${i}`).toBe(true);
      w.enemies.length = 0;
    });
    expect(w.open(last(w))).toBe(true);
  });

  it('lets a tide lamp go out when nobody stands by it', () => {
    const w = at('beacons');
    const [t] = w.land.tasks;
    put(w, t.x, t.y + 28);
    use(w);
    steps(w, 60 * 3);
    expect(w.quest.hold[0]).toBeGreaterThan(2);
    put(w, w.land.map.start.x, w.land.map.start.y);
    const left = w.quest.hold[0];
    steps(w, 60);
    expect(w.quest.hold[0]).toBeCloseTo(left - HOLD.fade, 1);
    steps(w, 60 * (3 / HOLD.fade + 2));
    expect(w.quest.hold[0]).toBe(0);
    expect(w.tasks[0]).toBe(false);
    put(w, t.x, t.y + 28);
    use(w);
    for (let i = 0; i < 60 * (HOLD.time + 5) && !w.tasks[0]; i++) { put(w, t.x, t.y + 28); w.enemies.length = 0; steps(w, 1); }
    expect(w.tasks[0]).toBe(true);
  });

  it('turns the dial only in the order of the notches', () => {
    const w = at('dial');
    const marks = notches(w);
    expect([...marks].sort()).toEqual([1, 2, 3, 4]);
    const press = (n: number) => { const t = w.land.tasks[marks.indexOf(n)]; w.enemies.length = 0; put(w, t.x, t.y + 28); use(w); };
    press(1);
    press(3);
    expect(w.quest.turned).toBe(0);
    [1, 2, 3, 4].forEach(press);
    expect(w.tasks.every(Boolean)).toBe(true);
    expect(w.open(last(w))).toBe(true);
  });

  it.each(['hare', 'furnaces'] as const)('ends when every one of them is beaten: %s', (kind) => {
    const w = at(kind);
    w.land.tasks.forEach((t, i) => {
      put(w, t.x, t.y + 60);
      steps(w, 5);
      const e = w.enemies.find((o) => o.task === i);
      expect(e, `target ${i}`).toBeDefined();
      w.strike(e!, w.players[0], e!.maxHp * 3, { school: 'none', dir: 0, sure: true });
      steps(w, 5);
      expect(w.tasks[i]).toBe(true);
      w.enemies.length = 0;
    });
    expect(w.open(last(w))).toBe(true);
  });

  it('carries every light home, and drops it when the carrier falls', () => {
    const w = at('lights');
    w.land.tasks.forEach((t, i) => {
      put(w, t.x, t.y + 28);
      use(w);
      expect(w.quest.carry?.index).toBe(i);
      if (i === 0) {
        w.players[0].downed = true;
        steps(w, 2);
        expect(w.quest.carry).toBe(null);
        w.players[0].downed = false;
        put(w, w.quest.lights[0].x, w.quest.lights[0].y);
        use(w);
      }
      put(w, w.land.home.x, w.land.home.y + 40);
      steps(w, 3);
      expect(w.tasks[i]).toBe(true);
      w.enemies.length = 0;
    });
    expect(w.open(last(w))).toBe(true);
  });

  it('stops a clock only while the hand is in the notch, and starts over after a miss', () => {
    const w = at('clocks');
    const off = (i: number) => { const d = handOf(w, i) - notchOf(w, i); return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); };
    const press = (i: number, right: boolean) => {
      for (let n = 0; n < 900 && (w.quest.wait > 0 || (right ? off(i) > 0.2 : off(i) < 1)); n++) { w.enemies.length = 0; steps(w, 1); }
      use(w);
    };
    put(w, w.land.tasks[0].x, w.land.tasks[0].y + 30);
    press(0, true);
    press(0, true);
    expect(w.quest.count[0]).toBe(2);
    press(0, false);
    expect(w.quest.count[0]).toBe(0);
    expect(w.enemies.some((e) => e.kind === 'cog')).toBe(true);
    w.land.tasks.forEach((t, i) => { put(w, t.x, t.y + 30); for (let n = 0; n < CLOCK.hits; n++) press(i, true); expect(w.tasks[i], `clock ${i}`).toBe(true); });
    expect(w.open(last(w))).toBe(true);
  });

  it('leads several sheep home, and loses the last one to a blow', () => {
    const w = at('sheep');
    const [p] = w.players;
    const reach = (i: number) => { put(w, w.quest.lights[i].x + 10, w.quest.lights[i].y); w.players[1].x += 200; steps(w, 2); w.enemies.length = 0; };
    [0, 1, 2].forEach(reach);
    expect(w.quest.flock.filter((f) => f.by === 0).length).toBe(3);
    p.invuln = 0;
    p.hp -= 30;
    w.step([idleCommand(), idleCommand()]);
    expect(w.quest.flock[2].by).toBe(-1);
    expect(w.quest.flock[1].by).toBe(0);
    const bring = () => { put(w, w.land.home.x, w.land.home.y); for (let i = 0; i < 60 * 40 && w.quest.flock.some((f, n) => f.by >= 0 && !w.tasks[n]); i++) { w.enemies.length = 0; steps(w, 1); } };
    bring();
    expect(w.tasks.slice(0, 2)).toEqual([true, true]);
    steps(w, 90);
    [2, 3, 4].forEach(reach);
    bring();
    expect(w.tasks.every(Boolean)).toBe(true);
    expect(w.open(last(w))).toBe(true);
  });

  it('catches falling stars, and stops when everybody leaves', () => {
    const w = at('stars');
    const [t] = w.land.tasks;
    put(w, t.x, t.y + 30);
    use(w);
    expect(w.quest.sky).toBe(0);
    for (let i = 0; i < 60 * 90 && !w.tasks[0]; i++) {
      const f = w.quest.falls.filter((o) => o.good).sort((a, b) => b.t - a.t)[0];
      if (f) put(w, f.x, f.y);
      w.enemies.length = 0;
      steps(w, 1);
    }
    expect(w.tasks[0]).toBe(true);
    const [, u] = w.land.tasks;
    put(w, u.x, u.y + 30);
    use(w);
    expect(w.quest.sky).toBe(1);
    put(w, t.x, t.y);
    steps(w, 2);
    expect(w.quest.sky).toBe(-1);
  });
});

describe('blue waves', () => {
  const hit = (setup: (w: OpenWorld) => Partial<Command>, side: 'gap' | 'wall') => {
    const w = at('roots');
    w.enemies.length = 0;
    const [p] = w.players;
    const e = w.settleEnemy('stump', p.x - 90, p.y, 1);
    e.state = 'recover';
    e.t = 99;
    // The wave comes from the left, so the players stand at angle 0 from its middle.
    w.addRing(e, p.x - 90, p.y, 300, 20, 118, 0.1, 0);
    const ring = w.rings[w.rings.length - 1];
    ring.turn = side === 'gap' ? 0 : Math.PI / ring.gaps;
    w.players[1].active = false;
    p.invuln = 0;
    p.hp = w.maxHp(p);
    const c = setup(w);
    for (let i = 0; i < 90; i++) { p.invuln = Math.min(p.invuln, 0.4); w.step([{ ...idleCommand(), ...(i === 38 ? c : {}) }, idleCommand()]); }
    return p.hp < w.maxHp(p) - 1;
  };
  it('have openings that are safe to stand in', () => {
    expect(hit(() => ({}), 'wall')).toBe(true);
    expect(hit(() => ({}), 'gap')).toBe(false);
  });
  it('can also be jumped over or rolled through', () => {
    expect(hit(() => ({ jump: true }), 'wall')).toBe(false);
    expect(hit(() => ({ dodge: true, mx: -1 }), 'wall')).toBe(false);
  });
});

it('aims past somebody behind a wall at somebody in the open', () => {
  const w = at('roots');
  const { map } = w;
  const wall = map.obstacles.find((o) => o.kind === 'rock' && o.r > 14 && map.free(o.x - o.r - 24, o.y, 8) && map.free(o.x + o.r + 24, o.y, 8) && map.free(o.x - o.r - 130, o.y, 8) && w.sees({ x: o.x - o.r - 24, y: o.y }, { x: o.x - o.r - 130, y: o.y }))!;
  expect(wall).toBeDefined();
  const [p, q] = w.players;
  q.active = false;
  p.x = p.px = wall.x - wall.r - 24; p.y = p.py = wall.y;
  w.enemies.length = 0;
  const behind = w.settleEnemy('stump', wall.x + wall.r + 24, wall.y, 1);
  const open = w.settleEnemy('stump', wall.x - wall.r - 130, wall.y, 1);
  for (const e of [behind, open]) { e.state = 'recover'; e.t = 99; }
  expect(w.sees(p, behind)).toBe(false);
  w.selectHand(0, 1);
  for (let i = 0; i < 60; i++) { w.enemies = [behind, open]; w.step([{ ...idleCommand(), attack: true, aim: null }, idleCommand()]); }
  expect(open.hp).toBeLessThan(open.maxHp);
  expect(behind.hp).toBe(behind.maxHp);
});

describe('walking around together', () => {
  it('leaves people in a camp alone', () => {
    const w = at('roots');
    const s = w.land.shrines[0];
    w.shrines[0] = true;
    put(w, s.x, s.y + 40);
    const e = w.settleEnemy('moss', s.x + 190, s.y + 40, 1);
    e.pack = 0;
    e.awake = false;
    steps(w, 60 * 3);
    expect(e.awake).toBe(false);
    expect(ROAM.shelter).toBeGreaterThan(100);
  });

  it('brings a partner along who cannot follow', () => {
    const w = at('roots');
    const [a, b] = w.players;
    const { start } = w.land.map;
    a.x = a.px = start.x + LEASH.x - 1; a.y = a.py = start.y;
    b.x = b.px = start.x; b.y = b.py = start.y;
    a.safeX = a.x; a.safeY = a.y;
    w.enemies.length = 0;
    for (let i = 0; i < 60 * 4 && Math.abs(a.x - b.x) > 60; i++) { w.enemies.length = 0; steps(w, 1, { mx: 1 }); }
    expect(Math.abs(a.x - b.x)).toBeLessThan(60);
  });

  it('is thrown by a mushroom the way one is walking, also from beside a rock', () => {
    const w = at('roots');
    const [p] = w.players;
    const s = w.land.springs[0];
    p.x = p.px = s.x + 9; p.y = p.py = s.y;
    // Pushed to the right by something, while walking to the left.
    p.px = p.x - 4;
    for (let i = 0; i < 20 && !p.thrown; i++) { w.enemies.length = 0; steps(w, 1, { mx: -1 }); }
    expect(p.thrown).not.toBe(null);
    expect(p.thrown!.vx).toBeCloseTo(-SPRING.speed, 0);
  });
});

describe('levels', () => {
  it('have no end, but grow more slowly after the main journey', () => {
    expect(grown(GROWTH.soft) - grown(GROWTH.soft - 1)).toBe(1);
    expect(grown(300) - grown(299)).toBeCloseTo(GROWTH.after);
    expect(pointsAt(200)).toBeGreaterThan(pointsAt(100));
    const w = at('roots');
    w.level = 150;
    const before = w.maxHp(w.players[0]);
    w.gainXp(GROWTH.xp(150) + 1);
    expect(w.level).toBe(151);
    expect(w.maxHp(w.players[0])).toBeGreaterThan(before);
  });
  it('start with far more health than before', () => {
    const w = at('roots');
    expect(w.maxHp(w.players[0])).toBeGreaterThanOrEqual(PLAYER.hp);
    expect(LAGGING.free).toBeGreaterThan(0);
  });
});
