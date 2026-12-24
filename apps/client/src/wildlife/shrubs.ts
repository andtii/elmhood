// Animals go round the bushes set out by hand (nature/kitBushes.ts), which come with a tile's own code and so are unknown to the herds' ways (herds.ts):
// each page moves those it draws aside. Tested.
import { BUSH, type BushAt } from '../world/nature/bush.ts';
import { allKitBushes, kitBushes } from '../world/nature/kitBushes.ts';

const CELL = 4, NONE: readonly BushAt[] = [];
const cellOf = (x: number, z: number) => Math.floor(x / CELL) * 73856093 + Math.floor(z / CELL);
export type Shrubs = Map<number, BushAt[]>;
/** `list` by where they stand. */
export function shrubsBy(list: readonly BushAt[]): Shrubs {
    const by: Shrubs = new Map();
    for (const b of list) { const k = cellOf(b.x, b.z), l = by.get(k); if (l) l.push(b); else by.set(k, [b]); }
    return by;
}

let laid: Shrubs = new Map(), version = 0;
/** Those of the tiles that are there now, for all the kinds of animals; looked up now and then, not every frame. */
export function shrubsNow(): Shrubs {
    if (version !== kitBushes.version) { version = kitBushes.version; laid = shrubsBy(allKitBushes()); }
    return laid;
}

/** How far an animal `r` wide (m, half) that would stand at (x, z) has to step aside to stand in none of them, at most `most` m: into `out`, 0 where nothing is. */
export function asideOf(by: Shrubs, x: number, z: number, r: number, out: [number, number], most = 3): boolean {
    out[0] = out[1] = 0;
    let any = false;
    // (out of one may be into the next: a few times over)
    for (let k = 0; k < 6; k++) {
        const ax = x + out[0], az = z + out[1];
        let px = 0, pz = 0;
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const b of by.get(cellOf(ax + i * CELL, az + j * CELL)) ?? NONE) {
            const dx = ax - b.x, dz = az - b.z, d = Math.hypot(dx, dz), clear = b.s * BUSH.wide + r;
            if (d >= clear) continue;
            // (right in the middle of it: to the east)
            const w = (clear - d + 0.01) / (d || 1);
            px += d ? dx * w : clear; pz += dz * w;
        }
        if (!px && !pz) break;
        any = true;
        out[0] += px; out[1] += pz;
    }
    const l = Math.hypot(out[0], out[1]);
    if (l > most) { out[0] *= most / l; out[1] *= most / l; }
    return any;
}
