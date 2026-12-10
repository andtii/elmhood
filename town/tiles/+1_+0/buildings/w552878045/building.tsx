// The big old house in the yard by Köpmangatan (OSM w552878045): white boards, hipped roof.
// No photo: the look is a guess (refs.md).
import { component } from 'sigx';
import { Color } from 'three';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { handBuilding } from '../../kit.ts';
import { villa } from '../../villa.ts';

const C = {
    trim: new Color('#cfd3cf'),
    plinth: new Color('#7b7771'),
    frame: new Color('#efece3'),
    wall: new Color('#e9e6da'),
    roof: new Color('#3f4245'),
    door: new Color('#5a2f28'),
};

export default component<BuildingDetailProps>((ctx) => {
    const group = handBuilding(ctx, 'The house behind Köpmangatan', (b) => {
        const w = b.facing(0, 1);
        villa(b, {
            levels: 1, floor: 0.6, eave: 4.1,
            blocks: [
                { u: [-10.4, 10.1], v: [-1.2, 8.2], ridge: 'u', pitch: 0.75, hip: true },
                { u: [2.45, 9.9], v: [-8, 3.5], ridge: 'v', pitch: 0.75 },
            ],
            wall: C.wall, trim: C.trim, plinth: C.plinth, frame: C.frame, roof: C.roof, door: C.door,
            doors: [{ w, a: w.len / 2, porch: true }],
            chimneys: [[-4, 3.5, 8.9], [5, 3.5, 8.9]],
        });
    });
    return () => <primitive object={group} />;
});
