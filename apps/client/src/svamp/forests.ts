// Good mushroom forests near the town, for the stall's tip ("Närmaste svampskog ..."), and the way
// there in words. Each is checked to have mushrooms in season (patches.test.ts). Plain data.
import type { XZ } from '../wildlife/herds.ts';

export const FORESTS: XZ[] = [[690, 165], [-225, -640], [975, -40]];

const WAYS = ['norr', 'nordost', 'öster', 'sydost', 'söder', 'sydväst', 'väster', 'nordväst'];

/** The nearest of FORESTS from (x, z): how far (m, rounded to 50) and which way, in Swedish. */
export function nearestForest(x: number, z: number): { m: number; way: string; at: XZ } {
    let best = FORESTS[0]!, d = Infinity;
    for (const f of FORESTS) { const e = Math.hypot(f[0] - x, f[1] - z); if (e < d) { d = e; best = f; } }
    // bearing: 0 north (-z), clockwise
    const b = (Math.atan2(best[0] - x, -(best[1] - z)) * 180) / Math.PI;
    const way = WAYS[Math.round(((b + 360) % 360) / 45) % 8]!;
    return { m: Math.max(50, Math.round(d / 50) * 50), way, at: best };
}
