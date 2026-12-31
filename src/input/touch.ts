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

/** Whether fingers are the main way to use this device. */
export const isTouch = () => typeof matchMedia === 'function' && (matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch'));
