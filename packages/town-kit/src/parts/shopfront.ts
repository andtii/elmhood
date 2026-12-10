import { latticeRail } from './lattice-rail.ts';
import type { Color } from 'three';
import type { Wall } from '../hand.ts';
import type { MeshBuilder } from '../mesh-builder.ts';

export type ShopfrontOptions = {
    /** shop floor level, glazing top, fascia band bottom and top */
    y0: number; glassTop: number; band0: number; band1: number;
    frame: Color; band: Color; panel: Color;
    /** glazing bay width, door positions (a) */
    bay?: number; doors?: number[];
    /** pilasters between bays: plain, or a wooden lattice */
    pilaster?: { width: number; colour: Color; lattice?: Color };
    /** the fascia band stands out by this much (a box canopy) */
    bandOut?: number;
};

/**
 * A shopfront along wall w from a0 to a1: glazed bays in dark frames with pilasters between them,
 * glazed doors, a stall riser, and a fascia band above (signs go on it, see Signs).
 */
export function shopfront(m: MeshBuilder, w: Wall, a0: number, a1: number, o: ShopfrontOptions) {
    const bay = o.bay ?? 2.4, pw = o.pilaster?.width ?? 0.12;
    const n = Math.max(1, Math.round((a1 - a0) / bay)), b = (a1 - a0) / n;
    for (let i = 0; i < n; i++) {
        const g0 = a0 + i * b + pw / 2, g1 = a0 + (i + 1) * b - pw / 2, mid = (g0 + g1) / 2;
        const door = (o.doors ?? []).find((d) => d > g0 && d < g1);
        if (door !== undefined) {
            w.door(door, o.y0, Math.min(1.6, g1 - g0 - 0.1), Math.min(2.3, o.glassTop - o.y0), { colour: o.frame, casing: o.frame, glazed: 0.85, sash: o.frame, crown: false });
            continue;
        }
        w.holes.push([g0, g1, o.y0 + 0.4, o.glassTop]);
        w.pane(g0, g1, o.y0 + 0.4, o.glassTop, -0.08, 0.15 + (i % 3) * 0.12);
        w.block(g0, g1, o.y0 + 0.36, o.y0 + 0.42, -0.08, 0.04, o.frame);
        w.block(g0, g1, o.glassTop - 0.03, o.glassTop + 0.03, -0.08, 0.03, o.frame);
        w.block(mid - 0.02, mid + 0.02, o.y0 + 0.4, o.glassTop, -0.07, -0.03, o.frame);
        w.block(g0, g1, o.y0 - 0.2, o.y0 + 0.36, 0, 0.02, o.panel);
    }
    // pilasters: plain, or framed with a diagonal wooden lattice
    for (let i = 0; i <= n; i++) {
        const a = a0 + i * b, p0 = Math.max(a0, a - pw / 2), p1 = Math.min(a1, a + pw / 2);
        const pc = o.pilaster?.colour ?? o.frame;
        w.block(p0, p1, o.y0 - 0.2, o.band0, 0, 0.06, pc);
        if (o.pilaster?.lattice && p1 - p0 > 0.3) latticeRail(m, w, (p0 + p1) / 2, o.y0 + 0.1, p1 - p0 - 0.08, o.band0 - o.y0 - 0.2, o.pilaster.lattice, 0.07);
    }
    w.block(a0, a1, o.glassTop, o.band0, 0, 0.03, o.panel);
    const out = o.bandOut ?? 0.25;
    w.block(a0 - 0.05, a1 + 0.05, o.band0, o.band1, 0, out, o.band);
}
