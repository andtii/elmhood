// "13 Bäckgatan" (OSM w1408925794): a long one-storey building in cream panels with a flat roof and
// a dark edge, its windows under blue awnings, and a glazed entrance towards the street.
import { Color } from 'three';
import { awning, steelDoor, windowSet, works, worksCollider, type GenBuilding } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const CREAM = new Color('#e3d7b8'), PLINTH = new Color('#6a6764'), FRAME = new Color('#f1efe9'), BLUE = new Color('#2d5c9c'), ROOF = new Color('#4d4f51'), FASCIA = new Color('#2e3033');
const STREET: [number, number] = [-519.1, 925.4], EAVE = 4.3;

export const collider = (g: GenBuilding) => worksCollider(g, EAVE);

export default detail('backgatan-13', (s) => {
    works(s, {
        eave: EAVE, street: STREET,
        bands: [{ y0: 0, y1: 0.4, skin: 'render', colour: PLINTH }, { y0: 0.4, y1: EAVE, skin: 'panels', colour: CREAM, pw: 1.2, ph: 0.6 }],
        roof: { kind: 'flat', colour: ROOF, fascia: FASCIA, over: 0.2, thick: 0.5 },
        open: (w, side) => {
            if (w.len < 6 || side === 'back') return;
            const mid = side === 'front' && w.len > 20;
            if (mid) steelDoor(w, w.len / 2, FRAME, 2.0, 2.3, 0.8);
            const n = Math.floor(w.len / 4.5), step = w.len / n;
            for (let i = 0; i < n; i++) {
                const a = step * (i + 0.5);
                if (mid && Math.abs(a - w.len / 2) < 2.4) continue;
                windowSet(w, 1, 0.9, 1.6, 1.4, FRAME, a - 0.8, a + 0.8);
                awning(w.m, w, a, 2.0, 2.75, BLUE, 0.8, 0.35, 0.2);
            }
        },
    });
});
