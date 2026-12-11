// Bäckgatan 24 (OSM w1408925796): a long one-storey shop and store in dark grey corrugated metal
// under a low white roof, small windows, and the shop's glazed entrance under an awning at one end.
import { Color } from 'three';
import { awning, steelDoor, windowSet, works, worksCollider, type GenBuilding } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const METAL = new Color('#4b5054'), PLINTH = new Color('#6a6764'), FRAME = new Color('#e6e6e2'), ROOF = new Color('#e4e5e2'), FASCIA = new Color('#eeeeec'), AWNING = new Color('#3a3f42');
const STREET: [number, number] = [-499.4, 788.1], EAVE = 4.2, PITCH = 0.12;

export const collider = (g: GenBuilding) => worksCollider(g, EAVE, PITCH);

export default detail('backgatan-24', (s) => {
    let shop = false;
    works(s, {
        eave: EAVE, street: STREET,
        bands: [{ y0: 0, y1: 0.3, skin: 'render', colour: PLINTH }, { y0: 0.3, y1: EAVE, skin: 'metal', colour: METAL }],
        roof: { kind: 'gable', pitch: PITCH, colour: ROOF, fascia: FASCIA, over: 0.4 },
        open: (w, side) => {
            if (w.len < 6 || side === 'back') return;
            if (side === 'front' && !shop && w.len > 25) {
                shop = true;
                steelDoor(w, w.len - 4, FRAME, 1.8, 2.3, 0.8);
                awning(w.m, w, w.len - 4, 3.4, 3.1, AWNING, 1.4, 0.5, 0.25);
                windowSet(w, Math.floor((w.len - 9) / 6), 1.2, 1.2, 1.0, FRAME, 1, w.len - 7);
                return;
            }
            windowSet(w, Math.max(1, Math.floor(w.len / 8)), 1.2, 1.2, 1.0, FRAME);
        },
    });
});
