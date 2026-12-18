// Small sums that everything uses: the page, the tools and the server (so only what Velt has: no sin or cos).

/** To two decimals: a place to the centimetre. */
export function r2(v: number): number { return Math.round(v * 100) / 100; }

/** A steady whole number 0..2147483646 for two numbers (whole ones, or not), exact in doubles: the
 *  computer players' chance (pool, shuffleboard, boule), the same on the server and every page. */
export function hashPair(a: number, b: number): number {
  let h = (a % 1000003) * 7919 + (b % 1000003) * 104729 + 12345;
  h = h % 2147483647;
  h = (h * 48271) % 2147483647;
  h = (h * 48271) % 2147483647;
  return h;
}
