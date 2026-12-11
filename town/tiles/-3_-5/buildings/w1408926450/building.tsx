// Älmhult's fire station, Bäckgatan 13-17 (OSM w1408926450): a long red-brick block of two storeys
// with a flat roof, rows of windows, the brick hose tower at its north end by the street, and a
// grey sheet-metal garage annex with its doors at the south end. See refs.md.
import { Color } from 'three';
import { chimney, frameBox, midOf, ribbon, rollers, steelDoor, uvOf, windowSet, works, worksCollider, type Band, type GenBuilding } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const BRICK = new Color('#8a3a2b'), PLINTH = new Color('#5f5a55'), FRAME = new Color('#e9e6df');
const METAL = new Color('#a3a7a9'), DOOR = new Color('#c8ccce'), ROOF = new Color('#4a4c4e'), FASCIA = new Color('#3a3c3e');
/** a point in Bäckgatan, west of the station */
const STREET: [number, number] = [-541.9, 1077.0];
/** the annex: walls whose middle is south of this (world z) */
const ANNEX_Z = 1100;
const EAVE = 7.4;

const brick: Band[] = [{ y0: 0, y1: 0.5, skin: 'render', colour: PLINTH }, { y0: 0.5, y1: EAVE, skin: 'brick', colour: BRICK }];
const metal: Band[] = [{ y0: 0, y1: 0.4, skin: 'render', colour: PLINTH }, { y0: 0.4, y1: EAVE, skin: 'metal', colour: METAL }];

export const collider = (g: GenBuilding) => worksCollider(g, EAVE);

export default detail('almhult-brandstation', (s) => {
    const { f, low } = works(s, {
        eave: EAVE, street: STREET,
        bands: (w) => (midOf(w)[1] > ANNEX_Z ? metal : brick),
        roof: { kind: 'flat', colour: ROOF, fascia: FASCIA, over: 0.15, thick: 0.45 },
        open: (w, side) => {
            const annex = midOf(w)[1] > ANNEX_Z;
            if (annex) {
                if (w.len > 9 && side !== 'back') rollers(w, Math.max(1, Math.floor(w.len / 5.5)), 4.2, 4.6, DOOR, 0.6, w.len - 0.6);
                else if (w.len > 3) steelDoor(w, w.len / 2, DOOR);
                return;
            }
            if (w.len < 4) return;
            const n = Math.floor((w.len - 1) / 3.2);
            if (side === 'front' && w.len > 30) {
                // the entrance in the middle of the long street front, glazed, under a canopy
                steelDoor(w, w.len / 2, FRAME, 2.0, 2.4, 0.7);
                windowSet(w, Math.floor(n / 2) - 1, 0.9, 1.5, 1.4, FRAME, 0.5, w.len / 2 - 2.5);
                windowSet(w, Math.floor(n / 2) - 1, 0.9, 1.5, 1.4, FRAME, w.len / 2 + 2.5, w.len - 0.5);
                ribbon(w, 1.5, w.len - 1.5, 4.3, 1.3, FRAME, 1.6);
                frameBox(s.m, w.f, ...span(w, w.len / 2 - 2.6, w.len / 2 + 2.6), 3.0, 3.2, FASCIA);
                return;
            }
            if (n > 0) {
                windowSet(w, n, 0.9, 1.5, 1.4, FRAME, 0.4, w.len - 0.4);
                windowSet(w, n, 4.3, 1.5, 1.3, FRAME, 0.4, w.len - 0.4);
            }
        },
    });
    // the hose tower at the north end, by the street: brick, a little over twice the block's height
    const [tu, tv] = uvOf(f, -516.5, 1013.5);
    chimney(s.m, f, tu, tv, low, 14.5, BRICK, 3.6);
    frameBox(s.m, f, tu - 2.0, tu + 2.0, tv - 2.0, tv + 2.0, 14.5, 14.8, FASCIA);
    for (const y of [9.2, 12.2]) frameBox(s.m, f, tu - 0.4, tu + 0.4, tv - 1.83, tv + 1.83, y, y + 1.1, FASCIA);
});

/** u0, u1, v0, v1 of a canopy 1.8 m deep in front of wall w from a0 to a1 (corners sorted). */
function span(w: { uv: (a: number, out?: number) => [number, number] }, a0: number, a1: number): [number, number, number, number] {
    const p = w.uv(a0, 0), q = w.uv(a1, 1.8);
    return [Math.min(p[0], q[0]), Math.max(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[1], q[1])];
}
