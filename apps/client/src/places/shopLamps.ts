// The light that falls out of an open shop: lamps in the lamps' map (sky/lamps.ts), just outside its
// windows. The map is drawn anew when they change, so they are told of only when a shop opens, closes or
// is new here; one walked away from is let go with the next such change. Tested.
import type { HandPane } from '@elmhood/town-kit';
import { addLamps, removeLamps, type Lamp } from '../sky/lamps.ts';

const KEY = 'shops';
/** A shop farther off than this is let go (m): beyond the map. */
const GONE = 200;
/** One lamp for about so much of the front (m). */
const EACH = 2.6;

type Spot = { x: number; y: number; z: number };
type Way = { nx: number; nz: number };

/** How far a hand-made shop's windows go to the left and right of its door (m, from the street: right is above 0), no farther than `reach`: the
 *  glass in the door's own wall, at the street. Where none is known: two metres either way. */
export function glassBy(at: Spot, door: Way, panes: Iterable<HandPane>, reach: number): [number, number] {
    let lo = 0, hi = 0;
    for (const p of panes) {
        const dx = p.x - at.x, dz = p.z - at.z;
        if (Math.abs(dx) > 2 * reach || Math.abs(dz) > 2 * reach || p.nx * door.nx + p.nz * door.nz < 0.9) continue;
        const r = dx * door.nz - dz * door.nx;
        if (Math.abs(dx * door.nx + dz * door.nz) > 1.5 || Math.abs(p.y - at.y) > 1.8 || Math.abs(r) - p.w / 2 > reach) continue;
        lo = Math.min(lo, Math.max(-reach, r - p.w / 2)); hi = Math.max(hi, Math.min(reach, r + p.w / 2));
    }
    return hi - lo < 1 ? [-2, 2] : [lo, hi];
}

/** The lamps of a front from `lo` to `hi` metres beside its door: a step out from the glass, over its top: lower or nearer, and the light the
 *  street lamps throw on the wall ends in an edge (the map knows only one height at each place). */
export function shopLamps(at: Spot, door: Way, lo: number, hi: number): Lamp[] {
    // (a broad window's light reaches farther out into the street)
    const n = Math.max(1, Math.round((hi - lo) / EACH)), out = 1.3, r = Math.min(7.5, 4.5 + 0.55 * (hi - lo));
    return Array.from({ length: n }, (_, i) => {
        const a = lo + (i + 0.5) / n * (hi - lo);
        return { x: at.x + door.nz * a + door.nx * out, y: at.y + 2.9, z: at.z - door.nx * a + door.nz * out, r, k: 0.6 / Math.sqrt(n) };
    });
}

const same = (a: Lamp[] | undefined, b: Lamp[]) => (a?.length ?? 0) === b.length && b.every((l, i) => l.x === a![i]!.x && l.z === a![i]!.z);

export class ShopLamps {
    private by = new Map<string, Lamp[]>();
    private news = false;
    /** The lamps of a shop now: none when it is closed. */
    set(id: string, list: Lamp[]) {
        if (same(this.by.get(id), list)) return;
        this.by.set(id, list);
        this.news = true;
    }
    /** Tells the map, if there is anything new; from where the player is. True when it did. */
    tell(x: number, z: number): boolean {
        if (!this.news) return false;
        this.news = false;
        for (const [id, l] of this.by) if (!l.length || Math.hypot(l[0]!.x - x, l[0]!.z - z) > GONE) this.by.delete(id);
        removeLamps(KEY);
        addLamps(KEY, [...this.by.values()].flat());
        return true;
    }
    clear() { this.by.clear(); this.news = false; removeLamps(KEY); }
}
