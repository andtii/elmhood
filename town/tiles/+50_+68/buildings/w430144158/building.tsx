// Borox, Viregatan 15 (OSM w430144158): a works of sheet metal over a concrete plinth under a flat
// roof, its offices' windows and door and two roller doors to Viregatan. Drawn from the data;
// colours and openings guessed. See refs.md.
import { Color } from 'three';
import { ribbon, rollers, steelDoor, works, worksCollider, type GenBuilding } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const PLINTH = new Color('#8f8d88'), METAL = new Color('#c9cccb'), DOOR = new Color('#9aa0a3'), FRAME = new Color('#2f3337');
const ROOF = new Color('#55585a'), FASCIA = new Color('#2f3337');
const STREET: [number, number] = [12691.9, -17125.9];

export const collider = (g: GenBuilding) => worksCollider(g, g.height);

export default detail('Borox', (s) => {
    const eave = s.g.height;
    works(s, {
        eave, street: STREET,
        bands: [{ y0: 0, y1: 0.6, skin: 'render', colour: PLINTH }, { y0: 0.6, y1: eave, skin: 'metal', colour: METAL }],
        roof: { kind: 'flat', colour: ROOF, fascia: FASCIA, over: 0.2, thick: 0.4 },
        open: (w, side) => {
            if (side !== 'front' || w.len < 12) return;
            // offices at one end, the doors for lorries at the other
            ribbon(w, 1.5, Math.min(14, w.len * 0.4), 1.0, 1.3, FRAME, 1.8);
            steelDoor(w, Math.min(15.5, w.len * 0.45), FRAME, 1.2, 2.2, 0.6);
            rollers(w, 2, 4, 4.5, DOOR, w.len * 0.55, w.len - 1);
        },
    });
});
