import { describe, expect, it } from 'vitest';
import { BOSSES } from '../src/data/bosses';
import { CHEST, DUEL, PARTY, STALL } from '../src/data/joy';
import { SECRETS } from '../src/data/secrets';
import { BOSS_SEALS, SEAL, SEALS, type SealKind } from '../src/data/trials';
import { KICK, WEAPONS } from '../src/data/weapons';
import { plainWeapon, readHero, newHero } from '../src/sim/gear';
import { heatAt, heatNow } from '../src/sim/harsh';
import { OpenWorld, readSave } from '../src/sim/openworld';
import { closeSeal, lamp } from '../src/sim/seals';
import { idleCommand, type BossId, type Command, type Enemy } from '../src/sim/types';

const cmd = (c: Partial<Command> = {}) => ({ ...idleCommand(), ...c });
function world(two = false, land = 0) {
  const w = new OpenWorld(11, null);
  w.join(0);
  if (two) w.join(1);
  w.step([cmd({ confirm: true }), cmd()]);
  if (land) { w.depart(land); for (let i = 0; i < 90 && w.landIndex !== land; i++) w.step([cmd(), cmd()]); }
  return w;
}
const heal = (w: OpenWorld) => { for (const p of w.players) if (p.active) { p.hp = w.maxHp(p); p.downed = false; } };
const put = (w: OpenWorld, x: number, y: number) => w.players.forEach((p, i) => { p.x = p.px = x + i * 22; p.y = p.py = y; });
/** Takes both to a root and starts its fight. */
function meet(w: OpenWorld, site: number): Enemy {
  w.sites.forEach((_, i) => { if (i < site) w.sites[i] = true; });
  w.tasks.fill(true);
  const s = w.plan.sites[site];
  put(w, s.x, s.y + 60);
  for (let i = 0; i < 60 * 60; i++) {
    w.step([cmd(), cmd()]);
    heal(w);
    const boss = w.enemies.find((e) => e.boss && !e.role);
    if (boss && boss.state !== 'spawn') return boss;
    for (const e of w.enemies) if (!e.boss && e.state !== 'spawn') e.hp = 0;
  }
  throw new Error('no boss came');
}
/** The same fight with a seal of any kind. */
function sealed(kind: SealKind, two = false) {
  const w = world(two);
  const e = meet(w, 0);
  const plan = BOSS_SEALS[e.boss!];
  const kept = plan[e.stage];
  plan[e.stage] = kind;
  w.seal = null;
  closeSeal(w, e);
  plan[e.stage] = kept;
  e.guard = 0;
  return { w, e, s: w.seal! };
}

describe('seals', () => {
  it('nothing hurts a boss while one holds, and it wears off by itself', () => {
    const { w, e } = sealed('plates');
    put(w, w.field.x, w.field.y + w.field.r * 0.95);
    w.step([cmd(), cmd()]);
    const before = e.hp;
    w.strike(e, w.players[0], 500, { school: 'melee', dir: 0 });
    expect(e.hp).toBe(before);
    let late = false;
    for (let i = 0; i < 60 * (SEAL.most + 5) && w.seal; i++) { heal(w); put(w, w.field.x, w.field.y + w.field.r * 0.98); for (const p of w.players) p.air = 0.2; w.step([cmd(), cmd()]); if (w.events.some((v) => v.type === 'seal' && v.state === 'late')) late = true; }
    expect(late).toBe(true);
    w.strike(e, w.players[0], 500, { school: 'melee', dir: 0 });
    expect(e.hp).toBeLessThan(before);
  });

  it.each(Object.keys(SEALS) as SealKind[])('%s can be solved and leaves the boss open', (kind) => {
    const { w, e, s } = sealed(kind);
    const p = w.players[0];
    for (let i = 0; i < 60 * 45 && w.seal; i++) {
      heal(w);
      p.invuln = 1;
      let c = cmd();
      const left = s.spots.filter((o) => !o.on);
      if (kind === 'plates' || kind === 'together' || kind === 'lights') { if (left[0]) put(w, left[0].x, left[0].y); }
      else if (kind === 'order' || kind === 'memory') { const o = s.spots.find((q) => q.n === s.step + 1); if (o && (kind === 'order' || s.beat > 3.1)) put(w, o.x, o.y); else put(w, w.field.x, w.field.y + 20); }
      else if (kind === 'ring') put(w, s.spots[0].x, s.spots[0].y);
      else if (kind === 'lure') { e.x = s.spots[0].x; e.y = s.spots[0].y; }
      else if (kind === 'pillars') { for (const o of w.enemies) if (o.name === '封印柱') o.hp = 0; }
      else if (kind === 'carry') { const mine = left.find((o) => o.by === 0); put(w, mine ? e.x : left[0]?.x ?? e.x, mine ? e.y + 20 : left[0]?.y ?? e.y); }
      else if (kind === 'freeze') c = lamp(s) === 'green' ? cmd({ mx: Math.sin(i / 9) }) : cmd();
      else if (i % 90 === 0) { p.dodge = 0.2; w.hurtPlayer(p, 5, e, 0); }
      w.step([c, cmd()]);
    }
    expect(w.seal).toBe(null);
    expect(e.open).toBeGreaterThan(0);
  });

  it('starts over after a wrong number and after moving at a red light', () => {
    const one = sealed('order');
    const next = one.s.spots.find((o) => o.n === 1)!;
    const wrong = one.s.spots.find((o) => o.n === 3)!;
    put(one.w, next.x, next.y); one.w.step([cmd(), cmd()]);
    expect(one.s.step).toBe(1);
    put(one.w, wrong.x, wrong.y); one.w.step([cmd(), cmd()]);
    expect(one.s.step).toBe(0);
    const { w, s } = sealed('freeze');
    const p = w.players[0];
    while (lamp(s) !== 'red') { heal(w); w.step([cmd(), cmd()]); }
    const hp = p.hp;
    for (let i = 0; i < 12; i++) w.step([cmd({ mx: 1 }), cmd()]);
    expect(p.hp).toBeLessThan(hp);
    expect(s.step).toBe(0);
  });

  it('every boss has at least two, and a trick that suits it', () => {
    for (const id of Object.keys(BOSSES) as BossId[]) if (!BOSSES[id].trio) expect(BOSS_SEALS[id].filter(Boolean).length, id).toBeGreaterThanOrEqual(2);
  });
});

