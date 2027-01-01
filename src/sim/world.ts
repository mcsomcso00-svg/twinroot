import { asin, atan2, cos, hypot, sin, sq } from './exact';
import {
  ATTACKS, COOP_COUNT, BLOOM, DROPS, ENEMIES, LEASH, PICKUP, PLAYER, REST_HEAL, REST_TIME,
  SPAWN_GAP, SPAWN_TIME, STEP, WAVE, WAVES, WAVE_GROWTH, WAVE_LEVEL,
} from '../data/tuning';
import { bodyOf, BOSSES, TRIO } from '../data/bosses';
import type { FeatId } from '../data/joy';
import { BOSS, bossHealth, foeScale, HARD, tempo } from '../data/land';
import { GROWTH, grown, UPGRADE, VISIT, raiseCost, salvageValue, upgradeCost } from '../data/gear';
import { CRY, MOVES, pointsAt, RECALL, SKILL, STANCE, STONE, WHIRL, WIND } from '../data/skills';
import { ART, MADE_OF, MASTERY, WAY } from '../data/arts';
import { TALENTS } from '../data/talents';
import { forkOf, isArt, keysOf, masteryOf, putOn, rush, wayShare, waySure } from './ways';
import { mix } from './mix';
import { stepCoats } from './arts';
import { spur, stepSpoils } from './spoils';
import { GEMS, rerollCost, type GemId, type Spur } from '../data/spoils';
import { RAISE, SADDLE, type FoodId } from '../data/stable';
import { gutsOf, mountLevel, mountMove, stepRush } from './mounts';
import { BURN, CHILL, CRIT, KICK, POISON, WEAPONS, type Melee, type Shooter } from '../data/weapons';
import { buildOf, canLearn, fit, GEAR_SLOTS, improve, newHero, raise, reroll, slotOf, socketsOf, spentPoints, weaponPower, type Span } from './gear';
import { BossMind } from './boss';
import { bitten, chilled, giftShare, prick, stepGifts } from './gifts';
import { GIFT } from '../data/trials';
import { stepHarsh } from './harsh';
import { stepSeal, type Seal } from './seals';
import { legendGift } from './legends';
import { SMALL_MINDS } from './small';
import { bendShots, caught, front, outlives, parting } from './wilds';
import { isWild } from '../data/wilds';
import { addSpell, rankPower, reach, stepAllies, stepBlooms, stepSpells, useSkill } from './spells';
import { arenaMap, hollow, type GameMap, type Obstacle, type Point } from './map';
import { rng } from './noise';
import { guardedBy, lastWords, stepTraits } from './traits';
import type { Element } from "./types";
import { castUlt, gainRage, infusions, type Act } from './ults';
import { comeAlong } from './patrons';
import { ULT, type Infusion } from '../data/ults';
import { capped, newLord, newOrdeal, ordealShare, remember, shakeUp, stepOrdeal, woe, type Ordeal } from './ordeal';
import { POISE } from '../data/ordeals';
import { cover, match, matchShare, stepTeams, type Toss } from './teams';
import type {
  Ally, Beam, Block, BlockKind, Bloom, BossId, Command, CoreSkill, Enemy, EnemyKind, Field, FieldKind, GameEvent, GearSlot, Hero, Item, Loot, Mine, Phase, Pickup, Player, Ring, School, Shot, SkillId, Spell, Zone, WeaponKind,
  Rope,
} from './types';

const TAU = Math.PI * 2;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => hypot(a.x - b.x, a.y - b.y);
const angleTo = (a: { x: number; y: number }, b: { x: number; y: number }) => atan2(b.y - a.y, b.x - a.x);
const angleGap = (a: number, b: number) => Math.abs(((a - b + Math.PI) % TAU + TAU) % TAU - Math.PI);
const len = (c: Command) => hypot(c.mx, c.my);
const tick = (v: number) => Math.max(0, v - STEP);

/** What kind of hit something is. */
export interface Hit { school: School; dir: number; heavy?: boolean; sure?: boolean; /** Comes from a skill, not from the weapon in hand. */ skill?: boolean; /** What it is made of. Without it a blow is made of what the weapon is made of. */ element?: Infusion }

/** Whether a direction from the middle of a wave leads through one of its openings. */
export function inGap(o: Ring, angle: number, spare = 0) {
  for (let i = 0; i < o.gaps; i++) if (angleGap(angle, o.turn + (i / o.gaps) * TAU) < o.half + spare) return true;
  return false;
}

function newPlayer(id: 0 | 1, at: Point, hero: Hero, hand: 0 | 1 = 0): Player {
  const x = at.x + (id === 0 ? -30 : 30);
  const y = at.y;
  return {
    id, active: false, played: false, x, y, px: x, py: y, kx: 0, ky: 0,
    facing: id === 0 ? 0 : Math.PI, moving: false, heading: 0,
    hp: PLAYER.hp, stamina: PLAYER.stamina, staminaWait: 0, mana: PLAYER.mana, potions: PLAYER.potions,
    rage: 0, lock: -1, hero, hand, level: 1, xp: 0, sparks: 0, visitor: false, build: buildOf(hero, hand), weapon: (hand ? hero.gear.off : hero.gear.main).kind!,
    stance: 0, coat: 0, coatKind: 'fire', charged: 0, free: 0, flow: 0, flowT: 0, flowOn: -1, idle: 9, rooted: 0, casts: 0, spare: 0, swapped: 0, phoenix: 0, again: 0, anchor: null, parry: 0, rolls: 0, rolled: 0,
    cools: {}, fury: 0, stone: 0, wind: 0, shield: 0, shieldT: 0, ward: 0, spree: 0, spreeT: 0, stars: 0, count: 0, sure: 0, deadly: 0, eager: 0, pressing: false, slam: null,
    whirl: 0, gale: 0, ambush: 0, saver: 0, swing: 0, swingDur: 0, combo: 0, comboWait: 0, swingHits: [], kick: 0, kicked: false, shot: 0, shotDur: 1,
    dodge: 0, dodgeDir: 0, invuln: 0, air: 0, airTime: 1, thrown: null, safeX: x, safeY: y, using: false, downed: false, riding: false, shaken: 0, guts: 0, gutsT: 0, run: 0, lance: false, rush: 0, rushDir: 0, rammed: [], trick: 0, busy: 0, spoils: {}, suit: { n: 0, wait: 0 }, hush: 6, line: 0, afloat: false, held: null, pricked: 0, gait: 0, revive: 0, reviving: false,
    stats: { kills: 0, damage: 0, revives: 0, downs: 0 },
  };
}

/** The whole game state plus the rules that advance it by one fixed step. */
/** Anything a player does on purpose. */
/** Skills that leave the ground or the place. */
const JUMPS = new Set<SkillId>(['leap', 'blink', 'vault', 'hopshot', 'updraft']);
const meant = (hit: Hit) => hit.school !== 'none';

export class World {
  /** Who struck the last blow at whatever fell last. */
  finisher: 0 | 1 = 0;
  phase: Phase = 'lobby';
  phaseT = 0;
  wave = 0;
  /** How many waves the current fight has. */
  waveTotal = WAVES.length;
  players: [Player, Player];
  enemies: Enemy[] = [];
  shots: Shot[] = [];
  zones: Zone[] = [];
  pickups: Pickup[] = [];
  rings: Ring[] = [];
  beams: Beam[] = [];
  fields: Field[] = [];
  blooms: Bloom[] = [];
  loot: Loot[] = [];
  /** Things players have called up, and helpers that fight by themselves. */
  spells: Spell[] = [];
  allies: Ally[] = [];
  /** Things that happened since the list was last emptied, for sound and effects. */
  events: GameEvent[] = [];
  /** Obstacles and hidden traps that a fight has brought. */
  blocks: Block[] = [];
  mines: Mine[] = [];
  /** Something pushes everybody along the ground. A rock to hide behind helps. */
  drift: { dir: number; speed: number; t: number } | null = null;
  /** Seconds of darkness left. */
  gloom = 0;
  /** Seconds left in which every direction is the wrong one. */
  mirror = 0;
  ropes: Rope[] = [];
  /** Which of several bosses is doing something big at the moment, or -1. */
  turn = -1;
  /** Ultimates that are still going on. */
  acts: Act[] = [];
  /** Skills that come a second time by themselves, and how strong what is being cast right now is. */
  private echoes: { p: Player; id: SkillId; t: number; power: number; spot: Point }[] = [];
  surge = 1;
  /** What makes a repeated boss fight harder. */
  marks = new Set<string>();
  /** What is special about the present boss, seconds since its stage began, and parts broken off in this fight. */
  ordeal: Ordeal = newOrdeal();
  stageT = 0;
  shattered = 0;
  /** Which land this is, for whoever brings friends. */
  landIndex = 0;
  /** What has to be solved before a boss can be hurt again. */
  seal: Seal | null = null;
  /** Seconds each player has been standing in the heat of a boss. */
  scorch: [number, number] = [0, 0];
  /** Who has been hurt in this fight. */
  bruised: [boolean, boolean] = [false, false];
  /** Whose doing the present moment is. Only matters in a duel. */
  protected acting: 0 | 1 | -1 = -1;
  /** Permanent upgrades, shared by both players. */
  bonus = { hp: 0, stamina: 0, power: 0, potions: 0 };
  /** From food, for a while. */
  boost = { power: 0, armor: 0, regen: 1 };
  /** Seconds a freed spirit still helps both players. */
  guest = 0;
  /** Index into HARD. */
  hard = 1;
  /** Opened gates and broken things no longer stand in the way. */
  gone = new Set<Obstacle>();
  /** Water and lava that is frozen over, and for how long. */
  iced = new Map<Obstacle, number>();
  /** Monsters that fly through the air because others have thrown them, and seconds until they do something together again. */
  tosses: Toss[] = [];
  teamwork = 2;
  private minds = new Map<number, BossMind>();
  protected queue: { kind: EnemyKind; elite?: string; boss?: BossId }[] = [];
  protected spawnWait = 0;
  random: () => number;
  protected nextId = 1;

  constructor(seed = 1, public map: GameMap = arenaMap()) {
    this.random = rng(seed);
    this.players = [newPlayer(0, map.start, newHero()), newPlayer(1, map.start, newHero())];
  }

  /** The level of this journey: that of player one, and of whoever sits beside them. Levels bring skill points. */
  get level() { return this.players[0].level; }
  set level(v) { for (const p of this.players) if (!p.visitor) p.level = v; }
  get xp() { return this.players[0].xp; }
  set xp(v) { for (const p of this.players) if (!p.visitor) p.xp = v; }

  /** At which levels the gear of a player counts. Visitors are brought close to the level of the host, from above and from below. */
  span(p: Player): Span | undefined { return p.visitor ? [Math.max(1, this.level - VISIT.below), this.level + VISIT.above] : undefined; }
  /** The level a player fights at. */
  might(p: Player) { const s = this.span(p); return s ? Math.max(s[0], Math.min(s[1], p.level)) : p.level; }
  /** Damage multiplier of the weapon in hand. */
  edge(p: Player) { return weaponPower(fit(this.held(p), this.span(p))); }

  maxHp(p: Player) { return PLAYER.hp + this.bonus.hp + p.build.hp + GROWTH.hp * grown(this.might(p)); }
  maxStamina(p: Player) { return PLAYER.stamina + this.bonus.stamina + p.build.stamina; }
  maxMana(p: Player) { return PLAYER.mana + p.build.mana + GROWTH.mana * grown(this.might(p)); }
  flasks(p: Player) { return PLAYER.potions + this.bonus.potions + (p.build.perks.has('glutton') ? 2 : 0); }

  held(p: Player): Item { return p.hand ? p.hero.gear.off : p.hero.gear.main; }
  points(p: Player) { return pointsAt(p.level) - spentPoints(p.hero); }

  radius(e: Enemy) { return (e.boss ? bodyOf(e.boss, e.stage).radius : ENEMIES[e.kind].radius) * e.size; }

  // ---- players joining and leaving ----

  join(id: 0 | 1) {
    const p = this.players[id];
    if (p.active) return;
    const mate = this.players[id === 0 ? 1 : 0];
    p.active = true;
    if (!p.played) {
      p.hp = this.maxHp(p) * (this.phase === 'fight' ? PLAYER.lateJoin : 1);
      p.mana = this.maxMana(p);
      p.played = this.phase !== 'lobby';
    }
    if (mate.active) {
      p.x = mate.x + (id === 0 ? -24 : 24);
      p.y = mate.y;
      this.contain(p, PLAYER.radius);
    }
    p.px = p.x;
    p.py = p.y;
    p.invuln = 1.2;
    this.events.push({ type: 'join', player: id });
  }

  leave(id: 0 | 1) {
    const p = this.players[id];
    if (!p.active) return;
    p.active = false;
    p.swing = p.shot = p.dodge = p.revive = p.air = 0;
    p.slam = null;
    p.moving = p.reviving = false;
    this.events.push({ type: 'leave', player: id });
    if (!this.players.some((q) => q.active)) this.reset();
    else this.checkLost();
  }

  /** A new challenge starts from level one, with the chosen weapons kept. */
  protected startOver() {
    this.level = 1;
    this.xp = 0;
    for (const p of this.players) { p.hero.skills = {}; p.hero.actives = [null, null, null]; }
  }

  /** Back to the lobby, keeping whoever is playing. */
  reset() {
    this.startOver();
    const active = this.players.map((p) => p.active);
    const at = this.spawnPoint();
    const [a, b] = this.players;
    this.players = [newPlayer(0, at, a.hero, a.hand), newPlayer(1, at, b.hero, b.hand)];
    [a, b].forEach(({ level, xp, sparks, visitor }, i) => Object.assign(this.players[i], { level, xp, sparks, visitor }));
    this.players.forEach((p, i) => {
      this.refresh(p);
      p.hp = this.maxHp(p);
      p.stamina = this.maxStamina(p);
      p.mana = this.maxMana(p);
      p.potions = this.flasks(p);
      p.active = active[i];
    });
    this.enemies = [];
    this.shots = [];
    this.zones = [];
    this.pickups = [];
    this.blooms = [];
    this.spells = [];
    this.allies = [];
    this.loot = [];
    this.acts = [];
    this.queue = [];
    this.quiet();
    this.wave = 0;
    this.setPhase('lobby');
  }

  /** Removes everything a boss has left behind. */
  quiet() {
    this.rings = [];
    this.beams = [];
    this.fields = [];
    this.zones = [];
    this.blocks = [];
    this.mines = [];
    this.drift = null;
    this.gloom = 0;
    this.mirror = 0;
    this.ropes = [];
    this.turn = -1;
    this.tosses = [];
    this.seal = null;
    this.scorch = [0, 0];
    this.minds.clear();
    for (const p of this.players) p.held = null;
    this.ordeal.debts = [];
  }

  /** Catches a player. Hitting wildly gets out of it, and so does a friend. */
  hold(p: Player, by: Enemy | null, need: number, t: number, damage: number) {
    if (p.held || p.downed) return;
    p.held = { by: by ? by.id : -1, need, t, damage };
    p.swing = p.whirl = p.dodge = p.air = 0;
    p.thrown = null;
    p.slam = null;
  }
  letGo(e: Enemy) { for (const p of this.players) if (p.held?.by === e.id) p.held = null; }
  private stepHeld(p: Player, tries: boolean) {
    const h = p.held!;
    const e = this.enemies.find((o) => o.id === h.by && o.hp > 0);
    if (tries) { h.need--; this.events.push({ type: 'plate', x: p.x, y: p.y }); }
    h.t -= STEP;
    if (e) {
      p.x = e.x;
      p.y = e.y;
      p.invuln = Math.max(p.invuln, 0.1);
      if (Math.floor(h.t / 0.6) !== Math.floor((h.t + STEP) / 0.6)) this.drain(p, this.maxHp(p) * 0.02);
    }
    if (h.need > 0 && h.t > 0 && (e || h.by < 0) && !p.downed) return;
    p.held = null;
    if (!e || p.downed) return;
    // Spat out, and hurt when nobody did anything about it.
    const out = e.dir;
    p.invuln = 0;
    if (h.need > 0) this.hurtPlayer(p, h.damage, e, 0); else { e.open = Math.max(e.open, 2); this.events.push({ type: 'burst', x: e.x, y: e.y, r: 40 }); }
    p.x = e.x + cos(out) * (this.radius(e) + 14);
    p.y = e.y + sin(out) * (this.radius(e) + 14);
    this.contain(p, PLAYER.radius);
    p.invuln = Math.max(p.invuln, 0.8);
  }

  /** Ends every attack of one enemy. */
  hush(e: Enemy) {
    const others = (o: { owner: number }) => o.owner !== e.id;
    this.rings = this.rings.filter(others);
    this.beams = this.beams.filter(others);
    this.fields = this.fields.filter(others);
    this.zones = this.zones.filter(others);
    this.ropes = this.ropes.filter(others);
    this.shots = this.shots.filter((s) => s.owner !== -1);
  }

  // ---- main step ----

