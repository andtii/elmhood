// The flats between Kvarngatan and the library (OSM w555555393): three storeys of yellow brick
// with grey-green panels beside the windows, white balconies and red tile gable roofs.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color } from 'three';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { Site } from '../../kit.ts';
import { flats } from '../../flats.ts';

export default component<BuildingDetailProps>((ctx) => {
    const s = new Site(ctx.props.gen, ctx.props.heightAt), white = new Color('#ecebe5');
    const glass = { wd: 3.2, glass: 1.6 };
    flats(s, {
        wall: new Color('#d0ac6c'), panel: new Color('#8f9b91'), frame: white, trim: white, tiles: new Color('#a9523a'), floors: 3, plinth: 0.35,
        balconies: { 12: { every: 3, from: 1, ...glass }, 15: { every: 3, from: 1, ...glass } },
        doors: [[4, 5.5], [9, 7], [1, 4.5]],
        roofs: [
            { u0: 9.63, u1: 21.2, v0: -15.39, v1: 11.17, along: 'v', rise: 3.4 },
            { u0: -13.4, u1: 15.36, v0: -2.8, v1: 15.39, along: 'u', rise: 4.2 },
            { u0: -21.2, u1: -13.26, v0: -2.84, v1: 11.4, along: 'v', rise: 2.6 },
            { u0: -13.53, u1: -5.11, v0: -5.25, v1: 4, along: 'v', rise: 2.4 },
        ],
    });
    const built = s.finish('The flats by the library');
    ctx.onUnmounted(built.dispose);
    return () => <primitive object={built.group} />;
});
