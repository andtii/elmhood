// The sawmill's halls east of Eneryda, drawn from the data until there are references: the generated
// outline and height, sheet metal over a concrete plinth, roller doors in the ends and a steel door
// on the long side to the yard's road, and a flat roof. Their colours are guessed (refs.md).
import { Color } from 'three';
import { rollers, steelDoor, works, worksCollider, type GenBuilding, type Site } from '@elmhood/town-kit';

const PLINTH = new Color('#8f8d88'), METAL = new Color('#a14a38'), DOOR = new Color('#c9cccb'), FRAME = new Color('#2f3337');
const ROOF = new Color('#55585a'), FASCIA = new Color('#efede4');

export const hallCollider = (g: GenBuilding) => worksCollider(g, g.height);

/** One hall; `road` is a world point on the yard's road it faces. */
export function hall(s: Site, road: [number, number]) {
    const eave = s.g.height;
    works(s, {
        eave, street: road,
        bands: [{ y0: 0, y1: 0.6, skin: 'render', colour: PLINTH }, { y0: 0.6, y1: eave, skin: 'metal', colour: METAL }],
        roof: { kind: 'flat', colour: ROOF, fascia: FASCIA, over: 0.2, thick: 0.35 },
        open: (w, side) => {
            if (w.len < 20) {
                // the ends: a roller door each, wide enough for a forklift with a load of boards
                rollers(w, 1, Math.min(5, w.len - 3), Math.min(4.5, eave - 1.2), DOOR);
                return;
            }
            if (side === 'front') steelDoor(w, w.len * 0.2, FRAME, 1, 2.1);
        },
    });
}
