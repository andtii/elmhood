// Norra Krongatan 8 (OSM w553841387): one of the three four-storey point blocks along the street,
// its walls stepping in and out; the stair door to the street, balconies on the other sides. See refs.md.
import { component } from 'sigx';
import { Color } from 'three';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { flats } from '../../flats.ts';
import { handBuilding } from '../../kit.ts';

const C = {
    wall: new Color('#cdd0c6'),
    plinth: new Color('#77746e'),
    frame: new Color('#f2f0ea'),
    roof: new Color('#46484b'),
    trim: new Color('#cfc9ba'),
    door: new Color('#3d5348'),
    front: new Color('#8a9d8a'),
};

export default component<BuildingDetailProps>((ctx) => {
    const group = handBuilding(ctx, 'Norra Krongatan 8', (b) => {
        const street = b.facing(0, 1), garden = b.facing(0, -1), south = b.facing(1, 0), north = b.facing(-1, 0);
        flats(b, {
            levels: 4, floor: 0.35, eave: 12.2, storey: 2.9, wall: C.wall, plinth: C.plinth, frame: C.frame, roof: C.roof, trim: C.trim,
            stairs: [{ w: street, at: [street.len / 2], door: C.door }],
            balconies: [garden, south, north].map((w) => ({ w, every: 2, from: 0, front: C.front })),
        });
    });
    return () => <primitive object={group} />;
});
