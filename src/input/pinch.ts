// Making things larger and smaller: the wheel of a mouse, or two fingers. Used by the game itself and by the big map.
export interface Pinch {
  /** Multiplies the size. The point stays where it is, for whoever cares. */
  zoom(by: number, x: number, y: number): void;
  /** Two fingers have landed, so whatever the first one had started is off. */
  begin?(): void;
  /** One finger or the mouse moves what is shown. */
  drag?(dx: number, dy: number): void;
  /** Pressed and let go in the same place. */
  tap?(e: PointerEvent): void;
  /** Whether it may happen right now. */
  ready?(): boolean;
}

/** Two thumbs that play are not a pinch: both fingers have to land at almost the same time. */
const TOGETHER = 260;
/** Fingers and hands shake a little. */
const STILL = 7;

export function onPinch(area: HTMLElement, on: Pinch, ignore = '') {
  const down = new Map<number, { x: number; y: number }>();
  const ready = (e: Event) => (on.ready?.() ?? true) && !(ignore && (e.target as Element).closest?.(ignore));
  let since = 0;
  let far = 0;
  let moved = 0;
  let pinching = false;
  const spread = () => { const [a, b] = [...down.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  area.addEventListener('wheel', (e) => {
    if (!ready(e)) return;
    e.preventDefault();
    // Some wheels count lines, others points. Touch pads send many small steps.
    const step = e.deltaMode ? e.deltaY * 30 : e.deltaY;
    on.zoom(Math.exp(-Math.max(-120, Math.min(120, step)) * 0.0016), e.clientX, e.clientY);
  }, { passive: false });
  area.addEventListener('pointerdown', (e) => {
    if (!ready(e) || (e.pointerType === 'mouse' && !on.drag)) return;
    if (!down.size) { since = e.timeStamp; moved = 0; pinching = false; }
    down.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (down.size !== 2 || (!on.drag && e.timeStamp - since > TOGETHER)) return;
    pinching = true;
    far = spread().d;
    on.begin?.();
  }, { capture: true });
  // Fingers often end up outside, so the whole page is watched.
  addEventListener('pointermove', (e) => {
    const at = down.get(e.pointerId);
    if (!at) return;
    const [dx, dy] = [e.clientX - at.x, e.clientY - at.y];
    if (down.size === 1 && !pinching && moved <= STILL && Math.hypot(dx, dy) <= STILL) return;
    moved = STILL + 1;
    const before = down.size === 2 ? spread() : null;
    [at.x, at.y] = [e.clientX, e.clientY];
    if (pinching && before) {
      const now = spread();
      if (far > 10 && now.d > 10) on.zoom(now.d / far, now.x, now.y);
      far = now.d;
      on.drag?.(now.x - before.x, now.y - before.y);
    } else if (down.size === 1 && !pinching) on.drag?.(dx, dy);
  });
  const up = (e: PointerEvent) => {
    if (!down.delete(e.pointerId)) return;
    if (!down.size && !pinching && moved <= STILL && e.type === 'pointerup') on.tap?.(e);
  };
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
}
