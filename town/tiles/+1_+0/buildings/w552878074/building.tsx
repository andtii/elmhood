// The bicycle shed of the flats on Prinsgatan (OSM w552878074).
// No photo: the look is a guess (refs.md).
import { component } from 'sigx';
import { Color } from 'three';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { handBuilding } from '../../kit.ts';
import { shed } from '../../villa.ts';

const C = {
    trim: new Color('#efece3'),
    wall: new Color('#5f4a3a'),
    roof: new Color('#45474a'),
    gate: new Color('#3a3d3f'),
};

export default component<BuildingDetailProps>((ctx) => {
    const group = handBuilding(ctx, 'The bicycle shed by Prinsgatan', (b) => {
        shed(b, { wall: C.wall, trim: C.trim, roof: C.roof, gate: C.gate });
    });
    return () => <primitive object={group} />;
});
