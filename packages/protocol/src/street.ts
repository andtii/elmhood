// Street cross-section shared by the pipeline (where furniture and trees go) and the client (how
// roads are drawn), and the rule that keeps things that stand on the ground out of the road.
//
// The client draws a drivable road as a carriageway band of the road's width around the OSM
// centreline, joined to crossing streets with rounded corners (STREET.fillet), a granite kerb
// (STREET.kerb wide) and, in town, a raised pavement STREET.pavement wide behind it.
// Mapped trees, benches, bins and lamps keep their OSM position when it is clear of all that;
// one that lands in the carriageway, on the kerb, on a crossing or by the rails is moved to the
// nearest clear spot (just outside the kerb on its own side, at the same place along the road)
// or dropped when none is near (inside a junction, inside a building).

export type XZ = [number, number];

export const STREET = {
    /** Granite kerb width, metres. */
    kerb: 0.15,
    /** Raised pavement width behind the kerb, metres. */
    pavement: 2.0,
    /** Radius of the rounded corners between crossing streets' carriageways, metres. */
    fillet: 3.0,
    /** Least distance from the carriageway edge to anything standing beside the road (trunk, post, bench). */
    clear: 0.7,
    /** Zebra crossing length along the road, metres. */
    zebraLen: 3.0,
    /** Least distance from a railway track centreline. */
    rail: 2.5,
    /** Furthest a misplaced object is moved straight out of a road (from the middle of a wide one). */
    maxMove: 6,
    /** Furthest it is moved any other way (around a junction corner, off a crossing); further = dropped. */
    maxShift: 4,
} as const;

/** A drivable road piece as drawn: centreline, full width, and the street it belongs to
 *  (pieces of one street join smoothly; different streets meet with rounded corners). */
export type StreetBand = { pts: XZ[]; width: number; street: string };

export type GroundInput = {
    bands: StreetBand[];
    /** Pedestrian crossing points (on or near a band's centreline). */
    crossings: XZ[];
    /** Building footprints (holes = courtyards, which are open ground). */
    buildings: { footprint: XZ[]; holes?: XZ[][] }[];
    /** Distance to the nearest railway track centreline (Infinity when none). */
    railDistance?: (x: number, z: number) => number;
};

export type PlaceOpts = {
    /** Crossing signs and signals belong at the crossing. */
    crossingOk?: boolean;
};

const CELL = 16;
type Seg = { ax: number; az: number; bx: number; bz: number; hw: number; g: number };
type Zone = { qx: number; qz: number; tx: number; tz: number; across: number };
type Box = { minX: number; minZ: number; maxX: number; maxZ: number };

export class StreetGround {
    private cells = new Map<string, Seg[]>();
    private reach: number;
    private zones: Zone[] = [];
    private houses: { ring: XZ[]; holes: XZ[][]; box: Box }[] = [];
    private houseCells = new Map<string, number[]>();
    private rail: (x: number, z: number) => number;

    constructor(input: GroundInput) {
        const groups = new Map<string, number>();
        let maxHw = 0;
        for (const b of input.bands) {
            let g = groups.get(b.street);
            if (g === undefined) groups.set(b.street, (g = groups.size));
            const hw = b.width / 2;
            maxHw = Math.max(maxHw, hw);
            for (let i = 0; i + 1 < b.pts.length; i++) {
                const [ax, az] = b.pts[i], [bx, bz] = b.pts[i + 1];
                const s: Seg = { ax, az, bx, bz, hw, g };
                const pad = hw + STREET.fillet + STREET.clear + 1;
                this.forCells(Math.min(ax, bx) - pad, Math.min(az, bz) - pad, Math.max(ax, bx) + pad, Math.max(az, bz) + pad,
                    (k) => { const l = this.cells.get(k); if (l) l.push(s); else this.cells.set(k, [s]); });
            }
        }
        this.reach = maxHw + STREET.fillet + STREET.clear + 1;
        // a crossing: the zebra across the nearest band, plus the pavement at both of its ends
        for (const c of input.crossings) {
            let best: { s: Seg; qx: number; qz: number; d: number } | null = null;
            for (const s of this.segsNear(c[0], c[1])) {
                const pr = project(c[0], c[1], s);
                if (pr.d < s.hw + 1.5 && (!best || pr.d < best.d)) best = { s, qx: pr.qx, qz: pr.qz, d: pr.d };
            }
            if (!best) continue;
            const L = Math.hypot(best.s.bx - best.s.ax, best.s.bz - best.s.az) || 1;
            this.zones.push({ qx: best.qx, qz: best.qz, tx: (best.s.bx - best.s.ax) / L, tz: (best.s.bz - best.s.az) / L,
                across: best.s.hw + STREET.kerb + STREET.pavement + 0.5 });
        }
        input.buildings.forEach(({ footprint: ring, holes }, i) => {
            let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
            for (const [x, z] of ring) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
            this.houses.push({ ring, holes: holes ?? [], box: { minX, minZ, maxX, maxZ } });
            this.forCells(minX, minZ, maxX, maxZ, (k) => { const l = this.houseCells.get(k); if (l) l.push(i); else this.houseCells.set(k, [i]); });
        });
        this.rail = input.railDistance ?? (() => Infinity);
    }

