// By day a room whose light is worked out once, from its own lamps (town-kit's bakeLamps), is paler and brighter for
// what comes in through its windows, and in the evening warmer: one tint over the whole of it.
import type { Color, Mesh, MeshBasicMaterial } from 'three';
import { environment } from '../sky/environment.ts';

/** A room's light in the evening: old lamps' (a waiting room), or an office's. */
const EVENING = { warm: [0.8, 0.74, 0.66], white: [0.94, 0.915, 0.88] } as const, DAY = [1.04, 1.05, 1.1] as const;
export type Evening = keyof typeof EVENING;

/** The tint at this much daylight (0 night .. 1 bright day). */
export function dayTint(d: number, out: Color, evening: Evening = 'warm') {
    const e = EVENING[evening];
    return out.setRGB(e[0] + (DAY[0] - e[0]) * d, e[1] + (DAY[1] - e[1]) * d, e[2] + (DAY[2] - e[2]) * d);
}

/** Has the mesh follow the day: worked out only in the pictures it is drawn in. */
export function daylit(mesh: Mesh<Mesh['geometry'], MeshBasicMaterial>, evening: Evening = 'warm') {
    mesh.onBeforeRender = () => { dayTint(environment.daylight, mesh.material.color, evening); };
}
