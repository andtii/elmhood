// The two-storey villa on the corner of Norra Parkgatan and Norra Krongatan (OSM w552878056).
// No photo: the look is a guess (refs.md).
import { component } from 'sigx';
import { Color } from 'three';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { handBuilding } from '../../kit.ts';
import { villa } from '../../villa.ts';

const C = {
    trim: new Color('#efece3'),
    plinth: new Color('#77736c'),
    frame: new Color('#efece3'),
    wall: new Color('#d9b878'),
    roof: new Color('#8f4634'),
    door: new Color('#4c3324'),
};

export default component<BuildingDetailProps>((ctx) => {
    const group = handBuilding(ctx, 'Norra Parkgatan, the corner villa', (b) => {
        const w = b.facing(0, 1);
        villa(b, {
            levels: 2, floor: 0.5, eave: 6.5, render: true,
            blocks: [
                { u: [-7.92, 7.91], v: [-5.62, 5.62], ridge: 'u', pitch: 0.65 },
            ],
            wall: C.wall, trim: C.trim, plinth: C.plinth, frame: C.frame, roof: C.roof, door: C.door,
            doors: [{ w, a: w.len / 2, porch: true }],
            chimneys: [[3, 0.5, 10.9]],
        });
    });
    return () => <primitive object={group} />;
});
