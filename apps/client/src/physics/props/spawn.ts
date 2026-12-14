// Where loose props start in a tile: a pure function of tile.gen.json, so every client spawns the
// same props with the same ids (the networked stage relies on it, docs/design/physics.md).
//
//   footballs   on pitches, some on larger lawns, and by schools and kindergartens
//   wheelie bins beside houses, on the side facing the nearest road
//   crates      beside shops, offices and industry
//   cones       on some car parks
import type { GenTile, XZ } from '@elmhood/town-kit';
import type { PropKind } from './kinds.ts';
import { StreetGround, propId, propIndex, propTileX, propTileY } from '@elmhood/protocol';

export type Spawn = { id: number; kind: PropKind; x: number; z: number; yaw: number };

/** Most props a tile spawns. */
export const MAX_PER_TILE = 40;
/** Body id: tile (8 + 8 bits) and index (8 bits), 24 bits in all (packages/protocol bodies.ts,
 *  shared with the server). */
export { propId };

/** The tile and index of a body id. */
export function parsePropId(id: number): { tx: number; ty: number; k: number } {
    return { tx: propTileX(id), ty: propTileY(id), k: propIndex(id) };
}

/** Deterministic 0..1 from a string (FNV-1a). */
export function rand(s: string): number {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
    return (h >>> 0) / 4294967296;
}

function centroid(ring: XZ[]): XZ {
    let a = 0, cx = 0, cz = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const f = ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
        a += f; cx += (ring[j][0] + ring[i][0]) * f; cz += (ring[j][1] + ring[i][1]) * f;
    }
    if (Math.abs(a) < 1e-9) return ring[0];
    return [cx / (3 * a), cz / (3 * a)];
}

function areaOf(ring: XZ[]): number {
    let a = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
    return Math.abs(a) / 2;
}

export function inside(ring: XZ[], x: number, z: number): boolean {
    let r = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, zi] = ring[i], [xj, zj] = ring[j];
        if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) r = !r;
    }
    return r;
}

/** How far a prop's middle must stay from a wall (m): half its widest footprint and a little
 *  (kinds.ts sizes). A body that starts in a wall is pushed out by the physics, often onto the roof. */
export const CLEAR: Record<PropKind, number> = { ball: 0.25, bin: 0.6, crate: 0.55, cone: 0.4 };

/** The point of ring's edges nearest (x, z), and how far it is. */
export function nearestEdge(ring: XZ[], x: number, z: number): { d: number; at: XZ } {
    let d = Infinity, at: XZ = ring[0];
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [ax, az] = ring[j], [bx, bz] = ring[i], dx = bx - ax, dz = bz - az;
        const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        const px = ax + u * dx, pz = az + u * dz, e = Math.hypot(x - px, z - pz);
        if (e < d) { d = e; at = [px, pz]; }
    }
    return { d, at };
}

/** Nearest road vertex to (x, z) within `max` m (not tunnels or steps), or null. */
function nearestRoad(t: GenTile, x: number, z: number, max: number): XZ | null {
    let best: XZ | null = null, bd = max * max;
    for (const r of t.roads) {
        if (r.tunnel || r.kind === 'steps' || r.kind === 'path' || r.kind === 'footway') continue;
        for (const p of r.pts) {
            const d = (p[0] - x) ** 2 + (p[1] - z) ** 2;
            if (d < bd) { bd = d; best = p; }
        }
    }
    return best;
}

const HOUSES = new Set(['detached', 'house', 'semidetached_house', 'terrace', 'bungalow', 'residential']);
const TRADE = new Set(['retail', 'commercial', 'industrial', 'office', 'warehouse', 'supermarket']);

const WALKWAYS = new Set(['footway', 'path', 'cycleway', 'pedestrian', 'steps', 'bridleway']);

/** Where the tile's zebra crossings are drawn from: the first sign record of each crossing
 *  (world/ground/roads.ts markings; 'zebra' = a crossing whose sign had no room). */
