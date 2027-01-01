// Plays many full runs with bots of different skill, so difficulty is measured instead of guessed.
// Each team has its own test file, which lets them run at the same time.
import { expect, it } from 'vitest';
import { WAVES } from '../../src/data/tuning';
import { AFFINITY, KIN_SHARE } from '../../src/data/elements';
import { WEAPONS } from '../../src/data/weapons';
import { idleCommand, type WeaponKind } from '../../src/sim/types';
import { World } from '../../src/sim/world';
import { botCommand, manage } from '../bot';

const RUNS = 20;
/** Seconds a warning must be visible before the bot moves. */
const SKILL = { careful: 0.3, average: 0.5, slow: 0.65, never: 9 };

function winRate(players: (0 | 1)[], reaction: number, weapon?: WeaponKind) {
  let won = 0;
  let waves = 0;
  let seconds = 0;
  let downs = 0;
  for (let s = 1; s <= RUNS; s++) {
    const w = new World(s * 77);
    players.forEach((p) => w.join(p));
    for (const p of players) {
      const item = weapon && w.players[p].hero.bag.find((i) => i.kind === weapon);
      if (item) w.equip(p, item.id);
    }
    const go = { ...idleCommand(), confirm: true };
    w.step([go, go]);
    let steps = 0;
    for (; steps < 60 * 600 && (w.phase === 'fight' || w.phase === 'rest'); steps++) {
      w.step([botCommand(w, 0, reaction), botCommand(w, 1, reaction)]);
      if (w.phase === 'rest') players.forEach((p) => manage(w, p));
      w.events.length = 0;
    }
    won += w.phase === 'won' ? 1 : 0;
    waves += w.wave;
    seconds += steps / 60;
    downs += w.players[0].stats.downs + w.players[1].stats.downs;
  }
  return { won: won / RUNS, wave: waves / RUNS, seconds: Math.round(seconds / RUNS), downs: downs / RUNS };
}

export function checkBalance(team: string, players: (0 | 1)[]) {
  it(`${team}: rewards dodging`, { timeout: 180000 }, () => {
    const rows = Object.fromEntries(Object.entries(SKILL).map(([name, r]) => [`${team} ${name}`, winRate(players, r)]));
    console.table(rows);
    // Players who watch the ground should usually win.
    expect(rows[`${team} careful`].won).toBeGreaterThanOrEqual(0.75);
    // Ignoring every warning should usually fail, but not before showing a good part of the game.
    expect(rows[`${team} never`].won).toBeLessThanOrEqual(0.4);
    expect(rows[`${team} never`].wave).toBeGreaterThan(WAVES.length / 2);
  });
}

/** Every weapon must be a fair choice, so nobody is punished for picking what they like. */
export function checkWeapon(weapon: WeaponKind) {
  it(`${weapon}: is a fair choice`, { timeout: 180000 }, () => {
    const player = WEAPONS[weapon].type === 'melee' ? 0 : 1;
    // The monsters of the arena happen to hate ice. What counts here is the weapon itself.
    Object.assign(AFFINITY, { weak: 1, strong: 1 });
    Object.assign(KIN_SHARE, { weak: 1, strong: 1 });
    const rows = { [`${weapon} average`]: winRate([player], SKILL.average, weapon), [`${weapon} never`]: winRate([player], SKILL.never, weapon) };
    console.table(rows);
    expect(rows[`${weapon} average`].won).toBeGreaterThanOrEqual(0.6);
    expect(rows[`${weapon} never`].won).toBeLessThanOrEqual(0.4);
  });
}
