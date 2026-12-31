// Keeps open-world progress in this browser.
import { readSave, type Save } from './sim/openworld';

// Checks during development use ?test, so they never touch a real journey.
const KEY = import.meta.env.DEV && new URLSearchParams(location.search).has('test') ? 'twinroot-test' : 'twinroot-land';

export function loadGame(): Save | null {
  try {
    const raw = localStorage.getItem(KEY);
    const save = readSave(JSON.parse(raw ?? 'null'));
    // The old journey is put aside once, in case anyone wants it back.
    if (raw && save && (JSON.parse(raw) as { version: number }).version < 5) localStorage.setItem(`${KEY}-old`, raw);
    return save;
  } catch {
    return null;
  }
}

export function storeGame(save: Save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // Private windows may refuse storage. The game still works, it just forgets.
  }
}

export function wipeGame() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing was stored.
  }
}
