// Chapters of the sacred beasts: where they take place, what happens in them, and what comes of it.
import { BEAST_IDS, type BeastId } from '../data/bosses';
import { LANDS, RING } from '../data/land';
import { chaptersIn, FINGER, GRUDGES, RIDDLES, ROVER, TALE, TALES, WRONG, type Chapter, type ChapterKind } from '../data/tales';
import { STEP } from '../data/tuning';
import { angleTo, cos, dist, sin } from './exact';
import { crowd } from './features';
import type { Land, Point } from './map';
import { hash, rng } from './noise';
import type { OpenWorld } from './openworld';
import type { Enemy, Player } from './types';

const TAU = Math.PI * 2;
/** One chapter that is going on. Nothing of it is kept in a save. */
export interface TaleRun {
  id: BeastId; n: number; kind: ChapterKind; x: number; y: number;
  t: number; /** How far it has come, in whatever this chapter counts. */ count: number;
  /** The cloud, the cub or the lid, and where it is going. */
  at: Point; to: Point; /** Seconds the cub has left to run, or to rest when below zero. */ breath: number;
  /** Two valves or three answers, seconds that each is still held, and where a statue stands in for somebody. */
  spots: Point[]; held: number[]; still: number; statue: number; stays: number;
  foes: number; idle: number;
  ask: number; order: number[]; asked: number[]; /** Shows whether the answer was right: 1, -1, or 0 while there is still time. */ verdict: number;
}
export interface Found { id: BeastId; n: number; chapter: Chapter; x: number; y: number }
/** What is remembered about the one with the cart. */
export interface Rover { /** The stretch of time up to which he stays away. */ until: number; /** Who finished him last. */ last: 0 | 1 | -1; /** The stretch in which somebody has heard him. */ heard: number }
export const freshRover = (): Rover => ({ until: -1, last: -1, heard: -1 });

const plans = new WeakMap<Land, Point[]>();
/** The widest places of a land that nothing else uses. The same ones every time. */
export function clearings(land: Land): Point[] {
  const old = plans.get(land);
  if (old) return old;
  const { plan, map } = land;
  const random = rng(plan.seed + 4242);
  const far = (p: Point, list: readonly Point[], r: number) => list.every((o) => dist(o, p) > r);
  const good: { p: Point; open: number }[] = [];
  for (let i = 0; i < 9000 && good.length < 260; i++) {
    const p = { x: Math.round(330 + random() * (plan.w - 660)), y: Math.round(330 + random() * (plan.h - 660)) };
    if (!map.free(p.x, p.y, 26) || !far(p, plan.sites, RING.site + 330) || !far(p, plan.altars, RING.altar + 300) || !far(p, land.shrines, 420) || !far(p, plan.gates, 360) || !far(p, land.tasks, 330) || !far(p, land.nooks, 300) || !far(p, land.vaults, 300) || !far(p, land.stands, 320)) continue;
    let open = 0;
    for (const [r, n] of [[50, 6], [105, 10], [160, 14], [215, 18]]) for (let k = 0; k < n; k++) if (map.free(p.x + cos((k / n) * TAU) * r, p.y + sin((k / n) * TAU) * r, 9)) open++;
    if (open > 22) good.push({ p, open });
  }
  good.sort((a, b) => b.open - a.open || a.p.x - b.p.x);
  const out: Point[] = [];
  for (const gap of [1300, 900, 560]) for (const g of good) if (out.length < 6 && far(g.p, out, gap)) out.push(g.p);
  plans.set(land, out);
  return out;
}

const first = (w: OpenWorld) => w.players.find((p) => p.active && !p.downed);
/** Whether people already talk about it. */
export const isOut = (w: OpenWorld, id: BeastId) => w.known >= TALES[id].from && (!TALES[id].last || BEAST_IDS.every((o) => o === id || (w.tales[o] ?? 0) >= 3));
/** Where the chapters of this land wait. Those that are over show the beast once more at the end. */
export function found(w: OpenWorld): Found[] {
  const at = clearings(w.land);
  return chaptersIn(w.landIndex).flatMap(({ id, n, chapter }, i) => {
    const done = w.tales[id] ?? 0;
    const open = at[i] && isOut(w, id) && (done === n || (n === 2 && done >= 3));
    return open ? [{ id, n, chapter, ...at[i] }] : [];
  });
}
/** The chapter somebody could start from here, or go on with. */
export const taleThing = (w: OpenWorld, p: Player): Found | null => (w.tale && w.tale.kind !== 'feed' ? null : found(w).find((f) => dist(f, p) < TALE.reach) ?? null);
/** Where the story that is being followed goes on: a place in this land, or another land. */
export function trail(w: OpenWorld, id: BeastId | null = w.track): { land: number; at: Point | null; chapter: Chapter; n: number } | null {
  if (!id || !isOut(w, id)) return null;
  const n = w.tales[id] ?? 0;
  if (n > 2) return null;
  const chapter = TALES[id].chapters[n];
  return { land: chapter.land, n, chapter, at: chapter.land === w.landIndex ? found(w).find((f) => f.id === id) ?? null : null };
}

