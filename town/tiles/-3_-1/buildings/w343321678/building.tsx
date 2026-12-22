// IKEA's building at Bäckgatan 6 (OSM w343321678): two storeys of grey concrete panels with ribbons of
// windows, a dark band under the roof's edge, and a dark steel canopy over the loading bay.
import { Color } from 'three';
import { canopy, ribbon, rollers, steelDoor, works, worksCollider, type GenBuilding } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const CONCRETE = new Color('#b7b6b0'), BAND = new Color('#33383c'), PLINTH = new Color('#8f8d88'), FRAME = new Color('#2f3337'), DOOR = new Color('#9aa0a3');
const STEEL = new Color('#2d3134'), RIB = new Color('#454a4e'), ROOF = new Color('#55585a'), FASCIA = new Color('#2d3134');
const STREET: [number, number] = [-427.8, 114.4], EAVE = 8.2;

export const collider = (g: GenBuilding) => worksCollider(g, EAVE);

export default detail('ikea-backgatan-6', (s) => {
    let longest = 0;
    for (const w of s.walls) longest = Math.max(longest, w.len);
    works(s, {
        eave: EAVE, street: STREET,
        bands: [{ y0: 0, y1: 0.4, skin: 'render', colour: PLINTH }, { y0: 0.4, y1: 7.3, skin: 'panels', colour: CONCRETE, pw: 6, ph: 2.4 }, { y0: 7.3, y1: EAVE, skin: 'render', colour: BAND }],
        roof: { kind: 'flat', colour: ROOF, fascia: FASCIA, over: 0.1, thick: 0.4 },
        open: (w, side) => {
            if (w.len < 12 || side === 'back') return;
            if (w.len === longest) {
                // the loading bay at one end, under its canopy; offices with windows on two floors along the rest
                rollers(w, 4, 3.2, 4.2, DOOR, w.len * 0.72, w.len * 0.96, 1.2);
                canopy(w.m, w, w.len * 0.7, w.len * 0.98, 5.6, 7, STEEL, RIB);
                // (the row of windows on the ground floor makes way for the door)
                const door = w.len * 0.35;
                ribbon(w, 2, door - 1.3, 1.0, 1.3, FRAME, 1.8);
                ribbon(w, door + 1.3, w.len * 0.68, 1.0, 1.3, FRAME, 1.8);
                ribbon(w, 2, w.len * 0.68, 4.4, 1.3, FRAME, 1.8);
                steelDoor(w, door, FRAME, 2.0, 2.4, 0.8);
                return;
            }
            ribbon(w, 1.5, w.len - 1.5, 4.4, 1.3, FRAME, 1.8);
        },
    });
});
