// The round summerhouse in the point blocks' garden (OSM w1424942768): a glazed lusthus.
// No photo: the look is a guess (refs.md).
import { component } from 'sigx';
import { Color } from 'three';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { lathe } from '@elmhood/town-kit';
import { handBuilding } from '../../kit.ts';

const C = {
    white: new Color('#eceae2'),
    roof: new Color('#50695a'),
    floor: new Color('#8b8880'),
    dark: new Color('#5a3b28'),
};

export default component<BuildingDetailProps>((ctx) => {
    const group = handBuilding(ctx, 'The summerhouse by Norra Krongatan', (b) => {
        const fl = b.ground(0, 0) + 0.25, e = fl + 2.3;
        for (const w of b.walls) {
            w.plain(0, w.len, b.low, fl, C.floor);
            w.plain(0, w.len, fl, e, C.white);
            if (w === b.facing(0, 1)) { w.door(w.len / 2, fl, 0.95, 2.05, { colour: C.dark, casing: C.white, casingW: 0.08, glazed: 0.6, crown: false }); continue; }
            w.holes.push([0.2, w.len - 0.2, fl + 0.75, e - 0.2]);
            w.pane(0.2, w.len - 0.2, fl + 0.75, e - 0.2, -0.06, 0.4);
            w.block(w.len / 2 - 0.03, w.len / 2 + 0.03, fl + 0.75, e - 0.2, -0.06, 0.01, C.white);
            w.block(0.2, w.len - 0.2, fl + 1.5, fl + 1.55, -0.06, 0.01, C.white);
        }
        lathe(b.body, b.f, 0, 0, [[3.5, e - 0.12], [3.6, e], [1.6, e + 1.3], [0.5, e + 1.75], [0.12, e + 1.9], [0.16, e + 2.2], [0, e + 2.35]], C.roof, 12);
    });
    return () => <primitive object={group} />;
});
