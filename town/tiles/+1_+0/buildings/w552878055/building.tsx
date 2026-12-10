// Norra Krongatan, beside Köpmangatan 20 (OSM w552878055): its twin, in grey-green render.
// See refs.md.
import { component } from 'sigx';
import { Color } from 'three';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { flats } from '../../flats.ts';
import { handBuilding } from '../../kit.ts';

const C = {
    wall: new Color('#b9c0a6'),
    plinth: new Color('#76726b'),
    frame: new Color('#f3f0e7'),
    roof: new Color('#7f4030'),
    trim: new Color('#efe6cd'),
    door: new Color('#4a4f3c'),
    front: new Color('#d9d7c8'),
};

export default component<BuildingDetailProps>((ctx) => {
    const group = handBuilding(ctx, 'Norra Krongatan 3', (b) => {
        const street = b.facing(0, -1), garden = b.facing(0, 1), L = street.len;
        flats(b, {
            levels: 2, floor: 0.45, eave: 6.3, wall: C.wall, plinth: C.plinth, frame: C.frame, roof: C.roof, trim: C.trim,
            pitch: 0.62, chimneys: [-5, 4],
            stairs: [{ w: street, at: [L / 2], door: C.door }],
            balconies: [{ w: garden, every: 2, from: 1, front: C.front }],
        });
    });
    return () => <primitive object={group} />;
});
