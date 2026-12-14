// The names on the map between the towns (apps/client/src/map/): the places' (OSM's place nodes), the lakes'
// and the named roads', each with the zoom (px per metre) it shows from, so few
// show zoomed out: villages and big lakes first, single farms and small roads only close. None inside a town's
// box (its own map has its labels) and no town's (the map names the towns itself). Pure, deterministic.

type XZ = [number, number];
/** A named road: its kind (OSM's highway), its name, its points x, z, x, z, … in decimetres (as the far roads'). */
export type NamedRoad = { k: string; n?: string; p: number[] };
type Box = { minX: number; maxX: number; minZ: number; maxZ: number };

/** A place's name: where, what (OSM's place, or 'water'), from which zoom. */
export type FarPlaceName = { n: string; k: string; x: number; z: number; s: number };
/** A road's name: where, turned along the road (radians, upright on a north-up map), from which zoom. */
export type FarRoadName = { n: string; x: number; z: number; a: number; s: number };

/** From which zoom a kind of place shows (px per metre); kinds not here have no label. */
export const PLACE_FROM: Record<string, number> = { village: 0.02, hamlet: 0.06, locality: 0.09, neighbourhood: 0.09, island: 0.09, farm: 0.16, isolated_dwelling: 0.16 };
/** A lake's, by its longest side (m). */
export const waterFrom = (size: number) => (size >= 5000 ? 0.015 : size >= 2000 ? 0.03 : size >= 800 ? 0.07 : size >= 300 ? 0.12 : 0.2);
/** A road's: the bigger roads from MAIN_FROM, the rest from ROAD_FROM; a label about every ROAD_EVERY m along it. */
export const MAIN_FROM = 0.06, ROAD_FROM = 0.13, ROAD_EVERY = 3000;
const MAIN = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link']);
/** The same name again nearer than this (m) is the same place. */
const SAME_PLACE = 1500, SAME_ROAD = 2000;

const inside = (b: Box, x: number, z: number) => x >= b.minX && x < b.maxX && z >= b.minZ && z < b.maxZ;
const r1 = (v: number) => Math.round(v * 10) / 10;

/** Places and lakes: `raw` an element (its kind, name, where, and a lake's size), `towns` the towns' boxes. */
export function placeNames(raw: { n: string; k: string; x: number; z: number; size?: number }[], towns: Box[], region: Box): FarPlaceName[] {
    const out: FarPlaceName[] = [];
    const ranked = raw.map((p) => ({ ...p, s: p.k === 'water' ? waterFrom(p.size ?? 0) : PLACE_FROM[p.k] }))
        .filter((p) => p.s !== undefined && inside(region, p.x, p.z) && !towns.some((t) => inside(t, p.x, p.z)))
        .sort((a, b) => a.s! - b.s! || (a.n < b.n ? -1 : a.n > b.n ? 1 : a.x - b.x || a.z - b.z));
    for (const p of ranked) {
        // the same name nearby is the same place; a lake and a place of the same name (Möckeln) never replace each other
        if (out.some((q) => q.n === p.n && (q.k === 'water') === (p.k === 'water') && Math.hypot(q.x - p.x, q.z - p.z) < SAME_PLACE)) continue;
        out.push({ n: p.n, k: p.k, x: r1(p.x), z: r1(p.z), s: p.s! });
    }
    return out;
}

/** The roads' names: along each named road, one every ROAD_EVERY m (the first half way into it), none nearer
 *  than SAME_ROAD to one of the same name, none in a town's box. */
export function roadNames(roads: NamedRoad[], towns: Box[]): FarRoadName[] {
    const out: FarRoadName[] = [];
    const named = roads.filter((r) => r.n).sort((a, b) => (MAIN.has(b.k) ? 1 : 0) - (MAIN.has(a.k) ? 1 : 0) || (a.n! < b.n! ? -1 : a.n! > b.n! ? 1 : 0) || a.p[0]! - b.p[0]! || a.p[1]! - b.p[1]!);
    for (const r of named) {
        const pts: XZ[] = [];
        for (let k = 0; k + 1 < r.p.length; k += 2) pts.push([r.p[k]! / 10, r.p[k + 1]! / 10]);
        let along = 0, next = ROAD_EVERY / 2;
        for (let i = 0; i + 1 < pts.length; i++) {
            const [ax, az] = pts[i]!, [bx, bz] = pts[i + 1]!, l = Math.hypot(bx - ax, bz - az);
            while (l > 0 && next <= along + l) {
                const t = (next - along) / l, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
                next += ROAD_EVERY;
                if (towns.some((b) => inside(b, x, z))) continue;
                if (out.some((q) => q.n === r.n && Math.hypot(q.x - x, q.z - z) < SAME_ROAD)) continue;
                let a = Math.atan2(bz - az, bx - ax);
                if (a > Math.PI / 2) a -= Math.PI; else if (a < -Math.PI / 2) a += Math.PI;
                out.push({ n: r.n!, x: r1(x), z: r1(z), a: Math.round(a * 1000) / 1000, s: MAIN.has(r.k) ? MAIN_FROM : ROAD_FROM });
            }
            along += l;
        }
    }
    return out;
}

/** Where a lake's name goes: the point of its water farthest from its shore (and its islands), searched on a grid
 *  of about `step` m and then finer round the best. `rings` its shore as lines (x, z): closed rings (last point = first)
 *  or a multipolygon's pieces, which together close; only their edges count. Pure. */
export function labelPoint(rings: [number, number][][], step = 25): [number, number] | null {
    const outer = rings.filter((r) => r.length > 1);
    if (!outer.length) return null;
    const inside = (x: number, z: number) => {
        let k = false;
        for (const r of outer) for (let i = 1, j = 0; i < r.length; j = i++) {
            const [xi, zi] = r[i]!, [xj, zj] = r[j]!;
            if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) k = !k;
        }
        return k;
    };
    const shore = (x: number, z: number) => {
        let d = Infinity;
        for (const r of outer) for (let i = 1, j = 0; i < r.length; j = i++) {
            const [ax, az] = r[j]!, [bx, bz] = r[i]!, dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz;
            const t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)) : 0;
            d = Math.min(d, Math.hypot(ax + t * dx - x, az + t * dz - z));
        }
        return d;
    };
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const r of outer) for (const [x, z] of r) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const s = Math.max(step, Math.max(x1 - x0, z1 - z0) / 200);
    let best: [number, number] | null = null, bd = -1;
    for (let z = z0 + s / 2; z < z1; z += s) for (let x = x0 + s / 2; x < x1; x += s) {
        if (!inside(x, z)) continue;
        const d = shore(x, z);
        if (d > bd) { bd = d; best = [x, z]; }
    }
    if (!best) return null;
    for (let f = s / 4; f >= 2; f /= 4) {
        const [bx, bz] = best;
        for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
            const x = bx + i * f, z = bz + j * f;
            if (!inside(x, z)) continue;
            const d = shore(x, z);
            if (d > bd) { bd = d; best = [x, z]; }
        }
    }
    return [Math.round(best[0] * 10) / 10, Math.round(best[1] * 10) / 10];
}
