// Keeps open-world progress in this browser: three characters, each with a journey of their own.
import { readSave, type Save } from './sim/openworld';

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
    if (raw && save && (JSON.parse(raw) as { version: number }).version < 5) localStorage.setItem(`${KEY}-old`, raw);
    return save;
  }, null);
}

export function storeGame(save: Save) { attempt(() => localStorage.setItem(place(slot), JSON.stringify(save)), undefined); }
export function wipeGame() { attempt(() => localStorage.removeItem(place(slot)), undefined); }