export function zebraPoints(t: GenTile): XZ[] {
    const seen = new Set<string>(), out: XZ[] = [];
    for (const p of t.props) {
        if (p.kind !== 'crossing' && p.kind !== 'zebra') continue;
        const base = p.id.replace(/[ab]$/, '');
        if (!seen.has(base)) { seen.add(base); out.push(p.p); }
    }
    return out;
}

/** The tile's carriageways, crossings, rails and buildings, as the pipeline places furniture. */
export function streetGround(t: GenTile): StreetGround {
    const segs: [XZ, XZ][] = [];
    for (const r of t.rails) if (r.kind !== 'platform') for (let i = 0; i + 1 < r.pts.length; i++) segs.push([r.pts[i], r.pts[i + 1]]);
    return new StreetGround({
        bands: t.roads.filter((r) => !WALKWAYS.has(r.kind) && !r.tunnel)
            .map((r) => ({ pts: r.pts, width: r.width, street: r.name ?? r.edge.split(':')[0] })),
        crossings: zebraPoints(t),
        buildings: t.buildings.filter((b) => b.kind !== 'roof' && b.kind !== 'carport'),
        railDistance: (x, z) => {
            let d = Infinity;
            for (const [a, b] of segs) {
                const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1;
                const u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L));
                d = Math.min(d, Math.hypot(x - a[0] - u * dx, z - a[1] - u * dz));
            }
            return d;
        },
    });
}

/** Something standing where a loose prop must not start: within `r` m of (x, z). */
export type Keep = { x: number; z: number; r: number };
/** How far a loose prop starts from what stands there (m from its point): benches (the map's and a
 *  tile's own), bins, bicycle stands and bus stops; and the streets' bicycle racks and shelters. */
export const KEEP: Record<string, number> = { bench: 1.4, waste_basket: 0.7, bicycle_parking: 1.8, bus_stop: 1, rack: 1.8, hoop: 1.8, shelter: 2.2 };

/** What a tile's loose props keep clear of: its props of those kinds, and its streets' things. The
 *  same data on every client (the streets come with the tile: world/tileIndex.ts), so the same props. */
export function keepsOf(t: GenTile, things: readonly { k: string; p: XZ }[] = []): Keep[] {
    const out: Keep[] = [];
    for (const p of t.props) if (KEEP[p.kind]) out.push({ x: p.p[0], z: p.p[1], r: KEEP[p.kind]! });
    for (const q of things) if (KEEP[q.k]) out.push({ x: q.p[0], z: q.p[1], r: KEEP[q.k]! });
    return out;
}

/** The props of tile `t`, at most MAX_PER_TILE, in a stable order (index = id's k); none within reach
 *  of what `keep` lists (the client passes `keepsOf`; the pipeline asks without, for where they may be). */
