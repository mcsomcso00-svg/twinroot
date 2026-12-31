// Free exploration on top of the combat rules: several lands with packs, shrines, chests, vaults, traps and bosses.
import { atan2, cos, hypot, sin } from './exact';
import {
  BIOME, BOMB, FLOW, CHEST_REWARDS, CLEANSE, CYCLE_LEVELS, DAY, ELITE, EVENT, FOG, HARD, LANDS, PLATE, REWARD, RING, ROAM, SITE_REST, SPARKS, SPRING, SWARM, TRAP,
  foeScale, tradePrice, type Reward, type Trial,
} from '../data/land';
import { GROWTH, LAGGING, LOOT, XP } from '../data/gear';
import { DROPS, ENEMIES, LEASH, SMALL, STEP } from '../data/tuning';
import { marksOf, REMATCH, type MarkId } from '../data/bosses';
import { TRAIT } from '../data/traits';
import { bestow, traitChance } from './traits';
import { crowd, featureThing, freshFeatures, stepFeatures, useFeature, type FeatureState } from './features';
import { freshQuest, questDone, questGoal, questKilled, questThing, questUse, stepQuest, type Goal, type QuestState } from './quests';
import { itemScore, readHero, rollItem, slotOf } from './gear';
import { openLand, type Biome, type Land, type Obstacle, type Point, type Trap } from './map';
import type { BossId, Character, Enemy, EnemyKind, Hero, Item, Player, SkillId, Stats } from './types';
import { World } from './world';

const dist = (a: Point, b: Point) => hypot(a.x - b.x, a.y - b.y);

interface PackState { live: boolean; readyAt: number; beaten: boolean }

/** What has been found and done in one land. */
export interface Place {
  shrines: boolean[];
  respawn: number;
  chests: boolean[];
  sites: boolean[];
  altars: boolean[];
  /** Named enemies already beaten. */
  hunts: string[];
  /** Parts of the land's task that are done. */
  tasks: boolean[];
  /** Things off the road already used up, by index. */
  found: number[];
  explored: number[];
}

/** What is kept between visits. */
export interface Save {
  version: 5;
  land: number;
  /** Furthest land that has been opened. */
  unlocked: number;
  /** 0 is the first playthrough. */
  cycle: number;
  /** True once the last boss of this playthrough is beaten. */
  finished: boolean;
  hard: number;
  places: (Place | null)[];
  bonus: World['bonus'];
  time: number;
  level: number;
  xp: number;
  /** Star dew collected in all playthroughs. */
  sparks: number;
  /** How often each boss has been beaten, by land and root. Every win makes the next fight harder. */
  wins: Record<string, number>;
  /** The furthest land ever reached, in any playthrough. */
  known: number;
  heroes: [Hero, Hero];
  stats: [Stats, Stats];
}

/** Version 4 is the same, with the lands built in another way. */
type Save4 = Omit<Save, 'version' | 'wins' | 'known'> & { version: 4 };
/** In version 3 the lands were smaller and laid out differently. */
type Save3 = Omit<Save, 'version' | 'sparks' | 'wins' | 'known'> & { version: 3 };

/** Versions 1 and 2 knew one land with other fights in it. */
interface OldSave { version: 1 | 2; sites: boolean[]; explored: number[]; time: number; level?: number; xp?: number; heroes?: [Hero, Hero] }

export const bossKey = (land: number, site: number) => `${LANDS[land].id}/${LANDS[land].sites[site].id}`;

/** Turns whatever was stored into a current save, or null when it cannot be used. */
export function readSave(raw: unknown): Save | null {
  const s = raw as Save | Save4 | Save3 | OldSave | null;
  if (!s || typeof s !== 'object') return null;
  if (s.version === 5) return Array.isArray(s.places) && LANDS[s.land] ? { ...s, wins: s.wins ?? {}, known: Math.max(s.known ?? 0, s.land, s.unlocked) } : null;
  // The lands have been rebuilt. Roots, altars, shrines and tasks stand where they did, but chests and paths do not.
  if (s.version === 4) {
    if (!Array.isArray(s.places) || !LANDS[s.land]) return null;
    const wins: Save['wins'] = {};
    // Whoever has been through everything before has beaten them all.
    if (s.cycle > 0) LANDS.forEach((l, i) => l.sites.forEach((_, n) => { wins[bossKey(i, n)] = s.cycle; }));
    s.places.forEach((p, i) => p?.sites.forEach((done, n) => { if (done && LANDS[i]?.sites[n]) wins[bossKey(i, n)] = s.cycle + 1; }));
    return {
      ...s, version: 5, wins, known: s.cycle > 0 || s.finished ? LANDS.length - 1 : Math.max(s.land, s.unlocked),
      places: s.places.map((p) => p && { ...p, chests: [], found: [], explored: [] }),
    };
  }
  // Places have moved, so finding things starts over. Everything the players own stays.
  if (s.version === 3) return LANDS[s.land] ? { ...s, version: 5, places: [], sparks: 0, wins: {}, known: Math.max(s.land, s.unlocked) } : null;
  if ((s.version !== 1 && s.version !== 2) || !Array.isArray(s.sites)) return null;
  const done = s.sites.filter(Boolean).length;
  // Every root has a new boss now, so the roots and chests start over. Heroes keep everything they had.
  return {
    version: 5, sparks: 0, wins: {}, known: 0, land: 0, unlocked: done === s.sites.length ? 1 : 0, cycle: 0, finished: false, hard: 1, places: [],
    bonus: { hp: 0, stamina: 0, power: 0, potions: 0 }, time: s.time || 0,
    // Saves from before levels existed start further along for each root already cleansed.
    level: s.level ?? 1 + done * 3, xp: s.xp ?? 0, heroes: [readHero(s.heroes?.[0]), readHero(s.heroes?.[1])],
    stats: [emptyStats(), emptyStats()],
  };
}

/** The same journey, with what its hero has won while visiting a friend. */
export const cameHome = (own: Save, c: Character): Save => ({ ...own, level: c.level, xp: c.xp, sparks: c.sparks, heroes: [c.hero, own.heroes[1]] });
/** Whether anything has happened in it that is worth showing. */
export const begun = (s: Save | null): s is Save => !!s && (s.time > 60 || s.level > 1 || s.xp > 0);

const emptyStats = (): Stats => ({ kills: 0, damage: 0, revives: 0, downs: 0 });

/** Something the interact key works on. */
export interface Thing extends Point { kind: 'gate' | 'altar' | 'merchant' | 'shrine' | 'stone' | 'feature' | 'task' | 'root'; index: number }

/** How much more a monster teaches with every level. */
const XP_GROWTH = 0.25;
/** Extra potions stop here; later ones turn into health. */
const MOST_POTIONS = 3;

