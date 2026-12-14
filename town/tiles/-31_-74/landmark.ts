// A telecom mast (OSM n14120583667, man_made=mast, tower:type=communication, tower:construction=lattice): a galvanised square lattice. No picture of it was
// found, so it is a guess: 48 m, 4 m across at its foot, 1.2 m at its top, with a platform and antennas
// (refs.md). Seen over the roofs and trees from much of Osby, so a landmark (AGENTS.md section 6); what is
// solid of it (its legs' feet) is in tile.tsx.
import { Color, Group, Mesh } from 'three';
import { MeshBuilder, bar, createBuildingMaterial, frameBox, LocalFrame, type V3 } from '@elmhood/town-kit';
import type { Landmark } from '../../../apps/client/src/world/landmark.ts';

/** Its foot (world, OSM's point) and the ground there, written down: it is drawn before its tile is there. */
export const MAST = { x: -7741.16, y: 79.65, z: 18325.49 };
/** Its height, its half-width at the foot and at the top (m): a guess. */
export const HEIGHT = 48, FOOT = 2, TOP = 0.6;

const STEEL = new Color('#9aa1a5'), DARK = new Color('#6d7378'), WHITE = new Color('#dfe1df');

/** A leg's place at height h: corner (sx, sz) of the square, narrowing upwards. */
const leg = (sx: number, sz: number, h: number): V3 => { const w = FOOT + (TOP - FOOT) * (h / HEIGHT); return [MAST.x + sx * w, MAST.y + h, MAST.z + sz * w]; };

function mast(): MeshBuilder {
    const m = new MeshBuilder(), C = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const, STEP = 4;
    for (const [sx, sz] of C) bar(m, leg(sx, sz, -0.5), leg(sx, sz, HEIGHT), 0.09, STEEL, 4);
    // a ring and a cross on every face every STEP metres
    for (let h = 0; h < HEIGHT; h += STEP) for (let k = 0; k < 4; k++) {
        const [ax, az] = C[k]!, [bx, bz] = C[(k + 1) % 4]!;
        bar(m, leg(ax, az, h + STEP), leg(bx, bz, h + STEP), 0.04, STEEL, 3);
        bar(m, leg(ax, az, h), leg(bx, bz, h + STEP), 0.03, STEEL, 3);
        bar(m, leg(bx, bz, h), leg(ax, az, h + STEP), 0.03, STEEL, 3);
    }
    // a platform under the antennas, the antennas on it, a light on top
    const f = new LocalFrame(MAST.x, MAST.z, 0, MAST.y);
    frameBox(m, f, -1.1, 1.1, -1.1, 1.1, HEIGHT - 5.2, HEIGHT - 5, DARK);
    for (const [u, v] of [[0, -1.05], [0.95, 0.6], [-0.95, 0.6]] as const) frameBox(m, f, u - 0.17, u + 0.17, v - 0.07, v + 0.07, HEIGHT - 4.6, HEIGHT - 2.2, WHITE);
    for (const [u, v] of [[0.9, -0.9], [-0.9, -0.9]] as const) frameBox(m, f, u - 0.05, u + 0.05, v - 0.05, v + 0.05, HEIGHT - 8.5, HEIGHT - 6.5, WHITE);
    frameBox(m, f, -0.06, 0.06, -0.06, 0.06, HEIGHT, HEIGHT + 2.5, STEEL);
    return m;
}

function build() {
    const geo = mast().geometry(), mat = createBuildingMaterial(), mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    const object = new Group();
    object.name = 'mast-n14120583667';
    object.add(mesh);
    return { object, dispose() { geo.dispose(); mat.dispose(); } };
}

export const landmark: Landmark = { ...MAST, build };
