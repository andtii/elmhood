// Numbers a game's step may use, the same to the last bit on the page and on the server: only
// + - * / and sqrt, as the engines' own sin and cos differ in the last digits (and Velt has none).

export const PI = 3.141592653589793;
const TAU = 6.283185307179586, HALF = 1.5707963267948966;

/** Within about 1e-9 of the real one. */
export function sin(a: number): number {
  let x = a - Math.floor(a / TAU + 0.5) * TAU;
  if (x > HALF) { x = PI - x; } else if (x < -HALF) { x = -PI - x; }
  const q = x * x;
  return x * (1 + q * (-1 / 6 + q * (1 / 120 + q * (-1 / 5040 + q * (1 / 362880 + q * (-1 / 39916800 + q / 6227020800))))));
}
export function cos(a: number): number { return sin(a + HALF); }

/** atan for 0..1, within about 1e-9: halved twice, then its series. */
function atan01(v: number): number {
  let x = v / (1 + Math.sqrt(1 + v * v));
  x = x / (1 + Math.sqrt(1 + x * x));
  const q = x * x;
  return 4 * x * (1 + q * (-1 / 3 + q * (1 / 5 + q * (-1 / 7 + q * (1 / 9 + q * (-1 / 11 + q / 13))))));
}
export function atan2(y: number, x: number): number {
  const ax = Math.abs(x), ay = Math.abs(y);
  if (ax == 0 && ay == 0) { return 0; }
  let a = ax >= ay ? atan01(ay / ax) : HALF - atan01(ax / ay);
  if (x < 0) { a = PI - a; }
  return y < 0 ? -a : a;
}
export function hyp(x: number, y: number): number { return Math.sqrt(x * x + y * y); }
export function clamp(v: number, a: number, b: number): number { return v < a ? a : v > b ? b : v; }
/** An angle the short way: -PI..PI. */
export function turn(a: number): number { return a - Math.floor(a / TAU + 0.5) * TAU; }
