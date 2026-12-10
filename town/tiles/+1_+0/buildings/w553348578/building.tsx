// One of the small houses on the green by Norra Krongatan (OSM w553348578): two homes side by side, set askew.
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
    wall: new Color('#e6d7ae'),
    roof: new Color('#95492f'),
    door: new Color('#4a6a5a'),
};

export default component<BuildingDetailProps>((ctx) => {
    const group = handBuilding(ctx, 'The Krongatan houses', (b) => {
        const fronts = b.walls.filter((w) => w.nv > 0.9 && w.len > 5);
        villa(b, {
            levels: 1, floor: 0.3, eave: 3.2,
            blocks: [
                { u: [-11.02, 0.4], v: [-5.51, 3.97], ridge: 'u', pitch: 0.52 },
                { u: [0.4, 11.01], v: [-4.16, 5.51], ridge: 'u', pitch: 0.52 },
            ],
            wall: C.wall, trim: C.trim, plinth: C.plinth, frame: C.frame, roof: C.roof, door: C.door,
            doors: fronts.map((w) => ({ w, a: w.len * 0.4, porch: true })),
            chimneys: [[-5.3, -0.6, 6.2], [5.7, 0.9, 6.2]],
        });
    });
    return () => <primitive object={group} />;
});
