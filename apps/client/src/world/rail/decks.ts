// The road decks over the line beyond the towns (town/far/decks.json, written by tools/pipeline/src/build-far-roads.ts
// with the bridges' ramps): the overhead line keeps its masts away from them and its carrying wire under them
// (trackMesh.ts). Every client has the same list, so the same masts. Pure.
import file from '../../../../../town/far/decks.json' with { type: 'json' };

/** A deck: its line (m), its half width to the outside of its edge beams (m), its slab's underside (m). */
export type Deck = { pts: [number, number][]; half: number; under: number };
export const DECKS: Deck[] = (file as unknown as { decks: Deck[] }).decks;

/** The underside of the deck over (x, z), `margin` m beyond its outline counting, or null where there is none. */
export function deckOver(x: number, z: number, margin = 0, decks: Deck[] = DECKS): number | null {
    for (const d of decks) {
        for (let i = 0; i + 1 < d.pts.length; i++) {
            const [ax, az] = d.pts[i]!, [bx, bz] = d.pts[i + 1]!, dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
            const t = l2 ? ((x - ax) * dx + (z - az) * dz) / l2 : 0;
            const l = Math.sqrt(l2) || 1, past = t < 0 ? -t * l : t > 1 ? (t - 1) * l : 0;
            const tc = Math.max(0, Math.min(1, t)), lat = Math.hypot(x - ax - dx * tc, z - az - dz * tc);
            // a rectangle round each piece (its ends square), grown by the margin
            const across = past > 0 ? Math.abs(((x - ax) * -dz + (z - az) * dx) / l) : lat;
            if (past <= margin && across <= d.half + margin) return d.under;
        }
    }
    return null;
}
