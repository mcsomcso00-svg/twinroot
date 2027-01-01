import Phaser from 'phaser';
import type { Mood } from './audio/music';
import { Sound } from './audio/sound';
import { Tip } from './ui/tip';
import { Input } from './input/input';
import { KEYS } from './input/keys';
import { onPinch } from './input/pinch';
import { holdStill, isTouch } from './input/touch';
import { cleanCode, Room } from './net/room';
import { GameScene } from './render/scene';
import { PARTY } from './data/joy';
import { WAITS } from './data/jokes';
import { LANDS } from './data/land';
import { cameHome, OpenWorld, type Save } from './sim/openworld';
import { carryOut, type Give } from './sim/orders';
import { World } from './sim/world';
import { choose, chosen, loadGame, storeGame, wipeGame } from './save';
import { Book } from './ui/book';
import { idleCommand, type Command } from './sim/types';
import { Hud } from './ui/hud';
import { Menu } from './ui/menu';
import { Minimap } from './ui/minimap';
import { clampZoom, keepSettings, settings } from './ui/settings';
import { NET, TEXT, TOUCH } from './ui/strings';
import { Touch } from './ui/touch';
import './ui/style.css';

const arena = new URLSearchParams(location.search).get('mode') === 'arena';
const open = arena ? null : new OpenWorld(Date.now(), loadGame());
const world = open ?? new World(Date.now());
const sound = new Sound();
sound.volume = settings.volume;
sound.music.volume = settings.music;
const scene = new GameScene();
const surface = document.getElementById('game')!;
const hudRoot = document.getElementById('hud')!;
const fingers = isTouch();
document.body.classList.toggle('fingers', fingers);

/** On two devices an order goes through the shared line of steps. On one it is simply done. */
const give: Give = (id, name, args, then) => {
  if (room?.step) { room.step.give(id, name, args, then); return; }
  const result = carryOut(world, id, name, args);
  then?.(result as never);
};

/** Which room this tab was a guest in. After reloading the page it goes straight back. */
const VISIT = 'twinroot-visit';

const room = open && new Room(open, {
  changed: () => {
    menu.refresh('online');
    hud.refresh();
    // The friend's world cannot be kept, so a guest who is turned away goes back to their own journey.
    if (room!.state === 'off' && room!.me === 1 && visiting) setTimeout(leaveRoom, 2500);
  },
  hero: () => {
    if (!visiting) own = open.save();
    return open.character(visiting ? 1 : 0);
  },
  started: () => {
    // The guest plays in the host's world. Only the hero they brought along is kept, in their own journey.
    if (room!.me === 1) { visiting = true; sessionStorage.setItem(VISIT, room!.code); }
    input.settle(room!.me, fingers ? 'touch' : 'kbm');
    scene.focus = book.only = hud.only = room!.me;
    if (minimap) minimap.only = room!.me;
    book.hide();
    minimap?.hide();
    menu.hide();
    const { level } = open.players[room!.me];
    const might = open.might(open.players[room!.me]);
    hud.say(NET.came, NET.cameAbout);
    // Told once the land has been introduced.
    if (level !== might) setTimeout(() => { if (room!.playing) hud.say(NET.near(level, might), NET.nearAbout); }, 7500);
    keep();
  },
  parted: () => {
    if (room!.me === 1) { menu.show('online'); return; }
    input.settle(null, fingers ? 'touch' : 'kbm');
    scene.focus = book.only = hud.only = null;
    if (minimap) minimap.only = null;
    book.hide();
    open.farewell();
    hud.say(NET.gone, NET.goneAbout);
    keep();
  },
});
const minimap = open && new Minimap(hudRoot, open, give, () => { input.clear(); keep(); });
let saveIn = 0;
let saving = true;
/** True once this device has gone over to a friend's world, and the journey that was left behind. */
let visiting = false;
let own: Save | null = null;

const hud = new Hud(hudRoot, {
  newCycle,
  onward: () => give(me(), 'onward', []),
  controls: () => menu.show('controls'),
  help: () => menu.show('help'),
  online: () => menu.show('online'),
  backup: () => menu.show('backup'),
  pick,
  start: () => { wide(); input.touch(); input.confirm(); },
  duel: (id, no) => {
    give(id, 'duel', [no]);
    // At one keyboard nobody has to be asked: they sit next to each other.
    if (!room?.step && !no) give(id ? 0 : 1, 'duel', [false]);
  },
});