const tell = (w: OpenWorld, state: 'heard' | 'start' | 'step' | 'fail' | 'over' | 'note', id: BeastId, at: Point, name: string, text: string) => w.events.push({ type: 'tale', state, boss: id, x: at.x, y: at.y, name, text });
const around = (w: OpenWorld, at: Point, far: number, near = far * 0.5): Point => {
  for (let i = 0; i < 24; i++) { const a = w.random() * TAU; const r = near + w.random() * (far - near); const p = { x: at.x + cos(a) * r, y: at.y + sin(a) * r }; if (w.map.free(p.x, p.y, 12)) return p; }
  return { x: at.x, y: at.y };
};
/** Some that live around here, a little stronger than usual. */
function trouble(w: OpenWorld, at: Point, n: number, far = 190) {
  if (w.enemies.length > 90) return;
  w.ambush(at, crowd(w, at, Math.round(n * (w.crew > 1 ? 1.5 : 1))), w.regionLevel(at) + TALE.levels, far);
}

export function startTale(w: OpenWorld, p: Player, f: Found) {
  if (f.chapter.kind === 'duel') { w.meetBeast(f.id, f); return; }
  if (w.tale) { if (w.tale.kind === 'feed' && w.tale.id === f.id) feedIt(w, p, w.tale); return; }
  const s: TaleRun = { id: f.id, n: f.n, kind: f.chapter.kind, x: f.x, y: f.y, t: 0, count: 0, at: { x: f.x, y: f.y }, to: { x: f.x, y: f.y }, breath: 0, spots: [], held: [0, 0], still: 0, statue: -1, stays: 0, foes: 3, idle: 0, ask: 0, order: [0, 1, 2], asked: [], verdict: 0 };
  w.tale = s;
  if (s.kind === 'lever') s.spots = [-1, 1].map((side) => ({ x: f.x + side * TALE.lever.apart, y: f.y }));
  if (s.kind === 'riddle') { s.spots = [0, 1, 2].map((i) => ({ x: f.x + (i - 1) * TALE.riddle.apart, y: f.y + 46 })); question(w, s); }
  if (s.kind === 'catch') s.to = around(w, f, 190);
  if (s.kind === 'push') {
    // As far away as the ground allows, so that there is something to roll.
    let best = 0;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      let d = 0;
      while (d < TALE.push.far && w.map.free(f.x + cos(a) * (d + 12), f.y + sin(a) * (d + 12), TALE.push.r)) d += 12;
      if (d > best) { best = d; s.at = { x: f.x + cos(a) * d, y: f.y + sin(a) * d }; }
    }
    s.to = { x: s.at.x, y: s.at.y };
  }
  tell(w, 'start', f.id, f, f.chapter.name, '');
  if (s.kind === 'feed') feedIt(w, p, s);
}

function feedIt(w: OpenWorld, p: Player, s: TaleRun) {
  const { food } = TALES[s.id].chapters[s.n];
  if (!food) return;
  // Friends share what they carry.
  const giver = (p.hero.food[food] ?? 0) > 0 ? p : w.players.find((q) => q.active && (q.hero.food[food] ?? 0) > 0);
  if (!giver) { tell(w, 'note', s.id, s, '', `還欠 ${TALE.feed.need - s.count} 份，這片大地的怪物會掉`); return; }
  giver.hero.food[food]!--;
  s.count++;
  s.idle = 0;
  w.events.push({ type: 'plate', x: s.x, y: s.y });
  if (s.count >= TALE.feed.need) finish(w, s);
}

