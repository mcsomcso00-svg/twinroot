// Keeps open-world progress in this browser: three characters, each with a journey of their own.
import { OpenWorld, readSave, type Save } from './sim/openworld';

// Checks during development use ?test, so they never touch a real journey.
const KEY = import.meta.env.DEV && new URLSearchParams(location.search).has('test') ? 'twinroot-test' : 'twinroot-land';
const CHOICE = `${KEY}-slot`;
export const SLOTS = [0, 1, 2] as const;
/** The first character is where progress was kept before there were three. */
const place = (n: number) => (n ? `${KEY}-${n + 1}` : KEY);

/** Private windows may refuse storage. The game still works then, it just forgets. */
const attempt = <T>(what: () => T, otherwise: T): T => { try { return what(); } catch { return otherwise; } };

/** Who is being played. Every tab remembers its own, so two tabs do not write over each other. */
let slot = attempt(() => Number(sessionStorage.getItem(CHOICE) ?? localStorage.getItem(CHOICE)), 0);
if (!SLOTS.includes(slot as 0)) slot = 0;
export const chosen = () => slot;
export function choose(n: number) {
  slot = n;
  attempt(() => { sessionStorage.setItem(CHOICE, String(n)); localStorage.setItem(CHOICE, String(n)); }, undefined);
}

export function loadGame(n = slot): Save | null {
  return attempt(() => {
    const raw = localStorage.getItem(place(n));
    const save = readSave(JSON.parse(raw ?? 'null'));
    // The old journey is put aside once, in case anyone wants it back.
    if (raw && save && (JSON.parse(raw) as { version: number }).version < 6) localStorage.setItem(`${KEY}-old`, raw);
    return save;
  }, null);
}

export function storeGame(save: Save) { attempt(() => localStorage.setItem(place(slot), JSON.stringify(save)), undefined); }
export function wipeGame() { attempt(() => localStorage.removeItem(place(slot)), undefined); }

// ---- a copy to keep somewhere else ----

/** All three characters in one file. Whatever version wrote it, `readSave` brings it up to date. */
export interface Backup { game: 'twinroot'; at: string; saves: (Save | null)[] }
export const backup = (): Backup => ({ game: 'twinroot', at: new Date().toISOString(), saves: SLOTS.map((n) => loadGame(n)) });

/** Reads a file somebody chose. Returns null for anything that is not one of ours. */
export function readBackup(text: string): Backup | null {
  try {
    const b = JSON.parse(text) as Partial<Backup> | null;
    if (b?.game !== 'twinroot' || !Array.isArray(b.saves)) return null;
    // Building a world from each shows at once whether it can really be played.
    const saves = SLOTS.map((n) => { const s = readSave(b.saves![n]); if (s) new OpenWorld(1, s); return s; });
    return saves.some(Boolean) ? { game: 'twinroot', at: String(b.at ?? ''), saves } : null;
  } catch { return null; }
}

const BEFORE = `${KEY}-before`;
/** Puts the characters of a copy in place. Those that it does not have stay, and what was there can be brought back once. */
export function restore(b: Backup, undo = true): boolean {
  return attempt(() => {
    if (undo) localStorage.setItem(BEFORE, JSON.stringify(backup()));
    SLOTS.forEach((n) => { if (b.saves[n]) localStorage.setItem(place(n), JSON.stringify(b.saves[n])); else if (!undo) localStorage.removeItem(place(n)); });
    return true;
  }, false);
}
export const canUndo = () => attempt(() => !!localStorage.getItem(BEFORE), false);
export function undoRestore(): boolean {
  const b = attempt(() => JSON.parse(localStorage.getItem(BEFORE) ?? 'null') as Backup | null, null);
  if (!b || !restore(b, false)) return false;
  attempt(() => localStorage.removeItem(BEFORE), undefined);
  return true;
}
