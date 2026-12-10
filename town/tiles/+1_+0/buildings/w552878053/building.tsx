// Köpmangatan 18 (OSM w552878053): a long three-storey block of flats in pale render, its end to
// the street; stairs on the east side, balconies to the west. See refs.md.
import { component } from 'sigx';
import { Color } from 'three';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { flats } from '../../flats.ts';
import { handBuilding } from '../../kit.ts';

const C = {
    wall: new Color('#ded8c8'),
    plinth: new Color('#6f6d69'),
    frame: new Color('#f1efe8'),
    roof: new Color('#4b4846'),
    trim: new Color('#c9c3b4'),
    door: new Color('#3f5a4a'),
    front: new Color('#c9b27a'),
};

export default component<BuildingDetailProps>((ctx) => {
    const group = handBuilding(ctx, 'Köpmangatan 18', (b) => {
        const east = b.facing(0, -1), west = b.facing(0, 1), L = east.len;
        flats(b, {
            levels: 3, floor: 0.35, eave: 9.3, wall: C.wall, plinth: C.plinth, frame: C.frame, roof: C.roof, trim: C.trim,
            pitch: 0.36, chimneys: [-8, 8],
            stairs: [{ w: east, at: [L * 0.25, L * 0.75], door: C.door }],
            balconies: [{ w: west, every: 2, from: 1, front: C.front }],
        });
    });
    return () => <primitive object={group} />;
});
