// Fenced pastures by the farms between the towns (farms.ts): which farms have one, where, and its fence. No open data has them: all of it is a guess, on open
// ground that is no crop, clear of the roads, the railway, the houses, the lakes, the woods and what else lies there. Worked out once for a whole far block, so its
// cells and every page agree. What grazes in them: wildlife/grazers.ts. Pure, tested.
import { hashString } from '../../../../../packages/protocol/src/hash.ts';
import type { FieldWall } from '../fieldWalls.ts';
import type { XZ } from './farms.ts';

export type Pasture = {
    id: string;
    /** its middle, the way its long side runs (a unit vector), and half its length and width (m) */
    x: number; z: number; ux: number; uz: number; len: number; wid: number;
};

/** So many farms have one; its half length and half width at most and at least, tried from the largest (m). */
const SHARE = 0.8, SIZES: readonly (readonly [number, number])[] = [[42, 27], [34, 22], [26, 18]];
/** How far from the farm's yard its nearest side may be (m), and how far it keeps from what stands or drives by. */
const FROM = [10, 30, 60, 95], ROOM = 7;
/** The opening for whoever walks there, by a corner: cattle don't find out through it (m). */
const STILE = 1.1;

export const cornersOf = ({ x, z, ux, uz, len, wid }: Pasture, more = 0): XZ[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]): XZ => { const a = u! * (len + more), b = v! * (wid + more); return [x + ux * a - uz * b, z + uz * a + ux * b]; });
/** Is (x, z) in it, or within `room` m of it? */
export const inPasture = (p: Pasture, x: number, z: number, room = 0): boolean => { const dx = x - p.x, dz = z - p.z; return Math.abs(dx * p.ux + dz * p.uz) < p.len + room && Math.abs(dz * p.ux - dx * p.uz) < p.wid + room; };

/** The pastures of `farms` (an id and the yard's middle), each where it is seen from the nearest: `seen` says how far it is from a point to a road or the railway.
 *  `free`: whether one may be at a point at all; `even`: whether the ground in a ring is even enough. */
export function pasturesOf(farms: readonly { id: string; c: XZ }[], free: (x: number, z: number) => boolean, even: (ring: XZ[]) => boolean, seen: (x: number, z: number) => number = () => 0): Pasture[] {
    const out: Pasture[] = [];
    for (const { id, c } of farms) {
        const chance = (salt: string) => (hashString(`${salt}:${id}`) >>> 0) / 4294967296;
        if (chance('pasture') >= SHARE) continue;
        const first = Math.floor(chance('which way') * 16);
        const tries = SIZES.map(([len, wid]) => FROM.flatMap((from) => Array.from({ length: 16 }, (_, k) => {
            // out from the yard this way, its long side along that way or across it
            const a = ((first + k * 5) % 16) * (Math.PI / 8), across = (k & 1) === 1, d = 12 + from + (across ? wid : len);
            const p: Pasture = { id, x: Math.round((c[0] + Math.cos(a) * d) * 10) / 10, z: Math.round((c[1] + Math.sin(a) * d) * 10) / 10, ux: across ? -Math.sin(a) : Math.cos(a), uz: across ? Math.cos(a) : Math.sin(a), len, wid };
            return { p, by: Math.max(0, seen(p.x, p.z) - 60) + from * 0.3 };
        })).sort((p, q) => p.by - q.by));
        search: for (const list of tries) for (const { p } of list) {
            const { len, wid } = p;
            if (out.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 100)) continue;
            // (its rim first, where most of what is in the way is found)
            let clear = true;
            const L = len + ROOM, W = wid + ROOM, nu = Math.ceil((2 * L) / ROOM), nv = Math.ceil((2 * W) / ROOM);
            for (let pass = 0; pass < 2 && clear; pass++) for (let i = 0; i <= nu && clear; i++) for (let j = 0; j <= nv && clear; j++) {
                if ((i === 0 || j === 0 || i === nu || j === nv) !== (pass === 0)) continue;
                const u = -L + (2 * L * i) / nu, v = -W + (2 * W * j) / nv;
                clear = free(p.x + p.ux * u - p.uz * v, p.z + p.uz * u + p.ux * v);
            }
            if (!clear || !even(cornersOf(p))) continue;
            out.push(p);
            break search;
        }
    }
    return out;
}

/** Its fence as it lies in a box, in pieces, an opening left by one corner. */
export function pastureFence(p: Pasture, box: { minX: number; maxX: number; minZ: number; maxZ: number }): FieldWall[] {
    const out: FieldWall[] = [], c = cornersOf(p), inside = ([x, z]: XZ) => x >= box.minX && x < box.maxX && z >= box.minZ && z < box.maxZ;
    let run: XZ[] = [];
    const end = () => { if (run.length > 1) out.push({ kind: 'fence', pts: run }); run = []; };
    c.forEach((a, k) => {
        const b = c[(k + 1) % 4]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]), at = (s: number): XZ => [a[0] + ((b[0] - a[0]) * s) / l, a[1] + ((b[1] - a[1]) * s) / l], from = k ? 0 : STILE, n = Math.ceil((l - from) / 6);
        for (let i = 0; i < n; i++) {
            const q = at(from + ((l - from) * i) / n), r = at(from + ((l - from) * (i + 1)) / n);
            // (a stretch from post to post belongs to the box its middle lies in)
            if (!inside([(q[0] + r[0]) / 2, (q[1] + r[1]) / 2])) { end(); continue; }
            if (!run.length) run.push(q);
            run.push(r);
        }
    });
    end();
    return out;
}
