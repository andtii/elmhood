// Bäckgatan 19 (OSM w1349805843): a long low works in white render, a dark band of high windows along
// it, a tall red-brick chimney, and a cyclone dust extractor on the roof.
import { Color } from 'three';
import { chimney, cylinder, frustum, ribbon, steelDoor, windowSet, works, worksCollider, type GenBuilding } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const RENDER = new Color('#edebe5'), BAND = new Color('#2c2f33'), PLINTH = new Color('#6a6764'), FRAME = new Color('#2b2d30'), DOOR = new Color('#7d8386');
const BRICK = new Color('#953f2d'), STEEL = new Color('#a9aeb1'), ROOF = new Color('#4d4f51'), FASCIA = new Color('#d9d8d3');
const STREET: [number, number] = [-663.5, 1386.1], EAVE = 5;

export const collider = (g: GenBuilding) => worksCollider(g, EAVE);

export default detail('backgatan-19', (s) => {
    const { f, low } = works(s, {
        eave: EAVE, street: STREET,
        bands: [{ y0: 0, y1: 0.4, skin: 'render', colour: PLINTH }, { y0: 0.4, y1: 3.3, skin: 'render', colour: RENDER }, { y0: 3.3, y1: 4.4, skin: 'render', colour: BAND }, { y0: 4.4, y1: EAVE, skin: 'render', colour: RENDER }],
        roof: { kind: 'flat', colour: ROOF, fascia: FASCIA, over: 0.1, thick: 0.3 },
        open: (w, side) => {
            if (w.len < 5) return;
            if (w.len > 20 && side !== 'back') ribbon(w, 1, w.len - 1, 3.4, 0.9, FRAME, 1.4);
            if (side === 'front' && w.len > 20) steelDoor(w, w.len - 3, DOOR, 1.2, 2.2);
            if (w.len < 20 && side !== 'back') { windowSet(w, 2, 1.0, 1.3, 1.4, FRAME); }
        },
    });
    const L = s.g.obb.len / 2;
    chimney(s.m, f, -L + 5, 2, low, 12, BRICK, 1.0);
    // the cyclone: a drum on a cone, on legs, at the far end of the roof
    const cu = L - 6, cv = -2;
    frustum(s.m, f, cu, cv, 0.35, 1.9, EAVE + 0.6, EAVE + 2.0, STEEL);
    cylinder(s.m, f, cu, cv, 1.0, EAVE + 2.0, EAVE + 4.4, 0, Math.PI * 2, STEEL, 14);
    cylinder(s.m, f, cu, cv, 0.18, EAVE + 4.4, EAVE + 5.6, 0, Math.PI * 2, STEEL, 8);
});
