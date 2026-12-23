// The rules of the town audit (town-audit.ts): what looks wrong in a town, found in its data and in the
// ground the client draws from it. Pure; numbers in, faults out. How a street is laid, how high the
// ground is and how far things are apart come from packages/protocol, never from here.
import { triangle, type Mesh } from '../../apps/client/src/world/triangles.ts';
import { inRing } from '../../packages/protocol/src/ring.ts';
import { edgeDist, lineDist, nearestOnSeg, segSegDist } from '../../packages/protocol/src/segment.ts';
import { segMeet } from '../../packages/protocol/src/segMeet.ts';
import { GRAVEL_SURFACES, onBuiltUp, streetEdges } from '../../packages/protocol/src/frontage.ts';
import { STREET, type XZ } from '../../packages/protocol/src/street.ts';
import { ringArea } from '../../packages/town-kit/src/facade.ts';
import { SUNK } from '../../packages/town-kit/src/floors.ts';

/** The kinds of fault: what they are called, and how much one of `full` size (m, or m2) on the busiest spot is worth. */
export const KINDS = {
    'road-ground': { what: 'grass or bare ground in a roadway', worth: 10, full: 6 },
    'road-other': { what: 'another surface in a roadway (gravel in asphalt, asphalt in gravel)', worth: 8, full: 12 },
    'seam-steps': { what: 'asphalt and stone or gravel that meet in a stair of squares', worth: 5, full: 10 },
    'pavement-ground': { what: 'grass or gravel in a pavement', worth: 6, full: 6 },
    'pavement-cut': { what: 'a street whose pavement or kerb ends where the next tile begins', worth: 7, full: 1 },
    'scrap': { what: 'a scrap of grass shut in between street, car park and walls', worth: 2, full: 12 },
    'surface-flips': { what: 'a street whose surface changes and changes back', worth: 6, full: 30 },
    'tunnel-hollow': { what: 'a street that dips into the hollow of a tunnel\'s trench', worth: 8, full: 2 },
    'on-track': { what: 'a fence, hedge, garden or thing on a railway', worth: 10, full: 3 },
    'on-road': { what: 'a fence, hedge, garden or thing in a roadway', worth: 9, full: 4 },
    'on-pavement': { what: 'a fence, hedge or garden on a pavement', worth: 5, full: 6 },
    'over-path': { what: 'a fence or hedge straight across a path', worth: 5, full: 1 },
    'floating': { what: 'a building with air under its walls', worth: 8, full: 1 },
    'sunk': { what: 'ground over a building\'s floor', worth: 6, full: 1 },
    'opening-buried': { what: 'a door, garage door or window that was seen, with its foot in the ground', worth: 5, full: 0.5 },
    'hangs': { what: 'something made by hand that hangs in the air', worth: 5, full: 0.5 },
    'house-on-road': { what: 'a building in a roadway', worth: 9, full: 10 },
    'house-in-house': { what: 'two buildings in each other', worth: 4, full: 15 },
    'window-cut': { what: 'a home\'s window with a neighbour\'s wall through it', worth: 3, full: 1 },
    'no-door': { what: 'a building without a door', worth: 3, full: 1 },
    'door-away': { what: 'a front door that turns its back on the street', worth: 2, full: 1 },
    'door-air': { what: 'a door that opens into the air', worth: 6, full: 1.5 },
    'door-buried': { what: 'a door with its foot in the ground', worth: 4, full: 1 },
    'door-wall': { what: 'a door that opens into a wall, a fence or a roadway', worth: 5, full: 1 },
    'path-short': { what: 'a path or road that stops just short of the next one', worth: 4, full: 4 },
    'path-nowhere': { what: 'a path or road that ends in nothing', worth: 3, full: 1 },
    'twin-house': { what: 'a house that is a near copy of a neighbour (not in one row)', worth: 1, full: 25 },
    'drive-short': { what: 'a garden\'s path or drive that doesn\'t reach the street', worth: 2, full: 4 },
    'way-unsaid': { what: 'a seen garden whose line doesn\'t say how one gets to the door', worth: 1, full: 1 },
    // (pnpm audit:town --gardens: gardenRules.ts)
    'fence-house': { what: 'a garden\'s fence, hedge or wall through a building', worth: 6, full: 3 },
    'fence-plot': { what: 'a garden\'s fence, hedge or wall in a neighbour\'s plot', worth: 4, full: 6 },
    'fence-way': { what: 'a garden\'s fence, hedge or wall across a drive or a path', worth: 5, full: 2 },
    'fence-double': { what: 'two fences or hedges side by side along one border', worth: 3, full: 8 },
    'in-parking': { what: 'a garden\'s fence or thing in a car park', worth: 5, full: 4 },
    'thing-pavement': { what: 'a garden\'s thing on a pavement or a cycle path', worth: 5, full: 1 },
    'thing-way': { what: 'a garden\'s thing in a drive or a path', worth: 5, full: 1 },
    'tree-way': { what: 'a tree\'s trunk in a drive, a path, a parking bay or a roadway', worth: 6, full: 1 },
    'thing-house': { what: 'a thing in a building', worth: 5, full: 1 },
    'thing-slope': { what: 'a garden\'s thing in the air or in the ground on a slope', worth: 3, full: 1 },
    'drive-wall': { what: 'a drive that ends at a wall with no garage door in it', worth: 4, full: 3 },
    'car-out': { what: 'a car that reaches out of its drive', worth: 6, full: 2 },
    'path-door': { what: 'a front door no path leads to', worth: 3, full: 1 },
} as const;
export type Kind = keyof typeof KINDS;
export type Fault = { kind: Kind; tile: string; x: number; z: number; /** m, or m2 for what covers ground */ size: number; what: string; /** a way one can stand from it and see it (a unit vector) */ out?: XZ };

// ---------------------------------------------------------------- the ground, seen from above

/** What a square of the raster shows: the bare terrain, or SURFACE + the number of the drawn surface (surf.ts). */
export const BARE = 0, SURFACE = 1;