export class OpenWorld extends World {
  land!: Land;
  landIndex = 0;
  unlocked = 0;
  cycle = 0;
  finished = false;
  shrines: boolean[] = [];
  respawn = 0;
  chests: boolean[] = [];
  sites: boolean[] = [];
  altars: boolean[] = [];
  tasks: boolean[] = [];
  quest: QuestState = freshQuest([]);
  /** Features that are used up. */
  found = new Set<number>();
  around: FeatureState = freshFeatures();
  get sparks() { return this.players[0].sparks; }
  set sparks(v) { for (const p of this.players) if (!p.visitor) p.sparks = v; }
  wins: Record<string, number> = {};
  known = 0;
  /** Food by the fire: what it was and how long it lasts. */
  feast: { id: string; left: number } | null = null;
  private swarmT = SWARM.first;
  /** Index of the root or the altar being fought for, or -1. */
  site = -1;
  altar = -1;
  /** The boss of this root has been beaten before and is fought again for its own sake. */
  rematch = false;
  region: Biome | null = null;
  /** Seconds played, which also drives day and night. */
  time = DAY * 0.12;
  fogW = 0;
  fogH = 0;
  explored = new Uint8Array(0);
  /** Things already broken, by index. */
  broken = new Set<number>();
  /** Seconds each stone plate stays down, two for every vault. */
  plates: [number, number][] = [];
  /** Bombs about to go off. */
  fuses: { index: number; t: number; by: 0 | 1 }[] = [];
  private hunts: string[] = [];
  private places: (Place | null)[] = [];
  /** Counts how often another journey has taken the place of this one. */
  journey = 0;
  /** Who usually plays second here, while a friend has taken their place. */
  private resting: { hero: Hero; stats: Stats } | null = null;
  private packs: PackState[] = [];
  private propAt: Obstacle[] = [];

  constructor(seed = 1, save?: Save | null) {
    super(seed, openLand(save?.land ?? 0).map);
    if (save) this.restore(save);
    else this.enter(0);
  }

  get plan() { return this.land.plan; }
  /** How many are playing. */
  get crew() { return this.players.filter((p) => p.active).length; }
  override points(p: Player) { return super.points(p) + Math.floor(p.sparks / SPARKS); }

  // ---- progress ----

  private note(): Place {
    const explored: number[] = [];
    this.explored.forEach((v, i) => { if (v) explored.push(i); });
    return { shrines: [...this.shrines], respawn: this.respawn, chests: [...this.chests], sites: [...this.sites], altars: [...this.altars], hunts: [...this.hunts], tasks: [...this.tasks], found: [...this.found], explored };
  }

  save(): Save {
    const second = this.resting ?? this.players[1];
    const places = LANDS.map((_, i) => (i === this.landIndex ? this.note() : this.places[i] ?? null));
    return {
      version: 5, sparks: this.sparks, wins: { ...this.wins }, known: this.known, land: this.landIndex, unlocked: this.unlocked, cycle: this.cycle, finished: this.finished, hard: this.hard, places,
      bonus: { ...this.bonus }, time: this.time, level: this.level, xp: this.xp,
      heroes: [this.players[0].hero, second.hero], stats: [this.players[0].stats, second.stats],
    };
  }

  private restore(s: Save) {
    this.places = [...s.places];
    this.unlocked = s.unlocked;
    this.cycle = s.cycle;
    this.finished = s.finished;
    this.hard = HARD[s.hard] ? s.hard : 1;
    this.bonus = { ...this.bonus, ...s.bonus };
    this.time = s.time;
    this.level = Math.max(1, s.level);
    this.sparks = s.sparks;
    this.wins = { ...s.wins };
    this.known = s.known;
    this.xp = s.xp;
    this.players.forEach((p, i) => { p.hero = readHero(s.heroes?.[i]); });
    this.enter(s.land);
    this.reset();
    this.players.forEach((p, i) => { p.stats = { ...emptyStats(), ...s.stats?.[i] }; });
  }

  /** Puts another journey in place of this one. The object stays the same, so everything that shows it keeps working. */
  become(save: Save | null, seed: number, firstId = this.nextId) {
    const journey = this.journey + 1;
    Object.assign(this, new OpenWorld(seed, save), { journey });
    // Numbers from before never come back, so no picture is mistaken for a new thing.
    this.nextId = firstId;
  }

  /** A friend comes in with their own hero and plays second. */
  welcome(c: Character) {
    const p = this.players[1];
    this.resting ??= { hero: p.hero, stats: p.stats };
    Object.assign(p, c, { visitor: true, played: false, hand: 0, stats: emptyStats() });
    this.refresh(p);
  }

  /** The friend goes home. Whoever usually plays second is back. */
  farewell() {
    this.leave(1);
    if (!this.resting) return;
    const p = this.players[1];
    const { level, xp, sparks } = this.players[0];
    Object.assign(p, this.resting, { level, xp, sparks, visitor: false, played: false, hand: 0 });
    this.resting = null;
    this.loot = this.loot.filter((l) => l.owner === 0);
    this.refresh(p);
  }

  /** What a player takes home. */
  character(id: 0 | 1): Character {
    const { hero, level, xp, sparks } = this.players[id];
    return { hero, level, xp, sparks };
  }

  /** How far above the level of this journey a visitor is. What they win suits their own level, just as at home. */
  private apart(p: Player) { return p.visitor ? p.level - this.level : 0; }

  /** Loads a land and what was done there before. */
  private enter(index: number) {
    const land = openLand(index);
    const { plan } = land;
    this.landIndex = index;
    this.known = Math.max(this.known, index);
    this.land = land;
    this.map = land.map;
    this.region = null;
    this.propAt = [];
    for (const o of land.map.obstacles) if (o.kind === 'prop') this.propAt[o.index!] = o;
    const old = this.places[index];
    this.shrines = land.shrines.map((_, i) => i === 0 || !!old?.shrines[i]);
    this.respawn = old && this.shrines[old.respawn] ? old.respawn : 0;
    this.chests = land.chests.map((_, i) => !!old?.chests[i]);
    this.sites = plan.sites.map((_, i) => !!old?.sites[i]);
    this.altars = plan.altars.map((_, i) => !!old?.altars[i]);
    this.hunts = [...(old?.hunts ?? [])];
    this.tasks = land.tasks.map((_, i) => !!old?.tasks?.[i]);
    this.found = new Set((old?.found ?? []).filter((i) => i < land.features.length));
    this.fogW = Math.ceil(plan.w / FOG);
    this.fogH = Math.ceil(plan.h / FOG);
    this.explored = new Uint8Array(this.fogW * this.fogH);
    old?.explored.forEach((i) => { if (i < this.explored.length) this.explored[i] = 1; });
    this.packs = land.packs.map(() => ({ live: false, readyAt: 0, beaten: false }));
    this.around = freshFeatures();
    this.clearLand();
  }

  /** Moves everyone to another land, arriving at the gate that leads back. */
  travel(to: number) {
    const from = this.landIndex;
    this.places[from] = this.note();
    this.enter(to);
    const back = this.plan.gates.find((g) => g.to === from);
    this.place(back && to < from ? { x: back.x, y: back.y + 46 } : this.spawnPoint());
    this.restoreAll();
    this.events.push({ type: 'travel', to });
  }

