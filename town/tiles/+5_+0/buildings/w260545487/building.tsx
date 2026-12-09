// Willys Älmhult, Handelsvägen 18 (OSM w260545487): red ribbed sheet metal under a row of low
// pitched roofs whose gables face Källargatan, and the white WILLYS sign over the entrance.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { buildShop } from '../../shop.ts';

export default component<BuildingDetailProps>((ctx) => {
    const shop = buildShop(ctx.props.gen, ctx.props.heightAt, {
        name: 'Willys Älmhult', H: 6.5, wall: '#9b2b24', roof: '#6f2a25',
        seams: { every: 0.9, col: '#86241e' },
        gables: { n: 6, rise: 2.4, col: '#7a2c26', gable: '#9b2b24', axis: 'len' },
        bands: [{ face: [-1, -1], y0: 0, y1: 0.9, col: '#c9c9c6', out: 0.1 }],
        doors: [{ face: [-1, -1], at: 0.22, w: 7, h: 2.8, canopy: 2.4 }],
        glass: [],
        signs: [
            { face: [-1, -1], at: 0.2, w: 15, y0: 5.2, y1: 8.6, text: 'WILLYS', colour: '#d71920', bg: '#ffffff', weight: 900 },
            { face: [-1, -1], at: 0.62, w: 9, y0: 5.6, y1: 8.4, text: '', colour: '#000', bg: '#f4f4f2' },
        ],
    });
    ctx.onUnmounted(() => shop.dispose());
    return () => <primitive object={shop.group} />;
});