export function spawnsFor(t: GenTile, keep: readonly Keep[] = []): Spawn[] {
    const want: Omit<Spawn, 'id'>[] = [];
    const blocked = (x: number, z: number) =>
        x < t.bounds.minX || x >= t.bounds.maxX || z <= t.bounds.minZ || z > t.bounds.maxZ
        || t.buildings.some((b) => inside(b.footprint, x, z))
        || t.areas.some((a) => a.kind === 'water' && inside(a.ring, x, z));
    const ground = streetGround(t);
    /** The wall nearest (x, z) closer than r, if any. */
    const wallNear = (x: number, z: number, r: number) => {
        let near: { d: number; at: XZ } | null = null;
        for (const b of t.buildings) {
            const e = nearestEdge(b.footprint, x, z);
            if (e.d < r && (!near || e.d < near.d)) near = e;
        }
        return near;
    };
    const add = (kind: PropKind, x: number, z: number, key: string) => {
        // off carriageways, crossings and rails (cones belong on car parks' asphalt)
        if (kind !== 'cone') {
            const q = ground.place([x, z]);
            if (!q) return;
            [x, z] = q;
        }
        if (blocked(x, z)) return;
        // clear of walls: step straight out from the nearest one, and give up if that isn't enough
        const w = wallNear(x, z, CLEAR[kind]);
        if (w) {
            const k = w.d > 1e-6 ? (CLEAR[kind] + 0.05) / w.d : 0;
            if (!k) return;
            x = w.at[0] + (x - w.at[0]) * k; z = w.at[1] + (z - w.at[1]) * k;
            if (blocked(x, z) || wallNear(x, z, CLEAR[kind])) return;
            if (kind !== 'cone') {
                const q = ground.place([x, z]);   // still off the street where it moved to
                if (!q || Math.hypot(q[0] - x, q[1] - z) > 0.05) return;
            }
        }
        if (keep.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + CLEAR[kind])) return;   // not in front of a bench
        want.push({ kind, x, z, yaw: rand(key + 'yaw') * Math.PI * 2 });
    };
    // balls: pitches, some lawns
    for (const a of t.areas) {
        if (a.kind !== 'pitch' && a.kind !== 'grass') continue;
        const area = areaOf(a.ring);
        if (a.kind === 'grass' && (area < 400 || rand(a.id + 'ball') > 0.3)) continue;
        const [cx, cz] = centroid(a.ring);
        const n = a.kind === 'pitch' && area > 2000 ? 2 : 1;
        for (let i = 0; i < n; i++) {
            const r = Math.min(8, Math.sqrt(area) * 0.15), ang = rand(`${a.id}b${i}`) * Math.PI * 2;
            const x = cx + Math.cos(ang) * r * rand(`${a.id}r${i}`), z = cz + Math.sin(ang) * r * rand(`${a.id}s${i}`);
            if (inside(a.ring, x, z)) add('ball', x, z, `${a.id}${i}`);
        }
    }
    for (const p of t.props) {
        if (p.kind !== 'school' && p.kind !== 'kindergarten') continue;
        for (let i = 0; i < 2; i++) {
            const ang = rand(`${p.id}${i}`) * Math.PI * 2, r = 4 + 3 * rand(`${p.id}r${i}`);
            add('ball', p.p[0] + Math.cos(ang) * r, p.p[1] + Math.sin(ang) * r, `${p.id}${i}`);
        }
    }
    // bins by houses, crates by trade: on the building's side toward the nearest road
    for (const b of t.buildings) {
        const kind: PropKind | null = HOUSES.has(b.kind) ? 'bin' : TRADE.has(b.kind) ? 'crate' : null;
        if (!kind || rand(b.id + kind) > 0.5) continue;
        const { cx, cz, angle, len, wid } = b.obb;
        const road = nearestRoad(t, cx, cz, 60);
        if (!road) continue;
        let dx = road[0] - cx, dz = road[1] - cz;
        const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
        // leave the box along (dx, dz): local axes of the obb (len along `angle`)
        const ux = Math.cos(angle), uz = Math.sin(angle);
        const along = Math.abs(dx * ux + dz * uz), across = Math.abs(-dx * uz + dz * ux);
        const t0 = Math.min(along > 1e-6 ? len / 2 / along : Infinity, across > 1e-6 ? wid / 2 / across : Infinity);
        const out = t0 + (kind === 'bin' ? 0.9 : 1.2);
        const side = (rand(b.id + 'side') - 0.5) * Math.min(len, wid) * 0.6; // not always the middle
        const x = cx + dx * out - dz * side, z = cz + dz * out + dx * side;
        add(kind, x, z, b.id);
        if (kind === 'crate' && rand(b.id + 'two') < 0.5) add('crate', x + dz * 0.75, z - dx * 0.75, b.id + '2');
    }
    // cones on some car parks
    for (const a of t.areas) {
        if (a.kind !== 'parking' || rand(a.id + 'cone') > 0.25) continue;
        const [cx, cz] = centroid(a.ring);
        if (!inside(a.ring, cx, cz)) continue;
        for (let i = 0; i < 3; i++) add('cone', cx + i * 1.2, cz, `${a.id}${i}`);
    }
    return want.slice(0, MAX_PER_TILE).map((s, k) => ({ id: propId(t.tx, t.ty, k), ...s }));
}