  /** Sets both players down side by side. */
  private place(at: Point) {
    for (const p of this.players) {
      p.x = at.x + (p.id ? 16 : -16);
      p.y = at.y;
      p.kx = p.ky = p.air = p.dodge = p.swing = p.shot = 0;
      p.thrown = null;
      p.slam = null;
      this.contain(p, 7);
      p.px = p.safeX = p.x;
      p.py = p.safeY = p.y;
      p.invuln = 1;
    }
  }

  /** Starts over with stronger enemies and better finds. Levels, gear and skills stay. */
  newCycle() {
    this.cycle++;
    this.unlocked = 0;
    this.finished = false;
    this.places = [];
    this.time = DAY * 0.12;
    const joined = this.players.map((p) => p.active);
    this.enter(0);
    this.reset();
    this.players.forEach((p, i) => { p.played = joined[i]; });
    this.setPhase('explore');
    this.events.push({ type: 'travel', to: 0 });
  }

  /** Closes the ending and goes back to walking around. */
  onward() {
    if (this.phase === 'won') this.setPhase('explore');
  }

  /** What was done in this playthrough, over all lands. */
  tally() {
    const all = LANDS.map((_, i) => (i === this.landIndex ? this.note() : this.places[i]));
    const count = (key: 'chests' | 'sites' | 'altars') => all.reduce((n, p) => n + (p ? p[key].filter(Boolean).length : 0), 0);
    return {
      minutes: Math.max(0, Math.round((this.time - DAY * 0.12) / 60)),
      chests: count('chests'), chestsAll: LANDS.reduce((n, l) => n + l.counts.chests + l.counts.vaults, 0),
      sites: count('sites'), sitesAll: LANDS.reduce((n, l) => n + l.sites.length, 0),
      altars: count('altars'), altarsAll: LANDS.reduce((n, l) => n + l.altars.length, 0),
      hunts: all.reduce((n, p) => n + (p?.hunts.length ?? 0), 0), huntsAll: LANDS.reduce((n, l) => n + l.counts.hunts.length, 0),
    };
  }

  get cleansed() {
    return this.sites.filter(Boolean).length;
  }

  /** The last root of a land stays closed until the land's task is done. */
  open(index: number): boolean {
    // Lands known from an earlier journey can be visited at any time, but their roots wait for their turn.
    return this.landIndex <= this.unlocked && !this.sites[index] && (index < this.sites.length - 1 || questDone(this));
  }
  get ready() { return questDone(this); }

  gateOpen(index: number): boolean {
    const g = this.plan.gates[index];
    return !g.locked || this.unlocked >= g.to || this.sites[this.sites.length - 1];
  }

  /** Levels of everything rise with each new playthrough. */
  threatLevel(level: number) {
    return level + this.cycle * CYCLE_LEVELS;
  }

  /** The fight that has closed the way out. */
  get trial(): (Trial & { r: number }) | null {
    if (this.site >= 0) {
      const s = this.plan.sites[this.site];
      if (!this.rematch) return { ...s, r: RING.site };
      const elites = this.marks.has('guard') ? [{ kind: 'sentry' as const, name: '左衛' }, { kind: 'horn' as const, name: '右衛' }] : undefined;
      return { ...s, waves: [{ bosses: s.waves.flatMap((v) => v.bosses ?? []), elites }], r: RING.site };
    }
    if (this.altar >= 0) return { ...this.plan.altars[this.altar], r: RING.altar };
    return null;
  }

  override get field(): Point & { r: number } {
    return this.trial ?? super.field;
  }

  /** Where to go next: what the land's task asks for, then the last root, then the gate onward. */
  get goal(): Goal | null {
    const from = this.players.find((p) => p.active);
    if (!from) return null;
    const task = questGoal(this, from);
    if (task) return task;
    let best: Goal | null = null;
    let bestRank = Infinity;
    const last = this.plan.sites.length - 1;
    for (const [index, s] of this.plan.sites.entries()) {
      // Only the first land needs all of its roots.
      if (!this.open(index) || (index < last && this.plan.quest.kind !== 'roots')) continue;
      const away = dist(from, s);
      const rank = away < 900 ? away : s.level * 10000 + away;
      if (rank >= bestRank) continue;
      best = { x: s.x, y: s.y, name: s.name, index, away, act: 'fight' };
      bestRank = rank;
    }
    const gate = this.plan.gates.find((g) => g.to > this.landIndex);
    if (!best && gate) best = { x: gate.x, y: gate.y, name: LANDS[gate.to].name, index: -1, away: dist(from, gate), act: 'gate' };
    return best;
  }

  /** Levels and skills are kept here. */
  protected override startOver() {}

  override reset() {
    this.clearLand();
    super.reset();
  }

  protected override spawnPoint(): Point {
    const s = this.land.shrines[this.respawn];
    return { x: s.x, y: s.y + 34 };
  }

  private clearLand() {
    this.site = this.altar = -1;
    this.rematch = false;
    this.marks.clear();
    this.acts = [];
    this.enemies = [];
    this.shots = [];
    this.queue = [];
    this.blooms = [];
    this.pickups = [];
    this.spells = [];
    this.around = { ...freshFeatures(), ready: this.around.ready };
    this.quest = freshQuest(this.land.tasks);
    this.quiet();
    for (const p of this.packs) p.live = false;
    // Everything broken has grown back; opened vaults stay open.
    this.broken.clear();
    this.gone.clear();
    this.fuses = [];
    this.plates = this.land.vaults.map(() => [0, 0]);
    this.land.vaults.forEach((v) => { if (this.chests[v.chest]) for (const o of v.gate) this.gone.add(o); });
  }

  // ---- flow ----

  protected override direct(confirm: boolean): boolean {
    if (this.phase === 'lobby') {
      if (confirm) {
        for (const p of this.players) if (p.active) p.played = true;
        this.setPhase('explore');
      }
      return false;
    }
    if (this.phase === 'lost') {
      if (!confirm || this.phaseT <= 1) return false;
      const played = this.players.map((p) => ({ played: p.played, stats: p.stats }));
      this.reset();
      this.players.forEach((p, i) => Object.assign(p, played[i]));
      this.setPhase('explore');
      return true;
    }
    if (this.phase === 'won' && confirm && this.phaseT > 1) this.setPhase('explore');
    if (this.phase === 'rest' && this.phaseT >= SITE_REST) this.startSiteWave(this.wave + 1);
    this.time += STEP;
    this.stepLoot();
    this.stepTraps();
    this.stepFlows();
    this.stepFuses();
    this.stepFeast();
    if (this.phase === 'explore') this.explore();
    return false;
  }

  private stepFeast() {
    const f = this.feast;
    if (f && (f.left -= STEP) <= 0) this.feast = null;
    this.guest = Math.max(0, this.guest - STEP);
    this.boost = { power: this.feast?.id === 'soup' ? 0.15 : 0, armor: this.feast?.id === 'pie' ? 0.1 : 0, regen: this.feast?.id === 'tea' ? 2 : 1 };
  }

  private explore() {
    const here = this.players.filter((p) => p.active);
    if (!here.length) return;
    this.stepPacks(here);
    for (const p of here) {
      this.reveal(p);
      if (!p.downed) this.touch(p);
    }
    this.stepPlates(here);
    stepFeatures(this, here);
    stepQuest(this, here);
    this.stepSwarm(here);
    const region = this.land.biomeAt(here[0]);
    if (region !== this.region && Math.round(this.phaseT * 60) % 30 === 0) {
      this.region = region;
      this.events.push({ type: 'region', biome: region });
    }
    this.checkSites(here);
  }

