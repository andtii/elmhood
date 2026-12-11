// A row of garages on Bäckgatan (OSM w1408926451): white sheet metal, a flat roof and grey roller
// doors side by side towards the street. Lower than OSM's 6 m; see refs.md.
import { Color } from 'three';
import { rollers, works, worksCollider, type GenBuilding } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const WHITE = new Color('#e8e9e7'), PLINTH = new Color('#6a6764'), DOOR = new Color('#8a8f92'), ROOF = new Color('#55585a'), FASCIA = new Color('#d5d7d6');
const STREET: [number, number] = [-527.7, 983.7], EAVE = 3.6;

export const collider = (g: GenBuilding) => worksCollider(g, EAVE);

export default detail('backgatan-garage', (s) => {
    works(s, {
        eave: EAVE, street: STREET,
        bands: [{ y0: 0, y1: 0.25, skin: 'render', colour: PLINTH }, { y0: 0.25, y1: EAVE, skin: 'metal', colour: WHITE }],
        roof: { kind: 'flat', colour: ROOF, fascia: FASCIA },
        open: (w, side) => {
            if (side === 'front' && w.len > 20) rollers(w, Math.floor(w.len / 4.2), 2.9, 2.6, DOOR, 0.3, w.len - 0.3);
        },
    });
});
