// How large the words in the bag, the menus and the map list are. Two buttons, a slider, or two fingers.
import { clampSize, keepSettings, settings, SIZE } from './settings';
import { button, el } from './dom';
import { MENU } from './strings';

const watching = new Set<() => void>();
export function setSize(size: number) {
  settings.size = clampSize(size);
  document.documentElement.style.setProperty('--size', String(settings.size));
  keepSettings();
  for (const tell of watching) tell();
}
export const sizeText = () => `${Math.round(settings.size * 100)}%`;

/** Smaller and larger, side by side. */
export function sizeButtons(): HTMLElement {
  const box = el('div', 'words-size');
  const by = (sign: -1 | 1) => () => setSize(Math.round((settings.size + sign * SIZE.step) * 20) / 20);
  const [less, more] = [button('A−', by(-1)), button('A＋', by(1))];
  less.setAttribute('aria-label', MENU.smaller);
  more.setAttribute('aria-label', MENU.larger);
  box.append(less, more);
  return box;
}

/** Two fingers on a page make it larger or smaller. One finger still scrolls. */
export function pinchSize(area: HTMLElement) {
  let far = 0;
  let from = 1;
  const spread = (e: TouchEvent) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  area.addEventListener('touchstart', (e) => { if (e.touches.length === 2) { far = spread(e); from = settings.size; } }, { passive: true });
  area.addEventListener('touchmove', (e) => {
    if (e.touches.length !== 2 || far < 20) return;
    e.preventDefault();
    setSize(Math.round(from * (spread(e) / far) * 20) / 20);
  }, { passive: false });
  area.addEventListener('touchend', () => { far = 0; }, { passive: true });
}
export const onSize = (tell: () => void) => { watching.add(tell); };
