// The buildings OSM lacks in a town, from Lantmäteriet's Byggnad (fetch-lm-houses.ts, build-lm-houses.ts). What
// comes out, and goes into this repository, is an outline in our own metres, what the building is for and an id
// made of where it stands: never a property's name, an owner, their ids or any other field of theirs
// (docs/design/lm-ground.md). Pure, tested.
import type { OsmArea, OsmData, OsmWay, XZ } from './osm.ts';
import { pointInRing, signedArea } from './osm.ts';
import { segDist } from '../../../packages/protocol/src/segment.ts';
import { cleanRing, HUT } from './buildings.ts';

/** One of theirs, in world metres: its outer ring, what they say it is and what for. */
export type Theirs = { ring: XZ[]; type: string; use: string };
/** One of ours: what town/areas/<key>/houses.gen.json holds. */
export type House = { id: string; kind: string; ring: XZ[] };

/** The polygons of a GeoPackage geometry (a header, then WKB), outer rings and holes, in its own coordinates. */
export function polygonsOf(b: Uint8Array): [number, number][][][] {
    if (b[0] !== 0x47 || b[1] !== 0x50) throw new Error('not a GeoPackage geometry');
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    const box = [0, 32, 48, 48, 64][(b[3]! >> 1) & 7];
    if (box === undefined) throw new Error('a GeoPackage geometry with a box we do not know');
    let o = 8 + box;
    const out: [number, number][][][] = [];
    const read = () => {
        const le = b[o++] === 1, t = v.getUint32(o, le); o += 4;
        // x and y, then z and m when there are any (ISO: 1000, 2000, 3000 on the type; or the high bits)
        const iso = Math.floor((t & 0xfffffff) / 1000), dims = 2 + (t & 0x80000000 || iso === 1 || iso === 3 ? 1 : 0) + (t & 0x40000000 || iso === 2 || iso === 3 ? 1 : 0);
        const kind = (t & 0xfffffff) % 1000, n = v.getUint32(o, le); o += 4;
        if (kind === 6) { for (let i = 0; i < n; i++) read(); return; }
        if (kind !== 3) throw new Error(`a geometry of kind ${kind}, not a polygon`);
        const rings: [number, number][][] = [];
        for (let i = 0; i < n; i++) {
            const ring: [number, number][] = [], m = v.getUint32(o, le); o += 4;
            for (let k = 0; k < m; k++) { ring.push([v.getFloat64(o, le), v.getFloat64(o + 8, le)]); o += 8 * dims; }
            rings.push(ring);
        }
        out.push(rings);
    };
    read();
    return out;
}

const PUBLIC: Record<string, string> = {
    Skola: 'school', Sporthall: 'sports_hall', Ishall: 'sports_hall', Badhus: 'sports_hall', Ridhus: 'sports_hall',
    Brandstation: 'fire_station', Järnvägsstation: 'train_station', Vårdcentral: 'hospital', Sjukhus: 'hospital',
};

/** What we call it (OSM's `building` words, which the rest of the pipeline and the game know). */
export function kindOf(type: string, use: string, area: number): string {
    const sub = use.split(';')[1]?.trim() ?? '';
    // whoever's it is, one this small is a transformer, a pump, a hut: no works, shop or office
    if (area < HUT && ['Industri', 'Verksamhet', 'Samhällsfunktion'].includes(type)) return 'service';
    switch (type) {
        case 'Bostad': return sub === 'Flerfamiljshus' ? 'apartments' : sub === 'Småhus radhus' ? 'terrace' : sub === 'Småhus kedjehus' ? 'semidetached_house' : sub.startsWith('Småhus') ? 'detached' : 'house';
        case 'Komplementbyggnad': return area < 24 ? 'shed' : area < 70 ? 'garage' : 'garages';
        case 'Ekonomibyggnad': return 'farm_auxiliary';
        case 'Industri': return 'industrial';
        case 'Verksamhet': return 'commercial';
        case 'Samhällsfunktion': return PUBLIC[sub] ?? 'civic';
        default: return 'yes';
    }
}

const OUTBUILDINGS = new Set(['shed', 'garage', 'garages', 'service', 'yes']);
/** One of theirs, and nothing anybody lives or works in. */
export const isOutbuilding = (b: { id: string; kind?: string }) => b.id.startsWith('lm') && OUTBUILDINGS.has(b.kind ?? 'yes');

