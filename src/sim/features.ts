// Things to find off the road: camps, wells, races, cages and whatever else is worth a detour.
import { hypot } from './exact';
import { BELL, BIOME, EVENT, FEAST, FEAST_TIME, RACE, SPARKS, TOTEM, TOWER_SIGHT, WISH } from '../data/land';
import { RAISE } from '../data/gear';
import { STEP } from '../data/tuning';
import type { Feature, FeatureKind, Point } from './map';
import type { OpenWorld } from './openworld';
import { JOKES } from '../data/jokes';
import { hintOf } from './secrets';
import type { EnemyKind, Player } from './types';

const dist = (a: Point, b: Point) => hypot(a.x - b.x, a.y - b.y);

export interface Frenzy { index: number; t: number; wait: number; count: number }
export interface Race { index: number; next: number; t: number }
/** What is going on around the features right now. Not kept in a save. */
export interface FeatureState {
  /** World time from which each one can be used again. */
  ready: number[];
  frenzy: Frenzy | null;
  race: Race | null;
  /** Seconds each of the two bells keeps ringing, by feature. */
  bells: Record<number, [number, number]>;
  /** How often somebody has been talked to. */
  talk: Record<number, number>;
}
export const freshFeatures = (): FeatureState => ({ ready: [], frenzy: null, race: null, bells: {}, talk: {} });

const REACH: Partial<Record<FeatureKind, number>> = { fire: 38, well: 38, cage: 40, totem: 38, race: 34, dig: 26, tower: 42, smith: 40, folk: 40 };

/** Whether anything can still be done with it. */
export function usable(w: OpenWorld, i: number): boolean {
  const f = w.land.features[i];
  if (f.kind === 'house' || f.kind === 'bath' || f.kind === 'spark') return false;
  if (f.kind === 'smith' || f.kind === 'folk' || f.kind === 'well') return true;
  if (f.kind === 'fire' || f.kind === 'totem') return w.time >= (w.around.ready[i] ?? 0) && !w.around.frenzy;
  if (f.kind === 'race') return !w.found.has(i) && !w.around.race;
  return !w.found.has(i);
}

/** The feature a player could use from here, or -1. */
export function featureThing(w: OpenWorld, p: Player): number {
  return w.land.features.findIndex((f, i) => {
    if (f.kind === 'bells') return !w.found.has(i) && f.spots!.some((s) => dist(s, p) < 34);
    return dist(f, p) < (REACH[f.kind] ?? 0) && usable(w, i);
  });
}

export function useFeature(w: OpenWorld, p: Player, i: number) {
  const f = w.land.features[i];
  const level = w.regionLevel(f);
  const say = (text: string) => w.events.push({ type: 'feature', kind: f.kind, x: f.x, y: f.y, player: p.id, text });
  switch (f.kind) {
    case 'folk': {
      // First what they want to say, then something about the hidden place, then jokes without end.
      const talk = (w.around.talk[i] = (w.around.talk[i] ?? 0) + 1);
      const hint = talk % 3 === 2 ? hintOf(w) : null;
      if (hint) { say(`${f.name}壓低聲音：「${hint}」`); break; }
      if (talk === 1) { say(`${f.name}：「${f.text}」`); break; }
      say(`${f.name}：「${JOKES[Math.floor(w.random() * JOKES.length)]}」`);
      w.feat(p, 'joke');
      break;
    }
    case 'fire': {
      const meal = FEAST[Math.floor(w.random() * FEAST.length)];
      w.feast = { id: meal.id, left: FEAST_TIME };
      w.around.ready[i] = w.time + 100;
      for (const q of w.players) if (q.active && !q.downed) w.heal(q, w.maxHp(q) * 0.4);
      say(`${meal.name}煮好了：${meal.about}，三分鐘`);
      break;
    }
    case 'well': {
      if (p.hero.essence < WISH) { say(`許願要 ${WISH} 點精華`); break; }
      p.hero.essence -= WISH;
      const luck = w.random();
      if (luck < 0.38) { w.give(p, f.x, f.y + 26, level, 1); say('井裡浮起一件東西'); }
      else if (luck < 0.6) { w.shower(f.x, f.y + 20, 4, 4, 0); say('井水冒出許多光點'); }
      else if (luck < 0.8) { w.shower(f.x, f.y + 20, 0, 0, 8); say('井把精華吐了回來，還多了一些'); }
      else if (luck < 0.93) { w.raid(f, crowd(w, f, 8), level, 90); say('井裡的東西不太高興'); }
      else { w.give(p, f.x, f.y + 26, level + 1, 3); say('井水發出金光'); }
      break;
    }
    case 'cage': {
      if (w.enemies.some((e) => dist(e, f) < 230)) { say('先打敗看守'); break; }
      w.found.add(i);
      w.guest = 120;
      w.dropForAll(f.x, f.y + 26, level + 1, 2);
      w.shower(f.x, f.y, 2, 2, 5);
      say('牠會陪你們走一段路');
      break;
    }
    case 'totem':
      w.around.frenzy = { index: i, t: 0, wait: 0.6, count: 0 };
      w.around.ready[i] = w.time + 420;
      say(`圖騰醒了！怪物等級 ${level + EVENT.levels}，撐過去就有獎賞`);
      break;
    case 'race':
      w.around.race = { index: i, next: 0, t: RACE.first };
      w.events.push({ type: 'race', state: 'start', x: f.x, y: f.y });
      say('追上光點！');
      break;
    case 'bells': {
      const k = dist(f.spots![0], p) < dist(f.spots![1], p) ? 0 : 1;
      const ring = (w.around.bells[i] ??= [0, 0]);
      ring[k] = w.crew > 1 ? BELL.coop : BELL.solo;
      w.events.push({ type: 'plate', x: f.spots![k].x, y: f.spots![k].y });
      if (!ring[0] || !ring[1]) break;
      w.found.add(i);
      w.dropForAll(f.x, f.y, level + 1, 2);
      w.shower(f.x, f.y, 2, 2, 6);
      say('兩個聲音合在一起了');
      break;
    }
    case 'dig': {
      w.found.add(i);
      w.feat(p, 'dig');
      const luck = w.random();
      if (luck < 0.45) { w.shower(f.x, f.y, 1, 1, 6); say('挖到一把精華'); }
      else if (luck < 0.85) { w.dropForAll(f.x, f.y + 12, level, luck > 0.72 ? 2 : 1); say('土裡埋著東西'); }
      else { w.raid(f, crowd(w, f, 6), level, 40); say('挖到別人的家了'); }
      break;
    }
    case 'tower':
      w.found.add(i);
      w.uncover(f, TOWER_SIGHT);
      w.gainXp(10 + level * 4);
      say('附近的地形都看清楚了');
      break;
    case 'smith': {
      const { items, cost } = w.behind(p, RAISE.smith);
      if (!items.length) { say('身上的裝備都跟得上你，不用重鑄'); break; }
      const n = w.raiseWorn(p.id, RAISE.smith);
      if (!n) say(`全部重鑄要 ${cost} 點精華，現在連一件都不夠`);
      else if (n < items.length) say(`${n} 件重鑄到等級 ${p.level}，還有 ${items.length - n} 件精華不夠`);
      else say(`身上 ${n} 件裝備都重鑄到等級 ${p.level}`);
      break;
    }
  }
}

