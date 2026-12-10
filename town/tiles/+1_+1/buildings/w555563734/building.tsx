// Wärkstan (OSM w555563734), the workshop building by Danska vägen: grey, flat-roofed, two
// storeys; a roll-up door and the workshop's sign towards the street.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color } from 'three';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { STONE, Site, flatRoof, glaze, shopDoor, spread } from '../../kit.ts';

const C = { wall: new Color('#c3c4c0'), edge: new Color('#4b4f52'), frame: new Color('#e6e6e2'), dark: new Color('#33373a'), gate: new Color('#8d9496') };
const TOP = 6;

export default component<BuildingDetailProps>((ctx) => {
    const s = new Site(ctx.props.gen, ctx.props.heightAt);
    const { f, m, low } = s, walls = s.raise();
    // the side towards Danska vägen: the long one that faces south
    const street = s.wallBy(391, -470.9, walls).w;
    for (const w of walls) {
        w.plain(0, w.len, low, 0.1, STONE);
        w.plain(0, w.len, 0.1, TOP, C.wall);
        if (w.len < 4) continue;
        const gates = w === street ? [5.5, 10] : [];
        for (const a of gates) {
            const y = s.groundAt(w, a);
            w.block(a - 1.75, a + 1.75, y - 0.2, 2.75, 0, 0.05, C.dark);
            for (let k = 0; k < 4; k++) w.block(a - 1.6, a + 1.6, y + ((2.65 - y) * k) / 4 + 0.02, y + ((2.65 - y) * (k + 1)) / 4, 0.05, 0.08, C.gate);
        }
        for (const a of spread(0.6, w.len - 0.6, 2.7)) {
            if (!gates.some((g) => Math.abs(g - a) < 2.8) && !(w === street && Math.abs(a - 15.5) < 2)) glaze(w, a, 0.9, 1.7, 1.4, { frame: C.frame, cols: 2 });
            glaze(w, a, 3.7, 1.7, 1.4, { frame: C.frame, cols: 2 });
        }
    }
    shopDoor(s, street, 15.5, 2.3, C.dark);
    s.signs.on(street, 10.6, 2.95, 4.4, 0.6, 0.04, { text: 'WÄRKSTAN', fg: '#23272a', weight: '700' });
    flatRoof(m, f, s.ring, TOP, 0.12, 0.25, C.edge, C.edge, C.edge);

    const built = s.finish('Wärkstan');
    ctx.onUnmounted(built.dispose);
    return () => <primitive object={built.group} />;
});