  /** Every few minutes a crowd of small ones finds the players. */
  private stepSwarm(here: Player[]) {
    const p = here.find((q) => !q.downed);
    if (!p || this.around.frenzy || this.around.race || this.quest.hold.some((t, i) => t > 0 && !this.tasks[i]) || this.land.shrines.some((s) => dist(p, s) < 420)) return;
    this.swarmT -= STEP;
    if (this.swarmT > 0) return;
    this.swarmT = SWARM.every * (0.8 + this.random() * 0.5);
    const level = this.regionLevel(p) + EVENT.levels;
    this.events.push({ type: 'swarm', x: p.x, y: p.y, level });
    this.ambush(p, crowd(this, p, Math.round(SWARM.count * (this.crew > 1 ? 1.5 : 1))), level, 250);
  }

  /** Shows a wide circle of the map. */
  uncover(at: Point, r: number) {
    for (let y = 0; y < this.fogH; y++) for (let x = 0; x < this.fogW; x++) if (dist(at, { x: (x + 0.5) * FOG, y: (y + 0.5) * FOG }) < r) this.explored[y * this.fogW + x] = 1;
  }

  private reveal(p: Player) {
    const cx = Math.floor(p.x / FOG);
    const cy = Math.floor(p.y / FOG);
    for (let y = cy - 2; y <= cy + 2; y++) {
      for (let x = cx - 2; x <= cx + 2; x++) {
        if (x < 0 || y < 0 || x >= this.fogW || y >= this.fogH || hypot(x - cx, y - cy) > 2.3) continue;
        this.explored[y * this.fogW + x] = 1;
      }
    }
  }

  /** Shrines and chests work by walking up to them. */
  private touch(p: Player) {
    if (p.air === 0 && p.moving && p.dodge === 0 && this.land.springs.some((s) => dist(p, s) < 11)) this.throwPlayer(p, SPRING.time, SPRING.speed);
    this.land.shrines.forEach((s, i) => {
      if (dist(p, s) > 44 || this.danger(p, 220)) return;
      const found = !this.shrines[i];
      const hurt = this.players.some((q) => q.active && (q.downed || q.hp < this.maxHp(q) || q.potions < this.maxPotions || q.mana < this.maxMana(q) * 0.5));
      this.shrines[i] = true;
      this.respawn = i;
      if (!found && !hurt) return;
      this.restoreAll();
      this.events.push({ type: 'shrine', index: i, found });
    });
    this.land.chests.forEach((c, i) => {
      if (this.chests[i] || dist(p, c) > 20) return;
      this.chests[i] = true;
      let reward = CHEST_REWARDS[(this.tally().chests - 1) % CHEST_REWARDS.length];
      if (reward === 'potion' && this.bonus.potions >= MOST_POTIONS) reward = 'hp';
      this.grant(reward);
      const vault = this.land.vaults.some((v) => v.chest === i);
      this.dropForAll(c.x, c.y + 14, this.regionLevel(c) + (vault ? 2 : 0), vault ? 2 : 1);
      this.events.push({ type: 'chest', x: c.x, y: c.y, reward });
    });
  }

  private grant(reward: Reward) {
    if (reward === 'potion') this.bonus.potions += REWARD.potion;
    else this.bonus[reward] += REWARD[reward];
    for (const p of this.players) {
      if (!p.active || p.downed) continue;
      if (reward === 'hp') p.hp += REWARD.hp;
      if (reward === 'potion') p.potions += REWARD.potion;
    }
  }

  private restoreAll() {
    for (const p of this.players) {
      if (!p.active) continue;
      if (p.downed) this.standUp(p);
      p.hp = this.maxHp(p);
      p.stamina = this.maxStamina(p);
      p.mana = this.maxMana(p);
      p.potions = this.maxPotions;
    }
  }

  /** Like a threat, but one stuck behind a wall does not keep shrines and gates shut. */
  private danger(p: Point, range: number) {
    return this.enemies.some((e) => e.awake && !e.hidden && dist(p, e) < range && (e.boss || dist(p, e) < 60 || this.sees(p, e)));
  }

  private threat(p: Point, range: number) {
    return this.enemies.some((e) => e.awake && dist(e, p) < range);
  }

  /** Whoever is closer to where the journey goes. */
  protected override leader(): 0 | 1 {
    const to = this.goal;
    return to && dist(this.players[1], to) < dist(this.players[0], to) ? 1 : 0;
  }

  /** Nobody waits for somebody who is stuck behind a river or has gone to fetch a drink. */
  protected override gather(ahead: Player, behind: Player, seconds: number) {
    if (this.phase !== 'explore' || behind.downed) return false;
    if (seconds < LEASH.pressed && (this.threat(ahead, 200) || this.threat(behind, 200))) return false;
    behind.x = behind.px = ahead.safeX;
    behind.y = behind.py = ahead.safeY;
    behind.air = 0;
    behind.thrown = null;
    behind.invuln = Math.max(behind.invuln, 1);
    this.events.push({ type: 'feature', kind: 'spark', x: ahead.x, y: ahead.y, player: behind.id, text: '走散的人被帶回來了' });
    return true;
  }

  /** The ground itself moves: whoever stands on it goes along. In the air nobody is carried. */
  private stepFlows() {
    for (const f of this.land.flows) {
      for (const o of [...this.players, ...this.enemies]) {
        if (dist(o, f) > f.r) continue;
        if ('hero' in o ? !o.active || o.downed || o.air > 0 || o.dodge > 0 : o.z > 0 || o.kind === 'boss' || ENEMIES[o.kind].speed === 0) continue;
        const dir = f.kind === 'current' ? f.dir : atan2(f.y - o.y, f.x - o.x);
        const speed = f.kind === 'current' ? FLOW.current : Math.min(FLOW.quicksand, dist(o, f) * 4);
        o.x += cos(dir) * speed * STEP;
        o.y += sin(dir) * speed * STEP;
        this.contain(o, 8);
      }
    }
  }

  private inMire(p: Player) { return p.air === 0 && this.land.flows.some((f) => f.kind === 'quicksand' && dist(p, f) < f.r); }

  protected override pace(p: Player): number {
    if (this.inMire(p)) return FLOW.mire;
    if (this.quest.carry?.by === p.id) return 0.88;
    return this.phase === 'explore' && !this.threat(p, 260) ? ROAM.sprint : 1;
  }

  // ---- levels and loot ----

  regionLevel(at: Point) {
    return this.threatLevel(BIOME[this.land.biomeAt(at)].level);
  }