    /** Distance from (x, z) to the drawn carriageway's edge (negative inside), as the client's
     *  rounded union draws it: capped at a few metres (enough to tell "clear" from "not"). */
    clearance(x: number, z: number): number {
        const FAR = this.reach;
        const byGroup = new Map<number, number>();
        for (const s of this.segsNear(x, z)) {
            const v = project(x, z, s).d - s.hw;
            const o = byGroup.get(s.g);
            if (o === undefined || v < o) byGroup.set(s.g, v);
        }
        if (byGroup.size === 0) return FAR;
        const vals = [...byGroup.values()].sort((a, b) => a - b);
        let d = Math.min(vals[0], FAR);
        const r = STREET.fillet;
        for (let i = 1; i < vals.length; i++) {
            const b = Math.min(vals[i], FAR);
            d = Math.max(r, Math.min(d, b)) - Math.hypot(Math.max(r - d, 0), Math.max(r - b, 0));
        }
        return d;
    }

    inBuilding(x: number, z: number): boolean {
        for (const i of this.houseCells.get(cellKey(x, z)) ?? []) {
            const h = this.houses[i];
            if (x < h.box.minX || x > h.box.maxX || z < h.box.minZ || z > h.box.maxZ) continue;
            if (inRing(h.ring, x, z) && !h.holes.some((o) => inRing(o, x, z))) return true;
        }
        return false;
    }

    onCrossing(x: number, z: number): boolean {
        const half = STREET.zebraLen / 2 + 0.5;
        for (const c of this.zones) {
            const dx = x - c.qx, dz = z - c.qz;
            if (Math.abs(dx * c.tx + dz * c.tz) < half && Math.abs(-dx * c.tz + dz * c.tx) < c.across) return true;
        }
        return false;
    }

    /** True when something standing at (x, z) is clear of carriageways, kerbs, crossings, rails and buildings. */
    ok(x: number, z: number, opts: PlaceOpts = {}): boolean {
        return this.why(x, z, opts).length === 0;
    }

    /** What (x, z) is too close to: 'road', 'crossing', 'rail', 'building' (empty when clear).
     *  Positions are rounded to centimetres, hence the 1 cm tolerance on the road clearance. */
    why(x: number, z: number, opts: PlaceOpts = {}): string[] {
        const out: string[] = [];
        if (this.clearance(x, z) < STREET.clear - 0.011) out.push('road');
        if (!opts.crossingOk && this.onCrossing(x, z)) out.push('crossing');
        if (this.rail(x, z) < STREET.rail) out.push('rail');
        if (this.inBuilding(x, z)) out.push('building');
        return out;
    }

    /** Where an object mapped at p stands: p itself when it is clear, else the nearest clear spot
     *  (first straight out of the road on its own side; else the nearest clear spot up to
     *  STREET.maxShift from there), never more than STREET.maxMove from p, else null.
     *  Objects mapped inside a building are dropped, not moved out of it. */
    place(p: XZ, opts: PlaceOpts = {}): XZ | null {
        const [x, z] = p;
        if (this.ok(x, z, opts)) return p;
        if (this.inBuilding(x, z)) return null;
        // 1. straight out of each nearby carriageway, on the side the point is on
        const cands: { c: XZ; d: number }[] = [];
        for (const s of this.segsNear(x, z)) {
            const pr = project(x, z, s);
            if (pr.d >= s.hw + STREET.clear) continue;
            const L = Math.hypot(s.bx - s.ax, s.bz - s.az) || 1;
            let nx = -(s.bz - s.az) / L, nz = (s.bx - s.ax) / L;
            if ((x - pr.qx) * nx + (z - pr.qz) * nz < 0) { nx = -nx; nz = -nz; }
            const off = s.hw + STREET.clear + 0.01;
            const c: XZ = [r2(pr.qx + nx * off), r2(pr.qz + nz * off)];
            cands.push({ c, d: Math.hypot(c[0] - x, c[1] - z) });
        }
        cands.sort((a, b) => a.d - b.d || a.c[0] - b.c[0] || a.c[1] - b.c[1]);
        const near = cands.filter((c) => c.d <= STREET.maxMove);
        for (const { c } of near) if (this.ok(c[0], c[1], opts)) return c;
        // 2. the nearest clear spot on growing rings around the kerb spot (crossings, junction
        //    corners), or around the point itself when it is not in a road (kerb, rails)
        const [bx, bz] = near.length ? near[0].c : p;
        const N = 48;
        for (let r = 0.25; r <= STREET.maxShift + 1e-9; r += 0.25) {
            for (let k = 0; k < N; k++) {
                const a = (k / N) * Math.PI * 2;
                const c: XZ = [r2(bx + Math.cos(a) * r), r2(bz + Math.sin(a) * r)];
                if (Math.hypot(c[0] - x, c[1] - z) <= STREET.maxMove && this.ok(c[0], c[1], opts)) return c;
            }
        }
        return null;
    }

    private segsNear(x: number, z: number): Seg[] {
        return this.cells.get(cellKey(x, z)) ?? [];
    }

    private forCells(x0: number, z0: number, x1: number, z1: number, f: (k: string) => void) {
        for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++)
            for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) f(`${i},${j}`);
    }
}

const cellKey = (x: number, z: number) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
const r2 = (v: number) => Math.round(v * 100) / 100;

function project(x: number, z: number, s: Seg) {
    const dx = s.bx - s.ax, dz = s.bz - s.az, L = dx * dx + dz * dz || 1;
    const u = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / L));
    const qx = s.ax + u * dx, qz = s.az + u * dz;
    return { qx, qz, d: Math.hypot(x - qx, z - qz) };
}

function inRing(ring: XZ[], x: number, z: number): boolean {
    let r = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, zi] = ring[i], [xj, zj] = ring[j];
        if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) r = !r;
    }
    return r;
}
