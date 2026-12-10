// Norra Esplanaden's east pavement, along no. 6 and the corner house: the trees in their pits, the
// black bowls of flowers, the armchairs, bins, bike hoops and the tall lamp posts with the town's
// banners (refs.md). All but a few of these things stand in tile +0_+0's square, which begins at
// x = 250; the ground there is worked out below.
import { Color } from 'three';
import { frameBox, type LocalFrame, type MeshBuilder, type SignSheet } from '@elmhood/town-kit';
import type { Lamp } from '../../../apps/client/src/sky/lamps.ts';
import { armchairs, bed, bench, bikeHoops, bollard, bowl, cafeTable, lampPost, litterBin, sortingBin, summer, treePit, type Yard } from './furniture.ts';
import type { UV } from './kit.ts';

/** The zebra crossing on the street's centre line; the street runs a little differently north and south of it. */
const X0 = 233.05, Z0 = -159.66, NORTH: UV = [0.1784, -0.984], SOUTH: UV = [0.1715, -0.9852];

/** World place `s` metres north along the street from the crossing, `w` metres east of its centre line. */
export function street(s: number, w: number): UV {
    const [dx, dz] = s < 0 ? SOUTH : NORTH;
    return [X0 + dx * s - dz * w, Z0 + dz * s + dx * w];
}
const ANGLE = Math.atan2(NORTH[1], NORTH[0]); // u north along the street, v east, away from it

/** How high the paving lies over the ground (the client's kerb and road lift, ground/roads.ts). */
const PAVING = 0.18;

/**
 * The ground west of the tile's edge at x = 250, where the tile's own heights end: it rises that
 * way, by 1.7 cm a metre along no. 6 and not at all at Köpmangatan.
 */
export function groundWest(heightAt: (x: number, z: number) => number, x: number, z: number): number {
    const slope = 0.017 * Math.min(1, Math.max(0, (z + 220) / 40));
    return heightAt(Math.max(x, 250), z) + Math.max(0, 250 - x) * slope;
}
/** The same with the paving on top, from the kerb to the house fronts. */
export const pavedWest = (heightAt: (x: number, z: number) => number) => (x: number, z: number) => groundWest(heightAt, x, z) + (z < -111.5 && z > -214.5 ? PAVING : 0);

/** The street trees: north along the street from the crossing. */
export const STREET_TREES: UV[] = [-40, -25.5, -11.5, 10, 23.5, 37].map((s) => street(s, 6.2));

export function esplanaden(b: Yard, signs: SignSheet): Lamp[] {
    for (const [x, z] of STREET_TREES) treePit(b, x, z, ANGLE);
    for (const [i, [s, w]] of ([[-34.5, 6.4], [-31.2, 6.4], [-19.6, 6.4], [-16.4, 6.4], [14.4, 6.2], [19, 6.2], [47.5, 6], [53, 6.3]] as UV[]).entries()) bowl(b, ...street(s, w), i);
    // seats behind the bowls, facing the street; a pair by the bank facing each other
    for (const [s, w] of [[-32.8, 8], [-18, 8], [16.7, 7.4]] as UV[]) armchairs(b, ...street(s, w), ANGLE);
    bench(b, ...street(-7.4, 7.6), ANGLE, 2, undefined, true);
    bench(b, ...street(30.2, 7.2), ANGLE, 2, undefined, true);
    bench(b, ...street(50.3, 6), ANGLE, 2, undefined, true);
    sortingBin(b, ...street(-5.2, 5.4), ANGLE);
    for (const [s, w] of [[-28.6, 5.6], [27.6, 6], [45, 5.6]] as UV[]) litterBin(b, ...street(s, w), ANGLE);
    // the beds and bollards on both sides of the crossing
    for (const k of [-1, 1]) {
        bed(b, ...street(k * 3, 7.4), ANGLE + Math.PI / 2, 2.8, 1.2);
        bollard(b, ...street(k * 1.7, 3.55));
    }
    bikeHoops(b, ...street(-44.4, 6.6), ANGLE, 5, 0.6);
    bikeHoops(b, ...street(5.9, 6.4), ANGLE, 4, 0.5);
    bikeHoops(b, ...street(41.6, 6.2), ANGLE, 4, 0.5);
    // the lawn at no. 6's south end: tables in summer
    if (summer(b)) for (const [x, z] of [[241.5, -106.2], [245, -104.4], [248.4, -106.4], [251.6, -104.2]] as UV[]) cafeTable(b, x, z, x);

    const lamps: Lamp[] = [];
    for (const s of [-48, -22.5, 20.8, 44]) {
        const [x, z] = street(s, 5.1), f = lampPost(b, x, z, ANGLE + Math.PI / 2);
        banner(b.m, f, signs);
        lamps.push({ x, y: f.base + 5.3, z, r: 15, k: 0.8 });
    }
    return lamps;
}

const CLOTH = new Color('#f2efe6'), RED = new Color('#b5322c'), DOTS = ['#b5322c', '#e0a52e', '#5c8a4a', '#3f7fa8'].map((c) => new Color(c));

/** "Upplev Älmhult" on a lamp post's banner, both sides: pale cloth, a scatter of dots, a red foot. */
function banner(m: MeshBuilder, f: LocalFrame, signs: SignSheet) {
    frameBox(m, f, 0.1, 0.76, -0.01, 0.01, 2.96, 4.33, CLOTH);
    frameBox(m, f, 0.1, 0.76, -0.01, 0.01, 2.78, 2.96, RED);
    for (const s of [-1, 1]) {
        const [l, r] = s > 0 ? [0.12, 0.74] : [0.74, 0.12];
        for (const [i, text] of ['Upplev', 'Älmhult'].entries()) signs.add(f.P(l, s * 0.016, 3.86 - i * 0.2), f.P(r, s * 0.016, 3.86 - i * 0.2), 0.2, { text, fg: '#3b3d40', weight: '600' });
        for (let i = 0; i < 12; i++) {
            const u = 0.19 + 0.16 * (i % 4), y = i < 4 ? 4.2 : 3.48 - 0.15 * Math.floor(i / 4 - 1), q = 0.035 + 0.015 * ((i * 5) % 3);
            m.quad(f.P(u - q, s * 0.014, y), f.P(u, s * 0.014, y - q), f.P(u + q, s * 0.014, y), f.P(u, s * 0.014, y + q), DOTS[i % 4], f.N(0, s, 0));
        }
    }
}
