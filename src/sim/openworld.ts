// Free exploration on top of the combat rules: several lands with packs, shrines, chests, vaults, traps and bosses.
import { MASTERY } from '../data/arts';
import { FOOD_AT, RAISE, SADDLE } from '../data/stable';
import { feed, mountLevel } from './mounts';
import { atan2, cos, hypot, sin } from './exact';
import {
  SHORT_CYCLE, BIOME, BOMB, FLOW, CHEST_REWARDS, CLEANSE, CYCLE_LEVELS, DAY, ELITE, EVENT, FOG, HARD, KEEN, LANDS, PLATE, REWARD, RING, ROAM, SITE_REST, SPARKS, SPRING, SWARM, TRAP,
  foeScale, tradePrice, type Reward, type Trial,
} from '../data/land';
import { ANCIENT, GROWTH, LAGGING, LOOT, XP } from '../data/gear';
import { DROPS, ENEMIES, LEASH, SMALL, STEP } from '../data/tuning';
import { BEAST_IDS, BOSSES, marksOf, REMATCH, type BeastId, type MarkId } from '../data/bosses';
import { ROVER, TALE, TALES } from '../data/tales';
import { freshRover, greet, isOut, roverAt, roverBeaten, startTale, stepTales, taleThing, type Rover, type TaleRun } from './tales';
import { CAPTAINS, passivesOf, styleOf, type PassiveId, type StyleId } from '../data/ordeals';
import { newOrdeal } from './ordeal';
import { TRAIT } from '../data/traits';
import { bestow, traitChance } from './traits';
import { crowd, featureThing, freshFeatures, stepFeatures, useFeature, type FeatureState } from './features';
import { freshQuest, questDone, questGoal, questKilled, questThing, questUse, stepQuest, type Goal, type QuestState } from './quests';
import { CHEST, DUEL, MOUNT_IDS, MOUNTS, PARTY, RIDE, SKIN_IDS, SKINS, STALL, TITLE_IDS, TITLES, type FeatId, type MountId, type SkinId, type TitleId } from '../data/joy';
import { ACT } from '../data/secrets';
import { WEAPONS } from '../data/weapons';
import { QUIPS } from '../data/quips';
import { BARKS, DOWNS, FALLS, HAWKER, LAST_WORDS, OPENS, OWN_BARKS } from '../data/jokes';
import { hash } from './noise';
import { Near } from './near';
import { actOf, freshSecret, keepSecret, nookOf, offer, secretKilled, stepSecret, type SecretState } from './secrets';
import { addSpell } from './spells';
import { affect, footing, freshLively, lightness, melt, poke, sightOf, stepLively, unseen, type Lively } from './lively';
import { GEM_IDS, KEEPSAKES, SPOIL } from '../data/spoils';
import { ancientItem, earned, itemScore, keepsakeItem, keptBy, readHero, rollItem, slotOf } from './gear';
import { openLand, type Biome, type Land, type Obstacle, type Point, type Trap } from './map';
import type { BossId, Character, Element, Enemy, EnemyKind, Hero, Item, Player, SkillId, Stats } from './types';
import { World, type Hit } from './world';

const dist = (a: Point, b: Point) => hypot(a.x - b.x, a.y - b.y);

/** A fight between the two players. */
export interface Duel extends Point { by: 0 | 1; state: 'ask' | 'count' | 'on' | 'over'; t: number; r: number; hp: [number, number]; winner: 0 | 1 | null }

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
  /** Chests that have already given their lasting reward, and in which round of refills this was written. */
  firsts: number[];
  round: number;
  /** How far the hidden quest has come. */
  secret: number;
}

/** What is kept between visits. */
export interface Save {
  version: 7;
  land: number;
  /** Furthest land that has been opened. */
  unlocked: number;
  /** 0 is the first playthrough. */
  cycle: number;
  /** Levels that earlier playthroughs have added to everything. */
  lift?: number;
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
  /** What the merchant has sold at the present place. */
  stall?: { round: number; sold: [number, number] };
  /** How far the old stories have come, which one is followed, and what the one with the cart remembers. */
  tales?: Partial<Record<BeastId, number>>;
  track?: BeastId | null;
  rover?: Rover;
}

/** In version 6 the lands were ten times as large, and there were seven of them. */
type Save6 = Omit<Save, 'version'> & { version: 6 };
/** Before that, places remembered less. */
type Place5 = Omit<Place, 'firsts' | 'round' | 'secret'>;
type Save5 = Omit<Save, 'version' | 'places'> & { version: 5; places: (Place5 | null)[] };

/** Version 4 is the same, with the lands built in another way. */
type Save4 = Omit<Save5, 'version' | 'wins' | 'known'> & { version: 4 };
/** In version 3 the lands were smaller and laid out differently. */
type Save3 = Omit<Save5, 'version' | 'sparks' | 'wins' | 'known'> & { version: 3 };

/** Versions 1 and 2 knew one land with other fights in it. */
interface OldSave { version: 1 | 2; sites: boolean[]; explored: number[]; time: number; level?: number; xp?: number; heroes?: [Hero, Hero] }

export const bossKey = (land: number, site: number) => `${LANDS[land].id}/${LANDS[land].sites[site].id}`;

/** How many lands there were up to version 6. */
const FIRST_LANDS = 7;

/** Turns whatever was stored into a current save, or null when it cannot be used. */
export function readSave(raw: unknown): Save | null {
  const s = raw as Save | Save6 | Save5 | Save4 | Save3 | OldSave | null;
  if (!s || typeof s !== 'object') return null;
  const usable = (o: Save | Save6 | Save5) => Array.isArray(o.places) && !!LANDS[o.land];
  const known = (o: Save | Save6 | Save5) => Math.max(o.known ?? 0, o.land, o.unlocked);
  if (s.version === 7) return usable(s) ? { ...s, wins: s.wins ?? {}, known: known(s) } : null;
  const old: Save5 | Save6 | null = s.version === 6 ? (usable(s) ? s : null) : readOld(s);
  if (!old) return null;
  // Whoever has been through all the lands there were may go on to the new ones right away.
  const through = old.cycle > 0 || old.finished || !!old.places[FIRST_LANDS - 1]?.sites.every(Boolean);
  // The lands have another size now. What was done stays done, but finding the way starts over.
  // The first shrines are the ones drawn by hand; whatever came later in the list has moved.
  return {
    ...old, version: 7, wins: old.wins ?? {}, finished: false,
    unlocked: through ? FIRST_LANDS : old.unlocked, known: Math.max(known(old), through ? FIRST_LANDS : 0),
    places: old.places.map((p, i) => {
      if (!p || !LANDS[i]) return null;
      const n = LANDS[i].shrines.length;
      const firsts = 'firsts' in p ? p.firsts.length : p.chests.filter(Boolean).length;
      return {
        ...p, chests: [], found: [], explored: [], round: 0, secret: 'secret' in p ? p.secret : 0,
        firsts: Array.from({ length: Math.min(CHEST.lasting, firsts) }, (_, k) => k), shrines: p.shrines.slice(0, n), respawn: p.respawn < n ? p.respawn : 0,
      };
    }),
  };
}

