// The usual functions of geometry, built only from operations that every browser rounds in the same way.
// Math.sin and friends may differ in the last digit between browsers. Two devices that play together each
// calculate the whole world themselves, so even that would slowly pull their worlds apart.
// The formulas are the well known ones of fdlibm.

const TWO_OVER_PI = 0.6366197723675814;
const HALF_PI_HIGH = 1.5707963267341256;
const HALF_PI_LOW = 6.077100506506192e-11;

const sinPart = (x: number) => {
  const z = x * x;
  return x + x * z * (-0.16666666666666632 + z * (0.00833333333332249 + z * (-0.0001984126982985795 + z * (2.7557313707070068e-6 + z * (-2.5050760253406863e-8 + z * 1.58969099521155e-10)))));
};
const cosPart = (x: number) => {
  const z = x * x;
  return 1 - 0.5 * z + z * z * (0.0416666666666666 + z * (-0.001388888888887411 + z * (2.480158728947673e-5 + z * (-2.7557314351390663e-7 + z * (2.087572321298175e-9 + z * -1.1359647557788195e-11)))));
};

/** Sine of x, a number of quarter turns further on. */
function wave(x: number, turns: number): number {
  const n = Math.round(x * TWO_OVER_PI);
  const rest = x - n * HALF_PI_HIGH - n * HALF_PI_LOW;
  switch ((((n + turns) % 4) + 4) % 4) {
    case 0: return sinPart(rest);
    case 1: return cosPart(rest);
    case 2: return -sinPart(rest);
    default: return -cosPart(rest);
  }
}

export const sin = (x: number) => wave(x, 0);
export const cos = (x: number) => wave(x, 1);

const BASE = [0.4636476090008061, 0.7853981633974483, 0.982793723247329, 1.5707963267948966];
const PARTS = [0.3333333333333293, -0.19999999999876483, 0.14285714272503466, -0.11111110405462356, 0.09090887133436507, -0.0769187620504483, 0.06661073137387531, -0.058335701337905735, 0.049768779946159324, -0.036531572744216916, 0.016285820115365782];

/** Arc tangent of a number that is not negative. */
function turn(x: number): number {
  let base = 0;
  let r = x;
  if (x >= 2.4375) { base = BASE[3]; r = -1 / x; }
  else if (x >= 1.1875) { base = BASE[2]; r = (x - 1.5) / (1 + 1.5 * x); }
  else if (x >= 0.6875) { base = BASE[1]; r = (x - 1) / (x + 1); }
  else if (x >= 0.4375) { base = BASE[0]; r = (2 * x - 1) / (2 + x); }
  const z = r * r;
  let sum = 0;
  for (let i = PARTS.length - 1; i >= 0; i--) sum = PARTS[i] + z * sum;
  return base + (r - r * z * sum);
}

export function atan2(y: number, x: number): number {
  if (x === 0 && y === 0) return x < 0 || Object.is(x, -0) ? (y < 0 || Object.is(y, -0) ? -Math.PI : Math.PI) : y;
  const a = x === 0 ? Math.PI / 2 : turn(Math.abs(y / x));
  const b = x < 0 ? Math.PI - a : a;
  return y < 0 || Object.is(y, -0) ? -b : b;
}

export const hypot = (x: number, y: number) => Math.sqrt(x * x + y * y);
export const asin = (x: number) => atan2(x, Math.sqrt(1 - x * x));
export const sq = (x: number) => x * x;

/** e to the power of x, by halving x until a short sum is enough. */
export function exp(x: number): number {
  let n = 0;
  let r = x;
  while (Math.abs(r) > 0.06) { r /= 2; n++; }
  let sum = 1;
  for (let i = 14; i > 0; i--) sum = 1 + (r / i) * sum;
  for (let i = 0; i < n; i++) sum *= sum;
  return sum;
}

interface Spot { x: number; y: number }
export const dist = (a: Spot, b: Spot) => hypot(a.x - b.x, a.y - b.y);
export const angleTo = (a: Spot, b: Spot) => atan2(b.y - a.y, b.x - a.x);
