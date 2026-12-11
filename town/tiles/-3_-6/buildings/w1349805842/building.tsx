// Bäckgatan 34 (OSM w1349805842): a one-storey works in white render with a black raised band of
// clerestory windows, striped shades over the windows, a brown wooden door and a brick chimney.
import { Color } from 'three';
import { awning, chimney, ribbon, steelDoor, windowSet, works, worksCollider, type GenBuilding } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const RENDER = new Color('#eeece6'), BLACK = new Color('#25272a'), PLINTH = new Color('#6a6764'), FRAME = new Color('#2b2d30'), BROWN = new Color('#6b4a32');
const SHADE = new Color('#c9c3b4'), BRICK = new Color('#8e3d2c'), ROOF = new Color('#4d4f51'), FASCIA = new Color('#25272a');
const STREET: [number, number] = [-622.9, 1313.1], EAVE = 5.4;

export const collider = (g: GenBuilding) => worksCollider(g, EAVE);

export default detail('backgatan-34', (s) => {
    const { f, low } = works(s, {
        eave: EAVE, street: STREET,
        bands: [{ y0: 0, y1: 0.4, skin: 'render', colour: PLINTH }, { y0: 0.4, y1: 4.1, skin: 'render', colour: RENDER }, { y0: 4.1, y1: EAVE, skin: 'panels', colour: BLACK, pw: 2.4, ph: 1.3 }],
        roof: { kind: 'flat', colour: ROOF, fascia: FASCIA, over: 0.1, thick: 0.3 },
        open: (w, side) => {
            if (w.len < 6) return;
            if (side === 'front' || side === 'back') ribbon(w, 1, w.len - 1, 4.3, 0.8, FRAME, 1.6);
            if (side !== 'front') return;
            steelDoor(w, 2.2, BROWN, 1.2, 2.2);
            const n = Math.floor((w.len - 5) / 4), step = (w.len - 5) / n;
            for (let i = 0; i < n; i++) {
                const a = 4.5 + step * (i + 0.5);
                windowSet(w, 1, 1.0, 1.6, 1.5, FRAME, a - 0.8, a + 0.8);
                awning(w.m, w, a, 2.0, 2.9, SHADE, 0.8, 0.4, 0.2);
            }
        },
    });
    chimney(s.m, f, s.g.obb.len / 2 - 4, 0, low, EAVE + 3.5, BRICK, 0.9);
});
