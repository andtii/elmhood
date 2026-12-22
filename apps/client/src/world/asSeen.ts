// What is many small things in one mesh or a few (a tile's trees, the bushes of its gardens), each of them drawn as
// how far the camera is from it asks: gone through again as the camera moves.
import { THROWS } from './nearShadows.ts';

/** Where it is seen from. */
type Eye = { x: number; z: number };
export type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number };

/** The camera may go this far (m) before the things are gone through again. */
const STEP = 4;

/** ?lod=off: everything in full, for comparing. */
export const IN_FULL = typeof location !== 'undefined' && new URLSearchParams(location.search).get('lod') === 'off';

/** Which things (by place, [x, z] each) are drawn in full, coarse (from `near` m) and coarser still (from `mid` m),
 *  seen from (x, z): sets `order` to their numbers in that order, the ones near enough to throw a shadow first among
 *  the coarse; gives how many of each. `near` for one of `size` 1: a larger one is in full from as much farther. Pure. */
export function sortSeen(at: Float32Array, x: number, z: number, order: Uint16Array, near: number, mid: number, shadow = THROWS, size?: Float32Array): { near: number; shadow: number; mid: number } {
    const n = at.length / 2, counts = [0, 0, 0, 0];
    const ring = (k: number) => {
        const d = Math.hypot(at[k * 2]! - x, at[k * 2 + 1]! - z);
        return d < near * (size ? size[k]! : 1) ? 0 : d >= mid ? 3 : d < shadow ? 1 : 2;
    };
    for (let k = 0; k < n; k++) counts[ring(k)]++;
    const next = [0, counts[0], counts[0] + counts[1], counts[0] + counts[1] + counts[2]];
    for (let k = 0; k < n; k++) order[next[ring(k)]++] = k;
    return { near: counts[0], shadow: counts[1], mid: counts[1] + counts[2] };
}

const all = new Set<(eye: Eye) => void>();
let turn = 0;

/** To call every frame: sees to the things as seen from `eye`, some of them at a time (all of
 *  them in a dozen frames; `now`: at once). */
export function fitSeen(eye: Eye, now = false) {
    const part = turn++ % 12;
    let k = 0;
    for (const fit of all) if (now || k++ % 12 === part) fit(eye);
}

/** Has `sort` go through the things within `b` as seen from (x, z), until what it gives is called: at once as from far
 *  away, then as the camera moves; once only while it is over `far` m from them all, where nothing about them changes. */
export function asSeen(b: Bounds, far: number, sort: (x: number, z: number) => void): () => void {
    let away: boolean | null = null, lx = 0, lz = 0;
    const fit = ({ x, z }: Eye) => {
        const off = Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ)) > far;
        if (off && away || away !== null && Math.hypot(x - lx, z - lz) < STEP) return;
        away = off; lx = x; lz = z;
        sort(x, z);
    };
    fit({ x: b.maxX + 2 * far, z: b.maxZ });
    all.add(fit);
    return () => { all.delete(fit); };
}
