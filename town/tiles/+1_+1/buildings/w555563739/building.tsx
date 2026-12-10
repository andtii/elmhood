// Design Bygg & Bo (OSM w555563739): a low yellow house in two wings with orange tile roofs, by
// the car park off Danska vägen. See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color } from 'three';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { STONE, Site, flatRoof, glaze, hipRoof, shopDoor, spread } from '../../kit.ts';

const C = { wall: new Color('#e2cd88'), white: new Color('#efede5'), frame: new Color('#4a4038'), tiles: new Color('#c06a3f'), dark: new Color('#6b6259') };
const EAVE = 2.9;

export default component<BuildingDetailProps>((ctx) => {
    const s = new Site(ctx.props.gen, ctx.props.heightAt);
    const { f, m, low } = s, walls = s.raise();
    const door = s.wallBy(364.41, -474.7, walls);
    for (const w of walls) {
        w.plain(0, w.len, low, 0.2, STONE);
        w.plain(0, w.len, 0.2, EAVE, C.wall);
        const here = w === door.w ? door.a : -9;
        for (const a of spread(0.4, w.len - 0.4, 2.5)) if (Math.abs(a - here) > 1.5) glaze(w, a, 0.75, 1.5, 1.5, { frame: C.white, cols: 2, sill: C.white });
    }
    shopDoor(s, door.w, door.a, 2.3, C.frame);
    s.signs.on(door.w, 4.6, 2.3, 3.6, 0.34, 0.04, { text: 'Design Bygg & Bo', fg: '#4a3328', weight: '600' });
    flatRoof(m, f, s.ring, EAVE, 0.4, 0.14, C.dark, C.white, C.white);
    const o = { eave: EAVE + 0.1, ridge: EAVE + 2.1, over: 0.45, colour: C.tiles, under: C.white };
    hipRoof(m, f.sub(-3.14, -0.05, -1.19), { u0: -5.05, u1: 5.05, W: 4.34, ...o });
    hipRoof(m, f.sub(3.9, -2.2, 0), { u0: -5.1, u1: 5.1, W: 4.0, ...o });

    const built = s.finish('Design Bygg & Bo');
    ctx.onUnmounted(built.dispose);
    return () => <primitive object={built.group} />;
});