  gainXp(amount: number) {
    const worth = (level: number) => 1 + XP_GROWTH * (level - 1);
    const home = this.level;
    const cheer = (p: Player) => { if (p.active && !p.downed) p.hp = Math.min(this.maxHp(p), p.hp + this.maxHp(p) * 0.35); };
    this.xp += amount;
    while (this.xp >= GROWTH.xp(this.level)) {
      this.xp -= GROWTH.xp(this.level);
      this.level++;
      for (const p of this.players) { this.refresh(p); if (!p.visitor) cheer(p); }
      this.events.push({ type: 'level', level: this.level, player: this.resting ? 0 : null });
    }
    const [, guest] = this.players;
    if (!guest.visitor) return;
    guest.xp += (amount * worth(guest.level)) / worth(home);
    while (guest.xp >= GROWTH.xp(guest.level)) {
      guest.xp -= GROWTH.xp(guest.level);
      guest.level++;
      cheer(guest);
      this.events.push({ type: 'level', level: guest.level, player: 1 });
    }
  }

  protected override killed(e: Enemy) {
    // Anything far below the players' level teaches them little.
    const behind = Math.max(0, this.level - e.level - LAGGING.free);
    const special = e.traits.length ? TRAIT.xp : 1;
    const worth = (e.role || e.kin >= 0 ? 0.25 : 1) * special * XP[e.kind] * (1 + XP_GROWTH * (e.level - 1)) * (e.size > 1 ? 6 : 1) * Math.max(LAGGING.least, 1 - behind * LAGGING.each);
    // Two players meet more enemies, so each one is worth a little less.
    this.gainXp(worth / (this.coop ? 1.5 : 1));
    if (e.role) return;
    if (e.boss) {
      // Whoever helped it falls with it, unless another boss is still standing.
      if (!this.lords.length) for (const o of this.enemies) o.hp = Math.min(o.hp, 0);
      return;
    }
    questKilled(this, e);
    if (e.kind === 'thief' && e.task < 0) {
      this.shower(e.x, e.y, 2, 2, 9);
      this.dropForAll(e.x, e.y, e.level + 1, 2);
      return;
    }
    if (e.kind === 'nest') this.shower(e.x, e.y, 1, 1, 4);
    if (e.size > 1) {
      this.shower(e.x, e.y, 2, 2, 5);
      if (this.plan.counts.hunts.includes(e.name) && !this.hunts.includes(e.name)) this.hunts.push(e.name);
      this.dropForAll(e.x, e.y, e.level + 1, 2);
      return;
    }
    // Pieces and helpers carry nothing.
    if (e.kin >= 0) return;
    const small = SMALL.includes(e.kind) ? 1 : 0;
    if (this.random() < DROPS.essence[small]) this.addPickup('essence', e.x, e.y);
    for (const p of this.players) {
      if (p.active && this.random() < LOOT.chance[small] * special * (1 + p.build.luck / 100)) this.drop(p.id, e.x, e.y, this.roll(p, e.level));
    }
  }

  /** Lots of small things at once. */
  shower(x: number, y: number, hearts: number, mana: number, essence: number) {
    for (let i = 0; i < hearts; i++) this.addPickup('heart', x, y);
    for (let i = 0; i < mana; i++) this.addPickup('mana', x, y);
    for (let i = 0; i < essence; i++) this.addPickup('essence', x, y);
  }

  /** One item for one player. */
  give(p: Player, x: number, y: number, level: number, minRarity: number) {
    this.drop(p.id, x, y, this.roll(p, level, minRarity));
  }

  /** Everyone gets their own item, so nobody has to race for it. */
  dropForAll(x: number, y: number, level: number, minRarity: number) {
    for (const p of this.players) if (p.active) this.drop(p.id, x + (p.id ? 12 : -12), y, this.roll(p, level, minRarity));
  }

  private roll(p: Player, level: number, minRarity = 0) {
    return rollItem(this.random, Math.max(1, level + this.apart(p)), Math.max(minRarity, Math.min(2, this.cycle)), undefined, [p.hero.gear.main.kind!, p.hero.gear.off.kind!], p.build.luck);
  }

  private drop(owner: 0 | 1, x: number, y: number, item: Item) {
    const spot = { x, y };
    super.contain(spot, 8);
    this.loot.push({ id: this.nextId++, x: spot.x, y: spot.y, t: 0, owner, item });
  }

  private stepLoot() {
    for (const l of this.loot) {
      l.t += STEP;
      const p = this.players[l.owner];
      if (l.t < 0.7 || !p.active || p.downed) continue;
      const gap = dist(p, l);
      if (gap > LOOT.magnet) continue;
      if (p.hero.bag.length >= LOOT.bag) {
        if (Math.round(l.t * 60) % 180 === 0) this.events.push({ type: 'full', player: p.id });
        continue;
      }
      l.x += ((p.x - l.x) / Math.max(gap, 1)) * 190 * STEP;
      l.y += ((p.y - l.y) / Math.max(gap, 1)) * 190 * STEP;
      if (gap > 12) continue;
      l.item.id = p.hero.nextItem++;
      p.hero.bag.push(l.item);
      l.t = LOOT.life;
      this.events.push({ type: 'loot', player: p.id, item: l.item });
    }
    this.loot = this.loot.filter((l) => l.t < LOOT.life);
  }

  /** True when a found item beats what is worn in the same place. */
  better(p: Player, item: Item): boolean {
    const { gear } = p.hero;
    const slot = slotOf(item);
    // A weapon of a kind the player does not use is only worth a mention when it beats both.
    const worn = slot === 'weapon' ? [gear.main, gear.off].find((i) => i.kind === item.kind) ?? (itemScore(gear.main) > itemScore(gear.off) ? gear.main : gear.off) : gear[slot];
    return !worn || itemScore(item) > itemScore(worn) + 1;
  }

  // ---- wandering packs ----

  /** An enemy that is simply there, without climbing out of the ground. */
  settleEnemy(kind: EnemyKind, x: number, y: number, level: number): Enemy {
    const e = this.addEnemy(kind, x, y);
    this.events.pop();
    e.state = 'move';
    this.setLevel(e, level);
    return e;
  }

  /** Enemies come out of the ground around a place and go for the players at once. */
  ambush(at: Point, kinds: EnemyKind[], level: number, far: number) {
    kinds.forEach((kind, i) => {
      let spot: Point = at;
      for (let n = 0; n < 14; n++) {
        const turn = (i / kinds.length) * Math.PI * 2 + n * 0.7;
        const r = far * (1 - n * 0.05) + this.random() * 30;
        spot = { x: at.x + cos(turn) * r, y: at.y + sin(turn) * r };
        if (this.map.free(spot.x, spot.y, 14) && this.players.every((p) => !p.active || dist(p, spot) > 45)) break;
      }
      this.contain(spot, 10);
      const e = this.addEnemy(kind, spot.x, spot.y);
      this.setLevel(e, level);
      if (this.random() < traitChance(level, false)) bestow(this, e, 1);
    });
  }

  /** An ambush that belongs to an event: more of them, and of a higher level than what lives around there. */
  raid(at: Point, kinds: EnemyKind[], level: number, far: number) {
    // The first of the list is the special one, the rest is the crowd that grows.
    const [lead, ...rest] = kinds;
    const many = Math.round(kinds.length * EVENT.crowd * (this.crew > 1 ? 1.35 : 1)) - 1;
    const room = Math.max(kinds.length - 1, Math.min(many, 95 - this.enemies.length));
    this.ambush(at, [lead, ...Array.from({ length: room }, (_, i) => rest[i % rest.length] ?? lead)], level + EVENT.levels, far);
  }

