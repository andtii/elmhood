// A small white gabled sheet-metal building on Bäckgatan (OSM w1408925791), a red stripe under the eaves.
import { Color } from 'three';
import { steelDoor, stripe, windowSet, works, worksCollider, type GenBuilding } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const WHITE = new Color('#e9eae8'), PLINTH = new Color('#6a6764'), RED = new Color('#b3262b'), FRAME = new Color('#d8d9d6'), ROOF = new Color('#cfd2d2'), FASCIA = new Color('#e9eae8');
const STREET: [number, number] = [-511.0, 869.1], EAVE = 3.8, PITCH = 0.35;

export const collider = (g: GenBuilding) => worksCollider(g, EAVE, PITCH);

export default detail('backgatan-vit-bod', (s) => {
    works(s, {
        eave: EAVE, street: STREET,
        bands: [{ y0: 0, y1: 0.3, skin: 'render', colour: PLINTH }, { y0: 0.3, y1: EAVE, skin: 'metal', colour: WHITE }],
        roof: { kind: 'gable', pitch: PITCH, colour: ROOF, fascia: FASCIA, gable: WHITE },
        open: (w, side) => {
            stripe(w, 0, w.len, EAVE - 0.5, 0.25, RED);
            if (side === 'front') { steelDoor(w, 2, WHITE); windowSet(w, 2, 1.1, 1.2, 1.0, FRAME, 4, w.len); }
        },
    });
});