function question(w: OpenWorld, s: TaleRun) {
  do s.ask = Math.floor(w.random() * RIDDLES.length); while (s.asked.includes(s.ask) && s.asked.length < RIDDLES.length);
  s.asked.push(s.ask);
  s.order = [0, 1, 2];
  for (let i = 2; i > 0; i--) { const k = Math.floor(w.random() * (i + 1)); [s.order[i], s.order[k]] = [s.order[k], s.order[i]]; }
  s.breath = TALE.riddle.think;
  s.verdict = 0;
}

function finish(w: OpenWorld, s: TaleRun) {
  const chapter = TALES[s.id].chapters[s.n];
  w.tale = null;
  w.tales[s.id] = s.n + 1;
  const level = w.regionLevel(s);
  w.gainXp(40 + level * 12);
  w.dropForAll(s.x, s.y + 26, level + 1, 2);
  w.shower(s.x, s.y, 3, 2, 12);
  for (const p of w.players) if (p.active) { w.gem(p); w.feat(p, 'tale'); }
  w.track = s.id;
  tell(w, 'step', s.id, s, chapter.done, TALES[s.id].chapters[s.n + 1].hint);
}
function drop(w: OpenWorld, s: TaleRun, why: string) { w.tale = null; tell(w, 'fail', s.id, s, why, '回到原處可以再試一次'); }

/** Pushes something that rolls, and keeps it out of walls. */
function roll(w: OpenWorld, s: TaleRun, up: Player[]) {
  for (const p of up) {
    const gap = dist(p, s.at);
    const reach = TALE.push.r + 9;
    if (gap >= reach || p.air > 0) continue;
    const a = gap > 0.5 ? angleTo(p, s.at) : p.facing;
    const by = (reach - gap) * TALE.push.speed;
    const [x, y] = [s.at.x + cos(a) * by, s.at.y + sin(a) * by];
    // Along the wall when straight on is not possible.
    if (w.map.free(x, y, TALE.push.r - 5)) s.at = { x, y };
    else if (w.map.free(x, s.at.y, TALE.push.r - 5)) s.at.x = x;
    else if (w.map.free(s.at.x, y, TALE.push.r - 5)) s.at.y = y;
    s.breath += by;
  }
}

