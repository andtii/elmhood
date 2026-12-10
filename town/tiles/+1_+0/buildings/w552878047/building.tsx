// Prinsgatan 5 (OSM w552878047): a pale green villa of two wings set askew.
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
    wall: new Color('#b7c4a8'),
    roof: new Color('#7a3f30'),
    door: new Color('#5a3b26'),
};

export default component<BuildingDetailProps>((ctx) => {
    const group = handBuilding(ctx, 'Prinsgatan 5', (b) => {
        const w = b.facing(0, -1);
        villa(b, {
            levels: 1, floor: 0.5, eave: 3.9,
            blocks: [
                { u: [-7.94, 2], v: [-7.26, 2.66], ridge: 'v', pitch: 0.75 },
                { u: [-0.2, 7.93], v: [-1.93, 7.25], ridge: 'u', pitch: 0.75 },
            ],
            wall: C.wall, trim: C.trim, plinth: C.plinth, frame: C.frame, roof: C.roof, door: C.door,
            doors: [{ w, a: w.len / 2, porch: true }],
            chimneys: [[-2.5, -1.5, 8.5]],
        });
    });
    return () => <primitive object={group} />;
});
