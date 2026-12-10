// One of the small houses on the green by Norra Krongatan (OSM w553348577): two homes side by side, set askew.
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
    wall: new Color('#dcd9cd'),
    roof: new Color('#4b4745'),
    door: new Color('#8a4a30'),
};

export default component<BuildingDetailProps>((ctx) => {
    const group = handBuilding(ctx, 'The Krongatan houses', (b) => {
        const fronts = b.walls.filter((w) => w.nv > 0.9 && w.len > 5);
        villa(b, {
            levels: 1, floor: 0.3, eave: 3.2,
            blocks: [
                { u: [-11.1, 3.4], v: [-5.82, 3.63], ridge: 'u', pitch: 0.52 },
                { u: [3.4, 11.1], v: [-3.07, 5.82], ridge: 'u', pitch: 0.55 },
            ],
            wall: C.wall, trim: C.trim, plinth: C.plinth, frame: C.frame, roof: C.roof, door: C.door,
            doors: fronts.map((w) => ({ w, a: w.len * 0.4, porch: true })),
            chimneys: [[-3.8, -0.9, 6.2], [7.3, 1.6, 6.2]],
        });
    });
    return () => <primitive object={group} />;
});
