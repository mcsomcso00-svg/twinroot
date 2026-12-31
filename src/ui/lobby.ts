// The first screen: the title, who plays with what, and how to begin.
import type { Device } from '../input/input';
import { hash } from '../sim/noise';
import { hero, lookOf } from '../render/people';
import { begun, OpenWorld } from '../sim/openworld';
import type { World } from '../sim/world';
import { button, el, picture } from './dom';
import { isTouch } from '../input/touch';
import { chosen, loadGame, SLOTS } from '../save';
import { LANDS } from '../data/land';
import { ACTIONS, DEVICE_NAMES, joinWays, keyLabels, MENU, NET, TEXT, TOUCH } from './strings';

export const deviceName = (d: Device) => DEVICE_NAMES[d.startsWith('pad') ? 'pad' : (d as 'kbm' | 'kb2' | 'touch')];

let logoUrl = '';
/** The two characters of the title, set small and enlarged so their edges are pixels, with roots growing out below. */
function logo(): HTMLImageElement {
  if (!logoUrl) {
    const [w, h] = [176, 92];
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.font = '900 60px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#fff';
    g.fillText('雙', 48, 34);
    g.fillText('根', 128, 34);
    const from = g.getImageData(0, 0, w, h).data;
    const solid = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) solid[i] = from[i * 4 + 3] > 120 ? 1 : 0;
    // Roots: thin lines that wander down from the feet of both characters and meet in the middle.
    for (let n = 0; n < 12; n++) {
      let x = n < 6 ? 28 + n * 9 : 102 + (n - 6) * 9;
      for (let y = 60; y < 64 + hash(n, 1, 3) * 24; y++) {
        x += (hash(n, y, 5) - 0.5) * 1.9 + (n < 6 ? 0.45 : -0.45);
        for (let d = 0; d < (y < 72 ? 2 : 1); d++) { const at = y * w + Math.round(x) + d; if (y < h) solid[at] = 2; }
      }
    }
    const image = g.createImageData(w, h);
    const mix = (a: number[], b: number[], k: number) => a.map((v, i) => v + (b[i] - v) * k);
    const put = (x: number, y: number, rgb: number[]) => image.data.set([...rgb.map(Math.round), 255], (y * w + x) * 4);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const at = y * w + x;
      if (!solid[at]) {
        if (solid[at - 1] || solid[at + 1] || solid[at - w] || solid[at + w] || solid[at - w - 1] || solid[at - w + 1]) put(x, y, [27, 22, 38]);
        continue;
      }
      const side = Math.max(0, Math.min(1, (x - 70) / 36));
      let rgb = mix([255, 176, 74], [79, 214, 196], side);
      if (solid[at] === 2) rgb = mix(rgb, [90, 58, 60], Math.min(0.75, (y - 58) / 32));
      else if (!solid[at - w]) rgb = mix(rgb, [255, 255, 255], 0.6);
      else if (!solid[at + w] || y > 50) rgb = mix(rgb, [70, 34, 70], 0.32);
      put(x, y, rgb);
    }
    g.putImageData(image, 0, 0);
    logoUrl = c.toDataURL();
  }
  const img = picture(logoUrl, 'logo');
  img.alt = TEXT.title;
  return img;
}

export function lobby(w: World, slots: [Device | null, Device | null], actions: { controls(): void; help(): void; online(): void; backup(): void; pick(n: number): void; start(): void }): HTMLElement {
  const box = el('div', 'lobby');
  const any = slots.some(Boolean);
  const saved = w instanceof OpenWorld && w.time > 60;
  box.append(logo(), el('p', 'sub', TEXT.subtitle));
  if (w instanceof OpenWorld) box.append(characters(w, actions.pick));
  box.append(controlCards(slots, w));
  if (isTouch()) box.append(button(NET.first, () => actions.start(), 'first big'));
  else box.append(el('p', any ? 'go' : 'go still', any ? (saved ? TEXT.startSaved : TEXT.start) : '先按下任一組的攻擊或閃避鍵加入'));
  const row = el('div', 'row');
  if (w instanceof OpenWorld) row.append(button(MENU.online, () => actions.online(), 'first'));
  row.append(button(MENU.controls, () => actions.controls()), button(MENU.help, () => actions.help()));
  if (w instanceof OpenWorld) row.append(button(MENU.backup, () => actions.backup()));
  box.append(row, el('p', 'sub dim', isTouch() ? TOUCH.turn : TEXT.startSub));
  return box;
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
