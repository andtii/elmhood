// Which places show a front on the street (an Öppet/Stängt plate, a lit sign), which of them are
// near enough to draw, and where their things hang. Pure, tested.
import { inRing, type PlaceKind, type TownPlace } from '@elmhood/protocol';
import type { GenBuilding, GenTile } from '@elmhood/town-kit';

/** Kinds that have customers walking in from the street. */
const FRONT = new Set<PlaceKind>(['grocery', 'shop', 'hair', 'cafe', 'restaurant', 'fastfood', 'bank', 'pharmacy', 'library', 'museum', 'culture']);
const FRONT_TYPE = new Set(['travel_agency', 'estate_agent', 'tailor', 'furniture', 'clinic', 'dentist', 'alternative', 'post_office', 'townhall', 'fitness_centre']);

export type Front = TownPlace & { door: NonNullable<TownPlace['door']> };

export const isFront = (p: TownPlace): p is Front => !!p.door && !!p.b && !p.level && (FRONT.has(p.kind) || FRONT_TYPE.has(p.type));

/** Two places through one door: the second gets no plate and sign of its own on top of the first's. */
const APART = 1.4;

export function frontsOf(list: TownPlace[]): Front[] {
    const out: Front[] = [];
    for (const p of list) {
        if (!isFront(p) || out.some((q) => Math.hypot(q.door.x - p.door.x, q.door.z - p.door.z) < APART)) continue;
        out.push(p);
    }
    return out;
}

/** The nearest fronts within `far` metres, nearest first, at most `max`. Fills `out`. */
export function nearFronts(all: Front[], x: number, z: number, far: number, max: number, out: Front[]): Front[] {
    out.length = 0;
    const d2 = (p: Front) => (p.door.x - x) ** 2 + (p.door.z - z) ** 2;
    for (const p of all) {
        const d = d2(p);
        if (d > far * far) continue;
        let i = out.length;
        if (i >= max) { if (d >= d2(out[i - 1])) continue; i--; out.length = i; }
        while (i > 0 && d2(out[i - 1]) > d) i--;
        out.splice(i, 0, p);
    }
    return out;
}

// ---------- the drawn shop front, on generated buildings (hand-made ones have their own) ----------

/** Kinds drawn with a whole shop front; the other fronts get a plate by the door only. */
const SHOP = new Set<PlaceKind>(['grocery', 'shop', 'hair', 'cafe', 'restaurant', 'fastfood', 'bank', 'pharmacy', 'office', 'service']);

export type XZ = [number, number];
/** hw: half its width; top: its height above the ground at the door. */
export type ShopSize = { hw: number; top: number };

/** How far the wall a door is in goes on each way from it, the less of the two (m): along the whole
 *  straight run of the footprint's edges, since OpenStreetMap often cuts one straight wall into
 *  several (a node at every corner of the building next door). 0: the door is on no wall. */
export function wallRoom(door: { x: number; z: number; nx: number; nz: number }, ring: XZ[]): number {
    const { x, z, nx, nz } = door, n = ring.length;
    const edge = (i: number) => {
        const [ax, az] = ring[((i % n) + n) % n]!, [bx, bz] = ring[(((i + 1) % n) + n) % n]!;
        const len = Math.hypot(bx - ax, bz - az);
        return { ax, az, len, ux: len ? (bx - ax) / len : 0, uz: len ? (bz - az) / len : 0 };
    };
    let room = 0;
    for (let i = 0; i < n; i++) {
        const e = edge(i);
        if (e.len < 0.1) continue;
        const along = (x - e.ax) * e.ux + (z - e.az) * e.uz, off = Math.abs((x - e.ax) * e.uz - (z - e.az) * e.ux);
        if (off >= 0.1 || along <= -0.1 || along >= e.len + 0.1 || Math.abs(e.ux * nx + e.uz * nz) >= 0.05) continue;
        // the run goes on through edges in line with this one (within 2°, no more than 0.1 m off it)
        const inLine = (f: ReturnType<typeof edge>) => f.len < 0.1 || (f.ux * e.ux + f.uz * e.uz > 0.9994 && Math.abs((f.ax - e.ax) * e.uz - (f.az - e.az) * e.ux) < 0.1);
        let before = along, after = e.len - along;
        for (let k = 1; k < n; k++) { const f = edge(i - k); if (!inLine(f)) break; before += f.len; }
        for (let k = 1; k < n; k++) { const f = edge(i + k); if (!inLine(f)) break; after += f.len; }
        room = Math.max(room, Math.min(before, after));
    }
    return room;
}

