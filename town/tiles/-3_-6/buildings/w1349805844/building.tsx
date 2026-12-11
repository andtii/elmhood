// The office end by Bäckgatan 19 (OSM w1349805844): a small gabled building in white render with two
// windows and a door towards the street.
import { Color } from 'three';
import { steelDoor, windowSet, works, worksCollider, type GenBuilding } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const RENDER = new Color('#edebe5'), PLINTH = new Color('#6a6764'), FRAME = new Color('#f4f3ef'), DOOR = new Color('#6b4a32'), ROOF = new Color('#3b3d40'), FASCIA = new Color('#ecebe6');
const STREET: [number, number] = [-689.2, 1429.1], EAVE = 3.2, PITCH = 0.5;

export const collider = (g: GenBuilding) => worksCollider(g, EAVE, PITCH);

export default detail('backgatan-19-kontor', (s) => {
    works(s, {
        eave: EAVE, street: STREET,
        bands: [{ y0: 0, y1: 0.4, skin: 'render', colour: PLINTH }, { y0: 0.4, y1: EAVE, skin: 'render', colour: RENDER }],
        roof: { kind: 'gable', pitch: PITCH, colour: ROOF, fascia: FASCIA, gable: RENDER },
        open: (w, side) => {
            if (side === 'front') { windowSet(w, 2, 0.9, 1.3, 1.3, FRAME, 0, w.len - 2.5); steelDoor(w, w.len - 1.5, DOOR, 1.0, 2.1); }
            else if (w.len > 8 && side !== 'back') windowSet(w, 2, 0.9, 1.2, 1.2, FRAME);
        },
    });
});