it('ground that glows drains whoever stands on it, but not whoever is in the air', () => {
  const w = world();
  const e = meet(w, 1);
  e.stage = 3;
  const p = w.players[0];
  let hurt = 0;
  let safe = 0;
  for (let i = 0; i < 60 * 30; i++) {
    w.seal = null; w.zones = []; w.shots = []; w.rings = []; w.beams = []; w.mines = []; w.fields = [];
    e.stun = 1; e.guard = 1;
    heal(w);
    p.invuln = 1;
    const hot = heatNow(w).heat === 'hot';
    if (hot) for (let k = 0; k < 40; k++) { const [x, y] = [w.field.x + Math.cos(k * 2.4) * k * 5, w.field.y + Math.sin(k * 2.4) * k * 5]; if (heatAt(w, x, y) === 'hot') { put(w, x, y); break; } }
    const up = i % 120 < 60;
    p.air = up ? 0.3 : 0;
    p.airTime = 0.5;
    const before = p.hp;
    w.step([cmd(), cmd()]);
    if (heatAt(w, p.x, p.y) !== 'hot') continue;
    if (up) safe += before - p.hp; else hurt += before - p.hp;
  }
  expect(hurt).toBeGreaterThan(0);
  expect(safe).toBeLessThanOrEqual(0);
});

it('a boss is followed by five to ten seconds of dancing and a victory, also for two', () => {
  expect(PARTY.dance + PARTY.pose).toBeGreaterThanOrEqual(5);
  expect(PARTY.dance + PARTY.pose).toBeLessThanOrEqual(10);
  const w = world(true);
  const e = meet(w, 0);
  e.guard = 0; w.seal = null;
  for (let i = 0; i < 60 * 40 && !w.party; i++) { heal(w); w.seal = null; e.guard = 0; e.stage = 9; e.hp = Math.min(e.hp, 0); w.step([cmd(), cmd()]); }
  expect(w.party).not.toBe(null);
  const [a, b] = w.players;
  const at = [a.x, b.x];
  let t = 0;
  for (; w.party; t++) { w.step([cmd({ mx: 1 }), cmd({ mx: -1 })]); if (t < 60 * PARTY.dance) expect([a.x, b.x]).toEqual(at); }
  expect(t / 60).toBeGreaterThan(5);
  expect(w.phase).toBe('explore');
  for (let i = 0; i < 30; i++) w.step([cmd({ mx: 1 }), cmd()]);
  expect(a.x).toBeGreaterThan(at[0]);
});

