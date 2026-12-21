// The mushrooms, made once: each kind one merged geometry with its colours in the vertices (drawn
// instanced, Forest.tsx).
// Sizes are a little larger than life, so a mushroom can be seen from a few steps in the moss.
import {
    CylinderGeometry, LatheGeometry, MeshStandardMaterial, SphereGeometry, Vector2,
    type BufferGeometry,
} from 'three';
import { joined, painted, placed } from '../world/painted.ts';
import type { Kind } from './season.ts';

/** One part: a shape scaled, turned, moved and painted (world/painted.ts). */
const part = (g: BufferGeometry, colour: string, at: [number, number, number] = [0, 0, 0], scale?: [number, number, number], turn?: [number, number, number]) => painted(placed(g, at, scale, turn), colour);
const lathe = (pts: [number, number][], seg = 10) => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), seg);

/** Chanterelle: one egg-yolk funnel, stem flaring into a wavy-edged cap. */
function kantarell() {
    return joined([
        part(lathe([[0, 0], [0.022, 0], [0.026, 0.06], [0.07, 0.12], [0.088, 0.135], [0.08, 0.142], [0.04, 0.128], [0, 0.118]]), '#F2B43C'),
        part(lathe([[0.03, 0.075], [0.066, 0.117], [0.07, 0.12]], 10), '#E09A2C'),
    ]);
}
/** Yellowfoot: a thin yellow stem under a small brown funnel. */
function trattkantarell() {
    return joined([
        part(new CylinderGeometry(0.014, 0.018, 0.12, 6), '#E8C25A', [0, 0.06, 0]),
        part(lathe([[0.014, 0.115], [0.05, 0.14], [0.058, 0.15], [0.05, 0.153], [0.02, 0.138], [0, 0.135]]), '#6E4A2C'),
    ]);
}
/** Porcini (Karl Johan): a fat pale stem, a brown bun of a cap. */
function karljohan() {
    return joined([
        part(new CylinderGeometry(0.045, 0.065, 0.14, 9), '#E8DCC0', [0, 0.07, 0]),
        part(new SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#8A5630', [0, 0.125, 0], [0.12, 0.075, 0.12]),
        part(new CylinderGeometry(0.115, 0.115, 0.012, 12), '#D9C58E', [0, 0.124, 0]),
    ]);
}
/** Fly agaric: white stem with a ring, a red cap with white spots. Poisonous: left standing. */
function flugsvamp() {
    const parts = [
        part(new CylinderGeometry(0.022, 0.035, 0.2, 8), '#F6EFE4', [0, 0.1, 0]),
        part(new CylinderGeometry(0.04, 0.026, 0.02, 8), '#F6EFE4', [0, 0.15, 0]),
        part(new SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#D0352C', [0, 0.19, 0], [0.12, 0.065, 0.12]),
    ];
    for (let i = 0; i < 9; i++) {
        const a = i * 2.4, r = i === 0 ? 0 : 0.035 + (i % 3) * 0.022, h = Math.sqrt(Math.max(0, 1 - (r / 0.12) ** 2));
        parts.push(part(new SphereGeometry(1, 5, 3), '#FFFFFF', [Math.cos(a) * r, 0.19 + 0.065 * h, Math.sin(a) * r], [0.012, 0.006, 0.012]));
    }
    return joined(parts);
}

let made: Record<Kind, BufferGeometry> | null = null;
/** The kinds' geometries, made the first time asked. Never dispose them. */
export const shroomGeo = (): Record<Kind, BufferGeometry> => (made ??= { kantarell: kantarell(), trattkantarell: trattkantarell(), karljohan: karljohan(), flugsvamp: flugsvamp() });

/** The mushrooms' one material: colours in the vertices. */
export const shroomMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
