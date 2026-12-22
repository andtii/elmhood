// Frontage paving: in town, the strip between a street's drawn pavement and the house fronts is
// paved, as it is in Älmhult's centre (Södra Torggatan, Stationsplan, Köpmangatan ...). Without it
// that strip was drawn as lawn with scattered garden trees.
//
// For every kerbed street with a pavement (the same rule the client draws by, protocol
// streetEdges), sample each side every FRONTAGE.step metres: a ray goes straight out from the
// centreline; if the first thing it meets is a town building's wall no more than FRONTAGE.maxGap
// beyond the pavement edge, that sample is paved from the pavement edge to the wall. Runs of
// paved samples become strip polygons. A ray that first crosses another drivable road, mapped
// grass or water stops there (that ground is what OSM says it is).
import { STREET, FRONTAGE, streetEdges, type XZ } from '@elmhood/protocol';

/** Streets without a pavement are paved up to these buildings only (shops, flats, offices,
 *  public buildings), never up to houses, sheds or barns along a road. */
export const TOWN_KINDS = new Set(['retail', 'commercial', 'apartments', 'office', 'civic', 'public', 'government', 'hotel',
  'school', 'train_station', 'church', 'kiosk', 'supermarket', 'bank', 'townhall', 'library']);
/** Streets that get frontage paving without a pavement: not service roads or tracks. */
const STREETS = new Set(['primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'road']);
import { pointInRing } from './osm.ts';

/** level 'pavement': raised behind a kerb; 'road': at road level, part of the street's surface
 *  (living streets, streets without a pavement); 'walk': at path level beside a pedestrian street. */
export type FrontageStrip = { id: string; road: string; level: 'pavement' | 'road' | 'walk'; ring: XZ[] };

type Edge = { id: string; drivable: boolean; tunnel?: boolean; kind: string; surface?: string; sidewalk?: string; width: number; pts: XZ[] };
type Building = { id: string; kind?: string; footprint: XZ[] };
/** Building kinds that are shopfronts by themselves. */
const FRONT_KINDS = new Set(['retail', 'commercial', 'office', 'civic', 'public', 'government', 'hotel', 'train_station',
  'church', 'kiosk', 'supermarket', 'bank', 'townhall', 'library', 'school']);
type Area = { outer: XZ[]; holes: XZ[][] };

export type FrontageInput = {
    edges: Edge[];
    buildings: Building[];
    builtUp: Area[];
    /** ground the strip never crosses: mapped grass, parks, water */
    keep: Area[];
    /** shop / café / office points: a building with one inside is a shopfront */
    shops?: XZ[];
    /** buildings that keep the ground in front of them (front gardens seen on Street View) */
    gardens?: Set<string>;
};

const r2 = (v: number) => Math.round(v * 100) / 100;
export const inArea = (p: XZ, a: Area) => pointInRing(p, a.outer) && !a.holes.some((h) => pointInRing(p, h));

/** Distance along the ray o + t*d to the first crossing with a ring, or Infinity. */
function rayRing(ox: number, oz: number, dx: number, dz: number, ring: XZ[], tMax: number) {
    let best = Infinity;
    for (let i = 0; i < ring.length; i++) {
        const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
        const ex = bx - ax, ez = bz - az, den = dx * ez - dz * ex;
        if (Math.abs(den) < 1e-9) continue;
        const t = ((ax - ox) * ez - (az - oz) * ex) / den, s = ((ax - ox) * dz - (az - oz) * dx) / den;
        if (t > 0 && t <= tMax && s >= 0 && s <= 1 && t < best) best = t;
    }
    return best;
}

/** Simple grid of items by bounding box, for the ray queries. */
export class Bins<T> {
    private m = new Map<string, T[]>();
    private size: number;
    constructor(size: number) { this.size = size; }
    add(item: T, ring: XZ[]) {
        let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
        for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
        for (let i = Math.floor(x0 / this.size); i <= Math.floor(x1 / this.size); i++)
            for (let j = Math.floor(z0 / this.size); j <= Math.floor(z1 / this.size); j++) {
                const k = `${i},${j}`, l = this.m.get(k);
                if (l) l.push(item); else this.m.set(k, [item]);
            }
    }
    near(x0: number, z0: number, x1: number, z1: number): Set<T> {
        const out = new Set<T>();
        for (let i = Math.floor(Math.min(x0, x1) / this.size); i <= Math.floor(Math.max(x0, x1) / this.size); i++)
            for (let j = Math.floor(Math.min(z0, z1) / this.size); j <= Math.floor(Math.max(z0, z1) / this.size); j++)
                for (const it of this.m.get(`${i},${j}`) ?? []) out.add(it);
        return out;
    }
}

/** The buildings that are shopfronts: by kind, or with a shop / café / office point inside. */
export function shopfronts(buildings: Building[], shops: XZ[]): Set<string> {
    const front = new Set<string>(), pts = new Bins<XZ>(25);
    for (const p of shops) pts.add(p, [p]);
    for (const b of buildings) {
        if (FRONT_KINDS.has(b.kind ?? '')) { front.add(b.id); continue; }
        let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
        for (const [x, z] of b.footprint) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
        for (const p of pts.near(x0, z0, x1, z1)) if (pointInRing(p, b.footprint)) { front.add(b.id); break; }
    }
    return front;
}

export function frontageStrips(inp: FrontageInput): FrontageStrip[] {
    const bins = new Bins<Building>(25);
    const front = shopfronts(inp.buildings, inp.shops ?? []);
    // canopies and carports are open below: a ray goes on under them to the wall behind
    for (const b of inp.buildings) if (b.kind !== 'roof' && b.kind !== 'carport') bins.add(b, b.footprint);
    // other carriageways as quads, so a ray stops at the next street
    type Band = { edge: string; ring: XZ[] };
    const bands = new Bins<Band>(25);
    const drive = inp.edges.filter((e) => e.drivable && !e.tunnel && e.pts.length > 1);
    const walk = inp.edges.filter((e) => e.kind === 'pedestrian' && !e.tunnel && e.pts.length > 1);
    for (const e of drive) for (let i = 0; i + 1 < e.pts.length; i++) {
        const [ax, az] = e.pts[i], [bx, bz] = e.pts[i + 1], L = Math.hypot(bx - ax, bz - az);
        if (L < 1e-6) continue;
        const nx = -(bz - az) / L * e.width / 2, nz = (bx - ax) / L * e.width / 2;
        const ring: XZ[] = [[ax - nx, az - nz], [bx - nx, bz - nz], [bx + nx, bz + nz], [ax + nx, az + nz]];
        bands.add({ edge: e.id, ring }, ring);
    }
    const keep = new Bins<Area>(50);
    for (const a of inp.keep) keep.add(a, a.outer);
    const builtUp = new Bins<Area>(100);
    for (const a of inp.builtUp) builtUp.add(a, a.outer);
    const isBuiltUp = (p: XZ) => [...builtUp.near(p[0], p[1], p[0], p[1])].some((a) => inArea(p, a));

    const out: FrontageStrip[] = [];
    for (const e of [...drive, ...walk]) {
        const mid = e.pts[Math.floor(e.pts.length / 2)];
        const built = isBuiltUp(mid) || isBuiltUp(e.pts[0]);
        // A street with a raised pavement: paved from the pavement's edge. A pedestrian street
        // (gågata): at path level from its edge. A living street (gångfartsområde), or a street
        // without a pavement: at road level from the carriageway edge; the latter only up to town
        // buildings.
        const { pave } = e.drivable ? streetEdges(e, built) : { pave: null };
        const living = e.kind === 'living_street';
        const pedestrian = e.kind === 'pedestrian';
        const bare = !pave && !living && !pedestrian && STREETS.has(e.kind);
        if (!pave && !living && !pedestrian && !bare) continue;
        const sides = pave === 'right' ? [1] : pave === 'left' ? [-1] : [1, -1];
        const level: FrontageStrip['level'] = pave ? 'pavement' : pedestrian ? 'walk' : 'road';
        const edge0 = pave ? e.width / 2 + STREET.kerb + STREET.pavement : e.width / 2;
        const tMax = edge0 + FRONTAGE.maxGap;
        for (const side of sides) {
            // samples along the whole edge: [pavement-edge point, wall point] or null
            const samples: ([XZ, XZ] | null)[] = [];
            for (let i = 0; i + 1 < e.pts.length; i++) {
                const [ax, az] = e.pts[i], [bx, bz] = e.pts[i + 1], L = Math.hypot(bx - ax, bz - az);
                if (L < 1e-6) continue;
                const tx = (bx - ax) / L, tz = (bz - az) / L;
                const nx = -tz * side, nz = tx * side;     // side 1 = right of the way's direction
                const n = Math.max(1, Math.round(L / FRONTAGE.step));
                for (let k = 0; k <= n; k++) {
                    if (k === 0 && i > 0) continue;        // shared with the previous segment's last sample
                    const s = (L * k) / n, ox = ax + tx * s, oz = az + tz * s;
                    const ex = ox + nx * tMax, ez = oz + nz * tMax;
                    let wall = Infinity, hitB: Building | undefined;
                    for (const b of bins.near(ox, oz, ex, ez)) {
                        const t = rayRing(ox, oz, nx, nz, b.footprint, tMax);
                        if (t < wall) { wall = t; hitB = b; }
                    }
                    const kind = hitB?.kind ?? '', shopfront = !!hitB && front.has(hitB.id);
                    let ok = wall - edge0 >= FRONTAGE.minGap && wall - edge0 <= FRONTAGE.maxGap && !FRONTAGE.gardenKinds.has(kind)
                        && !(hitB && inp.gardens?.has(hitB.id))
                        && (!bare || shopfront || TOWN_KINDS.has(kind));
                    if (ok) for (const bd of bands.near(ox + nx * edge0, oz + nz * edge0, ox + nx * wall, oz + nz * wall)) {
                        if (bd.edge === e.id) continue;
                        const t = rayRing(ox, oz, nx, nz, bd.ring, wall);
                        if (t > edge0 && t < wall) { ok = false; break; }
                    }
                    if (ok) {
                        const m: XZ = [ox + nx * (edge0 + wall) / 2, oz + nz * (edge0 + wall) / 2];
                        if ([...keep.near(m[0], m[1], m[0], m[1])].some((a) => inArea(m, a))) ok = false;
                    }
                    samples.push(ok
                        ? [[ox + nx * (edge0 - 0.05), oz + nz * (edge0 - 0.05)], [ox + nx * (wall + FRONTAGE.tuck), oz + nz * (wall + FRONTAGE.tuck)]]
                        : null);
                }
            }
            // runs of paved samples -> one polygon each (inner line out, wall line back)
            let run: [XZ, XZ][] = [];
            const flush = () => {
                if (run.length >= 2) {
                    const ring = [...run.map((s) => s[0]), ...run.slice().reverse().map((s) => s[1])].map(([x, z]) => [r2(x), r2(z)] as XZ);
                    out.push({ id: `${e.id}:${side > 0 ? 'r' : 'l'}${out.length}`, road: e.id, level, ring });
                }
                run = [];
            };
            for (const s of samples) { if (s) run.push(s); else flush(); }
            flush();
        }
    }
    return out;
}
