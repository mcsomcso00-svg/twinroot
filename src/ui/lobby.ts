// The first screen: the title, who plays with what, and how to begin.
import type { Device } from '../input/input';
import { logo, paintEvening } from './title';
import { hero, lookOf } from '../render/people';
import { begun, OpenWorld } from '../sim/openworld';
import type { World } from '../sim/world';
import { button, el, picture } from './dom';
import { isTouch } from '../input/touch';
import { chosen, loadGame, SLOTS } from '../save';
import { LANDS } from '../data/land';
import { ACTIONS, DEVICE_NAMES, joinWays, keyLabels, MENU, TEXT } from './strings';

export const deviceName = (d: Device) => DEVICE_NAMES[d.startsWith('pad') ? 'pad' : (d as 'kbm' | 'kb2' | 'touch')];

/** What the evening was painted for last, so that it is only painted again when something moved. */
let painted = '';
const evening = document.createElement('canvas');
evening.className = 'evening';

export interface LobbyActions { controls(): void; help(): void; online(): void; backup(): void; pick(n: number): void; start(): void }
export function lobby(w: World, slots: [Device | null, Device | null], actions: LobbyActions): HTMLElement {
  const box = el('div', 'front');
  const open = w instanceof OpenWorld;
  const saved = open && w.time > 60;
  const name = el('header');
  name.append(logo(TEXT.title), el('p', 'motto', TEXT.subtitle));
  const menu = el('nav', 'titlemenu');
  const go = button('', () => actions.start(), 'start');
  go.append(el('b', '', saved ? TEXT.onward : TEXT.begin), el('small', '', isTouch() ? TEXT.tapToPlay : TEXT.enterToPlay));
  menu.append(go);
  if (open) menu.append(button(MENU.online, () => actions.online(), 'far'));
  const more = el('div', 'more');
  more.append(button(MENU.controls, () => actions.controls()), button(MENU.help, () => actions.help()));
  if (open) more.append(button(MENU.backup, () => actions.backup()));
  menu.append(more);
  box.append(evening, name);
  if (open) box.append(stage(w, actions.pick));
  box.append(menu, seats(slots, w));
  requestAnimationFrame(() => dusk(box));
  return box;
}

/** The evening follows the place where the characters stand. */
function dusk(box: HTMLElement) {
  if (!box.isConnected) return;
  // The page may be enlarged on big screens; the picture is measured in its own units.
  const [width, height] = [box.offsetWidth, box.offsetHeight];
  const all = [...box.querySelectorAll<HTMLElement>('.stage button')];
  const rim = box.querySelector<HTMLElement>('.stage .stand');
  let y = rim ? rim.offsetHeight : 0;
  const from = (node: HTMLElement): [number, number] => { let [x, top] = [0, 0]; for (let n: HTMLElement | null = node; n && n !== box; n = n.offsetParent as HTMLElement | null) { x += n.offsetLeft; top += n.offsetTop; } return [x, top]; };
  y = rim ? y + from(rim)[1] : height * 0.6;
  const lights = all.map((b) => ({ x: from(b)[0] + b.offsetWidth / 2, on: b.classList.contains('on') }));
  const key = [width, height, Math.round(y), ...lights.map((l) => `${Math.round(l.x)}${l.on}`)].join();
  if (key === painted || !width) return;
  painted = key;
  paintEvening(evening, width, height, y / height, lights);
}
addEventListener('resize', () => { const box = evening.parentElement; if (box) requestAnimationFrame(() => dusk(box)); });

/** The three characters stand on the edge of the land. Their names are written below the ground. */
function stage(w: OpenWorld, pick: (n: number) => void): HTMLElement {
  const row = el('div', 'stage');
  for (const n of SLOTS) {
    const now = n === chosen();
    const save = now ? w.save() : loadGame(n);
    const some = begun(save);
    const b = button('', () => pick(n), now ? 'on' : '');
    b.setAttribute('aria-pressed', String(now));
    const stand = el('span', 'stand');
    if (some || now) stand.append(picture(hero(0, lookOf(save!.heroes[0]), false, -1).canvas().toDataURL(), ''));
    else stand.append(el('i', 'sprout'));
    const plate = el('span', 'plate');
    plate.append(el('b', '', TEXT.hero(n)), el('em', '', some ? `${TEXT.level(save.level)}${TEXT.cycle(save.cycle)}` : TEXT.heroNew));
    if (some) plate.append(el('small', '', TEXT.land(LANDS[save.land].element, LANDS[save.land].name)));
    b.append(stand, plate);
    row.append(b);
  }
  return row;
}

/** Who is in, and how the other one joins. */
function seats(slots: [Device | null, Device | null], w: World): HTMLElement {
  const row = el('div', 'seats');
  slots.forEach((device, i) => {
    const seat = el('div', `seat p${i + 1}${device ? ' in' : ''}`);
    const words = el('div');
    words.append(el('b', '', TEXT.player[i]), el('span', '', device ? `${deviceName(device)}　${TEXT.ready}` : TEXT.open));
    seat.append(picture(hero(i as 0 | 1, lookOf(w.players[i].hero), false, -1).canvas().toDataURL(), 'face'), words);
    if (!device) {
      const ways = el('dl');
      for (const [d, how] of joinWays()) if (!slots.includes(d)) { const line = el('div'); line.append(el('dt', '', deviceName(d)), el('dd', '', how)); ways.append(line); }
      seat.append(ways);
    }
    row.append(seat);
  });
  return row;
}

/** The three characters to choose from. The one being played is shown as it is right now. */
export function characters(w: OpenWorld, pick: (n: number) => void): HTMLElement {
  const row = el('div', 'heroes');
  for (const n of SLOTS) {
    const now = n === chosen();
    const save = now ? w.save() : loadGame(n);
    const some = begun(save);
    const b = button('', () => pick(n), now ? 'on' : '');
    b.setAttribute('aria-pressed', String(now));
    const words = el('span');
    words.append(el('b', '', TEXT.hero(n)), el('small', '', some ? `${TEXT.level(save.level)}${TEXT.cycle(save.cycle)}` : TEXT.heroNew));
    if (some) words.append(el('small', 'where', TEXT.land(LANDS[save.land].element, LANDS[save.land].name)));
    if (some) b.append(picture(hero(0, lookOf(save.heroes[0]), false, -1).canvas().toDataURL(), 'stand'));
    else b.append(el('i', 'plus', '＋'));
    b.append(words);
    row.append(b);
  }
  return row;
}

export function controlCards(slots: [Device | null, Device | null], w?: World): HTMLElement {
  const row = el('div', 'cards');
  slots.forEach((device, i) => {
    const card = el('div', `card p${i + 1}${device ? '' : ' free'}`);
    const top = el('div', 'who');
    if (w) top.append(picture(hero(i as 0 | 1, lookOf(w.players[i].hero), false, -1).canvas().toDataURL(), 'stand'));
    const name = el('div');
    name.append(el('strong', '', TEXT.player[i]), el('span', 'device', device ? deviceName(device) : TEXT.open));
    top.append(name);
    card.append(top);
    const list = el('dl', device ? 'keys' : 'join');
    if (device) {
      const keys = keyLabels(device);
      for (const [action, label] of ACTIONS) { const d = el('div'); const dd = el('dd'); dd.append(el('kbd', '', keys[action])); d.append(el('dt', '', label), dd); list.append(d); }
    } else for (const [d, how] of joinWays()) if (!slots.includes(d)) { const line = el('div'); line.append(el('dt', '', deviceName(d)), el('dd', '', how)); list.append(line); }
    card.append(list);
    row.append(card);
  });
  return row;
}