  step(cmds: [Command, Command]) {
    this.phaseT += STEP;
    for (const p of this.players) { p.px = p.x; p.py = p.y; }
    for (const e of this.enemies) { e.px = e.x; e.py = e.y; }
    for (const s of this.shots) { s.px = s.x; s.py = s.y; }

    const confirm = this.players.some((p, i) => p.active && cmds[i].confirm);
    if (this.direct(confirm)) return;

    if (this.phase !== 'lost') {
      this.players.forEach((p, i) => { this.acting = p.id; if (p.active) this.stepPlayer(p, cmds[i]); });
      this.acting = -1;
      this.applyLeash();
      this.stepRevives(cmds);
    }
    this.stepSpawns();
    for (const e of this.enemies) this.stepEnemy(e);
    stepTeams(this);
    this.separateEnemies();
    this.stepShots();
    this.stepPickups();
    stepBlooms(this);
    stepSpells(this);
    stepAllies(this);
    this.stepEchoes();
    this.stepActs();
    this.stepBlocks();
    this.stepGround();
    this.stepZones();
    if (this.phase === 'fight' && this.lords.length) { stepSeal(this); stepGifts(this); stepHarsh(this); this.stageT += STEP; stepOrdeal(this); }
    this.enemies = this.enemies.filter((e) => e.hp > 0);
    const alive = new Set([-1, ...this.enemies.map((e) => e.id)]);
    this.zones = this.zones.filter((z) => z.t < z.dur && alive.has(z.owner));
    this.rings = this.rings.filter((o) => o.r < o.max && alive.has(o.owner));
    this.beams = this.beams.filter((o) => o.t < o.dur && alive.has(o.owner));
    this.fields = this.fields.filter((o) => o.t < o.dur && alive.has(o.owner));
    this.ropes = this.ropes.filter((o) => o.t < o.dur && alive.has(o.owner));

    if (this.phase === 'fight' && !this.queue.length && !this.enemies.length) this.endWave();
  }

  protected spawnPoint(): Point {
    return this.map.start;
  }

  /** Moves the game between phases. Returns true when the rest of the step should be skipped. */
  protected direct(confirm: boolean): boolean {
    if (this.phase === 'lobby' && confirm) {
      for (const p of this.players) if (p.active) p.played = true;
      this.startWave(1);
    } else if ((this.phase === 'won' || this.phase === 'lost') && confirm && this.phaseT > 1) {
      this.reset();
      return true;
    } else if (this.phase === 'rest' && this.phaseT >= REST_TIME) {
      this.startWave(this.wave + 1);
    }
    return false;
  }

  // ---- waves ----

  protected setPhase(phase: Phase) {
    this.phase = phase;
    this.phaseT = 0;
    this.events.push({ type: 'phase', phase, wave: this.wave });
  }

  private startWave(n: number) {
    this.wave = n;
    this.fillQueue(WAVES[n - 1]);
    this.setPhase('fight');
  }

  get coop() {
    return this.players.filter((p) => p.active).length > 1;
  }

  protected fillQueue(foes: Partial<Record<EnemyKind, number>>) {
    this.queue = [];
    for (const [kind, count] of Object.entries(foes) as [EnemyKind, number][]) {
      const total = this.coop ? Math.ceil(count * COOP_COUNT) : count;
      for (let i = 0; i < total; i++) this.queue.push({ kind });
    }
    for (let i = this.queue.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [this.queue[i], this.queue[j]] = [this.queue[j], this.queue[i]];
    }
    this.spawnWait = 0.6;
  }

  protected endWave() {
    this.recover();
    // The challenge room hands out skill points instead of loot.
    this.level++;
    this.setPhase(this.wave >= WAVES.length ? 'won' : 'rest');
  }

  /** A breather after a wave: the fallen stand up, everyone heals a little. */
  protected recover() {
    this.shots = this.shots.filter((s) => s.owner !== -1);
    for (const p of this.players) {
      if (!p.active) continue;
      if (p.downed) this.standUp(p);
      p.hp = Math.min(this.maxHp(p), p.hp + this.maxHp(p) * REST_HEAL);
      p.mana = this.maxMana(p);
      p.potions = Math.min(this.flasks(p), p.potions + 1);
    }
  }

  private stepSpawns() {
    if (this.phase !== 'fight' || !this.queue.length) return;
    this.spawnWait -= STEP;
    if (this.spawnWait > 0) return;
    this.spawnWait = SPAWN_GAP;
    const next = this.queue.pop()!;
    this.spawn(next.kind, next.elite, next.boss);
  }

  /** A random place inside the area being fought over. */
  protected randomSpot(): Point {
    const edge = this.map.margin + 20;
    return { x: lerp(edge, this.map.w - edge, this.random()), y: lerp(edge, this.map.h - edge, this.random()) };
  }

  protected spawn(kind: EnemyKind, _elite?: string, _boss?: BossId): Enemy {
    const alive = this.players.filter((p) => p.active);
    let best = this.randomSpot();
    let bestGap = -1;
    // Try a few spots and keep the first that is not on top of anyone.
    for (let i = 0; i < 12; i++) {
      const spot = this.randomSpot();
      if (!this.map.free(spot.x, spot.y, 18)) continue;
      const gap = Math.min(...alive.map((p) => dist(p, spot)));
      if (gap > bestGap) { best = spot; bestGap = gap; }
      if (gap > 110 && gap < 260) { best = spot; break; }
    }
    const e = this.addEnemy(kind, best.x, best.y);
    // Players gain a skill point every wave, so later waves hit harder too.
    const { hp, damage } = foeScale(WAVE_LEVEL + (this.wave - 1) * WAVE_GROWTH);
    e.hp = e.maxHp = Math.round(e.maxHp * hp * HARD[this.hard].hp);
    e.power = damage * HARD[this.hard].damage;
    return e;
  }

  /** The ring being fought in, which bosses aim their larger attacks at. */
  get field(): Point & { r: number } {
    return { x: this.map.w / 2, y: this.map.h / 2, r: Math.min(this.map.w, this.map.h) / 2 - 20 };
  }

  /** Brings in a boss at a level. */
  addBoss(id: BossId, level: number, x: number, y: number, role: Enemy['role'] = ''): Enemy {
    const plan = BOSSES[id];
    const scale = foeScale(level);
    const hard = HARD[this.hard];
    const e = this.addEnemy('boss', x, y);
    e.boss = id;
    e.name = plan.name;
    e.level = level;
    e.role = role;
    e.hp = e.maxHp = e.baseHp = Math.round(plan.hp * BOSS.hp * bossHealth(level) * hard.hp * (this.coop ? 2.75 : 1));
    e.power = scale.damage * hard.damage;
    e.t = 1.6;
    e.guard = 2.2;
    if (!role) { for (const p of this.players) if (p.active && p.build.perks.has('prologue')) p.rage = Math.max(p.rage, 50); e.lord = newLord(e.maxHp); this.stageT = 0; this.events.push({ type: 'roar', x, y, boss: id, stage: 0, changed: false }); }
    return e;
  }

  addEnemy(kind: EnemyKind, x: number, y: number): Enemy {
    const e: Enemy = {
      id: this.nextId++, kind, x, y, px: x, py: y, kx: 0, ky: 0,
      hp: ENEMIES[kind].hp, maxHp: ENEMIES[kind].hp,
      state: 'spawn', t: SPAWN_TIME, cool: 0.3 + this.random() * 0.8, stun: 0,
      target: 0, retarget: 0, dir: 0, ax: x, ay: y, sx: x, sy: y,
      strafe: this.random() < 0.5 ? 1 : -1,
      level: 1, size: 1, power: 1, name: '', awake: true, pack: -1, homeX: x, homeY: y, steady: 0, burn: 0, burnBy: 0, poison: 0, poisonBy: 0, chill: 0, ice: 0, wet: 0, mixed: 0, marked: 0, task: -1,
      stage: 0, z: 0, hidden: false, guard: 0, down: 0, falls: 0, skirt: 0, bored: 0,
      role: '', kin: -1, calm: 0, heat: 0, traits: [], trick: 0, calls: 0, furious: false, shell: 0, shellMax: 0, open: 0, soft: 1, baseHp: 0,
    };
    this.enemies.push(e);
    this.events.push({ type: 'spawn', x, y });
    return e;
  }

  // ---- player rules ----

  private stepPlayer(p: Player, c: Command) {
    p.invuln = tick(p.invuln);
    p.comboWait = tick(p.comboWait);
    p.staminaWait = tick(p.staminaWait);
    for (const id in p.cools) p.cools[id as SkillId] = tick(p.cools[id as SkillId]!);
    for (const k of ['gale', 'ambush', 'saver', 'fury', 'stone', 'wind', 'ward', 'spreeT', 'shieldT', 'sure', 'deadly', 'shot', 'shaken', 'pricked', 'stance', 'coat', 'charged', 'free', 'flowT', 'swapped', 'phoenix', 'again', 'parry', 'trick', 'busy'] as const) p[k] = tick(p[k]);
    if (p.shieldT === 0) p.shield = 0;
    if (p.spreeT === 0) p.spree = 0;
    if (p.flowT === 0) p.flow = 0;
    p.idle = p.swing > 0 || p.shot > 0 ? 0 : p.idle + STEP;
    p.rooted = p.moving || p.dodge > 0 ? 0 : p.rooted + STEP;
    if (p.anchor && (p.anchor.t -= STEP) <= 0) { p.anchor = null; p.cools.recall = Math.max(p.cools.recall ?? 0, 8); }
    // A press that comes a little early is not lost.
    p.eager = c.attack && !p.pressing ? 0.25 : tick(p.eager);
    p.pressing = c.attack;
    p.moving = false;
    if (p.downed) return;
    if (p.held) { this.stepHeld(p, p.eager === 0.25 || c.dodge || c.jump); return; }
    this.saddle(p, c);
    stepCoats(this, p);
    stepSpoils(this, p);
    p.hush = Math.max(0, p.hush - STEP);

    const breath = PLAYER.staminaRegen * (p.staminaWait === 0 ? 1 : PLAYER.staminaBusy) * (p.wind > 0 ? 1.8 : 1);
    p.stamina = Math.min(this.maxStamina(p), p.stamina + breath * STEP);
    p.mana = Math.min(this.maxMana(p), p.mana + PLAYER.manaRegen * (1 + p.build.regen / 100) * this.boost.regen * STEP);
    if (p.build.perks.has('regrow')) p.hp = Math.min(this.maxHp(p), p.hp + this.maxHp(p) * 0.007 * STEP);

    const len = hypot(c.mx, c.my);
    const way = (len > 1 ? 1 / len : 1) * (this.mirror > 0 ? -1 : 1);
    const mx = c.mx * way;
    const my = c.my * way;
    const wantsMove = len > 0.15;

    if (c.potion && p.potions > 0 && p.hp < this.maxHp(p) && this.mayDrink(p)) {
      p.potions--;
      this.heal(p, PLAYER.potionHeal + this.maxHp(p) * PLAYER.potionShare);
      p.mana = Math.min(this.maxMana(p), p.mana + this.maxMana(p) * PLAYER.potionMana);
      if (p.build.perks.has('bang')) {
        this.events.push({ type: 'slam', x: p.x, y: p.y, r: 96 });
        for (const e of [...this.enemies]) if (!this.untouchable(e) && dist(e, p) < 96 + this.radius(e)) { this.strike(e, p, this.scaled(p, 48), { school: 'none', heavy: true, dir: angleTo(p, e) }); this.daze(e, 0.8); }
      }
    }
    if (c.swap && p.swing === 0) { this.takeHand(p, p.hand ? 0 : 1); if (p.build.perks.has('swapper')) p.swapped = 3; }
    const go = wantsMove ? atan2(my, mx) : p.facing;
    if (c.skill) this.cast(p, 0, c, go);
    if (c.skill2) this.cast(p, 1, c, go);
    if (c.skill3) this.cast(p, 2, c, go);
    if (c.lock) this.nextLock(p, wantsMove ? go : null);
    if (p.lock >= 0 && !this.enemies.some((e) => e.id === p.lock && e.hp > 0 && dist(p, e) < PLAYER.autoAimRange + 90)) p.lock = -1;
    if (c.ult) castUlt(this, p, c.aim, wantsMove ? go : null);
    if (c.interact && !p.using) this.interact(p);
    p.using = c.interact;
    if (c.jump && p.air === 0 && p.dodge === 0 && !p.reviving && this.spend(p, PLAYER.jump.cost)) {
      p.air = p.airTime = PLAYER.jump.time * this.leap(p);
      this.feat(p, 'jump');
      this.events.push({ type: 'jump', x: p.x, y: p.y, player: p.id });
    }

    else if (c.jump && p.riding && p.air > 0 && p.trick === 0 && !p.thrown && mountLevel(p.hero) >= RAISE.move) mountMove(this, p);

    if (p.riding) {
      if (c.dodge && p.rush === 0 && p.air === 0 && this.spend(p, SADDLE.rush.cost)) {
        p.rush = SADDLE.rush.time;
        p.rushDir = wantsMove ? atan2(my, mx) : p.facing;
        p.rammed = [];
        p.invuln = Math.max(p.invuln, SADDLE.rush.time);
        this.events.push({ type: 'dodge', x: p.x, y: p.y, player: p.id });
        spur(this, p, 'dodge');
      }
    } else if (c.dodge && p.dodge === 0 && p.air === 0 && (p.again > 0 || this.spend(p, Math.max(9, PLAYER.dodge.cost - p.build.dodge) * (p.weapon === 'daggers' && p.build.way === 1 ? WAY.step : 1)))) {
      if (p.build.perks.has('twostep')) p.again = p.again > 0 ? 0 : 0.7;
      if (p.weapon === 'daggers' && p.build.way === 1) { p.flow = 3; p.flowT = 2.5; }
      p.dodge = PLAYER.dodge.time;
      p.rolls++;
      p.dodgeDir = wantsMove ? atan2(my, mx) : p.facing;
      p.invuln = Math.max(p.invuln, PLAYER.dodge.invuln);
      p.swing = p.whirl = 0;
      p.ambush = 0.9;
      if (p.build.perks.has('gale')) p.gale = 2;
      if (p.build.perks.has('trail')) for (let i = 0; i < 3; i++) addSpell(this, p, 'trail', p.x + cos(p.dodgeDir) * i * 24, p.y + sin(p.dodgeDir) * i * 24, 15, 2.4, 4 + this.might(p));
      this.events.push({ type: 'dodge', x: p.x, y: p.y, player: p.id });
      spur(this, p, 'dodge');
    }

    let vx = 0;
    let vy = 0;
    if (p.rush > 0) {
      vx = cos(p.rushDir) * SADDLE.rush.speed;
      vy = sin(p.rushDir) * SADDLE.rush.speed;
      p.moving = true;
      stepRush(this, p);
    } else if (p.dodge > 0) {
      p.dodge = tick(p.dodge);
      vx = cos(p.dodgeDir) * PLAYER.dodge.speed;
      vy = sin(p.dodgeDir) * PLAYER.dodge.speed;
    } else {
      const aim = this.aimFor(p, c, wantsMove ? atan2(my, mx) : null);
      if (p.swing === 0) p.facing = aim;
      let factor = p.reviving ? 0 : 1;
      const stats = WEAPONS[p.weapon];
      if (p.air > 0 && !p.kicked && !p.riding && !p.thrown && !p.slam && p.eager > 0) this.takeOff(p);
      if (p.kick > 0) this.flyingKick(p);
      else if (p.whirl > 0) factor *= this.whirl(p);
      else if (stats.type === 'melee') factor *= this.useMelee(p, c, stats);
      else factor *= this.shoot(p, c, stats);
      if (p.riding && !p.reviving) factor = Math.max(factor, SADDLE.steady);
      factor *= this.pace(p) * (chilled(this, p) ? GIFT.cold : 1) * (1 + p.build.speed / 100 + (p.wind > 0 ? WIND.speed : 0) + (p.weapon === 'sabres' ? rush(p) * 0.5 : 0) + (p.build.perks.has('roam') ? 0.06 : 0));
      // A jump keeps its speed even while swinging.
      if (p.air > 0) factor = Math.max(factor, 1) * (p.riding ? 1.08 : PLAYER.jump.speed);
      vx = mx * PLAYER.speed * factor;
      vy = my * PLAYER.speed * factor;
      if (p.thrown) { vx = p.thrown.vx; vy = p.thrown.vy; }
      p.moving = wantsMove && factor > 0;
      p.run = p.riding && p.moving && p.swing === 0 && p.shot === 0 ? p.run + STEP : p.swing > 0 || p.shot > 0 ? p.run : 0;
      if (wantsMove) p.heading = atan2(my, mx);
    }

    p.x += (vx + p.kx) * STEP;
    p.y += (vy + p.ky) * STEP;
    p.kx *= 0.86;
    p.ky *= 0.86;
    if (p.air > 0) {
      p.air = tick(p.air);
      this.contain(p, PLAYER.radius, true);
      if (p.air > 0) return;
      p.thrown = null;
      p.kick = 0;
      p.kicked = false;
      this.comeDown(p);
      if (this.hole(p) && !this.floats(p)) { this.fall(p); return; }
    }
    if (this.floats(p)) {
      this.contain(p, PLAYER.radius, true);
      p.afloat = this.hole(p);
      if (p.afloat) return;
    } else if (p.afloat) {
      // Thrown off in the middle of the water.
      p.afloat = false;
      if (this.hole(p)) { this.fall(p); return; }
    }
    this.contain(p, PLAYER.radius);
    // Ice does not last, so it is no place to come back to.
    if (this.iced.size && this.onIce(p)) return;
    p.safeX = p.x;
    p.safeY = p.y;
  }
  private onIce(p: Point) { return this.map.near(p.x, p.y).some((o) => this.iced.has(o) && dist(o, p) < o.r + PLAYER.radius); }
  /** The ice under somebody has gone. */
  sink(p: Player) {
    if (p.air === 0 && !this.floats(p) && this.hole(p)) this.fall(p);
  }

