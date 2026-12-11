// The flats by Bäckgatan (OSM w1156950639): two storeys in red brick with a flat roof, windows in rows
// and the stairwell door towards the street. Mostly hidden from the street by trees; see refs.md.
import { Color } from 'three';
import { steelDoor, windowSet, works, worksCollider, type GenBuilding } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const BRICK = new Color('#8f4130'), PLINTH = new Color('#6a6764'), FRAME = new Color('#f1efe9'), DOOR = new Color('#5a3d2b'), ROOF = new Color('#4d4f51'), FASCIA = new Color('#3a3c3e');
const STREET: [number, number] = [-506.7, 382.8], EAVE = 6.2;

export const collider = (g: GenBuilding) => worksCollider(g, EAVE);

export default detail('backgatan-flerbostad', (s) => {
    works(s, {
        eave: EAVE, street: STREET,
        bands: [{ y0: 0, y1: 0.5, skin: 'render', colour: PLINTH }, { y0: 0.5, y1: EAVE, skin: 'brick', colour: BRICK }],
        roof: { kind: 'flat', colour: ROOF, fascia: FASCIA, over: 0.2, thick: 0.4 },
        open: (w, side) => {
            if (w.len < 5) return;
            const n = Math.floor(w.len / 3);
            if (side === 'front') { steelDoor(w, w.len / 2, DOOR, 1.2, 2.2, 0.5); windowSet(w, n, 3.6, 1.2, 1.3, FRAME); return; }
            windowSet(w, n, 0.9, 1.2, 1.3, FRAME);
            windowSet(w, n, 3.6, 1.2, 1.3, FRAME);
        },
    });
});