/** A tile's ground in squares of `cell` m, each by its middle. */
export class Raster {
    readonly n: number;
    readonly shows: Uint8Array;
    /** where the terrain comes up through a surface (grow) */
    readonly through: Uint8Array;
    private readonly top: Float32Array;
    readonly x0: number;
    readonly z0: number;
    readonly cell: number;
    constructor(x0: number, z0: number, size: number, cell = 0.5) {
        this.x0 = x0; this.z0 = z0; this.cell = cell;
        this.n = Math.round(size / cell);
        this.shows = new Uint8Array(this.n * this.n);
        this.through = new Uint8Array(this.n * this.n);
        this.top = new Float32Array(this.n * this.n).fill(-Infinity);
    }
    middle(k: number): XZ { return [this.x0 + ((k % this.n) + 0.5) * this.cell, this.z0 + (Math.floor(k / this.n) + 0.5) * this.cell]; }
    /** The square (x, z) lies in, or -1. */
    at(x: number, z: number): number {
        const i = Math.floor((x - this.x0) / this.cell), j = Math.floor((z - this.z0) / this.cell);
        return i < 0 || j < 0 || i >= this.n || j >= this.n ? -1 : j * this.n + i;
    }
    /** Every square whose middle lies in the box. */
    each(x0: number, z0: number, x1: number, z1: number, f: (k: number, x: number, z: number) => void) {
        const lo = (v: number, o: number) => Math.max(0, Math.ceil((v - o) / this.cell - 0.5)), hi = (v: number, o: number) => Math.min(this.n - 1, Math.floor((v - o) / this.cell - 0.5));
        for (let j = lo(z0, this.z0); j <= hi(z1, this.z0); j++) for (let i = lo(x0, this.x0); i <= hi(x1, this.x0); i++) f(j * this.n + i, this.x0 + (i + 0.5) * this.cell, this.z0 + (j + 0.5) * this.cell);
    }
    /** Lays a drawn mesh on it: the highest surface shows. `surf`: what each vertex is made of (the first of its `stride` numbers). */
    lay({ position: p, index }: Mesh, surf: ArrayLike<number>, stride: number) {
        for (let t = 0; t < index.length; t += 3) {
            const a = index[t]! * 3, b = index[t + 1]! * 3, c = index[t + 2]! * 3, s = SURFACE + Math.floor(surf[index[t]! * stride]!);   // (a kerb is granite)
            triangle(p, a, b, c, (x0, z0, x1, z1, y) => this.each(x0, z0, x1, z1, (k, x, z) => { const h = y(x, z); if (h !== null && h > this.top[k]!) { this.top[k] = h; this.shows[k] = s; } }));
        }
    }
    /** The terrain shows where it stands higher than what is laid on it, but where it is cut away. */
    grow(ground: (x: number, z: number) => number, cutAway: (x: number, z: number) => boolean) {
        for (let k = 0; k < this.shows.length; k++) {
            const [x, z] = this.middle(k);
            if (this.shows[k] !== BARE && ground(x, z) > this.top[k]! && !cutAway(x, z)) { this.shows[k] = BARE; this.through[k] = 1; }
        }
    }
    /** The squares joined side by side for which `is` holds, as patches. */
    patches(is: (k: number) => boolean): number[][] {
        const seen = new Uint8Array(this.n * this.n), out: number[][] = [];
        for (let s = 0; s < seen.length; s++) {
            if (seen[s] || !is(s)) continue;
            const patch = [s];
            seen[s] = 1;
            for (const k of patch) for (const q of this.beside(k)) if (q >= 0 && !seen[q] && is(q)) { seen[q] = 1; patch.push(q); }
            out.push(patch);
        }
        return out;
    }
    /** The four squares beside one; -1 for one outside. */
    beside(k: number): [number, number, number, number] {
        const i = k % this.n;
        return [i ? k - 1 : -1, i < this.n - 1 ? k + 1 : -1, k - this.n, k + this.n < this.n * this.n ? k + this.n : -1];
    }
    /** The middle of a square. */
    at2(k: number): XZ { return [this.x0 + ((k % this.n) + 0.5) * this.cell, this.z0 + (Math.floor(k / this.n) + 0.5) * this.cell]; }
    m2(patch: readonly number[]) { return patch.length * this.cell * this.cell; }
    /** The square of a patch nearest its middle. */
    heart(patch: readonly number[]): XZ {
        const at = patch.map((k) => this.middle(k)), mx = at.reduce((s, p) => s + p[0], 0) / at.length, mz = at.reduce((s, p) => s + p[1], 0) / at.length;
        return at.reduce((b, p) => (Math.hypot(p[0] - mx, p[1] - mz) < Math.hypot(b[0] - mx, b[1] - mz) ? p : b));
    }
}

/** The highest point of a mesh at (x, z) that is no higher than `most`; -Infinity where there is none. */
export function topOf({ position, index }: Mesh, x: number, z: number, most: number): number {
    let top = -Infinity;
    for (let t = 0; t < index.length; t += 3) triangle(position, index[t]! * 3, index[t + 1]! * 3, index[t + 2]! * 3, (x0, z0, x1, z1, y) => {
        if (x < x0 || x > x1 || z < z0 || z > z1) return;
        const h = y(x, z);
        if (h !== null && h <= most && h > top) top = h;
    });
    return top;
}

// ---------------------------------------------------------------- streets

export type Road = { edge: string; kind: string; width: number; pts: XZ[]; surface?: string; name?: string; sidewalk?: string; built?: boolean; h?: number[]; bridge?: boolean; tunnel?: boolean; worn?: readonly [boolean, boolean] };
/** What a roadway is made of, as the client sorts it. */
export type Stuff = 'asphalt' | 'gravel' | 'stone';
const STUFFS: readonly Stuff[] = ['asphalt', 'gravel', 'stone'];
export const stuffOf = (surface = ''): Stuff => (GRAVEL_SURFACES.has(surface) ? 'gravel' : surface === 'sett' || surface === 'paving_stones' || surface === 'pebblestone' ? 'stone' : 'asphalt');
const RANK = ['service', 'living_street', 'road', 'unclassified', 'residential', 'tertiary', 'secondary', 'primary', 'trunk', 'motorway'];
const rank = (kind: string) => RANK.indexOf(kind.replace('_link', '')) + 1;
const nameOf = (r: { name?: string; kind: string }) => r.name ?? `a ${r.kind} road`;

