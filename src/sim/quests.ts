// How the last root of each land is found. Every land has its own way.
import { atan2, cos, hypot, sin } from './exact';
import { CLOCK, HOLD, SHEEP, STARFALL } from '../data/land';
import { STEP } from '../data/tuning';
import { hash } from './noise';
import type { Point } from './map';
import type { OpenWorld } from './openworld';
import type { Enemy, EnemyKind, Player } from './types';

const TAU = Math.PI * 2;
const dist = (a: Point, b: Point) => hypot(a.x - b.x, a.y - b.y);

/** The part of a task that is not kept in a save. */
export interface QuestState {
  /** Seconds each beacon has burned; 0 is out. */
  hold: number[];
  /** How far the dial has been turned, and which marks have been read. */
  turned: number;
  seen: boolean[];
  /** Where each light is now, and who carries which. */
  lights: Point[];
  carry: { by: 0 | 1; index: number } | null;
  /** Counts down to the next enemies. */
  wait: number;
  /** How often each clock has been set right, or how many stars have been caught. */
  count: number[];
  /** Which place stars fall on, or -1, and those on their way down. */
  sky: number;
  falls: { x: number; y: number; t: number; good: boolean }[];
  /** Whom each lost sheep walks behind, in the order they joined, and how long it still runs. */
  flock: { by: 0 | 1 | -1; since: number; fear: number }[];
  /** Health a moment ago, to notice when somebody is hit. */
  hp: [number, number];
}

export const freshQuest = (tasks: Point[]): QuestState => ({
  hold: tasks.map(() => 0), turned: 0, seen: tasks.map(() => false), lights: tasks.map(({ x, y }) => ({ x, y })), carry: null, wait: 4,
  count: tasks.map(() => 0), sky: -1, falls: [], flock: tasks.map(() => ({ by: -1 as const, since: 0, fear: 0 })), hp: [0, 0],
});

/** Where the hand of a clock points, and where its notch is. */
export const handOf = (w: OpenWorld, i: number) => { const n = Math.min(CLOCK.hits - 1, w.quest.count[i]); return w.time * CLOCK.speed[n] * (n % 2 ? -1 : 1) + i; };
export const notchOf = (w: OpenWorld, i: number) => hash(i, w.quest.count[i], w.plan.seed + w.cycle) * TAU;

/** The number of notches in each stone: a fixed shuffle of 1 to 4 for each playthrough. */
export function notches(w: OpenWorld): number[] {
  const order = w.land.tasks.map((_, i) => ({ i, k: hash(i, w.cycle, w.plan.seed) })).sort((a, b) => a.k - b.k);
  const out: number[] = [];
  order.forEach((o, n) => { out[o.i] = n + 1; });
  return out;
}

export const questDone = (w: OpenWorld) => {
  if (w.plan.quest.kind !== 'roots') return w.tasks.every(Boolean);
  return w.sites.slice(0, -1).every(Boolean);
};
const current = (w: OpenWorld) => w.tasks.indexOf(false);
const levelOf = (w: OpenWorld) => w.keenLevel(w.plan.sites[w.plan.sites.length - 1].level - 1);

export interface Goal extends Point {
  name: string;
  /** Index of a root, or -1. */
  index: number;
  away: number;
  /** What there is to do. */
  act: 'fight' | 'cut' | 'hold' | 'touch' | 'catch' | 'break' | 'take' | 'bring' | 'gate';
  /** Only roughly known: somewhere within this distance. */
  rough?: number;
  /** Shown in place of a direction. */
  hint?: string;
}

