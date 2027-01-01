// Draws the world. It reads the simulation and its events but never changes the rules.
import { SUITS } from '../data/suits';
import Phaser from 'phaser';
import { bodyOf, BOSSES, TRIO } from '../data/bosses';
import { DAY, RING } from '../data/land';
import { RARITY_COLOURS } from '../data/gear';
import { FLOWER, WHIRL } from '../data/skills';
import { KICK, WEAPONS, type Move } from '../data/weapons';
import { INFUSIONS } from '../data/ults';
import { infusions } from '../sim/ults';
import { isArt } from '../sim/ways';
import { ATTACKS, ENEMIES, LEASH, PLAYER, SPAWN_TIME, STEP } from '../data/tuning';
import { BIOMES, type Biome, type Decor } from '../sim/map';
import { hash } from '../sim/noise';
import { OpenWorld } from '../sim/openworld';
import type { BlockKind, Command, CoreSkill, Enemy, EnemyKind, GameEvent, Player, } from '../sim/types';
import type { Style } from '../sim/shape';
import type { World } from '../sim/world';
import { MOUNTS, PARTY, SKINS, TITLES, type MountId } from '../data/joy';
import { bossArt, bridgeArt, createArt, FINE, foeArt, foeJobs, helperArt, heroArt, itemArt, landArt, legArt, mountArt, weaponArt } from './art';
import { bossFoot } from './bosses';
import { FOE_FOOT, type Pose } from './foes';
import { WILD_DUST } from './wilds';
import { isWild } from '../data/wilds';
import { odd, unreal } from '../sim/wilds';
import { aspectsOf } from '../sim/teams';
import { Fx } from './fx';
import { blend, ink } from './layer';
import { CHUNK, DENSITY, OVERVIEW, paintOverview, SOIL } from './ground';
import { GRIP, HERO_SIZE, lookOf, WALK } from './people';
import { rankOf, RIDE_SIZE, SEAT, STRIDE } from './rides';
import { FOODS, SADDLE } from '../data/stable';
import { GEMS, KEEPSAKES } from '../data/spoils';
import { mountLevel, moveCool } from '../sim/mounts';
import { Stage } from './stage';
import { Calls, Sights } from './sights';
import { LivelyView } from './lively';
import { settings } from '../ui/settings';

export const PLAYER_COLOURS = [0xffb04a, 0x4fd6c4] as const;
const DANGER = 0xff3b4e;
/** Draw order for things that lie flat, below everything sorted by height. */
const FLOOR = -10000;
const SKY = 100000;
/** Painted ground kept in memory, in pieces. */
const KEEP = 150;
/** World units shown when both players stand close together. */
const VIEW = { w: 720, h: 405 };
/** The same on a phone. */
const POCKET = { w: 610, h: 290 };
/** Small screens in a boss fight: how far the camera steps back, at most, and the room kept around the two. */
const DUEL_VIEW = { back: 0.94, least: 0.72, x: 190, y: 210 };

/** Swing colours by rarity. */
const RARITY = RARITY_COLOURS.map((c) => parseInt(c.slice(1), 16));
const WEAPON_GLOW = [0xffe6b0, 0x8fd4ff, 0xc99aff, 0xffc14a, 0xff7a62];
const SKILL_GLOW: Record<CoreSkill, number> = {
  stance: 0xffe0a0, turret: 0xb0e07a, slow: 0xb0a0ff, taunt: 0xff8a6a, recall: 0xc8a0ff,
  whirl: 0xff8a5c, leap: 0xffa07a, cry: 0xff6a5a, volley: 0x9be07a, snare: 0x8fdc6c, rain: 0x7fc8ff, fireball: 0xff8a30, nova: 0x9adcf4, chain: 0xffe86a, blink: 0xb08af0,
  meteor: 0xff7a30, shield: 0x8ad0ff, stone: 0xb8b0a8, quake: 0xcbb79a, flower: 0x9be07a, wind: 0xc8f4ff, treant: 0x86cc5a,
};
/** The light at the tip of each staff, and what trails behind its shots. */
const CAST = { arrow: 0xf6ead2, orb: 0xff9a40, ice: 0xa8e8ff, spark: 0xffe86a, spirit: 0xa8f0c0, seed: 0xa6e06a, star: 0xc8a8ff, wave: 0xfff2c4, drop: 0x7ad0ff, gust: 0xb8f4dc } as const;
const SPLASH = { heart: 0xff8a9a, mana: 0x7ab8ff, essence: 0xd8a0ff, food: 0xffd07a };
const FLOATS = new Set<EnemyKind>(['wisp', 'prism', 'moth', 'gaze', 'bat', 'sign', 'ray', 'puffer', 'glass', 'hole', 'saucer']);

export interface SceneHooks {
  /** Called once per frame before the simulation runs. */
  frame(delta: number): { cmds: [Command, Command]; paused: boolean; consumed(): void; /** Takes the steps itself and says where between two of them the picture is. */ run?: () => number };
  event(e: GameEvent): void;
  afterFrame(): void;
}

interface Particle { img: Phaser.GameObjects.Image; vx: number; vy: number; life: number; max: number; drag: number; fall: number }
interface PlayerView {
  body: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Image;
  weapon: Phaser.GameObjects.Image; off: Phaser.GameObjects.Image; third: Phaser.GameObjects.Image; fourth: Phaser.GameObjects.Image; leg: Phaser.GameObjects.Image; flash: number; squash: number;
  mount: Phaser.GameObjects.Image; title: Phaser.GameObjects.Text;
}
interface EnemyView { body: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Image; flash: number; awake: boolean; biome: Biome; ice?: Phaser.GameObjects.Image; /** The body a boss is seen in, and the seconds left of a change. */ form?: number; morph?: number; tag?: Tag; flat?: number; /** Colour of the boss a helper belongs to. */ helper?: number }
/** What stands above a monster: its level, its health in numbers and what it can do. */
interface Tag { lv: Phaser.GameObjects.BitmapText; hp: Phaser.GameObjects.BitmapText; icons: Phaser.GameObjects.Image[]; hot: number }
interface Tuft { img: Phaser.GameObjects.Image; phase: number; bend: number }
/** One square piece of land and everything standing on it. */
interface Chunk { x: number; y: number; ground: Phaser.GameObjects.Image | null; images: Phaser.GameObjects.Image[]; trees: Phaser.GameObjects.Image[]; tufts: Tuft[] }

/** Colour of the light through the day: time of day from 0 to 1, then red, green, blue. */
const LIGHT: [number, number, number, number][] = [
  [0, 1, 0.86, 0.82], [0.08, 1, 1, 1], [0.52, 1, 1, 0.98], [0.62, 1, 0.76, 0.62], [0.7, 0.5, 0.5, 0.78], [0.9, 0.46, 0.52, 0.8], [1, 1, 0.86, 0.82],
];
const FOE_DUST: Record<EnemyKind, number> = {
  ...WILD_DUST,
  moss: 0x9ccc66, thorn: 0xe0688f, stump: 0xc79a6a, horn: 0x7ac0a0, wisp: 0xb8ffe0, sentry: 0xb8a890, shade: 0x8a5a78, mimic: 0xc8905a,
  crab: 0xff8a6a, prism: 0xffe08a, moth: 0xdfe4ff, imp: 0xff8a30, gaze: 0xd07ae8, cog: 0xffd078, sign: 0xff7ad0, ray: 0xa8b8ff, boss: 0xffe08a,
  mite: 0xb8c890, puff: 0xffb0c0, bat: 0x9a90c0, thief: 0xe6e4f4, nest: 0xc0a078, furnace: 0xff8a30, egg: 0xe8dcc8, totem: 0xb89a7a, arm: 0xc8a0d8,
};
/** Seconds of a boss changing its body, a little less than it stays safe. */
const CHANGE = 2.1;
/** Colour of the bits of an obstacle. */
const WALL_DUST: Record<BlockKind, number> = { rock: 0xb8a898, thorn: 0x9ab85a, bone: 0xefe0bc, anvil: 0x9a90a8, web: 0xf0e8f8, ice: 0xc8f0ff, moon: 0xdfe4ff, root: 0xa8845c, coral: 0xff9aa8 };
const PROP_DUST = { pot: 0xd88a5a, crate: 0xb8804c, crystal: 0x8fe8ff, bomb: 0xff8a30 };
/** Rocks take on the colour of their region. */
const ROCK_TINT: Partial<Record<Biome, number>> = {
  dune: 0xffcf98, oasis: 0xffe0b0, ruin: 0xf0d4a8, ash: 0x9a909c, ember: 0xb87a78, frost: 0xd4eaff, timber: 0xd8a878, tide: 0xdce8dc, coral: 0xffc0c0,
  lunar: 0xd8defc, gloam: 0xa8aef0, dark: 0x8a74a8, blight: 0xb880b8, clock: 0xf0c890, rust: 0xc89078, neon: 0x9a94c8, cotton: 0xffd8f0, comet: 0xc8d4ff, abyss: 0x9a88e0,
};
/** What drifts through the air of each kind of land: bubbles, sand, ash, stars. */
const AIR: Record<Style, { vx: number; vy: number; w: number; h: number; steady?: number; beams?: number; both?: boolean }> = {
  plains: { vx: 0, vy: 0, w: 1, h: 1 },
  rings: { vx: 6, vy: 10, w: 1, h: 1, beams: 0.75 },
  maze: { vx: 4, vy: -46, w: 1.8, h: 1.8, steady: 0.55, beams: 0.9 },
  city: { vx: 230, vy: 26, w: 9, h: 0.6, steady: 0.32, beams: 0.35 },
  islands: { vx: -14, vy: 5, w: 1.2, h: 1.2, beams: 0 },
  plates: { vx: -16, vy: 34, w: 1.4, h: 1.4, steady: 0.6, beams: 0, both: true },
  caves: { vx: 0, vy: 12, w: 1.2, h: 1.2, beams: 0 },
  gears: { vx: 5, vy: -14, w: 1.2, h: 1.2, steady: 0.4, beams: 0.6 },
  market: { vx: -70, vy: 430, w: 0.45, h: 6.5, steady: 0.3, beams: 0 },
  spiral: { vx: -46, vy: 24, w: 1.5, h: 1.2, beams: 0 },
};
const diamond = (x: number, y: number, r: number) => [new Phaser.Math.Vector2(x, y - r), new Phaser.Math.Vector2(x + r * 0.75, y), new Phaser.Math.Vector2(x, y + r), new Phaser.Math.Vector2(x - r * 0.75, y)];
const wrap = (v: number, from: number, span: number) => from + ((((v - from) % span) + span) % span);

export class GameScene extends Phaser.Scene {
  private world!: World;
  private hooks!: SceneHooks;
  private clock = 0;
  private freeze = 0;
  private shake = 0;
  private view = { x: 0, y: 0, zoom: 3 };
  /** The player this screen follows, when the other one has a screen of their own. */
  focus: 0 | 1 | null = null;
  private heroes: PlayerView[] = [];
  private foes = new Map<number, EnemyView>();
  private shots = new Map<number, Phaser.GameObjects.Image>();
  private hearts = new Map<number, Phaser.GameObjects.Image>();
  private blooms = new Map<number, Phaser.GameObjects.Image>();
  private loot = new Map<number, Phaser.GameObjects.Image>();
  fx!: Fx;
  private chunks = new Map<string, Chunk>();
  /** Two background painters, so new land appears without slowing the game down. */
  private painters: Worker[] = [];
  /** Pictures that can be drawn whenever a frame has time to spare. */
  private jobs: (() => void)[] = [];
  private asked = new Set<string>();
  private arrived: { land: number; cx: number; cy: number; size: number; data: ArrayBuffer }[] = [];
  /** What stands in each piece, sorted once at the start. */
  private standing = new Map<string, Decor[]>();
  private night!: Phaser.GameObjects.Rectangle;
  dark = 0;
  private lamps: Phaser.GameObjects.Image[] = [];
  private shrineLamps: Phaser.GameObjects.Image[] = [];
  private fireLamp: Phaser.GameObjects.Image | null = null;
  /** Everything that belongs to the current land and leaves with it. */
  private fixed: Phaser.GameObjects.Image[] = [];
  /** Buildings that turn see-through when somebody is behind them. */
  tall: Phaser.GameObjects.Image[] = [];
  private sights: Sights | null = null;
  private lively: LivelyView | null = null;
  private calls!: Calls;
  private beat = 0;
  private props: Phaser.GameObjects.Image[] = [];
  private traps: Phaser.GameObjects.Image[] = [];
  private springs: { img: Phaser.GameObjects.Image; t: number }[] = [];
  private plates: Phaser.GameObjects.Image[][] = [];
  private bars: Phaser.GameObjects.Image[][] = [];
  private gates: Phaser.GameObjects.Image[] = [];
  private altars: Phaser.GameObjects.Image[] = [];
  /** The merchant with a shadow and a lamp. They pack up and move now and then. */
  private merchant: Phaser.GameObjects.Image[] = [];
  private stage!: Stage;
  private fields = new Map<number, Phaser.GameObjects.Image>();
  /** Which land the scenery was last built for. */
  private built = '';
  private fires: Phaser.GameObjects.Image[] = [];
  private shrines: Phaser.GameObjects.Image[] = [];
  private chests: Phaser.GameObjects.Image[] = [];
  private roots: { img: Phaser.GameObjects.Image; blight: Phaser.GameObjects.Image }[] = [];
  private briars: Phaser.GameObjects.Image[] = [];
  private ringFrom = 0;
  private beams: Phaser.GameObjects.Image[] = [];
  private flies: { img: Phaser.GameObjects.Image; x: number; y: number; phase: number }[] = [];
  private particles: Particle[] = [];
  private spare: Phaser.GameObjects.Image[] = [];
  private numbers: { text: Phaser.GameObjects.Text; life: number }[] = [];
  floor!: Phaser.GameObjects.Graphics;
  over!: Phaser.GameObjects.Graphics;
  /** Paper of the speech bubbles, above everything. */
  talk!: Phaser.GameObjects.Graphics;

  constructor() {
    super('game');
  }

  init(data: { world: World; hooks: SceneHooks }) {
    this.world = data.world;
    this.hooks = data.hooks;
  }

  create() {
    createArt(this);
    for (const soft of ['glow', 'blight', 'shadow']) this.textures.get(soft).setFilter(Phaser.Textures.FilterMode.LINEAR);
    this.floor = this.add.graphics().setDepth(FLOOR + 1);
    this.over = this.add.graphics().setDepth(SKY);
    this.talk = this.add.graphics().setDepth(SKY + 2.9);
    this.fx = new Fx(this);
    this.stage = new Stage(this);
    this.calls = new Calls(this);
    this.buildScenery();
    this.view.x = this.world.players[0].x;
    this.view.y = this.world.players[0].y;
    for (let i = 0; i < 2; i++) {
      this.heroes.push({
        shadow: this.add.image(0, 0, 'shadow').setDepth(FLOOR + 2),
        body: this.add.image(0, 0, 'dot'),
        weapon: this.add.image(0, 0, 'dot').setScale(FINE),
        off: this.add.image(0, 0, 'dot').setScale(FINE),
        third: this.add.image(0, 0, 'dot').setScale(FINE).setVisible(false),
        fourth: this.add.image(0, 0, 'dot').setScale(FINE).setVisible(false),
        leg: this.add.image(0, 0, 'dot').setScale(FINE).setVisible(false),
        mount: this.add.image(0, 0, 'dot').setVisible(false),
        title: this.add.text(0, 0, '', { fontFamily: '"Microsoft JhengHei", "PingFang TC", "Noto Sans TC", sans-serif', fontSize: '10px', fontStyle: 'bold', stroke: '#1b1626', strokeThickness: 3, resolution: 6 }).setOrigin(0.5).setDepth(SKY + 0.6).setScale(0.78),
        flash: 0, squash: 0,
      });
    }
  }

  private get open(): OpenWorld | null {
    return this.world instanceof OpenWorld ? this.world : null;
  }

  private get landIndex() { return this.open?.landIndex ?? -1; }

  private buildScenery() {
    for (let i = 0; i < 2; i++) {
      const painter = new Worker(new URL('./ground.worker.ts', import.meta.url), { type: 'module' });
      painter.onmessage = (e) => { if (e.data.land === this.landIndex) this.arrived.push(e.data); };
      this.painters.push(painter);
    }
    for (let i = 0; i < 7; i++) {
      this.beams.push(this.add.image(0, 0, 'beam').setOrigin(0.5, 0).setAngle(24)
        .setScale(0.9 + hash(i, 1, 3) * 0.8, 1.25).setBlendMode(Phaser.BlendModes.ADD).setDepth(SKY - 10));
    }
    for (let i = 0; i < 64; i++) {
      const img = this.add.image(0, 0, 'dot').setBlendMode(Phaser.BlendModes.ADD).setDepth(SKY - 5);
      this.flies.push({ img, x: hash(i, 2, 3) * 1200, y: hash(i, 3, 3) * 700, phase: hash(i, 4, 3) * 9 });
    }
    this.night = this.add.rectangle(0, 0, 10, 10, 0xffffff).setBlendMode(Phaser.BlendModes.MULTIPLY).setDepth(SKY - 30);
    for (let i = 0; i < 2; i++) this.lamps.push(this.lamp(2.4));
    this.buildLand();
    this.built = this.place;
  }