/** What lies where in a tile, on its raster's squares, by the data (not by what is drawn). */
export class Plan {
    /** 1 + the index in `roads` of the biggest roadway there; 0: none */
    readonly road: Uint16Array;
    /** what may lie on a roadway there, a bit for each of STUFFS */
    readonly laid: Uint8Array;
    /** half a square in from both its edges */
    readonly pavement: Uint8Array;
    /** ramps and bridges: drawn by themselves, off the ground */
    readonly graded: Uint8Array;
    /** 1 + the index of the building there; 0: none */
    readonly house: Uint16Array;
    /** car parks: asphalt, whatever runs through them */
    readonly parking: Uint8Array;
    /** where streets of different material meet, and how far round it either may lie: the one that goes on is whole there (world/ground/kinds.ts) */
    readonly meets: { p: XZ; r: number }[] = [];
    readonly r: Raster;
    readonly roads: readonly Road[];
    constructor(r: Raster, roads: readonly Road[], houses: readonly { footprint: XZ[]; holes?: XZ[][] }[], isDrive: (kind: string) => boolean, builtUp: (p: XZ) => boolean, parking: readonly { ring: XZ[]; holes?: XZ[][] }[] = [], strips: readonly { ring: XZ[]; holes?: XZ[][]; road?: string }[] = []) {
        const N = r.n * r.n;
        this.r = r; this.roads = roads;
        this.road = new Uint16Array(N); this.laid = new Uint8Array(N); this.pavement = new Uint8Array(N); this.graded = new Uint8Array(N); this.house = new Uint16Array(N); this.parking = new Uint8Array(N);
        // where a street ends at others that go on, they are whole and it begins at their edge: there it is not the one that counts
        const flat = roads.filter((e) => isDrive(e.kind) && !e.h && !e.bridge && !e.tunnel && e.pts.length > 1), ends = new Map<string, Road[]>(), key = (p: XZ) => p.map((v) => Math.round(v * 10)).join();
        for (const e of flat) for (const p of [e.pts[0]!, e.pts[e.pts.length - 1]!]) ends.set(key(p), [...(ends.get(key(p)) ?? []), e]);
        for (const at of ends.values()) if (new Set(at.map((e) => stuffOf(e.surface))).size > 1) { const [e] = at as [Road], p = [e.pts[0]!, e.pts[e.pts.length - 1]!].find((q) => ends.get(key(q)) === at)!; this.meets.push({ p, r: 1.5 * Math.max(...at.map((o) => o.width)) }); }
        const same = (a: Road, b: Road) => stuffOf(a.surface) === stuffOf(b.surface) && (a.edge.split(':')[0] === b.edge.split(':')[0] || (!!a.name && a.name === b.name));
        /** where it ends so, and how far in from there the others may reach */
        const mouths = (e: Road) => [e.pts[0]!, e.pts[e.pts.length - 1]!].flatMap((p) => {
            const others = ends.get(key(p))!.filter((o) => o !== e);
            return others.length && !others.some((o) => same(e, o)) ? [{ p, r: Math.max(...others.map((o) => o.width / 2)) + e.width / 2 }] : [];
        });
        const ending = new Uint8Array(N);
        roads.forEach((e, i) => {
            if (e.pts.length < 2) return;
            if (e.tunnel) return;   // under the street, which goes on over it
            if (e.h || e.bridge) { this.band(e, e.width / 2 + 2, (k) => { this.graded[k] = 1; }); return; }
            if (!isDrive(e.kind)) return;
            const mouth = mouths(e), bit = 1 << STUFFS.indexOf(stuffOf(e.surface));
            this.band(e, e.width / 2, (k) => {
                const was = this.road[k]!, [x, z] = r.middle(k), end = mouth.some((m) => Math.hypot(x - m.p[0], z - m.p[1]) < m.r) ? 1 : 0;
                // of several that all end there any may be the one laid whole
                if (was && end && ending[k]) this.laid[k]! |= bit;
                else if (!was || end < ending[k]!) this.laid[k] = bit;
                if (!was || end < ending[k]! || (end === ending[k] && rank(e.kind) > rank(roads[was - 1]!.kind))) { this.road[k] = i + 1; ending[k] = end; if (!end) this.laid[k] = bit; }
            });
            const { pave } = streetEdges(e, onBuiltUp(e.pts, builtUp));
            if (pave === 'both') this.band(e, e.width / 2 + STREET.pavement - r.cell / 2, (k, d) => { if (d > e.width / 2 + STREET.kerb + r.cell / 2) this.pavement[k] = 1; });
        });
        for (let k = 0; k < N; k++) if (this.road[k]) this.pavement[k] = 0;
        houses.forEach((b, i) => this.fill(b.footprint, b.holes, (k) => { this.house[k] = i + 1; }));
        // the paving beside a street, at its level, is laid as the street, also where a lane comes out through it
        const byEdge = new Map(roads.map((e) => [e.edge, e]));
        for (const a of strips) { const e = byEdge.get(a.road ?? ''); if (e) this.fill(a.ring, a.holes, (k) => { if (this.road[k]) this.laid[k]! |= 1 << STUFFS.indexOf(stuffOf(e.surface)); }); }
        for (const a of parking) this.fill(a.ring, a.holes, (k) => { this.parking[k] = 1; });
    }
    private fill(ring: XZ[], holes: XZ[][] | undefined, f: (k: number) => void) {
        const [x0, z0, x1, z1] = boxOf(ring);
        this.r.each(x0, z0, x1, z1, (k, x, z) => { if (inRing(ring, x, z) && !holes?.some((h) => inRing(h, x, z))) f(k); });
    }
    /** The way the roadway at a square runs (a unit vector). */
    way(k: number): XZ | undefined {
        const e = this.roads[this.road[k]! - 1], p = this.r.middle(k);
        if (!e) return undefined;
        let d = Infinity, way: XZ | undefined;
        for (let i = 1; i < e.pts.length; i++) {
            const [a, b] = [e.pts[i - 1]!, e.pts[i]!], n = nearestOnSeg(...p, a, b), l = Math.hypot(b[0] - a[0], b[1] - a[1]);
            if (l && n.d < d) { d = n.d; way = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }
        }
        return way;
    }
    /** The squares within `half` of a road's middle, square at its ends. */
    private band(e: Road, half: number, f: (k: number, d: number) => void) {
        const last = e.pts.length - 2;
        for (let i = 0; i <= last; i++) {
            const a = e.pts[i]!, b = e.pts[i + 1]!;
            this.r.each(Math.min(a[0], b[0]) - half, Math.min(a[1], b[1]) - half, Math.max(a[0], b[0]) + half, Math.max(a[1], b[1]) + half, (k, x, z) => {
                const n = nearestOnSeg(x, z, a, b), past = (x - n.q[0]) * (b[0] - a[0]) + (z - n.q[1]) * (b[1] - a[1]);
                if (n.d < half && !((i === 0 && n.t <= 0 && past < -1e-6) || (i === last && n.t >= 1 && past > 1e-6))) f(k, n.d);
            });
        }
    }
    /** Is every square round this one road too (so its edge, where a triangle is cut across, doesn't count)? */
    deep(mask: ArrayLike<number>, k: number) { return !!mask[k] && this.r.beside(k).every((q) => q < 0 || mask[q]); }
}
export const boxOf = (ring: readonly XZ[]): [number, number, number, number] => [Math.min(...ring.map((p) => p[0])), Math.min(...ring.map((p) => p[1])), Math.max(...ring.map((p) => p[0])), Math.max(...ring.map((p) => p[1]))];

