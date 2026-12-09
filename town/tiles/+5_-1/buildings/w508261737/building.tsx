// Sibylla, Handelsvägen 24 (OSM w508261737): a small dark grill restaurant with big windows and
// the red Sibylla signs. See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { buildShop } from '../../shop.ts';

export default component<BuildingDetailProps>((ctx) => {
    const shop = buildShop(ctx.props.gen, ctx.props.heightAt, {
        name: 'Sibylla Älmhult', H: 4.3, wall: '#3e4347', roof: '#6d7174',
        glass: [{ face: [0, -1], y0: 0.3, y1: 2.9, from: 1.5, to: 1.5, mullion: 1.6 }, { face: [1, 0], y0: 0.3, y1: 2.9, from: 1, to: 1 }],
        doors: [{ face: [0, -1], at: 0.75, w: 2, h: 2.4, canopy: 1.5 }],
        bands: [{ y0: 3.3, y1: 4.35, col: '#c8102e', out: 0.12 }],
        signs: [
            { face: [0, -1], at: 0.4, w: 9, y0: 3.35, y1: 4.3, text: 'Sibylla', colour: '#ffffff', out: 0.2, font: 'Georgia, serif' },
            { face: [0, 1], at: 0.5, w: 9, y0: 3.35, y1: 4.3, text: 'Sibylla', colour: '#ffffff', out: 0.2, font: 'Georgia, serif' },
        ],
    });
    ctx.onUnmounted(() => shop.dispose());
    return () => <primitive object={shop.group} />;
});
