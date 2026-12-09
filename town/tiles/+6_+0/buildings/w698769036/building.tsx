// Live! Älmhult (OSM w698769036, in Älmhults Handelsplats): a long light panel hall; its north-west
// front has the taller grey entrance block with the yellow Live! letters and glass doors, and a
// canopy along the front. As Street View shows it (June 2024). See refs.md. The generated massing
// stays as the physics collider.
import { component } from 'sigx';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { buildShop } from '../../shop.ts';

export default component<BuildingDetailProps>((ctx) => {
    const shop = buildShop(ctx.props.gen, ctx.props.heightAt, {
        name: 'Live! Älmhult', H: 7, wall: '#e3e4e1', roof: '#9a9da0',
        seams: { every: 3, col: '#cdcfcc' },
        blocks: [{ face: [-1, -1], at: 0.8, w: 14, y1: 9.6, out: 0.6, col: '#7c8186' }],
        doors: [{ face: [-1, -1], at: 0.8, w: 6, h: 2.8 }],
        signs: [{ face: [-1, -1], at: 0.8, w: 11, y0: 4.6, y1: 8.8, text: 'Live!', colour: '#f0c400', out: 0.65 }],
        canopies: [{ face: [-1, -1], from: 2, to: 2, depth: 3.6, y: 3.3, col: '#d6d8d9' }],
        glass: [{ face: [-1, -1], y0: 1.0, y1: 2.6, from: 4, to: 18, mullion: 3 }],
    });
    ctx.onUnmounted(() => shop.dispose());
    return () => <primitive object={shop.group} />;
});
