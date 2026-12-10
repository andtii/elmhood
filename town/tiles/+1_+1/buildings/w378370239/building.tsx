// Göinge Bil (OSM w378370239), the car dealer by Danska vägen: a low flat-roofed building in pale
// panels under a dark edge. The showroom looks at Danska vägen through tall glass (the ground there
// is two metres lower than on the yard side); behind it workshop doors, the car wash, and the
// shop's door to the yard. See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color } from 'three';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { type CladWall, Site, flatRoof, glaze, shopDoor, spread } from '../../kit.ts';

const C = {
    panel: new Color('#d3d6d7'), band: new Color('#3b4045'), frame: new Color('#2e3236'), gate: new Color('#b9bec0'), plinth: new Color('#85837d'),
    roof: new Color('#4c4f52'),
};
const TOP = 3.9;

export default component<BuildingDetailProps>((ctx) => {
    const s = new Site(ctx.props.gen, ctx.props.heightAt);
    const { m, f, low } = s;
    const walls = s.raise();
    const at = (x: number, z: number) => s.wallBy(x, z, walls);
    const roadside = at(409.4, -448.1).w, west = at(402.6, -431.8).w, hertz = at(421.94, -426.63), shop = at(446.16, -404.15), wash = at(436.53, -455.1), tanka = at(419.39, -459.22);
    for (const w of walls) {
        w.plain(0, w.len, low, low + 0.75, C.plinth);
        w.panels(0, w.len, low + 0.75, TOP, C.panel, 1.2, 0.9);
        w.block(0, w.len, TOP - 0.75, TOP, 0, 0.1, C.band);
    }
    /** showroom glass on wall w between a0 and a1, from the ground up to `top` */
    const glass = (w: CladWall, a0: number, a1: number, top: number, skip: number[] = []) => {
        for (const a of spread(a0, a1, 2.6)) {
            if (skip.some((q) => Math.abs(q - a) < 2)) continue;
            const y = s.groundAt(w, a) + 0.3;
            glaze(w, a, y, (a1 - a0) / Math.round((a1 - a0) / 2.6) - 0.16, top - y, { frame: C.frame, rows: top - y > 2.6 ? 2 : 1, depth: 0.1 });
        }
    };
    /** a workshop's roll-up door */
    const gate = (w: CladWall, a: number, wd = 3.4, h = 3) => {
        const y = s.groundAt(w, a);
        w.block(a - wd / 2 - 0.12, a + wd / 2 + 0.12, y - 0.3, y + h + 0.12, 0, 0.05, C.frame);
        for (let k = 0; k < 5; k++) w.block(a - wd / 2, a + wd / 2, y + (h * k) / 5 + 0.02, y + (h * (k + 1)) / 5, 0.05, 0.08, C.gate);
        for (let k = 0; k < 3; k++) w.pane(a - wd / 2 + 0.2 + (k * wd) / 3, a - wd / 2 + ((k + 1) * wd) / 3 - 0.2, y + h * 0.62, y + h * 0.78, 0.09, 0.2);
    };
    // towards Danska vägen
    const main = roadside.len / 2;
    glass(roadside, 0.6, roadside.len - 0.6, 1.9, [main]);
    shopDoor(s, roadside, main, 1.9, C.frame, { wd: 1.9, double: true });
    s.signs.on(roadside, roadside.len * 0.25, TOP - 0.64, 4.2, 0.52, 0.12, { text: 'GÖINGE BIL', fg: '#ffffff', weight: '700' });
    s.signs.on(roadside, roadside.len * 0.66, 2.2, 2.6, 0.6, 0.04, { text: 'VOLVO', fg: '#16181b', weight: '700' });
    s.signs.on(roadside, roadside.len * 0.9, 2.25, 2.2, 0.5, 0.04, { text: 'RENAULT', fg: '#16181b', weight: '700' });
    glass(west, 0.6, west.len * 0.55, 1.9);
    s.signs.on(west, west.len * 0.28, TOP - 0.64, 4.2, 0.52, 0.12, { text: 'GÖINGE BIL', fg: '#ffffff', weight: '700' });
    for (const a of [west.len * 0.68, west.len * 0.88]) gate(west, a);
    // the yard: Hertz, the shop, workshops
    shopDoor(s, hertz.w, hertz.a, 2.5, C.frame);
    s.signs.on(hertz.w, hertz.a + 1.8, 2.5, 2, 0.5, 0.04, { text: 'Hertz', fg: '#1a1a1a', bg: '#f3cf1d', weight: '700' });
    for (const a of spread(6, hertz.w.len - 1, 5.2)) gate(hertz.w, a);
    shopDoor(s, shop.w, shop.a, 2.5, C.frame, { wd: 1.7, double: true });
    glass(shop.w, 1, shop.w.len - 1, 2.6, [shop.a]);
    s.signs.on(shop.w, shop.a, TOP - 0.64, 4.2, 0.52, 0.12, { text: 'GÖINGE BIL', fg: '#ffffff', weight: '700' });
    // the car wash and the filling station's corner
    gate(wash.w, wash.a, 3.4, 3);
    s.signs.on(wash.w, wash.a - 4.2, 1.3, 2.4, 0.5, 0.04, { text: 'Biltvätt', fg: '#ffffff', bg: '#17356b' });
    for (const a of spread(1, wash.a - 6, 4.5)) glaze(wash.w, a, 1.1, 2.2, 1, { frame: C.frame, cols: 2 });
    shopDoor(s, tanka.w, Math.min(tanka.a, tanka.w.len - 1), 0.3, C.frame);
    s.signs.on(tanka.w, 5, 1.7, 4, 0.6, 0.04, { text: 'Tanka & Tvätta', fg: '#ffffff', bg: '#1f6a3d' });
    for (const w of walls) if (![roadside, west, hertz.w, shop.w, wash.w, tanka.w].includes(w) && w.len > 9) for (const a of spread(1, w.len - 1, 4)) glaze(w, a, 1.1, 2.2, 1.2, { frame: C.frame, cols: 2 });
    flatRoof(m, f, s.ring, TOP - 0.1, 0.12, 0.2, C.roof, C.band, C.band);

    const built = s.finish('Göinge Bil');
    ctx.onUnmounted(built.dispose);
    return () => <primitive object={built.group} />;
});
