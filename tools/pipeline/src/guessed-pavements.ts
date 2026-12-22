// The pavements nobody has mapped: a street in a built-up area has one on either side (streetEdges), which is our guess.
// Where a house stands in the way of it there is none on that side, from one junction to the next: the guess gives way,
// not the house. What the map says of a street's pavements stands. It is written on the street (`noPave`: the sides that have
// none), where streetEdges reads it, so the drawing, the paving to the doors, the walkers and the hedges all follow. Pure.
import { STREET, inRing, streetEdges, type XZ } from '@elmhood/protocol';
import { Bins } from './frontage.ts';

type Edge = { id: string; drivable: boolean; tunnel?: boolean; bridge?: boolean; kind: string; surface?: string; sidewalk?: string; noPave?: string; width: number; pts: XZ[] };
type House = { kind?: string; footprint: XZ[] };
export type Sides = 'left' | 'right' | 'both';

/** So often along the street it is looked at (m). */
const STEP = 0.5;

/** On which sides of a street somebody who walks in the middle of its pavement (walknet.ts) would walk into a house. */
export function blocked(e: Pick<Edge, 'pts' | 'width'>, near: (x: number, z: number) => Iterable<House>): { left: boolean; right: boolean } {
    const out = { left: false, right: false }, off = e.width / 2 + STREET.kerb + STREET.pavement / 2;
    for (let i = 1; i < e.pts.length; i++) {
        const [ax, az] = e.pts[i - 1]!, [bx, bz] = e.pts[i]!, l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / STEP);
        if (l < 1e-6) continue;
        const nx = -(bz - az) / l * off, nz = (bx - ax) / l * off; // to the right of the way
        for (let k = 0; k <= n; k++) for (const [side, s] of [['right', 1], ['left', -1]] as const) {
            if (out[side]) continue;
            const x = ax + (bx - ax) * k / n + nx * s, z = az + (bz - az) * k / n + nz * s;
            for (const h of near(x, z)) if (inRing(h.footprint, x, z)) { out[side] = true; break; }
        }
    }
    return out;
}

/** Writes on the streets which of their guessed pavements aren't there, and says which it wrote on. */
export function guessPavements(edges: Edge[], houses: readonly House[], builtUp: (p: XZ) => boolean): Map<string, Sides> {
    const bins = new Bins<House>(25), out = new Map<string, Sides>();
    // a canopy and a carport are open below
    for (const h of houses) if (h.kind !== 'roof' && h.kind !== 'carport') bins.add(h, h.footprint);
    for (const e of edges) {
        if (!e.drivable || e.tunnel || e.bridge || e.sidewalk || e.pts.length < 2) continue;
        if (streetEdges(e, builtUp(e.pts[Math.floor(e.pts.length / 2)]!) || builtUp(e.pts[0]!)).pave !== 'both') continue;
        const b = blocked(e, (x, z) => bins.near(x, z, x, z));
        if (!b.left && !b.right) continue;
        e.noPave = b.left && b.right ? 'both' : b.left ? 'left' : 'right';
        out.set(e.id, e.noPave as Sides);
    }
    return out;
}
