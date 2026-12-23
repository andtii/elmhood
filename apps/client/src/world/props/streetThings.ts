// What stands in the streets besides signs and lamps (`things` in streets.gen.json, made by
// tools/pipeline/src/street-things.ts): bus shelters, refuge islands, bollards and barriers,
// bicycle stands. Models face +z, like the rest of the furniture.
import { DoubleSide, MeshStandardMaterial, type BufferGeometry } from 'three';
import { MeshBuilder, busShelter, shelterSolid, type XZ } from '@elmhood/town-kit';
import { Geo, hsl, type V3 } from '../nature/geo.ts';

export type Thing = { k: 'shelter' | 'island' | 'bollard' | 'block' | 'hoop' | 'rack'; p: XZ; a: number; /** its own height, on a platform */ y?: number };

const STEEL = hsl(0.6, 0.05, 0.22), GALV = hsl(0.58, 0.05, 0.62), STONE = hsl(0.1, 0.03, 0.4), KERB = hsl(0.1, 0.02, 0.48), WHITE = hsl(0.1, 0.05, 0.85);
/** Half a shelter's width and depth, a refuge's half width and half length (as the pipeline places them). */
const SW = 1.6, SD = 0.7, IW = 0.45, IL = 0.8;

export const glass = new MeshStandardMaterial({ color: '#bcd2d8', transparent: true, opacity: 0.28, roughness: 0.1, side: DoubleSide, forceSinglePass: true, depthWrite: false });

/** The tile furniture's models of these things, by name. */
export function thingModels(): Record<string, BufferGeometry> {
    const shelter = new MeshBuilder(), panes = new MeshBuilder();
    busShelter({ m: shelter, solid: new MeshBuilder(), y: () => 0, month: 6 }, panes, 0, 0, 0, SW * 2, SD * 2);

    // a refuge: a low kerbed island, its outer end (+z) rounded
    const island = new Geo();
    const ring: V3[] = [[IW, 0, -IL], [IW, 0, IL - 0.5], [IW * 0.75, 0, IL - 0.15], [0, 0, IL], [-IW * 0.75, 0, IL - 0.15], [-IW, 0, IL - 0.5], [-IW, 0, -IL]];
    const up = (p: V3, y: number, k = 1): V3 => [p[0] * k, y, p[2] * k];
    for (let i = 0; i < ring.length; i++) {
        const p = ring[i], q = ring[(i + 1) % ring.length], n: V3 = [q[2] - p[2], 0, p[0] - q[0]];
        const s = n[0] * (p[0] + q[0]) + n[2] * (p[2] + q[2]) < 0 ? -1 : 1;
        island.fan(s > 0 ? [up(p, -0.1), up(p, 0.17), up(q, 0.17), up(q, -0.1)] : [up(q, -0.1), up(q, 0.17), up(p, 0.17), up(p, -0.1)], [n[0] * s, 0, n[2] * s], KERB);
    }
    island.fan(ring.map((p) => up(p, 0.17)).reverse(), [0, 1, 0], STONE);

    const bollard = new Geo();
    bollard.tube([0, -0.2, 0], [0, 0.95, 0], 0.07, 0.06, 8, STEEL);
    bollard.tube([0, 0.72, 0], [0, 0.82, 0], 0.072, 0.07, 8, WHITE);
    bollard.blob([0, 0.95, 0], [0.065, 0.04, 0.065], 1, 0, () => 0.5, () => STEEL);
    const block = new Geo();
    block.box([-0.5, -0.2, -0.3], [0.5, 0.55, 0.3], STONE);
    const hoop = new Geo();
    for (const x of [-0.6, 0.6]) hoop.tube([x, -0.2, 0], [x, 1.0, 0], 0.03, 0.03, 6, GALV);
    for (const y of [0.55, 1.0]) hoop.tube([-0.6, y, 0], [0.6, y, 0], 0.03, 0.03, 6, GALV);
    return {
        shelter: shelter.geometry(), shelterPanes: panes.geometry(), island: island.geometry(), bollard: bollard.geometry(), block: block.geometry(), hoop: hoop.geometry(),
    };
}

/** What you bump into: boxes in a model's own frame, [x, z, half x, half z, height]. */
export const THING_SOLID: Record<Thing['k'], [number, number, number, number, number][]> = {
    shelter: shelterSolid(SW * 2, SD * 2),
    island: [[0, -0.1, IW, IL - 0.15, 0.17]],
    bollard: [[0, 0, 0.08, 0.08, 1]],
    block: [[0, 0, 0.5, 0.3, 0.55]],
    hoop: [[0, 0, 0.62, 0.05, 1.05]],
    rack: [],
};