/** What each drawn surface counts as (its number: surf.ts). Paint, kerbs and islands are neither. */
export type SurfNames = { asphalt: number; slabs: number; gravel: number; setts: number; grass: number };

/** A patch of another street's material no bigger than this (m2) where they meet is that street, whole through the crossing. */
const CROSSING = 15;
/** Ground and other surfaces in the roadways and pavements, by what is drawn on them. */
export function streetFaults(tile: string, plan: Plan, surf: SurfNames): Fault[] {
    const { r } = plan, out: Fault[] = [], made: Record<Stuff, number[]> = { asphalt: [surf.asphalt], gravel: [surf.gravel], stone: [surf.slabs, surf.setts] };
    const kinds = (Object.keys(made) as Stuff[]).flatMap((s) => made[s].map((n) => [SURFACE + n, s] as const)), drawn = new Map<number, Stuff>(kinds);
    // (a tunnel's roof is drawn as grass)
    const bare = (k: number) => r.shows[k] === BARE || r.shows[k] === SURFACE + surf.grass, through = (k: number) => r.through[k] || r.shows[k] !== BARE;
    const free = (k: number) => !plan.graded[k] && !plan.house[k];
    const report = (kind: Kind, least: number, is: (k: number) => boolean, what: (k: number) => string, right?: (at: XZ, m2: number) => boolean) => {
        for (const p of r.patches(is)) if (r.m2(p) >= least) { const [x, z] = r.heart(p); if (right?.([x, z], r.m2(p))) continue; out.push({ kind, tile, x, z, size: r.m2(p), what: what(r.at(x, z)), out: plan.way(r.at(x, z)) }); }
    };
    const road = (k: number) => plan.roads[plan.road[k]! - 1]!;
    // (along the wall of a house the map has in the street there is a kerb and a strip of ground: world/ground/housesIn.ts)
    const byWall = (k: number) => { for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (plan.house[k + j * r.n + i]) return true; return false; };
    report('road-ground', 1, (k) => bare(k) && free(k) && !byWall(k) && plan.deep(plan.road, k), (k) => `${through(k) ? 'the ground comes up through' : 'ground in'} ${nameOf(road(k))}`);
    report('road-other', 3, (k) => { const s = drawn.get(r.shows[k]!); return !!s && free(k) && plan.deep(plan.road, k) && !(plan.parking[k] && s === 'asphalt') && !(plan.laid[k]! & (1 << STUFFS.indexOf(s))); },
        (k) => `${drawn.get(r.shows[k]!)} in ${nameOf(road(k))}, which is ${stuffOf(road(k).surface)}`,
        (at, m2) => m2 < CROSSING && plan.meets.some(({ p, r }) => Math.hypot(at[0] - p[0], at[1] - p[1]) < r));
    report('pavement-ground', 1.5, (k) => (bare(k) || r.shows[k] === SURFACE + surf.gravel) && free(k) && !!plan.pavement[k], (k) => `${!bare(k) ? 'gravel in' : through(k) ? 'the ground comes up through' : 'ground in'} a pavement`);
    // the seam between two kinds of roadway, or of one and a car park, in a stair: corners of whole metres, one after the
    // other (a straight seam at a slant has steps of a square of the raster only, and a street's straight end two corners)
    const lane = (k: number) => k >= 0 && (plan.road[k] || plan.parking[k]) && free(k) ? drawn.get(r.shows[k]!) : undefined, m = Math.round(1 / r.cell), corners: XZ[] = [];
    for (let j = m; j <= r.n - m; j += m) for (let i = m; i <= r.n - m; i += m) {
        const four = [[-m, -m], [0, -m], [-m, 0], [0, 0]].map(([di, dj]) => { const s = lane((j + dj!) * r.n + i + di!); for (let v = 0; s && v < m; v++) for (let u = 0; u < m; u++) if (lane((j + dj! + v) * r.n + i + di! + u) !== s) return undefined; return s; });
        const black = four.filter((s) => s === 'asphalt').length;
        if (four.every((s) => s) && (black === 1 || black === 3)) corners.push([r.x0 + i * r.cell, r.z0 + j * r.cell]);
    }
    while (corners.length) {
        const stair = [corners.pop()!];
        for (const p of stair) for (let q = corners.length - 1; q >= 0; q--) if (Math.hypot(corners[q]![0] - p[0], corners[q]![1] - p[1]) < SEAM) stair.push(...corners.splice(q, 1));
        if (stair.length < 3) continue;
        const [x, z] = stair[stair.length >> 1]!, k = r.at(x, z);
        out.push({ kind: 'seam-steps', tile, x, z, size: stair.length, what: 'two kinds of roadway meet in a stair of squares', out: plan.way(k) });
    }
    return out;
}
/** Corners of a stair no farther from each other than this (m) are one stair's. */
const SEAM = 4.5;

/** Bare ground no bigger than this (m2) shut in on all sides by street and walls is a leftover. */
const SCRAP = 12;
/** ... when this much of the surface round it is of one kind: between two it is a verge. */
const ONE = 0.9;
/** Bare ground nowhere farther than this (m) from a wall is the strip along it, where the map has a street or a yard right by a house (world/ground/housesIn.ts). */
const BY_WALL = 1;
/** Small pieces of bare ground with nothing but surfaces and walls round them, most of it street. `garden`: a garden's own path or drive
 *  lies there: the lawn beside it is a front garden, however small. `walk`: a path runs there: between that and a street's pavement
 *  it is a verge too, though both are paved. `island`: grass laid in a kerb of its own there: somebody meant it. */