const box = (r: XZ[]) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const [x, z] of r) { a = Math.min(a, x); b = Math.min(b, z); c = Math.max(c, x); d = Math.max(d, z); } return [a, b, c, d] as const; };

/** How much of ring `a` lies in ring `b` (m², counted on a fine grid). */
export function shared(a: XZ[], b: XZ[]): number {
    const p = box(a), q = box(b), x0 = Math.max(p[0], q[0]), z0 = Math.max(p[1], q[1]), w = Math.min(p[2], q[2]) - x0, d = Math.min(p[3], q[3]) - z0;
    if (w <= 0 || d <= 0) return 0;
    const n = Math.max(8, Math.min(60, Math.ceil(Math.max(w, d) / 0.25))), sx = w / n, sz = d / n;
    let k = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const at: XZ = [x0 + (i + 0.5) * sx, z0 + (j + 0.5) * sz]; if (pointInRing(at, a) && pointInRing(at, b)) k++; }
    return k * sx * sz;
}

/** Rings by the squares they touch, to ask for those near another. */
export class Rings {
    private at = new Map<string, XZ[][]>();
    private static S = 50;
    constructor(rings: XZ[][]) { for (const r of rings) for (const k of Rings.keys(r)) { let l = this.at.get(k); if (!l) this.at.set(k, (l = [])); l.push(r); } }
    private static keys(r: XZ[]): string[] {
        const [a, b, c, d] = box(r), out: string[] = [];
        for (let i = Math.floor(a / Rings.S); i <= Math.floor(c / Rings.S); i++) for (let j = Math.floor(b / Rings.S); j <= Math.floor(d / Rings.S); j++) out.push(`${i}_${j}`);
        return out;
    }
    near(r: XZ[]): Set<XZ[]> { const s = new Set<XZ[]>(); for (const k of Rings.keys(r)) for (const q of this.at.get(k) ?? []) s.add(q); return s; }
    /** How much of `r` (0..1) lies in them. */
    cover(r: XZ[]): number { let s = 0; for (const q of this.near(r)) s += shared(r, q); return Math.min(1, s / Math.abs(signedArea(r))); }
}

/** A building with no more of it than this in OSM's is one OSM lacks: a shed against a house that OSM has drawn a
 *  little too large still counts, a house OSM has drawn a metre off doesn't. */
export const COVERED = 0.12;
/** Smaller than this (m²) nobody misses it: a playhouse, a bin store. */
export const SMALLEST = 6;
/** How near OSM's point for a petrol station (m) its roof stands. */
export const PUMPS = 4;

/** Two outlines of one small building, drawn metres apart: middles within 6 m (or its own length) and much the same size. */
export function twins(a: XZ[], b: XZ[]): boolean {
    const p = box(a), q = box(b), s = Math.abs(signedArea(a)), t = Math.abs(signedArea(b));
    return Math.hypot(p[0] + p[2] - q[0] - q[2], p[1] + p[3] - q[1] - q[3]) / 2 < Math.max(6, Math.sqrt(t)) && s / t < 1.6 && t / s < 1.6;
}

/** So much of two outlines of the same house lies in both, laid as well on each other as they can be (of what lies in either). */
export const ALIKE = 0.85;
/** How far their outline of the same house lies from this one of the map's (m east and south): the way it is laid best on it. Their
 *  shapes have to agree, or a carport that one of the two lacks would be taken for a house that lies off. Null: they have none such. */
export function liesOff(ring: XZ[], theirs: Iterable<XZ[]>): XZ | null {
    const area = Math.abs(signedArea(ring)), p = box(ring), from = (q: ReturnType<typeof box>): XZ => [(q[0] + q[2] - p[0] - p[2]) / 2, (q[1] + q[3] - p[1] - p[3]) / 2];
    let best: { s: number; d: XZ } | null = null;
    for (const t of theirs) {
        const size = Math.abs(signedArea(t)), start = from(box(t));
        if (Math.min(area, size) / Math.max(area, size) < ALIKE || Math.hypot(...start) > 7) continue;
        const fit = (d: XZ) => { const both = shared(ring.map(([x, z]): XZ => [x + d[0], z + d[1]]), t); return both / (area + size - both); };
        let d = start, s = fit(d);
        for (const step of [0.8, 0.4, 0.2, 0.1]) for (let on = true, n = 0; on && n < 8; n++) {
            on = false;
            for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const q: XZ = [d[0] + i * step, d[1] + j * step], v = fit(q); if (v > s + 1e-6) { s = v; d = q; on = true; } }
        }
        if (s >= ALIKE && (!best || s > best.s)) best = { s, d };
    }
    return best && [Math.round(best.d[0] * 100) / 100, Math.round(best.d[1] * 100) / 100];
}