/** The next thing to do for this land's task, seen from a player. */
export function questGoal(w: OpenWorld, from: Player): Goal | null {
  const { quest } = w.plan;
  const { tasks } = w.land;
  const make = (p: Point, act: Goal['act'], extra: Partial<Goal> = {}): Goal => ({ x: p.x, y: p.y, name: quest.item, index: -1, away: dist(from, p), act, ...extra });
  const nearest = (fits: (i: number) => boolean) => tasks.map((_, i) => i).filter(fits).sort((a, b) => dist(from, tasks[a]) - dist(from, tasks[b]))[0];
  const i = current(w);
  if (quest.kind === 'roots' || i < 0) return null;
  if (quest.kind === 'trail') return make(tasks[i], 'cut', { hint: '跟著地上的蛛絲走' });
  if (quest.kind === 'beacons') return make(tasks[nearest((n) => !w.tasks[n])], 'hold');
  if (quest.kind === 'furnaces') return make(tasks[nearest((n) => !w.tasks[n])], 'break');
  if (quest.kind === 'hare') {
    const hare = w.enemies.find((e) => e.task === i);
    return hare ? make(hare, 'catch') : make(tasks[i], 'catch', { rough: 420, hint: '在這一帶找月影兔' });
  }
  if (quest.kind === 'dial') {
    const marks = notches(w);
    const unseen = nearest((n) => !w.quest.seen[n]);
    const next = marks.indexOf(w.quest.turned + 1);
    if (w.quest.seen[next]) return make(tasks[next], 'touch', { name: `刻著${'一二三四'[w.quest.turned]}道痕的石柱` });
    return make(tasks[unseen], 'touch', { hint: '先看清每根石柱有幾道刻痕' });
  }
  if (quest.kind === 'clocks') return make(tasks[nearest((n) => !w.tasks[n])], 'touch', { hint: `指針轉到金色缺口時按使用鍵` });
  if (quest.kind === 'stars') return w.quest.sky >= 0 ? make(tasks[w.quest.sky], 'catch', { name: '流星', hint: `已接住 ${w.quest.count[w.quest.sky]} / ${STARFALL.need}` }) : make(tasks[nearest((n) => !w.tasks[n])], 'touch', { hint: '啟動觀星台，接住落下的流星' });
  if (quest.kind === 'sheep') {
    const lost = nearest((n) => !w.tasks[n] && w.quest.flock[n].by < 0);
    return lost === undefined ? make(w.land.home, 'bring', { name: '羊圈' }) : make(w.quest.lights[lost], 'take');
  }
  if (w.quest.carry) return make(w.land.home, 'bring', { name: '火盆' });
  const light = nearest((n) => !w.tasks[n]);
  return make(w.quest.lights[light], 'take');
}

/** Whether a player standing here can do something about the task. */
export function questThing(w: OpenWorld, p: Player): number {
  const { kind } = w.plan.quest;
  const near = (at: Point, i: number) => !w.tasks[i] && dist(p, at) < 42;
  if (kind === 'trail') { const i = current(w); return i >= 0 && near(w.land.tasks[i], i) ? i : -1; }
  if (kind === 'beacons') return w.land.tasks.findIndex((t, i) => near(t, i) && w.quest.hold[i] === 0);
  if (kind === 'dial') return questDone(w) ? -1 : w.land.tasks.findIndex((t) => dist(p, t) < 42);
  if (kind === 'clocks') return w.quest.wait > 0 ? -1 : w.land.tasks.findIndex((t, i) => !w.tasks[i] && dist(p, t) < 62);
  if (kind === 'stars') return w.quest.sky >= 0 ? -1 : w.land.tasks.findIndex((t, i) => !w.tasks[i] && dist(p, t) < 62);
  if (kind === 'lights') return w.quest.carry ? -1 : w.quest.lights.findIndex(near);
  return -1;
}

function complete(w: OpenWorld, i: number, at: Point) {
  w.tasks[i] = true;
  const level = levelOf(w);
  w.gainXp(20 + level * 9);
  w.dropForAll(at.x, at.y + 24, level, 1);
  w.shower(at.x, at.y, 2, 2, 5);
  w.events.push({ type: 'task', index: i, done: questDone(w) });
}