  /** Changes whenever the land has to be drawn anew: another land, another playthrough or another journey. */
  private get place() { return `${this.landIndex}|${this.open?.cycle}|${this.open?.journey}`; }

  /** Lets go of the old land and sets up the one the players are in now. */
  private buildLand() {
    for (const c of this.chunks.values()) { c.images.forEach((img) => img.destroy()); c.ground?.destroy(); }
    this.chunks.clear();
    this.asked.clear();
    this.arrived = [];
    this.standing.clear();
    for (const img of this.fixed) img.destroy();
    this.fixed = [];
    this.shrines = []; this.shrineLamps = []; this.chests = []; this.roots = []; this.fires = []; this.props = []; this.traps = []; this.springs = [];
    this.plates = []; this.bars = []; this.gates = []; this.altars = []; this.tall = []; this.merchant = []; this.fireLamp = null; this.sights = null;
    this.lively?.leave(); this.lively = null;
    for (const key of this.textures.getTextureKeys()) if (key.startsWith('land') || key === 'overview') this.textures.remove(key);

    const { map } = this.world;
    landArt(this, this.open ? (Object.keys(this.open.plan.biomes) as Biome[]) : BIOMES.slice(0, 5));
    this.jobs = foeJobs(this, this.landIndex);
    for (const p of this.painters) p.postMessage({ land: this.landIndex });
    for (const d of map.decor) {
      const key = `${Math.floor(d.x / CHUNK)},${Math.floor(d.y / CHUNK)}`;
      const list = this.standing.get(key);
      if (list) list.push(d);
      else this.standing.set(key, [d]);
    }
    // A blurred picture of the whole land shows until the real ground is painted.
    this.textures.addCanvas('overview', paintOverview(map))!.setFilter(Phaser.Textures.FilterMode.LINEAR);
    this.fixed.push(this.add.image(0, 0, 'overview').setOrigin(0).setScale(OVERVIEW).setDepth(FLOOR - 1));
    for (const f of this.flies) f.img.setTint(this.open?.plan.motes ?? 0xffe9a3);
    if (this.open) this.buildPlaces(this.open);
  }

  private lamp(scale: number, x = 0, y = 0, colour = 0xffffff) {
    return this.add.image(x, y, 'glow').setScale(scale).setBlendMode(Phaser.BlendModes.ADD).setDepth(SKY - 25).setAlpha(0).setTint(colour);
  }

  stand(x: number, y: number, key: string, shadow: number) {
    const img = this.add.image(x, y, key).setOrigin(0.5, 0.94).setScale(FINE).setDepth(y);
    this.fixed.push(this.add.image(x, y, 'shadow').setDepth(FLOOR + 2).setScale(shadow), img);
    return img;
  }

  /** Something that lies on the ground. */
  lay(x: number, y: number, key: string) {
    const img = this.add.image(x, y, key).setScale(FINE).setDepth(FLOOR + 1.5);
    this.fixed.push(img);
    return img;
  }

  /** A lamp that belongs to this land. */
  lit(scale: number, x: number, y: number, colour?: number) {
    const lamp = this.lamp(scale, x, y, colour);
    this.fixed.push(lamp);
    return lamp;
  }

  private buildPlaces(w: OpenWorld) {
    const { plan, land } = w;
    const lit = this.lit.bind(this);
    this.sights = new Sights(this, w);
    this.lively = new LivelyView(this, w);
    land.shrines.forEach((s) => {
      this.shrines.push(this.stand(s.x, s.y, 'shrine0', 1.1));
      this.shrineLamps.push(lit(2.2, s.x, s.y - 12));
    });
    const stony = ['desert', 'fire', 'dark', 'moon'].includes(plan.id);
    for (const b of land.bridges) this.lay(b.x, b.y, bridgeArt(this, b.len, stony)).setRotation(b.angle).setDepth(FLOOR + 0.5);
    this.gates = plan.gates.map((g) => { lit(2.6, g.x, g.y - 34, 0xb0a0ff).setAlpha(0.35); return this.stand(g.x, g.y, 'portal0', 1.8); });
    this.altars = plan.altars.map((a) => this.stand(a.x, a.y, 'altar0', 1.5));
    for (const s of plan.stones) this.stand(s.x, s.y, 'tablet', 0.7);
    this.stand(plan.merchant.x, plan.merchant.y, 'board', 0.9);
    this.merchant = [this.stand(w.shop.x, w.shop.y, 'merchant0', 1.1), this.fixed[this.fixed.length - 2], lit(2.6, w.shop.x + 2, w.shop.y - 38, 0xffc070).setAlpha(0.5)];
    this.traps = land.traps.map((t) => this.lay(t.x, t.y - 4, 'trap-rest'));
    this.springs = land.springs.map((s) => ({ img: this.stand(s.x, s.y + 3, 'spring0', 0.8), t: 0 }));
    this.props = land.props.map((p, i) => this.stand(p.x, p.y + 5, `prop-${p.kind}${i % 2}`, 0.55));
    this.plates = land.vaults.map((v) => v.plates.map((p) => this.lay(p.x, p.y, 'plate0')));
    this.bars = land.vaults.map((v) => v.gate.map((o) => this.stand(o.x, o.y + 7, 'bars', 0.8)));
    const [camp] = land.shrines;
    for (const [dx, dy] of [[-92, 6], [88, -18], [-58, -58]]) this.stand(camp.x + dx, camp.y + dy, 'tent', 1.3);
    this.fires.push(this.stand(camp.x + 46, camp.y + 44, 'fire0', 0.7));
    this.fireLamp = lit(4, camp.x + 46, camp.y + 38);
    w.land.chests.forEach((c) => this.chests.push(this.stand(c.x, c.y, 'chest0', 0.65)));
    plan.sites.forEach((s) => {
      const blight = this.add.image(s.x, s.y, 'blight').setDepth(FLOOR + 1).setScale(2.6);
      const img = this.add.image(s.x, s.y, 'root').setScale(FINE).setOrigin(0.5, 0.76).setDepth(s.y + 8);
      this.fixed.push(blight, img);
      this.roots.push({ img, blight });
    });
  }

  /** Keeps the land around the camera built and lets go of the rest. */
  private moveChunks() {
    const { map } = this.world;
    const cam = this.cameras.main;
    const halfW = cam.width / this.view.zoom / 2;
    const halfH = cam.height / this.view.zoom / 2;
    const { x, y } = this.look();
    this.hangGround();
    let spare = 1;
    const reach = 150;
    for (let cy = Math.floor((y - halfH - reach) / CHUNK); cy <= Math.floor((y + halfH + reach) / CHUNK); cy++) {
      for (let cx = Math.floor((x - halfW - reach) / CHUNK); cx <= Math.floor((x + halfW + reach) / CHUNK); cx++) {
        if (cx * CHUNK > map.w + map.pad || cy * CHUNK > map.h + map.pad || (cx + 1) * CHUNK < -map.pad || (cy + 1) * CHUNK < -map.pad) continue;
        if (this.chunks.has(`${cx},${cy}`)) continue;
        // Trees reach up to 90 above their foot, so the row below counts as visible early.
        const seen = cx * CHUNK < x + halfW + 40 && (cx + 1) * CHUNK > x - halfW - 40 && cy * CHUNK < y + halfH + 90 && (cy + 1) * CHUNK > y - halfH - 10;
        if (seen || spare-- > 0) this.buildChunk(cx, cy);
      }
    }
    for (const [key, c] of this.chunks) {
      if (Math.abs((c.x + 0.5) * CHUNK - x) < halfW + CHUNK * 1.2 && Math.abs((c.y + 0.5) * CHUNK - y) < halfH + CHUNK * 1.2) continue;
      c.images.forEach((img) => img.destroy());
      c.ground?.destroy();
      this.chunks.delete(key);
    }
    this.askGround(x, y);
  }

  /** Sends the nearest unpainted pieces to the painters. */
  private askGround(x: number, y: number) {
    if (this.asked.size >= 8) return;
    const missing = [...this.chunks.values()].filter((c) => !c.ground && !this.asked.has(`${c.x},${c.y}`));
    const away = (c: Chunk) => Math.hypot((c.x + 0.5) * CHUNK - x, (c.y + 0.5) * CHUNK - y);
    missing.sort((a, b) => away(a) - away(b));
    for (const c of missing.slice(0, 8 - this.asked.size)) {
      this.painters[this.asked.size % this.painters.length].postMessage({ cx: c.x, cy: c.y });
      this.asked.add(`${c.x},${c.y}`);
    }
  }

  /** Turns one finished painting per frame into a texture. */
  private hangGround() {
    const done = this.arrived.shift();
    if (!done) {
      this.jobs.pop()?.();
      return;
    }
    const key = `${done.cx},${done.cy}`;
    this.asked.delete(key);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = done.size;
    canvas.getContext('2d', { willReadFrequently: true })!.putImageData(new ImageData(new Uint8ClampedArray(done.data), done.size, done.size), 0, 0);
    this.textures.addCanvas(`land${key}`, canvas);
    const chunk = this.chunks.get(key);
    if (chunk) chunk.ground = this.groundImage(done.cx, done.cy);
    const kept = this.textures.getTextureKeys().filter((k) => k.startsWith('land'));
    const spare = kept.filter((k) => !this.chunks.has(k.slice(4)));
    for (const old of spare.slice(0, Math.max(0, kept.length - KEEP))) this.textures.remove(old);
  }

  private groundImage(cx: number, cy: number) {
    const key = `land${cx},${cy}`;
    return this.textures.exists(key) ? this.add.image(cx * CHUNK, cy * CHUNK, key).setOrigin(0).setScale(1 / DENSITY).setDepth(FLOOR) : null;
  }

  /** Decides where the grass clumps of one piece grow. */
  private tuftsOf(x0: number, y0: number) {
    const { map } = this.world;
    const tufts: { x: number; y: number; key: string }[] = [];
    const step = 21;
    for (let gy = Math.ceil(y0 / step); gy * step < y0 + CHUNK; gy++) {
      for (let gx = Math.ceil(x0 / step); gx * step < x0 + CHUNK; gx++) {
        if (hash(gx, gy, 71) > 0.42) continue;
        const x = gx * step + hash(gx, gy, 72) * 18;
        const y = gy * step + hash(gx, gy, 73) * 18;
        const land = map.ground(x, y);
        if (land.worn > -0.15 || land.shore < 14 || land.rock < 12) continue;
        const biome = BIOMES[land.mix.indexOf(Math.max(...land.mix))];
        if (SOIL[biome].grass !== undefined && hash(gx, gy, 75) > SOIL[biome].grass!) continue;
        tufts.push({ x, y, key: `tuft-${biome}-${hash(gx, gy, 74) < 0.5 ? 0 : 1}` });
      }
    }
    return tufts;
  }

  private buildChunk(cx: number, cy: number) {
    const key = `${cx},${cy}`;
    const x0 = cx * CHUNK;
    const y0 = cy * CHUNK;
    const tufts = this.tuftsOf(x0, y0);
    const chunk: Chunk = { x: cx, y: cy, ground: this.groundImage(cx, cy), images: [], trees: [], tufts: [] };
    for (const d of this.standing.get(key) ?? []) {
      if (d.kind === 'wall') {
        const wall = this.add.image(d.x, d.y + 11, `wall-${d.biome}-${d.variant}`).setScale(FINE).setOrigin(0.5, 0.96).setDepth(d.y + 6).setFlipX(d.flip);
        chunk.images.push(this.add.image(d.x, d.y + 8, 'shadow').setDepth(FLOOR + 1).setScale(1.2), wall);
        chunk.trees.push(wall);
        continue;
      }
      if (d.kind === 'rock') {
        const r = Math.round(d.r);
        chunk.images.push(
          this.add.image(d.x, d.y + 4, 'shadow').setDepth(FLOOR + 1).setScale(r / 11),
          this.add.image(d.x, d.y + r * 0.8, `rock${r}-${d.variant}`).setScale(FINE).setOrigin(0.5, 1).setDepth(d.y + r * 0.6).setFlipX(d.flip).setTint(ROCK_TINT[d.biome] ?? 0xffffff),
        );
        continue;
      }
      const tree = this.add.image(d.x, d.y + 5, `tree-${d.biome}-${d.variant}`).setScale(FINE).setOrigin(0.5, 0.97).setDepth(d.y + 3).setFlipX(d.flip);
      chunk.images.push(this.add.image(d.x, d.y + 3, 'shadow').setDepth(FLOOR + 1).setScale(2.1), tree);
      chunk.trees.push(tree);
    }
    for (const t of tufts) {
      const img = this.add.image(t.x, t.y, t.key).setScale(FINE).setOrigin(0.5, 1).setDepth(t.y - 2);
      chunk.images.push(img);
      chunk.tufts.push({ img, phase: t.x * 0.02 + t.y * 0.013, bend: 0 });
    }
    this.chunks.set(key, chunk);
  }

  // ---- frame ----

  update(_time: number, ms: number) {
    const delta = Math.min(ms / 1000, 0.1);
    const { cmds, paused, consumed, run } = this.hooks.frame(delta);
    let blend: number | null = null;
    if (run) blend = run();
    else if (!paused) {
      this.freeze = Math.max(0, this.freeze - delta);
      if (this.freeze === 0) {
        this.clock += delta;
        while (this.clock >= STEP) {
          this.clock -= STEP;
          this.world.step(cmds);
          consumed();
        }
      }
    }
    if (this.built !== this.place) { this.built = this.place; this.buildLand(); }
    for (const e of this.world.events) {
      this.react(e);
      this.hooks.event(e);
    }
    this.world.events.length = 0;
    this.drawAll(paused ? 0 : delta, blend ?? this.clock / STEP);
    this.hooks.afterFrame();
  }

  private drawAll(delta: number, blend: number) {
    const now = this.time.now / 1000;
    this.floor.clear();
    this.over.clear();
    this.talk.clear();
    const eye = this.look();
    this.fx.begin(eye.x, eye.y, this.cameras.main.width / this.view.zoom, this.cameras.main.height / this.view.zoom, this.dark);
    this.drawFields(now);
    this.calls.draw(this.world, blend, now);
    this.world.players.forEach((p, i) => this.drawPlayer(p, this.heroes[i], delta, blend, now));
    this.drawEnemies(delta, blend, now);
    this.drawShots(blend);
    this.drawHearts(now);
    this.drawBlooms(now);
    this.drawLoot(now);
    const eye2 = this.view;
    this.lively?.move(now, eye2.x, eye2.y);
    this.fx.draw(this.world, delta, now);
    this.stage.draw(this.world, delta, now);
    this.fx.end();
    this.moveParticles(delta);
    this.moveScenery(delta, now);
    this.moveCamera(delta, blend);
    this.moveChunks();
    if (this.beat++ % 10 === 0) this.hideFar();
    this.moveLight(now);
  }

  /** Takes everything far away off the list of things to draw, so a large land costs no more than a small one. */
  private hideFar() {
    const cam = this.cameras.main;
    const { x, y } = this.look();
    const halfW = cam.width / this.view.zoom / 2 + 190;
    const halfH = cam.height / this.view.zoom / 2 + 190;
    for (const img of this.fixed) {
      if (img.texture.key === 'overview') continue;
      const near = Math.abs(img.x - x) < halfW && Math.abs(img.y - y) < halfH;
      if (near === !!img.displayList) continue;
      if (near) img.addToDisplayList();
      else img.removeFromDisplayList();
    }
  }

  aimAt(slot: 0 | 1, screenX: number, screenY: number): number {
    const k = this.scale.width / (this.scale.canvasBounds.width || this.scale.width);
    const point = this.cameras.main.getWorldPoint(screenX * k, screenY * k);
    const p = this.world.players[slot];
    return Math.atan2(point.y - (p.y - 6), point.x - p.x);
  }

  /** Centre of the camera, kept inside the land. */
  look() {
    const cam = this.cameras.main;
    const { map } = this.world;
    const halfW = cam.width / this.view.zoom / 2;
    const halfH = cam.height / this.view.zoom / 2;
    return {
      x: Phaser.Math.Clamp(this.view.x, -map.pad + halfW, map.w + map.pad - halfW),
      y: Phaser.Math.Clamp(this.view.y, -map.pad + halfH, map.h + map.pad - halfH),
    };
  }

