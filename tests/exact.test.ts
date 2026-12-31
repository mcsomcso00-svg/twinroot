import { expect, it } from 'vitest';
import { asin, atan2, cos, exp, hypot, sin } from '../src/sim/exact';

it('agrees with the usual functions', () => {
  let worst = 0;
  const near = (a: number, b: number) => { worst = Math.max(worst, Math.abs(a - b)); };
  for (let i = -6000; i < 6000; i++) {
    const x = i * 0.0317;
    near(sin(x), Math.sin(x));
    near(cos(x), Math.cos(x));
    near(atan2(x, i % 71), Math.atan2(x, i % 71));
    near(atan2(i % 13, x), Math.atan2(i % 13, x));
    near(asin(i / 6000), Math.asin(i / 6000));
    near(exp(i / 1500) / Math.exp(i / 1500), 1);
    near(hypot(x, 3) / 200, Math.hypot(x, 3) / 200);
  }
  for (const [y, x] of [[0, 1], [0, -1], [1, 0], [-1, 0], [0, 0], [-0, -1]]) near(atan2(y, x), Math.atan2(y, x));
  expect(worst).toBeLessThan(1e-13);
});
