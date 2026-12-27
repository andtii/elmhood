// Chance for a game's rules that must play the same from the same seed: pure, the next seed handed back.

/** A seeded random number in [0, 1), and the next seed (mulberry32). */
export function rand(seed: number): [number, number] {
    const s = (seed + 0x6d2b79f5) >>> 0;
    let x = s;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return [((x ^ (x >>> 14)) >>> 0) / 4294967296, s];
}
/** A new game's seed. */
export const newSeed = () => (Date.now() ^ (Math.random() * 0x7fffffff)) >>> 0;
