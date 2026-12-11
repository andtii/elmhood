// Bäckgatan 26 (OSM w1408519888): a one-storey office in dark blue-grey modular panels with white
// windows and a door towards the street. Which part of the lot is which building is uncertain; see refs.md.
import { Color } from 'three';
import { steelDoor, windowSet, works, worksCollider, type GenBuilding } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const PANEL = new Color('#48535d'), PLINTH = new Color('#6a6764'), FRAME = new Color('#f1f1ee'), ROOF = new Color('#4d4f51'), FASCIA = new Color('#3a4148');
const STREET: [number, number] = [-520.1, 932.1], EAVE = 3.4;

export const collider = (g: GenBuilding) => worksCollider(g, EAVE);

export default detail('backgatan-26', (s) => {
    works(s, {
        eave: EAVE, street: STREET,
        bands: [{ y0: 0, y1: 0.4, skin: 'render', colour: PLINTH }, { y0: 0.4, y1: EAVE, skin: 'panels', colour: PANEL, pw: 3, ph: 3 }],
        roof: { kind: 'flat', colour: ROOF, fascia: FASCIA, over: 0.15, thick: 0.3 },
        open: (w, side) => {
            if (w.len < 4) return;
            if (side === 'front' && w.len > 12) {
                steelDoor(w, w.len / 2, FRAME, 1.0, 2.1, 0.5);
                windowSet(w, Math.floor(w.len / 6), 0.9, 1.2, 1.2, FRAME, 0.5, w.len / 2 - 1.2);
                windowSet(w, Math.floor(w.len / 6), 0.9, 1.2, 1.2, FRAME, w.len / 2 + 1.2, w.len - 0.5);
            } else windowSet(w, Math.max(1, Math.floor(w.len / 3.2)), 0.9, 1.2, 1.2, FRAME);
        },
    });
});
