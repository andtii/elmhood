// The shed behind Norra Krongatan 8 (OSM w1542826052).
// No photo: the look is a guess (refs.md).
import { component } from 'sigx';
import { Color } from 'three';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { handBuilding } from '../../kit.ts';
import { shed } from '../../villa.ts';

const C = {
    trim: new Color('#efece3'),
    wall: new Color('#6b6f68'),
    roof: new Color('#45474a'),
    gate: new Color('#3f4a44'),
};

export default component<BuildingDetailProps>((ctx) => {
    const group = handBuilding(ctx, 'The shed by Norra Krongatan 8', (b) => {
        shed(b, { wall: C.wall, trim: C.trim, roof: C.roof, gate: C.gate });
    });
    return () => <primitive object={group} />;
});
