// How the last root of each land is found. Every land has its own way.
import { hypot } from './exact';
import { HOLD } from '../data/land';
import { STEP } from '../data/tuning';
import { hash } from './noise';
import type { Point } from './map';
import type { OpenWorld } from './openworld';
import type { Enemy, EnemyKind, Player } from './types';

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
}

export const freshQuest = (tasks: Point[]): QuestState => ({
  hold: tasks.map(() => 0), turned: 0, seen: tasks.map(() => false), lights: tasks.map(({ x, y }) => ({ x, y })), carry: null, wait: 4,
});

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
const levelOf = (w: OpenWorld) => w.threatLevel(w.plan.sites[w.plan.sites.length - 1].level - 1);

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
      q.hold[i] = Math.max(0, t + STEP * (near ? 0.85 + near * 0.15 : -1.2));
      if (q.hold[i] >= HOLD.time) { complete(w, i, tasks[i]); return; }
      if (q.hold[i] === 0) w.events.push({ type: 'feature', kind: 'fire', x: tasks[i].x, y: tasks[i].y, player: here[0].id, text: '火熄了，再點一次' });
      q.wait -= STEP;
      if (q.wait > 0) return;
      q.wait = HOLD.every;
      const big = q.hold[i] > HOLD.time * 0.45 && w.random() < 0.5;
      w.raid(tasks[i], [...(big ? (['crab'] as EnemyKind[]) : []), 'mite', 'puff', 'mite'], levelOf(w), 210);
    });
  }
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
