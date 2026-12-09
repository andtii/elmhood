// Handelsvägen 6 (OSM w508261735), part of Älmhults Handelsplats: the same red boards and gabled
// fronts as its neighbour, with shop windows under a canopy. See refs.md. The generated massing
// stays as the physics collider.
import { component } from 'sigx';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { buildShop } from '../../shop.ts';

export default component<BuildingDetailProps>((ctx) => {
    const shop = buildShop(ctx.props.gen, ctx.props.heightAt, {
        name: 'Handelsvägen 6', H: 6, wall: '#a3352b', roof: '#55595d',
        seams: { every: 0.6, col: '#8f2d24' },
        gables: { n: 4, rise: 3, col: '#4d5155', gable: '#f1f1ee', axis: 'len' },
        glass: [{ face: [1, 1], y0: 0.3, y1: 2.9, from: 2, to: 2, mullion: 2.2 }],
        canopies: [{ face: [1, 1], depth: 3, y: 3.3, col: '#ececea' }],
    });
    ctx.onUnmounted(() => shop.dispose());
    return () => <primitive object={shop.group} />;
});
