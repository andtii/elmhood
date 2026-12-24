// Stumps and fallen trunks on a wood's floor: of the trunks' own bark, with moss on it, and the cut or broken wood at their ends in rings, cracked as old wood is.
import { Color, type BufferGeometry } from 'three';
import { Geo, type V3 } from './geo.ts';
import { BARK_M, barkU, type Bark } from './placement.ts';
import { rng } from './rand.ts';
import { LOG_LONG, LOG_R } from './undergrowthPlan.ts';

/** What the bark's picture is multiplied by: old bark, bark with moss on it, and the wood of a cut (on `ridges`, whose furrows are its cracks), two tones by turns. */
const GREY = new Color(0.68, 0.72, 0.8), MOSS = new Color(0.55, 1.05, 0.36), WOOD = [new Color(2.1, 1.62, 0.95), new Color(1.45, 1.05, 0.62)] as const;
/** The rings of a cut, how far out each begins (of the whole way), from its rim in. */
const CUT = [1, 0.84, 0.7, 0.52, 0.36, 0.18, 0] as const;

/** The end of a trunk: its rim goes through `rim` (once round, the first again last), its middle lies at `mid`; it looks along `out`. */
function cut(g: Geo, rim: readonly V3[], mid: V3, out: V3, tone: number) {
    const [u0, u1] = barkU('ridges'), n = rim.length;
    CUT.slice(0, -1).forEach((from, k) => {
        const to = CUT[k + 1]!, c = WOOD[k % 2]!.clone().multiplyScalar(tone), first = g.count;
        for (const f of [from, to]) rim.forEach((p, i) => g.vert([mid[0] + (p[0] - mid[0]) * f, mid[1] + (p[1] - mid[1]) * f, mid[2] + (p[2] - mid[2]) * f], out, u0 + (u1 - u0) * (i / (n - 1)), f * 0.35, c));
        for (let i = 0; i + 1 < n; i++) { g.idx.push(first + i, first + i + n, first + i + 1); if (to) g.idx.push(first + i + 1, first + i + n, first + i + n + 1); }
    });
}

/** The stump of a felled tree: roots spreading at its foot, moss up one side, the cut gone grey. */
export function stump(bark: Bark = 'plates'): BufferGeometry {
    const g = new Geo(), r = rng(68), N = 9, [u0, u1] = barkU(bark), rows: V3[][] = [];
    // (each ring: how high, how wide, how much the roots stand out in it, how far up it faces, how far round the moss goes)
    for (const [y, wide, wild, up, moss] of [[-0.08, 0.36, 0.24, 0.6, 5], [0.05, 0.28, 0.16, 0.7, 4], [0.15, 0.215, 0.05, 0.2, 3], [0.33, 0.195, 0.02, 0, 2]] as const) {
        const far = Array.from({ length: N }, (_, i) => wide * (1 + (i % 2 ? -wild : wild) + (r() - 0.5) * wild));
        rows.push(Array.from({ length: N + 1 }, (_, i) => {
            const a = (i / N) * Math.PI * 2, d = far[i % N]!, p: V3 = [Math.cos(a) * d, y, Math.sin(a) * d];
            g.vert(p, [Math.cos(a), up, Math.sin(a)], u0 + (u1 - u0) * (i / N), (y + 0.1) / BARK_M, (i % N < moss ? MOSS : GREY).clone().multiplyScalar(0.62 + 1.1 * Math.max(0, y)));
            return p;
        }));
    }
    for (let k = 0; k + 1 < rows.length; k++) for (let i = 0; i < N; i++) { const a = k * (N + 1) + i, b = a + N + 1; g.idx.push(a, b, a + 1, a + 1, b, b + 1); }
    cut(g, rows.at(-1)!, [0.02, 0.35, 0], [0, 1, 0], 1);
    return g.geometry();
}

/** A trunk that fell long ago: half sunk, moss along its back, broken short branches, one end thinner. */
export function log(bark: Bark = 'plates'): BufferGeometry {
    const g = new Geo(), r = rng(69), N = 8, half = LOG_LONG / 2, [u0, u1] = barkU(bark), at = [-half, -half * 0.35, half * 0.4, half], rad = [1.15, 1.05, 0.9, 0.72].map((k) => k * LOG_R), tones = Array.from({ length: N }, () => 0.85 + r() * 0.3);
    const rows = at.map((x, k) => Array.from({ length: N + 1 }, (_, i) => {
        const a = (i / N) * Math.PI * 2 + 0.2, up = Math.sin(a), p: V3 = [x, rad[k]! * (0.72 + up), Math.cos(a) * rad[k]! + (k === 1 ? 0.04 : 0)];
        g.vert(p, [0, up, Math.cos(a)], u0 + (u1 - u0) * (i / N), (x + half) / BARK_M, (up > 0.45 ? MOSS : GREY).clone().multiplyScalar(tones[i % N]!));
        return p;
    }));
    for (let k = 0; k < 3; k++) for (let i = 0; i < N; i++) { const a = k * (N + 1) + i, b = a + N + 1; g.idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const middle = (k: number): V3 => [at[k]!, rad[k]! * 0.72, 0];
    cut(g, rows[0]!.toReversed(), middle(0), [-1, 0, 0], 0.8);
    cut(g, rows[3]!, middle(3), [1, 0, 0], 0.8);
    for (const [x, a, h] of [[-0.9, 0.5, 0.4], [0.5, -0.7, 0.5], [1.5, 0.3, 0.32]] as const) g.tube([x, LOG_R * 1.2, 0], [x + 0.14, LOG_R * 1.2 + h * Math.cos(a), h * Math.sin(a)], 0.028, 0.012, 3, GREY, u0, u1, 0, h / BARK_M);
    return g.geometry();
}
