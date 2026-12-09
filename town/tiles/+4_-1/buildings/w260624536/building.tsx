// Friskis&Svettis Älmhult, Östra Esplanaden 20 (OSM w260624536): a dark grey sheet-metal box with
// the red and white sign and the entrance towards Handelsvägen. See refs.md. The generated massing
// stays as the physics collider.
import { component } from 'sigx';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { buildShop } from '../../shop.ts';

export default component<BuildingDetailProps>((ctx) => {
    const shop = buildShop(ctx.props.gen, ctx.props.heightAt, {
        name: 'Friskis&Svettis Älmhult', H: 7.5, wall: '#4b5055', roof: '#7c8083',
        seams: { every: 0.45, col: '#41454a', horizontal: true },
        glass: [{ face: [0, 1], y0: 0.3, y1: 3.0, from: 4, to: 24 }],
        doors: [{ face: [0, 1], at: 0.3, w: 3.6, h: 2.6, canopy: 2 }],
        signs: [{ face: [0, 1], at: 0.3, w: 14, y0: 4.6, y1: 6.6, text: 'Friskis&Svettis', colour: '#e30613', bg: '#ffffff' }],
    });
    ctx.onUnmounted(() => shop.dispose());
    return () => <primitive object={shop.group} />;
});
