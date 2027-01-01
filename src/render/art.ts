// Registers every picture with the game. All art is original and drawn in code, at two pixels per world unit.
import type Phaser from 'phaser';
import PhaserLib from 'phaser';
import { BOSSES } from '../data/bosses';
import { BIOME } from '../data/land';
import { BIOMES, type Biome } from '../sim/map';
import { openLand } from '../sim/map';
import { TRAITS } from '../data/traits';
import type { BlockKind, BossId, EnemyKind, FieldKind, Item, WeaponKind } from '../sim/types';
import { boss, BOSS_FRAMES } from './bosses';
import { FOE_FRAMES, foe, type Pose } from './foes';
import { isWild } from '../data/wilds';
import { SOIL } from './ground';
import { arrow, bloom, bolt, briar, chest, fire, heart, oldRoot, rock, seedShot, shrine, tent, tree, TREES, tuft } from './nature';
import { gearIcon, hero, leg, lookKey, weapon, type Look } from './people';
import { mixRGB, type Pix } from './pix';
import { food, mount } from './rides';
import { FOOD_IDS } from '../data/stable';
import type { MountId } from '../data/joy';
import type { LegendId } from '../data/secrets';
import {
  bath, beacon, bell, bigClock, fold, sheep, starFloor, brazier, cage, cocoon, dew, digSpot, essenceGem, firefly, folk, glimmer, house, iceBlock, iceShot, kettle, manaDrop, meteor, pillar, raceStone, smith,
  dropShot, gustShot, snare, sparkShot, spiritShot, totem, tower, treant, turretLegs, turretTop, well,
} from './places';
import { block, bossShot, egg, falling, FALLING, helperTotem, limb, mine } from './props';
import { altar, bars, board, bridge, merchant, plate, portal, prop, puddle, spring, tablet, trap, wall } from './works';

/** Shows art pixels at their size in the world. */
export const FINE = 0.5;
const ROCK_SIZES = [10, 25] as const;

function soft(size: number, stops: [number, string][], squash = 1): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = Math.round(size * squash);
  const g = canvas.getContext('2d')!;
  g.scale(1, squash);
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([at, colour]) => grad.addColorStop(at, colour));
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return canvas;
}

function sunbeam(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 70;
  canvas.height = 420;
  const g = canvas.getContext('2d')!;
  for (let x = 0; x < 70; x++) {
    const across = Math.sin((x / 69) * Math.PI) ** 2;
    const grad = g.createLinearGradient(0, 0, 0, 420);
    grad.addColorStop(0, `rgba(255,214,140,${0.34 * across})`);
    grad.addColorStop(1, 'rgba(255,190,120,0)');
    g.fillStyle = grad;
    g.fillRect(x, 0, 1, 420);
  }
  return canvas;
}

