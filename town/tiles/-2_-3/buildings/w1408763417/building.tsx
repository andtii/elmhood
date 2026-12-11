// Bäckgatan 20 (OSM w1408763417): a long white sheet-metal hall with red and blue stripes under its
// eaves, and towards the street a lower office front in dark blue-grey with white windows.
import { Color } from 'three';
import { rollers, steelDoor, stripe, windowSet, works, worksCollider, type Band, type GenBuilding } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const WHITE = new Color('#eceeed'), OFFICE = new Color('#4a5662'), PLINTH = new Color('#6a6764'), FRAME = new Color('#f3f3f0'), RED = new Color('#c22b2e'), BLUE = new Color('#20519b');
const DOOR = new Color('#9aa0a3'), ROOF = new Color('#55585a'), FASCIA = new Color('#e3e5e4');
const STREET: [number, number] = [-492.1, 700.0], EAVE = 8;

const hall: Band[] = [{ y0: 0, y1: 0.4, skin: 'render', colour: PLINTH }, { y0: 0.4, y1: EAVE, skin: 'metal', colour: WHITE }];
const front: Band[] = [{ y0: 0, y1: 0.4, skin: 'render', colour: PLINTH }, { y0: 0.4, y1: 3.5, skin: 'panels', colour: OFFICE, pw: 1.2, ph: 3.1 }, { y0: 3.5, y1: EAVE, skin: 'metal', colour: WHITE }];

export const collider = (g: GenBuilding) => worksCollider(g, EAVE);

export default detail('backgatan-20', (s) => {
    works(s, {
        eave: EAVE, street: STREET,
        bands: (w, side) => (side === 'front' && w.len > 20 ? front : hall),
        roof: { kind: 'flat', colour: ROOF, fascia: FASCIA, over: 0.1, thick: 0.4 },
        open: (w, side) => {
            stripe(w, 0, w.len, EAVE - 1.0, 0.25, RED);
            stripe(w, 0, w.len, EAVE - 0.6, 0.25, BLUE);
            if (side === 'front' && w.len > 20) {
                const office = w.len * 0.5;
                windowSet(w, Math.floor(office / 4), 0.9, 1.3, 1.3, FRAME, 0.5, office - 3);
                steelDoor(w, office - 1.5, FRAME, 1.8, 2.3, 0.8);
                windowSet(w, Math.floor((w.len - office) / 6), 0.9, 1.3, 1.3, FRAME, office, w.len - 0.5);
            } else if (side === 'back' && w.len > 30) rollers(w, 3, 4.5, 5, DOOR, w.len * 0.2, w.len * 0.8);
        },
    });
});