export function stepTales(w: OpenWorld, here: Player[]) {
  listen(w, here);
  const s = w.tale;
  if (!s) return;
  const up = here.filter((p) => !p.downed);
  if (!up.some((p) => dist(p, s) < TALE.away || dist(p, s.at) < TALE.away)) { s.idle += STEP; if (s.idle > 4) { drop(w, s, '走得太遠了'); return; } } else if (s.kind !== 'feed') s.idle = 0;
  s.t += STEP;
  s.foes -= STEP;
  const due = (every: number) => { if (s.foes > 0) return false; s.foes += every; return true; };
  switch (s.kind) {
    case 'shade': {
      const k = TALE.shade;
      if (dist(s.at, s.to) < 8) s.to = around(w, s, 250, 90);
      const a = angleTo(s.at, s.to);
      s.at = { x: s.at.x + cos(a) * k.speed * STEP, y: s.at.y + sin(a) * k.speed * STEP };
      const under = up.some((p) => dist(p, s.at) < k.r);
      s.count = Math.max(0, s.count + (under ? STEP : -STEP * k.lose));
      if (s.t > 3 && due(k.foes)) trouble(w, s.at, 3, 150);
      if (s.count >= k.need) finish(w, s);
      else if (s.count === 0 && s.t > 14) drop(w, s, '雲飄走了');
      break;
    }
    case 'lever': {
      const k = TALE.lever;
      const on = s.spots.map((v) => up.some((p) => dist(p, v) < k.r && p.air === 0));
      if (s.statue >= 0 && (s.stays -= STEP) <= 0) s.statue = -1;
      // Alone: whoever stands still for a moment leaves somebody of stone behind.
      const mine = on.findIndex(Boolean);
      if (w.crew < 2 && mine >= 0 && s.statue !== mine) {
        s.still += STEP;
        if (s.still >= k.copy) { s.still = 0; s.statue = mine; s.stays = k.stays; w.events.push({ type: 'plate', x: s.spots[mine].x, y: s.spots[mine].y }); }
      } else s.still = 0;
      if (s.statue === mine && mine >= 0) s.stays = k.stays;
      s.held = s.spots.map((_, i) => (on[i] || s.statue === i ? 1 : 0));
      if (s.held[0] && s.held[1]) { s.count += STEP; if (Math.floor(s.count / 1.5) !== Math.floor((s.count - STEP) / 1.5)) w.events.push({ type: 'tick', x: s.x, y: s.y, high: false }); }
      if (due(k.every)) trouble(w, s, 4);
      if (s.count >= k.need) finish(w, s);
      break;
    }
    case 'catch': {
      const k = TALE.catch;
      const near = up.reduce<Player | null>((b, p) => (!b || dist(p, s.at) < dist(b, s.at) ? p : b), null);
      const scared = near && dist(near, s.at) < k.sees;
      // It can only run for so long. Then it has to sit down.
      if (s.breath < 0) { s.breath += STEP; if (s.breath >= 0) s.breath = 0; }
      else {
        if (scared && (s.breath += STEP) > k.run) s.breath = -k.rest;
        if (scared && (dist(s.at, s.to) < 20 || Math.round(s.t * 60) % 24 === 0)) {
          // Away from whoever is closest, but never out of the place.
          let best = -1e9;
          for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; const p = { x: s.at.x + cos(a) * 74, y: s.at.y + sin(a) * 74 }; if (!w.map.free(p.x, p.y, 10)) continue; const good = Math.min(...up.map((q) => dist(q, p))) - Math.max(0, dist(p, s) - 230) * 2; if (good > best) { best = good; s.to = p; } }
        } else if (!scared && dist(s.at, s.to) < 10) s.to = around(w, s, 200);
        const a = angleTo(s.at, s.to);
        const speed = (scared ? k.speed + k.faster * s.count : 40) * STEP;
        if (dist(s.at, s.to) > speed) s.at = { x: s.at.x + cos(a) * speed, y: s.at.y + sin(a) * speed };
      }
      if (near && s.t > 1.3 && dist(near, s.at) < k.r) {
        s.count++;
        w.events.push({ type: 'plate', x: s.at.x, y: s.at.y });
        if (s.count >= k.need) { finish(w, s); break; }
        tell(w, 'note', s.id, s.at, '', `捉到了！又溜走了（${s.count}／${k.need}）`);
        s.at = around(w, s, 220, 150);
        s.to = { ...s.at };
        s.breath = 0;
        trouble(w, s, 4);
      } else if (s.t > 100) drop(w, s, '牠回家睡覺了');
      break;
    }
    case 'guard': {
      const k = TALE.guard;
      if (due(k.every) && s.t < k.time - 6) trouble(w, s, 5 + Math.floor(s.t / 14), 210);
      let bites = 0;
      for (const e of w.enemies) {
        if (e.hidden || e.boss || dist(e, s) > 330) continue;
        // Whoever has nobody in front of them goes for the bed.
        if (!up.some((p) => dist(p, e) < 74) && e.state === 'move' && dist(e, s) > k.near - 12) { const a = angleTo(e, s); e.x += cos(a) * 96 * STEP; e.y += sin(a) * 96 * STEP; }
        if (dist(e, s) < k.near) bites++;
      }
      s.count += Math.min(3, bites) * k.bite * STEP;
      if (s.count >= k.hp) drop(w, s, '被窩被踩扁了');
      else if (s.t >= k.time) finish(w, s);
      break;
    }
    case 'riddle': {
      const k = TALE.riddle;
      s.breath -= STEP;
      if (s.verdict) { if (s.breath <= 0) question(w, s); break; }
      if (s.breath > 0) break;
      const stand = up.map((p) => s.spots.findIndex((v) => dist(p, v) < k.r));
      const right = stand.length > 0 && stand.every((i) => i >= 0 && s.order[i] === 0);
      s.breath = k.show;
      s.verdict = right ? 1 : -1;
      if (right) { s.count++; w.events.push({ type: 'plate', x: s.x, y: s.y }); if (s.count >= k.need) finish(w, s); }
      else { tell(w, 'note', s.id, s, '', WRONG[Math.floor(w.random() * WRONG.length)]); trouble(w, s, 5, 170); }
      break;
    }
    case 'push': {
      roll(w, s, up);
      if (due(TALE.push.every)) trouble(w, s.at, 3, 170);
      // Pushed into a corner: it finds its way back once it is left alone.
      if (up.some((p) => dist(p, s.at) < 60)) s.idle = 0; else if ((s.stays += STEP) > 9) { s.stays = 0; s.at = { ...s.to }; }
      if (dist(s.at, s) < TALE.push.need) finish(w, s);
      break;
    }
    case 'feed': if (!up.some((p) => dist(p, s) < 900) && (s.idle += STEP) > 60) w.dropTale(); break;
    case 'duel': break;
  }
}