/** Who gives the orders on this device when it does not matter who. */
const me = (): 0 | 1 => room?.step ? room.me : 0;

/** Phones have little room to spare, so the bars of the browser go away. */
function wide() {
  if (!fingers || document.fullscreenElement) return;
  void document.documentElement.requestFullscreen?.().then(() => (screen.orientation as unknown as { lock?(o: string): Promise<void> }).lock?.('landscape')).catch(() => { /* Not every phone allows it. */ });
  void navigator.wakeLock?.request('screen').catch(() => { /* The screen may go dark then. */ });
}

/** Goes on with another of the three characters. */
function pick(n: number) {
  if (!open || visiting || room?.step || n === chosen()) return;
  keep();
  choose(n);
  book.hide();
  minimap?.hide();
  open.become(loadGame(), Date.now());
  input.slots.forEach((d, i) => { if (d) open.join(i as 0 | 1); });
  hud.restart();
  menu.refresh('online');
}

function newCycle() {
  give(me(), 'newCycle', [], () => keep());
  resume();
}

const input: Input = new Input(surface, KEYS, {
  aimAt: (slot, x, y) => scene.aimAt(slot, x, y),
  onJoin: (slot) => world.join(slot),
  onLeave: (slot) => leave(slot),
  onPause: () => {
    if (book.open) book.hide();
    else if (minimap?.big) minimap.hide();
    else if (!menu.open) menu.show();
    else if (!menu.back()) resume();
  },
  onMap: () => { if (!menu.open) minimap?.show(); },
  onMenu: (slot) => { if (!menu.open && world.phase !== 'won' && world.phase !== 'lost') book.show(slot); },
  inPlay: () => world.phase === 'fight' || world.phase === 'rest' || world.phase === 'explore',
});

const menu = new Menu(hudRoot, world, input, KEYS, {
  resume: () => resume(),
  restart: () => { give(me(), 'reset', []); resume(); },
  room,
  joinRoom: (code, back) => { wide(); keep(); void room!.join(code, back); },
  keep: () => keep(),
  /** The page starts again with whatever has just been put in place, and must not write over it on the way out. */
  reload: () => { saving = false; location.reload(); },
  openRoom: () => { wide(); void room!.open(); },
  leaveRoom,
  pick,
  give: (name, args) => give(me(), name, args),
  leave: (slot) => { leave(slot); resume(); },
  switchMode: () => {
    keep();
    // Keeps everything else in the address, so a test page stays a test page.
    const query = new URLSearchParams(location.search);
    if (arena) query.delete('mode'); else query.set('mode', 'arena');
    location.search = query.toString();
  },
  newCycle,
  newGame: () => {
    saving = false;
    wipeGame();
    location.reload();
  },
  volume: () => { sound.volume = settings.volume; sound.music.volume = settings.music; },
  keysChanged: () => hud.refresh(),
  visit: (land, site) => give(me(), 'visit', [land, site], (ok) => { if (ok) resume(); }),
});

const book = new Book(hudRoot, world, input.slots, give, () => { input.clear(); keep(); });
new Tip(document.body);
const touch = new Touch(hudRoot, [
  [TOUCH.menu, () => menu.show()],
  [TOUCH.bag, () => { const at = input.slots.indexOf('touch'); if (at >= 0) book.show(at as 0 | 1); }],
  [TOUCH.map, () => minimap?.show()],
]);

if (fingers) holdStill([surface, ...hudRoot.querySelectorAll<HTMLElement>('.touch .zone, .tk')]);

// ---- how close the view is ----