/** The same in our file: to the decimetre (they give half a metre's certainty at best), no needless corners. */
export function tidy(ring: XZ[]): XZ[] {
    let r = cleanRing(ring.map(([x, z]): XZ => [Math.round(x * 10) / 10, Math.round(z * 10) / 10]));
    // a corner that stands less than 15 cm out from the wall between its neighbours is a survey point, not a corner
    for (let i = 0; r.length > 4 && i < r.length;) {
        const a = r[(i + r.length - 1) % r.length]!, b = r[i]!, c = r[(i + 1) % r.length]!, l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
        if (Math.abs((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / l < 0.15) { r = r.filter((_, k) => k !== i); i = Math.max(0, i - 1); } else i++;
    }
    return r;
}

/** An id of where it stands (its middle, in dm), so it stays the same from one delivery to the next. */
export function idOf(ring: XZ[]): string {
    const [a, b, c, d] = box(ring);
    return `lm${Math.round((a + c) * 5)}_${Math.round((b + d) * 5)}`;
}

/** Those of theirs that OSM (`osm`: the outlines of its buildings) lacks, of which `keep` takes the outline. Sorted by id.
 *  What stands over the pumps of a petrol station (`pumps`: where OSM has one) is the roof over them, open below. */
export function missing(theirs: Theirs[], osm: XZ[][], keep: (ring: XZ[]) => boolean, pumps: XZ[] = []): House[] {
    const have = new Rings(osm), out = new Map<string, House>();
    // OSM's that stand where they have nothing: drawn far off, perhaps, and one of theirs beside it is the same one
    const all = new Rings(theirs.map((t) => t.ring)), alone = osm.filter((o) => all.cover(o) <= COVERED);
    for (const t of theirs) {
        const ring = tidy(t.ring);
        if (ring.length < 3) continue;
        const area = Math.abs(signedArea(ring));
        // what OSM has first: `keep` is asked only of the ones it lacks (build-lm-houses names those it leaves out)
        if (area < SMALLEST || have.cover(ring) > COVERED || alone.some((o) => twins(ring, o)) || !keep(ring)) continue;
        const id = idOf(ring);
        const over = t.type === 'Komplementbyggnad' && pumps.some((p) => lineToRing([p, p], ring) < PUMPS);
        if (!out.has(id)) out.set(id, { id, kind: over ? 'roof' : kindOf(t.type, t.use, area), ring });
    }
    return [...out.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
}

/** As OSM would have it, for build.ts. A barn has a pitched roof. */
export const asArea = (h: House): OsmArea => ({ id: h.id, tags: { building: h.kind, ...(h.kind === 'farm_auxiliary' ? { 'roof:shape': 'gabled' } : {}) }, outer: h.ring, holes: [] });

/** How near a line comes to a ring (0 when it crosses it or runs in it). */
export function lineToRing(pts: XZ[], ring: XZ[]): number {
    const p = box(pts), q = box(ring), far = Math.max(p[0] - q[2], q[0] - p[2], p[1] - q[3], q[1] - p[3]);
    if (far > 10) return far;
    if (pts.some((v) => pointInRing(v, ring))) return 0;
    const side = (a: XZ, b: XZ, c: XZ) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
    let best = Infinity;
    for (let i = 0; i + 1 < pts.length; i++) for (let k = 0; k < ring.length; k++) {
        const a = pts[i]!, b = pts[i + 1]!, c = ring[k]!, d = ring[(k + 1) % ring.length]!;
        if (side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b)) return 0;
        best = Math.min(best, segDist(...c, a, b), segDist(...a, c, d), segDist(...b, c, d));
    }
    return best;
}

/** A hall of theirs this big (m²) stands even where OSM still draws a drive through it: the drive is what is out of date. */
export const HALL = 1000;
/** Drives: OSM's service ways and tracks. Never a public road. */
const DRIVE = new Set(['service', 'track']);
export const isDrive = (kind: string) => DRIVE.has(kind);

/**
 * Whether one of theirs is left out because a street, a railway or a drive runs where it stands (OSM's line is
 * somewhere else than theirs then). `bands`: streets and rails with their half widths; a drive may end in or at a
 * building (its garage), not run through it, unless the building is a hall (HALL): then cutDrives ends the drive at it.
 */
export function onStreet(ring: XZ[], bands: { pts: XZ[]; r: number }[], drives: XZ[][]): boolean {
    if (bands.some((b) => lineToRing(b.pts, ring) < b.r)) return true;
    if (Math.abs(signedArea(ring)) >= HALL) return false;
    return drives.some((p) => lineToRing(p, ring) < 0.5 && [p[0]!, p[p.length - 1]!].every((q) => lineToRing([q, q], ring) > 3));
}

/** Where segment a-b crosses segment c-d: the fraction along a-b, or null. */
function crossAt(a: XZ, b: XZ, c: XZ, d: XZ): number | null {
    const rx = b[0] - a[0], rz = b[1] - a[1], sx = d[0] - c[0], sz = d[1] - c[1], den = rx * sz - rz * sx;
    if (Math.abs(den) < 1e-12) return null;
    const t = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / den, u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / den;
    return t > 1e-9 && t < 1 - 1e-9 && u >= 0 && u <= 1 ? t : null;
}

/**
 * Ends OSM's drives (service ways, tracks) at the walls of the halls of ours they run into (HALL m² or more): each
 * such way becomes the pieces of it outside the halls, the first keeping its id, the others `<id>-1`, `<id>-2`. The
 * points on the walls get node ids below zero (OSM's are above). Changes `osm` in place; returns the ways cut.
 */
export function cutDrives(osm: OsmData, houses: House[]): string[] {
    const halls = houses.map((h) => h.ring).filter((r) => Math.abs(signedArea(r)) >= HALL), cut: string[] = [];
    if (!halls.length) return cut;
    let next = -1;
    const out: OsmWay[] = [];
    for (const w of osm.ways) {
        const nodes = w.nodes.filter((n) => osm.nodePos.has(n)), pts = nodes.map((n) => osm.nodePos.get(n)!);
        const into = isDrive(w.tags.highway ?? '') && w.tags.area !== 'yes' && pts.length > 1 ? halls.filter((r) => lineToRing(pts, r) === 0) : [];
        if (!into.length) { out.push(w); continue; }
        // its points, with the walls' crossings between them
        const seq: { p: XZ; n: number }[] = [];
        for (let i = 0; i < pts.length; i++) {
            if (i > 0) {
                const a = pts[i - 1]!, b = pts[i]!, ts: number[] = [];
                for (const r of into) for (let k = 0; k < r.length; k++) { const t = crossAt(a, b, r[k]!, r[(k + 1) % r.length]!); if (t !== null && ts.every((s) => Math.abs(s - t) > 1e-6)) ts.push(t); }
                for (const t of ts.sort((p, q) => p - q)) {
                    const p: XZ = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], n = next--;
                    osm.nodePos.set(n, p);
                    seq.push({ p, n });
                }
            }
            seq.push({ p: pts[i]!, n: nodes[i]! });
        }
        // the runs between them that are outside every hall
        const pieces: (typeof seq)[] = [];
        let run = [seq[0]!];
        for (let i = 1; i < seq.length; i++) {
            const a = seq[i - 1]!.p, b = seq[i]!.p;
            if (into.some((r) => pointInRing([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], r))) { if (run.length > 1) pieces.push(run); run = [seq[i]!]; }
            else run.push(seq[i]!);
        }
        if (run.length > 1) pieces.push(run);
        pieces.forEach((q, k) => out.push({ ...w, id: k ? `${w.id}-${k}` : w.id, nodes: q.map((x) => x.n), pts: q.map((x) => x.p), closed: false }));
        cut.push(w.id);
    }
    osm.ways.splice(0, osm.ways.length, ...out);
    return cut;
}
