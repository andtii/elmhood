// Prinsgatan 3 (OSM w552878048): a long red villa with white corners.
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
    wall: new Color('#8e2f24'),
    roof: new Color('#3b3a39'),
    door: new Color('#e2ddd0'),
};

export default component<BuildingDetailProps>((ctx) => {
    const group = handBuilding(ctx, 'Prinsgatan 3', (b) => {
        const w = b.facing(0, -1);
        villa(b, {
            levels: 1, floor: 0.55, eave: 3.9,
            blocks: [
                { u: [-7.89, 7.89], v: [-4.94, 4.95], ridge: 'u', pitch: 0.8 },
            ],
            wall: C.wall, trim: C.trim, plinth: C.plinth, frame: C.frame, roof: C.roof, door: C.door,
            doors: [{ w, a: w.len / 2, porch: true }],
            chimneys: [[2.5, 0.5, 8.6]],
        });
    });
    return () => <primitive object={group} />;
});
