// The works at Tubagatan 4 (OSM w430144159): a long, wide hall of sheet metal over a concrete plinth
// under a flat roof, with offices' windows and door to Tubagatan and roller doors along the rest.
// Drawn from the data; colours and openings guessed. See refs.md.
import { Color } from 'three';
import { ribbon, rollers, steelDoor, works, worksCollider, type GenBuilding } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const PLINTH = new Color('#8f8d88'), METAL = new Color('#d8d8d2'), BAND = new Color('#3d5a7a'), DOOR = new Color('#9aa0a3'), FRAME = new Color('#2f3337');
const ROOF = new Color('#55585a'), FASCIA = new Color('#3d5a7a');
const STREET: [number, number] = [12348.2, -16841.9];

export const collider = (g: GenBuilding) => worksCollider(g, g.height);

export default detail('Tubagatan 4', (s) => {
    const eave = s.g.height;
    let longest = 0;
    for (const w of s.walls) longest = Math.max(longest, w.len);
    works(s, {
        eave, street: STREET,
        bands: [{ y0: 0, y1: 0.6, skin: 'render', colour: PLINTH }, { y0: 0.6, y1: eave - 0.6, skin: 'metal', colour: METAL }, { y0: eave - 0.6, y1: eave, skin: 'metal', colour: BAND }],
        roof: { kind: 'flat', colour: ROOF, fascia: FASCIA, over: 0.2, thick: 0.4 },
        open: (w, side) => {
            if (w.len < 16) return;
            // the offices along the long side to Tubagatan; roller doors elsewhere
            if (side === 'front' && Math.abs(w.len - longest) < 0.01) {
                ribbon(w, 2, Math.min(24, w.len * 0.3), 1.0, 1.3, FRAME, 1.8);
                ribbon(w, 2, Math.min(24, w.len * 0.3), 3.8, 1.3, FRAME, 1.8);
                steelDoor(w, Math.min(26, w.len * 0.33), FRAME, 1.8, 2.2, 0.6);
                rollers(w, Math.max(1, Math.floor(w.len * 0.6 / 14)), 4.5, 5, DOOR, w.len * 0.38, w.len - 2);
            } else if (side !== 'back') rollers(w, Math.max(1, Math.round(w.len / 30)), 4.5, 5, DOOR, 2, w.len - 2);
            else steelDoor(w, w.len / 2, FRAME);
        },
    });
});