/** Small ones that belong to a place. */
export function crowd(w: OpenWorld, at: Point, n: number): EnemyKind[] {
  const { crowd: kinds } = BIOME[w.land.biomeAt(at)];
  return Array.from({ length: n }, () => kinds[Math.floor(w.random() * kinds.length)]);
}

export function stepFeatures(w: OpenWorld, here: Player[]) {
  const up = here.filter((p) => !p.downed);
  w.land.features.forEach((f, i) => {
    if (f.kind === 'bath') {
      for (const p of up) {
        if (dist(p, f) > 34) continue;
        p.hp = Math.min(w.maxHp(p), p.hp + w.maxHp(p) * 0.09 * STEP);
        p.mana = Math.min(w.maxMana(p), p.mana + w.maxMana(p) * 0.12 * STEP);
      }
    } else if (f.kind === 'spark' && !w.found.has(i)) {
      const p = up.find((q) => dist(q, f) < 22);
      if (!p) return;
      w.found.add(i);
      for (const q of w.players) q.sparks++;
      const left = SPARKS - (w.sparks % SPARKS);
      w.events.push({ type: 'feature', kind: 'spark', x: f.x, y: f.y, player: p.id, text: left === SPARKS ? '星露集滿了，得到一個技能點' : `星露：再 ${left} 顆就有技能點` });
    }
  });
  for (const ring of Object.values(w.around.bells)) for (const k of [0, 1]) ring[k] = Math.max(0, ring[k] - STEP);
  stepFrenzy(w);
  stepRace(w, up);
}

function stepFrenzy(w: OpenWorld) {
  const z = w.around.frenzy;
  if (!z) return;
  const f: Feature = w.land.features[z.index];
  z.t += STEP;
  z.wait -= STEP;
  const most = TOTEM.most * (w.crew > 1 ? 1.5 : 1);
  if (z.wait <= 0 && z.t < TOTEM.time && z.count < most && w.enemies.length < 90) {
    z.wait = TOTEM.every;
    const kinds = crowd(w, f, w.crew > 1 ? 4 : 3);
    // Something bigger every now and then.
    if (z.count % 12 < 3 && z.count > 4) kinds[0] = w.land.packs.find((p) => dist(p, f) < 1500)?.kinds[0] ?? 'moss';
    if (kinds[0] === 'thief' || kinds[0] === 'nest') kinds[0] = 'moss';
    w.ambush(f, kinds, w.regionLevel(f) + EVENT.levels, 190);
    z.count += kinds.length;
  }
  const over = z.t >= TOTEM.time || z.count >= most;
  if (!over || w.enemies.some((e) => e.awake && e.pack < 0 && dist(e, f) < TOTEM.r + 120)) return;
  w.around.frenzy = null;
  w.found.add(z.index);
  w.dropForAll(f.x, f.y + 30, w.regionLevel(f) + EVENT.levels, 2);
  w.dropForAll(f.x, f.y + 48, w.regionLevel(f) + EVENT.levels, 1);
  w.shower(f.x, f.y, 4, 4, 12);
  w.events.push({ type: 'feature', kind: 'totem', x: f.x, y: f.y, player: 0, text: '狂潮退了，圖騰吐出獎賞' });
}

function stepRace(w: OpenWorld, up: Player[]) {
  const r = w.around.race;
  if (!r) return;
  const f = w.land.features[r.index];
  const spot = f.spots![r.next];
  r.t -= STEP;
  if (r.t <= 0) {
    w.around.race = null;
    w.events.push({ type: 'race', state: 'lost', x: spot.x, y: spot.y });
    return;
  }
  if (!up.some((p) => dist(p, spot) < RACE.r)) return;
  r.next++;
  r.t = Math.min(r.t + RACE.each, RACE.first + 3);
  const won = r.next >= f.spots!.length;
  w.events.push({ type: 'race', state: won ? 'won' : 'light', x: spot.x, y: spot.y });
  if (!won) return;
  w.around.race = null;
  w.found.add(r.index);
  w.dropForAll(spot.x, spot.y + 16, w.regionLevel(f) + 1, 2);
  w.shower(spot.x, spot.y, 1, 1, 8);
}
