// A bus shelter of glass and steel: a flat roof on four posts, panes at the back and both ends, a bench. The streets' (the
// client's props/streetThings.ts) and any that a tile stands up by hand are this one. World coordinates, into a Yard and, for
// the panes, a see-through mesh's builder.
import { Color } from 'three';
import { frameBox } from '../hand.ts';
import type { MeshBuilder } from '../mesh-builder.ts';
import { spot, type Yard } from '../yard.ts';

const hsl = (h: number, s: number, l: number) => new Color().setHSL(h, s, l);
const STEEL = hsl(0.6, 0.05, 0.22), WOOD = hsl(0.07, 0.42, 0.42), WHITE = hsl(0.1, 0.05, 0.85);

export interface ShelterLook { steel?: Color; /** under the roof */ lining?: Color; seat?: Color }

/** What one bumps into in a shelter `l` long and `w` deep: boxes in its own frame, [u, v, half along, half across, height]; it is open to +v. */
export const shelterSolid = (l: number, w: number): [number, number, number, number, number][] => [
    [0, -w / 2 + 0.06, l / 2, 0.06, 2.4], ...[-1, 1].map((s): [number, number, number, number, number] => [s * (l / 2 - 0.08), -0.1, 0.05, w / 2 - 0.18, 2.4]), [0, -w / 2 + 0.35, Math.min(1, l / 2 - 0.3), 0.2, 0.46],
];

/** A shelter with its middle at (x, z), `l` along u and `w` along v, open to +v. */
export function busShelter(b: Yard, glass: MeshBuilder, x: number, z: number, angle: number, l = 3.2, w = 1.4, { steel = STEEL, lining = WHITE, seat = WOOD }: ShelterLook = {}) {
    const f = spot(b, x, z, angle), L = l / 2, W = w / 2, m = b.m, bench = Math.min(1, L - 0.3);
    // posts at the corners, and between them where it is long
    const n = Math.max(1, Math.round((l - 0.16) / 3.1));
    for (let i = 0; i <= n; i++) for (const v of [-W + 0.06, W - 0.25]) {
        if (v > 0 && i > 0 && i < n) continue; // (none in the way of whoever gets on)
        const u = -L + 0.08 + ((l - 0.16) * i) / n;
        frameBox(m, f, u - 0.04, u + 0.04, v - 0.04, v + 0.04, -0.3, 2.3, steel);
    }
    frameBox(m, f, -L, L, -W, W, 2.3, 2.42, steel);
    frameBox(m, f, -L + 0.1, L - 0.1, -W + 0.1, W - 0.1, 2.28, 2.3, lining);
    for (const y of [0.25, 1.95]) frameBox(m, f, -L + 0.08, L - 0.08, -W + 0.04, -W + 0.08, y, y + 0.05, steel);
    for (let i = 0; i < 3; i++) frameBox(m, f, -bench, bench, -W + 0.2 + i * 0.13, -W + 0.31 + i * 0.13, 0.43, 0.47, seat);
    for (const u of [-bench + 0.2, bench - 0.2]) frameBox(m, f, u - 0.03, u + 0.03, -W + 0.22, -W + 0.5, -0.2, 0.43, steel);
    // the panes: the back and both ends
    frameBox(glass, f, -L + 0.1, L - 0.1, -W + 0.05, -W + 0.07, 0.3, 1.95, WHITE);
    for (const s of [-1, 1]) frameBox(glass, f, s * (L - 0.08) - 0.01, s * (L - 0.08) + 0.01, -W + 0.1, W - 0.28, 0.3, 1.95, WHITE);
    for (const [u, v, hu, hv, h] of shelterSolid(l, w)) frameBox(b.solid, f, u - hu, u + hu, v - hv, v + hv, -0.3, h, steel);
}