  /** Day, dusk and night, with warm lamps once it gets dark. */
  private moveLight(now: number) {
    const cam = this.cameras.main;
    const w = this.open;
    const t = w ? (w.time % DAY) / DAY : 0.3;
    const i = LIGHT.findIndex((l, n) => n > 0 && t <= l[0]);
    const [a, b] = [LIGHT[i - 1], LIGHT[i]];
    const k = (t - a[0]) / (b[0] - a[0]);
    const fixed = w?.plan.light;
    const [r, g, bl] = fixed ?? [1, 2, 3].map((c) => a[c] + (b[c] - a[c]) * k);
    this.dark = Math.max(0, Math.min(1, (0.95 - g) / 0.42));
    const { x, y } = this.look();
    this.night.setPosition(x, y).setSize(cam.width / this.view.zoom + 40, cam.height / this.view.zoom + 40)
      .setFillStyle(Phaser.Display.Color.GetColor(r * 255, g * 255, bl * 255));
    const flicker = 1 + Math.sin(now * 9) * 0.04 + Math.sin(now * 23) * 0.03;
    // Underground everybody carries their own light, and it has to reach further.
    const under = this.world.map.style === 'caves';
    this.world.players.forEach((p, n) => this.lamps[n].setPosition(p.x, p.y - 12).setScale((under ? 5.4 : 2.4) * (p.riding && p.hero.mount === 'fox' ? 1.7 : 1)).setAlpha(p.active ? this.dark * (under ? 0.42 : 0.3) : 0));
    if (!w) return;
    this.shrines.forEach((s, n) => {
      if (!s.displayList) return;
      s.setTexture(w.shrines[n] ? 'shrine1' : 'shrine0');
      this.shrineLamps[n].setAlpha(w.shrines[n] ? 0.12 + this.dark * 0.16 : 0);
    });
    this.movePlaces(w, now);
    this.sights?.move(now, x, y);
    this.fireLamp?.setAlpha((0.16 + this.dark * 0.3) * flicker);
    this.fires.forEach((f) => f.setTexture(`fire${Math.floor(now * 9) % 6}`));
    this.chests.forEach((c, n) => {
      if (!c.displayList) return;
      c.setTexture(w.chests[n] ? 'chest1' : 'chest0');
      if (!w.chests[n] && Math.random() < 0.05) this.puff(c.x + (Math.random() - 0.5) * 18, c.y - 8, 1, 0xffe08a, 14, 0.9);
    });
    this.roots.forEach((root, n) => {
      const heart = n === w.sites.length - 1 ? 'H' : '';
      const site = w.plan.sites[n];
      root.img.setTexture(`root${heart}${w.sites[n] ? '' : 'B'}`);
      root.blight.setAlpha(w.sites[n] ? Math.max(0, root.blight.alpha - 0.01) : 1);
      if (!w.sites[n] && Math.random() < 0.2 && Math.hypot(site.x - x, site.y - y) < 520) {
        this.puff(site.x + (Math.random() - 0.5) * 220, site.y + (Math.random() - 0.5) * 150, 1, 0xd07ae8, 14, 1.4);
      }
    });
    // While a root is being fought over it sinks away, so nothing hides behind it.
    this.roots.forEach((root, n) => root.img.setScale(FINE, FINE * (root.img.scaleY / FINE + ((w.site === n ? 0.12 : 1) - root.img.scaleY / FINE) * 0.06)));
    this.altars.forEach((a, n) => a.setVisible(w.altar !== n));
    this.drawRing(w.trial, now);
  }

  /** Doors, traps, plates and everything that can be broken. */
  private movePlaces(w: OpenWorld, now: number) {
    this.gates.forEach((g, n) => {
      const open = w.gateOpen(n);
      g.setTexture(open ? 'portal1' : 'portal0');
      if (open && Math.random() < 0.15) this.puff(g.x + (Math.random() - 0.5) * 40, g.y - 20 - Math.random() * 40, 1, 0xb0a0ff, 20, 1);
    });
    this.altars.forEach((a, n) => a.setTexture(w.altars[n] ? 'altar1' : 'altar0'));
    const [stall, shade, glow] = this.merchant;
    if (stall) {
      const { x, y } = w.shop;
      if (stall.x !== x || stall.y !== y) { stall.setPosition(x, y).setDepth(y); shade.setPosition(x, y); glow.setPosition(x + 2, y - 38); }
      if (stall.displayList) stall.setTexture(`merchant${Math.floor(now * 1.6) % 2}`);
    }
    // Things far away are off the list of things to draw and can wait.
    w.land.traps.forEach((t, n) => { if (this.traps[n].displayList) this.traps[n].setTexture(`trap${t.fire ? 'F' : ''}-${w.trapState(t)}`); });
    this.drawFlows(w, now);
    for (const s of this.springs) { if (!s.img.displayList) continue; s.t = Math.max(0, s.t - 0.06); s.img.setTexture(s.t > 0.4 ? 'spring1' : 'spring0').setScale(FINE * (1 + s.t * 0.12), FINE * (1 - s.t * 0.12)); }
    this.props.forEach((p, n) => { if (p.displayList) p.setVisible(!w.broken.has(n)); });
    for (const f of w.fuses) {
      const b = w.land.props[f.index];
      this.fx.area(b.x, b.y, 62, DANGER, 0xffc4a8, 1, now);
      this.props[f.index].setScale(FINE * (1.1 + Math.sin(now * 40) * 0.12));
    }
    this.plates.forEach((pair, n) => pair.forEach((p, k) => p.displayList && p.setTexture((w.plates[n]?.[k] ?? 0) > 0 || w.chests[w.land.vaults[n].chest] ? 'plate1' : 'plate0')));
    this.bars.forEach((set, n) => set.forEach((b, k) => b.setVisible(!w.gone.has(w.land.vaults[n].gate[k]))));
  }

  /** Streaks along currents and rings that sink into quicksand. */
  private drawFlows(w: OpenWorld, now: number) {
    const { x, y } = this.look();
    for (const f of w.land.flows) {
      if (Math.abs(f.x - x) > 560 || Math.abs(f.y - y) > 380) continue;
      if (f.kind === 'quicksand') {
        this.floor.fillStyle(0x8a5434, 0.34).fillEllipse(f.x, f.y, f.r * 2, f.r * 1.6);
        for (let i = 0; i < 4; i++) {
          const k = 1 - ((now * 0.22 + i / 4) % 1);
          this.floor.lineStyle(2, 0x6a3c2c, 0.6 * Math.min(1, (1 - k) * 4)).strokeEllipse(f.x, f.y, f.r * 2 * k, f.r * 1.6 * k);
        }
        continue;
      }
      const [cos, sin] = [Math.cos(f.dir), Math.sin(f.dir)];
      for (let i = 0; i < 9; i++) {
        const along = ((hash(i, f.x | 0, 91) + now * (0.62 + hash(i, 2, 91) * 0.3)) % 1) * 2 - 1;
        const across = (hash(i, f.y | 0, 92) - 0.5) * 1.5;
        const fade = (1 - Math.abs(along)) * 0.75;
        const [px, py] = [f.x + (cos * along - sin * across) * f.r, f.y + (sin * along + cos * across) * f.r];
        if (fade < 0.12) continue;
        const c = ink(w.map.style === 'gears' ? 0xffe6a8 : 0xd8fbff, fade);
        this.fx.floor.line(px, py, px + cos * 14, py + sin * 14, c);
        for (const k of [-1, 1]) this.fx.floor.line(px + cos * 15, py + sin * 15, px + cos * 10 - sin * 4 * k, py + sin * 10 + cos * 4 * k, c);
      }
    }
  }

  /** The thorns that close a root off during its fight. They grow in one after another. */
  private drawRing(s: { x: number; y: number; r: number } | null, now: number) {
    if (!s) {
      this.briars.forEach((b) => b.destroy());
      this.briars = [];
      this.ringFrom = now;
      return;
    }
    const count = Math.round((s.r / RING.site) * 112);
    for (let i = 0; i < count; i++) {
      const b = this.briars[i] ?? (this.briars[i] = this.add.image(0, 0, `briar${(hash(i, 1, 81) * 3) | 0}`).setOrigin(0.5, 0.95).setFlipX(i % 2 === 0));
      const a = (i / count) * Math.PI * 2;
      const grown = Math.min(1, Math.max(0, (now - this.ringFrom) * 2.5 - hash(i, 2, 81)));
      const y = s.y + Math.sin(a) * (s.r + 6);
      b.setPosition(s.x + Math.cos(a) * (s.r + 6), y).setDepth(y).setAngle(Math.sin(now * 2 + i * 1.7) * 4).setScale(FINE * (0.85 + hash(i, 3, 81) * 0.4), FINE * grown * (0.85 + hash(i, 4, 81) * 0.4));
    }
  }

  private small() { return Math.min(document.documentElement.clientWidth, document.documentElement.clientHeight) < 600; }

  /** The boss that is being fought, the nearest one if there are more. */
  private rival(x: number, y: number) {
    const far = (e: Enemy) => Math.hypot(e.x - x, e.y - y);
    const all = this.world.enemies.filter((e) => e.boss && e.lord && e.awake && e.hp > 0 && far(e) < 520);
    return all.length ? all.reduce((a, b) => (far(b) < far(a) ? b : a)) : null;
  }

  private moveCamera(delta: number, blend: number) {
    const cam = this.cameras.main;
    const alive = this.world.players.filter((p) => p.active && (this.focus === null || p.id === this.focus));
    const spots = alive.length ? alive : [this.world.players[0]];
    const at = spots.map((p) => ({ x: p.px + (p.x - p.px) * blend, y: p.py + (p.y - p.py) * blend }));
    const midX = at.reduce((s, p) => s + p.x, 0) / at.length;
    const midY = at.reduce((s, p) => s + p.y, 0) / at.length;
    const apartX = Math.abs(at[0].x - at[at.length - 1].x);
    const apartY = Math.abs(at[0].y - at[at.length - 1].y);
    const { map } = this.world;
    const fullW = map.w + map.pad * 2;
    const fullH = map.h + map.pad * 2;
    const cover = Math.max(cam.width / fullW, cam.height / fullH);
    // Small screens are held close: show less, but large enough to see. Whichever way they are held, the same area fits.
    const small = this.small();
    const foe = small ? this.rival(midX, midY) : null;
    const close = small ? Math.sqrt((cam.width * cam.height) / (POCKET.w * POCKET.h)) : Math.min(cam.width / VIEW.w, cam.height / VIEW.h);
    const joy = this.open?.party ? 1.3 : 1;
    const fit = joy * Math.min(cam.width / (Math.min(apartX, LEASH.x) + 170), cam.height / (Math.min(apartY, LEASH.y) + 140));
    let zoom = Math.max(cover, Math.min(close * joy * settings.zoom, fit));
    let [toX, toY] = [midX, midY];
    if (foe) {
      // A boss on a small screen: a step back, and both of them in the picture.
      zoom = Math.max(cover, zoom * DUEL_VIEW.least, Math.min(zoom * DUEL_VIEW.back, cam.width / (Math.abs(foe.x - midX) + DUEL_VIEW.x), cam.height / (Math.abs(foe.y - midY) + DUEL_VIEW.y)));
      const [reachX, reachY] = [(cam.width / zoom) * 0.2, (cam.height / zoom) * 0.17];
      toX += Math.max(-reachX, Math.min(reachX, (foe.x - midX) * 0.45));
      toY += Math.max(-reachY, Math.min(reachY, (foe.y - 30 - midY) * 0.45));
      // Held upright, the buttons take the lower part.
      if (cam.height > cam.width) toY += (cam.height / zoom) * 0.07;
    }
    const ease = 1 - Math.exp(-delta * 6);
    // After returning to a shrine the camera jumps instead of sweeping across the land.
    if (Math.hypot(midX - this.view.x, midY - this.view.y) > 700) { this.view.x = midX; this.view.y = midY; }
    this.view.x += (toX - this.view.x) * ease;
    this.view.y += (toY - this.view.y) * ease;
    this.view.zoom += (zoom - this.view.zoom) * (1 - Math.exp(-delta * 8));
    this.view.zoom = Math.max(cover, this.view.zoom);
    const { x, y } = this.look();
    this.shake = settings.shake ? Math.max(0, this.shake - delta * 14) : 0;
    const jolt = () => (Math.random() - 0.5) * this.shake;
    cam.setZoom(this.view.zoom);
    cam.centerOn(x + jolt(), y + jolt());
  }

  // ---- characters ----

  private drawPlayer(p: Player, v: PlayerView, delta: number, blend: number, now: number) {
    // Swallowed: only the one who did it can be seen, and a bar that shows how far somebody has come.
    const inside = !!p.held && p.held.by >= 0;
    if (p.active && p.held) {
      const need = Math.min(1, p.held.need / 10);
      this.over.fillStyle(0x1a1028, 0.9).fillRect(p.x - 21, p.y - 74, 42, 7).fillStyle(Math.floor(now * 9) % 2 ? 0xffe07a : 0xffffff, 1).fillRect(p.x - 20, p.y - 73, 40 * (1 - need), 5);
      if (Math.floor(now * 3) !== Math.floor((now - delta) * 3)) this.number(p.x, p.y - 82, '狂按攻擊！', '#ffe07a', 1.1);
    }
    const shown = p.active && !inside;
    v.body.setVisible(shown);
    v.shadow.setVisible(shown);
    const joy = this.open?.party ?? null;
    const armed = shown && !p.downed && p.dodge === 0 && !(joy && joy.t < PARTY.dance);
    v.mount.setVisible(false);
    v.title.setVisible(false);
    v.weapon.setVisible(armed);
    v.off.setVisible(armed && ['daggers', 'sabres', 'triple', 'quad'].includes(p.weapon));
    v.third.setVisible(armed && (p.weapon === 'triple' || p.weapon === 'quad'));
    v.fourth.setVisible(armed && p.weapon === 'quad');
    v.leg.setVisible(false);
    if (!shown) return;
    v.flash = Math.max(0, v.flash - delta);
    v.squash = Math.max(0, v.squash - delta * 5);
    const x = p.px + (p.x - p.px) * blend;
    const y = p.py + (p.y - p.py) * blend;
    const colour = PLAYER_COLOURS[p.id];
    const look = lookOf(p.hero);
    this.drawTitle(p, v, x, y);
    if (joy) { this.drawJoy(p, v, x, y, joy.t, now); return; }
    if (p.riding && p.hero.mount) { this.drawRider(p, p.hero.mount, v, x, y, now); return; }
    const left = Math.cos(p.facing) < 0;
    const back = !p.downed && Math.sin(p.facing) < -0.5;
    const frame = p.moving && p.dodge === 0 && !p.downed ? Math.floor(now * 11) % WALK : -1;
    const breath = p.moving ? 0 : Math.sin(now * 3 + p.id) * 0.012;

    const lift = p.air > 0 ? Math.sin((1 - p.air / p.airTime) * Math.PI) * (p.thrown ? 52 : 25) : 0;
    this.fx.floor.oval(x, y + 1, 12, 5.5, ink(colour, p.downed ? 0.4 : 1));
    v.shadow.setPosition(x, y + 1).setScale(0.8 - lift * 0.007);
    v.body.setTexture(heroArt(this, p.id, look, back, frame)).setOrigin(27 / HERO_SIZE.w, HERO_SIZE.foot / HERO_SIZE.h);
    v.body.setFlipX(left).setDepth(y).setAlpha(1).setAngle(0).setPosition(x, y + 1 - lift);
    v.body.setScale(FINE * (1 + v.squash * 0.18), FINE * (1 - v.squash * 0.18 + breath));

    if (p.downed) {
      v.body.setAngle(left ? -84 : 84).setPosition(x + (left ? 12 : -12), y).setTint(0x8f88a8).setTintMode(Phaser.TintModes.MULTIPLY);
      this.ring(x, y - 20, 8, p.revive, colour);
      return;
    }
    if (p.dodge > 0) {
      const t = 1 - p.dodge / PLAYER.dodge.time;
      v.body.setAngle((Math.cos(p.dodgeDir) < 0 ? -360 : 360) * t).setPosition(x, y - 9 - Math.sin(t * Math.PI) * 6).setOrigin(0.5, 0.6).setScale(FINE * 0.9);
      if (Math.random() < 0.6) this.puff(x, y, 1, colour, 12, 0.35);
    }
    if (p.invuln > 0 && p.dodge === 0 && p.whirl === 0) v.body.setAlpha(Math.sin(now * 45) > 0 ? 1 : 0.45);
    if (v.flash > 0) v.body.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    else v.body.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    if (p.stone > 0 && v.flash === 0) v.body.setTint(0xa8a4b4);
    if ((p.gale > 0 || p.wind > 0) && Math.random() < 0.3) this.puff(x, y - 8, 1, 0xc8f4ff, 20, 0.3);
    if (p.coat > 0 && Math.random() < 0.5) this.puff(x + (Math.random() - 0.5) * 20, y - Math.random() * 20, 1, (p.coatKind === 'blade' ? 0x9ac8ff : INFUSIONS[p.coatKind].colour), 26, 0.5);
    if (p.charged > 0 && Math.random() < 0.5) this.puff(x + (Math.random() - 0.5) * 18, y - Math.random() * 22, 1, 0xfff07a, 60, 0.25);
    if (p.stance > 0) this.fx.floor.oval(x, y, 20 + Math.sin(this.time.now / 60) * 2, 10, ink(0xffe0a0), 2);
    if (p.fury > 0 && Math.random() < 0.35) this.puff(x + (Math.random() - 0.5) * 14, y - 4, 1, 0xff6a4a, 34, 0.5);

    this.drawWeapon(p, v, x, y - 9 - lift, now);
    this.drawAuras(p, x, y, lift, now);
  }

