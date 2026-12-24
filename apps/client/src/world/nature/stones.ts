// Two stones on a wood's floor, a larger and a smaller one: granite with its grain and lichen (the trunks' picture has a column of it), and moss over the top of them.
// Between them stands a fern, cut out leaf by leaf: so it is in the same mesh, and nothing see-through is drawn.
import { Color, type BufferGeometry } from 'three';
import { LITE } from '../../device.ts';
import { Geo } from './geo.ts';
import { BARK_COLUMNS, barkU } from './placement.ts';
import { rng } from './rand.ts';

/** What the picture is multiplied by: the stone, darker towards the ground, and the moss on it. */
const STONE = new Color(0.8, 0.79, 0.77), MOSS = new Color(0.52, 0.8, 0.17);
/** How much of the picture a side of a stone shows, each its own bit, in columns (some 100 of its pixels out to all sides), and the same up it. */
const BIT = 0.36, BIT_V = BIT / 2;

/** A fern's colour through its year, at its foot and at its tips, on the granite's grey: green, then yellow from the tips in, then the brown of bracken that has withered. */
const FERN = { green: [[0.5, 1.15, 0.2], [0.85, 1.75, 0.3]], yellow: [[0.85, 1.25, 0.18], [2.1, 1.8, 0.2]], brown: [[0.95, 0.62, 0.2], [1.6, 0.95, 0.27]] } as const;
export type Fern = keyof typeof FERN;
/** How many fronds, and leaves on each side of one. */
const FRONDS = 7, LEAVES = LITE ? 8 : 11;

/** A fern at (x, z): fronds up and out all round and over, narrow leaves in pairs along each, longest a third of the way out. */
function fern(g: Geo, x: number, z: number, look: Fern, r: () => number, u: number) {
    const [foot, tip] = FERN[look].map((c) => new Color(...c)) as [Color, Color];
    for (let k = 0; k < FRONDS; k++) {
        const a = (k / FRONDS) * 6.28 + r() * 0.5, long = 0.55 + r() * 0.2, high = 0.47 + r() * 0.12, cs = Math.cos(a), sn = Math.sin(a), tone = 0.85 + r() * 0.3;
        /** `t` along the frond, `s` m off to a side. */
        const at = (t: number, s: number, down = 0): [number, number, number] => { const d = 0.03 + long * t; return [x + cs * d - sn * s, high * Math.sin(Math.min(1, t * 1.25) * 1.9) * (1 - 0.28 * t) - down, z + sn * d + cs * s]; };
        for (let i = 0; i < LEAVES; i++) for (const side of [-1, 1]) {
            const t = 0.16 + 0.84 * i / LEAVES, step = 0.84 / LEAVES, wide = 0.19 * Math.min(1, (t - 0.05) * 4) * (1 - t) ** 0.7 + 0.012, c = foot.clone().lerp(tip, t).multiplyScalar(tone * (0.65 + 0.45 * t)), n: [number, number, number] = [cs * 0.45 - sn * side * 0.35, 1, sn * 0.45 + cs * side * 0.35], first = g.count;
            for (const p of [at(t, 0), at(t + step * 1.15, 0), at(t + step * 1.7, side * wide, wide * 0.25)]) g.vert(p, n, u + (p[0] - x) * 0.02, p[1], c);
            // (seen from above and from below)
            g.idx.push(first, first + 1, first + 2, first, first + 2, first + 1);
        }
    }
}

/** `look`: the fern's by the season, null: none. */
export function stones(look: Fern | null): BufferGeometry {
    const g = new Geo(), r = rng(67), own = rng(70), [u0, u1] = barkU('granite'), size: [number, number, number, number] = [(u0 + u1) / 2, 0.5, BIT / BARK_COLUMNS, BIT_V];
    // (how far down the moss comes is each corner's own, so that it ends in tongues)
    const skin = (ny: number) => { const moss = ny > 0.1 + r() * 0.7, light = 0.62 + 0.38 * Math.min(1, ny + 0.75) + (r() - 0.5) * 0.16; return (moss ? MOSS : STONE).clone().multiplyScalar(light); };
    g.leafyBlob([0, 0.086, 0], [0.5, 0.31, 0.4], 1, 0.13, r, skin, size, own, 0.09);
    g.leafyBlob([0.62, 0.04, -0.28], [0.25, 0.16, 0.2], 0, 0.16, r, skin, size, own, 0.09);
    if (look) fern(g, -0.55, 0.45, look, r, size[0]);
    return g.geometry();
}

/** A stone in a brook or by its edge: the same granite, dark with wet, no moss. */
export function pebble(): BufferGeometry {
    const g = new Geo(), [u0, u1] = barkU('granite');
    // (one is a third as large as the stones above, and shows as much less of the picture)
    g.leafyBlob([0, 0.13, 0], [1, 0.72, 0.8], 0, 0.21, rng(83), (ny) => STONE.clone().multiplyScalar(0.55 * (0.74 + 0.5 * ny)), [(u0 + u1) / 2, 0.5, BIT / 3 / BARK_COLUMNS, BIT_V / 3], rng(84), 0.09);
    return g.geometry();
}
