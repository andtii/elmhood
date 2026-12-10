// The garage behind the corner villa (OSM w552878062).
// No photo: the look is a guess (refs.md).
import { component } from 'sigx';
import { Color } from 'three';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { handBuilding } from '../../kit.ts';
import { shed } from '../../villa.ts';

const C = {
    trim: new Color('#efece3'),
    wall: new Color('#d8c58f'),
    roof: new Color('#7f4030'),
    gate: new Color('#e9e4d6'),
};

export default component<BuildingDetailProps>((ctx) => {
    const group = handBuilding(ctx, 'The garage on Norra Krongatan', (b) => {
        shed(b, { wall: C.wall, trim: C.trim, roof: C.roof, gate: C.gate, garage: true });
    });
    return () => <primitive object={group} />;
});
