// A hall on Bäckgatan's west side (OSM w1409197430). No Street View covers this stretch, so it is a
// guess: light grey sheet metal, a flat roof, two roller doors towards the street. See refs.md.
import { Color } from 'three';
import { rollers, steelDoor, works, worksCollider, type GenBuilding } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const METAL = new Color('#cdd0d1'), PLINTH = new Color('#6a6764'), DOOR = new Color('#8d9294'), ROOF = new Color('#55585a'), FASCIA = new Color('#a9adaf');
const STREET: [number, number] = [-529.0, 992.5], EAVE = 6;

export const collider = (g: GenBuilding) => worksCollider(g, EAVE);

export default detail('backgatan-hall-52', (s) => {
    works(s, {
        eave: EAVE, street: STREET,
        bands: [{ y0: 0, y1: 0.4, skin: 'render', colour: PLINTH }, { y0: 0.4, y1: EAVE, skin: 'metal', colour: METAL }],
        roof: { kind: 'flat', colour: ROOF, fascia: FASCIA },
        open: (w, side) => {
            if (side === 'front' && w.len > 16) { rollers(w, 2, 4.0, 4.4, DOOR, 2, 14); steelDoor(w, 16, DOOR); }
        },
    });
});