  /** What is around somebody, on foot or in the saddle. */
  private drawAuras(p: Player, x: number, y: number, lift: number, now: number) {
    const colour = PLAYER_COLOURS[p.id];
    const aim = p.lock >= 0 ? this.world.enemies.find((e) => e.id === p.lock && !e.hidden) : null;
    if (aim) this.fx.lock(aim.x, aim.y, this.world.radius(aim) + (p.id ? 4 : 0), colour, now);
    if (p.rage >= 100 && Math.random() < 0.35) this.puff(x + (Math.random() - 0.5) * 18, y - 2, 1, Math.random() < 0.5 ? 0xffffff : this.glowOf(p), 46, 0.6);
    if (p.reviving) this.puff(x, y - 10, 1, colour, 16, 0.4);
    if (p.shield > 0) {
      const strong = Math.min(1, p.shield / (this.world.maxHp(p) * 0.2));
      this.fx.bubble(x, y - 13 - lift, 17, 20, 0x8ad0ff, strong, now);
    }
    if (p.build.perks.has('ward') && p.ward <= 0) {
      const a = now * 2 + p.id;
      this.over.fillStyle(0x8ad0ff, 1).fillCircle(x + Math.cos(a) * 15, y - 12 - lift + Math.sin(a) * 6, 2).fillStyle(0xffffff, 1).fillCircle(x + Math.cos(a) * 15 - 0.6, y - 12.6 - lift + Math.sin(a) * 6, 0.9);
    }
  }

  private drawTitle(p: Player, v: PlayerView, x: number, y: number) {
    const id = p.hero.title;
    if (!id || p.downed) return;
    const t = TITLES[id];
    if (v.title.text !== t.name) v.title.setText(t.name).setColor(t.colour);
    v.title.setVisible(true).setPosition(x, y - (p.riding && p.hero.mount ? 41 + SEAT[p.hero.mount].up : 41));
  }

  /** Somebody on a mount. The body of the animal is in front and hides the legs. */
  private drawRider(p: Player, id: MountId, v: PlayerView, x: number, y: number, now: number) {
    const left = Math.cos(p.facing) < 0;
    const frame = p.moving ? Math.floor(now * 13 * Math.sqrt(MOUNTS[id].speed / 1.7)) % STRIDE : -1;
    const level = mountLevel(p.hero);
    const jump = p.air > 0 ? Math.sin((1 - p.air / p.airTime) * Math.PI) * (p.thrown ? 52 : id === 'hare' ? 44 : 27) : 0;
    // Leaning into a ram, rearing up for its special move, stretched and squeezed by every landing and blow.
    const since = moveCool(p.hero) - p.trick;
    const rear = p.trick > 0 && since < 0.45 ? Math.sin((since / 0.45) * Math.PI) : 0;
    const ram = p.rush > 0 ? 1 : 0;
    const strike = p.swing > 0 ? Math.sin((1 - p.swing / p.swingDur) * Math.PI) : p.shot > 0 ? -Math.max(0, p.shot / p.shotDur - 0.5) : 0;
    const tilt = (left ? 1 : -1) * (rear * 22 - ram * 9 - strike * 5 - (p.air > 0 ? Math.cos((1 - p.air / p.airTime) * Math.PI) * -9 : 0));
    const flat = ram * 0.14 - rear * 0.06 + v.squash * 0.1;
    const swim = p.afloat ? Math.sin(now * 5) * 1.5 - 4 : 0;
    const up = jump + swim;
    const { up: seat, back } = SEAT[id];
    const bounce = p.moving ? Math.abs(Math.sin((frame / STRIDE) * Math.PI * 2)) * 1.6 : 0;
    this.fx.floor.oval(x, y + 1, 19, 7, ink(PLAYER_COLOURS[p.id], 1));
    if (p.afloat) for (const k of [0, 1]) { const r = ((now * 0.8 + k * 0.5) % 1); this.fx.floor.oval(x, y + 2, 16 + r * 18, 7 + r * 9, ink(0xe8fbff, 1 - r)); }
    v.shadow.setPosition(x, y + 1).setScale(1.7 - jump * 0.012);
    v.mount.setVisible(true).setTexture(mountArt(this, id, ram ? Math.floor(now * 26) % STRIDE : frame, rankOf(level))).setOrigin(0.5, RIDE_SIZE.foot / RIDE_SIZE.h).setFlipX(left).setScale(FINE * (1 + flat), FINE * (1 - flat)).setAngle(tilt).setPosition(x + Math.cos(p.facing) * strike * 4, y + 1 - up).setDepth(y + 0.5);
    v.body.setTexture(heroArt(this, p.id, lookOf(p.hero), false, -1)).setOrigin(27 / HERO_SIZE.w, HERO_SIZE.foot / HERO_SIZE.h).setFlipX(left).setScale(FINE).setAngle(tilt * 0.7 + (left ? -1 : 1) * strike * 7).setAlpha(p.invuln > 0 && !ram && !p.trick && Math.sin(now * 45) < 0 ? 0.45 : 1)
      .setPosition(x + (left ? back : -back) + Math.cos(p.facing) * strike * 4, y + 1 - up - seat - bounce - rear * 5).setDepth(y);
    if (v.flash > 0) v.body.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    else v.body.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    if (p.moving && p.air === 0 && Math.random() < 0.4) this.puff(x - Math.cos(p.facing) * 16, y, 1, id === 'dragon' ? 0xff8a30 : p.afloat ? 0xd8f8ff : 0xcbb79a, 40, 0.4);
    if (id === 'fox' && Math.random() < 0.3) this.puff(x + (left ? 17 : -17), y - 27 - up, 1, 0xffe07a, 22, 0.6);
    if (ram) { this.puff(x - Math.cos(p.rushDir) * 20, y - 6, 3, 0xffffff, 60, 0.35); for (const k of [-10, 0, 10]) this.fx.over.line(x - Math.cos(p.rushDir) * 26, y - 14 + k, x - Math.cos(p.rushDir) * 62, y - 14 + k - Math.sin(p.rushDir) * 36, ink(0xffffff, 0.8), 1); }
    // Ready to hit with everything it has.
    if (p.run >= SADDLE.run && Math.random() < 0.5) this.puff(x + Math.cos(p.facing) * 22, y - 12, 1, 0xffe08a, 40, 0.3);
    this.drawWeapon(p, v, x + (left ? back : -back) + Math.cos(p.facing) * 4, y - 9 - up - seat - bounce, now);
    this.drawAuras(p, x, y, up + seat * 0.6, now);
    if (id === 'snail' && Math.random() < 0.12) this.puff(x, y - 14, 1, 0x8ff0a0, 26, 0.8);
  }

  /** After a boss: a dance with steps that change every four beats, then a pose with the weapon in the air. */
  private drawJoy(p: Player, v: PlayerView, x: number, y: number, t: number, now: number) {
    const side = p.id ? -1 : 1;
    const look = lookOf(p.hero);
    const beat = t / 0.47;
    const [n, k] = [Math.floor(beat), beat % 1];
    const hop = Math.sin(k * Math.PI);
    let [dx, up, angle, frame, back, left, tall] = [0, 0, 0, -1, false, p.id === 1, 1];
    if (t < PARTY.dance) {
      switch (Math.floor(n / 3) % 4) {
        // Side to side, both in step.
        case 0: dx = Math.sin(beat * Math.PI) * 13 * side; up = hop * 5; frame = Math.floor(k * WALK); left = Math.cos(beat * Math.PI) * side < 0; break;
        // Spinning on the spot.
        case 1: { const f = Math.floor(beat * 4) % 4; back = f === 2; left = f === 1 || f === 2; up = 2 + hop * 3; tall = 1 + hop * 0.05; break; }
        // Bouncing with the hips.
        case 2: angle = (n % 2 ? 1 : -1) * (1 - k) * 13 * side; tall = 0.86 + hop * 0.2; left = n % 2 === 0; break;
        // Off the ground, arms and legs flying.
        default: up = hop * 24; frame = n % 2 ? 1 : 4; angle = n % 2 ? (k * 360 * side) : 0; left = n % 4 < 2;
      }
    } else up = Math.max(0, Math.sin((t - PARTY.dance) * 7)) * 9 * Math.max(0, 1 - (t - PARTY.dance) * 0.45);
    const at = x + dx;
    this.fx.floor.oval(at, y + 1, 12, 5.5, ink(PLAYER_COLOURS[p.id]));
    v.shadow.setPosition(at, y + 1).setScale(0.8 - up * 0.01);
    const spin = Math.abs(angle) > 20;
    v.body.setTexture(heroArt(this, p.id, look, back, frame)).setOrigin(27 / HERO_SIZE.w, spin ? 0.6 : HERO_SIZE.foot / HERO_SIZE.h).setFlipX(left).setDepth(y).setAlpha(1).setAngle(angle).clearTint().setTintMode(Phaser.TintModes.MULTIPLY)
      .setPosition(at, y + 1 - up - (spin ? 11 : 0)).setScale(FINE * (2 - tall), FINE * tall);
    if (p.hero.mount) {
      const jig = Math.abs(Math.sin((beat + 0.5) * Math.PI)) * 6;
      v.mount.setVisible(true).setTexture(mountArt(this, p.hero.mount, t < PARTY.dance ? n % STRIDE : -1)).setOrigin(0.5, RIDE_SIZE.foot / RIDE_SIZE.h).setScale(FINE).setFlipX(p.id === 1 ? false : n % 4 > 1).setPosition(x - side * 48, y - 12 - (t < PARTY.dance ? jig : 0)).setDepth(y - 12);
    }
    if (t < PARTY.dance) return;
    const item = this.world.held(p);
    const [gx, gy] = GRIP[p.weapon];
    const [wx, wy] = [at + (left ? -7 : 7), y - 22 - up];
    v.weapon.setVisible(true).setTexture(weaponArt(this, item)).setOrigin(gx, gy).setFlipY(false).setRotation(-Math.PI / 2 + Math.sin(now * 6) * 0.14).setPosition(wx, wy).setDepth(y + 1);
    if (Math.random() < 0.5) this.puff(wx, wy - 26, 1, RARITY[item.rarity], 40, 0.7);
  }

  /** Music in the air. */
  note(x: number, y: number) {
    this.say(x, y, ['♪', '♫', '♬'][Math.floor(Math.random() * 3)], ['#ff9ac8', '#ffe08a', '#8ad8ff', '#a8f0a0'][Math.floor(Math.random() * 4)], 1.2);
  }

  private drawWeapon(p: Player, v: PlayerView, x: number, y: number, now: number) {
    const item = this.world.held(p);
    const key = weaponArt(this, item);
    const [gx, gy] = GRIP[p.weapon];
    const hold = (img: Phaser.GameObjects.Image, angle: number, reach: number, side = 0) => {
      const cos = Math.cos(angle), sin = Math.sin(angle);
      img.setTexture(key).setOrigin(gx, gy).setRotation(angle).setFlipY(cos < 0 && WEAPONS[p.weapon].type === 'melee');
      img.setPosition(x + cos * reach - sin * side, y + sin * reach + cos * side).setDepth(p.y + (Math.sin(p.facing) < -0.35 ? -1 : 1));
    };
    if (p.kick > 0) {
      const t = 1 - p.kick / KICK.time;
      const left = Math.cos(p.facing) < 0;
      const [hx, hy] = [x + Math.cos(p.facing) * 3, y + 5 + Math.sin(p.facing) * 2];
      const reach = 0.7 + Math.min(1, t * 5) * 0.45;
      v.leg.setVisible(true).setTexture(legArt(this, p.id)).setOrigin(0.12, 0.45).setRotation(p.facing).setFlipY(left).setPosition(hx, hy).setScale(FINE * reach, FINE).setDepth(p.y + 0.5);
      v.body.setAngle((left ? 1 : -1) * 16);
      hold(v.weapon, p.facing + (left ? -1 : 1) * 2.5, 6);
      if (v.off.visible) hold(v.off, p.facing - (left ? -1 : 1) * 2.5, 6);
      // A blade on the foot goes first.
      if (v.third.visible) { hold(v.third, p.facing, 17 * reach); v.third.y += 5; }
      if (v.fourth.visible) { hold(v.fourth, p.facing + Math.PI, 6); v.fourth.y += 8; }
      this.fx.thrust(hx, hy, p.facing, 26, 1 - t * 0.7, this.glowOf(p));
      return;
    }
    if (p.whirl > 0) {
      const angle = p.facing - (WHIRL.time - p.whirl) * 22;
      hold(v.weapon, angle, 9);
      if (v.off.visible) hold(v.off, angle + Math.PI, 9);
      if (v.third.visible) hold(v.third, angle + Math.PI / 2, 9);
      if (v.fourth.visible) hold(v.fourth, angle - Math.PI / 2, 9);
      this.arc(x, y, angle, angle + 2.6, WHIRL.range, 15, 0.7, p);
      this.arc(x, y, angle + Math.PI, angle + Math.PI + 2.2, WHIRL.range - 6, 9, 0.4, p);
      return;
    }
    const stats = WEAPONS[p.weapon];
    const away = Math.cos(p.facing) < 0 ? -1 : 1;
    if (stats.type === 'melee') {
      const t = p.swing > 0 ? 1 - p.swing / p.swingDur : 0;
      const [from, to] = stats.hits;
      // Wind up, a fast cut while it can hit, then a slow follow-through.
      const cut = p.swing > 0 ? Math.min(1, Math.max(0, (t - from * 0.7) / (to - from * 0.7))) : 0;
      const ease = 1 - (1 - cut) ** 3;
      const fade = Math.max(0, 1 - Math.max(0, t - to) / (1 - to));
      const side = p.combo % 2 ? -1 : 1;
      if (stats.moves) {
        this.drawBlades(p, v, x, y, { move: p.swing > 0 ? stats.moves[p.combo] : null, cut, ease, fade, away, range: stats.reach?.[p.combo] ?? stats.range }, hold);
      } else if (p.weapon === 'spear') {
        const push = p.swing > 0 ? -7 + ease * 30 * fade : 0;
        hold(v.weapon, p.swing > 0 ? p.facing : p.facing + 0.5 * away, 4 + push);
        if (cut > 0 && fade > 0.05) this.fx.thrust(x, y, p.facing, stats.range, fade, this.glowOf(p));
      } else if (p.weapon === 'daggers') {
        const both = p.combo === 3;
        const lead = p.swing > 0 && (side > 0 || both);
        const tail = p.swing > 0 && (side < 0 || both);
        const sweep = (1.3 - ease * 2.4) * fade;
        hold(v.weapon, p.facing + (lead ? sweep : 0.6 * away), lead ? 6 + ease * 9 * fade : 5, 5);
        hold(v.off, p.facing - (tail ? sweep : -0.6 * away), tail ? 6 + ease * 9 * fade : 5, -5);
        if (cut > 0 && lead) this.arc(x, y, p.facing + 1, p.facing + 1 - ease * 2, stats.range, 9, fade, p);
        if (cut > 0 && tail) this.arc(x, y, p.facing - 1, p.facing - 1 + ease * 2, stats.range, 9, fade, p);
      } else {
        const wide = stats.halfAngle + 0.55;
        const angle = p.swing > 0 ? p.facing + side * (-wide + wide * 2 * ease) : p.facing + (p.weapon === 'hammer' ? 1.15 : 0.9) * away;
        hold(v.weapon, angle, p.swing > 0 ? 8 : 4);
        if (cut > 0 && fade > 0.05) this.arc(x, y, p.facing - side * wide, angle, stats.range, p.weapon === 'hammer' ? 19 : 13, fade, p);
        if (p.weapon === 'hammer' && cut > 0 && cut < 0.35 && Math.random() < 0.7) this.puff(x + Math.cos(angle) * 32, y + 6 + Math.sin(angle) * 32, 3, 0xcbb79a, 60, 0.35);
      }
      return;
    }
    // The moment after a shot: thrown back, then ready again.
    const t = p.shot > 0 ? 1 - p.shot / p.shotDur : 1;
    const kick = Math.max(0, 1 - t * 3);
    const cos = Math.cos(p.facing), sin = Math.sin(p.facing);
    const at = (along: number, across: number): [number, number] => [x + cos * along - sin * across, y + sin * along + cos * across];
    const colour = CAST[stats.shot];
    if (p.weapon === 'bow') {
      hold(v.weapon, p.facing, 9 - kick * 3);
      const nock = p.shot > 0 ? 4 - Math.max(0, t - 0.35) * 11 : 0;
      this.over.lineStyle(0.6, 0xf6ead2, 0.95);
      this.over.lineBetween(...at(4.5 - kick * 3, -12.5), ...at(nock, 0)).lineBetween(...at(4.5 - kick * 3, 12.5), ...at(nock, 0));
      if (t < 0.35) return;
      this.over.lineStyle(1.4, 0xc99a6a, 1).lineBetween(...at(nock, 0), ...at(nock + 15, 0));
      this.over.fillStyle(0xd6e2f0, 1).fillTriangle(...at(nock + 14, -1.8), ...at(nock + 14, 1.8), ...at(nock + 19, 0));
      return;
    }
    const active = p.shot > 0;
    hold(v.weapon, active ? p.facing - Math.sin(Math.min(1, t * 1.6) * Math.PI) * 0.35 * away : p.facing - 0.7 * away, 6 + kick * 5);
    const lean = v.weapon.rotation;
    const [ox, oy] = [v.weapon.x + Math.cos(lean) * 21, v.weapon.y + Math.sin(lean) * 21];
    const big = p.combo === stats.time.length ? 1.6 : 1;
    this.fx.spark(ox, oy, (4 + Math.sin(now * 6) * 0.7 + kick * 8) * (active ? big : 1), colour, now);
    if (Math.random() < 0.12 + kick) this.puff(ox, oy, 1, colour, 26, 0.35);
  }