const scope = document.createElement('div');
scope.className = 'scope';
hudRoot.append(scope);
let scopeOff = 0;
function zoomBy(by: number) {
  settings.zoom = clampZoom(settings.zoom * by);
  // A full view is easy to find again.
  scope.textContent = TEXT.zoom(Math.round(settings.zoom * 100));
  scope.classList.add('on');
  clearTimeout(scopeOff);
  scopeOff = window.setTimeout(() => { scope.classList.remove('on'); keepSettings(); }, 900);
}
onPinch(document.body, {
  zoom: zoomBy,
  begin: () => touch.letGo(),
  ready: () => !menu.open && !book.open && !minimap?.big && world.phase !== 'lobby',
}, 'button, input, .tk, .minimap, .lobby, .atlas, .book, .pause');
addEventListener('keydown', (e) => {
  const by = { Equal: 1.15, NumpadAdd: 1.15, Minus: 1 / 1.15, NumpadSubtract: 1 / 1.15 }[e.code];
  if (!by || e.ctrlKey || e.metaKey || menu.open || book.open || (e.target as Element).matches?.('input')) return;
  if (Object.values(KEYS.binds).some((b) => Object.values(b).some((codes) => codes.includes(e.code)))) return;
  if (minimap?.big) minimap.zoom(by);
  else if (world.phase !== 'lobby') zoomBy(by);
});

const curtain = document.getElementById('loading')!;
let joke = '';
/** Building a land keeps the page busy for some seconds. This says why. */
function drawCurtain() {
  const go = open?.leaving;
  curtain.style.display = go ? 'grid' : 'none';
  if (!go) { joke = ''; return; }
  joke ||= WAITS[Math.floor(Math.random() * WAITS.length)];
  curtain.lastElementChild!.textContent = `${go.to === open!.landIndex ? '根在等你…' : `正在前往${LANDS[go.to].name}…`}　${joke}`;
}

const TUNE_OF: Record<string, Mood> = { '草': 'grass', '木': 'wood', '水': 'water', '日': 'sun', '月': 'moon', '火': 'fire', '暗': 'dark', '時': 'time', '夢': 'dream', '星': 'star' };
let battle = 0;
/** What the music should be like right now. */
function mood(): Mood {
  if (world.phase === 'lobby') return 'title';
  if (open?.party) return open.party.t < PARTY.dance ? 'dance' : 'victory';
  if (open?.duel && open.duel.state !== 'ask') return open.duel.state === 'over' ? 'victory' : 'boss';
  const [lord] = world.lords;
  if (lord) return lord.stage > 0 ? 'rage' : 'boss';
  const calm = open ? TUNE_OF[open.plan.element] ?? 'grass' : 'grass';
  // Fights begin at once, but the music stays a while so that it does not jump back and forth.
  const near = world.enemies.filter((e) => e.awake && !e.hidden && world.players.some((p) => p.active && Math.hypot(e.x - p.x, e.y - p.y) < 420)).length;
  if (world.phase === 'fight' || near >= 2) battle = performance.now() + 6000;
  return performance.now() < battle ? 'fight' : calm;
}

function leaveRoom() {
  const guest = room!.me === 1 && visiting;
  const partner = room!.playing && room!.me === 0;
  keep();
  room!.close();
  if (guest) {
    sessionStorage.removeItem(VISIT);
    // Back to their own journey.
    const u = new URL(location.href);
    u.searchParams.delete('room');
    setTimeout(() => location.replace(u.href), 350);
    return;
  }
  if (partner) { input.settle(null, fingers ? 'touch' : 'kbm'); scene.focus = book.only = hud.only = null; if (minimap) minimap.only = null; open!.farewell(); keep(); }
  menu.refresh('online');
}

function leave(slot: 0 | 1) {
  // A gamepad that is unplugged does not end a game with someone far away.
  if (room?.step) { input.slots[slot] = fingers ? 'touch' : 'kbm'; return; }
  world.leave(slot);
  input.release(slot);
}

function resume() {
  menu.hide();
  input.clear();
  keep();
}

/** Things nobody wants to do twice. */
const WORTH_KEEPING = new Set(['shrine', 'chest', 'cleanse', 'level', 'travel', 'altar', 'task', 'feature', 'rematch', 'mount', 'title', 'skin', 'secret', 'trade']);

function keep() {
  if (!open || !saving) return;
  if (!visiting) storeGame(open.save());
  else if (own && open.players[1].visitor) storeGame(own = cameHome(own, open.character(1)));
}

