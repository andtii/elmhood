// The long block of flats between Köpmangatan and Norra Krongatan (OSM w552878073): three storeys
// of red brick in an L round a courtyard, with the stairs and the balconies to the yard. See refs.md.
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
    const group = handBuilding(ctx, 'The Krongatan block', (b) => {
        // the courtyard's two walls: the long wing's south side and the short wing's west side
        const yard = b.facing(0, 1), wings = b.walls.filter((w) => w.len > 20);
        const inner = wings.find((w) => w.nu < -0.9)!, north = b.facing(0, -1), east = b.facing(1, 0);
        const along = (w: typeof yard, n: number) => Array.from({ length: n }, (_, i) => (w.len * (i + 0.5)) / n);
        flats(b, {
            levels: 3, floor: 0.3, eave: 9.3, brick: true, wall: C.wall, plinth: C.plinth, frame: C.frame, roof: C.roof, trim: C.trim,
            stairs: [{ w: yard, at: along(yard, 4), door: C.door }, { w: inner, at: along(inner, 2), door: C.door }],
            balconies: [{ w: yard, every: 2, from: 1, front: C.front }, { w: north, every: 3, from: 1, front: C.front }, { w: east, every: 2, from: 1, front: C.front }],
        });
    });
    return () => <primitive object={group} />;
});