export function scraps(tile: string, plan: Plan, { garden, walk, island }: Partial<Record<'garden' | 'walk' | 'island', (x: number, z: number) => boolean>> = {}): Fault[] {
    const { r } = plan, out: Fault[] = [];
    for (const p of r.patches((k) => r.shows[k] === BARE && !plan.house[k] && !plan.graded[k])) {
        if (r.m2(p) > SCRAP || r.m2(p) < 1.5 || p.some((k) => r.through[k])) continue;
        const reach = Math.floor(BY_WALL / r.cell), walled = (k: number) => { for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) if (plan.house[k + j * r.n + i]) return true; return false; };
        if (p.every(walled)) continue;
        const [x, z] = r.heart(p);
        if (island?.(x, z)) continue;
        let street = 0, all = 0, open = false;
        const kinds = new Map<number, number>();
        for (const k of p) for (const q of r.beside(k)) {
            if (q < 0 || plan.graded[q] || r.shows[q] !== BARE && garden?.(...r.at2(q))) open = true;
            else if (r.shows[q] !== BARE || plan.house[q]) { all++; if (!plan.house[q]) { street++; const kind = walk?.(...r.at2(q)) ? -1 : r.shows[q]!; kinds.set(kind, (kinds.get(kind) ?? 0) + 1); } }
        }
        if (open || street < all / 2 || Math.max(...kinds.values()) < ONE * street) continue;
        out.push({ kind: 'scrap', tile, x, z, size: r.m2(p), what: 'grass shut in by paving' });
    }
    return out;
}

export type Edge = { id: string; from: string; to: string; kind: string; drivable: boolean; width: number; pts: XZ[]; surface?: string; name?: string; bridge?: boolean; tunnel?: boolean; h?: number[] };
export const lengthOf = (pts: readonly XZ[]) => pts.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - pts[i - 1]![0], p[1] - pts[i - 1]![1]) : 0), 0);
/** The streets that have a kerb or a pavement in one tile and not in the next: `pieces`, a street's in every tile it passes, each with whether that tile says it
 *  is on built-up land. Where it goes from the one into the other. */
export function cutPavements(pieces: readonly { tile: string; r: Road; land: boolean }[], tileOf: (p: XZ) => string): Fault[] {
    const out: Fault[] = [];
    for (const [, all] of Map.groupBy(pieces.filter(({ r }) => !r.h && !r.bridge && !r.tunnel && r.pts.length > 1), ({ r }) => r.edge)) {
        const says = ({ r, land }: (typeof all)[0]) => { const { kerb, pave } = streetEdges(r, land); return `${kerb} ${pave}`; }, a = all[0]!, b = all.find((o) => o.tile !== a.tile && says(o) !== says(a));
        if (!b) continue;
        const pts = [a, b].flatMap((o) => { const i = o.r.pts.findIndex((p, k) => k > 0 && tileOf(p) !== tileOf(o.r.pts[k - 1]!)); return i > 0 ? [halfWay([o.r.pts[i - 1]!, o.r.pts[i]!])] : []; }), [x, z] = pts[0] ?? b.r.pts[0]!;
        out.push({ kind: 'pavement-cut', tile: a.tile, x, z, size: 1, what: `${nameOf(a.r)}: not the same in ${a.tile} and ${b.tile}` });
    }
    return out;
}
/** The point half way along a line. */
export function halfWay(pts: readonly XZ[]): XZ {
    let left = lengthOf(pts) / 2;
    for (let i = 1; i < pts.length; i++) {
        const [a, b] = [pts[i - 1]!, pts[i]!], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (left <= l && l > 0) return [a[0] + ((b[0] - a[0]) * left) / l, a[1] + ((b[1] - a[1]) * left) / l];
        left -= l;
    }
    return pts[0]!;
}

/** A stretch longer than this (m) of another surface is a road that is made so, not a patch. */
const PATCH = 120;
/** Stretches of a street (by its name, else its OSM way) laid otherwise than the same street on both sides of them. */
export function surfaceFlips(edges: readonly Edge[], tileOf: (p: XZ) => string): Fault[] {
    const streets = new Map<string, Edge[]>();
    for (const e of edges) if (e.drivable) { const k = e.name ?? e.id.split(':')[0]!; const l = streets.get(k); if (l) l.push(e); else streets.set(k, [e]); }
    const out: Fault[] = [];
    for (const list of streets.values()) {
        if (new Set(list.map((e) => stuffOf(e.surface))).size < 2) continue;
        const at = new Map<string, Edge[]>();
        for (const e of list) for (const n of [e.from, e.to]) { const l = at.get(n); if (l) l.push(e); else at.set(n, [e]); }
        const seen = new Set<Edge>();
        for (const first of list) {
            if (seen.has(first)) continue;
            const s = stuffOf(first.surface), patch = [first], ends = new Map<string, Stuff>();
            seen.add(first);
            for (const e of patch) for (const n of [e.from, e.to]) for (const o of at.get(n)!) {
                if (stuffOf(o.surface) !== s) ends.set(n, stuffOf(o.surface));
                else if (!seen.has(o)) { seen.add(o); patch.push(o); }
            }
            const len = patch.reduce((v, e) => v + lengthOf(e.pts), 0), round = [...ends.values()];
            if (ends.size < 2 || len > PATCH || new Set(round).size > 1) continue;
            const [x, z] = halfWay(patch[Math.floor(patch.length / 2)]!.pts);
            out.push({ kind: 'surface-flips', tile: tileOf([x, z]), x, z, size: len, what: `${len.toFixed(0)} m of ${s} in ${nameOf(first)}, ${round[0]} on both sides` });
        }
    }
    return out;
}

/** How far to either side the street is looked at (m), and how much lower than the line between them counts. */
const SPAN = 12, HOLLOW = 0.5;
/** Streets on the ground that dip within SPAN of a tunnel or a ramp: the trench is in the terrain under them. `ground`: NaN where there is no tile. */
export function hollows(edges: readonly Edge[], graded: readonly { pts: XZ[] }[], ground: (x: number, z: number) => number, tileOf: (p: XZ) => string): Fault[] {
    const out: Fault[] = [];
    for (const e of edges) {
        if (!e.drivable || e.bridge || e.tunnel || e.h || lengthOf(e.pts) < 4) continue;
        const near = graded.filter((g) => e.pts.some((p, i) => i > 0 && g.pts.some((q, j) => j > 0 && segSegDist(e.pts[i - 1]!, p, g.pts[j - 1]!, q) < 2 * SPAN)));
        if (!near.length) continue;
        let worst = 0, spot: XZ = e.pts[0]!;
        // (along the street itself, round its bends: beside it and past its ends the land may lie as it likes)
        const spots = along(e.pts, 2, false), n = Math.round(SPAN / 2);
        for (let i = n; i < spots.length - n; i++) {
            const [x, z] = spots[i]!;
            if (!near.some((g) => lineDist(g.pts, x, z) < 2 * SPAN)) continue;
            const dip = (ground(...spots[i - n]!) + ground(...spots[i + n]!)) / 2 - ground(x, z);
            if (dip > worst) { worst = dip; spot = [x, z]; }
        }
        if (worst > HOLLOW) out.push({ kind: 'tunnel-hollow', tile: tileOf(spot), x: spot[0], z: spot[1], size: worst, what: `${nameOf(e)} dips ${worst.toFixed(1)} m` });
    }
    return joined(out, 30);
}

