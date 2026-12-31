// The ending: a picture of the morning after, a few lines, and what both players did.
import { hash } from '../sim/noise';
import { hero, lookOf } from '../render/people';
import { oldRoot, tree, TREES } from '../render/nature';
import type { OpenWorld } from '../sim/openworld';
import type { Player } from '../sim/types';
import { ENDING, TEXT } from './strings';

const [W, H] = [480, 200];

function el(tag: string, cls = '', text = ''): HTMLElement {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
}

/** Sunrise over the first forest, with everyone who made it there. */
function painting(players: Player[]): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d')!;
  ['#3a2f6a', '#5a3f82', '#8a5290', '#c46a8a', '#f0907a', '#ffb87a', '#ffd896'].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * 20, W, H); });
  g.fillStyle = '#fff0c0';
  g.beginPath();
  g.arc(W / 2, 132, 40, 0, Math.PI * 2);
  g.fill();
  for (let i = 0; i < 50; i++) { g.fillStyle = `rgba(255,255,255,${0.2 + hash(i, 1, 7) * 0.6})`; g.fillRect(Math.floor(hash(i, 2, 7) * W), Math.floor(hash(i, 3, 7) * 62), 1, 1); }
  const hill = (base: number, tall: number, colour: string, seed: number) => {
    g.fillStyle = colour;
    for (let x = 0; x < W; x += 2) { const y = Math.round(base - Math.sin(x * 0.016 + seed) * tall - Math.sin(x * 0.041 + seed * 2) * tall * 0.4); g.fillRect(x, y, 2, H - y); }
  };
  const stand = (img: HTMLCanvasElement, x: number, foot: number, k = 1, flip = false) => {
    g.save();
    g.translate(x, foot);
    g.scale(flip ? -k : k, k);
    g.drawImage(img, -img.width / 2, -img.height);
    g.restore();
  };
  g.imageSmoothingEnabled = false;
  hill(138, 12, '#7a5a8e', 1);
  hill(152, 9, '#4f6a7c', 3);
  const kinds = [...TREES.meadow, ...TREES.amber];
  for (let i = 0; i < 16; i++) if (Math.abs(i - 7.5) > 2.2) stand(tree(kinds[i % kinds.length], i + 3).canvas(), i * 32 + hash(i, 5, 7) * 12, 172 + hash(i, 6, 7) * 8, 0.62 + hash(i, 7, 7) * 0.2, i % 2 > 0);
  hill(172, 4, '#5c8a4a', 5);
  const root = oldRoot(false, true).canvas();
  stand(root, W / 2, 184, Math.min(1, 150 / root.height));
  g.fillStyle = '#79ac54';
  for (let i = 0; i < 260; i++) g.fillRect(Math.floor(hash(i, 8, 7) * W), 180 + Math.floor(hash(i, 9, 7) * 20), 1, 2 + Math.floor(hash(i, 10, 7) * 2));
  players.forEach((p, i) => stand(hero(p.id, lookOf(p.hero), false, -1).canvas(), W / 2 + (players.length < 2 ? -64 : i ? 66 : -66), 196, 1, i > 0));
  return canvas;
}

/** One line for each player, never the same one twice. */
export function titles(players: Player[]): string[] {
  const top = (key: 'damage' | 'kills' | 'revives' | 'downs') => Math.max(...players.map((p) => p.stats[key]));
  const used = new Set<string>();
  return players.map((p) => {
    const s = p.stats;
    const fits: string[] = [];
    if (s.downs === 0) fits.push(ENDING.titles.unbroken);
    if (s.revives > 0 && s.revives === top('revives')) fits.push(ENDING.titles.helper);
    if (s.damage === top('damage')) fits.push(ENDING.titles.strongest);
    if (s.kills === top('kills')) fits.push(ENDING.titles.reaper);
    if (s.downs > 4 && s.downs === top('downs')) fits.push(ENDING.titles.stubborn);
    fits.push(ENDING.titles.steady, ENDING.titles.root);
    const title = fits.find((t) => !used.has(t))!;
    used.add(title);
    return title;
  });
}

export function ending(w: OpenWorld, again: () => void, onward: () => void): HTMLElement {
  const players = w.players.filter((p) => p.played || p.active);
  const root = el('div', 'ending');
  const page = el('div', 'page');
  const text = el('div', 'tale');
  ENDING.lines.forEach((line, i) => { const p = el('p', '', line); p.style.animationDelay = `${0.6 + i * 1.7}s`; text.append(p); });

  const cards = el('div', 'cards');
  const names = titles(players);
  players.forEach((p, i) => {
    const card = el('div', `card p${p.id + 1}`);
    card.append(el('strong', '', TEXT.player[p.id]), el('span', 'device', names[i]));
    const list = el('dl');
    const add = (name: string, value: string | number) => list.append(el('dt', '', name), el('dd', '', String(value)));
    add(TEXT.kills, p.stats.kills);
    add(TEXT.damage, Math.round(p.stats.damage).toLocaleString('en-US'));
    add(TEXT.revives, p.stats.revives);
    add(TEXT.downs, p.stats.downs);
    card.append(list);
    cards.append(card);
  });
  if (players.length < 2) cards.classList.add('one');

  const t = w.tally();
  const sums = el('dl', 'sums');
  for (const [name, value] of ENDING.sums({ ...t, level: w.level, cycle: w.cycle })) { const box = el('div'); box.append(el('dt', '', name), el('dd', '', value)); sums.append(box); }

  const box = el('div', 'box');
  const button = (label: string, act: () => void) => {
    const b = el('button', '', label) as HTMLButtonElement;
    b.type = 'button';
    b.addEventListener('click', act);
    box.append(b);
  };
  button(ENDING.onward, onward);
  button(ENDING.again(w.cycle + 1), again);
  page.append(painting(players), el('h1', '', ENDING.title), text, cards, sums, box, el('p', 'sub', ENDING.note));
  root.append(page);
  return root;
}
