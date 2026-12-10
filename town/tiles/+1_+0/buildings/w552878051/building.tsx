// Prinsgatan 6 (OSM w552878051): a three-storey block of flats in yellow brick under a red tiled
// roof; stairs from Prinsgatan, balconies to the garden. See refs.md.
import { component } from 'sigx';
import { Color } from 'three';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { flats } from '../../flats.ts';
import { handBuilding } from '../../kit.ts';

const C = {
    wall: new Color('#c9a45c'),
    plinth: new Color('#7c7871'),
    frame: new Color('#e6e2d8'),
    roof: new Color('#8c4532'),
    trim: new Color('#d8cfb4'),
    door: new Color('#5b3a24'),
    front: new Color('#6f8573'),
};

export default component<BuildingDetailProps>((ctx) => {
    const group = handBuilding(ctx, 'Prinsgatan 6', (b) => {
        const street = b.facing(0, 1), garden = b.facing(0, -1), L = street.len;
        flats(b, {
            levels: 3, floor: 0.35, eave: 9.3, brick: true, wall: C.wall, plinth: C.plinth, frame: C.frame, roof: C.roof, trim: C.trim,
            pitch: 0.48, chimneys: [-6, 5],
            stairs: [{ w: street, at: [L * 0.27, L * 0.73], door: C.door }],
            balconies: [{ w: garden, every: 2, from: 1, front: C.front }],
        });
    });
    return () => <primitive object={group} />;
});