/** Of faults of one kind within `r` of each other the largest. */
export function joined(list: readonly Fault[], r: number): Fault[] {
    const out: Fault[] = [];
    for (const f of [...list].sort((a, b) => b.size - a.size)) if (!out.some((o) => o.kind === f.kind && Math.hypot(o.x - f.x, o.z - f.z) < r)) out.push(f);
    return out;
}

// ---------------------------------------------------------------- things in the way

/** From the middle of a track to where a train's side is (m), and a little. */
export const TRAIN = 1.8;
const STEP = 0.25;
/** How much of a line lies on a track, in a roadway or on a pavement: the longest run of each, in metres, with its middle. */
export function lineFaults(tile: string, plan: Plan, rails: readonly { pts: XZ[] }[], pts: readonly XZ[], name: string): Fault[] {
    const runs: Partial<Record<Kind, { n: number; at: XZ }>> = {};
    let kind: Kind | null = null, run: XZ[] = [];
    const flush = () => { if (kind && run.length > (runs[kind]?.n ?? 0)) runs[kind] = { n: run.length, at: run[run.length >> 1]! }; run = []; };
    for (let i = 1; i < pts.length; i++) {
        const [a, b] = [pts[i - 1]!, pts[i]!], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / STEP));
        for (let s = 0; s < n; s++) {
            const p: XZ = [a[0] + ((b[0] - a[0]) * s) / n, a[1] + ((b[1] - a[1]) * s) / n], k = plan.r.at(...p);
            const now: Kind | null = k < 0 || plan.graded[k] ? null : rails.some((t) => lineDist(t.pts, ...p) < TRAIN) ? 'on-track' : plan.deep(plan.road, k) ? 'on-road' : !!plan.pavement[k] ? 'on-pavement' : null;
            if (now !== kind) { flush(); kind = now; }
            if (now) run.push(p);
        }
    }
    flush();
    const where = (k: Kind, [x, z]: XZ) => (k === 'on-road' ? `in ${nameOf(plan.roads[plan.road[plan.r.at(x, z)]! - 1]!)}` : k === 'on-track' ? 'on the railway' : 'on a pavement');
    return (Object.entries(runs) as [Kind, { n: number; at: XZ }][]).filter(([k, v]) => v.n * STEP >= (k === 'on-pavement' ? 1.5 : 0.5))
        .map(([k, v]) => ({ kind: k, tile, x: v.at[0], z: v.at[1], size: v.n * STEP, what: `${name} ${where(k, v.at)}` }));
}

/** A thing by its middle on a track or in a roadway. */
export function thingFaults(tile: string, plan: Plan, rails: readonly { pts: XZ[] }[], p: XZ, r: number, name: string): Fault[] {
    const k = plan.r.at(...p), on = (kind: Kind, what: string): Fault[] => [{ kind, tile, x: p[0], z: p[1], size: 2 * r, what: `${name} ${what}` }];
    if (k < 0 || plan.graded[k]) return [];
    if (rails.some((t) => lineDist(t.pts, ...p) < TRAIN + r)) return on('on-track', 'on the railway');
    return plan.deep(plan.road, k) ? on('on-road', `in ${nameOf(plan.roads[plan.road[k]! - 1]!)}`) : [];
}

/** Where a barrier crosses the middle of a path. */
export function overPaths(tile: string, bounds: { minX: number; maxX: number; minZ: number; maxZ: number }, paths: readonly Road[], pts: readonly XZ[], name: string): Fault[] {
    const out: Fault[] = [];
    for (const r of paths) for (let i = 1; i < r.pts.length; i++) for (let j = 1; j < pts.length; j++) {
        const [a, b, c, d] = [r.pts[i - 1]!, r.pts[i]!, pts[j - 1]!, pts[j]!];
        const at = segMeet(a, b, c, d);
        if (!at) continue;
        const [x, z] = at;
        if (x >= bounds.minX && x < bounds.maxX && z >= bounds.minZ && z < bounds.maxZ) out.push({ kind: 'over-path', tile, x, z, size: 1, what: `${name} across a ${r.kind}` });
    }
    return out;
}

// ---------------------------------------------------------------- buildings

export type House = { id: string; kind: string; address?: string; name?: string; footprint: XZ[]; base: number; ground?: number; foot?: number };
export const called = (b: House) => b.name ?? b.address ?? `${b.kind === 'yes' ? 'building' : b.kind} ${b.id}`;
/** Roofs on posts: one walks and drives under them; and the trolley shelters, which stand among a car park's bays. */
export const isOpen = (b: { kind: string }) => b.kind === 'roof' || b.kind === 'carport' || b.kind === 'trolleys';

/** The spots along a ring, `step` m apart at most (`round`: false: along a line). */
export function along(ring: readonly XZ[], step: number, round = true): XZ[] {
    return (round ? ring : ring.slice(0, -1)).flatMap((a, i) => { const b = ring[(i + 1) % ring.length]!, n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); return Array.from({ length: n }, (_, k): XZ => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); });
}

/** So much ground (m) over the floor is too much: where nobody has said how the house stands; and where its floor is laid by the ground in
 *  front (`foot`, town-kit's tile-looks.ts), whose plot may well rise behind it: there, up to its made-up windows. */
const TO_WINDOWS = 0.85;

