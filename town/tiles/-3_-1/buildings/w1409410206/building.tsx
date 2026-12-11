// The office at Bäckgatan 8 (OSM w1409410206): three storeys in black standing-seam metal on a
// concrete plinth, with big square windows in a grid and a glazed entrance towards the street.
import { Color } from 'three';
import { steelDoor, windowSet, works, worksCollider, type GenBuilding } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const BLACK = new Color('#1f2225'), CONCRETE = new Color('#9b9893'), FRAME = new Color('#15171a'), ROOF = new Color('#4d4f51'), FASCIA = new Color('#1f2225');
const STREET: [number, number] = [-488.9, 256.9], EAVE = 11;

export const collider = (g: GenBuilding) => worksCollider(g, EAVE);

export default detail('backgatan-8', (s) => {
    let door = false;
    works(s, {
        eave: EAVE, street: STREET,
        bands: [{ y0: 0, y1: 0.7, skin: 'render', colour: CONCRETE }, { y0: 0.7, y1: EAVE, skin: 'metal', colour: BLACK }],
        roof: { kind: 'flat', colour: ROOF, fascia: FASCIA, over: 0.05, thick: 0.3 },
        open: (w, side) => {
            if (w.len < 4) return;
            const n = Math.max(1, Math.floor(w.len / 3.2));
            if (side === 'front' && !door && w.len > 20) {
                door = true;
                steelDoor(w, w.len / 2, FRAME, 2.2, 2.6, 0.9);
                windowSet(w, Math.floor(n / 2) - 1, 1.0, 1.8, 1.8, FRAME, 0.4, w.len / 2 - 2);
                windowSet(w, Math.floor(n / 2) - 1, 1.0, 1.8, 1.8, FRAME, w.len / 2 + 2, w.len - 0.4);
            } else windowSet(w, n, 1.0, 1.8, 1.8, FRAME, 0.4, w.len - 0.4);
            windowSet(w, n, 4.6, 1.8, 1.8, FRAME, 0.4, w.len - 0.4);
            windowSet(w, n, 8.0, 1.8, 1.8, FRAME, 0.4, w.len - 0.4);
        },
    });
});