/**
 * How large a shop front there is room for round a door: to the ends of its wall, half way to the
 * next shop's door on it, and under the eaves. Null: no room (or no shop).
 */
export function shopSize(p: Front, ring: XZ[], eaves: number, others: Front[]): ShopSize | null {
    if (!SHOP.has(p.kind)) return null;
    const { x, z, nx, nz } = p.door;
    const room = wallRoom(p.door, ring);
    let hw = Math.min(room - 0.1, p.kind === 'grocery' ? 3.2 : 2.3);
    for (const o of others) {
        if (o === p || o.b !== p.b || Math.abs((o.door.x - x) * nx + (o.door.z - z) * nz) > 0.5 || o.door.nx * nx + o.door.nz * nz < 0.9) continue;
        hw = Math.min(hw, Math.hypot(o.door.x - x, o.door.z - z) / 2 - 0.1);
    }
    const top = Math.min(3.05, eaves - 0.15);
    return hw >= 0.7 && top >= 2.6 ? { hw, top } : null;
}

/** The doors in `buildings` where a whole front is drawn (Shops.tsx), of all the places in `list`: there a generated building has no steps, porch or lamp of its own. */
export function drawnFronts(list: TownPlace[], buildings: readonly Pick<GenBuilding, 'id' | 'footprint' | 'base' | 'ground' | 'height'>[]): XZ[] {
    const by = new Map(buildings.map((b) => [b.id, b])), all = frontsOf(list);
    // (the eaves a hand higher: the ground by the door isn't known here, and a front with steps through it is worse than a door without any)
    return all.flatMap((p): XZ[] => { const b = by.get(p.b!); return b && shopSize(p, b.footprint, b.base + b.height - (b.ground ?? b.base) + 0.15, all) ? [[p.door.x, p.door.z]] : []; });
}

// ---------- which place you look at ----------

/** How near a place's tag shows, and how near where you look (cosine of the angle). */
const LOOK_FAR = 16, LOOK_COS = Math.cos(0.4);

/**
 * The place whose door the camera looks at, from outside it: near the player, in front of the
 * camera, the one nearest the middle of the view. (cx, cz) the camera, (fx, fz) the way it looks
 * on the map. `skip`: places that have no tag now (the house one stands in: `inHouse`).
 */
export function lookedAt(list: TownPlace[], px: number, pz: number, cx: number, cz: number, fx: number, fz: number, skip?: (p: TownPlace) => boolean): TownPlace | null {
    let best: TownPlace | null = null, bestScore = -Infinity;
    for (const p of list) {
        const d = p.door;
        if (!d) continue;
        const dx = d.x - px, dz = d.z - pz, dist = Math.hypot(dx, dz);
        if (dist > LOOK_FAR || dx * d.nx + dz * d.nz > 0.5 || skip?.(p)) continue;        // too far, or behind its wall
        const vx = d.x - cx, vz = d.z - cz, v = Math.hypot(vx, vz) || 1;
        const c = (vx * fx + vz * fz) / v;
        if (c < LOOK_COS) continue;
        const score = c - dist * 0.004;
        if (score > bestScore) { bestScore = score; best = p; }
    }
    return best;
}

/** Whether `p` is in the house somebody at (x, z) is in: from its rooms, a pub's cellar too, one sees no
 *  sign over its street door, nor its neighbours' in the same house. `buildings`: those of `p`'s tile. */
export function inHouse(p: TownPlace, x: number, z: number, buildings: readonly Pick<GenTile['buildings'][0], 'id' | 'footprint'>[] = []): boolean {
    const b = p.b && buildings.find((q) => q.id === p.b);
    return !!b && inRing(b.footprint, x, z);
}

/** What one sees behind a place's panes: goods on shelves (a library's books too), tables and lamps, or a plain room. */
export const behindGlass = (kind: PlaceKind): 'goods' | 'tables' | 'plain' =>
    ['grocery', 'shop', 'pharmacy', 'library'].includes(kind) ? 'goods' : ['cafe', 'restaurant', 'fastfood'].includes(kind) ? 'tables' : 'plain';
