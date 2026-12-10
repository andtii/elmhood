// One of the small houses on the green by Norra Krongatan (OSM w553348579).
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
        const front = b.facing(0, 1);
        villa(b, {
            levels: 1, floor: 0.3, eave: 3.2,
            blocks: [
                { u: [-5.6, 5.6], v: [-4.34, 4.34], ridge: 'u', pitch: 0.55 },
            ],
            wall: C.wall, trim: C.trim, plinth: C.plinth, frame: C.frame, roof: C.roof, door: C.door,
            doors: [{ w: front, a: front.len * 0.4, porch: true }],
            chimneys: [[0.0, 0.2, 6.2]],
        });
    });
    return () => <primitive object={group} />;
});
