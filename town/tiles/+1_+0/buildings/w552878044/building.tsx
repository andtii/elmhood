// Köpmangatan 14, on the corner of Prinsgatan (OSM w552878044): a yellow wooden villa.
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
    wall: new Color('#dfc37a'),
    roof: new Color('#8a4230'),
    door: new Color('#3f5a3f'),
};

export default component<BuildingDetailProps>((ctx) => {
    const group = handBuilding(ctx, 'Köpmangatan 14', (b) => {
        const w = b.facing(0, 1);
        villa(b, {
            levels: 1, floor: 0.5, eave: 3.9,
            blocks: [
                { u: [-5.19, 5.19], v: [-5.05, 5.06], ridge: 'u', pitch: 0.8 },
            ],
            wall: C.wall, trim: C.trim, plinth: C.plinth, frame: C.frame, roof: C.roof, door: C.door,
            doors: [{ w, a: w.len / 2, porch: true }],
            chimneys: [[1, 0.4, 8.6]],
        });
    });
    return () => <primitive object={group} />;
});
