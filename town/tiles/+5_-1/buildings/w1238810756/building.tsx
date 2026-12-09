// Lidl, Handelsvägen 22 (OSM w1238810756): light grey panel walls with the blue band at the top,
// the Lidl logo and a glazed entrance towards the parking. See refs.md. The generated massing stays
// as the physics collider.
import { component } from 'sigx';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { buildShop } from '../../shop.ts';

export default component<BuildingDetailProps>((ctx) => {
    const shop = buildShop(ctx.props.gen, ctx.props.heightAt, {
        name: 'Lidl Älmhult', H: 7, wall: '#e8eaeb', roof: '#9a9ea1',
        seams: { every: 3, col: '#d2d5d8' },
        bands: [{ y0: 6.1, y1: 7.05, col: '#0050aa', out: 0.08 }],
        glass: [{ face: [1, 0], y0: 0.3, y1: 3.2, from: 3, to: 40 }],
        doors: [{ face: [1, 0], at: 0.2, w: 6, h: 2.8, canopy: 3 }],
        extra: (k) => {
            // the logo: blue square, yellow disc with a red rim, LIDL in blue
            const s = k.face([1, 0]), t = k.tAt(s, 0.5);
            k.signs.add(s, t - 2.4, t + 2.4, k.F + 3.6, k.F + 8.4, 0.14, (c, w, h) => {
                c.fillStyle = '#0050aa'; c.fillRect(0, 0, w, h);
                c.beginPath(); c.arc(w / 2, h / 2, w * 0.42, 0, Math.PI * 2); c.fillStyle = '#e60a14'; c.fill();
                c.beginPath(); c.arc(w / 2, h / 2, w * 0.38, 0, Math.PI * 2); c.fillStyle = '#fff000'; c.fill();
                c.fillStyle = '#0050aa'; c.font = `900 ${h * 0.24}px Helvetica, Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
                c.fillText('LIDL', w / 2, h * 0.52);
            }, 0.3);
        },
    });
    ctx.onUnmounted(() => shop.dispose());
    return () => <primitive object={shop.group} />;
});
