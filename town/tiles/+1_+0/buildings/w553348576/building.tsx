// One of the small houses on the green by Norra Krongatan (OSM w553348576).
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
    wall: new Color('#9a3a2b'),
    roof: new Color('#95492f'),
    door: new Color('#e6e0d2'),
};

export default component<BuildingDetailProps>((ctx) => {
    const group = handBuilding(ctx, 'The Krongatan houses', (b) => {
        const front = b.facing(0, 1);
        villa(b, {
            levels: 1, floor: 0.3, eave: 3.2,
            blocks: [
                { u: [-7.2, 7.21], v: [-4.15, 4.16], ridge: 'u', pitch: 0.55 },
            ],
            wall: C.wall, trim: C.trim, plinth: C.plinth, frame: C.frame, roof: C.roof, door: C.door,
            doors: [{ w: front, a: front.len * 0.4, porch: true }],
            chimneys: [[0.0, 0.2, 6.2]],
        });
    });
    return () => <primitive object={group} />;
});
