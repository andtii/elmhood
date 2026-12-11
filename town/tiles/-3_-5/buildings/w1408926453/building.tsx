// The sheet-metal hall at the corner of Bäckgatan and Drivågatan (OSM w1408926453): grey-silver
// ribbed cladding to a flat roof, a big blue roller door and a blue side door towards Bäckgatan.
import { Color } from 'three';
import { rollers, steelDoor, works, worksCollider, type GenBuilding } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const METAL = new Color('#b4b9bc'), PLINTH = new Color('#6a6764'), BLUE = new Color('#2f5f9e'), ROOF = new Color('#55585a'), FASCIA = new Color('#c9cdcf');
const STREET: [number, number] = [-576.7, 1199.4], EAVE = 7.5;

export const collider = (g: GenBuilding) => worksCollider(g, EAVE);

export default detail('backgatan-plathall', (s) => {
    let big = false;
    works(s, {
        eave: EAVE, street: STREET,
        bands: [{ y0: 0, y1: 0.4, skin: 'render', colour: PLINTH }, { y0: 0.4, y1: EAVE, skin: 'metal', colour: METAL }],
        roof: { kind: 'flat', colour: ROOF, fascia: FASCIA, over: 0.1, thick: 0.4 },
        open: (w, side) => {
            if (side !== 'front' || w.len < 12) return;
            if (!big) { big = true; rollers(w, 1, 5.0, 5.0, BLUE, w.len * 0.3, w.len * 0.3 + 6); steelDoor(w, w.len * 0.3 + 8, BLUE); }
            else steelDoor(w, w.len / 2, BLUE);
        },
    });
});
