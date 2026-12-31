// What the fingers on a touch screen are doing right now. The buttons themselves are in ui/touch.ts.
import type { Act } from './keys';

export const FINGERS = {
  mx: 0, my: 0,
  /** Set while the attack button is dragged into a direction. */
  aim: null as number | null,
  held: new Set<Act>(),
  /** Presses since the last frame. */
  taps: new Set<Act>(),
  clear() { this.mx = this.my = 0; this.aim = null; this.held.clear(); this.taps.clear(); },
};

let touched = -1e9;
if (typeof addEventListener === 'function') for (const type of ['touchstart', 'touchend']) addEventListener(type, () => { touched = performance.now(); }, { capture: true, passive: true });
/** Browsers follow every tap with made-up mouse events. This tells them apart from a real mouse. */
export const fromFinger = () => performance.now() - touched < 900;

/**
 * Keeps the page still under quick fingers. Safari on phones enlarges a page when it is tapped twice or pinched,
 * even when the page asks it not to, and then the buttons are no longer where they were.
 */
export function holdStill(play: HTMLElement[]) {
  // What is only for playing needs none of the browser's own ideas about a touch.
  for (const node of play) node.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  for (const type of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
  let last = -1e9;
  document.addEventListener('touchend', (e) => {
    const quick = e.timeStamp - last < 400;
    last = e.timeStamp;
    // Buttons and lists answer to every tap. Everywhere else a second quick tap would only enlarge the page.
    if (quick && e.cancelable && !(e.target as Element).closest?.('button, input, .book, .atlas, .pause')) e.preventDefault();
  }, { passive: false });
}

/** Whether fingers are the main way to use this device. */
export const isTouch = () => typeof matchMedia === 'function' && (matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch'));
