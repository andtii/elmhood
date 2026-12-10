// The large low house on Norra Parkgatan (OSM w552878057): pale render under a broad tiled roof.
// No photo: the look is a guess (refs.md).
import { component } from 'sigx';
import { Color } from 'three';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { handBuilding } from '../../kit.ts';
import { villa } from '../../villa.ts';

const C = {
    trim: new Color('#efece3'),
    plinth: new Color('#7b7771'),
    frame: new Color('#efece3'),
    wall: new Color('#e2dccb'),
    roof: new Color('#6b4436'),
    door: new Color('#54402f'),
};

export default component<BuildingDetailProps>((ctx) => {
    const group = handBuilding(ctx, 'Norra Parkgatan, the long house', (b) => {
        const w = b.facing(1, 0);
        villa(b, {
            levels: 1, floor: 0.4, eave: 3.6, render: true, gap: 3,
            blocks: [
                { u: [-13.34, 13.1], v: [-10.75, 4.7], ridge: 'u', pitch: 0.5 },
                { u: [2, 13.2], v: [-3, 10.6], ridge: 'v', pitch: 0.6 },
            ],
            wall: C.wall, trim: C.trim, plinth: C.plinth, frame: C.frame, roof: C.roof, door: C.door,
            doors: [{ w, a: w.len / 2, porch: true }],
            chimneys: [[-5, -3, 8.2]],
        });
    });
    return () => <primitive object={group} />;
});