  /** Whether there is no ground here. */
  private hole(p: Point) { return this.map.near(p.x, p.y).some((o) => hollow(o) && !this.iced.has(o) && dist(o, p) < o.r - 3); }

  /** Getting on and off the mount. Whoever wants to fight has to get off, and nobody gets off over deep water. */
  private saddle(p: Player, c: Command) {
    if (p.riding) {
      if (!this.canRide(p) || (c.ride && !p.afloat && p.air === 0)) { this.unseat(p, 0.3); return; }
      if (p.guts < gutsOf(p.hero) && (p.gutsT -= STEP) <= 0) { p.guts++; p.gutsT = SADDLE.back; }
    } else if (c.ride && p.shaken === 0 && p.air === 0 && !p.reviving && this.canRide(p)) {
      p.riding = true;
      p.gait = p.run = p.rush = 0;
      p.guts = gutsOf(p.hero);
      p.gutsT = SADDLE.back;
      p.swing = p.dodge = p.kick = 0;
      this.refresh(p);
      this.events.push({ type: 'ride', player: p.id, on: true });
    }
  }
  unseat(p: Player, wait: number) {
    if (!p.riding) return;
    p.riding = false;
    p.rush = 0;
    p.shaken = wait;
    this.refresh(p);
    this.events.push({ type: 'ride', player: p.id, on: false });
  }
  /** A blow reaches the mount first: it takes a few before it throws its rider off. */
  private jolt(p: Player) {
    if (!p.riding) return;
    p.busy = SADDLE.busy;
    p.gutsT = SADDLE.back;
    if (--p.guts <= 0) this.unseat(p, SADDLE.thrown);
  }
  /** Only out in the open, and only with something to sit on. */
  canRide(_p: Player): boolean { return false; }
  floats(_p: Player): boolean { return false; }
  protected leap(_p: Player): number { return 1; }
  /** Share of a blow that reaches somebody who cannot be thrown off, or 0 for everybody else. */
  protected steady(_p: Player): number { return 0; }
  protected mayDrink(_p: Player): boolean { return true; }
  /** Something a hero has done. */
  feat(_p: Player, _id: FeatId, _n = 1) {}
  /** Keepsakes and outfits that wait for this. */
  stir(p: Player, on: Spur) { spur(this, p, on); if (on === 'ult') comeAlong(this, p); }
  protected fell(_p: Player) {}
  protected dropped(_p: Player) {}

  /** Coming down hard, on purpose. */
  private comeDown(p: Player) {
    spur(this, p, 'jump');
    if (p.riding) for (const e of [...this.enemies]) if (!this.untouchable(e) && dist(p, e) < SADDLE.land.r + this.radius(e)) this.strike(e, p, this.scaled(p, SADDLE.land.damage * (1 + RAISE.power * (mountLevel(p.hero) - 1))), { school: 'none', heavy: true, dir: angleTo(p, e), skill: true });
    const slam = p.slam ?? (p.build.perks.has('stomp') ? { damage: this.scaled(p, 12), r: 46 } : null);
    p.slam = null;
    if (!slam) return;
    this.events.push({ type: 'slam', x: p.x, y: p.y, r: slam.r });
    for (const e of [...this.enemies]) {
      if (!this.untouchable(e) && dist(p, e) < slam.r + this.radius(e)) this.strike(e, p, slam.damage, { school: 'melee', heavy: true, dir: angleTo(p, e), skill: true });
    }
    this.smash(p.x, p.y, slam.r, p.id);
  }

  /** Gives health back, and shows how much. */
  heal(p: Player, amount: number) {
    amount = Math.min(amount * (1 + p.build.heal / 100), this.maxHp(p) - p.hp);
    if (amount <= 0) return;
    p.hp += amount;
    if (amount >= 1) this.events.push({ type: 'heal', x: p.x, y: p.y, amount: Math.round(amount) });
  }

  /** Landing where there is no ground costs health and brings the player back to the edge. */
  private fall(p: Player) {
    this.events.push({ type: 'fall', x: p.x, y: p.y, player: p.id });
    p.x = p.px = p.safeX;
    p.y = p.py = p.safeY;
    p.kx = p.ky = 0;
    // Falling hurts, but never finishes anyone off.
    p.hp = Math.max(1, p.hp - this.maxHp(p) * PLAYER.fall);
    p.invuln = 1;
    this.contain(p, PLAYER.radius);
    this.fell(p);
  }

  /** Throws a player across a gap. */
  protected throwPlayer(p: Player, time: number, speed: number) {
    // Where they want to go, not where a rock beside them pushed them.
    const dir = p.moving ? p.heading : p.facing;
    p.air = p.airTime = time;
    p.dodge = p.swing = 0;
    p.thrown = { vx: cos(dir) * speed, vy: sin(dir) * speed };
    this.events.push({ type: 'jump', x: p.x, y: p.y, player: p.id, spring: true });
  }

  /** One press of the interact key. */
  protected interact(_p: Player) {}

  /** Extra walking speed, for example while travelling. */
  protected pace(_p: Player): number {
    return 1;
  }

  /** The closest enemy that can be hit. */
  nearestFoe(at: Point, range: number, fits: (e: Enemy) => boolean = () => true): Enemy | null {
    let best: Enemy | null = null;
    let gap = range;
    for (const e of this.enemies) {
      if (this.untouchable(e)) continue;
      const d = dist(at, e) - this.radius(e);
      if (d < gap && fits(e)) { best = e; gap = d; }
    }
    return best;
  }

  /** Whether a shot could fly from one place to the other. Things that break do not count. */
  sees(from: Point, to: Point): boolean {
    const far = dist(from, to);
    for (let d = 10; d < far - 8; d += 8) {
      const x = from.x + ((to.x - from.x) * d) / far;
      const y = from.y + ((to.y - from.y) * d) / far;
      if (this.map.near(x, y).some((o) => !hollow(o) && o.kind !== 'prop' && !this.gone.has(o) && hypot(o.x - x, o.y - y) < o.r - 2)) return false;
    }
    return true;
  }

  /** Bends an aimed direction onto an enemy that is almost in line. */
  private assist(p: Player, aim: number): number {
    let best = aim;
    let off = PLAYER.assist;
    for (const e of this.enemies) {
      if (this.untouchable(e) || dist(p, e) > PLAYER.autoAimRange + 60) continue;
      const a = angleTo(p, e);
      const gap = angleGap(a, aim);
      if (gap < off && this.sees(p, e)) { best = a; off = gap; }
    }
    return best;
  }

  /** Whom a player without a mouse attacks: the chosen one, somebody in the direction of the keys, or whoever is closest. */
  prey(p: Player, range: number, dir: number | null): Enemy | null {
    const chosen = this.enemies.find((e) => e.id === p.lock);
    if (chosen && !this.untouchable(chosen)) return chosen;
    // Somebody behind a wall is only a target when there is nobody else.
    const seen = (e: Enemy) => this.sees(p, e);
    const ahead = dir === null ? null : this.nearestFoe(p, range, (e) => angleGap(angleTo(p, e), dir) < 0.7 && seen(e));
    return ahead ?? this.nearestFoe(p, range, seen) ?? this.nearestFoe(p, range);
  }

  /** Goes through the enemies close by, one with every press, and then lets go. */
  private nextLock(p: Player, dir: number | null) {
    const near = this.enemies.filter((e) => !this.untouchable(e) && dist(p, e) < PLAYER.autoAimRange)
      .sort((a, b) => dist(p, a) - dist(p, b));
    const at = near.findIndex((e) => e.id === p.lock);
    if (at < 0) p.lock = (dir === null ? null : near.find((e) => angleGap(angleTo(p, e), dir) < 0.7))?.id ?? near[0]?.id ?? -1;
    else p.lock = near[at + 1]?.id ?? -1;
  }

  private aimFor(p: Player, c: Command, moveDir: number | null): number {
    const melee = WEAPONS[p.weapon].type === 'melee';
    const busy = c.attack || p.eager > 0 || p.swing > 0 || (!melee && p.shot > 0);
    if (c.aim !== null) return busy && !melee ? this.assist(p, c.aim) : c.aim;
    const range = melee ? 90 : PLAYER.autoAimRange;
    const best = busy ? this.prey(p, range, moveDir) : null;
    return best ? angleTo(p, best) : moveDir ?? p.facing;
  }

  untouchable(e: Enemy) {
    if (e.stand !== undefined) return this.acting === -1 || this.acting === e.stand || this.players[e.stand].downed;
    return e.hp <= 0 || e.state === 'spawn' || e.hidden;
  }

  /** Breaks whatever can be broken inside a circle. */
  smash(x: number, y: number, r: number, _by?: 0 | 1) {
    for (const b of this.blocks) if (b.max && b.cool === 0 && hypot(b.x - x, b.y - y) < r + b.r) this.chip(b);
  }

  /** An element reaches the ground, or a shot passes by. */
  soil(_x: number, _y: number, _r: number, _el: Element, _by: 0 | 1) {}
  protected graze(_x: number, _y: number, _by: 0 | 1) {}

  /** One hit on an obstacle. */
  chip(b: Block, hits = 1) {
    b.cool = 0.22;
    b.hits -= hits;
    this.events.push(b.hits > 0 ? { type: 'block', x: b.x, y: b.y - 8 } : { type: 'wall', x: b.x, y: b.y, r: b.r, kind: b.kind, gone: true });
  }

  /** Puts an obstacle into the fight. Nobody ends up inside it. */
  addBlock(kind: BlockKind, x: number, y: number, r: number, hits: number, dur: number) {
    if (this.blocks.length > 60) return;
    this.blocks.push({ id: this.nextId++, kind, x, y, r, hits: hits || 1, max: hits, t: 0, dur, cool: 0.3 });
    this.events.push({ type: 'wall', x, y, r, kind, gone: false });
  }

  /** The first obstacle on the way from one place to another. */
  blockBetween(from: Point, to: Point): Block | null {
    const far = dist(from, to);
    if (far < 1 || !this.blocks.length) return null;
    const [cx, sx] = [(to.x - from.x) / far, (to.y - from.y) / far];
    let best: Block | null = null;
    let gap = far;
    for (const b of this.blocks) {
      const along = (b.x - from.x) * cx + (b.y - from.y) * sx;
      if (along <= 0 || along >= gap || Math.abs((b.y - from.y) * cx - (b.x - from.x) * sx) > b.r + 1) continue;
      best = b;
      gap = along;
    }
    return best;
  }

  /** How far a beam gets before something stops it. */
  beamReach(o: Beam): number {
    const b = this.blockBetween(o, { x: o.x + cos(o.angle) * o.len, y: o.y + sin(o.angle) * o.len });
    return b ? Math.max(10, dist(o, b) - b.r * 0.4) : o.len;
  }

  /** Uses a skill once more in a moment, weaker. */
  later(p: Player, id: SkillId, t: number, power: number, spot: Point) { this.echoes.push({ p, id, t, power, spot: { ...spot } }); }
  private stepEchoes() {
    if (!this.echoes.length) return;
    const due = this.echoes.filter((o) => (o.t -= STEP) <= 0);
    this.echoes = this.echoes.filter((o) => o.t > 0);
    for (const o of due) {
      if (!o.p.active || o.p.downed) continue;
      this.acting = o.p.id;
      this.surge = o.power;
      useSkill(this, o.p, o.id, o.p.facing, this.nearestFoe(o.spot, 120) ?? o.spot);
      this.surge = 1;
      this.acting = -1;
    }
  }

  private stepActs() {
    for (const act of this.acts) { this.acting = act.by; if (act.run.next().done) act.over = true; }
    this.acting = -1;
    this.acts = this.acts.filter((act) => !act.over);
  }

  /** Ropes pull a little, and tear when somebody runs far enough. */
  private stepRopes() {
    this.mirror = tick(this.mirror);
    for (const o of this.ropes) {
      o.t += STEP;
      const p = this.players[o.who];
      const mate = o.to === undefined ? null : this.players[o.to];
      if (!p.active || p.downed || (mate && (!mate.active || mate.downed))) { o.t = o.dur; continue; }
      if (mate) { o.x = mate.x; o.y = mate.y; }
      if (dist(p, o) > o.need) {
        o.t = o.dur;
        this.events.push({ type: 'evade', x: p.x, y: p.y, player: p.id }, { type: 'burst', x: (p.x + o.x) / 2, y: (p.y + o.y) / 2, r: 18 });
        continue;
      }
      if (o.t >= o.dur) {
        if (!o.damage) continue;
        this.events.push({ type: 'zap', points: [{ x: o.x, y: o.y - 8 }, { x: p.x, y: p.y - 8 }] });
        for (const q of mate ? [p, mate] : [p]) this.hurtPlayer(q, o.damage, o, 0, true);
        continue;
      }
      if (mate || p.dodge > 0) continue;
      const a = angleTo(p, o);
      p.x += cos(a) * 26 * STEP;
      p.y += sin(a) * 26 * STEP;
      this.contain(p, PLAYER.radius, p.air > 0);
    }
  }

  private stepBlocks() {
    this.stepRopes();
    this.gloom = tick(this.gloom);
    for (const b of this.blocks) {
      b.t += STEP;
      b.cool = tick(b.cool);
      if (b.t >= b.dur && b.hits > 0) this.events.push({ type: 'wall', x: b.x, y: b.y, r: b.r, kind: b.kind, gone: true });
    }
    this.blocks = this.blocks.filter((b) => b.hits > 0 && b.t < b.dur);
    for (const m of this.mines) {
      m.t += STEP;
      if (m.t < 0.9 || !this.players.some((p) => p.active && !p.downed && p.air === 0 && dist(p, m) < m.r)) continue;
      m.t = m.dur;
      this.zones.push({ owner: m.owner, shape: 'circle', x: m.x, y: m.y, r: m.r + 17, angle: 0, len: 0, t: 0, dur: 0.6, boom: { damage: m.damage, push: 170 } });
    }
    this.mines = this.mines.filter((m) => m.t < m.dur && (m.owner < 0 || this.enemies.some((e) => e.id === m.owner)));
    const d = this.drift;
    if (!d) return;
    if ((d.t -= STEP) <= 0) { this.drift = null; return; }
    for (const p of this.players) {
      if (!p.active || p.downed || p.air > 0 || p.dodge > 0) continue;
      // Out of the wind behind a rock.
      if (this.blockBetween({ x: p.x - cos(d.dir) * 46, y: p.y - sin(d.dir) * 46 }, p)) continue;
      p.x += cos(d.dir) * d.speed * STEP;
      p.y += sin(d.dir) * d.speed * STEP;
      this.contain(p, PLAYER.radius);
    }
  }

  private haste(p: Player) {
    return 1 + p.build.haste / 100 + (p.gale > 0 ? 0.2 : 0) + rush(p);
  }

  /** Attack pressed in the air. Whoever only keeps the key down goes on shooting. */
  private takeOff(p: Player) {
    if (!this.spend(p, KICK.cost)) return;
    p.kick = KICK.time;
    p.kicked = true;
    p.eager = p.swing = p.shot = 0;
    p.swingHits = [];
    p.kx = cos(p.facing) * KICK.push;
    p.ky = sin(p.facing) * KICK.push;
    this.events.push({ type: 'kick', player: p.id, x: p.x, y: p.y, hit: false });
  }

  private flyingKick(p: Player) {
    p.kick = tick(p.kick);
    const at = { x: p.x + cos(p.facing) * 9, y: p.y + sin(p.facing) * 9 };
    for (const e of [...this.enemies]) {
      if (this.untouchable(e) || p.swingHits.includes(e.id) || dist(at, e) > KICK.r + this.radius(e)) continue;
      if (!p.swingHits.length) p.stamina = Math.min(this.maxStamina(p), p.stamina + KICK.back);
      p.swingHits.push(e.id);
      this.events.push({ type: 'kick', player: p.id, x: e.x, y: e.y, hit: true });
      this.strike(e, p, this.scaled(p, KICK.damage * (KICK.edge[p.weapon] ?? 1)), { school: 'melee', heavy: true, dir: p.facing });
      if (e.hp > 0) this.daze(e, KICK.daze);
    }
    this.smash(at.x, at.y, KICK.r, p.id);
  }

