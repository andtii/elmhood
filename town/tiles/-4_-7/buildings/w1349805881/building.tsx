// The gate house at the lorry yard on Bäckgatan (OSM w1349805881): a white panelled hut under a low
// dark gabled roof, windows round it and a door at its end.
import { Color } from 'three';
import { steelDoor, windowSet, works, worksCollider, type GenBuilding } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const WHITE = new Color('#eef0ef'), PLINTH = new Color('#6a6764'), FRAME = new Color('#d0d3d2'), DOOR = new Color('#9aa0a3'), ROOF = new Color('#2f3236'), FASCIA = new Color('#2f3236');
const STREET: [number, number] = [-856.4, 1649.6], EAVE = 2.8, PITCH = 0.25;

export const collider = (g: GenBuilding) => worksCollider(g, EAVE, PITCH);

export default detail('backgatan-grindstuga', (s) => {
    works(s, {
        eave: EAVE, street: STREET,
        bands: [{ y0: 0, y1: 0.5, skin: 'render', colour: PLINTH }, { y0: 0.5, y1: EAVE, skin: 'panels', colour: WHITE, pw: 1.2, ph: 2.3 }],
        roof: { kind: 'gable', pitch: PITCH, colour: ROOF, fascia: FASCIA, gable: WHITE },
        open: (w, side) => {
            if (w.len > 15) windowSet(w, 3, 0.95, 1.4, 1.1, FRAME);
            else if (side === 'front' || side === 'left') steelDoor(w, w.len / 2, DOOR, 1.0, 2.1, 0.5);
            else windowSet(w, 1, 0.95, 1.4, 1.1, FRAME);
        },
    });
});