addEventListener('keydown', () => sound.unlock());
addEventListener('mousedown', () => sound.unlock());
addEventListener('touchend', () => sound.unlock());
addEventListener('blur', () => { if (!room?.step && !book.open && !menu.open && !minimap?.big && (world.phase === 'fight' || world.phase === 'explore')) menu.show(); });
addEventListener('pagehide', keep);
document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); });

/** One frame while the other player is at another device. Nothing pauses: looking into the bag leaves this hero standing still. */
function online(delta: number, line: NonNullable<Room['step']>) {
  let cmds: [Command, Command] = [idleCommand(), idleCommand()];
  if (book.open || minimap?.big) {
    const navs = input.navigate(delta);
    if (book.open) book.step(navs);
    else minimap!.step(navs);
  } else {
    cmds = input.poll(delta);
    if (menu.open) cmds = [idleCommand(), idleCommand()];
  }
  saveIn -= delta;
  if (saveIn <= 0) { saveIn = 10; keep(); }
  return {
    cmds, paused: false, consumed: () => {},
    run: () => {
      line.frame(delta, () => cmds[room!.me], () => input.consumed(cmds));
      room!.watch();
      hud.waits = line.waited > 0.7;
      return line.blend;
    },
  };
}

/** Phones draw more points than they say. Two for each is enough to look sharp. */
const fine = () => Math.max(1, Math.min(2, devicePixelRatio || 1));
/** The size of the page itself. The size of the window (innerWidth) shrinks on iPhones as soon as someone zooms in. */
const pageSize = () => [surface.clientWidth, surface.clientHeight];
let shape = '';
/** Phones report a new size late, or not at all, after they were turned. So it is compared on every frame. */
function fit() {
  const [w, h] = pageSize();
  const now = `${w}x${h}x${fine()}`;
  if (now === shape) return;
  shape = now;
  game.scale.setZoom(1 / fine());
  game.scale.resize(Math.round(w * fine()), Math.round(h * fine()));
}
const game = new Phaser.Game({
  type: Phaser.WEBGL,
  parent: surface,
  backgroundColor: '#1b1626',
  pixelArt: true,
  scale: fingers
    ? { mode: Phaser.Scale.NONE, width: Math.round(pageSize()[0] * fine()), height: Math.round(pageSize()[1] * fine()), zoom: 1 / fine() }
    : { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
  audio: { noAudio: true },
  input: { keyboard: false, mouse: false, touch: false, gamepad: false },
  banner: false,
});
game.scene.add('game', scene, true, {
  world,
  hooks: {
    frame: (delta: number) => {
      if (room?.step) return online(delta, room.step);
      if (book.open || minimap?.big) {
        const navs = input.navigate(delta);
        if (book.open) book.step(navs);
        else minimap!.step(navs);
        return { cmds: [idleCommand(), idleCommand()], paused: true, consumed: () => {} };
      }
      const cmds = input.poll(delta);
      saveIn -= delta;
      if (saveIn <= 0) { saveIn = 10; keep(); }
      return { cmds, paused: menu.open || book.open || !!minimap?.big, consumed: () => input.consumed(cmds) };
    },
    event: (e: World['events'][number]) => {
      sound.play(e);
      hud.event(e, world);
      if (e.type === 'atlas') minimap?.show();
      if (WORTH_KEEPING.has(e.type)) keep();
    },
    afterFrame: () => {
      if (fingers) fit();
      hud.update(world, input.slots);
      sound.music.play(mood());
      sound.music.update();
      const at = input.slots.indexOf('touch');
      touch.update(world, at < 0 ? null : (at as 0 | 1), menu.open || book.open || !!minimap?.big);
      minimap?.draw();
      drawCurtain();
    },
  },
});

// A link from a friend leads straight into their room.
const invited = cleanCode(new URLSearchParams(location.search).get('room') ?? '');
if (room && invited) {
  menu.show('online');
  if (sessionStorage.getItem(VISIT) === invited) void room.join(invited);
  else { room.code = invited; menu.refresh('online'); }
}

// Lets browser checks look inside the running game. Removed from release builds.
if (import.meta.env.DEV) Object.assign(window, { __game: { world, input, open, game, scene, minimap, book, menu, hud, KEYS, room, give, touch } });
