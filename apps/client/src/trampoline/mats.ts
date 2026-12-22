// The trampolines there are now: in the gardens of the loaded tiles (world/gardens/gardens.ts) and in the yards made by
// hand with the kit's (town-kit's trampoline()). Their mats give, so Trampolines.tsx draws those itself. Pure, tested.
import { trampolines, type TrampolineMat } from '@elmhood/town-kit';

/** `y`: the mat's height above the sea. */
export type Mat = TrampolineMat;
/** The mat's radius (a little in under the padding), the frame's, and half the square that is solid of one (m). */
export const MAT_R = 1.3, FRAME_R = 1.55, SOLID_HALF = 1.3;

const laid = new Map<unknown, Mat[]>();
/** Counts up when there are others. */
export const mats = { version: 0 };

/** The trampolines `key` (a tile's gardens) has; an empty list takes them away. */
export function layMats(key: unknown, list: Mat[]) {
    if (!list.length && !laid.has(key)) return;
    if (list.length) laid.set(key, list); else laid.delete(key);
    mats.version++;
}
// (one by hand has its place for a name: its tile may be drawn again)
trampolines.take = (m) => layMats(`${m.x} ${m.z}`, [m]);

export function* allMats(): Generator<Mat> { for (const l of laid.values()) yield* l; }

/** The trampoline nearest (x, z) whose middle is within `reach` (m), and whose mat is within `up` of `y`. */
export function matNear(x: number, y: number, z: number, reach: number, up = 1.6): Mat | null {
    let best: Mat | null = null, d = reach;
    for (const m of allMats()) {
        const e = Math.hypot(m.x - x, m.z - z);
        if (e < d && Math.abs(m.y - y) < up) { d = e; best = m; }
    }
    return best;
}
