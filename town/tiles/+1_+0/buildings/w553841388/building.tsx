// Östra Esplanaden 3 (OSM w553841388): the long two-storey block of flats south of the park, in an
// L of pale brick; stairs from the street, balconies towards the park. See refs.md.
import { component } from 'sigx';
import { Color } from 'three';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { flats } from '../../flats.ts';
import { handBuilding } from '../../kit.ts';

const C = {
    wall: new Color('#c4a584'),
    plinth: new Color('#73706b'),
    frame: new Color('#ece8de'),
    roof: new Color('#454648'),
    trim: new Color('#8d7b68'),
    door: new Color('#3c4f5c'),
    front: new Color('#e2ddd0'),
};

export default component<BuildingDetailProps>((ctx) => {
    const group = handBuilding(ctx, 'Östra Esplanaden 3', (b) => {
        const street = b.facing(0, 1), park = b.facing(0, -1), yards = b.walls.filter((w) => w.len > 15 && w !== street && w !== park);
        flats(b, {
            levels: 2, floor: 0.35, eave: 6.3, brick: true, wall: C.wall, plinth: C.plinth, frame: C.frame, roof: C.roof, trim: C.trim,
            stairs: [{ w: street, at: [0.125, 0.375, 0.625, 0.875].map((t) => t * street.len), door: C.door }],
            balconies: [{ w: park, every: 2, from: 1, front: C.front }, ...yards.map((w) => ({ w, every: 2, from: 1, front: C.front }))],
        });
    });
    return () => <primitive object={group} />;
});
