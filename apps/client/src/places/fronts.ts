// Which places show a front on the street (an Öppet/Stängt plate, a lit sign), which of them are
// near enough to draw, and where their things hang. Pure, tested.
import type { PlaceKind, TownPlace } from '@elmhood/protocol';

/** Kinds that have customers walking in from the street. */
const FRONT = new Set<PlaceKind>(['grocery', 'shop', 'hair', 'cafe', 'restaurant', 'fastfood', 'bank', 'pharmacy', 'library', 'museum', 'culture']);
const FRONT_TYPE = new Set(['travel_agency', 'estate_agent', 'tailor', 'furniture', 'clinic', 'dentist', 'alternative', 'post_office', 'townhall', 'fitness_centre']);

export type Front = TownPlace & { door: NonNullable<TownPlace['door']> };

export const isFront = (p: TownPlace): p is Front => !!p.door && !p.level && (FRONT.has(p.kind) || FRONT_TYPE.has(p.type));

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

/**
 * How large a shop front there is room for round a door: to the ends of its wall, half way to the
 * next shop's door on it, and under the eaves. Null: no room (or no shop).
 */
export function shopSize(p: Front, ring: XZ[], eaves: number, others: Front[]): ShopSize | null {
    if (!SHOP.has(p.kind)) return null;
    const { x, z, nx, nz } = p.door;
    let room = 0;
    for (let i = 0; i < ring.length; i++) {
        const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
        const len = Math.hypot(bx - ax, bz - az);
        if (len < 0.1) continue;
        const ux = (bx - ax) / len, uz = (bz - az) / len;
        const along = (x - ax) * ux + (z - az) * uz, off = Math.abs((x - ax) * uz - (z - az) * ux);
        if (off < 0.1 && along > -0.1 && along < len + 0.1 && Math.abs(ux * nx + uz * nz) < 0.05) room = Math.max(room, Math.min(along, len - along));
    }
    let hw = Math.min(room - 0.1, p.kind === 'grocery' ? 3.2 : 2.3);
    for (const o of others) {
        if (o === p || o.b !== p.b || Math.abs((o.door.x - x) * nx + (o.door.z - z) * nz) > 0.5 || o.door.nx * nx + o.door.nz * nz < 0.9) continue;
        hw = Math.min(hw, Math.hypot(o.door.x - x, o.door.z - z) / 2 - 0.1);
    }
    const top = Math.min(3.05, eaves - 0.15);
    return hw >= 0.7 && top >= 2.6 ? { hw, top } : null;
}
