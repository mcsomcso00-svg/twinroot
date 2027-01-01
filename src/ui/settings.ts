// How loud, how shaky and how many numbers. Kept apart from the journey, so a new game does not change it.
const STORE = import.meta.env?.DEV && typeof location !== 'undefined' && new URLSearchParams(location.search).has('test') ? 'twinroot-settings-test' : 'twinroot-settings';

/** How close the view may come and how far it may go. Any further and monsters would appear in plain sight. */
export const ZOOM = { least: 0.65, most: 2 };
export const clampZoom = (z: number) => (z >= ZOOM.least && z <= ZOOM.most ? z : z < ZOOM.least ? ZOOM.least : z > ZOOM.most ? ZOOM.most : 1);

/** How large the words are in the bag and the menus. */
export const SIZE = { least: 0.8, most: 1.7, step: 0.1 };
export const clampSize = (z: number) => (z >= SIZE.least && z <= SIZE.most ? z : z < SIZE.least ? SIZE.least : z > SIZE.most ? SIZE.most : 1);

function load() {
  const base = { volume: 0.7, music: 0.5, voice: 0.8, shake: true, numbers: true, zoom: 1, size: 1 };
  try {
    const s = JSON.parse(localStorage.getItem(STORE) ?? 'null') as Partial<typeof base> | null;
    if (typeof s?.volume === 'number') base.volume = Math.max(0, Math.min(1, s.volume));
    if (typeof s?.music === 'number') base.music = Math.max(0, Math.min(1, s.music));
    if (typeof s?.voice === 'number') base.voice = Math.max(0, Math.min(1, s.voice));
    if (typeof s?.zoom === 'number') base.zoom = clampZoom(s.zoom);
    if (typeof s?.size === 'number') base.size = clampSize(s.size);
    if (typeof s?.shake === 'boolean') base.shake = s.shake;
    if (typeof s?.numbers === 'boolean') base.numbers = s.numbers;
  } catch { /* Nothing stored, or not allowed to look. */ }
  return base;
}

export const settings = load();
export function keepSettings() {
  try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch { /* It still counts until the page closes. */ }
}
