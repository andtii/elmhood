// The marks the wheels leave in the track's earth: a small picture of the whole track (from above, in its own frame) where a
// wheel that rolls over it presses its rut, with the tread across it. They fill slowly again. Pure, tested; ground.ts draws them.
import { inFrame, TRACK } from './depot.ts';

/** The picture: so many texels along and across, and how far beyond the track's edge it reaches (m). */
export const RUTS = { n: 512, m: 288, more: 2 };
const LONG = (TRACK.half + RUTS.more) * 2, WIDE = (TRACK.wide + RUTS.more) * 2;
/** Half as wide as a tyre presses (m), how far apart its bars lie, and how deep one pass and all of them press (0..255). */
const HALF = 0.36, BAR = 0.62, ONCE = 90, MOST = 235;

export class Ruts {
    /** two bytes each: how deep, and how much of a bar's edge */
    readonly data = new Uint8Array(RUTS.n * RUTS.m * 2);
    /** something has been pressed since it was last drawn */
    fresh = false;
    private row = 0;

    /** A wheel at (x, z) that rolls with `yaw`, `along` m into its roll; `weight` 0..1. */
    press(x: number, z: number, yaw: number, along: number, weight = 1) {
        const { a, b } = inFrame(x, z), i0 = (a + LONG / 2) / LONG * RUTS.n, k0 = (b + WIDE / 2) / WIDE * RUTS.m, da = LONG / RUTS.n, db = WIDE / RUTS.m;
        // (the way it rolls, in the track's frame)
        const t = yaw - TRACK.yaw, ua = Math.cos(t), ub = Math.sin(t), ri = Math.ceil(HALF / da) + 1, rk = Math.ceil(HALF / db) + 1;
        for (let k = Math.max(0, Math.floor(k0 - rk)); k <= Math.min(RUTS.m - 1, k0 + rk); k++) for (let i = Math.max(0, Math.floor(i0 - ri)); i <= Math.min(RUTS.n - 1, i0 + ri); i++) {
            const pa = (i + 0.5 - i0) * da, pb = (k + 0.5 - k0) * db, fore = pa * ua + pb * ub, side = Math.abs(pb * ua - pa * ub);
            if (side > HALF || Math.abs(fore) > 0.2) continue;
            const at = (k * RUTS.n + i) * 2, edge = Math.min(1, (HALF - side) / 0.1), u = (along + fore + side * 0.6) / BAR;
            this.data[at] = Math.max(this.data[at]!, Math.min(MOST, this.data[at]! * 0.4 + ONCE * 1.6 * edge * weight));
            this.data[at + 1] = Math.round((u - Math.floor(u) < 0.5 ? 255 : 0) * edge);
            this.fresh = true;
        }
    }
    /** Fills in a little, a few rows at a time: all of it is gone over once in `rows` calls. */
    settle(rows = 36, by = 3) {
        const each = RUTS.m / rows;
        for (let q = 0; q < each; q++, this.row = (this.row + 1) % RUTS.m) for (let i = this.row * RUTS.n * 2, e = i + RUTS.n * 2; i < e; i++) if (this.data[i]) this.data[i] = Math.max(0, this.data[i]! - by);
    }
    /** How deep at (x, z), 0..1. */
    at(x: number, z: number): number {
        const { a, b } = inFrame(x, z), i = Math.floor((a + LONG / 2) / LONG * RUTS.n), k = Math.floor((b + WIDE / 2) / WIDE * RUTS.m);
        return i < 0 || k < 0 || i >= RUTS.n || k >= RUTS.m ? 0 : this.data[(k * RUTS.n + i) * 2]! / 255;
    }
}
/** The track's: Trucks.tsx presses them, Track.tsx draws them. */
export const ruts = new Ruts();
