// Where tall grass stands on the open fields (meadow.ts draws it): a square of cells over a tile or a light cell, and in each
// whether it is a field there, by the place alone. Pure, no three.js.
import type { OpenKind } from '../../../../../packages/town-kit/src/open-ground.ts';

/** Cells along a side of 250 m, and how wide one is (m): a patch of grass covers one. */
export const MEADOW_N = 78, MEADOW_CELL = 250 / MEADOW_N;
/** Nothing stands nearer than this (m) to a road's, a path's or a house's edge: half a patch, and the worn verge. */
export const MEADOW_OFF = 2;

/** What of a field each cell is, 0: none of it. */
export type MeadowMask = Uint8Array;
const KINDS: readonly (OpenKind | null)[] = [null, 'base', 'grass', 'farmland'];
export const kindOf = (mask: MeadowMask, k: number): OpenKind | null => KINDS[mask[k]!] ?? null;

type Line = { pts: readonly (readonly [number, number])[]; /** from its middle (m) */ off: number };

/** The mask of the square whose north-west corner is (x0, z0): `at` says what lies there (null: no field); `lines` (roads, tracks, fairways) and `rounds`
 *  (houses, [x, z, how far]) keep it off. Null when there is no field at all. */
export function meadowMask(x0: number, z0: number, at: (x: number, z: number) => OpenKind | null, lines: readonly Line[], rounds: readonly (readonly [number, number, number])[] = []): MeadowMask | null {
    const N = MEADOW_N, C = MEADOW_CELL, off = new Uint8Array(N * N), mask = new Uint8Array(N * N);
    /** strikes out the cells whose middle is within `r` of the stretch from a to b */
    const strike = (a: readonly [number, number], b: readonly [number, number], r: number) => {
        const cell = (v: number, o: number) => (v - o) / C - 0.5, dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
        const i0 = Math.max(0, Math.ceil(cell(Math.min(a[0], b[0]) - r, x0))), i1 = Math.min(N - 1, Math.floor(cell(Math.max(a[0], b[0]) + r, x0)));
        const j0 = Math.max(0, Math.ceil(cell(Math.min(a[1], b[1]) - r, z0))), j1 = Math.min(N - 1, Math.floor(cell(Math.max(a[1], b[1]) + r, z0)));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
            const x = x0 + (i + 0.5) * C - a[0], z = z0 + (j + 0.5) * C - a[1], t = Math.max(0, Math.min(1, (x * dx + z * dz) / l2));
            if ((x - t * dx) ** 2 + (z - t * dz) ** 2 < r * r) off[j * N + i] = 1;
        }
    };
    for (const l of lines) for (let k = 0; k < l.pts.length; k++) strike(l.pts[k]!, l.pts[Math.min(k + 1, l.pts.length - 1)]!, l.off);
    for (const [x, z, r] of rounds) strike([x, z], [x, z], r);
    let any = false;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        if (off[j * N + i]) continue;
        const kind = at(x0 + (i + 0.5) * C, z0 + (j + 0.5) * C);
        if (kind && kind !== 'forest') { mask[j * N + i] = KINDS.indexOf(kind); any = true; }
    }
    return any ? mask : null;
}
