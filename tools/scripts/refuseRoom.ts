// What stands by the streets, for the refuse truck to keep clear of (docs/design/refuse-truck.md): walls, fences, hedges, parked cars,
// lamps, signs, trees, mailboxes. As the game has them (loadedTiles.ts); a bay is taken for one with a car in it.
import { inRing, nearestOnSeg, segsCross, tileId } from '../../packages/protocol/src/index.ts';
import { siteOf } from '../../apps/client/src/world/site.ts';
import { planGardens } from '../../apps/client/src/world/gardens/plan.ts';
import { frontsOf } from '../../apps/client/src/world/gardens/overEdges.ts';
import { placeBus, type Line, type Place } from '../../packages/buses/src/plan.ts';
import { edgeWays } from './edgeWays.ts';
import { loadedTile } from './loadedTiles.ts';
import { TRUCK, TRUCK_WIDTH } from '../../packages/protocol/src/refuse.ts';

type XZ = [number, number];
type Thing = { a: XZ; b: XZ; what: string };
/** Half the truck's width, its mirrors folded (m). */
export const HALF = TRUCK_WIDTH / 2;
/** Painted on the ground, or hung high over it. */
const FLAT = new Set(['zebra', 'crossing', 'manhole', 'traffic_signals', 'give_way', 'stop']);

type Laid = NonNullable<ReturnType<typeof loadedTile>> & { gardens: ReturnType<typeof planGardens> };
const laid = new Map<string, Laid | null>();
let over: ReturnType<typeof edgeWays> | null = null;
/** A tile as the game has it, with its gardens: kept, as what stands in the way and the bins both go by it. */
export function laidOut(root: string, id: string): Laid | null {
    const had = laid.get(id);
    if (had !== undefined) return had;
    const l = loadedTile(root, id, frontsOf((over ??= edgeWays(root))[id]));
    const all = l ? { ...l, gardens: planGardens(l.t, (b) => l.hand.has(b), siteOf(l.t, [])) } : null;
    laid.set(id, all);
    return all;
}

export class Room {
    private tiles = new Map<string, Thing[]>();
    private root: string;
    constructor(root: string) { this.root = root; }

    private of(id: string): Thing[] {
        const had = this.tiles.get(id);
        if (had) return had;
        const l: Thing[] = [], tile = laidOut(this.root, id);
        this.tiles.set(id, l);
        if (!tile) return l;
        const line = (p: readonly XZ[], what: string, closed = false) => { for (let i = 0; i + (closed ? 0 : 1) < p.length; i++) l.push({ a: p[i]!, b: p[(i + 1) % p.length]!, what }); };
        const post = (x: number, z: number, r: number, what: string) => line([[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]], what, true);
        const box = (x: number, z: number, yaw: number, w: number, long: number, what: string) => { const s = Math.sin(yaw), c = Math.cos(yaw); line(([[w, long], [-w, long], [-w, -long], [w, -long]] as XZ[]).map(([u, v]): XZ => [x + c * u + s * v, z - s * u + c * v]), what, true); };
        const { t, streets, gardens } = tile;
        for (const b of t.buildings) line(b.footprint as XZ[], 'wall', true);
        for (const b of t.barriers ?? []) line(b.pts as XZ[], 'fence');
        for (const p of t.props) if (!FLAT.has(p.kind)) post(p.p[0], p.p[1], 0.1, p.kind);
        for (const s of (streets as { signs?: { p: XZ }[] } | undefined)?.signs ?? []) post(s.p[0], s.p[1], 0.05, 'sign');
        for (const r of streets?.bays ?? []) r.at.forEach(([x, z, yaw], i) => { if (!r.no?.includes(i)) box(x!, z!, yaw!, 0.88, 2.2, 'parked car'); });
        for (const g of gardens) {
            for (const f of g.fences) line(f.pts as XZ[], f.kind);
            for (const x of g.things) if (x.kind === 'car') box(x.x, x.z, x.yaw, 0.88, 2.1, 'parked car'); else if (x.kind === 'mailbox') post(x.x, x.z, 0.2, 'mailbox');
        }
        return l;
    }

    /** What the truck touches, its front door at `s` on its way, and on which side of it that is: 1 its right, -1 its left. */
    touched(l: Line, s: number): Map<string, number> {
        const [c, mx, mz] = cornersAt(l, s), out = new Map<string, number>();
        const rx = c[3]![0] - c[2]![0], rz = c[3]![1] - c[2]![1], sideOf = (p: XZ) => (p[0] - mx) * rx + (p[1] - mz) * rz;
        for (const dx of [-12, 12]) for (const dz of [-12, 12]) for (const q of this.of(tileId(Math.floor((mx + dx) / 250), Math.floor(-(mz + dz) / 250)))) {
            if ((q.a[0] < mx - 8 && q.b[0] < mx - 8) || (q.a[0] > mx + 8 && q.b[0] > mx + 8) || (q.a[1] < mz - 8 && q.b[1] < mz - 8) || (q.a[1] > mz + 8 && q.b[1] > mz + 8)) continue;
            if (!inRing(c, q.a[0], q.a[1]) && !c.some((k, i) => segsCross(k, c[(i + 1) % 4]!, q.a, q.b))) continue;
            // (by the point of it nearest the truck's middle)
            const { q: near } = nearestOnSeg(mx, mz, q.a, q.b);
            out.set(q.what, sideOf(near) >= 0 ? 1 : -1);
        }
        return out;
    }
}
const at: Place = { ax: 0, az: 0, bx: 0, bz: 0 };
/** The truck's corners there, and its middle. */
export function cornersAt(l: Line, s: number): [XZ[], number, number] {
    placeBus(l, s, TRUCK, 0, at);
    const L = Math.hypot(at.ax - at.bx, at.az - at.bz) || 1, ux = (at.ax - at.bx) / L, uz = (at.az - at.bz) / L, mx = (at.ax + at.bx) / 2, mz = (at.az + at.bz) / 2, h = TRUCK / 2;
    return [([[h, HALF], [h, -HALF], [-h, -HALF], [-h, HALF]] as XZ[]).map(([u, v]): XZ => [mx + ux * u - uz * v, mz + uz * u + ux * v]), mx, mz];
}
