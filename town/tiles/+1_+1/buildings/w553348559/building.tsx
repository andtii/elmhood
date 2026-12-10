// Fenix, the youth house by the library (OSM w553348559): a grey-green wooden house with white
// windows under a steep red tile roof; an iron balcony and fire stair on its east gable.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color } from 'three';
import { gableRoof } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { Site, balcony, chimney, spread, steps } from '../../kit.ts';

const C = {
    boards: new Color('#b3b7aa'), white: new Color('#f0efe9'), tiles: new Color('#8f4834'), stone: new Color('#7d7973'), door: new Color('#4d5a52'),
    brick: new Color('#8e4a38'), iron: new Color('#2a2c2e'),
};
const PL = 0.4, EAVE = 3.7, W = 4.4;

export default component<BuildingDetailProps>((ctx) => {
    const s = new Site(ctx.props.gen, ctx.props.heightAt);
    const { f, m, low } = s;
    const walls = s.raise();
    const win = { casing: C.white, casingW: 0.11, sash: C.white, sashes: 2, transom: 0.6, crown: true };
    for (const w of walls) {
        w.plain(0, w.len, low, PL, C.stone);
        w.timber(0, w.len, PL, EAVE, C.boards);
        for (const a of [0, w.len - 0.14]) w.block(a, a + 0.14, PL, EAVE, 0, 0.04, C.white);
    }
    const vs = s.ring.map((p) => p[1]), vN = Math.min(...vs), vMain = vN + 2 * W, ridge = EAVE + 5.0;
    const north = walls.find((w) => w.nv < -0.9 && w.len > 20)!, south = walls.find((w) => w.nv > 0.9 && w.len > 15)!, east = walls.find((w) => w.nu > 0.9 && w.len > 6)!, west = walls.find((w) => w.nu < -0.9 && w.len > 8)!, porch = walls.find((w) => w.nv > 0.9 && w.len < 10)!;
    for (const a of spread(1, north.len - 1, 3.4)) north.window(a, PL + 0.8, 1.15, 1.45, win);
    spread(1, south.len - 1, 3.3).forEach((a, i) => {
        if (i === 2) {
            south.door(a, PL, 1.1, 2.1, { colour: C.door, casing: C.white, glazed: 0.4, sash: C.white, crown: true });
            steps(south, a - 0.9, a + 0.9, s.groundAt(south, a, 1), PL, C.stone, 0.32, 0.17);
            s.signs.on(south, a, PL + 2.5, 1.4, 0.34, 0.06, { text: 'FENIX', fg: '#ffffff', bg: '#a3402a' });
        } else south.window(a, PL + 0.8, 1.15, 1.45, win);
    });
    for (const a of spread(0.6, porch.len - 0.6, 3)) porch.window(a, PL + 0.8, 1.15, 1.45, win);
    // the gables: the main ridge runs along the house
    const apexE = W;
    east.gable(0, east.len, EAVE, apexE, ridge, C.boards);
    east.block(0, east.len, EAVE - 0.1, EAVE + 0.06, 0, 0.05, C.white);
    east.window(2.2, PL + 0.8, 1.15, 1.45, win);
    east.window(6.6, PL + 0.8, 1.15, 1.45, win);
    east.door(apexE, EAVE + 0.1, 1.0, 2.0, { colour: C.white, casing: C.white, glazed: 0.6, sash: C.white, crown: true });
    balcony(east, apexE, 1.9, EAVE + 0.1, { slab: C.iron, rail: C.iron, bars: true, depth: 1.2 });
    // the fire stair's ladder down from it
    for (const e of [1.0, 1.5]) east.block(apexE + e, apexE + e + 0.05, s.groundAt(east, apexE + 1.2), EAVE + 1.1, 1.1, 1.16, C.iron);
    for (let y = s.groundAt(east, apexE + 1.2) + 0.3; y < EAVE + 0.1; y += 0.3) east.block(apexE + 1.0, apexE + 1.5, y, y + 0.03, 1.1, 1.14, C.iron);
    west.gable(west.len - 2 * W, west.len, EAVE, west.len - W, ridge, C.boards);
    for (const a of spread(1, west.len - 1, 3.4)) west.window(a, PL + 0.8, 1.15, 1.45, win);
    west.window(west.len - W, EAVE + 0.9, 1.1, 1.4, win);
    const u0 = Math.min(...s.ring.map((p) => p[0])), u1 = Math.max(...s.ring.map((p) => p[0]));
    gableRoof(m, f.sub((u0 + u1) / 2, vN + W, 0), { u0: -(u1 - u0) / 2, u1: (u1 - u0) / 2, W, eave: EAVE, ridge, over: 0.45, gableOver: [0.4, 0.4], colour: C.tiles, under: C.white });
    // the little wing towards the yard
    const pw = porch.len / 2, v1 = Math.max(...vs), [pu] = porch.uv(pw);
    porch.gable(0, porch.len, EAVE, pw, EAVE + 3, C.boards);
    const back = vN + W;
    gableRoof(m, f.sub(pu, (back + v1) / 2, Math.PI / 2), { u0: -(v1 - back) / 2, u1: (v1 - back) / 2, W: pw, eave: EAVE, ridge: EAVE + 3, over: 0.4, gableOver: [0, 0.4], colour: C.tiles, under: C.white });
    chimney(s, 3, vMain - W - 0.6, ridge - 0.9, ridge + 0.9, C.brick, C.stone);

    const built = s.finish('Fenix');
    ctx.onUnmounted(built.dispose);
    return () => <primitive object={built.group} />;
});
