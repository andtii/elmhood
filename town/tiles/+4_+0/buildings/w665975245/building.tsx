// Haganässkolan's sports hall (OSM w665975245): a taller white block with a band of high windows.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { buildShop } from '../../shop.ts';

export default component<BuildingDetailProps>((ctx) => {
    const shop = buildShop(ctx.props.gen, ctx.props.heightAt, {
        name: 'Haganässkolan, sports hall', H: 7.5, wall: '#e9e7e1', roof: '#55595c',
        bands: [{ y0: 7.2, y1: 7.6, col: '#5b5f62', out: 0.12 }],
        glass: [{ face: [1, 0], y0: 5.4, y1: 6.8, from: 2, to: 2, mullion: 2.4 }, { face: [-1, 0], y0: 5.4, y1: 6.8, from: 2, to: 2, mullion: 2.4 }],
    });
    ctx.onUnmounted(() => shop.dispose());
    return () => <primitive object={shop.group} />;
});