/** How far along a chapter is, from 0 to 1, and what the meter says. */
export function taleMeter(s: TaleRun): [text: string, share: number, warn: boolean] {
  switch (s.kind) {
    case 'shade': return ['走在雲影裡', s.count / TALE.shade.need, false];
    case 'lever': return [s.held[0] && s.held[1] ? '兩個閥都扭住了' : '要同時扭住兩個閥', s.count / TALE.lever.need, !(s.held[0] && s.held[1])];
    case 'catch': return [s.breath < 0 ? '牠喘不過氣，快！' : `捉住牠 ${s.count} / ${TALE.catch.need}`, s.breath < 0 ? 1 : 1 - s.breath / TALE.catch.run, s.breath < 0];
    case 'guard': return [`守住被窩　還有 ${Math.ceil(TALE.guard.time - s.t)} 秒`, 1 - s.count / TALE.guard.hp, s.count > TALE.guard.hp * 0.6];
    case 'riddle': return [s.verdict ? (s.verdict > 0 ? '答對了！' : '答錯了') : `第 ${s.count + 1} 題，站到答案上`, s.verdict ? 1 : s.breath / TALE.riddle.think, s.verdict < 0 || (!s.verdict && s.breath < 4)];
    case 'push': return ['把井蓋推回印子上', 1 - Math.min(1, dist(s.at, s) / Math.max(1, dist(s.to, s))), false];
    case 'feed': return [`已經放了 ${s.count} / ${TALE.feed.need} 份`, s.count / TALE.feed.need, false];
    default: return ['', 0, false];
  }
}

/** News travels one at a time, and only while nothing else is going on. */
function listen(w: OpenWorld, here: Player[]) {
  if (Math.round(w.phaseT * 60) % 120 || w.phaseT < 6) return;
  const p = first(w);
  if (!p) return;
  hear(w, here);
  if (w.time < w.gossip) return;
  const id = BEAST_IDS.find((o) => w.tales[o] === undefined && isOut(w, o));
  if (!id) return;
  w.tales[id] = 0;
  w.track ??= id;
  w.gossip = w.time + 40;
  tell(w, 'heard', id, p, TALES[id].name, `${TALES[id].rumour}（在「${LANDS[TALES[id].chapters[0].land].name}」）`);
}

// ---- the one with the cart ----

const slotOf = (w: OpenWorld) => Math.floor(w.time / ROVER.stay);
/** Where he has put up his stall, if he is in this land at all. */
export function roverAt(w: OpenWorld): Point | null {
  if (w.known < ROVER.from || w.phase === 'lobby') return null;
  const slot = slotOf(w);
  if (slot <= w.rover.until || hash(slot, w.landIndex, 31) < 0.3) return null;
  const spots = clearings(w.land).slice(2);
  return spots[Math.floor(hash(slot, w.landIndex, 57) * spots.length)] ?? null;
}
export const roverWins = (w: OpenWorld) => w.wins['road/rover'] ?? 0;
/** What he says when he sees somebody, and to whom. */
export function grudge(w: OpenWorld): string {
  const wins = roverWins(w);
  const list = GRUDGES[Math.min(wins, GRUDGES.length - 1)];
  return list[(slotOf(w) + wins) % list.length];
}
function hear(w: OpenWorld, here: Player[]) {
  const at = roverAt(w);
  const slot = slotOf(w);
  if (!at || w.rover.heard === slot || !here.some((p) => dist(p, at) < ROVER.hears)) return;
  w.rover.heard = slot;
  w.events.push({ type: 'tale', state: 'heard', boss: 'rover', x: at.x, y: at.y, name: roverWins(w) ? '走鬼大王又出現了' : '附近有人在叫賣', text: '「魚蛋！熱辣辣嘅魚蛋！」地圖上有他的位置' });
}
/** He knows who it was. */
export function greet(w: OpenWorld, e: Enemy) {
  const { last } = w.rover;
  const wins = roverWins(w);
  w.events.push({ type: 'say', x: e.x, y: e.y - 60, text: wins > 1 && last >= 0 && w.crew > 1 && wins % 2 === 0 ? FINGER : grudge(w), who: e.id });
}
export function roverBeaten(w: OpenWorld) {
  w.rover.until = slotOf(w) + ROVER.skip;
  w.rover.last = w.finisher;
}