  private stepPacks(here: Player[]) {
    // Those without a home are forgotten when everyone has left.
    this.enemies = this.enemies.filter((e) => e.pack >= 0 || here.some((p) => dist(p, e) < ROAM.vanish));
    this.packs.forEach((state, i) => {
      const spot = this.land.packs[i];
      const near = Math.min(...here.map((p) => dist(p, spot)));
      if (state.live) {
        const left = this.enemies.some((e) => e.pack === i);
        if (!left) {
          state.live = false;
          state.beaten = true;
          state.readyAt = this.time + ROAM.returns;
        } else if (near > ROAM.vanish) {
          this.enemies = this.enemies.filter((e) => e.pack !== i);
          state.live = false;
        }
        return;
      }
      // A beaten pack only comes back out of sight.
      if (this.time < state.readyAt || near > ROAM.appear || (state.beaten && near < 620)) return;
      state.live = true;
      state.beaten = false;
      const led = spot.hunt && !this.hunts.includes(spot.hunt) ? spot.hunt : '';
      // One nest or one thief is enough, whoever is playing.
      const lone = spot.kinds[0] === 'nest' || spot.kinds[0] === 'thief';
      const count = this.coop && !lone ? Math.ceil(spot.kinds.length * ROAM.coop) : spot.kinds.length > 6 ? Math.round(spot.kinds.length * ROAM.solo) : spot.kinds.length;
      for (let n = 0; n < count; n++) {
        const turn = (n / count) * Math.PI * 2;
        const r = n === 0 && spot.kinds[0] === 'nest' ? 0 : 24 + count * 1.6;
        const e = this.settleEnemy(spot.kinds[n % spot.kinds.length], spot.x + cos(turn) * r, spot.y + sin(turn) * r * 0.85, this.threatLevel(spot.level));
        e.awake = false;
        e.pack = i;
        if (led && n === 0) this.promote(e, led);
        else if (this.random() < traitChance(e.level, n === 0)) bestow(this, e, e.level > 24 && this.random() < 0.3 ? 2 : 1);
      }
    });
  }

  setLevel(e: Enemy, level: number) {
    e.level = level;
    const scale = foeScale(level);
    e.hp = e.maxHp = Math.round(ENEMIES[e.kind].hp * scale.hp * HARD[this.hard].hp);
    e.power = scale.damage * HARD[this.hard].damage;
  }

  /** Makes an enemy larger, tougher and known by name. */
  private promote(e: Enemy, name: string) {
    e.name = name;
    e.size = ELITE.size;
    bestow(this, e, TRAIT.named);
    e.power *= ELITE.damage;
    e.hp = e.maxHp = Math.round(e.maxHp * ELITE.hp * (this.coop ? 1.7 : 1) * (e.kind === 'stump' || e.kind === 'sentry' ? 0.6 : 1));
  }

  /** Near a lit shrine no roaming enemy bothers anybody. */
  private sheltered(p: Point) {
    return this.land.shrines.some((s, i) => this.shrines[i] && dist(s, p) < ROAM.shelter);
  }

  protected override wake(e: Enemy) {
    e.awake = true;
    e.bored = 0;
    if (e.pack >= 0) for (const mate of this.enemies) if (mate.pack === e.pack) { mate.awake = true; mate.bored = 0; }
  }

  protected override pickTarget(e: Enemy): Player | null {
    const target = super.pickTarget(e);
    if (!target || e.pack < 0) return target;
    const home = { x: e.homeX, y: e.homeY };
    // Nothing follows anybody into a camp or a village.
    if (this.sheltered(target) && e.state === 'move') {
      if (e.awake) e.bored = 1;
      e.awake = false;
      return null;
    }
    if (!e.awake) {
      e.bored = Math.max(0, e.bored - STEP);
      // Crates with teeth wait until somebody comes close.
      if ((e.bored === 0 || dist(e, target) < 70) && dist(e, target) < ROAM.wakes * (e.kind === 'mimic' ? 0.35 : 1)) this.wake(e);
      return e.awake ? target : null;
    }
    e.bored = dist(e, target) < 130 ? 0 : e.bored + STEP;
    if (e.state === 'move' && (e.bored > ROAM.bored || dist(e, home) > ROAM.gives_up || dist(e, target) > ROAM.gives_up)) {
      e.awake = false;
      return null;
    }
    return target;
  }