/** Ground lower than the foot of a building's walls (`sink` below its lowest ground), or higher than its floor. */
export function standingFaults(tile: string, b: House, ground: (x: number, z: number) => number, sink: number): Fault[] {
    let gap = 0, over = 0, low: XZ = b.footprint[0]!, high = low;
    const foot = (b.ground ?? b.base) - sink;
    for (const p of along(b.footprint, 1)) {
        const g = ground(...p);
        if (foot - g > gap) { gap = foot - g; low = p; }
        if (g - b.base > over) { over = g - b.base; high = p; }
    }
    const out: Fault[] = [];
    if (gap > 0.1) out.push({ kind: 'floating', tile, x: low[0], z: low[1], size: gap, what: `${called(b)}: ${gap.toFixed(1)} m of air under a wall` });
    if (over > (b.foot === undefined ? SUNK : TO_WINDOWS) && !isOpen(b)) out.push({ kind: 'sunk', tile, x: high[0], z: high[1], size: over, what: `${called(b)}: the ground is ${over.toFixed(1)} m over the floor` });
    return out;
}

/** Two buildings whose walls touch were surveyed apart (OpenStreetMap's from the air, Lantmäteriet's on the ground), so one stands
 *  this far into the other at most and is built onto it in life (m). */
const SURVEYED = 1;
/** ... or with this much of itself: the corner of a garage in the house it is built onto. */
const CORNER = 0.25;

/** How far (m) the corners of either ring, and points along it, are at most inside the other. */
function deepest(a: readonly XZ[], b: readonly XZ[]): number {
    let d = 0;
    for (const [p, q] of [[a, b], [b, a]] as const) for (const s of along(p, 0.25)) if (inRing(q, ...s)) d = Math.max(d, edgeDist(q, ...s));
    return d;
}

/** A service road that ends at a building's wall, or in under it, is the drive to its door: a garage's, a loading bay's (m). */
const AT_WALL = 1;
const leadsIn = (road: Road, b: House) => road.kind === 'service' && [road.pts[0]!, road.pts.at(-1)!].some(([x, z]) => inRing(b.footprint, x, z) || edgeDist(b.footprint, x, z) <= AT_WALL);

/** Buildings in the roadways (but for the drive that leads in), and in each other (but for a strip along a wall: SURVEYED). `roadway`: whether what is drawn there is one (a street keeps off a wall it is given in the map). */
export function overlapFaults(tile: string, plan: Plan, houses: readonly House[], roadway: (shown: number) => boolean = () => true): Fault[] {
    const { r } = plan, out: Fault[] = [], inRoad = new Map<number, number[]>(), pairs = new Map<string, number[]>();
    const put = <K>(m: Map<K, number[]>, key: K, k: number) => { const l = m.get(key); if (l) l.push(k); else m.set(key, [k]); };
    houses.forEach((b, i) => {
        if (isOpen(b)) return;
        const [x0, z0, x1, z1] = boxOf(b.footprint);
        r.each(x0, z0, x1, z1, (k, x, z) => {
            const o = plan.house[k]!;
            if (!o || !inRing(b.footprint, x, z)) return;
            if (o !== i + 1 && !isOpen(houses[o - 1]!)) put(pairs, `${Math.min(o - 1, i)} ${Math.max(o - 1, i)}`, k);
            if (plan.deep(plan.road, k) && !plan.graded[k] && roadway(r.shows[k]!)) put(inRoad, i, k);
        });
    });
    for (const [i, all] of inRoad) {
        const cells = all.filter((k) => !leadsIn(plan.roads[plan.road[k]! - 1]!, houses[i]!));
        if (r.m2(cells) < 1) continue;
        const [x, z] = r.heart(cells);
        out.push({ kind: 'house-on-road', tile, x, z, size: r.m2(cells), what: `${called(houses[i]!)} in ${nameOf(plan.roads[plan.road[cells[0]!]! - 1]!)}` });
    }
    for (const [key, cells] of pairs) if (r.m2(cells) >= 2) { const [i, j] = key.split(' ').map(Number) as [number, number], [x, z] = r.heart(cells);
        const a = houses[i]!.footprint, b = houses[j]!.footprint;
        // (one that lies mostly in the other is the same building twice, however narrow)
        const share = r.m2(cells) / Math.min(Math.abs(ringArea(a)), Math.abs(ringArea(b)));
        if (share < CORNER || share < 0.5 && deepest(a, b) <= SURVEYED) continue;
        out.push({ kind: 'house-in-house', tile, x, z, size: r.m2(cells), what: `${called(houses[i]!)} and ${called(houses[j]!)}` }); }
    return out;
}

export type Door = { x: number; z: number; nx: number; nz: number };
/** A door more than this over what is before it, or under it (m), is one nobody walks through. */
const STEP_UP = 0.6, BURIED = 0.4;
/** A building's front door (null: it has none): `sill` its foot, `before` the height of what one steps out on, `street` where
 *  its street is, `wall` what stands in the way before it. */
export function doorFaults(tile: string, b: House, middle: XZ, door: Door | null, at: { sill: number; before: number; street?: XZ; wall?: string; /** how much over and under is too much, when it isn't STEP_UP and BURIED */ up?: number; down?: number }): Fault[] {
    if (!door) return [{ kind: 'no-door', tile, x: middle[0], z: middle[1], size: 1, what: `${called(b)} has no door` }];
    const out: Fault[] = [], add = (kind: Kind, size: number, what: string) => out.push({ kind, tile, x: door.x, z: door.z, size, out: [door.nx, door.nz], what: `${called(b)}: ${what}` });
    const up = at.sill - at.before;
    if (up > (at.up ?? STEP_UP)) add('door-air', up, `the door is ${up.toFixed(1)} m over the ground`);
    if (-up > (at.down ?? BURIED)) add('door-buried', -up, `the ground is ${(-up).toFixed(1)} m up the door`);
    if (at.wall) add('door-wall', 1, `the door opens into ${at.wall}`);
    if (at.street) {
        // (from the house's middle: a door in the gable of a house close by its street is sideways to it, not away)
        const dx = at.street[0] - middle[0], dz = at.street[1] - middle[1], d = Math.hypot(dx, dz);
        if (d > 1 && (dx * door.nx + dz * door.nz) / d < -0.3) add('door-away', 1, 'the front door turns its back on the street');
    }
    return out;
}

// ---------------------------------------------------------------- ways that end

/** No fault when a way ends this near what one goes to (m); a road's yard may be this wide. */
const THERE = 4, YARD = 15;
/** A way no longer than this (m) is a scrap of the map's; and so long a stub of a street, by the street itself, is its corner. */
const BIT = 1.5, STUB = 10;
/** Beyond this (m) a way that stops isn't on its way to the next one. */
const SHORT = 8;
/** Ways that stop before the next one, or in nothing. `goal`: how far it is to something one goes to (a building, a car park, a pitch, water);
 *  `wild`: woods and fields, where a path may just end; `known`: there is a tile there; `led`: it is drawn on from there;
 *  `yard`: a works' or shop's ground, which is where a road to it ends. A nameless service road or track ends where whoever laid it was going:
 *  at a clearing, a gate, a stack of timber, a back yard. */
