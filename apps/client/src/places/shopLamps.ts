// The light that falls out of an open shop: lamps in the lamps' map (sky/lamps.ts), just outside its
// windows. The map is drawn anew when they change, so they are told of only when a shop opens, closes or
// is new here; one walked away from is let go with the next such change. Tested.
import { addLamps, removeLamps, type Lamp } from '../sky/lamps.ts';

const KEY = 'shops';
/** A shop farther off than this is let go (m): beyond the map. */
const GONE = 200;
/** One lamp for about so much of the front (m). */
const EACH = 2.6;

/** The lamps of a front `hw` metres wide either way from its door: a step out from the glass, over its top: lower or nearer, and the light the
 *  street lamps throw on the wall ends in an edge (the map knows only one height at each place). */
export function shopLamps(at: { x: number; y: number; z: number }, door: { nx: number; nz: number }, hw: number): Lamp[] {
    const n = Math.max(1, Math.round(2 * hw / EACH)), out = 1.3;
    return Array.from({ length: n }, (_, i) => {
        const r = ((i + 0.5) / n * 2 - 1) * hw;
        return { x: at.x + door.nz * r + door.nx * out, y: at.y + 2.9, z: at.z - door.nx * r + door.nz * out, r: 5.5, k: 0.6 / Math.sqrt(n) };
    });
}

export class ShopLamps {
    private by = new Map<string, Lamp[]>();
    private news = false;
    /** The lamps of a shop now: none when it is closed. */
    set(id: string, list: Lamp[]) {
        const was = this.by.get(id);
        if ((was?.length ?? 0) === list.length) return;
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