  /** Runs a melee weapon and returns how much of normal speed the player keeps. */
  private useMelee(p: Player, c: Command, w: Melee): number {
    if (p.swing === 0 && (c.attack || p.eager > 0) && !p.reviving && this.spend(p, w.cost)) {
      p.combo = p.comboWait > 0 ? (p.combo + 1) % w.time.length : 0;
      p.swingDur = p.swing = w.time[p.combo] / this.haste(p);
      p.eager = 0;
      p.comboWait = p.swingDur + w.comboWindow;
      p.swingHits = [];
      this.couch(p);
      const leap = w.lunge + (p.weapon === 'spear' && p.build.way === 1 && p.combo === w.time.length - 1 ? WAY.lunge : 0);
      p.kx += cos(p.facing) * leap;
      p.ky += sin(p.facing) * leap;
      if (leap > WAY.lunge) p.invuln = Math.max(p.invuln, 0.22);
      // Only whoever waits for the blow can meet it, not whoever swings all the time.
      if (p.weapon === 'sword' && p.build.way === 0 && p.idle > 0.4) p.parry = WAY.parry;
      this.events.push({ type: 'swing', player: p.id, combo: p.combo, weapon: p.weapon });
    }
    if (p.swing === 0) return 1;
    const before = 1 - p.swing / p.swingDur;
    p.swing = tick(p.swing);
    const at = 1 - p.swing / p.swingDur;
    const heavy = w.heavy.includes(p.combo);
    const last = p.combo === w.time.length - 1;
    const move = w.moves?.[p.combo];
    const { way } = p.build;
    const wheel = p.weapon === 'quad' && way === 1 && last;
    const range = (w.reach?.[p.combo] ?? w.range) * (wheel ? WAY.wheel : 1) + (p.riding ? SADDLE.melee : 0);
    if (last && before < w.hits[0] && at >= w.hits[0] && p.weapon === 'hammer' && way === 0) this.aftershock(p, w.damage[p.combo]);
    const wide = w.arc?.[p.combo] ?? w.halfAngle;
    if (last && before < w.hits[0] && at >= w.hits[0] && p.build.perks.has('wave')) {
      this.addShot(p.id, p.x, p.y, p.facing, 310, this.scaled(p, w.damage[p.combo] * 0.6), 99, { kind: 'wave', r: 11, life: 0.45, school: 'melee' });
    }
    if (at >= w.hits[0] && at <= w.hits[1]) {
      for (const e of [...this.enemies]) {
        if (this.untouchable(e) || p.swingHits.includes(e.id)) continue;
        const gap = dist(p, e);
        const inArc = gap < 14 || angleGap(angleTo(p, e), p.facing) < wide + (wide < 0.5 ? asin(Math.min(1, this.radius(e) / gap)) : 0);
        if (gap > range + this.radius(e) || !inArc) continue;
        p.swingHits.push(e.id);
        const sneak = p.weapon === 'daggers' && p.ambush > 0;
        p.ambush = 0;
        const kicks = p.weapon === 'quad' && way === 0 && (move === 'kick' || move === 'back');
        this.strike(e, p, this.scaled(p, w.damage[p.combo] * (kicks ? WAY.kick : 1) * (p.lance ? SADDLE.charge : 1)), { school: 'melee', heavy: heavy || p.lance, dir: angleTo(p, e), sure: sneak || waySure(p) });
        if (kicks && !e.steady) { this.daze(e, 0.3); e.steady = 4; }
        if (!e.boss && e.hp > 0 && (wheel || (p.weapon === 'triple' && way === 0 && move === 'throw'))) { const a = angleTo(e, p); const far = Math.min(430, Math.max(0, gap - 22) * 7); e.kx = cos(a) * far; e.ky = sin(a) * far; }
      }
      this.smash(p.x + cos(p.facing) * range * 0.6, p.y + sin(p.facing) * range * 0.6, range * 0.6, p.id);
      const el = infusions(p)[0];
      if (el && el !== 'none' && el !== 'venom') this.soil(p.x + cos(p.facing) * range * 0.6, p.y + sin(p.facing) * range * 0.6, range * 0.5, el, p.id);
    }
    return w.moveFactor;
  }

  /** The first blow after a run comes with the whole weight of the mount. */
  private couch(p: Player) {
    p.lance = p.riding && p.run >= SADDLE.run;
    p.run = 0;
    if (p.riding) p.busy = SADDLE.busy;
    if (p.lance) this.events.push({ type: 'charge', x: p.x, y: p.y });
  }

  /** The ground goes on shaking after the last blow of a hammer. */
  private aftershock(p: Player, damage: number) {
    const at = { x: p.x + cos(p.facing) * 26, y: p.y + sin(p.facing) * 26 };
    const r = WAY.quake.r * reach(p);
    this.events.push({ type: 'slam', x: at.x, y: at.y, r });
    for (const e of [...this.enemies]) if (!this.untouchable(e) && dist(e, at) < r + this.radius(e)) this.strike(e, p, this.scaled(p, damage * WAY.quake.share), { school: 'melee', dir: angleTo(at, e), skill: true });
  }

  /** Bows and staffs: every press fires at once, and holding the key keeps firing. */
  private shoot(p: Player, c: Command, w: Shooter): number {
    const wants = (c.attack || p.eager > 0) && !p.reviving;
    if (p.shot === 0 && wants && this.spend(p, w.cost)) {
      p.combo = p.comboWait > 0 ? (p.combo + 1) % w.time.length : 0;
      p.shot = p.shotDur = w.time[p.combo] / (this.haste(p) + p.build.shot / 100);
      p.comboWait = p.shot + w.comboWindow;
      p.eager = 0;
      this.fire(p, w, p.combo === w.time.length - 1);
    }
    return p.shot > 0 ? w.moveFactor : 1;
  }

  private fire(p: Player, w: Shooter, last: boolean) {
    const wide = p.build.perks.has('pierce');
    const full = p.weapon === 'bow' && p.build.way === 0 && p.idle >= WAY.draw.wait;
    if (p.weapon === 'bow' && p.build.way === 1) { p.flow = Math.min(WAY.rapidMax, p.flow + 1); p.flowT = 1; }
    this.couch(p);
    const damage = this.scaled(p, w.damage[p.combo]) * (full ? WAY.draw.more : 1) * (p.lance ? SADDLE.charge : 1);
    const burst = w.burst[last ? 1 : 0] * (wide ? 1.25 : 1);
    const school: School = w.magic ? 'magic' : 'ranged';
    const extra: Partial<Shot> = {
      kind: w.shot, school, element: w.element, life: w.life, home: w.home, heavy: last, burn: last && w.element === 'fire',
      ...(burst ? { burst } : {}), ...(w.chain ? { chain: w.chain + (last ? 2 : 0) } : {}),
      split: w.shot === 'arrow' && p.build.perks.has('split'),
    };
    if (full) { extra.heavy = true; extra.r = 4; this.events.push({ type: 'charge', x: p.x, y: p.y }); }
    const pierce = full ? 99 : w.pierce[last ? 1 : 0] + (wide && !burst ? 1 : 0);
    // The last frost shot is a fan of three.
    const fan = w.shot === 'ice' || w.shot === 'gust';
    const count = fan && last ? 3 : w.count;
    const turns = Array.from({ length: count }, (_, i) => (count > 1 ? (i / (count - 1) - 0.5) * (fan ? 0.4 : w.spread) : 0));
    for (const turn of turns) this.addShot(p.id, p.x, p.y, p.facing + turn, w.speed, damage, pierce, { ...extra });
    if (last && p.build.perks.has('twin')) {
      for (const turn of [-0.26, 0.26]) this.addShot(p.id, p.x, p.y, p.facing + turn, w.speed * 0.9, damage * 0.4, 0, { ...extra, heavy: false, split: false, ...(burst ? { burst: 15 } : {}) });
    }
  }

  /** Base damage after the weapon's own level and rarity. */
  scaled(p: Player, damage: number) {
    return damage * this.edge(p);
  }

  newId() { return this.nextId++; }
  /** Everything that follows is this player's doing. */
  actAs(id: 0 | 1 | -1) { this.acting = id; }

  // ---- skills ----

  /** Uses what is on one of the three skill keys, if it is ready and there is mana for it. */
  private cast(p: Player, slot: 0 | 1 | 2, c: Command, go: number) {
    const id = keysOf(p)[slot];
    if (!id || p.reviving || (p.cools[id] ?? 0) > 0 || (p.air > 0 && JUMPS.has(id))) return;
    const plan = MOVES[id];
    const { perks } = p.build;
    const fork = forkOf(p.hero, id);
    const back = id === 'recall' && !!p.anchor;
    // Every fourth one is a present.
    const gift = perks.has('fourth') && p.casts % 4 === 3;
    const mana = gift || back || p.free > 0 ? 0 : plan.mana * (fork === 'cheap' ? 0.4 : 1) * (isArt(id) && MADE_OF[p.weapon] && p.build.way === 1 ? WAY.pure.mana : 1);
    const cool = id === 'recall' && !back ? RECALL.again / (1 - p.build.cool / 100) : plan.cool * (fork === 'quick' ? 0.6 : 1) * (p.free > 0 ? 0.5 : 1);
    if (p.mana < mana) { this.events.push({ type: 'dry', player: p.id }); return; }
    p.mana -= mana;
    p.cools[id] = p.build.perks.has('echo') && this.random() < 0.15 && !(isArt(id) && ART[id].grand) ? 0.4 : cool * (1 - p.build.cool / 100);
    p.casts++;
    if (perks.has('memory') && this.random() < 0.12) for (const other in p.cools) if (other !== id) p.cools[other as SkillId] = 0;
    p.swing = 0;
    // Towards the nearest enemy, or wherever the mouse points.
    let foe = c.aim === null ? this.prey(p, 250, len(c) > 0.15 ? go : null) : null;
    if (c.aim !== null) {
      p.facing = this.assist(p, c.aim);
      foe = this.nearestFoe(p, 260, (e) => angleGap(angleTo(p, e), p.facing) < 0.35);
    } else if (foe) p.facing = angleTo(p, foe);
    const spot = foe ? { x: foe.x, y: foe.y } : { x: p.x + cos(p.facing) * 110, y: p.y + sin(p.facing) * 110 };
    this.events.push({ type: 'skill', player: p.id, skill: id });
    spur(this, p, 'skill');
    remember(this, p, id);
    this.surge = gift ? 1.5 : 1;
    useSkill(this, p, id, go, spot);
    this.surge = 1;
    if (perks.has('shade') && id !== 'recall') this.later(p, id, 1, 0.35, spot);
  }

  private whirl(p: Player): number {
    const beat = Math.floor(p.whirl / WHIRL.every);
    p.whirl = tick(p.whirl);
    p.invuln = Math.max(p.invuln, 0.05);
    if (Math.floor(p.whirl / WHIRL.every) !== beat) {
      const range = WHIRL.range * reach(p);
      for (const e of [...this.enemies]) {
        if (this.untouchable(e) || dist(p, e) > range + this.radius(e)) continue;
        this.strike(e, p, this.scaled(p, WHIRL.damage * rankPower(p, 'whirl')), { school: 'melee', dir: angleTo(p, e), skill: true });
      }
      this.smash(p.x, p.y, range, p.id);
    }
    return WHIRL.moveFactor;
  }

  // ---- gear and skill choices, made from the menus ----

  private takeHand(p: Player, hand: 0 | 1) {
    p.hand = hand;
    p.swing = p.shot = p.combo = p.flow = 0;
    this.refresh(p);
  }

  /** Call after anything about a loadout changes. */
  refresh(p: Player) {
    p.build = buildOf(p.hero, p.hand, this.span(p), p.level, p.riding);
    p.weapon = this.held(p).kind!;
    p.hp = Math.min(p.hp, this.maxHp(p));
    p.stamina = Math.min(p.stamina, this.maxStamina(p));
    p.mana = Math.min(p.mana, this.maxMana(p));
  }

  selectHand(id: 0 | 1, hand: 0 | 1) {
    this.takeHand(this.players[id], hand);
  }

  /** Wears an item from the bag. Weapons go into the hand that is in use. */
  equip(id: 0 | 1, itemId: number): boolean {
    const p = this.players[id];
    const at = p.hero.bag.findIndex((i) => i.id === itemId);
    if (at < 0) return false;
    const item = p.hero.bag[at];
    const type = slotOf(item);
    const slot: GearSlot = type === 'weapon' ? (p.hand ? 'off' : 'main') : type;
    const old = p.hero.gear[slot];
    (p.hero.gear as Record<GearSlot, Item | null>)[slot] = item;
    if (old) p.hero.bag[at] = old;
    else p.hero.bag.splice(at, 1);
    p.swing = p.shot = p.combo = 0;
    const share = p.hp / this.maxHp(p);
    this.refresh(p);
    // Changing armour neither heals nor hurts.
    p.hp = p.downed ? 0 : Math.max(1, Math.min(this.maxHp(p), share * this.maxHp(p)));
    return true;
  }

  salvage(id: 0 | 1, itemId: number): boolean {
    const { hero } = this.players[id];
    const at = hero.bag.findIndex((i) => i.id === itemId);
    if (at < 0) return false;
    const [item] = hero.bag.splice(at, 1);
    hero.essence += salvageValue(item.rarity, item.level, item.plus);
    for (const g of item.gems ?? []) hero.gems[g] = (hero.gems[g] ?? 0) + 1;
    return true;
  }

  upgrade(id: 0 | 1, itemId: number): boolean {
    const p = this.players[id];
    const item = [...Object.values(p.hero.gear), ...p.hero.bag].find((i) => i?.id === itemId);
    if (!item || item.plus >= UPGRADE.max) return false;
    const cost = upgradeCost(item.rarity, item.level, item.plus);
    if (p.hero.essence < cost) return false;
    p.hero.essence -= cost;
    improve(item, this.random);
    this.feat(p, 'craft');
    this.refresh(p);
    return true;
  }

  /** Sets a gem into something that is worn. When it is full, the oldest one comes back out. */
  setGem(id: 0 | 1, slot: GearSlot, gem: GemId): boolean {
    const p = this.players[id];
    const item = p.hero.gear[slot];
    const { gems } = p.hero;
    if (!item || !GEMS[gem] || !socketsOf(item) || !gems[gem]) return false;
    const set = (item.gems ??= []);
    if (set.length >= socketsOf(item)) { const out = set.shift()!; gems[out] = (gems[out] ?? 0) + 1; }
    set.push(gem);
    if (!--gems[gem]!) delete gems[gem];
    this.refresh(p);
    return true;
  }

  /** Changes one bonus of something that is worn. */
  reroll(id: 0 | 1, slot: GearSlot, at: number): boolean {
    const p = this.players[id];
    const item = p.hero.gear[slot];
    if (!item?.affixes[at]) return false;
    const cost = rerollCost(item.rarity, item.level, item.rolls ?? 0);
    if (p.hero.essence < cost) return false;
    p.hero.essence -= cost;
    reroll(item, at, this.random);
    this.feat(p, 'craft');
    this.refresh(p);
    return true;
  }

  /** Brings one thing, worn or in the bag, up to the level of its owner. */
  raise(id: 0 | 1, itemId: number): boolean {
    const p = this.players[id];
    const item = [...Object.values(p.hero.gear), ...p.hero.bag].find((i) => i?.id === itemId);
    if (!item || item.level >= p.level) return false;
    return this.raiseList(p, [item], 1) > 0;
  }

  /** What somebody wears that is behind their own level, the weapon in hand first, and what all of it costs. */
  behind(p: Player, share = 1): { items: Item[]; cost: number } {
    const held = this.held(p);
    const items = [held, ...GEAR_SLOTS.map((s) => p.hero.gear[s]).filter((i) => i !== held)].filter((i): i is Item => !!i && i.level < p.level);
    return { items, cost: items.reduce((sum, i) => sum + raiseCost(i.level, p.level, share), 0) };
  }

  /** Does the same for everything worn, as far as the essence goes. Says for how many things it was enough. */
  raiseWorn(id: 0 | 1, share = 1): number {
    const p = this.players[id];
    return this.raiseList(p, this.behind(p, share).items, share);
  }

  private raiseList(p: Player, items: Item[], share: number): number {
    let n = 0;
    for (const item of items) {
      const cost = raiseCost(item.level, p.level, share);
      if (p.hero.essence < cost) continue;
      p.hero.essence -= cost;
      raise(item, p.level);
      n++;
    }
    if (n) { this.feat(p, 'craft', n); this.refresh(p); }
    return n;
  }

  /** Puts one point into a skill. A new usable skill goes onto the first free key. */
  learn(id: 0 | 1, skill: string): boolean {
    const p = this.players[id];
    const node = SKILL[skill];
    if (!node || this.points(p) < 1 || !canLearn(p.hero, skill)) return false;
    p.hero.skills[skill] = (p.hero.skills[skill] ?? 0) + 1;
    const free = p.hero.actives.indexOf(null);
    if (node.active && free >= 0 && !p.hero.actives.includes(node.active)) p.hero.actives[free] = node.active;
    this.refresh(p);
    return true;
  }

  /** Which of the three ultimates a kind of weapon uses. Two of them open later. */
  chooseUlt(id: 0 | 1, weapon: WeaponKind, n: 0 | 1 | 2): boolean {
    if (this.players[id].level < ULT.from[n]) return false;
    this.players[id].hero.ults[weapon] = n;
    return true;
  }

  /** Puts a learned skill or an art of the weapon in hand on one of the three keys. If it was on another, the two change places. */
  assign(id: 0 | 1, slot: 0 | 1 | 2, skill: SkillId): boolean { return putOn(this.players[id], slot, skill); }

  /** Which of its two ways a kind of weapon is used in. */
  chooseWay(id: 0 | 1, kind: WeaponKind, n: 0 | 1): boolean {
    const p = this.players[id];
    if (!WEAPONS[kind]) return false;
    p.hero.ways[kind] = n;
    p.flow = 0;
    this.refresh(p);
    return true;
  }
  /** How a finished skill goes on. */
  chooseFork(id: 0 | 1, skill: CoreSkill, n: 0 | 1): boolean {
    const { hero } = this.players[id];
    if (!forkOf(hero, skill)) return false;
    hero.forks[skill] = n;
    return true;
  }
  /** One of three, every ten levels. It can be changed whenever nobody is fighting a boss. */
  chooseTalent(id: 0 | 1, row: number, n: 0 | 1 | 2): boolean {
    const p = this.players[id];
    if (!TALENTS[row] || p.level < TALENTS[row].level || this.lords.length) return false;
    p.hero.talents = TALENTS.map((_, i) => (i === row ? n : p.hero.talents[i] ?? -1));
    this.refresh(p);
    return true;
  }
  /** Practice with the weapon in hand. */
  practise(p: Player, n: number) {
    const { weapon, hero } = p;
    const before = masteryOf(hero, weapon, p.level);
    hero.mastery[weapon] = (hero.mastery[weapon] ?? 0) + n;
    const step = masteryOf(hero, weapon, p.level);
    if (step === before || step > MASTERY.max) return;
    this.refresh(p);
    this.events.push({ type: 'mastery', player: p.id, weapon, step });
  }

