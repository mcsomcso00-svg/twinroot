import { expect, it } from 'vitest';
import { LANDS } from '../src/data/land';
import { openLand } from '../src/sim/map';
import { OpenWorld } from '../src/sim/openworld';
import { idleCommand } from '../src/sim/types';

const go = { ...idleCommand(), confirm: true };

/** Levels of the pack that wakes up near the first spot of the first land. */
function met(level: number) {
  const w = new OpenWorld(3);
  w.join(0);
  w.step([go, go]);
  w.level = level;
  const spot = openLand(0).packs[0];
  const [p] = w.players;
  p.x = p.px = spot.x + 300;
  p.y = p.py = spot.y;
  w.step([idleCommand(), idleCommand()]);
  return w.enemies.filter((e) => e.pack === 0).map((e) => e.level);
}

it('monsters of the first land grow with the players', () => {
  expect(Math.max(...met(1))).toBeLessThan(8);
  for (const level of [12, 30, 60]) for (const l of met(level)) {
    expect(l).toBeGreaterThanOrEqual(level - 1);
    expect(l).toBeLessThanOrEqual(level + 3);
  }
});

it('and so do its bosses, while a newcomer meets them as they were', () => {
  const w = new OpenWorld(3);
  const [first] = LANDS[0].sites;
  expect(w.keenLevel(first.level)).toBe(first.level);
  w.level = 20;
  expect(w.keenLevel(first.level)).toBeGreaterThanOrEqual(19);
});
