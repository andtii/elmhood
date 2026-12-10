// The big two-storey villa on Norra Parkgatan (OSM w552878058): yellow boards, a wing to the park.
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
    wall: new Color('#e3c578'),
    roof: new Color('#44484a'),
    door: new Color('#59392a'),
};

export default component<BuildingDetailProps>((ctx) => {
    const group = handBuilding(ctx, 'Norra Parkgatan, the yellow villa', (b) => {
        const w = b.facing(0, 1);
        villa(b, {
            levels: 2, floor: 0.55, eave: 6.7,
            blocks: [
                { u: [-9.23, 9.23], v: [-7.02, 1.03], ridge: 'u', pitch: 0.75 },
                { u: [-4.79, 9.21], v: [-2, 7.03], ridge: 'v', pitch: 0.5 },
            ],
            wall: C.wall, trim: C.trim, plinth: C.plinth, frame: C.frame, roof: C.roof, door: C.door,
            doors: [{ w, a: w.len / 2, porch: true }],
            chimneys: [[-5, -3, 10.6], [2.2, 2, 11]],
        });
    });
    return () => <primitive object={group} />;
});