  /** Two, three or four blades, and the feet that help them. */
  private drawBlades(p: Player, v: PlayerView, x: number, y: number, s: { move: Move | null; cut: number; ease: number; fade: number; away: number; range: number }, hold: (img: Phaser.GameObjects.Image, angle: number, reach: number, side?: number) => void) {
    const { move, cut, ease, fade, away, range } = s;
    const f = p.facing;
    const live = cut > 0 && fade > 0.05;
    const spin = move === 'spin' ? f + ease * Math.PI * 2.4 * (away < 0 ? -1 : 1) : 0;
    const sweep = (1.45 - ease * 2.8) * fade;
    const right = move === 'right' || move === 'both';
    const left = move === 'left' || move === 'both';
    if (move === 'spin') {
      const all = [v.weapon, v.off, v.third, v.fourth].filter((i) => i.visible);
      all.forEach((img, i) => hold(img, spin + (i / all.length) * Math.PI * 2, 7 + Math.sin(cut * Math.PI) * 9));
      v.body.setAngle(Math.sin(cut * Math.PI) * 22 * away);
      if (live) all.forEach((_, i) => { const a = spin + (i / all.length) * Math.PI * 2; this.arc(x, y, a - 1.5 * away, a, range - (i % 2) * 6, 10, fade * 0.8, p); });
      return;
    }
    hold(v.weapon, f + (right ? sweep : 0.65 * away), right ? 6 + ease * 9 * fade : 4, 5);
    hold(v.off, f - (left ? sweep : -0.65 * away), left ? 6 + ease * 9 * fade : 4, -5);
    if (live && right) this.arc(x, y, f + 1.15, f + 1.15 - ease * 2.3, range, 12, fade, p);
    if (live && left) this.arc(x, y, f - 1.15, f - 1.15 + ease * 2.3, range, 12, fade, p);
    const legs = p.weapon === 'quad' ? [v.third, v.fourth] : [];
    // On the feet they point outwards, close to the ground.
    legs.forEach((img, i) => { const side = i ? -1 : 1; const step = p.moving ? Math.sin(this.time.now / 70 + i * Math.PI) * 2.4 : 0; img.setTexture(v.weapon.texture.key).setOrigin(...GRIP[p.weapon]).setFlipY(side < 0).setRotation(side > 0 ? 0.5 : Math.PI - 0.5).setPosition(x + side * 4 + step, y + 8).setDepth(p.y + 0.4); });
    if (move === 'kick' || move === 'back' || move === 'throw') {
      const turn = move === 'back' ? -1 : 1;
      const angle = f + turn * (0.9 - ease * 1.5) * (move === 'throw' ? 0.6 : 1);
      const out = 0.55 + Math.sin(Math.min(1, cut * 1.15) * Math.PI) * 0.6;
      v.leg.setVisible(true).setTexture(legArt(this, p.id)).setOrigin(0.12, 0.45).setRotation(angle).setFlipY(Math.cos(angle) < 0).setPosition(x, y + 5).setScale(FINE * out, FINE).setDepth(p.y + (Math.sin(f) < -0.35 ? -0.5 : 0.5));
      v.body.setAngle(-away * 12 * Math.sin(cut * Math.PI));
      if (move !== 'throw') {
        const img = move === 'back' ? v.fourth : v.third;
        hold(img, angle, 16 * out);
        img.y += 5;
        if (live) this.arc(x, y + 3, f + turn * 1.1, f + turn * (1.1 - ease * 2.2), range, 13, fade, p);
        return;
      }
    }
    if (p.weapon !== 'triple') return;
    if (move === 'throw' && cut > 0) {
      // Out in a straight line, spinning, and home again before the next step.
      const far = Math.sin(Math.min(1, cut * 0.62 + (1 - fade) * 0.38) * Math.PI) * range;
      const spinning = this.time.now / 26;
      v.third.setTexture(v.weapon.texture.key).setOrigin(0.5).setFlipY(false).setRotation(spinning).setPosition(x + Math.cos(f) * far, y + Math.sin(f) * far).setDepth(p.y + 1);
      this.arc(v.third.x, v.third.y, spinning - 1.8, spinning, 13, 5, 0.8, p);
      this.arc(v.third.x, v.third.y, spinning + 1.3, spinning + Math.PI, 13, 5, 0.5, p);
      return;
    }
    // Otherwise it waits across the back.
    v.third.setTexture(v.weapon.texture.key).setOrigin(0.4, 0.5).setFlipY(false).setRotation(-Math.PI / 2 + 0.75 * away).setPosition(x - 2 * away, y - 3).setDepth(p.y + (Math.sin(f) < -0.35 ? 0.6 : -0.6));
  }

  private arc(x: number, y: number, from: number, tip: number, outer: number, thick: number, fade: number, p: Player) {
    this.fx.arc(x, y, from, tip, outer, thick, fade, this.glowOf(p), PLAYER_COLOURS[p.id]);
  }

  /** The colour of a cut: the element of the weapon, or else its rarity. */
  private glowOf(p: Player) {
    const [kind] = infusions(p);
    return kind === 'none' ? WEAPON_GLOW[this.world.held(p).rarity] : INFUSIONS[kind].colour;
  }

  private drawEnemies(delta: number, blend: number, now: number) {
    const seen = new Set<number>();
    this.tags.length = 0;
    for (const e of this.world.enemies) {
      seen.add(e.id);
      let v = this.foes.get(e.id);
      // The other side of a duel is only there for the rules.
      if (e.stand !== undefined) continue;
      if (!v) {
        v = { shadow: this.add.image(0, 0, 'shadow').setDepth(FLOOR + 2), body: this.add.image(0, 0, 'dot'), flash: 0, awake: e.awake, biome: this.open?.land.biomeAt({ x: e.homeX, y: e.homeY }) ?? BIOMES[Math.max(0, this.world.wave - 1) % 5] };
        this.foes.set(e.id, v);
      }
      this.drawEnemy(e, v, delta, blend, now);
    }
    for (const [id, v] of this.foes) {
      if (seen.has(id)) continue;
      v.body.destroy();
      v.ice?.destroy();
      v.shadow.destroy();
      if (v.tag) for (const o of [v.tag.lv, v.tag.hp, ...v.tag.icons]) o.destroy();
      this.foes.delete(id);
    }
  }

  private drawEnemy(e: Enemy, v: EnemyView, delta: number, blend: number, now: number) {
    const x = e.px + (e.x - e.px) * blend;
    const y = e.py + (e.y - e.py) * blend;
    const size = this.world.radius(e);
    const target = this.world.players[e.target];
    const beat = Math.floor(now * (e.kind === 'horn' && e.state === 'leap' ? 18 : 7) + e.id);
    if (e.boss) { this.drawBoss(e, v, x, y, delta, now); return; }
    const pose: Pose = isWild(e.kind) && odd(e) ? 'odd' : e.state === 'wind' ? 'wind' : e.state === 'leap' || (e.state === 'recover' && e.t > ENEMIES[e.kind].recover * 0.55) ? 'act' : 'move';
    // An unwoken mimic is a crate like any other.
    if (e.kind === 'mimic' && !e.awake) v.body.setTexture('prop-crate0').setOrigin(0.5, 0.94);
    else if (e.kind === 'egg' || e.kind === 'totem' || e.kind === 'arm') {
      const owner = this.world.enemies.find((o) => o.id === e.kin)?.boss;
      v.helper ??= owner ? BOSSES[owner].colour : 0x9a7ac0;
      const down = e.kind === 'arm' && e.state === 'leap';
      const hatching = e.kind === 'egg' && (e.life ?? e.cool) < 1.6;
      v.body.setTexture(helperArt(this, e.kind, v.helper, e.stage, hatching ? 'wind' : e.kind === 'arm' && pose === 'act' && !down ? 'move' : pose, beat)).setOrigin(down ? 0.05 : 0.5, down ? 0.5 : FOE_FOOT[e.kind]).setAngle(down ? (e.dir * 180) / Math.PI : 0);
    }
    else v.body.setTexture(foeArt(this, e.kind, v.biome, pose, beat)).setOrigin(0.5, FOE_FOOT[e.kind]);
    const tall = (e.kind === 'arm' ? 104 : v.body.height) * FINE * e.size * FOE_FOOT[e.kind];
    // Under the ground there is only a heap that moves, and high in the air only a shadow.
    if (isWild(e.kind)) {
      v.body.setVisible(!e.hidden);
      v.shadow.setVisible(!unreal(e) && (!e.hidden || e.kind === 'bunny'));
      if (e.hidden) {
        if (e.kind === 'mole') this.heap(x, y, e.size, now);
        v.shadow.setPosition(x, y + 1).setScale((size / 10) * 1.3);
        this.hideTag(v);
        return;
      }
    }
    if (e.awake && !v.awake) this.number(x, y - tall - 4, '!', '#ffe08a', 1.5);
    v.awake = e.awake;
    const floats = FLOATS.has(e.kind);
    let lift = floats ? (e.kind === 'bat' ? 13 : 7) + Math.sin(now * (e.kind === 'bat' ? 5 : 2.6) + e.id) * 3 : 0;
    let sx = 1;
    let sy = 1;
    let jitter = 0;
    if (e.state === 'move') {
      const hop = Math.abs(Math.sin(now * (e.kind === 'stump' ? 5 : 8) + e.id));
      if (e.kind === 'moss') lift = hop * 5;
      else if (e.kind === 'puff') lift = hop * 3;
      else if (e.kind === 'nest' || e.kind === 'furnace' || e.kind === 'stalker' || e.kind === 'bunny' || e.kind === 'claw') lift = 0;
      else if (!floats && e.kind !== 'egg' && e.kind !== 'totem' && e.kind !== 'arm' && (e.kind !== 'mimic' || e.awake)) lift = hop * 1.2;
    } else if (e.state === 'wind') {
      const t = Math.max(0, 1 - e.t / ENEMIES[e.kind].wind);
      jitter = Math.sin(now * 60) * t * 1.1;
      sx = 1 + t * 0.08;
      sy = 1 - t * 0.08;
      if (e.kind === 'horn' && Math.random() < 0.3) this.puff(x - Math.cos(e.dir) * 12, y, 1, 0xcbb79a, 40, 0.4);
      if (e.kind === 'wisp' && Math.random() < 0.5) this.puff(x, y - 20, 1, 0xff9a5a, 40, 0.4);
    } else if (e.state === 'leap' && e.kind === 'horn') {
      this.puff(x - Math.cos(e.dir) * 12, y, 1, 0xcbb79a, 50, 0.45);
    } else if (e.state === 'leap') {
      if (e.kind === 'moss') lift = Math.sin((1 - e.t / ATTACKS.moss.leap) * Math.PI) * 26;
      else if (e.kind === 'mimic' || e.kind === 'mite') lift = Math.sin((1 - e.t / 0.24) * Math.PI) * (e.kind === 'mite' ? 9 : 18);
      else if (e.kind === 'thief') { if (Math.random() < 0.4) this.puff(x, y, 1, 0xcbb79a, 34, 0.35); }
      else if (isWild(e.kind)) { if (Math.random() < 0.35) this.puff(x, y - 6, 1, WILD_DUST[e.kind], 24, 0.35); }
      else if (e.kind !== 'arm') this.puff(x, y - 8, 1, FOE_DUST[e.kind], 20, 0.35);
    } else if (e.state === 'spawn') {
      const t = Math.min(1, 1 - e.t / SPAWN_TIME);
      sy = t;
      sx = 1.3 - t * 0.3;
      this.floor.fillStyle(0x2a1a34, 0.5).fillEllipse(x, y, size * 2.4, size * 1.1);
      if (Math.random() < 0.3) this.puff(x, y, 1, 0x8a6550, 18, 0.4);
    }
    lift += e.z;
    v.flash = Math.max(0, v.flash - delta);
    if (e.burn > 0 && Math.random() < 0.5) this.puff(x + (Math.random() - 0.5) * size * 1.6, y - tall * Math.random() * 0.7, 1, Math.random() < 0.5 ? 0xff8a30 : 0xffd76a, 24, 0.4);
    v.shadow.setPosition(x, y + 1).setScale((size / 10) * (1 - lift / 60));
    v.body.setPosition(x + jitter, y + 2 - lift).setScale(sx * e.size * FINE, sy * e.size * FINE).setDepth(y).setAlpha(e.kind === 'wisp' ? 0.92 : unreal(e) ? 0.86 : 1);
    v.body.setFlipX(e.kind !== 'arm' && e.kind !== 'totem' && e.awake && !(e.kind === 'horn' && e.state !== 'move') ? target.x < x : Math.cos(e.dir) < 0);
    if (e.size > 1) this.floor.lineStyle(1.5, 0xd07ae8, 0.8).strokeEllipse(x, y + 1, size * 2.8, size * 1.3);
    if (v.flash > 0) v.body.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    else if (e.state === 'wind') v.body.setTint(0xffa59a).setTintMode(Phaser.TintModes.MULTIPLY);
    else v.body.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    this.drawAilments(e, v, x, y - lift, size, tall, now);
    if (e.kind === 'furnace') { this.floor.fillStyle(0xff7a30, 0.14 + Math.sin(now * 5) * 0.04).fillEllipse(x, y + 4, 110, 44); if (Math.random() < 0.3) this.puff(x + (Math.random() < 0.5 ? -13 : 13), y - 62, 1, 0x8a7a88, 26, 1.1); }

    if (e.shell > 0) this.fx.shell(x, y - tall * 0.45 - lift, Math.max(size, tall * 0.5) + 5, e.shell / e.shellMax, 0x9ad0ff, now);
    if (e.furious && Math.random() < 0.4) this.puff(x + (Math.random() - 0.5) * size, y - tall * 0.6, 1, 0xff5a4a, 40, 0.4);
    this.drawTag(e, v, x, y - tall - lift * 0.5 - 5, Math.max(20, size * 2.4));
  }