export function createArt(scene: Phaser.Scene) {
  const add = (key: string, art: Pix | HTMLCanvasElement) => scene.textures.addCanvas(key, art instanceof HTMLCanvasElement ? art : art.canvas());
  add('arrow', arrow());
  add('seed', seedShot());
  add('heart', heart());
  add('tent', tent());
  for (let i = 0; i < 3; i++) add(`briar${i}`, briar(i));
  for (let i = 0; i < 6; i++) add(`fire${i}`, fire(i));
  for (let i = 0; i < 4; i++) add(`bloom${i}`, bloom(i));
  for (let i = 0; i < 3; i++) {
    add(`orb${i}`, bolt('#fff0a0', '#ff7a30', i));
    add(`spit${i}`, bolt('#ffd0e4', '#e0487a', i));
  }
  for (const lit of [false, true]) {
    add(`shrine${+lit}`, shrine(lit));
    add(`chest${+lit}`, chest(lit));
  }
  for (const big of [false, true]) for (const bad of [false, true]) add(`root${big ? 'H' : ''}${bad ? 'B' : ''}`, oldRoot(bad, big));
  for (let r = ROCK_SIZES[0]; r <= ROCK_SIZES[1]; r++) for (let i = 0; i < 3; i++) add(`rock${r}-${i}`, rock(r, r * 7 + i * 17));
  for (const kind of ['pot', 'crate', 'crystal', 'bomb'] as const) for (const n of [0, 1]) add(`prop-${kind}${n}`, prop(kind, n));
  for (const kind of ['slime', 'fire', 'sand', 'void', 'ice', 'ink'] as FieldKind[]) for (let i = 0; i < 3; i++) add(`field-${kind}${i}`, puddle(kind, i));
  for (const state of ['rest', 'warn', 'on'] as const) for (const hot of [false, true]) add(`trap${hot ? 'F' : ''}-${state}`, trap(state, hot));
  for (const n of [0, 1] as const) {
    add(`spring${n}`, spring(!!n));
    add(`plate${n}`, plate(!!n));
    add(`portal${n}`, portal(!!n));
    add(`altar${n}`, altar(n));
    add(`merchant${n}`, merchant(n));
  }
  for (const n of [0, 1]) {
    for (let i = 0; i < 5; i++) add(`folk${i}${n}`, folk(i, n));
    add(`smith${n}`, smith(n));
    add(`bath${n}`, bath(n));
    add(`dew${n}`, dew(n));
    add(`firefly${n}`, firefly(n));
    add(`cocoon${n}`, cocoon(false, n));
    add(`glimmer${n}`, glimmer(n));
    add(`race${n}`, raceStone(!!n));
    add(`snare${n}`, snare(!!n));
    for (const on of [0, 1]) {
      add(`cage${on}${n}`, cage(!!on, n));
      add(`totem${on}${n}`, totem(!!on, n));
      add(`bell${on}${n}`, bell(!!on, n));
      add(`beacon${on}${n}`, beacon(!!on, n));
    }
    for (let k = 0; k < 4; k++) add(`brazier${k}${n}`, brazier(k, n));
    for (let k = 1; k < 5; k++) add(`pillar${k}${n}`, pillar(k, !!n));
  }
  for (let n = 0; n < 2; n++) { add(`bigclock${n}`, bigClock(!!n)); add(`starfloor${n}`, starFloor(!!n)); for (let k = 0; k < 5; k++) add(`sheep${k}${n}`, sheep(k, n)); }
  add('fold', fold());
  for (let l = 0; l < 10; l++) for (let i = 0; i < 3; i++) add(`house${l}-${i}`, house(l, i));
  for (let i = 0; i < 4; i++) add(`treant${i}`, treant(i, false));
  add('treantS', treant(0, true));
  add('turretTop', turretTop());
  add('turretLegs', turretLegs());
  add('cocoonC', cocoon(true, 0));
  add('kettle', kettle());
  add('well', well());
  add('tower', tower());
  add('dig', digSpot());
  add('meteor', meteor());
  add('iceblock', iceBlock());
  add('ice', iceShot());
  add('mana', manaDrop());
  add('essence', essenceGem());
  for (const f of FOOD_IDS) add(`food-${f}`, food(f));
  for (let i = 0; i < 3; i++) {
    add(`spark${i}`, sparkShot(i));
    add(`spirit${i}`, spiritShot(i));
    add(`drop${i}`, dropShot(i));
    add(`gust${i}`, gustShot(i));
    add(`star${i}`, bolt('#fff6c0', '#a88aff', i));
  }
  for (const kind of FALLING) add(`fall-${kind}`, falling(kind));
  for (const kind of ['rock', 'thorn', 'bone', 'anvil', 'web', 'ice', 'moon', 'root', 'coral'] as BlockKind[]) {
    for (let i = 0; i < 3; i++) add(`block-${kind}${i}`, block(kind, i, false));
    add(`block-${kind}0h`, block(kind, 0, true));
  }
  for (const b of Object.values(BOSSES)) {
    for (let i = 0; i < 3; i++) add(`shot-${b.id}${i}`, bossShot(b.id, i));
    for (const n of [0, 1]) add(`mine-${b.id}${n}`, mine(b.colour, !!n));
  }
  labels(scene);
  add('bars', bars());
  add('tablet', tablet());
  add('board', board());

  add('shadow', soft(32, [[0, 'rgba(18,12,34,.6)'], [0.6, 'rgba(18,12,34,.4)'], [1, 'rgba(18,12,34,0)']], 0.45));
  add('glow', soft(64, [[0, 'rgba(255,226,160,.9)'], [0.4, 'rgba(255,190,110,.3)'], [1, 'rgba(255,170,90,0)']]));
  add('blight', soft(256, [[0, 'rgba(52,18,72,.72)'], [0.55, 'rgba(58,20,80,.46)'], [1, 'rgba(58,20,80,0)']], 0.8));
  add('beam', sunbeam());
  const dot = document.createElement('canvas');
  dot.width = dot.height = 2;
  dot.getContext('2d')!.fillStyle = '#fff';
  dot.getContext('2d')!.fillRect(0, 0, 2, 2);
  add('dot', dot);
}

