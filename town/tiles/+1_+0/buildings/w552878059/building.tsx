// The garage behind Prinsgatan 6 (OSM w552878059).
// No photo: the look is a guess (refs.md).
import { component } from 'sigx';
import { Color } from 'three';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { handBuilding } from '../../kit.ts';
import { shed } from '../../villa.ts';

const C = {
    trim: new Color('#efece3'),
    wall: new Color('#8e2f24'),
    roof: new Color('#3b3a39'),
    gate: new Color('#d8d4c8'),
};

export default component<BuildingDetailProps>((ctx) => {
    const group = handBuilding(ctx, 'The garage by Köpmangatan 18', (b) => {
        shed(b, { wall: C.wall, trim: C.trim, roof: C.roof, gate: C.gate, garage: true });
    });
    return () => <primitive object={group} />;
});