describe('a duel', () => {
  const begin = () => {
    const w = world(true);
    w.enemies = [];
    expect(w.challenge(0)).toBe(true);
    expect(w.duel!.state).toBe('ask');
    expect(w.challenge(1)).toBe(true);
    return w;
  };
  it('can be refused', () => {
    const w = world(true);
    w.challenge(0);
    expect(w.decline(1)).toBe(true);
    expect(w.duel).toBe(null);
  });
  it('counts down, has a winner, and costs nobody anything', () => {
    const w = begin();
    const [a, b] = w.players;
    for (let i = 0; i < 60 * DUEL.count - 5; i++) w.step([cmd({ attack: true }), cmd()]);
    expect(b.hp).toBe(w.maxHp(b));
    for (let i = 0; i < 60 * 60 && w.duel?.state !== 'over'; i++) { a.stamina = 100; a.x = b.x - 24; a.y = b.y; w.step([cmd({ attack: i % 20 < 10, aim: 0 }), cmd()]); }
    expect(w.duel!.winner).toBe(0);
    for (let i = 0; i < 60 * 5; i++) w.step([cmd(), cmd()]);
    expect(w.duel).toBe(null);
    expect(b.downed).toBe(false);
    expect(b.hp).toBeGreaterThanOrEqual(w.maxHp(b) * 0.5);
    expect(a.hero.feats.duel).toBe(1);
  });
});

describe('out in the open', () => {
  it('a mount is faster, and its rider can fight', () => {
    const w = world();
    const p = w.players[0];
    w.enemies = [];
    const far = (n: number) => { const x = p.x; for (let i = 0; i < n; i++) w.step([cmd({ mx: 1 }), cmd()]); return p.x - x; };
    const home = { x: p.x, y: p.y + 60 };
    put(w, home.x, home.y);
    const walk = far(40);
    p.hero.mounts = ['snail']; p.hero.mount = p.hero.mounts[0];
    put(w, home.x, home.y);
    w.step([cmd({ ride: true }), cmd()]);
    expect(p.riding).toBe(true);
    for (let i = 0; i < 30; i++) w.step([cmd({ mx: 1 }), cmd()]);
    put(w, home.x, home.y);
    p.riding = true;
    expect(far(40)).toBeGreaterThan(walk * 1.15);
    w.step([cmd({ attack: true }), cmd()]);
    expect(p.riding).toBe(true);
    expect(p.swing).toBeGreaterThan(0);
  });

  it('chests fill again after a while, but not in front of somebody', () => {
    const w = world();
    const c = w.land.chests;
    const far = c.reduce((m, _, i) => (Math.hypot(c[i].x - c[0].x, c[i].y - c[0].y) > Math.hypot(c[m].x - c[0].x, c[m].y - c[0].y) ? i : m), 0);
    w.chests[0] = w.chests[far] = true;
    w.time = Math.ceil(w.time / CHEST.every) * CHEST.every - 0.5;
    for (let i = 0; i < 120; i++) { put(w, c[0].x, c[0].y + 40); heal(w); w.step([cmd(), cmd()]); }
    expect([w.chests[0], w.chests[far]]).toEqual([true, false]);
    for (let i = 0; i < 90; i++) { put(w, w.land.home.x, w.land.home.y); heal(w); w.step([cmd(), cmd()]); }
    expect(w.chests[0]).toBe(false);
  });

  it('the merchant moves about, has little to sell, and asks more every time', () => {
    const w = world();
    const p = w.players[0];
    const spots = new Set<string>();
    for (let r = 1; r < 9; r++) { w.time = r * STALL.stay + 1; put(w, w.land.home.x, w.land.home.y); for (let i = 0; i < 40; i++) { heal(w); w.step([cmd(), cmd()]); } spots.add(`${w.shop.x},${w.shop.y}`); }
    expect(spots.size).toBeGreaterThan(3);
    p.hero.essence = 1e6;
    const prices: number[] = [];
    const bag = p.hero.bag.length;
    for (let n = 0; n < STALL.stock + 2; n++) { prices.push(w.price(p)); (w as unknown as { trade(q: typeof p): void }).trade(p); }
    expect(prices[1]).toBeGreaterThan(prices[0]);
    for (let i = 0; i < 90; i++) { heal(w); w.step([cmd(), cmd()]); }
    expect(p.hero.feats.buy).toBe(STALL.stock);
    expect(p.hero.bag.length).toBeLessThanOrEqual(bag + STALL.stock + 1);
  });

  it('a hidden quest ends with a weapon of its own, at a level that fits', () => {
    const w = world();
    const p = w.players[0];
    for (let n = 0; n < 3; n++) {
      const act = SECRETS[0].acts[n];
      for (let i = 0; i < 60 * 12 && w.secret.stage === n; i++) {
        w.enemies = []; heal(w);
        const at = w.land.nooks[n];
        put(w, at.x, at.y);
        if (act === 'night') w.time = 480 * 0.75;
        w.step([cmd({ jump: act === 'jump' && i % 60 === 0, dodge: act === 'roll' && i % 60 === 0 }), cmd()]);
      }
      expect(w.secret.stage, act).toBe(n + 1);
    }
    for (let i = 0; i < 600 && w.secret.stage === 3; i++) { heal(w); p.invuln = 1; for (const e of w.enemies) if (e.keeper) { e.hp = 1; e.guard = 0; e.shell = 0; w.strike(e, p, 99, { school: 'melee', dir: 0 }); } w.step([cmd(), cmd()]); }
    expect(w.secret.stage).toBe(4);
    for (let i = 0; i < 200; i++) { heal(w); p.invuln = 1; const [l] = w.loot; if (l) put(w, l.x, l.y); w.step([cmd(), cmd()]); }
    const prize = p.hero.bag.find((i) => i.legend);
    expect(prize?.legend).toBe(SECRETS[0].legend);
    expect(prize!.level).toBeLessThan(p.level + 7);
  });
});

