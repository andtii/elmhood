// The land on the page's own side: its height and what it is at a place, for the flight, the landing and the trees.
import { inKommun } from '@elmhood/protocol';
import { REACH } from '../swim/rules.ts';
import { WAY, LAND, type Land } from './landFile.ts';

export class Ground {
    private slot = new Map<number, number>();
    readonly land: Land; readonly head;
    constructor(land: Land) {
        this.land = land;
        this.head = land.head;
        land.head.towns.slots.forEach(([tx, ty], s) => this.slot.set(this.key(tx, -ty - 1), s));
    }
    /** a tile's place among the region's, column and row from the north-west */
    private get cols() { return Math.round((this.head.maxX - this.head.minX) / 250); }
    private key(tx: number, tz: number) { return (tz - this.head.minZ / 250) * this.cols + tx - this.head.minX / 250; }
    /** the towns' tiles as a small picture: 0 none, else the slot + 1 */
    slots() { const w = this.cols, h = Math.round((this.head.maxZ - this.head.minZ) / 250), a = new Uint16Array(w * h); for (const [k, s] of this.slot) a[k] = s + 1; return { w, h, a }; }
    private at(x: number, z: number) { return this.slot.get(this.key(Math.floor(x / 250), Math.floor(z / 250))); }
    height(x: number, z: number): number {
        const s = this.at(x, z), H = this.head, T = H.towns, a = s === undefined ? this.land.far : this.land.townH, w = s === undefined ? H.far.w : T.across * T.n;
        const step = s === undefined ? H.far.step : T.step, ox = s === undefined ? H.minX : Math.floor(x / 250) * 250, oz = s === undefined ? H.minZ : Math.floor(z / 250) * 250, nx = s === undefined ? H.far.w : T.n, nz = s === undefined ? H.far.h : T.n;
        const u = Math.min(nx - 1, Math.max(0, (x - ox) / step)), v = Math.min(nz - 1, Math.max(0, (z - oz) / step)), i = Math.min(nx - 2, Math.floor(u)), j = Math.min(nz - 2, Math.floor(v)), f = u - i, g = v - j;
        const k = (s === undefined ? 0 : Math.floor(s / T.across) * T.n * w + (s % T.across) * T.n) + j * w + i;
        return ((a[k]! * (1 - f) + a[k + 1]! * f) * (1 - g) + (a[k + w]! * (1 - f) + a[k + w + 1]! * f) * g) * H.far.k + H.far.lo;
    }
    kind(x: number, z: number): number {
        const s = this.at(x, z), H = this.head, T = H.towns;
        if (s === undefined) { const i = Math.floor((x - H.minX) / H.land.mpp), j = Math.floor((z - H.minZ) / H.land.mpp); return i < 0 || j < 0 || i >= H.land.w || j >= H.land.h ? LAND.forest : this.land.land[j * H.land.w + i]!; }
        const i = Math.floor((x - Math.floor(x / 250) * 250) / T.mpp), j = Math.floor((z - Math.floor(z / 250) * 250) / T.mpp);
        return this.land.townL[(Math.floor(s / T.across) * T.px + j) * T.across * T.px + (s % T.across) * T.px + i]!;
    }
}
/** Land smaller than this is an island (squares of 10 m: 50 ha). */
const ISLAND = 5000;
/** Where one goes out into the town from (x, z): there, or from out on a lake, farther from land than one may swim (REACH),
 *  on the nearest shore: a little way up on it, in the kommun, and not on an island one can't get off (ISLAND). (Null: outside the kommun, or no shore within 3 km.) */
export function ashore(g: Ground, x: number, z: number): { x: number; z: number } | null {
    const border = { rings: g.land.things.border };
    if (g.kind(x, z) !== LAND.water) return { x, z };
    if (!inKommun(border, x, z)) return null;
    const isles = new Set<string>(), key = (i: number, j: number) => `${i},${j}`;
    const mainland = (px: number, pz: number) => {
        const i0 = Math.round(px / 10), j0 = Math.round(pz / 10); if (isles.has(key(i0, j0))) return false;
        const seen = new Set([key(i0, j0)]), left = [[i0, j0]];
        for (let q = left.pop(); q; q = left.pop()) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const i = q[0]! + a!, j = q[1]! + b!, k = key(i, j); if (seen.has(k) || g.kind(i * 10, j * 10) === LAND.water) continue;
            seen.add(k); left.push([i, j]); if (seen.size >= ISLAND) return true;
        }
        for (const k of seen) isles.add(k); return false;
    };
    for (let r = 5; r <= 3000; r += r < 100 ? 5 : 10) for (let k = 0, n = Math.max(8, Math.round(r < 100 ? r : r * 0.63)); k < n; k++) {
        const a = (k / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), px = x + c * r, pz = z + s * r;
        if (g.kind(px, pz) === LAND.water || g.kind(px + c * 8, pz + s * 8) === LAND.water || !inKommun(border, px + c * 8, pz + s * 8) || !mainland(px + c * 8, pz + s * 8)) continue;
        return r <= REACH ? { x, z } : { x: px + c * 8, z: pz + s * 8 };
    }
    return null;
}
export { WAY, LAND };
