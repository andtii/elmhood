// IKEAgatan by Hallandsvägen's bridge: the trees, racks, benches and hedges on the reddish slabs before the offices south of it,
// and the three oval beds before the hall north of it. The slabs and the asphalt are the pipeline's (area-fixes.ts). See refs.md.
import { Color } from 'three';
import { bench, bikeHoops, frameBox, hedge, leaves, placeChance, spot, treePit, type Yard } from '@elmhood/town-kit';
import type { TreeInst } from '../../../apps/client/src/world/nature/placement.ts';
import { alongLine } from '../../../apps/client/src/world/alongLine.ts';

const KERB = new Color('#b5b0a6'), SOIL = new Color('#4d3b2c'), COVER = new Color('#4f7038'), BARE = new Color('#5d5a3e'), BARK = new Color('#5b4a3a');

/** The street's middle line, from the bridge southwards. */
const STREET = [-219.4, 67.8, -225.4, 99, -230.3, 121.1, -241, 163];
/** `s` metres south from the bridge's corner and `w` metres west of the middle of the street. */
const at = (s: number, w: number) => {
    const p = alongLine(STREET, 1000, s)[0]!;
    return { p: [p.x - p.uz * w, p.z + p.ux * w] as [number, number], angle: Math.atan2(p.uz, p.ux) };
};

/** Two metres in from the kerb, unevenly apart. */
const TREES = [8, 20, 31, 45, 56, 71, 84].map((s) => at(s, 5.3));
/** The beds: along the street, two metres behind its kerb. */
const BEDS = [[-201.9, 25.4], [-200, 19], [-198.1, 12.6]] as const, BED_ANGLE = Math.atan2(35, -11);

/** What stands there, but for the trees, which are given back. */
export function ikeagatan(b: Yard): TreeInst[] {
    for (const { p, angle } of TREES) treePit(b, ...p, angle);
    for (const [s, n] of [[14, 6], [25.5, 5], [38, 8], [63.5, 8]] as const) { const { p, angle } = at(s, 5.2); bikeHoops(b, ...p, angle, n, 0.4); }
    // seats look at the street, their backs to the offices
    for (const s of [50.5, 78]) { const { p, angle } = at(s, 8.6); bench(b, ...p, angle, 1.8); }
    // clipped, along the northern house's wall, open where one goes in
    for (const [u0, u1] of [[0.06, 0.4], [0.56, 0.93]] as const) hedge(b, [wall(u0), wall(u1)], 0.8, 1);
    for (const [x, z] of BEDS) oval(b, x, z, BED_ANGLE);

    return [
        // pollarded: low, with a small dense crown
        ...TREES.map(({ p }) => tree(b, p, 0.36, 0.95)),
        ...BEDS.map((p) => tree(b, p, 0.55, 1)),
    ];
}

/** A metre before the house's wall towards the street (w343316665), `u` of the way south along it. */
const wall = (u: number): [number, number] => [-233.2 - 8.3 * u + 1.0, 70 + 38.6 * u + 0.2];

function tree(b: Yard, [x, z]: readonly [number, number], size: number, tall: number): TreeInst {
    const f = spot(b, x, z, 0), s = size * (0.92 + 0.16 * placeChance(x, z));
    frameBox(b.solid, f, -0.15, 0.15, -0.15, 0.15, -0.2, 2, BARK);
    return { sp: 'linden', x, y: b.y(x, z) - 0.1, z, yaw: placeChance(x, z, 1) * 6.28, s, sy: s * tall, hsl: [0.21 + 0.04 * placeChance(x, z, 2), 0.42, 0.64] };
}

/** An oval bed 4.8 m long behind a narrow kerb: soil and low ground cover. */
function oval(b: Yard, x: number, z: number, angle: number) {
    const f = spot(b, x, z, angle), n = 20, U = 2.4, V = 1.7, top = 0.14;
    const p = (k: number, r: number, y: number) => { const t = (k * Math.PI * 2) / n; return f.P(Math.cos(t) * (U - r), Math.sin(t) * (V - r), y); };
    for (let k = 0; k < n; k++) {
        const t = ((k + 0.5) * Math.PI * 2) / n;
        b.m.quad(p(k, 0, -0.2), p(k + 1, 0, -0.2), p(k + 1, 0, top), p(k, 0, top), KERB, f.N(Math.cos(t), Math.sin(t), 0));
        b.m.quad(p(k, 0, top), p(k + 1, 0, top), p(k + 1, 0.12, top), p(k, 0.12, top), KERB, [0, 1, 0]);
        b.m.tri(p(k, 0.12, top - 0.03), p(k + 1, 0.12, top - 0.03), f.P(0, 0, top + 0.05), SOIL, [0, 1, 0]);
    }
    const green = b.month >= 4 && b.month <= 10 ? COVER : BARE;
    for (let k = 0; k < 9; k++) {
        const t = k * 2.4, r = 0.35 + 0.5 * Math.sqrt(k / 9);
        leaves(b, f, Math.cos(t) * r * (U - 0.5), Math.sin(t) * r * (V - 0.5), 0.55, 0.45, top - 0.04, 0.2 + 0.1 * placeChance(x, z, k), green, null, 6);
    }
    frameBox(b.solid, f, -U * 0.8, U * 0.8, -V * 0.75, V * 0.75, -0.3, 0.2, KERB);
}