describe('hands and feet', () => {
  it('a kick in the air hits once, needs a new press, and works with every weapon', () => {
    for (const kind of ['bow', 'quad', 'sword'] as const) {
      const w = world();
      const p = w.players[0];
      p.hero.gear.main = plainWeapon(kind);
      w.refresh(p);
      w.enemies = [];
      const foe = w.settleEnemy('sentry', p.x + 62, p.y, 1);
      foe.hp = foe.maxHp = 1e6; foe.stun = 9;
      w.step([cmd({ jump: true, aim: 0 }), cmd()]);
      w.step([cmd({ attack: true, aim: 0 }), cmd()]);
      expect(p.kick).toBeGreaterThan(0);
      let kicks = 0;
      for (let i = 0; i < 40; i++) { w.events.length = 0; w.step([cmd({ aim: 0, attack: p.air > 0 && i % 4 < 2 }), cmd()]); kicks += w.events.filter((v) => v.type === 'kick' && v.hit).length; }
      expect(kicks, kind).toBe(1);
      expect(foe.maxHp - foe.hp).toBeGreaterThanOrEqual(KICK.damage * 0.9);
      expect(p.kicked).toBe(false);
    }
  });

  it('whoever keeps shooting while jumping goes on shooting', () => {
    const w = world();
    const p = w.players[0];
    p.hero.gear.main = plainWeapon('bow');
    w.refresh(p);
    for (let i = 0; i < 40; i++) w.step([cmd({ attack: true, jump: i === 20, aim: 0 }), cmd()]);
    expect(p.kick).toBe(0);
  });

  it('three and four blades reach further with some steps than with others', () => {
    for (const kind of ['sabres', 'triple', 'quad'] as const) {
      const s = WEAPONS[kind];
      if (s.type !== 'melee') throw new Error();
      for (const list of [s.moves, s.damage, s.reach ?? s.time, s.arc ?? s.time]) expect(list!.length).toBe(s.time.length);
    }
    const hit = (gap: number) => {
      const w = world();
      const p = w.players[0];
      p.hero.gear.main = plainWeapon('triple');
      w.refresh(p);
      w.enemies = [];
      const foe = w.settleEnemy('sentry', p.x + gap, p.y, 1);
      foe.hp = foe.maxHp = 1e6; foe.stun = 99;
      const steps = new Set<number>();
      for (let i = 0; i < 100; i++) { p.x = foe.x - gap; p.y = foe.y; p.kx = 0; const b = foe.hp; w.step([cmd({ attack: true, aim: 0 }), cmd()]); if (foe.hp < b) steps.add(p.combo); }
      return [...steps];
    };
    expect(hit(85)).toEqual([2]);
    expect(hit(30).sort()).toEqual([0, 1, 2, 3]);
  });

  it('heroes from before get one of each, once', () => {
    const old = newHero() as Partial<ReturnType<typeof newHero>>;
    old.bag = old.bag!.filter((i) => !['sabres', 'triple', 'quad'].includes(i.kind!));
    delete old.kit;
    const back = readHero(JSON.parse(JSON.stringify(old)));
    expect(back.bag.filter((i) => ['sabres', 'triple', 'quad'].includes(i.kind!)).length).toBe(3);
    back.bag = [];
    expect(readHero(JSON.parse(JSON.stringify(back))).bag.length).toBe(0);
  });
});

it('everything new is still there after saving', () => {
  const w = world();
  const p = w.players[0];
  Object.assign(p.hero, { mounts: ['pig'], mount: 'pig', title: null, feats: { chest: 30, joke: 20 } });
  w.secret.stage = 2; w.secret.heard = true;
  for (let i = 0; p.hero.bag.length < 300; i++) p.hero.bag.push({ ...plainWeapon('quad'), id: p.hero.nextItem++, rarity: (i % 5) as 0 });
  const save = readSave(JSON.parse(JSON.stringify(w.save())));
  const again = new OpenWorld(11, save);
  expect(again.players[0].hero.bag.length).toBe(300);
  expect(again.players[0].hero.mounts).toEqual(['pig']);
  expect(again.players[0].hero.feats.chest).toBe(30);
  expect([again.secret.stage, again.secret.heard]).toEqual([2, true]);
});