// ---- labels ----

const LETTERS = '0123456789/Lv';
/** Size of one letter in the picture, twice as large as it is shown. */
const GLYPH = { w: 14, h: 26 };
/** A small font for levels and health, and one tile for every trait. */
function labels(scene: Phaser.Scene) {
  const c = document.createElement('canvas');
  [c.width, c.height] = [LETTERS.length * GLYPH.w, GLYPH.h];
  const g = c.getContext('2d')!;
  g.font = 'bold 20px "Cascadia Mono", Consolas, monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  [...LETTERS].forEach((ch, n) => {
    const x = (n + 0.5) * GLYPH.w;
    g.save();
    g.beginPath();
    g.rect(n * GLYPH.w, 0, GLYPH.w, GLYPH.h);
    g.clip();
    g.strokeStyle = '#1b1626';
    g.lineWidth = 6;
    g.strokeText(ch, x, GLYPH.h / 2 + 1, GLYPH.w);
    g.fillStyle = '#fff';
    g.fillText(ch, x, GLYPH.h / 2 + 1, GLYPH.w - 2);
    g.restore();
  });
  scene.textures.addCanvas('digits', c)!.setFilter(PhaserLib.Textures.FilterMode.LINEAR);
  scene.cache.bitmapFont.add('digits', PhaserLib.GameObjects.RetroFont.Parse(scene, { image: 'digits', width: GLYPH.w, height: GLYPH.h, chars: LETTERS, charsPerRow: LETTERS.length, 'offset.x': 0, 'offset.y': 0, 'spacing.x': 0, 'spacing.y': 0, lineSpacing: 0 } as never));
  for (const [id, t] of Object.entries(TRAITS)) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 36;
    const p = tile.getContext('2d')!;
    const colour = '#' + t.colour.toString(16).padStart(6, '0');
    p.fillStyle = '#1b1626'; p.fillRect(2, 0, 32, 36); p.fillRect(0, 2, 36, 32);
    p.fillStyle = colour; p.fillRect(3, 3, 30, 30);
    p.fillStyle = 'rgba(27,22,38,.78)'; p.fillRect(5, 5, 26, 26);
    p.fillStyle = colour;
    p.font = 'bold 24px "Microsoft JhengHei", "PingFang TC", "Noto Sans TC", sans-serif';
    p.textAlign = 'center';
    p.textBaseline = 'middle';
    p.fillText(t.name, 18, 19);
    scene.textures.addCanvas(`trait-${id}`, tile)!.setFilter(PhaserLib.Textures.FilterMode.LINEAR);
  }
}

/** Trees, walls and grass of the regions somebody is about to see. */
export function landArt(scene: Phaser.Scene, biomes: Iterable<Biome>) {
  const add = (key: string, paint: () => Pix) => need(scene, key, paint);
  for (const b of biomes) {
    const n = BIOMES.indexOf(b);
    TREES[b].forEach((t, i) => add(`tree-${b}-${i}`, () => tree(t, 100 + n * 10 + i)));
    for (let i = 0; i < 4; i++) add(`wall-${b}-${i}`, () => wall(b, i));
    const s = SOIL[b];
    add(`tuft-${b}-0`, () => tuft(200 + n * 2, mixRGB(s.mid, s.warm, 0.25)));
    add(`tuft-${b}-1`, () => tuft(211 + n * 2, mixRGB(s.mid, s.warm, 0.75)));
  }
}

export const bridgeArt = (scene: Phaser.Scene, len: number, stone: boolean) => need(scene, `bridge${len}${stone ? 's' : ''}`, () => bridge(len, stone));

export const bossArt = (scene: Phaser.Scene, id: BossId, pose: Pose, frame: number, form: number) =>
  need(scene, `boss-${id}-${pose}${frame % BOSS_FRAMES}f${form}`, () => boss(id, pose, frame % BOSS_FRAMES, form));

// Characters come in many looks, so their pictures are only drawn when somebody needs them.