  /** Gives all skill points back. */
  respec(id: 0 | 1) {
    const p = this.players[id];
    p.hero.skills = {};
    p.hero.actives = [null, null, null];
    this.refresh(p);
  }

  private spend(p: Player, cost: number): boolean {
    if (p.stamina < cost) {
      if (p.staminaWait === 0) this.events.push({ type: 'tired', player: p.id });
      p.staminaWait = Math.max(p.staminaWait, 0.25);
      return false;
    }
    p.stamina -= cost;
    p.staminaWait = PLAYER.staminaDelay;
    return true;
  }

  /** Seconds that each player has been walking against the edge of the shared screen. */
  private strain = [0, 0];
  /** Who the others follow when nobody gives way. */
  protected leader(): 0 | 1 { return 0; }

  /** One player has wanted to go on for some seconds and the other does not follow. Returns whether that was solved. */
  protected gather(_ahead: Player, _behind: Player, _seconds: number): boolean { return false; }

  /** Stops players from separating further than one shared screen can show. */
  private applyLeash() {
    const [a, b] = this.players;
    if (!a.active || !b.active) return;
    const held = [false, false];
    for (const axis of ['x', 'y'] as const) {
      const old = axis === 'x' ? 'px' : 'py';
      const gap = Math.abs(a[axis] - b[axis]);
      if (gap <= LEASH[axis] || gap <= Math.abs(a[old] - b[old])) continue;
      const sign = Math.sign(a[axis] - b[axis]);
      if ((a[axis] - a[old]) * sign > 0) { a[axis] = a[old]; held[0] = true; }
      if ((b[axis] - b[old]) * sign < 0) { b[axis] = b[old]; held[1] = true; }
    }
    held.forEach((h, i) => { this.strain[i] = h ? this.strain[i] + STEP : 0; });
    const pulling = this.strain.findIndex((t) => t > LEASH.patience);
    if (pulling < 0) return;
    // Both pull, for example around the two sides of a lake: after a while one of them gives in.
    if (held[1 - pulling]) {
      if (Math.min(...this.strain) < LEASH.pressed) return;
      const lead = this.leader();
      if (this.gather(this.players[lead], this.players[1 - lead], this.strain[lead])) this.strain = [0, 0];
      return;
    }
    if (this.gather(this.players[pulling], this.players[1 - pulling], this.strain[pulling])) this.strain = [0, 0];
  }

  private stepRevives(cmds: [Command, Command]) {
    for (const p of this.players) {
      const mate = this.players[p.id === 0 ? 1 : 0];
      const helping = p.downed && p.active && mate.active && !mate.downed && mate.dodge === 0
        && cmds[mate.id].interact && dist(p, mate) < PLAYER.revive.range;
      if (mate.active && !mate.downed) mate.reviving = helping;
      if (!p.downed) continue;
      p.revive = helping ? p.revive + (STEP / PLAYER.revive.time) * (mate.build.perks.has('medic') ? 2 : 1) : Math.max(0, p.revive - STEP * 0.4);
      if (p.revive < 1) continue;
      this.standUp(p);
      if (mate.build.perks.has('medic')) p.hp = this.maxHp(p) * 0.7;
      mate.reviving = false;
      mate.stats.revives++;
      this.feat(mate, 'help');
      this.events.push({ type: 'revive', x: p.x, y: p.y, player: p.id });
    }
  }

  /** Somebody gets up without being helped by hand. */
  raiseUp(p: Player) { if (p.active && p.downed) this.standUp(p); }
  protected standUp(p: Player) {
    p.downed = false;
    p.revive = 0;
    p.hp = this.maxHp(p) * PLAYER.revive.share;
    p.stamina = this.maxStamina(p);
    p.invuln = PLAYER.revive.invuln;
  }

  /** Attacks along the ground pass under a player who is in the air. */
  hurtPlayer(p: Player, damage: number, from: { x: number; y: number }, push: number, ground = false): boolean {
    if (!p.active || p.downed || (ground && p.air > 0)) return false;
    if (p.invuln > 0) {
      if (p.dodge > 0) this.evaded(p);
      return false;
    }
    if (p.ward === 0 && p.build.perks.has('ward')) {
      p.ward = 12;
      p.invuln = 0.5;
      this.events.push({ type: 'guarded', x: p.x, y: p.y, player: p.id });
      return false;
    }
    if (p.stance > 0 || p.parry > 0) {
      const big = p.stance > 0;
      p.stance = p.parry = 0;
      p.invuln = Math.max(p.invuln, 0.6);
      this.events.push({ type: 'guarded', x: p.x, y: p.y, player: p.id }, { type: 'mix', x: p.x, y: p.y - 14, name: big ? '反擊！' : '擋！', colour: 0xfff0c0, r: 0 });
      if (big) this.events.push({ type: 'slam', x: p.x, y: p.y, r: STANCE.r });
      for (const e of [...this.enemies]) if (!this.untouchable(e) && dist(e, p) < (big ? STANCE.r : 42) + this.radius(e)) this.strike(e, p, this.scaled(p, big ? STANCE.damage * rankPower(p, 'stance') : 16), { school: 'melee', heavy: true, dir: angleTo(p, e), skill: true });
      p.sure = 2.5;
      return true;
    }
    const mate = this.players[p.id === 0 ? 1 : 0];
    const paired = mate.active && !mate.downed && dist(p, mate) < 130 && (p.build.perks.has('bond') || mate.build.perks.has('bond'));
    damage *= (1 - p.build.armor / 100) * (this.steady(p) || 1) * (p.stone > 0 ? STONE.share : 1) * (paired ? 0.88 : 1) * (p.build.perks.has('glass') ? 1.15 : 1) * (p.coat > 0 ? 0.85 : 1) * (p.riding ? SADDLE.soak : 1) * (p.weapon === 'hammer' && p.build.way === 1 && p.swing > 0 ? WAY.tough : 1) * (1 - this.boost.armor);
    if (p.build.perks.has('aegis')) {
      const taken = Math.min(p.mana, damage * 0.3);
      p.mana -= taken;
      damage -= taken;
    }
    damage = Math.max(1, Math.round(Math.min(damage * woe(this, p), this.maxHp(p) * PLAYER.worst)));
    if (p.shield > 0) {
      const taken = Math.min(p.shield, damage);
      p.shield -= taken;
      damage -= taken;
      if (damage === 0) {
        p.invuln = PLAYER.hurtInvuln * 0.6;
        this.events.push({ type: 'guarded', x: p.x, y: p.y, player: p.id });
        return true;
      }
    }
    if (damage >= p.hp && p.saver === 0 && p.build.perks.has('last')) {
      p.hp = this.maxHp(p) * 0.2;
      damage = 0;
      p.saver = 90;
      p.invuln = 1;
      this.events.push({ type: 'saved', player: p.id });
    }
    p.hp = Math.max(0, p.hp - damage);
    if (damage > 0) { this.jolt(p); if (p.hp > 0) spur(this, p, 'hurt'); if (this.phase === 'fight') { this.bruised[p.id] = true; bitten(this, p); } }
    p.invuln = Math.max(p.invuln, PLAYER.hurtInvuln + p.build.grace / 100);
    if (p.build.perks.has('frostskin') || (p.coat > 0 && p.coatKind === 'ice')) for (const e of this.enemies) if (!this.untouchable(e) && dist(p, e) < 85) this.chill(e, 2);
    if (p.build.perks.has('thorns')) {
      for (const e of [...this.enemies]) if (!this.untouchable(e) && dist(p, e) < 60) this.strike(e, p, 12 + this.might(p) * 2, { school: 'none', dir: angleTo(p, e) });
    }
    if (p.stone === 0 && !(p.weapon === 'hammer' && p.build.way === 1 && p.swing > 0)) {
      const a = angleTo(from, p);
      p.kx += cos(a) * push;
      p.ky += sin(a) * push;
    }
    gainRage(this, p, (damage / this.maxHp(p)) * 45);
    this.feed(damage, from);
    this.events.push({ type: 'hurt', x: p.x, y: p.y, damage, player: p.id });
    if (p.hp === 0) this.goDown(p);
    return true;
  }

  private goDown(p: Player) {
    if (p.phoenix === 0 && p.build.perks.has('phoenix')) {
      p.phoenix = 120;
      p.hp = this.maxHp(p) * 0.4;
      p.invuln = 1.6;
      this.events.push({ type: 'saved', player: p.id }, { type: 'slam', x: p.x, y: p.y, r: 110 });
      for (const e of [...this.enemies]) if (!this.untouchable(e) && dist(e, p) < 110 + this.radius(e)) { this.strike(e, p, this.scaled(p, 70), { school: 'none', heavy: true, dir: angleTo(p, e), element: 'fire' }); this.ignite(e, p); }
      return;
    }
    p.downed = true;
    p.riding = false;
    p.swing = p.shot = p.dodge = p.whirl = p.revive = p.air = p.shield = 0;
    p.slam = null;
    p.thrown = null;
    p.reviving = false;
    p.stats.downs++;
    this.events.push({ type: 'down', x: p.x, y: p.y, player: p.id });
    this.dropped(p);
    this.checkLost();
  }

  /** Health that simply runs out, without a blow: no shield helps, and nobody is pushed. */
  drain(p: Player, amount: number) {
    if (!p.active || p.downed) return;
    const damage = Math.max(1, Math.round(amount * HARD[this.hard].damage));
    p.hp = Math.max(0, p.hp - damage);
    this.bruised[p.id] = true;
    this.events.push({ type: 'drain', x: p.x, y: p.y, damage, player: p.id });
    if (p.hp === 0) this.goDown(p);
  }

  /** How much a boss may heal without going back into an earlier stage. */
  room(e: Enemy): number {
    if (!e.boss) return e.maxHp - e.hp;
    const stage = BOSSES[e.boss].stages[e.stage];
    return Math.max(0, e.maxHp * (stage.refill || e.stage === 0 ? 1 : Math.max(stage.at, 0.3)) - e.hp);
  }

  /** Some monsters live on what they take. */
  private feed(damage: number, from: Point) {
    const by = this.enemies.find((e) => e.hp > 0 && e.traits.includes('leech') && dist(e, from) < 40 + this.radius(e));
    if (by) this.mend(by, Math.max(damage, by.maxHp * 0.12));
    if (!this.marks.has('leech')) return;
    for (const e of this.lords) this.mend(e, e.maxHp * 0.008);
  }

  /** Gives an enemy health back. A boss never climbs back into an earlier stage. */
  mend(e: Enemy, amount: number) {
    const back = Math.round(Math.min(amount, e.maxHp - e.hp));
    if (back <= 0 || e.hp <= 0) return;
    e.hp += back;
    this.events.push({ type: 'mend', x: e.x, y: e.y - this.radius(e), amount: back });
  }

  /** The real bosses of this fight, without copies and second bodies. */
  get lords() { return this.enemies.filter((e) => e.boss && !e.role && e.hp > 0); }

  /** Rolled through an attack at the right moment. */
  private evaded(p: Player) {
    const { seal } = this;
    if (seal?.kind === 'evade' && seal.t > seal.beat) {
      seal.step++;
      seal.beat = seal.t + 0.7;
      this.events.push({ type: 'seal', state: 'step', x: p.x, y: p.y, name: '', text: '漂亮！' });
    }
    for (const e of this.lords) if (e.lord && e.guard === 0 && e.open === 0) e.lord.poise = Math.min(0.99, e.lord.poise + POISE.dodge / 100);
    this.events.push({ type: 'evade', x: p.x, y: p.y, player: p.id });
    // Once for every roll.
    if (p.rolls !== p.rolled) { p.rolled = p.rolls; this.feat(p, 'dodge'); this.slipped(p); }
    if (!p.build.perks.has('riposte') || p.sure > 2.5) return;
    p.sure = 3;
    p.stamina = Math.min(this.maxStamina(p), p.stamina + 20);
  }

  /** What good dodging is worth to those who chose it. */
  private slipped(p: Player) {
    const { perks } = p.build;
    if (perks.has('dodgeshield')) { p.shield = Math.max(p.shield, Math.round(this.maxHp(p) * 0.08)); p.shieldT = Math.max(p.shieldT, 5); }
    if (perks.has('rewind')) for (const id in p.cools) p.cools[id as SkillId] = Math.max(0, p.cools[id as SkillId]! - 2);
    if (perks.has('slowtime')) {
      for (const e of this.enemies) if (!this.untouchable(e) && dist(e, p) < 130) this.chill(e, 4);
      addSpell(this, p, 'slow', p.x, p.y, 110, 1.6, 0);
    }
  }
  /** A part of a boss broke, or it fell over. */
  pressed(by: Player) {
    if (!by.build.perks.has('press')) return;
    by.mana = this.maxMana(by);
    by.rage = Math.min(ULT.full, by.rage + 25);
  }

  private checkLost() {
    if (this.phase !== 'fight' && this.phase !== 'explore') return;
    if (this.players.every((p) => !p.active || p.downed)) this.setPhase('lost');
  }

  // ---- enemy rules ----

  /** Applies a player's bonuses to a hit. */
  strike(e: Enemy, by: Player, damage: number, hit: Hit) {
    if (e.stand !== undefined) { this.spar(e.stand, by, damage, hit); return; }
    for (const p of this.players) if (p.held?.by === e.id && p !== by && meant(hit)) p.held.need -= 1;
    const passed = e.lord && e.guard === 0 ? ordealShare(this, e, by, hit) : 1;
    if (!passed) { this.wake(e); e.calm = 0; return; }
    damage *= passed;
    const b = by.build;
    const { school, heavy = false } = hit;
    const mate = this.players[by.id === 0 ? 1 : 0];
    let bonus = 1 + this.bonus.power + b.power / 100 + (school === 'none' ? 0 : b[school] / 100) + GROWTH.power * grown(this.might(by)) + this.boost.power;
    if (by.fury > 0) bonus += CRY.power;
    if (b.perks.has('kin')) bonus += !mate.active ? 0.08 : !mate.downed && dist(by, mate) < 130 ? 0.15 : 0;
    if (b.perks.has('rage') && by.hp < this.maxHp(by) * 0.4) bonus += 0.2;
    if (b.perks.has('spree')) bonus += 0.02 * by.spree;
    if (b.perks.has('execute') && e.hp < e.maxHp * 0.35) bonus *= 1.25;
    if (school === 'magic' && b.perks.has('overflow') && by.mana > this.maxMana(by) * 0.7) bonus *= 1.15;
    if (heavy) bonus *= 1 + b.heavy / 100;
    if (e.marked > 0) bonus *= 1.12;
    bonus *= wayShare(this, e, by, hit);
    if (e.hp <= 0) return;
    const sure = hit.sure || ((by.sure > 0 || by.deadly > 0) && school !== 'none');
    if (sure) by.sure = 0;
    const chance = (b.crit + WEAPONS[by.weapon].crit) / 100;
    const crit = sure || (school !== 'none' && this.random() < chance);
    if (school !== 'none') {
      this.sideEffects(e, by, hit);
      if (!hit.skill) spur(this, by, 'hit', e);
      if (crit) spur(this, by, 'crit', e);
      gainRage(this, by, hit.skill ? 0.5 : 3.2 * WEAPONS[by.weapon].time[0]);
    }
    if (e.boss && !e.role) { damage *= giftShare(e, by); if (school !== 'none' && e.guard === 0) prick(this, e, by); }
    if (!hit.skill && school !== 'none') legendGift(this, e, by, hit.dir);
    const made = hit.element ?? (school === 'none' || hit.skill ? undefined : infusions(by)[0]);
    const fits = match(e, made);
    if (made && made !== 'none' && made !== 'venom') this.soil(e.x, e.y, 14, made, by.id);
    if (school !== 'none') bonus *= mix(this, e, by, made, damage);
    if (e.hp <= 0) return;
    this.hitEnemy(e, by, Math.max(1, Math.round(damage * bonus * matchShare(fits, made) * (crit ? CRIT + b.critdmg / 100 : 1))), heavy, hit.dir, crit, false, fits);
  }

  /** A hit in a duel. */
  protected spar(_on: 0 | 1, _by: Player, _damage: number, _hit: Hit) {}

  /** Everything that comes along with a hit from a player. */
  private sideEffects(e: Enemy, by: Player, hit: Hit) {
    const { perks } = by.build;
    const lucky = (perk: Parameters<typeof perks.has>[0], chance: number) => perks.has(perk) && this.random() < chance;
    if (!hit.skill) by.mana = Math.min(this.maxMana(by), by.mana + PLAYER.manaHit);
    if (hit.skill && perks.has('hunted')) e.marked = 6;
    if (lucky('ember', 0.25)) this.ignite(e, by);
    if (lucky('frostbite', 0.25)) this.chill(e, 1);
    if (lucky('venom', 0.25)) { e.poison = POISON.time; e.poisonBy = by.id; }
    if (lucky('static', 0.12)) {
      this.events.push({ type: 'zap', points: [{ x: e.x + 8, y: e.y - 90 }, { x: e.x, y: e.y }] });
      for (const o of [...this.enemies]) if (!this.untouchable(o) && dist(o, e) < 34 + this.radius(o)) this.strike(o, by, 9 + this.might(by) * 2, { school: 'none', dir: hit.dir, element: 'storm' });
    }
    if (perks.has('starfall') && ++by.stars >= 15) {
      by.stars = 0;
      addSpell(this, by, 'meteor', e.x, e.y, 34, 0.45, 18 + this.might(by) * 4);
    }
  }