  /** Earth that is pushed up from below and runs after somebody. */
  private heap(x: number, y: number, size: number, now: number) {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const r = 9 * size + Math.sin(now * 17 + i * 2) * 1.6;
      this.floor.fillStyle(i % 2 ? 0x6a4630 : 0x8a6244, 1).fillEllipse(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.55, 9 * size, 6.5 * size);
    }
    this.floor.fillStyle(0xa87c56, 1).fillEllipse(x, y - 3, 17 * size, 11 * size).fillStyle(0xc89a6e, 1).fillEllipse(x - 2, y - 5, 9 * size, 5 * size);
    this.puff(x + (Math.random() - 0.5) * 14, y, 1, 0xa87850, 42, 0.45);
  }

  /** Labels already placed in this frame, so the next one can move out of the way. */
  private tags: { x: number; y: number; w: number; h: number }[] = [];
  private clear(x: number, y: number, w: number, h: number): number {
    for (let tries = 0; tries < 7; tries++) {
      const hit = this.tags.find((o) => Math.abs(o.x - x) < (o.w + w) / 2 && y > o.y - o.h && y - h < o.y);
      if (!hit) break;
      y = hit.y - hit.h - 0.5;
    }
    this.tags.push({ x, y, w, h });
    return y;
  }

  /**
   * Level, traits, a bar and the number of health points above a monster.
   * Strong ones get two lines with the full number, small ones a single line with what is left.
   */
  private drawTag(e: Enemy, v: EnemyView, x: number, y: number, wide: number) {
    const near = Math.min(...this.world.players.filter((p) => p.active).map((p) => Math.hypot(p.x - e.x, p.y - e.y)), 9999);
    // Whoever is asleep far away does not need a sign. An unwoken mimic gives nothing away.
    const shown = e.state !== 'spawn' && !e.hidden && !(e.kind === 'mimic' && !e.awake) && (e.awake || near < 170);
    if (!shown) { this.hideTag(v); return; }
    const t = (v.tag ??= {
      lv: this.add.bitmapText(0, 0, 'digits', '').setOrigin(0, 1).setDepth(SKY + 0.4), hp: this.add.bitmapText(0, 0, 'digits', '').setOrigin(0.5, 0.5).setDepth(SKY + 0.5), icons: [], hot: 0,
    });
    const big = e.size > 1 || !!e.boss;
    const scale = big ? 0.32 : 0.27;
    const full = e.awake && (near < 260 || e.hp < e.maxHp);
    const text = `Lv${e.level}`;
    const [rest, all] = [Math.max(0, Math.ceil(e.hp)), Math.ceil(e.maxHp)];
    const points = big && rest < all ? `${rest}/${all}` : String(rest);
    if (t.lv.text !== text) t.lv.setText(text);
    // Red when it is well above the players, grey when it is far below.
    const ahead = e.level - this.world.level;
    const wants = e.traits.length;
    while (t.icons.length < wants) t.icons.push(this.add.image(0, 0, `trait-${e.traits[t.icons.length]}`).setDepth(SKY + 0.4));
    const icon = big ? 9 : 7.5;
    const lvWide = text.length * 14 * scale;
    const inline = full && !big && settings.numbers ? points.length * 14 * 0.24 + 3 : 0;
    const across = lvWide + wants * (icon + 0.5) + inline;
    const w = big ? wide + 8 : wide;
    // Smoothly, so labels do not jump about in a crowd.
    const free = this.clear(x, y + (big ? 7 : 3), Math.max(w, across), full ? (big ? 17 : 11) : 8) - (big ? 7 : 3);
    t.hot += (Math.min(0, free - y) - t.hot) * 0.25;
    y += t.hot;
    const left = x - across / 2;
    const row = full ? y - 2 : y;
    t.lv.setVisible(true).setPosition(left, row + 0.8).setScale(scale).setTint(ahead >= 4 ? 0xff7a6a : ahead >= 2 ? 0xffc46a : ahead <= -5 ? 0xb8b4c8 : 0xffffff);
    t.icons.forEach((img, i) => img.setVisible(true).setPosition(left + lvWide + 1 + (i + 0.5) * (icon + 0.5), row - 2.4).setDisplaySize(icon, icon));
    t.hp.setVisible(full && settings.numbers);
    // A spark in the colour of what it cannot stand.
    const weak = e.awake ? aspectsOf(e) : null;
    if (weak) {
      const [wx, wy] = [left - 4, row - 2.6];
      this.over.fillStyle(0x1b1626, 0.95).fillPoints(diamond(wx, wy, 4.4), true).fillStyle(INFUSIONS[weak[0]].colour, 1).fillPoints(diamond(wx, wy, 3), true);
    }
    if (!full) return;
    this.over.fillStyle(0x1b1626, 0.92).fillRect(x - w / 2 - 1, y - 3, w + 2, 5);
    this.over.fillStyle(0x5a2438, 1).fillRect(x - w / 2, y - 2, w, 3);
    this.over.fillStyle(e.boss ? 0xc77af0 : big ? 0xff8a4a : 0xff5c74, 1).fillRect(x - w / 2, y - 2, (w * Math.max(0, e.hp)) / e.maxHp, 3);
    this.over.fillStyle(0xffffff, 0.35).fillRect(x - w / 2, y - 2, (w * Math.max(0, e.hp)) / e.maxHp, 1);
    if (e.shell > 0) this.over.fillStyle(0x9ad0ff, 1).fillRect(x - w / 2, y - 3, (w * e.shell) / e.shellMax, 1.4);
    if (t.hp.text !== points) t.hp.setText(points);
    if (big) t.hp.setPosition(x, y + 4.2).setScale(0.28);
    else t.hp.setPosition(left + across - (points.length * 14 * 0.24) / 2, row - 2.5).setScale(0.24);
  }

  private hideTag(v: EnemyView) {
    if (!v.tag) return;
    v.tag.lv.setVisible(false);
    v.tag.hp.setVisible(false);
    for (const img of v.tag.icons) img.setVisible(false);
  }

  /** Shows what is wrong with an enemy: cold, poison, a mark, or being knocked out. */
  private drawAilments(e: Enemy, v: EnemyView, x: number, y: number, size: number, tall: number, now: number) {
    const frozen = e.chill > 0 && e.stun > 0.1;
    if (e.chill > 0 && v.flash <= 0) v.body.setTint(frozen ? 0x9ad0ff : 0xb8dcff).setTintMode(Phaser.TintModes.MULTIPLY);
    if (e.poison > 0) {
      if (v.flash <= 0 && e.chill <= 0 && e.state !== 'wind') v.body.setTint(0xc0f0a0).setTintMode(Phaser.TintModes.MULTIPLY);
      if (Math.random() < 0.25) this.puff(x + (Math.random() - 0.5) * size * 1.6, y - tall * Math.random() * 0.8, 1, 0x9be07a, 20, 0.6);
    }
    if (e.wet > 0 && Math.random() < 0.22) this.puff(x + (Math.random() - 0.5) * size * 2, y - Math.random() * tall * 0.7, 1, 0x5ab8ff, 8, 0.6);
    if (e.chill > 0 && Math.random() < 0.2) this.puff(x + (Math.random() - 0.5) * size * 2, y - Math.random() * tall, 1, 0xd8f4ff, 12, 0.7);
    if (e.marked > 0) {
      const top = y - tall - 13 + Math.sin(now * 5) * 1.5;
      this.over.fillStyle(0x1b1626, 0.9).fillPoints(diamond(x, top, 5.4), true).fillStyle(0xff5c74, 1).fillPoints(diamond(x, top, 3.8), true);
    }
    if ((e.stun > 0.35 || e.open > 0) && !frozen) for (let i = 0; i < 3; i++) {
      const a = now * 5 + (i / 3) * Math.PI * 2;
      this.over.fillStyle(0xffe08a, 1).fillPoints(diamond(x + Math.cos(a) * size, y - tall - 2 + Math.sin(a) * size * 0.35, e.boss ? 4 : 2), true);
    }
    v.ice ??= this.add.image(0, 0, 'iceblock').setOrigin(0.5, 0.94);
    v.ice.setVisible(frozen && !e.hidden);
    if (frozen) v.ice.setPosition(x, y + 3).setDepth(e.y + 0.5).setScale(FINE * (size / 14), FINE * (size / 14) * 1.1).setAlpha(0.85);
  }

  private drawBoss(e: Enemy, v: EnemyView, x: number, y: number, delta: number, now: number) {
    const id = e.boss!;
    const plan = bodyOf(id, e.stage);
    const size = this.world.radius(e);
    const copy = e.role === 'clone';
    v.flash = Math.max(0, v.flash - delta);
    v.body.setVisible(!e.hidden);
    // A copy has no shadow. That is the only way to tell.
    v.shadow.setVisible(!e.hidden && !copy);
    if (e.hidden || copy) this.hideTag(v);
    if (e.hidden) {
      // Only the moving ground gives it away.
      this.floor.fillStyle(0x2a1a34, 0.4).fillEllipse(x, y, size * 2.2, size);
      this.puff(x + (Math.random() - 0.5) * size, y, 2, id === 'nameless' || id === 'moon' || id === 'hare' ? plan.colour : 0xb8906a, 60, 0.4);
      return;
    }
    const pose: Pose = e.state === 'wind' ? 'wind' : e.state === 'leap' ? 'act' : 'move';
    // While it grows a new body, the old and the new one flicker, faster and faster.
    v.form ??= plan.form;
    if (v.form !== plan.form) {
      v.morph = (v.morph ?? CHANGE) - delta;
      if (v.morph <= 0) {
        v.form = plan.form;
        v.morph = undefined;
        this.shake = Math.max(this.shake, 18);
        this.fx.burst(x, y - size, 190, plan.colour);
        this.puff(x, y - size, 90, plan.colour, 300, 1.1);
      }
    }
    const change = v.morph === undefined ? 0 : 1 - v.morph / CHANGE;
    const form = v.morph !== undefined && Math.sin(change ** 2 * 60) > 0.2 - change ? plan.form : v.form;
    if (v.morph !== undefined) this.puff(x + (Math.random() - 0.5) * size * 3, y - Math.random() * size * 2.5, 2 + Math.round(change * 4), plan.colour, -60, 0.6);
    v.body.setTexture(bossArt(this, id, pose, Math.floor(now * 6), form));
    v.body.setOrigin(0.5, bossFoot(id, form, v.body.height));
    // Later bodies are larger, on the ground and in the picture alike.
    const large = 1.12 * (form ? plan.radius / BOSSES[id].radius : 1) * e.size * (1 + Math.sin(change * Math.PI) * 0.08);
    // Seems to be beaten, or has lost its footing: it sags to one side and keeps its shape.
    v.flat = (v.flat ?? 0) + ((e.furious ? 1 : 0) - (v.flat ?? 0)) * Math.min(1, delta * 7);
    const born = e.state === 'spawn' ? 0.3 + 0.7 * Math.min(1, 1 - e.t / 1.6) : 1;
    const away = this.world.players[e.target].x < x - 4 ? 1 : -1;
    const lean = v.flat * (e.open > 0 ? 0.17 + Math.sin(now * 5) * 0.03 : 0.42);
    const breath = Math.sin(now * 2.4) * 0.012;
    const lift = e.z + (id === 'crown' || (id === 'nameless' && plan.form < 3) || (plan.form === 2 && (id === 'worm' || id === 'spider' || id === 'neon' || id === 'triad')) ? 8 + Math.sin(now * 2) * 3 : 0);
    const shiver = e.state === 'wind' ? Math.sin(now * 55) * 0.9 : 0;
    v.body.setPosition(x + shiver, y + 5 - lift).setScale(FINE * (large - breath) * born, FINE * (large + breath) * born).setRotation(away * lean)
      .setDepth(y).setAlpha(copy ? (id === 'hare' ? 0.96 : 0.8) : 1);
    v.body.setFlipX(this.world.players[e.target].x < x - 4);
    v.shadow.setPosition(x, y + 3).setScale((size / 8) * (1 - e.z / 160));
    if (e.state === 'spawn') this.puff(x + (Math.random() - 0.5) * size * 2, y, 3, plan.colour, 60, 0.7);
    if (e.stage > 0 && Math.random() < 0.4) this.puff(x + (Math.random() - 0.5) * size * 2, y - Math.random() * size * 2, 1, plan.colour, 30, 0.8);
    // A boss is hit so often that a full white flash would hide it.
    if (v.morph !== undefined) v.body.setTint(Phaser.Display.Color.GetColor(60 + change * 150, 60 + change * 140, 70 + change * 140)).setTintMode(Phaser.TintModes.ADD);
    else if (v.flash > 0) v.body.setTint(0x55505c).setTintMode(Phaser.TintModes.ADD);
    else if (e.open > 0) v.body.setTint(Math.floor(now * 8) % 2 ? 0xffe9a0 : 0xffffff).setTintMode(Phaser.TintModes.MULTIPLY);
    else if (e.furious) v.body.setTint(0x8a8498).setTintMode(Phaser.TintModes.MULTIPLY);
    else if (e.state === 'wind') v.body.setTint(0xffb8ac).setTintMode(Phaser.TintModes.MULTIPLY);
    else v.body.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    this.drawAilments(e, v, x, y - lift, size, v.body.height * FINE * 0.95, now);
    if (e.guard > 0 && !e.furious) this.fx.bubble(x, y - size, size * 1.7, size * 1.8, plan.colour, 0.8, now);
    if (e.shell > 0) this.fx.shell(x, y - size - lift, size * 1.8, e.shell / e.shellMax, plan.colour, now);
    // Whoever lies on the ground is helped up when this has run out.
    if (e.down > 0) { const k = e.down / TRIO.wait; this.over.fillStyle(0x1a1028, 0.8).fillRect(x - 24, y - size * 1.5 - 8, 48, 5); this.over.fillStyle(k < 0.3 ? 0xff5a4a : 0xffe07a, 1).fillRect(x - 23, y - size * 1.5 - 7, 46 * k, 3); }
    if (e.role === 'twin' && !e.hidden) this.drawTag(e, v, x, y - lift - v.body.height * FINE * large * 0.95 - 4, size * 2);
  }

  // ---- warnings, shots, pickups ----

  private drawFields(now: number) {
    const seen = new Set<number>();
    for (const f of this.world.fields) {
      seen.add(f.id);
      let img = this.fields.get(f.id);
      if (!img) this.fields.set(f.id, (img = this.add.image(f.x, f.y, `field-${f.kind}0`).setDepth(FLOOR + 1)));
      const grown = Math.min(1, f.t / 0.3) * Math.min(1, (f.dur - f.t) * 3);
      img.setTexture(`field-${f.kind}${Math.floor(now * 5 + f.id) % 3}`).setScale((f.r / 22) * FINE * grown).setAlpha(0.88);
      if (f.kind === 'fire' && Math.random() < 0.25) this.puff(f.x + (Math.random() - 0.5) * f.r, f.y, 1, 0xffb04a, 40, 0.5);
    }
    for (const [id, img] of this.fields) if (!seen.has(id)) { img.destroy(); this.fields.delete(id); }
  }

  private drawShots(blend: number) {
    const seen = new Set<number>();
    for (const s of this.world.shots) {
      seen.add(s.id);
      let img = this.shots.get(s.id);
      if (!img) {
        img = this.add.image(0, 0, 'dot').setScale(FINE * (s.kind === 'orb' ? ((s.burst ?? 0) < 24 ? 0.75 : (s.r ?? 0) > 4 ? 1.7 : 1.15) : s.heavy ? 1.25 : 1)).setRotation(Math.atan2(s.vy, s.vx));
        this.shots.set(s.id, img);
      }
      const x = s.px + (s.x - s.px) * blend;
      const y = s.py + (s.y - s.py) * blend - 9;
      const flick = Math.floor(this.time.now / 70) % 3;
      if (s.kind === 'wave') {
        const a = Math.atan2(s.vy, s.vx);
        const p = this.world.players[s.owner === 1 ? 1 : 0];
        const fade = Math.min(1, s.life * 4);
        img.setVisible(false);
        // Later ones, from an ultimate, are as tall as a house.
        const far = 18 + (s.r ?? 0) * 0.9;
        const [ox, oy] = [x - Math.cos(a) * far * 0.8, y - Math.sin(a) * far * 0.8];
        for (const k of [-1, 1]) this.arc(ox, oy, a + k * 1.15, a, far, 6 + far * 0.24, fade, p);
        continue;
      }
      const kind = s.kind ?? 'arrow';
      const key = s.owner === -1 ? (s.look ? `shot-${s.look}${flick}` : `spit${flick}`) : kind === 'arrow' || kind === 'seed' || kind === 'ice' ? kind : `${kind}${flick}`;
      img.setTexture(key).setPosition(x, y).setDepth(s.y + 6).setRotation(Math.atan2(s.vy, s.vx));
      this.floor.fillStyle(0x120c22, 0.35).fillEllipse(x, y + 10, 8, 3);
      if (s.owner === -1) {
        if (s.look && Math.random() < 0.25) this.puff(x, y, 1, bodyOf(s.look, 0).colour, 10, 0.4);
        continue;
      }
      if (kind !== 'arrow' && Math.random() < 0.7) this.puff(x, y, 1, CAST[kind], 14, 0.35);
      else if (s.heavy && Math.random() < 0.7) this.puff(x, y, 1, PLAYER_COLOURS[s.owner], 8, 0.3);
    }
    for (const [id, img] of this.shots) if (!seen.has(id)) { img.destroy(); this.shots.delete(id); }
  }

  private drawHearts(now: number) {
    const seen = new Set<number>();
    for (const h of this.world.pickups) {
      seen.add(h.id);
      let img = this.hearts.get(h.id);
      if (!img) this.hearts.set(h.id, (img = this.add.image(0, 0, h.food ? `food-${h.food}` : h.kind).setScale(FINE)));
      img.setPosition(h.x, h.y - 5 + Math.sin(now * 4 + h.id) * 1.5).setDepth(h.y).setVisible(h.life > 3 || Math.sin(now * 20) > 0);
      this.floor.fillStyle(SPLASH[h.kind], 0.22 + Math.sin(now * 5 + h.id) * 0.06).fillEllipse(h.x, h.y + 2, 15, 7);
    }
    for (const [id, img] of this.hearts) if (!seen.has(id)) { img.destroy(); this.hearts.delete(id); }
  }

  private drawBlooms(now: number) {
    const seen = new Set<number>();
    for (const b of this.world.blooms) {
      seen.add(b.id);
      let img = this.blooms.get(b.id);
      if (!img) this.blooms.set(b.id, (img = this.add.image(b.x, b.y, 'bloom0').setOrigin(0.5, 0.94).setScale(FINE).setDepth(b.y - 2)));
      const left = FLOWER.time - b.t;
      img.setTexture(`bloom${Math.min(3, Math.floor(b.t * 9))}`).setAlpha(Math.min(1, left * 2));
      const pulse = (b.t % FLOWER.every) / FLOWER.every;
      this.floor.fillStyle(0x8ff0a0, 0.13).fillEllipse(b.x, b.y, FLOWER.range * 2, FLOWER.range * 1.8);
      this.floor.lineStyle(1, 0xc8ffd4, 0.7 * (1 - pulse)).strokeEllipse(b.x, b.y, FLOWER.range * 2 * pulse, FLOWER.range * 1.8 * pulse);
      if (Math.random() < 0.5) this.puff(b.x + (Math.random() - 0.5) * 80, b.y + (Math.random() - 0.5) * 60, 1, 0xa6f0c0, 14, 0.9);
      img.setAngle(Math.sin(now * 2 + b.id) * 3);
    }
    for (const [id, img] of this.blooms) if (!seen.has(id)) { img.destroy(); this.blooms.delete(id); }
  }

  /** Items glow in the colour of their rarity, with a ring in the colour of their owner. */
  private drawLoot(now: number) {
    const seen = new Set<number>();
    for (const l of this.world.loot) {
      seen.add(l.id);
      const colour = RARITY[l.item.rarity];
      let img = this.loot.get(l.id);
      if (!img) this.loot.set(l.id, (img = this.add.image(0, 0, itemArt(this, l.item)).setScale(FINE * 0.8).setAngle(l.item.kind ? -45 : 0)));
      const rise = Math.min(1, l.t / 0.4);
      const y = l.y - 9 - Math.sin(rise * Math.PI) * 18 + Math.sin(now * 3 + l.id) * 1.5;
      img.setPosition(l.x, y).setDepth(l.y);
      this.floor.fillStyle(colour, 0.25).fillEllipse(l.x, l.y + 1, 20, 9);
      this.floor.lineStyle(1.2, PLAYER_COLOURS[l.owner], 0.9).strokeEllipse(l.x, l.y + 1, 20, 9);
      if (l.item.rarity > 0) {
        const tall = 26 + l.item.rarity * 16;
        this.floor.fillStyle(colour, 0.22 + Math.sin(now * 4) * 0.05).fillRect(l.x - 2, l.y - tall, 4, tall).fillStyle(colour, 0.12).fillRect(l.x - 5, l.y - tall * 0.8, 10, tall * 0.8);
        if (Math.random() < 0.08 * l.item.rarity) this.puff(l.x, l.y - 8, 1, colour, 20, 0.8);
      }
    }
    for (const [id, img] of this.loot) if (!seen.has(id)) { img.destroy(); this.loot.delete(id); }
  }

  private ring(x: number, y: number, r: number, t: number, colour: number) {
    this.over.lineStyle(3, 0x1b1626, 0.85).strokeCircle(x, y, r);
    if (t <= 0) return;
    this.over.lineStyle(2, colour, 1).beginPath();
    this.over.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, t));
    this.over.strokePath();
  }

  // ---- effects ----

  private react(e: GameEvent) {
    switch (e.type) {
      case 'hit': {
        const v = this.foes.get(e.enemy);
        if (e.burn) {
          this.number(e.x, e.y - 24, String(e.damage), '#ff9a4a', 0.85);
          break;
        }
        if (v) v.flash = 0.07;
        this.number(e.x, e.y - 26, `${e.damage}${e.crit ? '!' : ''}${e.match === 1 ? '▲' : e.match === -1 ? '▼' : ''}`, e.match === -1 ? '#9aa0b8' : e.match === 1 ? '#8affb0' : e.crit ? '#ff9a4a' : e.heavy ? '#ffe08a' : '#ffffff', (e.crit ? 1.55 : e.heavy ? 1.35 : 1) * (e.match === -1 ? 0.8 : e.match === 1 ? 1.15 : 1));
        if (e.match === 1) this.puff(e.x, e.y - 12, 5, 0x8affb0, 90, 0.35);
        this.puff(e.x, e.y - 8, e.heavy ? 12 : 6, 0xfff2c4, e.heavy ? 120 : 80, 0.3);
        if (e.heavy) { this.freeze = 0.045; this.shake = Math.max(this.shake, 3); }
        break;
      }
      case 'hurt':
        this.heroes[e.player].flash = 0.1;
        this.number(e.x, e.y - 32, `-${e.damage}`, '#ff6b7d', 1.25);
        this.puff(e.x, e.y - 8, 10, 0xff5c74, 100, 0.4);
        this.freeze = 0.05;
        this.shake = Math.max(this.shake, 5);
        break;
      case 'evade': this.puff(e.x, e.y - 8, 3, 0xffffff, 60, 0.3); break;
      case 'dodge': this.puff(e.x, e.y, 7, 0xcbb79a, 50, 0.35); break;
      case 'die':
        this.puff(e.x, e.y - 6, e.kind === 'stump' || e.kind === 'nest' || e.kind === 'furnace' ? 34 : e.kind === 'mite' || e.kind === 'puff' || e.kind === 'bat' ? 10 : 18, FOE_DUST[e.kind], 130, 0.6);
        this.puff(e.x, e.y - 6, 8, 0xfff2c4, 70, 0.5);
        if (e.kind === 'stump' || e.kind === 'sentry' || e.kind === 'nest') this.shake = Math.max(this.shake, 5);
        if (e.kind === 'boss') {
          for (let i = 0; i < 5; i++) this.fx.burst(e.x + (Math.random() - 0.5) * 70, e.y - Math.random() * 50, 40 + i * 16, 0xffe08a, i * 0.35);
          this.puff(e.x, e.y - 20, 110, 0xffe08a, 280, 1.4);
          this.freeze = 0.22;
          this.shake = 16;
        }
        break;
      case 'slam':
        this.puff(e.x, e.y, 30, 0xa88a72, 170, 0.5);
        this.fx.burst(e.x, e.y, e.r, 0xe8c8a0);
        this.shake = Math.max(this.shake, 8);
        break;
      case 'mana': this.number(e.x, e.y - 40, `+${e.amount}`, '#7ab8ff', 0.95); this.puff(e.x, e.y - 8, 5, 0x7ab8ff, 50, 0.5); break;
      case 'essence': this.number(e.x, e.y - 40, `+${e.amount}`, '#d8a0ff', 0.95); this.puff(e.x, e.y - 8, 5, 0xd8a0ff, 50, 0.5); break;
      case 'dry': { const p = this.world.players[e.player]; this.number(p.x, p.y - 34, '魔力不足', '#7ab8ff', 0.9); break; }
      case 'zap': this.fx.zap(e.points); for (const p of e.points.slice(1)) this.puff(p.x, p.y, 5, 0xffe86a, 80, 0.3); break;
      case 'ice':
        this.fx.burst(e.x, e.y, e.r, 0x9adcf4);
        for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; this.puff(e.x + Math.cos(a) * e.r * 0.8, e.y + Math.sin(a) * e.r * 0.7, 2, 0xd8f4ff, 40, 0.8); }
        break;
      case 'cast':
        // On a small screen the name of a boss's attack stands at the side, not on the boss.
        if (!e.boss || !this.small()) this.say(e.x, e.y - (e.boss ? 74 : 40), e.name, '#' + blend(e.colour, 0xffffff, 0.35).toString(16).padStart(6, '0'), e.boss ? 1.5 : 1.05);
        this.fx.burst(e.x, e.y - 8, e.boss ? 46 : 20, e.colour);
        break;
      case 'mend': this.number(e.x, e.y - 34, `+${Math.round(e.amount)}`, '#8ff0a0', 1.1); this.puff(e.x, e.y - 12, 8, 0x8ff0a0, 50, 0.7); break;
      case 'twist':
        this.shake = Math.max(this.shake, 12);
        this.freeze = 0.1;
        this.fx.burst(e.x, e.y - 20, 150, 0xffffff);
        break;
      case 'shell':
        this.puff(e.x, e.y - 14, e.broken ? 40 : 16, e.broken ? 0xd8f0ff : 0x9ad0ff, e.broken ? 170 : 60, 0.7);
        if (e.broken) { this.shake = Math.max(this.shake, 6); this.fx.burst(e.x, e.y - 10, e.r * 2.4, 0x9ad0ff); this.say(e.x, e.y - e.r * 2 - 14, '破殼！', '#c8f0ff', 1.3); }
        break;
      case 'wall':
        this.puff(e.x, e.y, e.gone ? 22 : 12, WALL_DUST[e.kind], e.gone ? 110 : 60, 0.6);
        if (!e.gone) this.shake = Math.max(this.shake, 3);
        break;
      case 'fall-in': this.fx.drop(e.x, e.y, e.r, e.dur, e.sky); break;
      case 'kick':
        if (!e.hit) { this.puff(e.x, e.y, 5, 0xcbb79a, 60, 0.3); break; }
        this.puff(e.x, e.y - 8, 8, 0xfff0c0, 110, 0.35);
        this.shake = Math.max(this.shake, 2.2);
        break;
      case 'cut': this.fx.cut(e.x, e.y, e.x2, e.y2, e.colour, Math.hypot(e.x2 - e.x, e.y2 - e.y) > 300 ? 15 : 5); this.shake = Math.max(this.shake, 2); break;
      case 'ult': {
        const p = this.world.players[e.player];
        this.freeze = e.duo ? 0.16 : 0.12;
        this.shake = Math.max(this.shake, e.duo ? 14 : 8);
        this.heroes[e.player].squash = 1;
        for (let i = 0; i < 3; i++) this.fx.burst(p.x, p.y - 8, 34 + i * 30, i % 2 ? 0xffffff : e.colour, i * 0.25);
        this.puff(p.x, p.y - 8, 50, e.colour, 220, 0.8);
        this.say(p.x, p.y - 46, e.name, '#' + blend(e.colour, 0xffffff, 0.4).toString(16).padStart(6, '0'), e.duo ? 2 : 1.6);
        break;
      }
      case 'ready': {
        const p = this.world.players[e.player];
        this.fx.burst(p.x, p.y - 6, 40, PLAYER_COLOURS[e.player]);
        this.puff(p.x, p.y - 8, 26, 0xffffff, 110, 0.7);
        this.say(p.x, p.y - 40, '大招就緒', '#ffe9a0', 1.1);
        break;
      }
      case 'guarded': this.number(e.x, e.y - 32, '擋下', '#c8f0ff', 1); this.puff(e.x, e.y - 10, 12, 0x8ad0ff, 90, 0.4); break;
      case 'feature': {
        const colour = { bath: 0x8ff0f0, fire: 0xffb04a, well: 0xffe08a, cage: 0xe8ff9a, totem: 0xff8a50, race: 0xffe27a, bells: 0xffd86a, dig: 0xc8a070, spark: 0xa8e8ff, tower: 0xffe9a3, smith: 0xffb060, folk: 0xffffff, house: 0xffffff }[e.kind];
        if (e.kind !== 'folk') this.puff(e.x, e.y - 14, 26, colour, 110, 0.8);
        break;
      }
      case 'task': {
        const at = this.open!.land.tasks[e.index];
        this.puff(at.x, at.y - 24, 60, 0xd8b0ff, 190, 1.1);
        this.fx.burst(at.x, at.y - 10, 90, 0xc8a0ff);
        this.shake = Math.max(this.shake, 6);
        break;
      }
      case 'lively': this.stirred(e); break;
      case 'warp': for (const [x, y] of [[e.x, e.y], [e.x2, e.y2]]) { this.fx.burst(x, y, 44, 0xb89aff); this.puff(x, y - 10, 24, 0xe0d0ff, 120, 0.6); } this.freeze = 0.05; break;
      case 'sky': this.shake = Math.max(this.shake, e.what === 'erupt' ? 12 : e.what === 'storm' ? 6 : 0); break;
      case 'game':
        if (e.state === 'start') { this.fx.burst(e.x, e.y + 20, 60, 0xff9ad8); break; }
        for (let i = 0; i < (e.state === 'won' ? 5 : 1); i++) this.puff(e.x, e.y - 20, 14, [0xff9ad8, 0xffe27a, 0x8ae0ff, 0x9dff9a, 0xffffff][i], 130, 0.9);
        break;
      case 'swarm': this.shake = Math.max(this.shake, 5); break;
      case 'race': this.puff(e.x, e.y - 10, e.state === 'lost' ? 10 : 30, e.state === 'lost' ? 0x8a84a0 : 0xffe27a, 130, 0.7); break;
      case 'revive':
      case 'join': {
        const p = this.world.players[e.player];
        this.puff(p.x, p.y - 8, 22, PLAYER_COLOURS[e.player], 90, 0.7);
        this.heroes[e.player].squash = 1;
        break;
      }
      case 'heal': this.number(e.x, e.y - 32, `+${e.amount}`, '#8ff0a0', 1.1); this.puff(e.x, e.y - 8, 8, 0x8ff0a0, 50, 0.6); break;
      case 'shrine': this.puff(this.open!.land.shrines[e.index].x, this.open!.land.shrines[e.index].y - 10, 34, 0x8ff0dc, 110, 0.9); break;
      case 'chest': this.puff(e.x, e.y - 8, 26, 0xffe08a, 110, 0.8); break;
      case 'cleanse':
        this.puff(this.open!.plan.sites[e.index].x, this.open!.plan.sites[e.index].y - 40, 120, 0xb8f58a, 260, 1.6);
        this.shake = Math.max(this.shake, 10);
        break;
      case 'burst':
        this.fx.burst(e.x, e.y - 4, e.r, 0xff8a30);
        this.puff(e.x, e.y - 4, 8 + Math.round(e.r / 2), 0xffb04a, e.r * 5, 0.45);
        if (e.r > 25) this.shake = Math.max(this.shake, 3);
        break;
      case 'jump': {
        this.puff(e.x, e.y, e.spring ? 16 : 6, e.spring ? 0xff9ab8 : 0xcbb79a, e.spring ? 90 : 45, 0.35);
        if (!e.spring) break;
        const near = this.springs.find((s) => Math.hypot(s.img.x - e.x, s.img.y - e.y) < 20);
        if (near) near.t = 1;
        break;
      }
      case 'fall': this.puff(e.x, e.y, 26, 0xb8e8ff, 120, 0.6); this.shake = Math.max(this.shake, 4); break;
      case 'ring': this.shake = Math.max(this.shake, 4); break;
      case 'roar': {
        this.shake = Math.max(this.shake, e.changed ? 8 : 14);
        const { colour } = bodyOf(e.boss, e.stage);
        this.fx.burst(e.x, e.y - 20, 130, colour);
        this.puff(e.x, e.y - 20, 60, colour, 240, 0.9);
        break;
      }
      case 'block': this.puff(e.x, e.y, 5, 0xffffff, 70, 0.25); break;
      case 'break': this.puff(e.x, e.y - 6, 14, PROP_DUST[e.kind], 100, 0.5); if (e.kind === 'crystal') this.fx.burst(e.x, e.y, 60, 0x8fe8ff); break;
      case 'trap': this.puff(e.x, e.y, 4, e.fire ? 0xff8a30 : 0xd6e2f0, 60, 0.3); break;
      case 'plate': this.puff(e.x, e.y, 10, 0x9affe0, 60, 0.5); break;
      case 'vault': { const v = this.open!.land.vaults[e.index]; this.puff(v.x, v.y + 42, 40, 0xffe08a, 120, 0.8); this.shake = Math.max(this.shake, 5); break; }
      case 'altar': { const a = this.open!.plan.altars[e.index]; this.puff(a.x, a.y - 14, 60, e.done ? 0x8ff0a0 : 0xff5a8a, 180, 1); this.shake = Math.max(this.shake, 7); break; }
      case 'trade': { const p = this.world.players[e.player]; if (e.ok) this.puff(p.x, p.y - 14, 18, 0xc77af0, 80, 0.6); break; }
      case 'travel': {
        const [p] = this.world.players;
        this.view.x = p.x;
        this.view.y = p.y;
        this.fx.burst(p.x, p.y, 90, 0xb0a0ff);
        this.puff(p.x, p.y - 10, 50, 0xb0a0ff, 160, 0.9);
        break;
      }
      case 'charge': this.puff(e.x, e.y, 14, 0xcbb79a, 90, 0.5); break;
      case 'skill': {
        const p = this.world.players[e.player];
        this.heroes[e.player].squash = 1;
        this.puff(p.x, p.y - 10, 20, isArt(e.skill) ? INFUSIONS[infusions(p)[0]].colour : SKILL_GLOW[e.skill], 130, 0.5);
        break;
      }
      case 'mix':
        this.fx.burst(e.x, e.y, Math.max(26, e.r), e.colour);
        this.puff(e.x, e.y - 8, 12, e.colour, 90, 0.45);
        this.say(e.x, e.y - 36, e.name, `#${e.colour.toString(16).padStart(6, '0')}`, 1);
        break;
      case 'mastery': {
        const p = this.world.players[e.player];
        this.fx.burst(p.x, p.y - 4, 50, 0xffe08a);
        this.puff(p.x, p.y - 12, 30, 0xfff0c0, 120, 0.8);
        break;
      }
      case 'saved':
      case 'level':
        this.world.players.forEach((p) => {
          if (!p.active || (e.player !== null && p.id !== e.player)) return;
          this.fx.burst(p.x, p.y - 4, 46, 0xffe08a);
          this.puff(p.x, p.y - 12, 34, 0xffe08a, 130, 0.9);
        });
        break;
      case 'loot': {
        const p = this.world.players[e.player];
        this.puff(p.x, p.y - 14, 8, RARITY[e.item.rarity], 60, 0.5);
        break;
      }
      case 'down': this.shake = Math.max(this.shake, 9); break;
      case 'say': this.stage.say(e.x, e.y, e.text, e.who); break;
      case 'drain': this.heroes[e.player].flash = 0.06; this.number(e.x, e.y - 30, `-${Math.round(e.damage)}`, '#ff9adf', 1); this.puff(e.x, e.y - 4, 5, 0xff7ad0, 60, 0.4); break;
      case 'mount': {
        const p = this.world.players[e.player];
        for (let i = 0; i < 4; i++) this.fx.burst(p.x, p.y - 14, 30 + i * 26, i % 2 ? 0xffffff : parseInt(MOUNTS[e.mount].colour.slice(1), 16), i * 0.2);
        this.puff(p.x, p.y - 14, 60, 0xffe08a, 200, 1.2);
        break;
      }
      case 'spoil': { const p = this.world.players[e.player]; const c = BOSSES[e.boss].colour; this.number(p.x, p.y - 50, KEEPSAKES[e.boss].move, `#${c.toString(16).padStart(6, '0')}`, 1.05); this.fx.burst(p.x, p.y - 10, 26, c); break; }
      case 'suit': { const p = this.world.players[e.player]; const s = SUITS[e.skin]; this.number(p.x, p.y - 50, s.move, `#${s.colour.toString(16).padStart(6, '0')}`, 1); this.fx.burst(p.x, p.y - 10, 20, s.colour); break; }
      case 'gem': { const p = this.world.players[e.player]; this.puff(p.x, p.y - 20, 8, parseInt(GEMS[e.gem].colour.slice(1), 16), 70, 0.6); break; }
      case 'food': this.number(e.x, e.y - 40, `+1 ${FOODS[e.food].name}`, FOODS[e.food].colour, 0.95); this.puff(e.x, e.y - 8, 5, 0xffd07a, 50, 0.5); break;
      case 'slip': this.fx.burst(e.x, e.y, e.r, 0xfff0a0); break;
      case 'trick': { const p = this.world.players[e.player]; this.say(p.x, p.y - 62, e.name, MOUNTS[e.mount].colour, 1.15); this.puff(p.x, p.y - 8, 18, parseInt(MOUNTS[e.mount].colour.slice(1), 16), 120, 0.5); break; }
      case 'grown': { const p = this.world.players[e.player]; this.fx.burst(p.x, p.y - 4, 46, 0xffe08a); this.puff(p.x, p.y - 12, 26, parseInt(MOUNTS[e.mount].colour.slice(1), 16), 110, 0.8); break; }
      case 'ride': { const p = this.world.players[e.player]; this.heroes[e.player].squash = 1; this.puff(p.x, p.y - 6, 16, 0xffffff, 80, 0.45); break; }
      case 'title': case 'skin': {
        const p = this.world.players[e.player];
        const c = parseInt((e.type === 'title' ? TITLES[e.title].colour : SKINS[e.skin].colours[0]).slice(1), 16);
        this.fx.burst(p.x, p.y - 12, 50, c);
        this.puff(p.x, p.y - 20, 30, c, 120, 1);
        break;
      }
      case 'legend': {
        this.say(e.x, e.y - 20, e.name, '#' + blend(e.colour, 0xffffff, 0.3).toString(16).padStart(6, '0'), 1.35);
        this.fx.burst(e.x, e.y, 44, e.colour);
        this.puff(e.x, e.y, 20, e.colour, 130, 0.6);
        break;
      }
      case 'seal': {
        const good = e.state === 'done';
        if (e.state === 'step') { this.puff(e.x, e.y - 6, 16, 0x8ff0a0, 90, 0.6); this.fx.burst(e.x, e.y, 26, 0x8ff0a0); if (e.text) this.say(e.x, e.y - 40, e.text, '#a8ffb8', 1.2); }
        if (e.state === 'wrong') { this.shake = Math.max(this.shake, 4); this.say(e.x, e.y - 34, e.text, '#ff9a8a', 1.3); this.puff(e.x, e.y - 6, 12, 0xff5c74, 80, 0.5); }
        if (e.state === 'start') { this.shake = Math.max(this.shake, 6); this.fx.burst(e.x, e.y - 20, 110, 0xffe08a); }
        if (good || e.state === 'late') { this.shake = Math.max(this.shake, 12); this.freeze = 0.12; for (let i = 0; i < 3; i++) this.fx.burst(e.x, e.y - 14, 60 + i * 44, i % 2 ? 0xffffff : 0xffe08a, i * 0.12); this.puff(e.x, e.y - 14, 70, 0xffe08a, 240, 0.9); }
        break;
      }
      case 'patron': this.stage.legend.come(e.boss, e.x, e.y); this.shake = Math.max(this.shake, 6); this.fx.burst(e.x, e.y, 120, BOSSES[e.boss].colour); break;
      case 'tale': if (e.state === 'step' || e.state === 'over') { this.fx.burst(e.x, e.y, 110, BOSSES[e.boss].colour); this.puff(e.x, e.y - 10, 70, BOSSES[e.boss].colour, 170, 1.2); this.shake = Math.max(this.shake, 5); } else if (e.state === 'start') this.fx.burst(e.x, e.y, 60, BOSSES[e.boss].colour); break;
      case 'secret': this.fx.burst(e.x, e.y, 90, 0xf0b0ff); this.puff(e.x, e.y - 10, 60, 0xf0b0ff, 170, 1.2); this.shake = Math.max(this.shake, 5); break;
      case 'party': this.shake = Math.max(this.shake, 8); break;
      case 'duel': if (e.state === 'go') this.shake = Math.max(this.shake, 7); break;
      default: break;
    }
  }

  puff(x: number, y: number, count: number, colour: number, speed: number, life: number) {
    for (let i = 0; i < count && this.particles.length < 600; i++) {
      const img = (this.spare.pop() ?? this.add.image(0, 0, 'dot')).setVisible(true);
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      img.setPosition(x, y).setTint(colour).setDepth(SKY - 20).setScale(0.4 + Math.random() * 0.8).setAlpha(1);
      const max = life * (0.6 + Math.random() * 0.6);
      this.particles.push({ img, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - speed * 0.25, life: max, max, drag: 4, fall: 90 });
    }
  }

  private number(x: number, y: number, label: string, colour: string, scale: number) {
    if (!settings.numbers && /^[-+\d]/.test(label)) return;
    const text = this.add.text(x + (Math.random() - 0.5) * 8, y, label, {
      fontFamily: '"Cascadia Mono", Consolas, monospace', fontSize: '9px', fontStyle: 'bold', color: colour, stroke: '#1b1626', strokeThickness: 3, resolution: 4,
    }).setOrigin(0.5).setDepth(SKY + 1).setScale(this.small() ? Math.min(0.85, scale * 0.75) : scale);
    this.numbers.push({ text, life: 0.7 });
  }

  /** A word that floats up, such as the name of an attack. */
  /** What the land has just done. */
  private stirred(e: { what: string; x: number; y: number; n: number }) {
    const { x, y } = e;
    const word = (text: string, colour = '#ffe27a') => this.say(x, y - 30, text, colour, 1.15);
    switch (e.what) {
      case 'prize': this.fx.burst(x, y - 8, 30 + e.n * 14, 0xffe27a); this.puff(x, y - 10, 12 * e.n, 0xffe27a, 120, 0.8); break;
      case 'ignite': this.puff(x, y - 8, 20, 0xff9a3a, 90, 0.6); break;
      case 'burnt': this.puff(x, y - 4, 16, 0x5a5060, 50, 1); break;
      case 'steam': this.puff(x, y - 8, 26, 0xf0f8ff, 60, 1.1); word('滋——', '#d8f0ff'); break;
      case 'bonk': this.shake = Math.max(this.shake, 5); this.puff(x, y - 6, 14, 0xffe0a0, 120, 0.4); word('咚！'); break;
      case 'thud': this.puff(x, y, 10, 0xa88a72, 70, 0.5); break;
      case 'kicked': this.puff(x, y, 14, 0xffe0a0, 110, 0.4); word('走你！'); break;
      case 'freeze': this.fx.burst(x, y, Math.min(70, 20 + e.n), 0xc8f0ff); this.puff(x, y, 12, 0xe0f8ff, 60, 0.6); break;
      case 'stone': this.fx.burst(x, y, 30, 0xc8f0ff); this.puff(x, y - 4, 14, 0xe8f4ff, 50, 0.9); break;
      case 'crack': this.puff(x, y - 4, 20, 0xffb060, 130, 0.5); this.shake = Math.max(this.shake, 3); break;
      case 'melt': if (Math.abs(x - this.view.x) < 400) this.puff(x, y, 3, 0xe0f8ff, 30, 0.5); break;
      case 'clam': this.puff(x, y - 8, 14, 0xffc8d8, 70, 0.6); break;
      case 'scrape': this.puff(x, y, 5, 0xe0b070, 60, 0.4); break;
      case 'trouble': this.shake = Math.max(this.shake, 6); word('有伏！', '#ff9a8a'); break;
      case 'bit': this.fx.burst(x, y - 20, 22, 0xfff2b0); break;
      case 'lit': this.fx.burst(x, y - 14, 60, 0xfff2c0); this.puff(x, y - 20, 16, 0xfff2c0, 120, 0.5); break;
      case 'spit': word('呸！', '#d8b0ff'); break;
      case 'chew': this.puff(x, y, 10, 0xb89aff, 90, 0.5); word('咔嚓', '#d8b0ff'); break;
      case 'pop': this.puff(x, y - 8, 12, 0xffffff, 110, 0.4); this.fx.burst(x, y - 8, 20, 0xff9ad8); break;
      case 'miss': word('空的！', '#c8c0d8'); break;
      default: break;
    }
  }

  private say(x: number, y: number, label: string, colour: string, scale: number) {
    const text = this.add.text(x, y, label, {
      fontFamily: '"Microsoft JhengHei", "PingFang TC", "Noto Sans TC", sans-serif', fontSize: '9px', fontStyle: 'bold', color: colour, stroke: '#1b1626', strokeThickness: 3, resolution: 5,
    }).setOrigin(0.5).setDepth(SKY + 2).setScale(this.small() ? Math.min(0.95, scale * 0.75) : scale);
    this.numbers.push({ text, life: 1.3 });
  }

  private moveParticles(delta: number) {
    this.particles = this.particles.filter((p) => {
      p.life -= delta;
      if (p.life <= 0) {
        this.spare.push(p.img.setVisible(false));
        return false;
      }
      const slow = Math.exp(-p.drag * delta);
      p.vx *= slow;
      p.vy = p.vy * slow + p.fall * delta;
      p.img.x += p.vx * delta;
      p.img.y += p.vy * delta;
      p.img.setAlpha(Math.min(1, (p.life / p.max) * 1.6));
      return true;
    });
    this.numbers = this.numbers.filter((n) => {
      n.life -= delta;
      n.text.y -= delta * 24 * (n.life / 0.7);
      n.text.setAlpha(Math.min(1, n.life * 4));
      if (n.life > 0) return true;
      n.text.destroy();
      return false;
    });
  }

  private moveScenery(delta: number, now: number) {
    // Only what is on the screen: a land holds hundreds of enemies and thousands of plants.
    const eye = this.look();
    const halfW = this.cameras.main.width / this.view.zoom / 2 + 30;
    const halfH = this.cameras.main.height / this.view.zoom / 2 + 30;
    const seen = (o: { x: number; y: number }) => Math.abs(o.x - eye.x) < halfW && Math.abs(o.y - eye.y) < halfH;
    const people = this.world.players.filter((p) => p.active);
    const foes = this.world.enemies.filter(seen);
    const walkers = [...people, ...foes];
    const chunks = [...this.chunks.values()];
    for (const t of chunks.flatMap((c) => c.tufts)) {
      if (!seen(t.img)) continue;
      // Grass leans away from whoever walks through it, then springs back.
      let push = 0;
      for (const w of walkers) {
        const dx = t.img.x - w.x;
        const dy = t.img.y - w.y;
        if (Math.abs(dx) < 13 && Math.abs(dy) < 9) push = (dx >= 0 ? 1 : -1) * 0.6;
      }
      t.bend += (push - t.bend) * Math.min(1, delta * (push ? 16 : 5));
      t.img.setRotation(Math.sin(now * 1.5 + t.phase) * 0.1 + Math.sin(now * 3.7 + t.phase * 3) * 0.03 + t.bend);
    }
    // Trees and roots turn see-through while a player or a hunting enemy stands behind them.
    const behind = [...people, ...foes.filter((e) => e.awake)];
    for (const tree of [...chunks.flatMap((c) => c.trees), ...this.roots.map((root) => root.img), ...this.tall.filter((t) => t.displayList)]) {
      const hides = behind.some((p) => p.y < tree.y - 4 && tree.y - p.y < tree.displayHeight * 0.95 && Math.abs(p.x - tree.x) < tree.displayWidth * 0.45);
      const goal = hides ? 0.38 : 1;
      if (tree.alpha !== goal) tree.setAlpha(Math.abs(goal - tree.alpha) < 0.02 ? goal : tree.alpha + (goal - tree.alpha) * Math.min(1, delta * 9));
    }
    const { x, y } = eye;
    const top = y - this.cameras.main.height / this.view.zoom / 2;
    const air = AIR[this.world.map.style];
    const day = air.beams ?? 1 - this.dark;
    this.beams.forEach((b, i) => b.setPosition(wrap(i * 200, x - 700, 1400), top - 50).setAlpha((0.4 + Math.sin(now * 0.35 + i * 1.9) * 0.25) * day));
    this.flies.forEach((f, i) => {
      const own = 0.6 + (f.phase / 9) * 0.8;
      f.img.setPosition(wrap(f.x + Math.sin(now * 0.5 + f.phase) * 26 + now * air.vx * own, x - 600, 1200), wrap(f.y + Math.cos(now * 0.37 + f.phase * 2) * 18 + now * air.vy * own * (air.both && i % 3 === 0 ? -1.6 : 1), y - 350, 700));
      f.img.setScale(air.w * (i % 3 ? 1 : 1.5), air.h * (i % 3 ? 1 : 1.5));
      f.img.setAlpha(air.steady ? air.steady * (0.6 + Math.sin(now * 2 + f.phase * 4) * 0.4) : Math.max(0, Math.sin(now * 1.3 + f.phase * 4)) * 0.9);
    });
  }
}
