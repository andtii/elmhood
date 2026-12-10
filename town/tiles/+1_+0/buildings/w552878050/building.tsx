// Prinsgatan 1, on the corner of Norra Parkgatan (OSM w552878050): a white villa.
// No photo: the look is a guess (refs.md).
import { component } from 'sigx';
import { Color } from 'three';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { handBuilding } from '../../kit.ts';
import { villa } from '../../villa.ts';

const C = {
    trim: new Color('#f6f4ee'),
    plinth: new Color('#7b7771'),
    frame: new Color('#efece3'),
    wall: new Color('#ece6d6'),
    roof: new Color('#8a4230'),
    door: new Color('#2f4a5e'),
};

export default component<BuildingDetailProps>((ctx) => {
    const group = handBuilding(ctx, 'Prinsgatan 1', (b) => {
        const w = b.facing(0, -1);
        villa(b, {
            levels: 1, floor: 0.55, eave: 4,
            blocks: [
                { u: [-5.92, 5.92], v: [-5.33, 5.33], ridge: 'u', pitch: 0.8 },
            ],
            wall: C.wall, trim: C.trim, plinth: C.plinth, frame: C.frame, roof: C.roof, door: C.door,
            doors: [{ w, a: w.len / 2, porch: true }],
            chimneys: [[-1.5, 0.4, 8.9]],
        });
    });
    return () => <primitive object={group} />;
});