  ignite(e: Enemy, by: Player) {
    e.burn = BURN.time;
    e.burnBy = by.id;
  }

  /** Makes an enemy slow. Enough cold in a short time freezes it solid. */
  chill(e: Enemy, amount: number) {
    e.chill = CHILL.time;
    if (e.boss) return;
    e.ice += amount;
    // Whoever has just thawed cannot be frozen again at once.
    if (e.ice >= CHILL.full * e.size) { this.freeze(e, CHILL.frozen); e.ice = -CHILL.full * 0.8; }
  }

  freeze(e: Enemy, time: number) {
    e.ice = 0;
    e.chill = Math.max(e.chill, time + 1);
    this.daze(e, time);
  }

  /** Stops an enemy and whatever it was about to do. Bosses shrug it off. */
  daze(e: Enemy, time: number) {
    if (e.boss || e.stand !== undefined || e.hp <= 0 || e.state === 'spawn') return;
    e.stun = Math.max(e.stun, time / Math.sqrt(e.size));
    e.state = 'move';
    e.cool = Math.max(e.cool, 0.4);
    e.steady = Math.max(e.steady, time + 1);
    this.zones = this.zones.filter((z) => z.owner !== e.id);
  }

  /** Damage from something that is nobody's weapon. */
  harm(e: Enemy, damage: number, by: 0 | 1, from: Point) {
    if (!this.untouchable(e)) this.hitEnemy(e, this.players[by], Math.round(damage), false, angleTo(from, e));
  }

  /** Something small to pick up jumps out of the ground. */
  addPickup(kind: Pickup['kind'], x: number, y: number, food?: FoodId) {
    const dir = this.random() * TAU;
    const speed = 30 + this.random() * 40;
    this.pickups.push({ id: this.nextId++, kind, ...(food && { food }), x, y, life: PICKUP.life, vx: cos(dir) * speed, vy: sin(dir) * speed });
  }

  /** A blow from something that is neither side's weapon. */
  blow(e: Enemy, by: Player, damage: number, dir: number) { this.hitEnemy(e, by, damage, true, dir); }

  /** Throws somebody through the air. */
  fling(p: Player, dir: number, speed: number, time: number) {
    p.air = p.airTime = time;
    p.dodge = p.swing = p.whirl = 0;
    p.slam = null;
    p.thrown = { vx: cos(dir) * speed, vy: sin(dir) * speed };
  }

  private hitEnemy(e: Enemy, by: Player, damage: number, heavy: boolean, dir: number, crit = false, burn = false, fits: -1 | 0 | 1 = 0) {
    if (e.stand !== undefined) return;
    const stats = ENEMIES[e.kind];
    this.wake(e);
    if (e.guard <= 0) e.calm = 0;
    if (e.guard > 0) {
      if (!burn) this.events.push({ type: 'block', x: e.x, y: e.y - this.radius(e) });
      return;
    }
    const share = front(this, e, dir, burn);
    if (share <= 0) {
      if (share === 0) this.events.push({ type: 'block', x: e.x + cos(e.dir) * 14, y: e.y - this.radius(e) });
      return;
    }
    damage = Math.max(1, Math.round(damage * share * e.soft * (e.open > 0 ? 1.5 : 1) * guardedBy(this, e)));
    damage = capped(this, e, damage);
    if (e.shell > 0) {
      const taken = Math.min(e.shell, damage);
      e.shell -= taken;
      by.stats.damage += taken;
      this.events.push({ type: 'hit', x: e.x, y: e.y, damage, heavy: false, enemy: e.id, crit: false, burn });
      if (e.shell === 0) this.events.push({ type: 'shell', x: e.x, y: e.y, r: this.radius(e), broken: true });
      return;
    }
    // A boss never skips one of its stages.
    const next = e.boss && !e.role && BOSSES[e.boss].stages[e.stage + 1];
    if (next && next.at > 0) damage = Math.min(damage, Math.max(1, Math.ceil(e.hp - e.maxHp * next.at)));
    // One of three that falls while another stands will be helped up.
    const trio = !!e.boss && !e.role && !!BOSSES[e.boss].trio;
    if (trio && damage >= e.hp && e.falls < TRIO.times && this.lords.some((o) => o !== e && o.down === 0)) {
      damage = Math.max(1, e.hp - 1);
      e.down = TRIO.wait;
      e.falls++;
    }
    // With this mark a boss gets up once more.
    if (e.boss && !e.role && !trio && e.calls === 0 && this.marks.has('again')) damage = Math.min(damage, Math.max(1, e.hp - 1));
    const dealt = Math.min(e.hp, damage);
    if (!burn && by.build.perks.has('drain') && !by.downed) by.hp = Math.min(this.maxHp(by), by.hp + dealt * 0.012);
    e.hp -= damage;
    if (e.lord) shakeUp(this, e, by, dealt, heavy, fits === 1);
    by.stats.damage += dealt;
    if (!burn) {
      const push = ((heavy ? 230 : 110) * stats.push) / sq(e.size);
      e.kx += cos(dir) * push;
      e.ky += sin(dir) * push;
    }
    this.events.push({ type: 'hit', x: e.x, y: e.y, damage, heavy, enemy: e.id, crit, burn, match: fits });
    if (e.hp <= 0 && outlives(this, e)) return;
    if (e.hp <= 0) {
      by.stats.kills++;
      this.feat(by, 'kill');
      if (by.riding) this.feat(by, 'charge');
      if (by.build.leech && !by.downed) by.hp = Math.min(this.maxHp(by), by.hp + by.build.leech);
      if (by.build.perks.has('siphon')) by.mana = Math.min(this.maxMana(by), by.mana + 6);
      by.spree = Math.min(10, by.spree + 1);
      by.spreeT = 7;
      spur(this, by, 'kill', e);
      this.events.push({ type: 'die', x: e.x, y: e.y, kind: e.kind });
      const bloom = by.build.perks.has('bloom') ? BLOOM : 0;
      const called = e.kin >= 0 || !!e.role;
      gainRage(this, by, called ? 0.6 : 1.5);
      if (!this.marks.has('broke') && this.random() < (called ? DROPS.called : DROPS.heart + bloom)) this.addPickup('heart', e.x, e.y);
      if (this.random() < DROPS.mana) this.addPickup('mana', e.x, e.y);
      if (e.kind === 'puff') this.pop(e, by);
      parting(this, e, by);
      if (e.traits.length) lastWords(this, e);
      this.finisher = by.id;
      this.killed(e);
      // The last of three takes along those who lie on the ground.
      if (trio && !this.lords.some((o) => o.down === 0)) for (const o of this.lords) { o.hp = 0; this.events.push({ type: 'die', x: o.x, y: o.y, kind: o.kind }); this.killed(o); }
      return;
    }
    if (heavy && stats.staggers && e.size <= 1 && e.state !== 'leap' && e.steady === 0) {
      e.steady = 2.2;
      e.stun = 0.3;
      e.state = 'move';
      e.cool = Math.max(e.cool, 0.6);
      this.zones = this.zones.filter((z) => z.owner !== e.id);
    }
  }

  /** Something was beaten: a chance to hand out rewards. */
  protected killed(_e: Enemy) {}
  /** Something ended itself: nobody gets a reward. */
  vanished(_e: Enemy) {}

  /** A puff that is popped from outside takes its friends along. */
  private pop(e: Enemy, by: Player) {
    const r = ATTACKS.puff.radius * e.size + 6;
    this.events.push({ type: 'burst', x: e.x, y: e.y, r });
    for (const o of [...this.enemies]) {
      if (o.id !== e.id && !this.untouchable(o) && dist(o, e) < r + this.radius(o)) this.hitEnemy(o, by, Math.round(ENEMIES.puff.damage * 1.6 * Math.max(1, e.maxHp / ENEMIES.puff.hp)), true, angleTo(e, o));
    }
  }

  protected wake(e: Enemy) {
    e.awake = true;
  }

  private stepEnemy(e: Enemy) {
    if (e.hp <= 0) return;
    if (e.stand !== undefined) { const p = this.players[e.stand]; e.x = p.x; e.y = p.y; e.burn = e.poison = e.chill = e.stun = e.marked = 0; e.kx = e.ky = 0; return; }
    // Red and green light is a game for everybody.
    if (this.seal?.kind === 'freeze' && this.seal.t > 0) return;
    e.t = tick(e.t);
    e.cool = tick(e.cool);
    e.stun = tick(e.stun);
    e.retarget = tick(e.retarget);

    if (e.state === 'spawn') {
      if (e.t === 0) e.state = 'move';
      return;
    }

    e.steady = tick(e.steady);
    e.open = tick(e.open);
    e.guard = tick(e.guard);
    e.skirt = tick(e.skirt);
    e.marked = tick(e.marked);
    e.chill = tick(e.chill);
    e.wet = tick(e.wet);
    e.mixed = tick(e.mixed);
    if (e.chill === 0) e.ice = 0;
    for (const [left, by, rule] of [['burn', 'burnBy', BURN], ['poison', 'poisonBy', POISON]] as const) {
      if (e[left] <= 0) continue;
      const beat = Math.ceil(e[left] / rule.every);
      e[left] = tick(e[left]);
      if (Math.ceil(e[left] / rule.every) === beat) continue;
      const p = this.players[e[by]];
      const skilled = 1 + Math.max(p.build.magic, p.build.ranged) / 200;
      this.hitEnemy(e, p, Math.round(rule.damage * (1 + 0.2 * (this.might(p) - 1)) * skilled * matchShare(match(e, left === 'burn' ? 'fire' : 'venom'))), false, 0, false, true);
      if (e.hp <= 0) return;
    }

    if (e.life !== undefined && (e.life -= STEP) <= 0) {
      this.events.push({ type: 'charge', x: e.x, y: e.y });
      e.hp = 0;
      return;
    }
    const target = this.pickTarget(e);
    if (e.state === 'move' && isWild(e.kind)) { e.hidden = false; e.z = 0; }
    if (e.boss) {
      let mind = this.minds.get(e.id);
      if (!mind) this.minds.set(e.id, (mind = new BossMind(this, e, BOSSES[e.boss])));
      mind.step(target);
      this.contain(e, this.radius(e) * 0.7, e.hidden || e.z > 0);
      return;
    }
    if (target && e.stun === 0) {
      if (e.traits.length) stepTraits(this, e, target);
      const small = SMALL_MINDS[e.kind];
      if (small) small(this, e, target);
      else if (e.kind === 'moss') this.thinkMoss(e, target);
      else if (e.kind === 'thorn') this.thinkThorn(e, target);
      else if (e.kind === 'stump') this.thinkStump(e, target);
      else if (e.kind === 'horn') this.thinkHorn(e, target);
      else if (e.kind === 'sentry') this.thinkSentry(e, target);
      else if (e.kind === 'shade') this.thinkShade(e, target);
      else if (e.kind === 'mimic') this.thinkMimic(e, target);
      else if (e.kind === 'crab') this.thinkCrab(e, target);
      else if (e.kind === 'prism') this.thinkPrism(e, target);
      else if (e.kind === 'moth') this.thinkMoth(e, target);
      else if (e.kind === 'imp') this.thinkImp(e, target);
      else if (e.kind === 'gaze') this.thinkGaze(e, target);
      else if (e.kind === 'cog') this.thinkCog(e, target);
      else if (e.kind === 'sign') this.thinkSign(e, target);
      else if (e.kind === 'ray') this.thinkRay(e, target);
      else this.thinkWisp(e, target);
    } else if (!target && e.state === 'move') this.idle(e);
    e.x += e.kx * STEP;
    e.y += e.ky * STEP;
    e.kx *= 0.84;
    e.ky *= 0.84;
    this.contain(e, this.radius(e));
    // Something is in the way: walk along it for a moment.
    if (target && e.state === 'move' && e.skirt === 0 && this.pushed > 1.2 && dist(e, target) > 30) {
      e.skirt = 0.5 + this.random() * 0.6;
      if (this.random() < 0.35) e.strafe = e.strafe === 1 ? -1 : 1;
    }
  }

  /** What an enemy does while it has nobody to fight. */
  protected idle(_e: Enemy) {}

  protected pickTarget(e: Enemy): Player | null {
    const options = this.players.filter((p) => p.active && !p.downed);
    if (!options.length) return null;
    const current = options.find((p) => p.id === e.target);
    if (current && (e.retarget > 0 || e.state !== 'move')) return current;
    const nearest = options.reduce((a, b) => (dist(e, a) <= dist(e, b) ? a : b));
    e.target = nearest.id;
    e.retarget = 1;
    return nearest;
  }

  walk(e: Enemy, dir: number, factor = 1) {
    const wall = e.boss ? null : cover(this, e, this.players[e.target]);
    if (wall && dist(e, wall) > 8) { dir = angleTo(e, wall); factor = Math.max(1, Math.abs(factor)) * 1.15; }
    if (e.skirt > 0) dir += 1.35 * e.strafe;
    if (e.chill > 0) factor *= e.boss ? CHILL.boss : CHILL.slow;
    if (e.furious) factor *= 1.3;
    if (e.traits.includes('swift')) factor *= 1.35;
    const speed = (e.boss ? bodyOf(e.boss, e.stage).speed : ENEMIES[e.kind].speed) * factor;
    e.x += cos(dir) * speed * STEP;
    e.y += sin(dir) * speed * STEP;
  }

  begin(e: Enemy, state: Enemy['state'], time: number) {
    e.state = state;
    e.t = time;
  }

  private thinkMoss(e: Enemy, p: Player) {
    const s = ENEMIES.moss;
    const a = ATTACKS.moss;
    if (e.state === 'move') {
      this.walk(e, angleTo(e, p));
      if (e.cool === 0 && dist(e, p) < a.trigger * e.size) {
        const landing = { x: p.x, y: p.y };
        this.contain(landing, this.radius(e));
        e.ax = landing.x;
        e.ay = landing.y;
        this.begin(e, 'wind', s.wind);
        this.warnCircle(e, e.ax, e.ay, a.radius * e.size, s.wind + a.leap);
      }
    } else if (e.state === 'wind' && e.t === 0) {
      e.sx = e.x;
      e.sy = e.y;
      this.begin(e, 'leap', a.leap);
    } else if (e.state === 'leap') {
      const t = 1 - e.t / a.leap;
      e.x = lerp(e.sx, e.ax, t);
      e.y = lerp(e.sy, e.ay, t);
      if (e.t === 0) {
        this.strikeCircle(e.ax, e.ay, a.radius * e.size, s.damage * e.power, 150);
        this.rest(e, s.recover, s.cool);
      }
    } else if (e.state === 'recover' && e.t === 0) e.state = 'move';
  }

  private thinkThorn(e: Enemy, p: Player) {
    const s = ENEMIES.thorn;
    const a = ATTACKS.thorn;
    const gap = dist(e, p);
    const toward = angleTo(e, p);
    if (e.state === 'move') {
      if (gap < a.near) this.walk(e, toward + Math.PI);
      else if (gap > a.far) this.walk(e, toward);
      else this.walk(e, toward + (Math.PI / 2) * e.strafe, 0.6);
      if (e.cool === 0 && gap < a.range) {
        e.dir = toward;
        this.begin(e, 'wind', s.wind);
        this.zones.push({ owner: e.id, shape: 'line', x: e.x, y: e.y, r: 5, angle: e.dir, len: a.range + 40, t: 0, dur: s.wind });
      }
    } else if (e.state === 'wind') {
      // The aim follows the player, then locks so it can be sidestepped.
      if (e.t > 0.3) e.dir = toward;
      const zone = this.zones.find((z) => z.owner === e.id);
      if (zone) { zone.x = e.x; zone.y = e.y; zone.angle = e.dir; }
      if (e.t === 0) {
        // Large ones fire a fan with gaps to slip through.
        const fan = e.size > 1 ? [-0.7, -0.35, 0, 0.35, 0.7] : [0];
        for (const turn of fan) this.addShot(-1, e.x, e.y, e.dir + turn, a.shotSpeed, Math.round(s.damage * e.power), 0);
        e.strafe = this.random() < 0.5 ? 1 : -1;
        this.rest(e, s.recover, s.cool);
      }
    } else if (e.state === 'recover' && e.t === 0) e.state = 'move';
  }

  private thinkStump(e: Enemy, p: Player) {
    const s = ENEMIES.stump;
    const a = ATTACKS.stump;
    if (e.state === 'move') {
      this.walk(e, angleTo(e, p));
      if (e.cool === 0 && dist(e, p) < a.trigger * e.size) {
        const dir = angleTo(e, p);
        e.ax = e.x + cos(dir) * a.reach * e.size;
        e.ay = e.y + sin(dir) * a.reach * e.size;
        this.begin(e, 'wind', s.wind);
        this.warnCircle(e, e.ax, e.ay, a.radius * e.size, s.wind);
      }
    } else if (e.state === 'wind' && e.t === 0) {
      this.events.push({ type: 'slam', x: e.ax, y: e.ay, r: a.radius * e.size });
      this.strikeCircle(e.ax, e.ay, a.radius * e.size, s.damage * e.power, 260);
      this.rest(e, s.recover, s.cool);
    } else if (e.state === 'recover' && e.t === 0) e.state = 'move';
  }