/** Everything before version 6. */
function readOld(s: Save5 | Save4 | Save3 | OldSave): Save5 | null {
  if (s.version === 5) return Array.isArray(s.places) && LANDS[s.land] ? { ...s, wins: s.wins ?? {}, known: Math.max(s.known ?? 0, s.land, s.unlocked) } : null;
  // The lands have been rebuilt. Roots, altars, shrines and tasks stand where they did, but chests and paths do not.
  if (s.version === 4) {
    if (!Array.isArray(s.places) || !LANDS[s.land]) return null;
    const wins: Save['wins'] = {};
    // Whoever has been through everything before has beaten them all.
    if (s.cycle > 0) LANDS.slice(0, FIRST_LANDS).forEach((l, i) => l.sites.forEach((_, n) => { wins[bossKey(i, n)] = s.cycle; }));
    s.places.forEach((p, i) => p?.sites.forEach((done, n) => { if (done && LANDS[i]?.sites[n]) wins[bossKey(i, n)] = s.cycle + 1; }));
    return {
      ...s, version: 5, wins, known: s.cycle > 0 || s.finished ? FIRST_LANDS - 1 : Math.max(s.land, s.unlocked),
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

const kept = new WeakMap<Land, { flows: Near<Land['flows'][number]>; springs: Near<Point>; traps: Near<Trap>; packs: Near<Point & { i: number }> }>();
/** Large lands hold hundreds of these, and only the few around somebody matter. */
function closeBy(land: Land) {
  let c = kept.get(land);
  if (c) return c;
  kept.set(land, (c = { flows: new Near(128), springs: new Near(64), traps: new Near(256), packs: new Near(256) }));
  land.packs.forEach((p, i) => c!.packs.add({ x: p.x, y: p.y, i }, ROAM.appear));
  for (const f of land.flows) c.flows.add(f, f.r);
  for (const s of land.springs) c.springs.add(s, 12);
  for (const t of land.traps) c.traps.add(t, 420);
  return c;
}

const emptyStats = (): Stats => ({ kills: 0, damage: 0, revives: 0, downs: 0 });

/** Something the interact key works on. */
export interface Thing extends Point { kind: 'gate' | 'altar' | 'merchant' | 'board' | 'shrine' | 'stone' | 'feature' | 'task' | 'root' | 'nook' | 'tale' | 'rover'; index: number; beast?: BeastId }

/** How much more a monster teaches with every level. */
/** How often a line of a title follows something, and how many seconds there are between two of them. */
const CHATTY: Partial<Record<FeatId, number>> = { kill: 0.07, chest: 0.3, dig: 0.4, ult: 0.3, mount: 1, buy: 0.5, craft: 0.3, help: 0.5 };
const QUIET = 11;
/** What each of them brings along when it has been won over. */
const GIFT: Record<BeastId, MountId> = { azure: 'loong', tiger: 'tabby', scarlet: 'robin', deep: 'mill', qilin: 'unicorn' };
const XP_GROWTH = 0.25;
/** Extra potions stop here; later ones turn into health. */
const MOST_POTIONS = 3;

export class OpenWorld extends World {
  land!: Land;
  landIndex = 0;
  unlocked = 0;
  /** A long fight that has been won halfway. */
  private half = '';
  cycle = 0;
  /** Levels that earlier playthroughs have added to everything. */
  lift = 0;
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
  /** Grass, logs, tides, storms and whatever else this land does. */
  lively!: Lively;
  get sparks() { return this.players[0].sparks; }
  set sparks(v) { for (const p of this.players) if (!p.visitor) p.sparks = v; }
  wins: Record<string, number> = {};
  known = 0;
  /** Chapters done of each old story: nothing while nobody has heard of it, and 3 once its beast has been won over. */
  tales: Partial<Record<BeastId, number>> = {};
  /** The one that is shown on the map, and the chapter that is going on. */
  track: BeastId | null = null;
  tale: TaleRun | null = null;
  /** No news before this time. */
  gossip = 0;
  rover: Rover = freshRover();
  /** A fight away from the roots: with a sacred beast, or with the one with the cart. */
  lair: (Point & { id: BeastId | 'rover' }) | null = null;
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
  /** Chests of this land that have given their lasting reward. */
  firsts = new Set<number>();
  private round = 0;
  /** Where the merchant is, since which round, and what each player has bought there. */
  stall: { at: number; round: number; sold: [number, number] } = { at: 0, round: -1, sold: [0, 0] };
  secret: SecretState = freshSecret(0);
  /** Everybody dances. Nothing else happens until it is over. */
  party: { t: number; site: number; name: string; x: number; y: number; after: 'explore' | 'won' } | null = null;
  /** Things already broken, by index. */
  broken = new Set<number>();
  /** Seconds each stone plate stays down, two for every vault. */
  plates: [number, number][] = [];
  /** Bombs about to go off. */
  fuses: { index: number; t: number; by: 0 | 1 }[] = [];
  /** Two players against each other: asked for, about to start, or going on. */
  duel: Duel | null = null;
  private hunts: string[] = [];
  private places: (Place | null)[] = [];
  /** Counts how often another journey has taken the place of this one. */
  journey = 0;
  /** Who usually plays second here, while a friend has taken their place. */
  private resting: { hero: Hero; stats: Stats } | null = null;
  private packs: PackState[] = [];
  private propAt: Obstacle[] = [];
  /** What lies on the ground, by place. */
  private close!: ReturnType<typeof closeBy>;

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
    return { shrines: [...this.shrines], respawn: this.respawn, chests: [...this.chests], sites: [...this.sites], altars: [...this.altars], hunts: [...this.hunts], tasks: [...this.tasks], found: [...this.found], explored, firsts: [...this.firsts], round: this.round, secret: keepSecret(this.secret) };
  }

  save(): Save {
    const second = this.resting ?? this.players[1];
    const places = LANDS.map((_, i) => (i === this.landIndex ? this.note() : this.places[i] ?? null));
    return {
      version: 7, stall: { round: this.stall.round, sold: [...this.stall.sold] }, sparks: this.sparks, wins: { ...this.wins }, tales: { ...this.tales }, track: this.track, rover: { ...this.rover }, known: this.known, land: this.landIndex, unlocked: this.unlocked, cycle: this.cycle, lift: this.lift, finished: this.finished, hard: this.hard, places,
      bonus: { ...this.bonus }, time: this.time, level: this.level, xp: this.xp,
      heroes: [this.players[0].hero, second.hero], stats: [this.players[0].stats, second.stats],
    };
  }

  private restore(s: Save) {
    this.places = [...s.places];
    this.unlocked = s.unlocked;
    this.cycle = s.cycle;
    this.lift = s.lift ?? s.cycle * SHORT_CYCLE;
    this.finished = s.finished;
    this.hard = HARD[s.hard] ? s.hard : 1;
    this.bonus = { ...this.bonus, ...s.bonus };
    this.time = s.time;
    this.level = Math.max(1, s.level);
    this.sparks = s.sparks;
    this.wins = { ...s.wins };
    this.known = s.known;
    for (const id of BEAST_IDS) { const n = s.tales?.[id]; if (typeof n === 'number' && n >= 0) this.tales[id] = Math.min(3, Math.floor(n)); }
    this.track = BEAST_IDS.find((id) => id === s.track && this.tales[id] !== undefined) ?? null;
    this.rover = { ...freshRover(), ...s.rover };
    if (s.stall) this.stall = { at: 0, round: s.stall.round, sold: [s.stall.sold[0] ?? 0, s.stall.sold[1] ?? 0] };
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
    for (const p of this.players) this.reach(p, 'land', this.known + 1);
    this.land = land;
    this.close = closeBy(land);
    this.map = land.map;
    this.region = null;
    this.propAt = [];
    for (const o of land.map.obstacles) if (o.kind === 'prop') this.propAt[o.index!] = o;
    const old = this.places[index];
    this.shrines = land.shrines.map((_, i) => i === 0 || !!old?.shrines[i]);
    this.respawn = old && this.shrines[old.respawn] ? old.respawn : 0;
    this.round = Math.floor(this.time / CHEST.every);
    this.chests = land.chests.map((_, i) => old?.round === this.round && !!old.chests[i]);
    this.firsts = new Set(old?.firsts ?? []);
    this.secret = freshSecret(old?.secret ?? 0);
    this.stall.at = this.standAt(this.stall.round < 0 ? 0 : this.stall.round);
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

  /** Setting out: the screens get a moment to say so before the next land is built, which takes a while. */
  leaving: { to: number; site: number; cycle: boolean; wait: number } | null = null;
  depart(to: number, site = -1, cycle = false) { this.leaving = { to, site, cycle, wait: 0.3 }; }

  private stepLeaving(): boolean {
    const go = this.leaving;
    if (!go) return false;
    if ((go.wait -= STEP) > 0) return true;
    this.leaving = null;
    if (go.cycle) this.newCycle();
    else {
      if (go.to !== this.landIndex) this.travel(go.to);
      if (go.site >= 0) this.startRematch(go.site);
    }
    return true;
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
    this.lift += CYCLE_LEVELS;
    this.unlocked = 0;
    this.finished = false;
    this.places = [];
    this.time = DAY * 0.12;
    this.gossip = 0;
    this.rover = { ...freshRover(), last: this.rover.last };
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
    const count = (key: 'firsts' | 'sites' | 'altars') => all.reduce((n, p) => n + (p ? (key === 'firsts' ? p.firsts.length : p[key].filter(Boolean).length) : 0), 0);
    return {
      minutes: Math.max(0, Math.round((this.time - DAY * 0.12) / 60)),
      chests: count('firsts'), chestsAll: LANDS.reduce((n, l) => n + l.counts.chests + l.counts.vaults, 0),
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
    return level + this.lift;
  }

  /** The same, but nothing falls behind players who have grown. What was harder than its land stays harder. */
  keenLevel(level: number) {
    const lowest = Math.min(...Object.keys(this.plan.biomes).map((b) => BIOME[b as Biome].level));
    const more = Math.max(0, Math.min(KEEN.spread, Math.round((level - lowest) * KEEN.share)));
    return Math.max(this.threatLevel(level), this.level - KEEN.behind + more);
  }

  /** The fight that has closed the way out. */
  get trial(): (Trial & { r: number }) | null {
    if (this.site >= 0) {
      const s = this.plan.sites[this.site];
      if (!this.rematch) return { ...s, r: RING.site };
      const elites = this.marks.has('guard') ? [{ kind: 'sentry' as const, name: '左衛' }, { kind: 'horn' as const, name: '右衛' }] : undefined;
      // A root without a boss is fought again as it was.
      const bosses = s.waves.filter((v) => v.bosses);
      const fights = bosses.length ? bosses : [s.waves[s.waves.length - 1]];
      return { ...s, waves: fights.map((v, i) => ({ bosses: v.bosses, elites: i ? undefined : elites ?? (v.bosses ? undefined : v.elites) })), r: RING.site };
    }
    if (this.altar >= 0) return { ...this.plan.altars[this.altar], r: RING.altar };
    if (this.lair) { const { id, x, y } = this.lair; return { x, y, name: id === 'rover' ? '走鬼檔口' : TALES[id].chapters[2].name, level: this.regionLevel(this.lair), waves: [{ bosses: [id] }], r: TALE.ring }; }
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
    this.lair = null;
    this.dropTale();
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
    const told = this.lively?.told;
    this.lively = freshLively(this.land);
    if (told) this.lively.told = told;
    this.iced.clear();
    this.quest = freshQuest(this.land.tasks);
    this.quiet();
    this.duel = null;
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
    if (this.stepLeaving() || this.stepParty(confirm)) return true;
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
    if (this.stepDuel()) return false;
    this.stepTraps();
    this.stepFlows();
    this.stepFuses();
    this.stepFeast();
    if (this.phase === 'explore') this.explore();
    else melt(this);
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
    stepLively(this, here);
    stepQuest(this, here);
    this.stepSwarm(here);
    this.stepRounds(here);
    this.stepRides(here);
    stepSecret(this, here);
    stepTales(this, here);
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
    if (!p || this.around.frenzy || this.around.race || this.tale || this.quest.hold.some((t, i) => t > 0 && !this.tasks[i]) || this.land.shrines.some((s) => dist(p, s) < 420)) return;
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
    if (p.air === 0 && p.moving && p.dodge === 0 && this.close.springs.at(p).some((s) => dist(p, s) < 11)) this.throwPlayer(p, SPRING.time, SPRING.speed);
    this.land.shrines.forEach((s, i) => {
      if (dist(p, s) > 44 || this.danger(p, 220)) return;
      const found = !this.shrines[i];
      const hurt = this.players.some((q) => q.active && (q.downed || q.hp < this.maxHp(q) || q.potions < this.flasks(q) || q.mana < this.maxMana(q) * 0.5));
      this.shrines[i] = true;
      this.respawn = i;
      if (!found && !hurt) return;
      this.restoreAll();
      this.events.push({ type: 'shrine', index: i, found });
    });
    this.land.chests.forEach((c, i) => {
      if (this.chests[i] || dist(p, c) > 20) return;
      this.chests[i] = true;
      const vault = this.land.vaults.some((v) => v.chest === i);
      let reward: Reward | null = null;
      if (!this.firsts.has(i) && this.firsts.size < CHEST.lasting) {
        reward = CHEST_REWARDS[this.tally().chests % CHEST_REWARDS.length];
        if (reward === 'potion' && this.bonus.potions >= MOST_POTIONS) reward = 'hp';
        this.firsts.add(i);
        this.grant(reward);
      }
      this.dropForAll(c.x, c.y + 14, this.regionLevel(c) + (vault ? 2 : 0), vault ? 2 : reward ? 1 : 0);
      if (!reward) this.shower(c.x, c.y, 1, 1, 3);
      this.events.push({ type: 'chest', x: c.x, y: c.y, reward });
      for (const q of this.players) if (q.active) { if (vault || this.random() < SPOIL.gem.chest) this.gem(q); this.feat(q, 'chest'); this.findMount(q, vault, c); }
      if (this.random() < 0.3) this.say(c.x, c.y - 24, OPENS);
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
      p.potions = this.flasks(p);
    }
  }

  /** Like a threat, but one stuck behind a wall does not keep shrines and gates shut. */
  danger(p: Point, range: number) {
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
    if (!this.land.flows.length) return;
    for (const o of [...this.players, ...this.enemies]) {
      for (const f of this.close.flows.at(o)) {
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

  private inMire(p: Player) { return p.air === 0 && this.close.flows.at(p).some((f) => f.kind === 'quicksand' && dist(p, f) < f.r); }

  protected override pace(p: Player): number {
    if (this.riding(p)) {
      const speed = MOUNTS[p.hero.mount!].speed + RAISE.speed * (mountLevel(p.hero) - 1);
      return (p.busy > 0 || this.lords.length ? 1 + (speed - 1) * SADDLE.calm : speed) * (this.inMire(p) ? 0.75 : 1) * (this.quest.carry?.by === p.id ? 0.8 : 1);
    }
    if (this.inMire(p)) return FLOW.mire;
    const slip = footing(this, p);
    if (slip !== 1) return slip;
    // Whoever walks next to the bus keeps up with it.
    if (this.players.some((q) => q !== p && this.riding(q, 'bus') && dist(p, q) < RIDE.along.r)) return RIDE.along.pace;
    if (this.quest.carry?.by === p.id) return 0.88;
    return this.phase === 'explore' && !this.threat(p, 260) ? ROAM.sprint : 1;
  }

  // ---- levels and loot ----

  regionLevel(at: Point) {
    return this.keenLevel(BIOME[this.land.biomeAt(at)].level);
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
      for (const p of this.players) if (!p.visitor) this.grownUp(p);
    }
    const [, guest] = this.players;
    if (!guest.visitor) return;
    guest.xp += (amount * worth(guest.level)) / worth(home);
    while (guest.xp >= GROWTH.xp(guest.level)) {
      guest.xp -= GROWTH.xp(guest.level);
      guest.level++;
      cheer(guest);
      this.grownUp(guest);
      this.events.push({ type: 'level', level: guest.level, player: 1 });
    }
  }

  /** Weapons with a name grow with whoever carries them. */
  private grownUp(p: Player) {
    this.reach(p, 'level', p.level);
    for (const item of [p.hero.gear.main, p.hero.gear.off, ...p.hero.bag]) if (item.legend && item.level < p.level) item.level = p.level;
    this.refresh(p);
  }

  protected override killed(e: Enemy) {
    // Anything far below the players' level teaches them little.
    // Monsters keep up with players, but a land only has so much to teach: its own bosses set the measure.
    const most = this.threatLevel(this.plan.sites[this.plan.sites.length - 1].level) + LAGGING.over;
    const behind = Math.max(0, this.level - Math.min(e.level, most) - LAGGING.free);
    const special = e.traits.length ? TRAIT.xp : 1;
    const worth = (e.role || e.kin >= 0 ? 0.25 : 1) * special * XP[e.kind] * (1 + XP_GROWTH * (e.level - 1)) * (e.size > 1 ? 6 : 1) * Math.max(LAGGING.least, 1 - behind * LAGGING.each);
    // Two players meet more enemies, so each one is worth a little less.
    this.gainXp(worth / (this.coop ? 1.5 : 1));
    if (e.kin < 0) for (const p of this.players) if (p.active) {
      this.practise(p, e.boss ? MASTERY.boss : e.name ? MASTERY.named : MASTERY.kill);
      const { mount, stable } = p.hero;
      if (!this.riding(p) || !mount || mountLevel(p.hero) >= RAISE.max) continue;
      const before = mountLevel(p.hero);
      stable[mount] = (stable[mount] ?? 0) + RAISE.kill * (e.boss ? 20 : e.name ? 6 : 1);
      this.grew(p, mount, before);
    }
    if (e.kin < 0 && (e.boss || e.name) && !e.role) for (let i = 0; i < (e.boss ? RAISE.boss : RAISE.named); i++) this.addPickup('food', e.x, e.y, FOOD_AT[this.landIndex]);
    if (e.role) return;
    if (e.boss) {
      // Whoever helped it falls with it, unless another boss is still standing.
      if (!this.lords.length) for (const o of this.enemies) o.hp = Math.min(o.hp, 0);
      return;
    }
    if (e.kin < 0 && this.random() < 0.05) this.say(e.x, e.y - 14, LAST_WORDS);
    questKilled(this, e);
    if (secretKilled(this, e)) return;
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
    if (e.name) for (const p of this.players) if (p.active) { this.feat(p, 'named'); if (this.random() < SPOIL.gem.named) this.gem(p); }
    if (this.random() < RAISE.drop[small]) this.addPickup('food', e.x, e.y, FOOD_AT[this.landIndex]);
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

  /** Something for the mount to eat. */
  snack(at: Point) { this.addPickup('food', at.x, at.y, FOOD_AT[this.landIndex]); }
  /** How much more monsters take and give out here. */
  toughness(at: Point) { return foeScale(this.regionLevel(at)); }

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

  /** What bosses have kept since long ago. Everybody has luck of their own. */
  private treasure(bosses: BossId[], at: Point, level: number, wins: number, sure: boolean) {
    for (const p of this.players) {
      if (!p.active || !bosses.length) continue;
      const { hero } = p;
      const lucky = this.random() < ANCIENT.chance + ANCIENT.luck * hero.unlucky + ANCIENT.again * wins;
      if (!sure && !lucky) { hero.unlucky++; continue; }
      hero.unlucky = 0;
      const from = bosses[Math.floor(this.random() * bosses.length)];
      const spot = { x: at.x + (p.id ? 34 : -34), y: at.y + 8 };
      this.drop(p.id, spot.x, spot.y, ancientItem(this.random, from, Math.max(1, level + this.apart(p)), [hero.gear.main.kind!, hero.gear.off.kind!], p.build.luck));
      this.events.push({ type: 'legend', x: spot.x, y: spot.y - 26, name: '遠古寶藏！', colour: 0xff6a5a });
    }
  }

  /** What only these bosses have. Broken parts make it likelier, and nobody gets the same one twice. */
  private keepsake(bosses: BossId[], at: Point, level: number, wins: number, sure = false) {
    for (const p of this.players) {
      if (!p.active || !bosses.length) continue;
      const { hero } = p;
      const own = new Set([...Object.values(hero.gear), ...hero.bag].map((i) => i && keptBy(i)));
      const left = bosses.filter((b) => !own.has(b));
      for (let i = 0; i < SPOIL.gem.boss + Math.min(3, this.shattered); i++) this.gem(p);
      if (!left.length) continue;
      if (!sure && hero.missed < SPOIL.sure && this.random() >= SPOIL.chance + SPOIL.part * this.shattered + SPOIL.again * wins) { hero.missed++; continue; }
      hero.missed = 0;
      this.feat(p, 'keep');
      const from = left[Math.floor(this.random() * left.length)];
      const spot = { x: at.x + (p.id ? 52 : -52), y: at.y - 8 };
      this.drop(p.id, spot.x, spot.y, keepsakeItem(this.random, from, Math.max(1, level + this.apart(p))));
      this.events.push({ type: 'legend', x: spot.x, y: spot.y - 26, name: KEEPSAKES[from].name, colour: 0xffc14a });
    }
  }
  /** One gem of any kind. */
  gem(p: Player) {
    const id = GEM_IDS[Math.floor(this.random() * GEM_IDS.length)];
    p.hero.gems[id] = Math.min(9999, (p.hero.gems[id] ?? 0) + 1);
    this.events.push({ type: 'gem', player: p.id, gem: id });
    this.feat(p, 'gem');
  }

  dropItem(owner: 0 | 1, x: number, y: number, item: Item) { this.drop(owner, x, y, item); }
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
      if (gap > LOOT.magnet * (this.riding(p, 'pig') ? RIDE.magnet : 1)) continue;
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
    // Hundreds of them sleep far away, so only those that are awake or close by are looked at.
    const some = new Set<number>();
    this.packs.forEach((s, i) => { if (s.live) some.add(i); });
    for (const p of here) for (const o of this.close.packs.at(p)) some.add(o.i);
    some.forEach((i) => {
      const state = this.packs[i];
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
      const count = this.coop && !lone ? Math.ceil(spot.kinds.length * ROAM.coop) : spot.kinds.length > 4 ? Math.max(4, Math.round(spot.kinds.length * ROAM.solo)) : spot.kinds.length;
      for (let n = 0; n < count; n++) {
        const turn = (n / count) * Math.PI * 2;
        const r = n === 0 && spot.kinds[0] === 'nest' ? 0 : 24 + count * 1.6;
        const e = this.settleEnemy(spot.kinds[n % spot.kinds.length], spot.x + cos(turn) * r, spot.y + sin(turn) * r * 0.85, this.keenLevel(spot.level));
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

  /** The same for one that is not on any list. */
  crownEnemy(e: Enemy, name: string, size: number, hp: number, damage: number) {
    e.name = name;
    e.size = size;
    bestow(this, e, TRAIT.named);
    e.power *= damage;
    e.hp = e.maxHp = Math.round(e.maxHp * hp * (this.coop ? 1.7 : 1) * (e.kind === 'stump' || e.kind === 'sentry' ? 0.6 : 1));
  }

  /** Near a lit shrine no roaming enemy bothers anybody. */
  private sheltered(p: Point) {
    return this.land.shrines.some((s, i) => this.shrines[i] && dist(s, p) < ROAM.shelter);
  }

  protected override wake(e: Enemy) {
    if (e.stand !== undefined) return;
    if (!e.awake && this.random() < 0.09) this.say(e.x, e.y - 14, (this.random() < 0.5 && OWN_BARKS[e.kind]) || BARKS, e.id);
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
      if ((e.bored === 0 || dist(e, target) < 70) && dist(e, target) < ROAM.wakes * (e.kind === 'mimic' ? 0.35 : 1) * (this.riding(target, 'goat') ? RIDE.sneak : 1) * (unseen(this, target) ? sightOf(this) : 1)) this.wake(e);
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
    const [a, b] = this.players.map((p) => (p.active ? this.close.traps.at(p) : []));
    for (const t of a.length && b.length ? new Set([...a, ...b]) : a.length ? a : b) {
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

  override soil(x: number, y: number, r: number, el: Element, by: 0 | 1) { affect(this, x, y, r, el, by); }
  protected override graze(x: number, y: number, by: 0 | 1) { if (this.phase === 'explore') poke(this, x, y, 7, by); }
  override smash(x: number, y: number, r: number, who?: 0 | 1) {
    super.smash(x, y, r, who);
    const by = who ?? 0;
    if (who !== undefined && this.phase === 'explore') poke(this, x, y, r, by);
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
  rival(land: number, site: number): { wins: number; level: number; marks: MarkId[]; style: StyleId | null; passives: PassiveId[] } {
    const wins = this.winsAt(land, site);
    return { style: styleOf(bossKey(land, site), wins), passives: this.passivesAt(land, site), wins, level: Math.max(this.threatLevel(LANDS[land].sites[site].level), this.level - REMATCH.below) + REMATCH.levels * wins, marks: marksOf(bossKey(land, site), wins) };
  }

  /** What a boss can do the whole time depends on the difficulty. The very first ones have nothing yet. */
  private passivesAt(land: number, site: number): PassiveId[] {
    const wins = this.winsAt(land, site);
    const early = land === 0 && site < 2 && !wins && !this.cycle;
    return passivesOf(`${bossKey(land, site)}/${wins}`, this.hard - (early ? 1 : 0), this.coop && !early);
  }

  /** Whether the players can go to another land right now. */
  get canLeave() { return this.phase === 'explore' && !this.party && (!this.duel || this.duel.state === 'ask') && this.players.every((p) => !p.active || !p.downed); }

  /** Goes to a land that has been reached before, from anywhere. With a root, the fight there begins at once. */
  visit(land: number, site = -1): boolean {
    if (this.leaving || !this.canLeave || !LANDS[land] || land > this.known || (site >= 0 && !this.winsAt(land, site))) return false;
    if (land === this.landIndex && site < 0) return false;
    this.depart(land, site);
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

  // ---- sacred beasts, and the one with the cart ----

  /** Leaves a chapter. What has been given away comes back. */
  dropTale() {
    const s = this.tale;
    this.tale = null;
    const food = s?.kind === 'feed' && TALES[s.id].chapters[s.n].food;
    if (food) { const { hero } = this.players[0]; hero.food[food] = (hero.food[food] ?? 0) + s.count; }
  }
  /** Chooses which story is shown. */
  follow(id: BeastId | null) { if (id !== null && (!TALES[id] || !isOut(this, id))) return false; this.track = id; return true; }
  /** Somebody who has won a beast over can take it along. */
  pickPatron(id: 0 | 1, beast: BeastId | null) {
    const p = this.players[id];
    if (beast !== null && !(BEAST_IDS.includes(beast) && (p.hero.feats[beast] ?? 0) > 0)) return false;
    p.hero.patron = beast;
    this.refresh(p);
    return true;
  }
  /** What the next fight with one of them would be like. */
  quarry(id: BeastId | 'rover', at: Point | null = null): { wins: number; level: number; marks: MarkId[]; style: StyleId | null; passives: PassiveId[] } {
    const key = id === 'rover' ? 'road/rover' : `beast/${id}`;
    const wins = this.wins[key] ?? 0;
    const base = at ? this.regionLevel(at) : this.level;
    // He is around from the second land on, so the first meetings are easier.
    const level = Math.max(1, base + (id === 'rover' ? 1 : TALE.levels) + Math.min(12, REMATCH.levels * wins));
    return { wins, level, marks: marksOf(key, wins).filter((m) => m !== 'guard'), style: styleOf(key, wins), passives: passivesOf(`${key}/${wins}`, this.hard - (id === 'rover' && !wins ? 1 : 0), this.coop) };
  }
  meetBeast(id: BeastId | 'rover', at: Point) {
    if (!this.together(at, 190)) return;
    const spot = { x: at.x, y: at.y };
    this.clearLand();
    this.place({ x: spot.x, y: spot.y + 95 });
    this.restoreAll();
    this.lair = { id, ...spot };
    this.bearMarks(this.quarry(id, spot).marks);
    this.startTrial();
  }
  private wonLair(id: BeastId | 'rover', at: Point) {
    const key = id === 'rover' ? 'road/rover' : `beast/${id}`;
    const { wins, level } = this.quarry(id, at);
    const spot = { x: at.x, y: at.y + 40 };
    this.wins[key] = wins + 1;
    this.gainXp(60 + level * 17);
    this.restoreAll();
    this.dropForAll(spot.x, spot.y, level, this.random() < 0.15 * wins ? 4 : 3);
    this.treasure([id], spot, level, wins, false);
    this.keepsake([id], spot, level, wins, id !== 'rover');
    this.shower(at.x, at.y, 3, 3, 16);
    for (const p of this.players) {
      if (!p.active) continue;
      const before = p.hero.feats[id] ?? 0;
      this.feat(p, id);
      if (id === 'rover') { if (before === 2) this.tame(p, 'cart', at); continue; }
      if (before) continue;
      this.feat(p, 'beast');
      this.tame(p, GIFT[id], at);
      p.hero.patron ??= id;
      this.refresh(p);
    }
    if (id === 'rover') roverBeaten(this);
    else {
      const first = (this.tales[id] ?? 0) < 3;
      this.tales[id] = 3;
      if (first) {
        for (const p of this.players) if (p.active) this.feat(p, 'tale');
        // On to the next story, if there is one that has been heard of.
        if (this.track === id) this.track = BEAST_IDS.find((o) => this.tales[o] !== undefined && this.tales[o]! < 3) ?? null;
        this.events.push({ type: 'tale', state: 'over', boss: id, x: at.x, y: at.y, name: TALES[id].name, text: TALES[id].chapters[2].done });
      }
    }
    this.setPhase('explore');
    this.celebrate({ ...at, name: BOSSES[id].name }, -1, 'explore');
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
    const nook = nookOf(this);
    if (nook && actOf(this) === 'offer' && dist(p, nook) < ACT.r) return { kind: 'nook', index: this.secret.stage, x: nook.x, y: nook.y };
    const story = taleThing(this, p);
    if (story) return { kind: 'tale', index: story.n, beast: story.id, x: story.x, y: story.y };
    const cart = this.tale ? null : roverAt(this);
    if (cart && dist(p, cart) < ROVER.reach) return { kind: 'rover', index: 0, ...cart };
    const altar = at('altar', altars, 46);
    const task = questThing(this, p);
    if (task >= 0) return { kind: 'task', index: task, ...this.land.tasks[task] };
    const f = featureThing(this, p);
    if (f >= 0) return { kind: 'feature', index: f, x: this.land.features[f].x, y: this.land.features[f].y };
    const root = this.plan.sites.findIndex((s, i) => dist(p, s) < 62 && !this.open(i) && this.winsAt(this.landIndex, i) > 0);
    if (root >= 0) return { kind: 'root', index: root, x: this.plan.sites[root].x, y: this.plan.sites[root].y };
    return at('gate', gates, 48) ?? (altar && !this.altars[altar.index] ? altar : null) ?? at('merchant', [this.shop], 44) ?? at('board', [this.plan.merchant], 36)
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
    if (!thing || thing.kind === 'stone' || thing.kind === 'board') return;
    if (thing.kind === 'merchant') { this.trade(p); return; }
    if (thing.kind === 'nook') { offer(this, p); return; }
    if (thing.kind === 'task') { questUse(this, p, thing.index); return; }
    if (thing.kind === 'feature') { useFeature(this, p, thing.index); return; }
    if (thing.kind === 'tale') {
      const story = taleThing(this, p);
      if (story && (this.tale || !this.danger(p, 200))) startTale(this, p, story);
      return;
    }
    if (this.danger(p, 260) || !this.together(thing)) return;
    if (thing.kind === 'rover') { this.meetBeast('rover', thing); return; }
    if (thing.kind === 'gate') {
      if (this.gateOpen(thing.index)) this.depart(this.plan.gates[thing.index].to);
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
    const need = this.price(p);
    const out = this.stall.sold[p.id] >= STALL.stock;
    const ok = !out && p.hero.essence >= need && p.hero.bag.length < LOOT.bag;
    this.events.push({ type: 'trade', player: p.id, ok, need, out });
    if (!ok) { if (out) this.say(this.shop.x, this.shop.y - 40, HAWKER, -2); return; }
    p.hero.essence -= need;
    this.stall.sold[p.id]++;
    this.feat(p, 'buy');
    this.drop(p.id, p.x, p.y + 10, this.roll(p, Math.max(this.level, this.regionLevel(p)), this.random() < 0.08 ? 3 : 2));
  }

  /** What the next thing at the stall costs. */
  price(p: Player) { return Math.round(tradePrice(p.level) * (1 + this.stall.sold[p.id] * STALL.dearer)); }
  get shop(): Point { return this.land.stands[this.stall.at] ?? this.plan.merchant; }
  private standAt(round: number) { return Math.floor(hash(round, this.landIndex, 77) * this.land.stands.length); }

  /** Chests fill up again and the merchant moves on, but never while somebody is looking. */
  private stepRounds(here: Player[]) {
    if (Math.round(this.phaseT * 60) % 30) return;
    const round = Math.floor(this.time / CHEST.every);
    if (round !== this.round) {
      this.round = round;
      this.stale = true;
      this.events.push({ type: 'refill' });
    }
    if (this.stale) {
      let left = false;
      this.land.chests.forEach((c, i) => {
        if (!this.chests[i]) return;
        if (here.some((p) => dist(p, c) < CHEST.away)) { left = true; return; }
        this.chests[i] = false;
        const vault = this.land.vaults.find((v) => v.chest === i);
        if (vault) for (const o of vault.gate) this.gone.delete(o);
      });
      this.stale = left;
    }
    const market = Math.floor(this.time / STALL.stay);
    if (market !== this.stall.round && !here.some((p) => dist(p, this.shop) < STALL.away)) this.stall = { at: this.standAt(market), round: market, sold: [0, 0] };
  }
  private stale = false;
  /** Seconds until the merchant packs up. */
  get stays() { return STALL.stay - (this.time % STALL.stay); }
  /** Seconds until all chests are full again. */
  get refill() { return CHEST.every - (this.time % CHEST.every); }

  // ---- mounts, titles and what else people are proud of ----

  /** Whether this player sits on a mount, or on this one. */
  riding(p: Player, id?: MountId) { return p.riding && !!p.hero.mount && (!id || p.hero.mount === id); }

  override canRide(p: Player) { return (this.phase === 'explore' || this.phase === 'fight' || this.phase === 'rest') && !!p.hero.mount && !this.party && !this.duel; }
  override floats(p: Player) { return this.riding(p, 'duck') || this.riding(p, 'mill'); }
  protected override leap(p: Player) { return this.riding(p, 'hare') ? RIDE.jump : this.riding(p, 'goose') || this.riding(p, 'loong') ? RIDE.glide : lightness(this, p); }
  protected override steady(p: Player) { return this.riding(p, 'turtle') || this.riding(p, 'mill') ? RIDE.shell : 0; }

  private findMount(p: Player, vault: boolean, at: Point) {
    const { hero } = p;
    const missing = MOUNT_IDS.filter((m) => MOUNTS[m].weight && !hero.mounts.includes(m));
    if (!missing.length) return;
    hero.dry++;
    // The first one comes soon, so that nobody has to walk a land this large for long.
    if (hero.dry < (hero.mounts.length ? RIDE.sure : 3) && this.random() >= (vault ? RIDE.vault : RIDE.chest)) return;
    hero.dry = 0;
    let roll = this.random() * missing.reduce((n, m) => n + MOUNTS[m].weight, 0);
    const id = missing.find((m) => (roll -= MOUNTS[m].weight) < 0) ?? missing[0];
    this.tame(p, id, at);
  }

  private tame(p: Player, id: MountId, at: Point) {
    const { hero } = p;
    if (hero.mounts.includes(id)) return;
    hero.mounts.push(id);
    hero.mount ??= id;
    this.refresh(p);
    this.feat(p, 'mount');
    this.events.push({ type: 'mount', player: p.id, mount: id }, { type: 'legend', x: at.x, y: at.y - 10, name: MOUNTS[id].name, colour: parseInt(MOUNTS[id].colour.slice(1), 16) });
  }

  /** Gives a mount something to eat, until it is grown by a level or the bag is empty. */
  feedMount(id: 0 | 1, mount: MountId): number {
    const p = this.players[id];
    const before = mountLevel(p.hero, mount);
    const bites = feed(p.hero, mount);
    if (bites) { this.feat(p, 'feed', bites); this.grew(p, mount, before); }
    return bites;
  }
  private grew(p: Player, mount: MountId, before: number) {
    const level = mountLevel(p.hero, mount);
    if (level === before) return;
    this.refresh(p);
    this.events.push({ type: 'grown', player: p.id, mount, level });
  }

  /** What each mount does by itself. */
  private stepRides(here: Player[]) {
    this.stepTalk(here);
    for (const p of here) {
      if (!this.riding(p)) continue;
      this.feat(p, 'ride', STEP);
      p.gait += STEP;
      const beat = (every: number) => Math.floor(p.gait / every) !== Math.floor((p.gait - STEP) / every);
      const strong = 1 + RAISE.power * (mountLevel(p.hero) - 1);
      switch (p.hero.mount) {
        case 'snail': p.hp = Math.min(this.maxHp(p), p.hp + this.maxHp(p) * RIDE.heal * STEP); break;
        case 'panda': if (!p.moving && p.air === 0) { p.hp = Math.min(this.maxHp(p), p.hp + this.maxHp(p) * RIDE.feast * STEP); p.mana = Math.min(this.maxMana(p), p.mana + this.maxMana(p) * RIDE.feast * STEP); } break;
        case 'loong': case 'tabby': {
          const storm = p.hero.mount === 'loong';
          if ((storm && !p.moving) || !beat(storm ? RIDE.thunder.every : RIDE.gate.every)) break;
          const how = storm ? RIDE.thunder : RIDE.gate;
          const e = this.enemies.filter((o) => !this.untouchable(o) && dist(p, o) < how.reach).sort((a, b) => dist(p, a) - dist(p, b))[0];
          if (!e) break;
          const at = { x: e.x, y: e.y };
          this.events.push(storm ? { type: 'fall-in', x: at.x, y: at.y, r: how.r, dur: 0.01, sky: 'bolt' } : { type: 'slam', x: at.x, y: at.y, r: how.r });
          for (const o of [...this.enemies]) {
            if (this.untouchable(o) || dist(at, o) > how.r + this.radius(o)) continue;
            this.strike(o, p, this.scaled(p, how.damage * strong), { school: 'none', heavy: !storm, dir: atan2(o.y - p.y, o.x - p.x), element: storm ? 'storm' : undefined });
            if (!storm) this.daze(o, 0.9);
          }
          break;
        }
        case 'robin': for (const q of here) if (!q.downed && dist(p, q) < RIDE.glow) q.hp = Math.min(this.maxHp(q), q.hp + this.maxHp(q) * RIDE.heal * STEP); break;
        case 'cart': {
          if (p.moving && beat(RIDE.coin)) this.addPickup('essence', p.x, p.y);
          if (p.moving && beat(RIDE.broth.every)) for (const s of [-0.35, 0, 0.35]) this.addShot(p.id, p.x, p.y - 6, p.facing + Math.PI + s, 210, this.scaled(p, RIDE.broth.damage * strong), 1, { kind: 'orb', life: 0.8, r: 6, school: 'none', skill: true });
          break;
        }
        case 'bus': for (const id of Object.keys(p.cools) as (keyof typeof p.cools)[]) p.cools[id] = Math.max(0, (p.cools[id] ?? 0) - STEP); break;
        case 'cat': if (p.moving && beat(RIDE.coin)) this.addPickup('essence', p.x, p.y); break;
        case 'crab': case 'lion': {
          const how = p.hero.mount === 'crab' ? RIDE.claw : RIDE.roar;
          if (!beat(how.every)) break;
          const near = this.enemies.filter((e) => !this.untouchable(e) && dist(p, e) < how.r + this.radius(e));
          if (p.hero.mount === 'lion') this.events.push({ type: 'slam', x: p.x, y: p.y, r: how.r });
          for (const e of p.hero.mount === 'lion' ? near : near.slice(0, 2)) this.strike(e, p, this.scaled(p, how.damage * strong), { school: 'none', heavy: p.hero.mount === 'lion', dir: atan2(e.y - p.y, e.x - p.x) });
          break;
        }
        case 'deer': case 'unicorn': {
          if (p.hero.mount === 'unicorn') for (const id of Object.keys(p.cools) as (keyof typeof p.cools)[]) p.cools[id] = Math.max(0, (p.cools[id] ?? 0) - STEP);
          if (!beat(RIDE.star.every)) break;
          const e = this.enemies.filter((o) => !this.untouchable(o) && dist(p, o) < RIDE.star.r).sort((a, b) => dist(p, a) - dist(p, b))[0];
          if (e) this.addShot(p.id, p.x, p.y - 8, atan2(e.y - p.y, e.x - p.x), 260, this.scaled(p, RIDE.star.damage * strong), 0, { kind: 'spirit', life: 1.2, home: 7, school: 'none', skill: true });
          break;
        }
        case 'fox': p.mana = Math.min(this.maxMana(p), p.mana + 6 * (RIDE.mana - 1) * STEP); break;
        case 'dragon': if (p.moving && beat(RIDE.trail.every)) addSpell(this, p, 'trail', p.x, p.y + 4, RIDE.trail.r, RIDE.trail.dur, 4 + this.might(p) * 0.8); break;
        case 'rhino': {
          if (!p.moving || !beat(RIDE.trample.every)) break;
          for (const e of [...this.enemies]) {
            if (this.untouchable(e) || dist(p, e) > RIDE.trample.r + this.radius(e)) continue;
            this.strike(e, p, this.scaled(p, RIDE.trample.damage * strong), { school: 'none', heavy: true, dir: atan2(e.y - p.y, e.x - p.x) });
          }
          this.smash(p.x, p.y, RIDE.trample.r, p.id);
          break;
        }
        default: break;
      }
    }
  }

  /** Whether a rider can smell this chest from here. */
  sniffs(c: Point) { return this.players.some((p) => p.active && this.riding(p, 'pig') && dist(p, c) < RIDE.sniff); }

  /** Something worth remembering. Titles and outfits come from it. */
  override feat(p: Player, id: FeatId, n = 1) {
    const { hero } = p;
    const had = (need?: { feat: FeatId; n: number }) => earned(hero, need);
    const titles = TITLE_IDS.filter((t) => TITLES[t].need.feat === id && !had(TITLES[t].need));
    const skins = SKIN_IDS.filter((s) => SKINS[s].need?.feat === id && !had(SKINS[s].need));
    hero.feats[id] = (hero.feats[id] ?? 0) + n;
    for (const t of titles) if (had(TITLES[t].need)) {
      this.events.push({ type: 'title', player: p.id, title: t });
      // The first one is worn at once, so that people notice that there are any.
      if (!hero.title) { hero.title = t; this.refresh(p); }
    }
    for (const s of skins) if (had(SKINS[s].need)) this.events.push({ type: 'skin', player: p.id, skin: s });
    const chance = CHATTY[id];
    if (chance && hero.title && p.hush === 0 && this.random() < chance) this.quip(p);
  }

  /** Whoever wears a title has lines of their own, never the same one twice in a row. */
  quip(p: Player): boolean {
    const { title } = p.hero;
    if (!title || p.downed) return false;
    const lines = QUIPS[title];
    p.line = (p.line + 1 + Math.floor(this.random() * (lines.length - 1))) % lines.length;
    p.hush = QUIET;
    this.events.push({ type: 'say', x: p.x, y: p.y - 40, text: lines[p.line], who: -10 - p.id });
    return true;
  }
  /** Now and then somebody talks for no reason at all. */
  private stepTalk(here: Player[]) { for (const p of here) if (p.hush === 0 && p.hero.title && this.random() < STEP / 24) this.quip(p); }

  /** Something that is counted by a value, not by how often it happens. */
  private reach(p: Player, id: FeatId, value: number) { const more = value - (p.hero.feats[id] ?? 0); if (more > 0) this.feat(p, id, more); }

  wearSkin(id: 0 | 1, skin: SkinId) { const { hero } = this.players[id]; if (!SKINS[skin] || !earned(hero, SKINS[skin].need)) return false; hero.skin = skin; this.players[id].suit = { n: 0, wait: 0 }; this.refresh(this.players[id]); return true; }
  wearTitle(id: 0 | 1, title: TitleId | null) {
    const p = this.players[id];
    if (title && (!TITLES[title] || !earned(p.hero, TITLES[title].need))) return false;
    p.hero.title = title;
    this.refresh(p);
    if (title) this.quip(p);
    return true;
  }
  pickMount(id: 0 | 1, mount: MountId) { const { hero } = this.players[id]; if (!hero.mounts.includes(mount)) return false; hero.mount = mount; this.refresh(this.players[id]); return true; }

  /** Somebody tells one of these. */
  say(x: number, y: number, lines: readonly string[], who = -1) { this.events.push({ type: 'say', x, y, text: lines[Math.floor(this.random() * lines.length)], who }); }
  protected override fell(p: Player) { this.feat(p, 'fall'); if (this.random() < 0.3 && this.quip(p)) return; if (this.random() < 0.5) this.say(p.x, p.y - 30, FALLS, -10 - p.id); }
  protected override dropped(p: Player) { this.feat(p, 'down'); if (this.random() < 0.6) this.say(p.x, p.y - 24, DOWNS, -10 - p.id); }

  // ---- two against each other ----

  /** Asks the other player for a duel, or says yes to one that was asked for. */
  challenge(id: 0 | 1): boolean {
    const [a, b] = this.players;
    if (this.duel) {
      if (this.duel.state !== 'ask') return false;
      if (this.duel.by === id) { this.duel = null; this.events.push({ type: 'duel', state: 'off', player: id }); return true; }
    }
    if (this.phase !== 'explore' || this.party || this.leaving || !a.active || !b.active || a.downed || b.downed) return false;
    if (!this.duel) {
      this.duel = { by: id, state: 'ask', t: 0, x: 0, y: 0, r: DUEL.r, hp: [0, 0], winner: null };
      this.events.push({ type: 'duel', state: 'ask', player: id });
      return true;
    }
    if (dist(a, b) > 420 || this.danger(a, 200) || this.danger(b, 200)) return false;
    this.startDuel();
    return true;
  }

  decline(id: 0 | 1): boolean {
    if (this.duel?.state !== 'ask') return false;
    this.duel = null;
    this.events.push({ type: 'duel', state: 'off', player: id });
    return true;
  }
  /** Whether both could fight each other right here. */
  get canDuel() {
    const [a, b] = this.players;
    return this.phase === 'explore' && !this.party && !this.leaving && a.active && b.active && !a.downed && !b.downed && dist(a, b) < 420 && !this.danger(a, 200) && !this.danger(b, 200);
  }

  private startDuel() {
    const [a, b] = this.players;
    const d = this.duel!;
    // Whoever lives here steps back for as long as it takes.
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    this.enemies = this.enemies.filter((e) => dist(e, mid) > 900);
    this.packs.forEach((p, i) => { if (dist(this.land.packs[i], mid) < 980) p.live = false; });
    this.shots = [];
    this.spells = [];
    this.acts = [];
    this.zones = [];
    Object.assign(d, { ...mid, state: 'count', t: DUEL.count, hp: [a.hp, b.hp] });
    for (const p of this.players) {
      this.unseat(p, 0);
      p.x = mid.x + (p.id ? 70 : -70);
      p.y = mid.y;
      p.facing = p.id ? Math.PI : 0;
      p.swing = p.shot = p.dodge = p.air = 0;
      this.contain(p, 7);
      p.px = p.x; p.py = p.y;
      p.hp = this.maxHp(p);
      p.mana = this.maxMana(p);
      p.stamina = this.maxStamina(p);
      p.rage = 0;
      p.lock = -1;
      const e = this.addEnemy('sentry', p.x, p.y);
      this.events.pop();
      Object.assign(e, { stand: p.id, hidden: true, awake: false, state: 'move', hp: 1e9, maxHp: 1e9, size: 0.62, name: '' });
    }
    this.events.push({ type: 'duel', state: 'start', player: d.by });
  }

  /** Returns true while the rest of the world has to wait. */
  private stepDuel(): boolean {
    const d = this.duel;
    if (!d) return false;
    const [a, b] = this.players;
    if (!a.active || !b.active || this.phase !== 'explore') { this.endDuel(null); return false; }
    if (d.state === 'ask') {
      if ((d.t += STEP) > 15) { this.duel = null; this.events.push({ type: 'duel', state: 'off', player: d.by }); }
      return false;
    }
    if (d.state === 'count') {
      for (const p of this.players) { p.invuln = 0.1; p.stamina = this.maxStamina(p); p.swing = p.shot = 0; }
      if ((d.t -= STEP) > 0) return true;
      d.state = 'on';
      d.t = 0;
      this.shots = [];
      this.events.push({ type: 'duel', state: 'go', player: d.by });
      return true;
    }
    d.t += STEP;
    if (d.state === 'on') {
      // After a minute and a half whoever has more left wins.
      if (d.t > DUEL.most) this.decide(a.hp / this.maxHp(a) >= b.hp / this.maxHp(b) ? 0 : 1);
      return true;
    }
    for (const p of this.players) { p.invuln = 0.2; p.swing = 0; }
    if (d.t > DUEL.over) this.endDuel(d.winner);
    return true;
  }

  private decide(winner: 0 | 1) {
    const d = this.duel!;
    d.state = 'over';
    d.winner = winner;
    d.t = 0;
    this.enemies = this.enemies.filter((e) => e.stand === undefined);
    this.shots = [];
    this.spells = [];
    this.acts = [];
    this.feat(this.players[winner], 'duel');
    this.feat(this.players[winner ? 0 : 1], 'lost');
    this.events.push({ type: 'duel', state: 'over', player: winner, winner });
  }

  /** Nobody loses anything: everybody has at least the health of before. */
  private endDuel(_winner: 0 | 1 | null) {
    const d = this.duel;
    this.duel = null;
    this.enemies = this.enemies.filter((e) => e.stand === undefined);
    if (d && d.state !== 'ask') for (const p of this.players) if (p.active && !p.downed) p.hp = Math.min(this.maxHp(p), Math.max(d.hp[p.id], this.maxHp(p) * 0.5));
  }

  protected override mayDrink() { return !this.duel || this.duel.state === 'ask'; }

  /**
   * A hit in a duel counts as a share of all health, by what the weapon is made for and not by how strong it has become.
   * Better gear and higher levels still help, but a friend who started yesterday has a chance.
   */
  protected override spar(on: 0 | 1, by: Player, damage: number, hit: Hit) {
    const d = this.duel;
    const p = this.players[on];
    if (d?.state !== 'on' || p.downed) return;
    if (p.invuln > 0 || (p.air > 0 && hit.school === 'none')) {
      if (p.dodge > 0) this.events.push({ type: 'evade', x: p.x, y: p.y, player: p.id });
      return;
    }
    const plain = damage / this.edge(by);
    const chance = Math.min(40, by.build.crit + WEAPONS[by.weapon].crit) / 100;
    const crit = !!hit.sure || by.sure > 0 || this.random() < chance;
    if (crit) by.sure = 0;
    const more = Math.max(0.85, Math.min(1.25, 1 + (this.might(by) - this.might(p)) * 0.01 + by.build.power / 400));
    const share = Math.min(0.22, (plain * more * (crit ? 1.45 : 1) * (1 - Math.min(40, p.build.armor) / 160)) / DUEL.health) * (p.stone > 0 ? 0.7 : 1);
    let hurt = Math.max(1, Math.round(share * this.maxHp(p)));
    if (p.shield > 0) { const taken = Math.min(p.shield, hurt); p.shield -= taken; hurt -= taken; }
    p.hp = Math.max(1, p.hp - hurt);
    p.kx += cos(hit.dir) * (hit.heavy ? 150 : 60);
    p.ky += sin(hit.dir) * (hit.heavy ? 150 : 60);
    by.rage = Math.min(100, by.rage + 2.2);
    this.events.push({ type: 'hurt', x: p.x, y: p.y, damage: hurt, player: p.id });
    if (p.hp <= 1) this.decide(by.id);
  }

  // ---- after a boss ----

  private stepParty(confirm: boolean): boolean {
    const o = this.party;
    if (!o) return false;
    o.t += STEP;
    this.time += STEP;
    for (const p of this.players) { p.invuln = 1; p.moving = false; }
    // Whoever is in a hurry may go on after the dance.
    if (o.t < PARTY.dance + PARTY.pose && !(confirm && o.t > PARTY.dance + 0.6)) return true;
    this.party = null;
    if (o.after === 'won') this.setPhase('won');
    return true;
  }

  private celebrate(s: Point & { name: string }, site: number, after: 'explore' | 'won') {
    const here = this.players.filter((p) => p.active);
    here.forEach((p, i) => {
      p.x = p.px = s.x + (here.length > 1 ? (i ? 34 : -34) : 0);
      p.y = p.py = s.y + 74;
      p.swing = p.shot = p.dodge = p.air = p.whirl = 0;
      p.thrown = null;
      p.slam = null;
      p.facing = Math.PI / 2;
      p.safeX = p.x;
      p.safeY = p.y;
      this.feat(p, 'dance');
      this.feat(p, 'boss');
      if (!this.bruised[p.id]) this.feat(p, 'clean');
    });
    for (const p of here) this.quip(p);
    this.party = { t: 0, site, name: s.name, x: s.x, y: s.y + 74, after };
    this.events.push({ type: 'party', site, name: s.name });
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
    const { waves } = this.trial!;
    this.waveTotal = waves.length;
    this.bruised = [false, false];
    this.shattered = 0;
    const fight = this.site >= 0 && waves.some((v) => v.bosses);
    const { style, passives } = this.lair ? this.quarry(this.lair.id, this.lair) : fight ? this.rival(this.landIndex, this.site) : { style: null, passives: [] };
    this.ordeal = newOrdeal(passives, this.lair || this.rematch || this.marks.size ? style : null);
    // Whoever has beaten the first bosses of a long fight does not have to start all over.
    const from = this.altar < 0 && !this.rematch && this.half === `${this.landIndex}:${this.site}` ? waves.length : 1;
    if (from > 1) this.events.push({ type: 'twist', x: this.trial!.x, y: this.trial!.y, name: '從合體開始', text: '前面三隻已經打倒過了' });
    this.startSiteWave(from);
  }

  private startSiteWave(n: number) {
    const { waves } = this.trial!;
    const wave = waves[n - 1];
    if (waves[n - 2]?.bosses && wave.bosses) {
      if (this.site >= 0 && !this.rematch) this.half = `${this.landIndex}:${this.site}`;
      this.events.push({ type: 'twist', x: this.trial!.x, y: this.trial!.y, name: '合體！', text: '三張牌疊在一起，變成了別的東西' });
    } else if ((wave.bosses?.length ?? 0) > 2) this.events.push({ type: 'twist', x: this.trial!.x, y: this.trial!.y, name: '三缺一', text: '三隻要差不多同時打倒，不然會互相扶起來' });
    this.wave = n;
    this.fillQueue(Object.fromEntries(Object.entries(wave.foes ?? {}).map(([kind, n]) => [kind, Math.ceil(n * (this.site >= 0 ? EVENT.before : EVENT.foes))])));
    for (const e of wave.elites ?? []) this.queue.push({ kind: e.kind, elite: e.name });
    // The wave before a boss has somebody in charge, and in the later lands two of them.
    if (this.site >= 0 && !this.rematch && wave.foes) {
      const kinds = Object.keys(wave.foes) as EnemyKind[];
      const count = (this.landIndex > 4 ? 2 : 1) + (this.coop && this.landIndex > 0 ? 1 : 0);
      for (let i = 0; i < count; i++) this.queue.splice(Math.floor(this.queue.length * (0.4 + 0.3 * i)), 0, { kind: kinds[(i + this.site) % kinds.length], elite: CAPTAINS[(this.landIndex * 3 + this.site * 2 + i) % CAPTAINS.length] });
    }
    for (const boss of wave.bosses ?? []) this.queue.push({ kind: 'boss', boss });
    this.setPhase('fight');
  }

  protected override endWave() {
    this.recover();
    if (this.wave < this.waveTotal) {
      this.setPhase('rest');
      return;
    }
    const { site, altar, rematch, lair } = this;
    const trial = this.trial!;
    this.site = this.altar = -1;
    this.lair = null;
    this.rematch = false;
    this.marks.clear();
    this.quiet();
    this.shots = [];
    const level = this.keenLevel(trial.level) + (altar >= 0 ? EVENT.levels : 0);
    const beaten = trial.waves.flatMap((v) => v.bosses ?? []);
    if (lair) { this.wonLair(lair.id, lair); return; }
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
      this.treasure(beaten, { x: trial.x, y: trial.y + 40 }, tough, wins, beaten.includes('triad'));
      this.keepsake(beaten, { x: trial.x, y: trial.y + 40 }, tough, wins);
      this.shower(trial.x, trial.y, 1, 2, 12 + wins * 3);
      this.events.push({ type: 'rematch', site, wins: wins + 1 });
      this.setPhase('explore');
      this.celebrate(trial, site, 'explore');
      return;
    }
    this.wins[key] = (this.wins[key] ?? 0) + 1;
    this.sites[site] = true;
    this.half = '';
    this.bonus.hp += CLEANSE.hp;
    this.bonus.power += CLEANSE.power;
    this.gainXp(60 + level * 18);
    this.restoreAll();
    const last = site === this.sites.length - 1;
    this.dropForAll(trial.x, trial.y + 40, level + 1, 3);
    this.treasure(beaten, { x: trial.x, y: trial.y + 40 }, level, 0, beaten.includes('triad'));
    this.keepsake(beaten, { x: trial.x, y: trial.y + 40 }, level, 0);
    this.shower(trial.x, trial.y, 3, 3, 14);
    this.events.push({ type: 'cleanse', index: site });
    const end = last && this.landIndex === LANDS.length - 1;
    if (last && !end) this.unlocked = Math.max(this.unlocked, this.landIndex + 1);
    if (end) {
      this.finished = true;
      for (const p of this.players) if (p.active) this.tame(p, 'deer', { x: trial.x, y: trial.y });
    }
    this.setPhase('explore');
    this.celebrate(trial, site, end ? 'won' : 'explore');
  }

  protected override randomSpot(): Point {
    const s = this.trial!;
    const turn = this.random() * Math.PI * 2;
    const far = 70 + Math.sqrt(this.random()) * (s.r - 105);
    return { x: s.x + cos(turn) * far, y: s.y + sin(turn) * far };
  }

  protected override spawn(kind: EnemyKind, elite?: string, boss?: BossId): Enemy {
    const s = this.trial!;
    if (this.lair && boss) {
      const { wins, level } = this.quarry(this.lair.id, this.lair);
      const e = this.addBoss(boss, level, s.x, s.y - 60);
      e.hp = e.maxHp = e.baseHp = Math.round(e.maxHp * (1 + REMATCH.hp * Math.min(8, wins)) * (boss === 'rover' ? 0.8 : 1));
      if (boss === 'rover') greet(this, e);
      return e;
    }
    // Altars are a challenge nobody has to take, so what guards them is stronger than the land around.
    const level = this.rematch ? this.rival(this.landIndex, this.site).level : this.keenLevel(s.level) + (this.altar >= 0 ? EVENT.levels : 0);
    if (boss) {
      // A pair stands apart, one alone waits at the root.
      const all = s.waves[this.wave - 1].bosses ?? [boss];
      const pair = all.length > 1;
      const turn = (all.indexOf(boss) / all.length) * Math.PI * 2 + (all.length > 2 ? Math.PI / 2 : 0);
      const side = pair ? cos(turn) * 90 : 0;
      const { wins, level: tough } = this.rival(this.landIndex, this.site);
      const e = this.addBoss(boss, this.rematch ? tough : level, s.x + side, s.y + (pair ? sin(turn) * 90 : this.rematch ? -60 : 70));
      if (this.rematch) e.hp = e.maxHp = e.baseHp = Math.round(e.maxHp * (1 + REMATCH.hp * wins));
      return e;
    }
    const e = super.spawn(kind);
    this.setLevel(e, level);
    if (elite) { this.promote(e, elite); if (CAPTAINS.includes(elite)) { e.size = 1.45; e.hp = e.maxHp = Math.round(e.maxHp * (this.landIndex ? 0.7 : 0.5)); } }
    else if (this.random() < traitChance(level, false)) bestow(this, e, 1);
    return e;
  }

  override contain(o: Point, r: number, flying = false) {
    super.contain(o, r, flying);
    const ring = this.trial ?? (this.phase === 'lobby' ? { ...this.spawnPoint(), r: 90 } : this.duel && this.duel.state !== 'ask' && 'hero' in o ? this.duel : null);
    if (!ring) return;
    const far = dist(o, ring);
    const limit = ring.r - r;
    if (far <= limit) return;
    o.x = ring.x + ((o.x - ring.x) / far) * limit;
    o.y = ring.y + ((o.y - ring.y) / far) * limit;
  }
}