export function endFaults(edges: readonly Edge[], at: { goal(p: XZ): number; wild(p: XZ): boolean; known(p: XZ): boolean; paved(e: Edge): boolean; led?(e: Edge, p: XZ): boolean; yard?(p: XZ): boolean }, tileOf: (p: XZ) => string): Fault[] {
    const deg = new Map<string, number>(), out: Fault[] = [];
    for (const e of edges) for (const n of [e.from, e.to]) deg.set(n, (deg.get(n) ?? 0) + 1);
    const boxes = edges.map((e) => boxOf(e.pts));
    for (const e of edges) for (const [node, p] of [[e.from, e.pts[0]!], [e.to, e.pts[e.pts.length - 1]!]] as const) {
        if (deg.get(node) !== 1 || e.tunnel || e.bridge || !at.known(p) || at.led?.(e, p) || lengthOf(e.pts) < BIT || at.goal(p) < (e.drivable ? YARD : THERE)) continue;
        let gap = Infinity, to: Edge | null = null;
        edges.forEach((o, i) => {
            const b = boxes[i]!, r = SHORT + o.width / 2 + 3;
            if (o === e || o.tunnel || o.bridge || p[0] < b[0] - r || p[1] < b[1] - r || p[0] > b[2] + r || p[1] > b[3] + r) return;
            const d = lineDist(o.pts, ...p) - o.width / 2 - (at.paved(o) ? STREET.kerb + STREET.pavement : 0);
            if (d < gap) { gap = d; to = o; }
        });
        if (gap < 0.6) continue;
        if (gap < SHORT && e.name && e.name === to!.name && lengthOf(e.pts) < STUB) continue;
        // (it comes from that one: a stub by a bend, or a road beside its path, not a way on its way there)
        if (gap < SHORT && [to!.from, to!.to].includes(node === e.from ? e.to : e.from)) continue;
        if (gap < SHORT) out.push({ kind: 'path-short', tile: tileOf(p), x: p[0], z: p[1], size: gap, what: `a ${e.kind} stops ${gap.toFixed(1)} m short of ${nameOf(to!)}` });
        else if (!at.wild(p) && !(e.drivable && (at.yard?.(p) || (!e.name && /^(service|track)$/.test(e.kind))))) out.push({ kind: 'path-nowhere', tile: tileOf(p), x: p[0], z: p[1], size: 1, what: `${nameOf(e)} ends in nothing` });
    }
    return out;
}

/** How far a garden's strip `w` wide is from the street it leads to, straight on from its round end at `b` (m): null when that lies in the next tile. */
export function stripGap(r: Raster, a: XZ, b: XZ, w: number, most = 10): number | null {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, end = w / 2 + r.cell / 2;
    for (let d = end; d < most + end; d += r.cell) {
        const k = r.at(b[0] + ((b[0] - a[0]) / l) * d, b[1] + ((b[1] - a[1]) / l) * d);
        if (k < 0) return null;
        if (r.shows[k] !== BARE) return d - end;
    }
    return most;
}

// ---------------------------------------------------------------- how much a player sees of it

/** Where people are most: between the square and Köpmangatan; and how fast that thins out (m). */
const CENTRE: XZ = [150, -150], THIN = 600;
/** What a fault is worth: its kind, how big it is, how near a street or a path it lies (`near`, m), and three times as much in the middle of town. */
export function seen(f: Fault, near: number): number {
    const k = KINDS[f.kind], size = Math.sqrt(Math.min(1, f.size / k.full)), close = 1 / (1 + Math.max(0, near - 8) / 15);
    return k.worth * size * close * (1 + 2 * Math.exp(-Math.hypot(f.x - CENTRE[0], f.z - CENTRE[1]) / THIN));
}
/** The game's ?pos= that stands 10 m out from (x, z) (`out`, a unit vector; else due south) and looks at it. */
export function posOf(x: number, z: number, [dx, dz]: XZ = [0, 1]): string {
    // (the player's yaw: ahead is (-sin, -cos))
    return `?pos=${(x + dx * 10).toFixed(0)},${(z + dz * 10).toFixed(0)},${(Math.atan2(dx, dz) + 0).toFixed(2)}`;
}
/** Two homes that are alike as they should be: both were seen in life (looks.ts), where a quarter of the homes have a near copy beside them;
 *  or both stand in rows, one row or two beside each other, which are built as one group. */
export const meantAlike = (a: { row?: string; seen: boolean }, b: { row?: string; seen: boolean }) => a.seen && b.seen || !!a.row && !!b.row;
/** Houses nearer than `r` that `same` can't tell apart, once per house, the nearest twin named. `alike`: they are meant to be (meantAlike). */
export function twins<T extends { id: string; x: number; z: number; tile: string }>(list: readonly T[], r: number, same: (a: T, b: T) => boolean, alike: (a: T, b: T) => boolean): Fault[] {
    const cells = Map.groupBy(list, (h) => `${Math.floor(h.x / r)} ${Math.floor(h.z / r)}`), out: Fault[] = [];
    for (const a of list) {
        const i = Math.floor(a.x / r), j = Math.floor(a.z / r);
        let twin: T | undefined, best = r;
        for (let k = 0; k < 9; k++) for (const b of cells.get(`${i + (k % 3) - 1} ${j + Math.floor(k / 3) - 1}`) ?? []) {
            const d = Math.hypot(a.x - b.x, a.z - b.z);
            if (b !== a && d < best && !alike(a, b) && same(a, b)) { best = d; twin = b; }
        }
        if (twin) out.push({ kind: 'twin-house', tile: a.tile, x: a.x, z: a.z, size: r - best, what: `${a.id} looks like ${twin.id}, ${best.toFixed(0)} m away` });
    }
    return out;
}
/** Faults within `r` of a worse one belong to its place. In: the worst first. */
export function places<T extends Fault>(list: readonly T[], r = 10): T[][] {
    const out: T[][] = [];
    for (const f of list) { const p = out.find(([o]) => Math.hypot(o!.x - f.x, o!.z - f.z) < r); if (p) p.push(f); else out.push([f]); }
    return out;
}