const need = (scene: Phaser.Scene, key: string, paint: () => Pix) => {
  if (!scene.textures.exists(key)) scene.textures.addCanvas(key, paint().canvas());
  return key;
};

/** Frame -1 stands still. */
export const heroArt = (scene: Phaser.Scene, id: 0 | 1, look: Look, back: boolean, frame: number) =>
  need(scene, `hero${id}${lookKey(look)}${back ? 'b' : 'f'}${frame}`, () => hero(id, look, back, frame));

export const weaponArt = (scene: Phaser.Scene, item: { kind?: WeaponKind; rarity: number; legend?: LegendId }) =>
  need(scene, `weapon-${item.legend ?? item.kind}${item.rarity}`, () => weapon(item.kind!, item.rarity, item.legend));

export const legArt = (scene: Phaser.Scene, id: 0 | 1) => need(scene, `leg${id}`, () => leg(id));

export const mountArt = (scene: Phaser.Scene, id: MountId, frame: number, rank = 0) => need(scene, `mount-${id}${frame}r${rank}`, () => mount(id, frame, rank));

/** Helpers of a boss look like their owner. */
export const helperArt = (scene: Phaser.Scene, kind: 'egg' | 'totem' | 'arm', colour: number, stage: number, pose: Pose, frame: number) => {
  const f = frame % FOE_FRAMES;
  if (kind === 'egg') return need(scene, `egg-${colour}-${f}${pose === 'wind' ? 'c' : ''}`, () => egg(colour, f, pose === 'wind'));
  if (kind === 'totem') return need(scene, `ctotem-${stage}-${f}${pose === 'wind' ? 'h' : ''}`, () => helperTotem(stage, f, pose === 'wind'));
  return need(scene, `arm-${colour}-${pose}${f}`, () => limb(colour, pose === 'odd' ? 'move' : pose, f));
};

export const foeArt = (scene: Phaser.Scene, kind: EnemyKind, biome: Biome, pose: Pose, frame: number) =>
  need(scene, `${kind}-${isWild(kind) ? 'own' : biome}-${pose}${frame % FOE_FRAMES}`, () => foe(kind, biome, pose, frame % FOE_FRAMES));

/** The enemy pictures one land needs, as small jobs to be done one per frame before anyone meets them. */
export function foeJobs(scene: Phaser.Scene, land: number): (() => void)[] {
  const jobs: (() => void)[] = [];
  const poses = ['move', 'wind', 'act'] as const;
  const more = new Set<EnemyKind>(['puppet', 'puffer', 'turtle', 'roller', 'maw', 'tile']);
  const wanted = new Set<string>();
  if (land < 0) for (const biome of BIOMES.slice(0, 5)) for (const kind of ['moss', 'thorn', 'stump', 'horn', 'wisp']) wanted.add(`${kind}|${biome}`);
  else {
    const { plan, packs, biomeAt } = openLand(land);
    for (const p of packs) for (const kind of [...p.kinds, ...BIOME[biomeAt(p)].crowd]) wanted.add(`${kind}|${biomeAt(p)}`);
    for (const s of [...plan.sites, ...plan.altars]) for (const w of s.waves) for (const kind of [...Object.keys(w.foes ?? {}), ...(w.elites ?? []).map((e) => e.kind)]) wanted.add(`${kind}|${biomeAt(s)}`);
    for (const s of plan.sites) for (const id of s.waves.flatMap((w) => w.bosses ?? [])) for (let form = 0; form <= BOSSES[id].forms.length; form++) for (const pose of poses) for (let f = 0; f < BOSS_FRAMES; f++) jobs.push(() => bossArt(scene, id, pose, f, form));
  }
  for (const key of wanted) {
    const [kind, biome] = key.split('|') as [EnemyKind, Biome];
    for (const pose of more.has(kind) ? [...poses, 'odd' as const] : poses) for (let f = 0; f < FOE_FRAMES; f++) jobs.push(() => foeArt(scene, kind, biome, pose, f));
  }
  return jobs.reverse();
}

/** Bag picture as a texture, for things lying on the ground. */
export function itemArt(scene: Phaser.Scene, item: Item) {
  if (item.kind) return weaponArt(scene, item);
  const key = `item-${item.base}${item.rarity}`;
  if (!scene.textures.exists(key)) scene.textures.addCanvas(key, gearIcon(item).canvas());
  return key;
}
