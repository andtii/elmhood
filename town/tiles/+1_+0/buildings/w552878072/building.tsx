// The flats on the corner of Köpmangatan and Prinsgatan (OSM w552878072): three storeys of red
// brick under a flat roof, like the long block beside it. See refs.md.
import { component } from 'sigx';
import { Color } from 'three';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { flats } from '../../flats.ts';
import { handBuilding } from '../../kit.ts';

const C = {
    wall: new Color('#8d4a36'),
    plinth: new Color('#6d6a66'),
    frame: new Color('#e9e6de'),
    roof: new Color('#3c3d3f'),
    trim: new Color('#5a4a42'),
    door: new Color('#2f4a5a'),
    front: new Color('#d6d0c0'),
};

export default component<BuildingDetailProps>((ctx) => {
    const group = handBuilding(ctx, 'The corner of Köpmangatan and Prinsgatan', (b) => {
        const prins = b.facing(-1, 0), kop = b.facing(0, 1), yard = b.facing(1, 0);
        flats(b, {
            levels: 3, floor: 0.3, eave: 9.3, brick: true, wall: C.wall, plinth: C.plinth, frame: C.frame, roof: C.roof, trim: C.trim,
            stairs: [{ w: prins, at: [prins.len / 2], door: C.door }],
            balconies: [{ w: kop, every: 2, from: 0, front: C.front }, { w: yard, every: 2, from: 1, front: C.front }],
        });
    });
    return () => <primitive object={group} />;
});