  /** Lowers its horn, then charges in a straight line. */
  private thinkHorn(e: Enemy, p: Player) {
    const s = ENEMIES.horn;
    const a = ATTACKS.horn;
    const toward = angleTo(e, p);
    if (e.state === 'move') {
      const gap = dist(e, p);
      if (gap > 60) this.walk(e, toward);
      else this.walk(e, toward + (Math.PI / 2) * e.strafe, 0.8);
      if (e.cool === 0 && gap < a.trigger) {
        e.dir = toward;
        this.begin(e, 'wind', s.wind);
        this.zones.push({ owner: e.id, shape: 'line', x: e.x, y: e.y, r: a.width * e.size, angle: e.dir, len: a.speed * a.charge + 14, t: 0, dur: s.wind + a.charge });
      }
    } else if (e.state === 'wind') {
      // Drifting back never moves the marked lane, so standing outside it is always safe.
      const zone = this.zones.find((z) => z.owner === e.id);
      if (zone) { zone.x = e.x; zone.y = e.y; }
      if (e.t === 0) {
        this.begin(e, 'leap', a.charge);
        this.events.push({ type: 'charge', x: e.x, y: e.y });
      }
    } else if (e.state === 'leap') {
      e.x += cos(e.dir) * a.speed * STEP;
      e.y += sin(e.dir) * a.speed * STEP;
      for (const q of this.players) {
        if (dist(q, e) < a.width * e.size + 3) this.hurtPlayer(q, s.damage * e.power, { x: e.x - cos(e.dir) * 9, y: e.y - sin(e.dir) * 9 }, 240);
      }
      if (e.t === 0) this.rest(e, s.recover, s.cool);
    } else if (e.state === 'recover' && e.t === 0) e.state = 'move';
  }

  /** Floats at a distance and calls up fire under and around the player. */
  private thinkWisp(e: Enemy, p: Player) {
    const s = ENEMIES.wisp;
    const a = ATTACKS.wisp;
    const gap = dist(e, p);
    const toward = angleTo(e, p);
    if (e.state === 'move') {
      if (gap < a.near) this.walk(e, toward + Math.PI);
      else if (gap > a.far) this.walk(e, toward);
      else this.walk(e, toward + (Math.PI / 2) * e.strafe, 0.7);
      if (e.cool === 0 && gap < a.range) {
        this.begin(e, 'wind', s.wind);
        this.warnCircle(e, p.x, p.y, a.radius, s.wind + STEP * 2);
        const count = e.size > 1 ? 6 : 2;
        const from = this.random() * TAU;
        for (let i = 0; i < count; i++) {
          const turn = from + (i / count) * TAU;
          this.warnCircle(e, p.x + cos(turn) * 48, p.y + sin(turn) * 48, a.radius, s.wind + STEP * 2);
        }
      }
    } else if (e.state === 'wind' && e.t === 0) {
      for (const z of this.zones) {
        if (z.owner !== e.id) continue;
        this.events.push({ type: 'burst', x: z.x, y: z.y, r: z.r });
        this.strikeCircle(z.x, z.y, z.r, s.damage * e.power, 120);
      }
      e.strafe = this.random() < 0.5 ? 1 : -1;
      this.rest(e, s.recover, s.cool);
    } else if (e.state === 'recover' && e.t === 0) e.state = 'move';
  }

  /** Raises both arms and stamps: the wave has to be jumped, or passed through its openings. */
  private thinkSentry(e: Enemy, p: Player) {
    const s = ENEMIES.sentry;
    const a = ATTACKS.sentry;
    if (e.state === 'move') {
      if (dist(e, p) > 34) this.walk(e, angleTo(e, p));
      if (e.cool === 0 && dist(e, p) < a.trigger * e.size) {
        e.dir = angleTo(e, p);
        this.begin(e, 'wind', s.wind);
        this.warnCircle(e, e.x, e.y, 24 * e.size, s.wind);
      }
    } else if (e.state === 'wind' && e.t === 0) {
      this.events.push({ type: 'slam', x: e.x, y: e.y, r: 24 * e.size });
      this.strikeCircle(e.x, e.y, 24 * e.size, s.damage * e.power * 1.2, 220);
      this.addRing(e, e.x, e.y, a.reach * (e.size > 1 ? 1.5 : 1), s.damage * e.power, a.speed);
      if (e.size > 1) this.addRing(e, e.x, e.y, a.reach * 1.5, s.damage * e.power, a.speed * 0.6);
      this.rest(e, s.recover, s.cool);
    } else if (e.state === 'recover' && e.t === 0) e.state = 'move';
  }

  /** Circles, then cuts across several times in a row. */
  private thinkShade(e: Enemy, p: Player) {
    const s = ENEMIES.shade;
    const a = ATTACKS.shade;
    const gap = dist(e, p);
    const toward = angleTo(e, p);
    const aim = (time: number) => {
      e.dir = toward;
      this.begin(e, 'wind', time);
      this.zones.push({ owner: e.id, shape: 'line', x: e.x, y: e.y, r: a.width * e.size, angle: e.dir, len: a.speed * a.dash + 12, t: 0, dur: time + a.dash });
    };
    if (e.state === 'move') {
      if (gap > 80) this.walk(e, toward);
      else this.walk(e, toward + (Math.PI / 2) * e.strafe);
      if (e.cool === 0 && gap < a.trigger) { e.ax = a.times + (e.size > 1 ? 2 : 0); aim(s.wind); }
    } else if (e.state === 'wind' && e.t === 0) {
      this.begin(e, 'leap', a.dash);
      this.events.push({ type: 'charge', x: e.x, y: e.y });
    } else if (e.state === 'leap') {
      e.x += cos(e.dir) * a.speed * STEP;
      e.y += sin(e.dir) * a.speed * STEP;
      for (const q of this.players) if (dist(q, e) < a.width * e.size + 3) this.hurtPlayer(q, s.damage * e.power, { x: e.x - cos(e.dir) * 9, y: e.y - sin(e.dir) * 9 }, 120);
      if (e.t === 0) {
        // The landing count lives in ax while it is attacking.
        if (--e.ax > 0) aim(s.wind * 0.75);
        else this.rest(e, s.recover, s.cool);
      }
    } else if (e.state === 'recover' && e.t === 0) e.state = 'move';
  }

  /** Keeps a distance between near and far, drifting sideways in between. */
  private hover(e: Enemy, p: Player, near: number, far: number) {
    const gap = dist(e, p);
    const toward = angleTo(e, p);
    if (gap > far) this.walk(e, toward);
    else if (gap < near) this.walk(e, toward + Math.PI);
    else this.walk(e, toward + (Math.PI / 2) * e.strafe, 0.8);
  }

  /** A crate with teeth: leaps and bites three times. */
  private thinkMimic(e: Enemy, p: Player) {
    const s = ENEMIES.mimic;
    const aim = (time: number) => {
      this.begin(e, 'wind', time);
      e.dir = angleTo(e, p);
      const far = Math.min(72, dist(e, p));
      this.warnCircle(e, e.x + cos(e.dir) * far, e.y + sin(e.dir) * far, 19 * e.size, time + 0.24);
      [e.sx, e.sy] = [e.x, e.y];
      [e.ax, e.ay] = [e.x + cos(e.dir) * far, e.y + sin(e.dir) * far];
    };
    if (e.state === 'move') {
      if (dist(e, p) > 26) this.walk(e, angleTo(e, p));
      if (e.cool === 0 && dist(e, p) < 80) { e.stage = 3; aim(s.wind); }
    } else if (e.state === 'wind' && e.t === 0) this.begin(e, 'leap', 0.24);
    else if (e.state === 'leap') {
      const k = 1 - e.t / 0.24;
      e.x = lerp(e.sx, e.ax, k);
      e.y = lerp(e.sy, e.ay, k);
      if (e.t > 0) return;
      this.strikeCircle(e.x, e.y, 19 * e.size, s.damage * e.power, 150);
      if (--e.stage > 0) aim(s.wind * 0.8);
      else this.rest(e, s.recover, s.cool);
    } else if (e.state === 'recover' && e.t === 0) e.state = 'move';
  }

  /** Runs sideways around its target, snaps up close and blows bubbles from afar. */
  private thinkCrab(e: Enemy, p: Player) {
    const s = ENEMIES.crab;
    const gap = dist(e, p);
    if (e.state === 'move') {
      const toward = angleTo(e, p);
      this.walk(e, toward + (gap > 90 ? 0.9 : 1.35) * e.strafe, gap > 90 ? 1 : 1.25);
      if (e.cool > 0 || gap > 170) return;
      this.begin(e, 'wind', s.wind);
      e.dir = toward;
      e.stage = gap < 46 * e.size ? 1 : 0;
      if (e.stage) this.warnCircle(e, e.x, e.y, 42 * e.size, s.wind, { boom: { damage: Math.round(s.damage * e.power * 1.2), push: 200 } });
    } else if (e.state === 'wind' && e.t === 0) {
      if (!e.stage) {
        const count = e.size > 1 ? 9 : 5;
        for (let i = 0; i < count; i++) this.addShot(-1, e.x, e.y, e.dir + (i - (count - 1) / 2) * 0.26, 92 + (i % 2) * 26, Math.round(s.damage * e.power), 0, { life: 2.6 });
      }
      e.strafe = this.random() < 0.5 ? 1 : -1;
      this.rest(e, s.recover, s.cool);
    } else if (e.state === 'recover' && e.t === 0) e.state = 'move';
  }

  /** Gathers sunlight, then burns a long straight line. */
  private thinkPrism(e: Enemy, p: Player) {
    const s = ENEMIES.prism;
    if (e.state === 'move') {
      this.hover(e, p, 100, 170);
      if (e.cool > 0 || dist(e, p) > 260) return;
      this.begin(e, 'wind', s.wind);
      e.dir = angleTo(e, p);
      const rays = e.size > 1 ? 3 : 1;
      for (let i = 0; i < rays; i++) this.zones.push({ owner: e.id, shape: 'line', x: e.x, y: e.y, r: 9 * e.size, angle: e.dir + (i - (rays - 1) / 2) * 0.5, len: 300, t: 0, dur: s.wind, boom: { damage: Math.round(s.damage * e.power), push: 120 } });
    } else if (e.state === 'wind' && e.t === 0) this.rest(e, s.recover, s.cool);
    else if (e.state === 'recover' && e.t === 0) e.state = 'move';
  }

  /** Flutters around at a distance and shakes off rings of moonlight. */
  private thinkMoth(e: Enemy, p: Player) {
    const s = ENEMIES.moth;
    if (e.state === 'move') {
      this.hover(e, p, 80, 130);
      if (e.cool === 0 && dist(e, p) < 200) { this.begin(e, 'wind', s.wind); e.dir = angleTo(e, p); }
    } else if (e.state === 'wind' && e.t === 0) {
      const count = e.size > 1 ? 14 : 8;
      for (let i = 0; i < count; i++) this.addShot(-1, e.x, e.y, e.dir + (i / count) * TAU, 84, Math.round(s.damage * e.power), 0, { life: 2.8 });
      this.rest(e, s.recover, s.cool);
    } else if (e.state === 'recover' && e.t === 0) e.state = 'move';
  }

  /** Throws fire where people stand and laughs about it. */
  private thinkImp(e: Enemy, p: Player) {
    const s = ENEMIES.imp;
    if (e.state === 'move') {
      this.hover(e, p, 90, 140);
      if (e.cool === 0 && dist(e, p) < 210) { this.begin(e, 'wind', s.wind); e.dir = angleTo(e, p); }
    } else if (e.state === 'wind' && e.t === 0) {
      const count = e.size > 1 ? 4 : 1;
      for (let i = 0; i < count; i++) {
        const off = i ? 48 : 0;
        const a = (i / 3) * TAU;
        this.warnCircle(e, p.x + cos(a) * off, p.y + sin(a) * off, 25, 0.8, { boom: { damage: Math.round(s.damage * e.power), push: 120, field: 'fire' } });
      }
      this.rest(e, s.recover, s.cool);
    } else if (e.state === 'recover' && e.t === 0) e.state = 'move';
  }

  /** Clockwork: wound up, it runs straight ahead, turns by a quarter and runs again. */
  private thinkCog(e: Enemy, p: Player) {
    const s = ENEMIES.cog;
    const a = ATTACKS.cog;
    const toward = angleTo(e, p);
    const aim = (dir: number, time: number) => {
      e.dir = dir;
      this.begin(e, 'wind', time);
      this.zones.push({ owner: e.id, shape: 'line', x: e.x, y: e.y, r: a.width * e.size, angle: dir, len: a.speed * a.dash + 12, t: 0, dur: time + a.dash });
    };
    if (e.state === 'move') {
      this.hover(e, p, 70, 150);
      if (e.cool === 0 && dist(e, p) < a.trigger) { e.ax = a.times + (e.size > 1 ? 1 : 0); aim(toward, s.wind); }
    } else if (e.state === 'wind' && e.t === 0) {
      this.begin(e, 'leap', a.dash);
      this.events.push({ type: 'charge', x: e.x, y: e.y });
    } else if (e.state === 'leap') {
      e.x += cos(e.dir) * a.speed * STEP;
      e.y += sin(e.dir) * a.speed * STEP;
      for (const q of this.players) if (dist(q, e) < a.width * e.size + 3) this.hurtPlayer(q, s.damage * e.power, { x: e.x - cos(e.dir) * 9, y: e.y - sin(e.dir) * 9 }, 180);
      if (e.t > 0) return;
      // It only knows quarters of an hour, and takes the one that leads closer.
      const side = sin(toward - e.dir) >= 0 ? 1 : -1;
      if (--e.ax > 0) aim(e.dir + (side * Math.PI) / 2, s.wind * 0.72);
      else this.rest(e, s.recover, s.cool);
    } else if (e.state === 'recover' && e.t === 0) e.state = 'move';
  }

  /** A shop sign that is still lit. Its light falls in a cross and turns. */
  private thinkSign(e: Enemy, p: Player) {
    const s = ENEMIES.sign;
    const a = ATTACKS.sign;
    if (e.state === 'move') {
      this.hover(e, p, 70, 120);
      if (e.cool > 0 || dist(e, p) > 170) return;
      e.dir = angleTo(e, p);
      this.begin(e, 'wind', s.wind);
      const spin = this.random() < 0.5 ? a.turn : -a.turn;
      const arms = e.size > 1 ? 4 : 2;
      for (let i = 0; i < arms; i++) this.beams.push({ owner: e.id, x: e.x, y: e.y, angle: e.dir + 0.5 * Math.sign(-spin) + (i / arms) * TAU, spin, len: a.len, t: 0, warn: s.wind, dur: s.wind + 1.35, damage: Math.round(s.damage * e.power) });
    } else if (e.state === 'wind' && e.t === 0) this.rest(e, s.recover, s.cool);
    else if (e.state === 'recover' && e.t === 0) e.state = 'move';
  }

  /** Glides past and leaves stars behind that come down a moment later. */
  private thinkRay(e: Enemy, p: Player) {
    const s = ENEMIES.ray;
    const a = ATTACKS.ray;
    if (e.state === 'move') {
      this.hover(e, p, 110, 170);
      if (e.cool > 0 || dist(e, p) > a.trigger) return;
      // Not at the player but right past.
      e.dir = angleTo(e, p) + 0.22 * e.strafe;
      this.begin(e, 'wind', s.wind);
    } else if (e.state === 'wind' && e.t === 0) {
      this.begin(e, 'leap', a.glide);
      this.events.push({ type: 'charge', x: e.x, y: e.y });
    } else if (e.state === 'leap') {
      e.x += cos(e.dir) * a.speed * STEP;
      e.y += sin(e.dir) * a.speed * STEP;
      if (Math.floor(e.t / a.every) !== Math.floor((e.t + STEP) / a.every)) this.warnCircle(e, e.x, e.y, a.radius * e.size, a.wait, { boom: { damage: Math.round(s.damage * e.power), push: 130 } });
      if (e.t > 0) return;
      e.strafe = this.random() < 0.5 ? 1 : -1;
      this.rest(e, s.recover, s.cool);
    } else if (e.state === 'recover' && e.t === 0) e.state = 'move';
  }

  /** Closes its eye, opens it somewhere closer, and sends out a wave. */
  private thinkGaze(e: Enemy, p: Player) {
    const s = ENEMIES.gaze;
    if (e.state === 'move') {
      this.walk(e, angleTo(e, p), dist(e, p) > 60 ? 1 : 0.2);
      if (e.cool > 0 || dist(e, p) > 200) return;
      this.events.push({ type: 'charge', x: e.x, y: e.y });
      const a = this.random() * TAU;
      e.x = e.px = p.x + cos(a) * 66;
      e.y = e.py = p.y + sin(a) * 66;
      this.begin(e, 'wind', s.wind);
      e.dir = angleTo(e, p);
      this.warnCircle(e, e.x, e.y, 28 * e.size, s.wind, { boom: { damage: Math.round(s.damage * e.power * 1.2), push: 180 } });
    } else if (e.state === 'wind' && e.t === 0) {
      this.addRing(e, e.x, e.y, 130 * e.size, s.damage * e.power, 140);
      this.rest(e, s.recover, s.cool);
    } else if (e.state === 'recover' && e.t === 0) e.state = 'move';
  }

  rest(e: Enemy, time: number, cool: number) {
    this.begin(e, 'recover', time);
    e.cool = time + cool * (0.8 + this.random() * 0.5) * HARD[this.hard].cool * tempo(e.level) * (e.furious || e.traits.includes('swift') ? 0.65 : 1);
  }

  // ---- attacks along the ground ----

