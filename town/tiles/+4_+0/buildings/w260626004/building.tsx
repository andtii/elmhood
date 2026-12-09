// Haganässkolan, Källargatan 38A (OSM w260626004): the school's long single-storey wings, white
// render under dark flat roofs, rows of windows and dark entrances. See refs.md. The generated
// massing stays as the physics collider.
import { component } from 'sigx';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { Color } from 'three';
import { buildShop, sides } from '../../shop.ts';

export default component<BuildingDetailProps>((ctx) => {
    const shop = buildShop(ctx.props.gen, ctx.props.heightAt, {
        name: 'Haganässkolan', H: 4.2, wall: '#eceae4', roof: '#55595c', plinth: '#8a8b8a',
        bands: [{ y0: 3.9, y1: 4.3, col: '#5b5f62', out: 0.12 }],
        signs: [{ face: [1, 1], at: 0.5, w: 12, y0: 2.6, y1: 3.6, text: 'Haganässkolan', colour: '#2f3337', out: 0.1 }],
        extra: (k) => {
            // windows along every wall longer than 5 m, a dark door every so often
            const frame = new Color('#3a3f43'), wood = new Color('#5b4636');
            for (const s of sides(k.ring)) {
                if (s.len < 5) continue;
                for (let t = 1.8, i = 0; t < s.len - 2; t += 3.4, i++) {
                    if (i % 7 === 3) { s.block(k.body, t - 0.9, t + 0.9, k.F, k.F + 2.5, 0, 0.08, wood); continue; }
                    s.rect(k.glass, t - 0.9, t + 0.9, k.F + 0.9, k.F + 2.5, 0.03, frame);
                    s.block(k.body, t - 0.95, t + 0.95, k.F + 0.82, k.F + 0.9, 0, 0.12, frame);
                }
            }
        },
    });
    ctx.onUnmounted(() => shop.dispose());
    return () => <primitive object={shop.group} />;
});
