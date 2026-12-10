// What stands round the IKEA office (w343319382) and IKEA Fastigheter (w343319384): the hedge, the
// green tree boxes and the yellow sign at the Västergatan corner; the sign, flagpoles and bikes at
// the west entrance; the transformer hut in the bend of IKEAgatan. Pieces from furniture.ts.
import { Color } from 'three';
import { LocalFrame, frameBox, type Signs } from '@elmhood/town-kit';
import { bikeRack, flagpole, hedge, pavementSign, spot, treeBox, type Build } from './furniture.ts';

/** the office's frame (u east, v south): the same as its generated obb */
const OFFICE = new LocalFrame(-136.94, -11.35, 0.1697, 0);
const at = (u: number, v: number): [number, number] => { const [x, , z] = OFFICE.P(u, v, 0); return [x, z]; };

/** Where the small pines stand in their green boxes, north of the office. */
export const PINES: [number, number][] = [49, 44.6, 40.2, 35.8, 31.4].map((u) => at(u, -39.75));
export const BOX = 0.62;

const GREEN = new Color('#35984a'), DARK = new Color('#26282b'), BIN = new Color('#8f9497'), HUT = new Color('#a39a88'), DOOR = new Color('#c9c9c4');
const LEAF = new Color('#75904e'), PALE = new Color('#b4c088');

export function ikeagatan(b: Build, signs: Signs, bikes: readonly Color[]) {
    for (const [x, z] of PINES) treeBox(b, x, z, 0.1697, 1.1, BOX, GREEN);
    // the variegated hedge at the corner, a litter bin and a yellow sign
    hedge(b, [at(53.4, -36.2), at(53.4, -28)], 1.5, 1.15, LEAF, PALE);
    const [bx, bz] = at(53, -37.4), bin = spot(b, bx, bz, 0.17);
    for (const m of [b.m, b.solid]) frameBox(m, bin, -0.25, 0.25, -0.25, 0.25, -0.1, 1, BIN);
    frameBox(b.m, bin, -0.27, 0.27, -0.27, 0.27, 1, 1.08, DARK);
    pavementSign(b, ...at(54.2, -37.9), 0.6);

    // the west entrance: the dark sign with the house's name, two flagpoles, bikes
    const [sx, sz] = at(-56, -24.2), s = spot(b, sx, sz, 0.1697 + Math.PI / 2);
    for (const m of [b.m, b.solid]) frameBox(m, s, -0.45, 0.45, -0.09, 0.09, -0.2, 2.2, DARK);
    for (const k of [1, -1]) signs.add([s.P(-0.42 * k, 0.1 * k, 1.5), s.P(0.42 * k, 0.1 * k, 1.5)], 0.24, { bg: null, fg: '#e6e6e2', lines: [{ text: 'Kontorshuset' }] });
    flagpole(b, ...at(-56, -8));
    flagpole(b, ...at(-56.2, -3.5));
    bikeRack(b, ...at(-54.6, 1.5), 0.1697 + Math.PI / 2, 8, (i) => (i % 3 !== 1 ? bikes[(i * 5) % bikes.length] : null));

    // the transformer hut north of IKEA Fastigheter
    const hut = spot(b, -224.8, -39.2, 0.226);
    for (const m of [b.m, b.solid]) frameBox(m, hut, -1.8, 1.8, -1.1, 1.1, -0.5, 2.3, HUT);
    frameBox(b.m, hut, -2, 2, -1.3, 1.3, 2.3, 2.45, DARK);
    for (const u of [-0.85, 0.85]) frameBox(b.m, hut, u - 0.55, u + 0.55, -1.14, -1.1, 0, 2, DOOR);
}
