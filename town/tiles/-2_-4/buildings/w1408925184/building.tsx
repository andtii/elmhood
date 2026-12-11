// An office and workshop on Bäckgatan (OSM w1408925184): light grey upright metal panels, a flat roof
// with a white edge, a low band of glazing along the ground floor and a few windows above.
import { Color } from 'three';
import { ribbon, steelDoor, windowSet, works, worksCollider, type GenBuilding } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const METAL = new Color('#c4c8cb'), PLINTH = new Color('#6a6764'), FRAME = new Color('#3a3d40'), ROOF = new Color('#55585a'), FASCIA = new Color('#f2f2f0');
const STREET: [number, number] = [-505.2, 828.0], EAVE = 7;

export const collider = (g: GenBuilding) => worksCollider(g, EAVE);

export default detail('backgatan-kontor-55', (s) => {
    works(s, {
        eave: EAVE, street: STREET,
        bands: [{ y0: 0, y1: 0.3, skin: 'render', colour: PLINTH }, { y0: 0.3, y1: EAVE, skin: 'metal', colour: METAL }],
        roof: { kind: 'flat', colour: ROOF, fascia: FASCIA, over: 0.15, thick: 0.5 },
        open: (w, side) => {
            if (w.len < 8 || side === 'back') return;
            if (side === 'front') {
                ribbon(w, 1, w.len * 0.6, 0.6, 1.1, FRAME, 1.8);
                steelDoor(w, w.len * 0.6 + 2, FRAME, 1.2, 2.2, 0.7);
            }
            windowSet(w, Math.max(1, Math.floor(w.len / 9)), 4.2, 1.4, 1.4, FRAME);
        },
    });
});
