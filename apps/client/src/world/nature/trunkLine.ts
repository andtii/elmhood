// The way a tree's trunk goes and how thick it is, for what climbs it (wildlife/squirrels.ts): of the model in leaf (species.ts) and of the bare one (bare.ts),
// which sway each their own way. As they are drawn: tested on the models.
import type { Species, TreeInst } from './placement.ts';

/** Up from the ground: how high, how far aside in x and z, and how thick (radius), all in the model's metres. */
type Line = readonly (readonly [y: number, x: number, z: number, r: number])[];
export const TRUNK_LINES: Partial<Record<Species, { leaf: Line; bare?: Line }>> = {
    linden: { leaf: [[0, 0, 0, 0.299], [1.8, -0.036, 0.026, 0.221], [3.6, -0.091, 0.066, 0.156]], bare: [[0, 0, 0, 0.311], [1.191, 0, 0, 0.249], [3.574, -0.043, 0.055, 0.204]] },
    oak: { leaf: [[0, 0, 0, 0.483], [1.25, 0.049, 0.008, 0.357], [2.5, 0.123, 0.02, 0.252]], bare: [[0, 0, 0, 0.494], [1.053, 0, 0, 0.396], [3.16, 0.081, -0.07, 0.325]] },
    maple: { leaf: [[0, 0, 0, 0.322], [1.5, -0.037, 0.046, 0.238], [3, -0.093, 0.116, 0.168]], bare: [[0, 0, 0, 0.333], [1.054, 0, 0, 0.267], [3.161, 0.075, 0.062, 0.22]] },
    birch: { leaf: [[0, 0, 0, 0.196], [3.75, 0.043, 0.03, 0.145], [7.5, 0.108, 0.076, 0.102]], bare: [[0, 0, 0, 0.196], [1.362, 0, 0, 0.157], [4.085, 0.101, -0.016, 0.129], [8.17, 0.005, -0.053, 0.084]] },
    pine: { leaf: [[0, 0, 0, 0.3], [6.8, -0.147, 0.119, 0.2], [13.94, -0.367, 0.297, 0.09]] },
};
/** Its roots reach at most so many times the trunk's own radius out, and are gone so high up (m; roots.ts). */
export const ROOTS_OUT = 1.85, ROOTS_UP = 0.62;

/** A tree's trunk in the world: points up it (height over the ground, x and z from the tree's own, radius), up to where its crown begins; null: none to climb. */
export function trunkOf(t: TreeInst, bare: boolean): [y: number, x: number, z: number, r: number][] | null {
    const lines = TRUNK_LINES[t.sp];
    if (!lines) return null;
    const line = (bare && lines.bare) || lines.leaf, cos = Math.cos(t.yaw), sin = Math.sin(t.yaw);
    // (its model stands 0.1 m down in the ground)
    return line.map(([y, x, z, r]) => [y * t.sy - 0.1, (cos * x + sin * z) * t.s, (cos * z - sin * x) * t.s, r * t.s]);
}
/** Where its middle is `y` m up, and its radius there: into `out` (x, z, r). */
export function trunkAt(line: readonly (readonly [number, number, number, number])[], y: number, out: [number, number, number]): [number, number, number] {
    let i = 1;
    while (i < line.length - 1 && line[i]![0] < y) i++;
    const a = line[i - 1]!, b = line[i]!, u = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0])));
    for (let k = 0; k < 3; k++) out[k] = a[k + 1]! + (b[k + 1]! - a[k + 1]!) * u;
    return out;
}
