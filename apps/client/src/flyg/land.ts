// The land on the page's own side: its height and what it is at a place, for the flight, the landing and the trees.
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
export { WAY, LAND };