  protected override idle(e: Enemy) {
    if (ENEMIES[e.kind].speed === 0) return;
    const home = { x: e.homeX, y: e.homeY };
    if (dist(e, home) > 46) {
      e.dir = atan2(home.y - e.y, home.x - e.x);
      this.walk(e, e.dir, 1.3);
      e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.004);
      return;
    }
    // Amble a little, pause a little.
    if (e.cool === 0) {
      e.cool = 1.2 + this.random() * 2.4;
      e.dir = this.random() * Math.PI * 2;
    }
    if (e.cool > 1.4) this.walk(e, e.dir, 0.45);
  }

  // ---- things on the way ----

  /** Where a trap is in its beat. */
  trapState(t: Trap): 'rest' | 'warn' | 'on' {
    const beat = (this.time + t.phase) % TRAP.cycle;
    if (beat > TRAP.cycle - TRAP.on) return 'on';
    return beat > TRAP.cycle - TRAP.on - TRAP.warn ? 'warn' : 'rest';
  }

  private stepTraps() {
    for (const t of this.land.traps) {
      if (this.trapState(t) !== 'on') continue;
      const first = this.trapState({ ...t, phase: t.phase - STEP }) !== 'on';
      const near = this.players.some((p) => p.active && dist(p, t) < 420);
      if (!near) continue;
      if (first) this.events.push({ type: 'trap', x: t.x, y: t.y, fire: t.fire });
      const damage = Math.round(TRAP.damage * foeScale(this.regionLevel(t)).damage * HARD[this.hard].damage);
      for (const p of this.players) if (dist(p, t) < TRAP.r) this.hurtPlayer(p, damage, t, 40, true);
      if (first) for (const e of this.enemies) if (e.awake && dist(e, t) < TRAP.r + 4) this.harm(e, damage * 1.5, 0, t);
    }
  }

  override smash(x: number, y: number, r: number, by: 0 | 1 = 0) {
    super.smash(x, y, r, by);
    for (const o of this.map.near(x, y)) {
      if (o.kind !== 'prop' || this.gone.has(o) || hypot(o.x - x, o.y - y) > r + o.r) continue;
      this.crack(o.index!, by);
    }
  }

  private crack(index: number, by: 0 | 1) {
    const prop = this.land.props[index];
    if (this.broken.has(index)) return;
    if (prop.kind === 'bomb') {
      if (!this.fuses.some((f) => f.index === index)) this.fuses.push({ index, t: BOMB.fuse, by });
      return;
    }
    this.broken.add(index);
    this.gone.add(this.propAt[index]);
    this.events.push({ type: 'break', x: prop.x, y: prop.y, kind: prop.kind });
    const luck = this.random();
    if (prop.kind === 'pot' && luck < 0.3) this.addPickup('heart', prop.x, prop.y);
    else if (prop.kind === 'pot' && luck < 0.5) this.addPickup('mana', prop.x, prop.y);
    if (prop.kind === 'crate' && luck > 0.45) this.shower(prop.x, prop.y, 0, 0, 2);
    if (prop.kind === 'crate' && luck < 0.14) {
      const p = this.players[by].active ? this.players[by] : this.players[by ? 0 : 1];
      this.drop(p.id, prop.x, prop.y, this.roll(p, this.regionLevel(prop)));
    }
    if (prop.kind !== 'crystal') return;
    // Crystals give back breath, mana and part of the wait for skills.
    for (const p of this.players) {
      if (!p.active || p.downed || dist(p, prop) > 90) continue;
      p.stamina = this.maxStamina(p);
      p.mana = Math.min(this.maxMana(p), p.mana + 40);
      for (const id in p.cools) p.cools[id as SkillId] = Math.max(0, p.cools[id as SkillId]! - 4);
    }
  }

  private stepFuses() {
    for (const f of [...this.fuses]) {
      f.t -= STEP;
      if (f.t > 0) continue;
      this.fuses = this.fuses.filter((o) => o !== f);
      const b = this.land.props[f.index];
      this.broken.add(f.index);
      this.gone.add(this.propAt[f.index]);
      this.events.push({ type: 'break', x: b.x, y: b.y, kind: 'bomb' }, { type: 'slam', x: b.x, y: b.y, r: BOMB.r });
      const scale = foeScale(this.regionLevel(b));
      for (const e of this.enemies) if (dist(e, b) < BOMB.r + this.radius(e)) this.harm(e, BOMB.damage * scale.hp, f.by, b);
      for (const p of this.players) if (dist(p, b) < BOMB.r) this.hurtPlayer(p, Math.round(18 * scale.damage * HARD[this.hard].damage), b, 200);
      this.smash(b.x, b.y, BOMB.r, f.by);
    }
  }

  private stepPlates(here: Player[]) {
    const stay = here.length > 1 ? PLATE.coop : PLATE.solo;
    this.land.vaults.forEach((v, i) => {
      if (this.gone.has(v.gate[0])) return;
      v.plates.forEach((plate, k) => {
        this.plates[i][k] = Math.max(0, this.plates[i][k] - STEP);
        if (!here.some((p) => !p.downed && p.air === 0 && dist(p, plate) < PLATE.r)) return;
        if (this.plates[i][k] === 0) this.events.push({ type: 'plate', x: plate.x, y: plate.y });
        this.plates[i][k] = stay;
      });
      if (!this.plates[i][0] || !this.plates[i][1]) return;
      for (const o of v.gate) this.gone.add(o);
      this.events.push({ type: 'vault', index: i });
    });
  }

  // ---- fighting a boss again ----

  /** How often a boss has been beaten. */
  winsAt(land: number, site: number) { return this.wins[bossKey(land, site)] ?? 0; }

  /** What the next fight against a beaten boss would be like. */
  rival(land: number, site: number): { wins: number; level: number; marks: MarkId[] } {
    const wins = this.winsAt(land, site);
    return { wins, level: Math.max(this.threatLevel(LANDS[land].sites[site].level), this.level - REMATCH.below) + REMATCH.levels * wins, marks: marksOf(bossKey(land, site), wins) };
  }

  /** Whether the players can go to another land right now. */
  get canLeave() { return this.phase === 'explore' && this.players.every((p) => !p.active || !p.downed); }

  /** Goes to a land that has been reached before, from anywhere. With a root, the fight there begins at once. */
  visit(land: number, site = -1): boolean {
    if (!this.canLeave || !LANDS[land] || land > this.known || (site >= 0 && !this.winsAt(land, site))) return false;
    if (land !== this.landIndex) this.travel(land);
    else if (site < 0) return false;
    if (site >= 0) this.startRematch(site);
    return true;
  }

  /** Back to the last shrine, for whoever has ended up somewhere without a way out. */
  home(): boolean {
    if (!this.canLeave || this.enemies.some((e) => e.awake && this.players.some((p) => p.active && dist(p, e) < 200))) return false;
    this.clearLand();
    this.place(this.spawnPoint());
    this.events.push({ type: 'travel', to: this.landIndex });
    return true;
  }

  private startRematch(site: number) {
    const s = this.plan.sites[site];
    this.clearLand();
    this.place({ x: s.x, y: s.y + 95 });
    this.restoreAll();
    this.site = site;
    this.rematch = true;
    this.bearMarks(this.rival(this.landIndex, site).marks);
    this.events.push({ type: 'site', index: site });
    this.startTrial();
  }

  private bearMarks(marks: MarkId[]) {
    this.marks = new Set(marks);
    if (this.marks.has('broke')) for (const p of this.players) p.potions = Math.ceil(p.potions / 2);
  }

  /** What the interact key would work on for this player. */
  thing(p: Player): Thing | null {
    if (this.phase !== 'explore' || p.downed) return null;
    const { gates, altars, stones } = this.plan;
    const { shrines } = this.land;
    const at = (kind: Thing['kind'], list: Point[], reach: number): Thing | null => {
      const index = list.findIndex((s) => dist(p, s) < reach);
      return index < 0 ? null : { kind, index, x: list[index].x, y: list[index].y };
    };
    const altar = at('altar', altars, 46);
    const task = questThing(this, p);
    if (task >= 0) return { kind: 'task', index: task, ...this.land.tasks[task] };
    const f = featureThing(this, p);
    if (f >= 0) return { kind: 'feature', index: f, x: this.land.features[f].x, y: this.land.features[f].y };
    const root = this.plan.sites.findIndex((s, i) => dist(p, s) < 62 && !this.open(i) && this.winsAt(this.landIndex, i) > 0);
    if (root >= 0) return { kind: 'root', index: root, x: this.plan.sites[root].x, y: this.plan.sites[root].y };
    return at('gate', gates, 48) ?? (altar && !this.altars[altar.index] ? altar : null) ?? at('merchant', [this.plan.merchant], 40)
      ?? at('stone', stones, 34) ?? (this.shrines.filter(Boolean).length > 1 ? at('shrine', shrines, 44) : null);
  }

  /** True when nobody would be left behind. */
  together(at: Point, reach = 120) {
    return this.players.every((p) => !p.active || (!p.downed && dist(p, at) < reach));
  }

  /** Goes from one lit shrine to another. */
  warp(to: number, by?: 0 | 1): boolean {
    const p = by === undefined ? this.players.find((q) => q.active) : this.players[by];
    if (!p || !this.shrines[to] || this.phase !== 'explore' || this.thing(p)?.kind !== 'shrine' || !this.together(p)) return false;
    this.clearLand();
    this.respawn = to;
    this.place(this.spawnPoint());
    this.restoreAll();
    this.events.push({ type: 'travel', to: this.landIndex });
    return true;
  }

  protected override interact(p: Player) {
    // A fallen partner comes first.
    if (this.players.some((q) => q !== p && q.active && q.downed && dist(p, q) < 60)) return;
    const thing = this.thing(p);
    if (!thing || thing.kind === 'stone') return;
    if (thing.kind === 'merchant') { this.trade(p); return; }
    if (thing.kind === 'task') { questUse(this, p, thing.index); return; }
    if (thing.kind === 'feature') { useFeature(this, p, thing.index); return; }
    if (this.danger(p, 260) || !this.together(thing)) return;
    if (thing.kind === 'gate') {
      if (this.gateOpen(thing.index)) this.travel(this.plan.gates[thing.index].to);
    } else if (thing.kind === 'root') {
      this.startRematch(thing.index);
    } else if (thing.kind === 'altar') {
      this.clearLand();
      this.altar = thing.index;
      this.events.push({ type: 'altar', index: thing.index, done: false });
      this.startTrial();
    } else {
      // The map opens, to choose where to go.
      this.events.push({ type: 'atlas', player: p.id });
    }
  }

  /** Essence for a surprise that is at least rare. */
  private trade(p: Player) {
    const need = tradePrice(p.level);
    const ok = p.hero.essence >= need && p.hero.bag.length < LOOT.bag;
    this.events.push({ type: 'trade', player: p.id, ok, need });
    if (!ok) return;
    p.hero.essence -= need;
    this.drop(p.id, p.x, p.y + 10, this.roll(p, Math.max(this.level, this.regionLevel(p)), this.random() < 0.15 ? 3 : 2));
  }

  // ---- blighted roots and altars ----

  private checkSites(here: Player[]) {
    const ready = here.filter((p) => !p.downed);
    if (this.trial || !ready.length || ready.length < here.length) return;
    const i = this.plan.sites.findIndex((s, n) => {
      if (!this.open(n)) return false;
      const gaps = ready.map((p) => dist(p, s));
      // Wait for both players, so nobody is locked outside.
      return Math.min(...gaps) <= 115 && Math.max(...gaps) <= RING.site - 25;
    });
    if (i < 0) return;
    this.clearLand();
    this.site = i;
    // In a new journey the old bosses remember a little.
    this.bearMarks(marksOf(bossKey(this.landIndex, i), Math.min(this.cycle, this.winsAt(this.landIndex, i))));
    this.events.push({ type: 'site', index: i });
    this.startTrial();
  }

  private startTrial() {
    this.waveTotal = this.trial!.waves.length;
    this.startSiteWave(1);
  }

  private startSiteWave(n: number) {
    const wave = this.trial!.waves[n - 1];
    this.wave = n;
    this.fillQueue(Object.fromEntries(Object.entries(wave.foes ?? {}).map(([kind, n]) => [kind, Math.ceil(n * EVENT.foes)])));
    for (const e of wave.elites ?? []) this.queue.push({ kind: e.kind, elite: e.name });
    for (const boss of wave.bosses ?? []) this.queue.push({ kind: 'boss', boss });
    this.setPhase('fight');
  }

  protected override endWave() {
    this.recover();
    if (this.wave < this.waveTotal) {
      this.setPhase('rest');
      return;
    }
    const { site, altar, rematch } = this;
    const trial = this.trial!;
    this.site = this.altar = -1;
    this.rematch = false;
    this.marks.clear();
    this.quiet();
    this.shots = [];
    const level = this.threatLevel(trial.level) + (altar >= 0 ? EVENT.levels : 0);
    if (altar >= 0) {
      this.altars[altar] = true;
      this.gainXp(30 + level * 12);
      this.dropForAll(trial.x, trial.y + 30, level + 1, 3);
      this.shower(trial.x, trial.y, 2, 2, 8);
      this.events.push({ type: 'altar', index: altar, done: true });
      this.setPhase('explore');
      return;
    }
    const key = bossKey(this.landIndex, site);
    if (rematch) {
      // Better finds instead of lasting strength.
      const { wins, level: tough } = this.rival(this.landIndex, site);
      this.wins[key] = wins + 1;
      this.gainXp(50 + tough * 16);
      this.restoreAll();
      this.dropForAll(trial.x, trial.y + 40, tough, this.random() < 0.12 * wins ? 4 : 3);
      if (wins > 2) this.dropForAll(trial.x, trial.y + 62, tough, 2);
      this.shower(trial.x, trial.y, 1, 2, 12 + wins * 3);
      this.events.push({ type: 'rematch', site, wins: wins + 1 });
      this.setPhase('explore');
      return;
    }
    this.wins[key] = (this.wins[key] ?? 0) + 1;
    this.sites[site] = true;
    this.bonus.hp += CLEANSE.hp;
    this.bonus.power += CLEANSE.power;
    this.gainXp(60 + level * 18);
    this.restoreAll();
    const last = site === this.sites.length - 1;
    this.dropForAll(trial.x, trial.y + 40, level + 1, 3);
    this.shower(trial.x, trial.y, 3, 3, 14);
    this.events.push({ type: 'cleanse', index: site });
    const end = last && this.landIndex === LANDS.length - 1;
    if (last && !end) this.unlocked = Math.max(this.unlocked, this.landIndex + 1);
    if (end) this.finished = true;
    this.setPhase(end ? 'won' : 'explore');
  }

  protected override randomSpot(): Point {
    const s = this.trial!;
    const turn = this.random() * Math.PI * 2;
    const far = 70 + Math.sqrt(this.random()) * (s.r - 105);
    return { x: s.x + cos(turn) * far, y: s.y + sin(turn) * far };
  }

  protected override spawn(kind: EnemyKind, elite?: string, boss?: BossId): Enemy {
    const s = this.trial!;
    // Altars are a challenge nobody has to take, so what guards them is stronger than the land around.
    const level = this.rematch ? this.rival(this.landIndex, this.site).level : this.threatLevel(s.level) + (this.altar >= 0 ? EVENT.levels : 0);
    if (boss) {
      // A pair stands apart, one alone waits at the root.
      const pair = (s.waves[this.wave - 1].bosses?.length ?? 1) > 1;
      const side = pair ? (this.queue.some((q) => q.boss) ? -90 : 90) : 0;
      const { wins, level: tough } = this.rival(this.landIndex, this.site);
      const e = this.addBoss(boss, this.rematch ? tough : level, s.x + side, s.y + (pair ? 0 : this.rematch ? -60 : 70));
      if (this.rematch) e.hp = e.maxHp = e.baseHp = Math.round(e.maxHp * (1 + REMATCH.hp * wins));
      return e;
    }
    const e = super.spawn(kind);
    this.setLevel(e, level);
    if (elite) this.promote(e, elite);
    else if (this.random() < traitChance(level, false)) bestow(this, e, 1);
    return e;
  }

  override contain(o: Point, r: number, flying = false) {
    super.contain(o, r, flying);
    const ring = this.trial ?? (this.phase === 'lobby' ? { ...this.spawnPoint(), r: 90 } : null);
    if (!ring) return;
    const far = dist(o, ring);
    const limit = ring.r - r;
    if (far <= limit) return;
    o.x = ring.x + ((o.x - ring.x) / far) * limit;
    o.y = ring.y + ((o.y - ring.y) / far) * limit;
  }
}