/** The interact key on one of the places. */
export function questUse(w: OpenWorld, p: Player, i: number) {
  const { kind } = w.plan.quest;
  const at = w.land.tasks[i];
  if (kind === 'trail') {
    complete(w, i, at);
    w.raid(at, ['mimic', 'mite', 'mite', 'mite', 'mite', 'mite', 'mite', ...(i % 2 ? (['shade'] as EnemyKind[]) : [])], levelOf(w), 70);
  } else if (kind === 'beacons') {
    w.quest.hold[i] = 0.01;
    w.quest.wait = 1.2;
    w.events.push({ type: 'feature', kind: 'fire', x: at.x, y: at.y, player: p.id, text: '守在光圈裡，直到火燒旺' });
  } else if (kind === 'dial') {
    const marks = notches(w);
    w.quest.seen[i] = true;
    if (marks[i] <= w.quest.turned) return;
    if (marks[i] === w.quest.turned + 1) {
      w.quest.turned++;
      if (w.quest.turned === marks.length) w.tasks.forEach((_, n) => complete(w, n, w.land.tasks[n]));
      else w.events.push({ type: 'plate', x: at.x, y: at.y });
      return;
    }
    w.quest.turned = 0;
    w.events.push({ type: 'feature', kind: 'totem', x: at.x, y: at.y, player: p.id, text: '順序錯了，影子醒來了' });
    w.raid(at, ['shade', 'shade', 'mite', 'mite', 'mite', 'mite', 'mite'], levelOf(w), 90);
  } else if (kind === 'clocks') {
    const off = handOf(w, i) - notchOf(w, i);
    w.quest.wait = CLOCK.wait;
    if (Math.abs(atan2(sin(off), cos(off))) < CLOCK.near) {
      w.quest.count[i]++;
      w.events.push({ type: 'plate', x: at.x, y: at.y });
      if (w.quest.count[i] >= CLOCK.hits) complete(w, i, at);
      return;
    }
    w.quest.count[i] = 0;
    w.events.push({ type: 'feature', kind: 'totem', x: at.x, y: at.y, player: p.id, text: '不準時，發條兵來了' });
    if (w.enemies.filter((e) => e.awake && dist(e, at) < 420).length < 8) w.raid(at, ['cog', 'mite', 'mite', 'mite'], levelOf(w), 110);
  } else if (kind === 'stars') {
    w.quest.sky = i;
    w.quest.wait = 0.6;
    w.events.push({ type: 'feature', kind: 'spark', x: at.x, y: at.y, player: p.id, text: '站到金色圈裡接流星，紅色的要避開' });
  } else if (kind === 'lights') {
    w.quest.carry = { by: p.id, index: i };
    w.quest.wait = 5;
    w.events.push({ type: 'feature', kind: 'spark', x: p.x, y: p.y, player: p.id, text: '把餘光帶到最後的神龕前' });
  }
}

/** Something that stood for a part of the task was beaten. */
export function questKilled(w: OpenWorld, e: Enemy) {
  if (e.task >= 0 && !w.tasks[e.task]) complete(w, e.task, e);
}

export function stepQuest(w: OpenWorld, here: Player[]) {
  const { kind } = w.plan.quest;
  if (kind === 'roots' || questDone(w)) return;
  const q = w.quest;
  const { tasks } = w.land;
  const up = here.filter((p) => !p.downed);
  const close = (at: Point, r: number) => up.some((p) => dist(p, at) < r);
  if (kind === 'dial') tasks.forEach((t, i) => { if (close(t, 110)) q.seen[i] = true; });
  if (kind === 'hare' || kind === 'furnaces') {
    tasks.forEach((t, i) => {
      if (w.tasks[i] || (kind === 'hare' && i !== current(w)) || !close(t, 640) || w.enemies.some((e) => e.task === i)) return;
      const e = w.settleEnemy(kind === 'hare' ? 'thief' : 'furnace', t.x, t.y, levelOf(w));
      e.task = i;
      e.name = kind === 'hare' ? '月影兔' : `第${'一二三'[i]}熔爐`;
      if (w.crew > 1) e.hp = e.maxHp = Math.round(e.maxHp * 1.7);
      if (kind === 'furnaces') w.raid(t, ['imp', 'imp', 'puff', 'puff', 'bat', 'bat'], levelOf(w), 80);
      else w.raid(t, ['bat', 'bat', 'puff'], levelOf(w), 70);
    });
  }
  if (kind === 'beacons') {
    q.hold.forEach((t, i) => {
      if (t === 0 || w.tasks[i]) return;
      const near = up.filter((p) => dist(p, tasks[i]) < HOLD.r).length;
      q.hold[i] = Math.max(0, t + STEP * (near ? 0.85 + near * 0.15 : -HOLD.fade));
      if (q.hold[i] >= HOLD.time) { complete(w, i, tasks[i]); return; }
      if (q.hold[i] === 0) w.events.push({ type: 'feature', kind: 'fire', x: tasks[i].x, y: tasks[i].y, player: here[0].id, text: '火熄了，再點一次' });
      q.wait -= STEP;
      if (q.wait > 0) return;
      q.wait = HOLD.every;
      const big = q.hold[i] > HOLD.time * 0.45 && w.random() < 0.5;
      w.raid(tasks[i], [...(big ? (['crab'] as EnemyKind[]) : []), 'mite', 'puff', 'mite'], levelOf(w), 210);
    });
  }
  if (kind === 'clocks') q.wait = Math.max(0, q.wait - STEP);
  if (kind === 'stars') starfall(w, up);
  if (kind === 'sheep') herd(w, up);
  if (kind === 'lights' && q.carry) {
    const p = w.players[q.carry.by];
    const { index } = q.carry;
    q.lights[index] = { x: p.x, y: p.y };
    if (!p.active || p.downed) { q.carry = null; return; }
    if (dist(p, w.land.home) < 62) {
      q.carry = null;
      complete(w, index, w.land.home);
      return;
    }
    q.wait -= STEP;
    if (q.wait > 0) return;
    q.wait = 9;
    if (w.enemies.filter((e) => e.awake && dist(e, p) < 420).length < 8) w.raid(p, ['shade', 'bat', 'mite', 'mite'], levelOf(w), 200);
  }
}