  /** Sends out a wave with openings in it. The first opening can be aimed. */
  addRing(e: Enemy, x: number, y: number, max: number, damage: number, speed: number = WAVE.speed, wait: number = WAVE.wait, turn = this.random() * TAU) {
    this.rings.push({ id: this.nextId++, owner: e.id, x, y, r: speed < 0 ? max : 6, speed, max: speed < 0 ? max + 1 : max, damage: Math.round(damage), hits: [], wait, gaps: WAVE.gaps, turn, half: WAVE.half });
  }

  addField(e: Enemy, kind: FieldKind, x: number, y: number, r: number, dur: number, damage: number) {
    this.fields.push({ id: this.nextId++, owner: e.id, kind, x, y, r, t: 0, dur, damage: Math.round(damage) });
  }

  private stepGround() {
    for (const o of this.rings) {
      if (o.wait > 0) {
        o.wait = tick(o.wait);
        if (o.wait === 0) this.events.push({ type: 'ring', x: o.x, y: o.y });
        continue;
      }
      o.r += o.speed * STEP;
      // One that closes in ends in the middle.
      if (o.speed < 0 && o.r < 9) { o.r = o.max; continue; }
      for (const p of this.players) {
        if (o.hits.includes(p.id) || Math.abs(dist(p, o) - o.r) > 5) continue;
        // Whoever jumps, rolls or stands in an opening is done with this wave.
        const over = p.air > 0 || p.dodge > 0;
        if (over || inGap(o, angleTo(o, p), 0.05)) {
          if (over && p.active) this.evaded(p);
          o.hits.push(p.id);
        } else if (this.hurtPlayer(p, o.damage, o, 110, true)) o.hits.push(p.id);
      }
    }
    for (const o of this.beams) {
      o.t += STEP;
      if (o.t < o.warn) continue;
      o.angle += o.spin * STEP;
      const reach = this.beamReach(o);
      for (const p of this.players) {
        const gap = dist(p, o);
        if (gap > reach || cos(angleTo(o, p) - o.angle) < 0 || Math.abs(sin(angleTo(o, p) - o.angle)) * gap > 6) continue;
        this.hurtPlayer(p, o.damage, o, 90, true);
      }
    }
    for (const o of this.fields) {
      o.t += STEP;
      if (o.t < 0.35) continue;
      for (const p of this.players) if (dist(p, o) < o.r) this.hurtPlayer(p, o.damage, o, 0, true);
    }
  }

  private stepZones() {
    for (const z of this.zones) {
      z.t += STEP;
      const mark = z.follow === undefined ? null : this.players[z.follow];
      if (mark?.active && !mark.downed && z.dur - z.t > 0.42) { z.x = mark.x; z.y = mark.y; }
      for (const s of z.safe ?? []) {
        const with_ = s.follow === undefined ? null : this.players[s.follow];
        if (with_?.active && !with_.downed && z.dur - z.t > 0.35) { s.x = with_.x; s.y = with_.y; }
      }
      if (!z.boom || z.t < z.dur) continue;
      const owner = this.enemies.find((e) => e.id === z.owner);
      if (!owner && z.owner >= 0) continue;
      if (z.shape === 'all') {
        this.events.push({ type: 'slam', x: z.x, y: z.y, r: z.r });
        for (const p of this.players) {
          if (!p.active || z.safe?.some((s) => dist(s, p) < s.r + 3) || (z.cover && this.blockBetween(z, p))) continue;
          this.hurtPlayer(p, z.boom.damage, z, z.boom.push);
        }
        if (z.cover) for (const b of this.blocks) if (b.max) this.chip(b);
        continue;
      }
      if (z.shape === 'circle') {
        this.events.push({ type: z.r > 40 ? 'slam' : 'burst', x: z.x, y: z.y, r: z.r });
        this.strikeCircle(z.x, z.y, z.r, z.boom.damage, z.boom.push);
        this.smash(z.x, z.y, z.r);
        if (z.block) this.addBlock(z.block.kind, z.x, z.y, z.block.r, z.block.hits, z.block.dur);
        if (z.boom.field && owner) this.addField(owner, z.boom.field, z.x, z.y, z.r * 0.85, z.boom.field === 'fire' ? 4 : 5.5, z.boom.damage * 0.45);
        continue;
      }
      const cx = cos(z.angle), sx = sin(z.angle);
      for (const p of this.players) {
        const along = (p.x - z.x) * cx + (p.y - z.y) * sx;
        const side = Math.abs((p.y - z.y) * cx - (p.x - z.x) * sx);
        if (along > 0 && along < z.len && side < z.r + 2) this.hurtPlayer(p, z.boom.damage, { x: z.x + cx * along, y: z.y + sx * along }, z.boom.push);
      }
      for (let d = 30; d < z.len; d += 60) this.events.push({ type: 'burst', x: z.x + cx * d, y: z.y + sx * d, r: z.r });
      if (z.boom.field && owner) for (let d = 40; d < z.len; d += 95) this.addField(owner, z.boom.field, z.x + cx * d, z.y + sx * d, 17, 3, z.boom.damage * 0.45);
    }
  }

  warnCircle(e: Enemy, x: number, y: number, r: number, dur: number, extra: Partial<Zone> = {}) {
    this.zones.push({ owner: e.id, shape: 'circle', x, y, r, angle: 0, len: 0, t: 0, dur, ...extra });
  }

  strikeCircle(x: number, y: number, r: number, damage: number, push: number) {
    for (const p of this.players) {
      // Only the feet count: standing at the edge of the red circle is safe.
      if (dist(p, { x, y }) < r + 2) this.hurtPlayer(p, Math.round(damage), { x, y }, push);
    }
  }

  private separateEnemies() {
    for (let i = 0; i < this.enemies.length; i++) {
      const a = this.enemies[i];
      if (a.stand !== undefined) continue;
      for (let j = i + 1; j < this.enemies.length; j++) {
        const b = this.enemies[j];
        if (b.stand !== undefined || Math.abs(a.x - b.x) > 110 || Math.abs(a.y - b.y) > 110) continue;
        if (a.state === 'leap' || b.state === 'leap' || a.hidden || b.hidden || a.z > 0 || b.z > 0) continue;
        const need = this.radius(a) + this.radius(b);
        const gap = dist(a, b);
        if (gap >= need) continue;
        const dir = gap > 0.01 ? angleTo(a, b) : a.id;
        const move = (need - gap) * 0.25;
        // Bosses do the pushing.
        const [ka, kb] = a.boss && !b.boss ? [0, 2] : b.boss && !a.boss ? [2, 0] : [1, 1];
        a.x -= cos(dir) * move * ka;
        a.y -= sin(dir) * move * ka;
        b.x += cos(dir) * move * kb;
        b.y += sin(dir) * move * kb;
      }
    }
  }

  // ---- shots and pickups ----

  addShot(owner: 0 | 1 | -1, x: number, y: number, dir: number, speed: number, damage: number, pierce: number, extra: Partial<Shot> = {}) {
    const sx = x + cos(dir) * 10;
    const sy = y + sin(dir) * 10;
    this.shots.push({
      id: this.nextId++, owner, x: sx, y: sy, px: sx, py: sy,
      vx: cos(dir) * speed, vy: sin(dir) * speed, damage, life: 1.8, pierce, hits: [], ...extra,
    });
    this.events.push({ type: 'shoot', x: sx, y: sy, enemy: owner === -1, kind: extra.kind });
  }

  /** Turns a shot towards the enemy closest to its path. */
  private bend(s: Shot) {
    const speed = hypot(s.vx, s.vy);
    const dir = atan2(s.vy, s.vx);
    const wide = s.home! > 5 ? 2.2 : 0.7;
    let best = 0;
    let score = 170;
    for (const e of this.enemies) {
      if (this.untouchable(e) || s.hits.includes(e.id)) continue;
      const gap = dist(s, e);
      if (gap > 170) continue;
      const turn = angleTo(s, e) - dir;
      const off = atan2(sin(turn), cos(turn));
      if (Math.abs(off) > wide || gap * (1 + Math.abs(off)) >= score || !this.sees(s, e)) continue;
      score = gap * (1 + Math.abs(off));
      best = off;
    }
    const to = dir + clamp(best, -s.home! * STEP, s.home! * STEP);
    s.vx = cos(to) * speed;
    s.vy = sin(to) * speed;
  }

  /** Shots of bosses that curve, follow somebody, or come back. */
  private steer(s: Shot) {
    let dir = atan2(s.vy, s.vx);
    let speed = hypot(s.vx, s.vy);
    if (s.turn) dir += s.turn * STEP;
    if (s.seek) {
      const near = this.players.filter((p) => p.active && !p.downed).sort((a, b) => dist(a, s) - dist(b, s))[0];
      if (near) {
        const off = angleTo(s, near) - dir;
        dir += clamp(atan2(sin(off), cos(off)), -s.seek * STEP, s.seek * STEP);
      }
    }
    if (s.back) {
      speed -= s.back * STEP;
      // Turned round: from now on it gains speed on the way home.
      if (speed <= 0) { dir += Math.PI; speed = 1; s.back = -Math.abs(s.back); }
    }
    s.vx = cos(dir) * speed;
    s.vy = sin(dir) * speed;
  }

  private stepShots() {
    bendShots(this);
    // Shots that split add new ones while this runs, so it walks over a copy.
    for (const s of [...this.shots]) {
      this.acting = s.owner;
      if (s.home && s.owner !== -1) this.bend(s);
      if (s.turn || s.seek || s.back) this.steer(s);
      s.x += s.vx * STEP;
      s.y += s.vy * STEP;
      s.life -= STEP;
      if (s.bounce) {
        const f = this.field;
        const far = dist(s, f);
        const [nx, ny] = [(s.x - f.x) / far, (s.y - f.y) / far];
        const out = s.vx * nx + s.vy * ny;
        if (far > f.r - 5 && out > 0) { s.vx -= 2 * out * nx; s.vy -= 2 * out * ny; s.bounce--; }
      }
      if (s.x < 8 || s.y < 8 || s.x > this.map.w - 8 || s.y > this.map.h - 8) s.life = 0;
      const wall = this.map.near(s.x, s.y).find((o) => !hollow(o) && !this.gone.has(o) && dist(o, s) < o.r - 2);
      if (wall) {
        s.life = 0;
        if (wall.kind === 'prop' && s.owner !== -1) this.smash(s.x, s.y, 8, s.owner);
      }
      const block = this.blocks.length ? this.blocks.find((b) => dist(b, s) < b.r + 1) : undefined;
      if (block && !(s.owner !== -1 && s.pierce > 20)) {
        s.life = 0;
        if (s.owner !== -1 && !s.burst && block.max && block.cool === 0) this.chip(block);
      }
      if (s.life <= 0) {
        this.explode(s);
        continue;
      }
      if (s.owner === -1) {
        for (const p of this.players) {
          if (dist(p, s) < PLAYER.radius + 3 && this.hurtPlayer(p, s.damage, { x: s.px, y: s.py }, 90)) {
            s.life = 0;
            break;
          }
        }
        continue;
      }
      if (Math.floor(s.life * 60) % 4 === 0) {
        this.graze(s.x, s.y, s.owner);
        const el = s.element ?? (s.burn ? 'fire' : undefined);
        if (el) this.soil(s.x, s.y, 12, el, s.owner);
      }
      for (const e of [...this.enemies]) {
        if (this.untouchable(e) || s.hits.includes(e.id)) continue;
        if (dist(e, s) > this.radius(e) + 5 + (s.r ?? 0)) continue;
        if (isWild(e.kind) && caught(this, e, s)) { s.life = 0; s.burst = undefined; break; }
        s.hits.push(e.id);
        if (s.burst) {
          s.life = 0;
          this.explode(s);
          break;
        }
        const by = this.players[s.owner];
        const dir = atan2(s.vy, s.vx);
        this.strike(e, by, s.damage, { school: s.school ?? 'ranged', heavy: !!s.heavy, dir, skill: s.skill, element: s.element ?? (s.burn ? 'fire' : undefined) });
        if (s.element === 'ice' && e.hp > 0) this.chill(e, 1);
        if (s.toxic && e.hp > 0) { e.poison = POISON.time; e.poisonBy = by.id; }
        if (s.chain) this.arc(s, e, by);
        if (s.split) for (const turn of [-0.6, 0.6]) this.addShot(s.owner, s.x, s.y, dir + turn, 330, s.damage * 0.35, 0, { kind: 'arrow', life: 0.3, school: 'ranged', hits: [e.id], skill: true });
        if (s.pierce-- <= 0) { s.life = 0; break; }
      }
    }
    this.acting = -1;
    this.shots = this.shots.filter((s) => s.life > 0);
  }

  /** Lightning jumps from one enemy to the next. */
  private arc(s: Shot, from: Enemy, by: Player) {
    const points: Point[] = [{ x: from.x, y: from.y - 6 }];
    const done = new Set([from.id]);
    let at: Enemy = from;
    for (let i = 0; i < s.chain!; i++) {
      const next = this.nearestFoe(at, 95, (e) => !done.has(e.id));
      if (!next) break;
      done.add(next.id);
      points.push({ x: next.x, y: next.y - 6 });
      this.strike(next, by, s.damage * 0.6, { school: 'magic', dir: angleTo(at, next), skill: true, element: 'storm' });
      at = next;
    }
    if (points.length > 1) this.events.push({ type: 'zap', points });
  }

  /** Fire bolts burst where they stop. */
  private explode(s: Shot) {
    if (!s.burst || s.owner === -1) return;
    const by = this.players[s.owner];
    this.events.push({ type: 'burst', x: s.x, y: s.y, r: s.burst });
    this.smash(s.x, s.y, s.burst, s.owner);
    const el = s.element ?? (s.burn ? 'fire' : undefined);
    if (el) this.soil(s.x, s.y, s.burst, el, s.owner);
    for (const e of [...this.enemies]) {
      if (this.untouchable(e) || dist(e, s) > s.burst + this.radius(e)) continue;
      if (s.burn) this.ignite(e, by);
      this.strike(e, by, s.damage, { school: s.school ?? 'magic', heavy: !!s.heavy, dir: angleTo(s, e), skill: s.skill, element: s.element ?? (s.burn ? 'fire' : undefined) });
    }
  }

  private stepPickups() {
    for (const h of this.pickups) {
      h.life -= STEP;
      h.x += h.vx * STEP;
      h.y += h.vy * STEP;
      h.vx *= 0.9;
      h.vy *= 0.9;
      const wants = (p: Player) => p.active && !p.downed
        && (h.kind === 'heart' ? p.hp < this.maxHp(p) - 0.5 : h.kind === 'mana' ? p.mana < this.maxMana(p) - 0.5 : true);
      let taker: Player | null = null;
      for (const p of this.players) if (wants(p) && dist(p, h) < PICKUP.magnet && (!taker || dist(p, h) < dist(taker, h))) taker = p;
      if (!taker || h.life <= 0 || h.life > PICKUP.life - 0.35) continue;
      if (dist(taker, h) > 14) {
        const dir = angleTo(h, taker);
        h.x += cos(dir) * 190 * STEP;
        h.y += sin(dir) * 190 * STEP;
        continue;
      }
      h.life = 0;
      if (h.kind === 'heart') this.heal(taker, PICKUP.heal + this.maxHp(taker) * PICKUP.share);
      else if (h.kind === 'mana') {
        taker.mana = Math.min(this.maxMana(taker), taker.mana + PICKUP.mana);
        this.events.push({ type: 'mana', x: h.x, y: h.y, amount: PICKUP.mana });
      } else if (h.kind === 'food') {
        for (const p of this.players) if (p.active) p.hero.food[h.food!] = Math.min(9999, (p.hero.food[h.food!] ?? 0) + 1);
        this.events.push({ type: 'food', x: h.x, y: h.y, food: h.food! });
      } else {
        // Shared: whoever picks it up, both get it.
        const amount = (p: Player) => 1 + Math.floor(p.level / 5);
        for (const p of this.players) if (p.active) p.hero.essence += amount(p);
        this.events.push({ type: 'essence', x: h.x, y: h.y, amount: amount(taker) });
      }
    }
    this.pickups = this.pickups.filter((h) => h.life > 0);
  }

  // ---- arena ----

  /** How far the last thing was pushed out of an obstacle. */
  private pushed = 0;

  /** Keeps something inside the map and out of obstacles. Flying things pass over water and chasms. */
  contain(o: { x: number; y: number }, r: number, flying = false) {
    this.pushed = 0;
    this.pushOut(o, r, flying);
    o.x = clamp(o.x, this.map.margin, this.map.w - this.map.margin);
    o.y = clamp(o.y, this.map.margin, this.map.h - this.map.margin);
  }

  private pushOut(o: { x: number; y: number }, r: number, flying: boolean) {
    // Bosses walk through what they have brought.
    if (this.blocks.length && !(o as Partial<Enemy>).boss) {
      for (const b of this.blocks) {
        const gap = dist(o, b);
        if (gap >= b.r + r) continue;
        const dir = gap > 0.01 ? angleTo(b, o) : 0;
        o.x = b.x + cos(dir) * (b.r + r);
        o.y = b.y + sin(dir) * (b.r + r);
        this.pushed += b.r + r - gap;
      }
    }
    for (const rock of this.map.near(o.x, o.y)) {
      const gap = dist(o, rock);
      const need = rock.r + r;
      if (gap >= need || (flying && hollow(rock)) || (this.gone.size && this.gone.has(rock)) || (this.iced.size && this.iced.has(rock))) continue;
      const dir = gap > 0.01 ? angleTo(rock, o) : 0;
      o.x = rock.x + cos(dir) * need;
      o.y = rock.y + sin(dir) * need;
      this.pushed += need - gap;
    }
  }
}
