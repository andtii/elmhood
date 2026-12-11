// A small hall on Bäckgatan's west side (OSM w1409197428). No Street View covers this stretch, so
// it is a guess: grey sheet metal, a flat roof and a roller door towards the street. See refs.md.
import { Color } from 'three';
import { rollers, steelDoor, works, worksCollider, type GenBuilding } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const METAL = new Color('#c3c6c7'), PLINTH = new Color('#6a6764'), DOOR = new Color('#8d9294'), ROOF = new Color('#55585a'), FASCIA = new Color('#a9adaf');
const STREET: [number, number] = [-545.9, 1096.4], EAVE = 5.5;

export const collider = (g: GenBuilding) => worksCollider(g, EAVE);

export default detail('backgatan-hall-28', (s) => {
    works(s, {
        eave: EAVE, street: STREET,
        bands: [{ y0: 0, y1: 0.4, skin: 'render', colour: PLINTH }, { y0: 0.4, y1: EAVE, skin: 'metal', colour: METAL }],
        roof: { kind: 'flat', colour: ROOF, fascia: FASCIA },
        open: (w, side) => {
            if (side === 'front' && w.len > 10) { rollers(w, 1, 4.0, 4.2, DOOR, 1, 7); steelDoor(w, 9, DOOR); }
        },
    });
});