/** Stars come down around the place. Golden ones want to be caught, red ones do not. */
function starfall(w: OpenWorld, up: Player[]) {
  const q = w.quest;
  if (q.sky < 0) return;
  const at = w.land.tasks[q.sky];
  if (!up.some((p) => dist(p, at) < STARFALL.leave)) { q.sky = -1; q.falls = []; return; }
  q.wait -= STEP;
  if (q.wait <= 0) {
    q.wait = STARFALL.every * (w.crew > 1 ? 0.75 : 1);
    const a = w.random() * TAU;
    const d = 20 + w.random() * (STARFALL.spread - 20);
    q.falls.push({ x: at.x + cos(a) * d, y: at.y + sin(a) * d, t: 0, good: w.random() < STARFALL.good });
  }
  for (const f of q.falls) {
    f.t += STEP;
    if (f.t < STARFALL.fall) continue;
    const under = up.filter((p) => dist(p, f) < STARFALL.r);
    w.events.push({ type: 'slam', x: f.x, y: f.y, r: f.good ? 18 : STARFALL.r });
    if (!f.good) { for (const p of under) if (w.hurtPlayer(p, w.maxHp(p) * 0.22, f, 160)) q.count[q.sky] = Math.max(0, q.count[q.sky] - 1); continue; }
    if (!under.length) continue;
    q.count[q.sky]++;
    w.events.push({ type: 'plate', x: f.x, y: f.y });
  }
  q.falls = q.falls.filter((f) => f.t < STARFALL.fall);
  if (q.count[q.sky] < STARFALL.need) return;
  complete(w, q.sky, at);
  q.sky = -1;
  q.falls = [];
}

/** Sheep follow whoever has touched them. A blow scares off the last one of the line. */
function herd(w: OpenWorld, up: Player[]) {
  const q = w.quest;
  const { tasks, home } = w.land;
  for (const p of w.players) {
    const line = q.flock.map((f, i) => ({ f, i })).filter(({ f, i }) => f.by === p.id && !w.tasks[i]).sort((a, b) => a.f.since - b.f.since);
    const last = line[line.length - 1];
    if (last && (!p.active || p.downed || p.hp < q.hp[p.id] - 1)) {
      last.f.by = -1;
      last.f.fear = 1;
      w.events.push({ type: 'feature', kind: 'dig', x: q.lights[last.i].x, y: q.lights[last.i].y, player: p.id, text: '一隻羊嚇跑了' });
      line.pop();
    }
    q.hp[p.id] = p.hp;
    let before: Point = p;
    for (const { i } of line) {
      const s = q.lights[i];
      const far = dist(s, before);
      if (far > SHEEP.apart) {
        const go = Math.min(far - SHEEP.apart, (SHEEP.speed + Math.max(0, far - 120) * 2) * STEP);
        q.lights[i] = { x: s.x + ((before.x - s.x) / far) * go, y: s.y + ((before.y - s.y) / far) * go };
      }
      before = q.lights[i];
      if (dist(before, home) < SHEEP.fold || (dist(p, home) < SHEEP.fold && dist(before, home) < 200)) { q.flock[i].by = -1; complete(w, i, home); }
    }
  }
  q.flock.forEach((f, i) => {
    if (w.tasks[i] || f.by >= 0) return;
    const s = q.lights[i];
    if (f.fear > 0) {
      const far = dist(s, tasks[i]);
      const go = Math.min(far, SHEEP.flee * STEP);
      if (far > 1) q.lights[i] = { x: s.x + ((tasks[i].x - s.x) / far) * go, y: s.y + ((tasks[i].y - s.y) / far) * go };
      f.fear -= STEP;
      // It only stops where somebody can get to it.
      if (f.fear <= 0 && far > 20 && !w.map.free(q.lights[i].x, q.lights[i].y, 18)) f.fear = STEP;
      return;
    }
    const p = up.find((o) => dist(o, s) < SHEEP.touch);
    if (!p) return;
    f.by = p.id;
    f.since = w.time;
    w.events.push({ type: 'plate', x: s.x, y: s.y });
    w.raid(s, ['puff', 'puff', 'bat', 'bat', ...(i % 2 ? (['moth'] as EnemyKind[]) : [])], levelOf(w), 190);
  });
}
