// The yellow house at the corner of Skolgatan and Danska vägen (OSM w555563737): two storeys of
// yellow render with white corners, a hipped-looking red tile roof with two broad brick chimneys,
// five windows a floor towards Skolgatan and a porch with a little roof in the middle; a lower
// wing at the back. See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color } from 'three';
import { gableRoof } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { type CladWall, Site, chimney, clipU, downpipe, glaze, spread, steps, wound } from '../../kit.ts';

const C = {
    wall: new Color('#e6d492'), white: new Color('#f0eee6'), tiles: new Color('#a4553c'), brick: new Color('#95503d'), stone: new Color('#77736c'),
    pipe: new Color('#d8d3c4'), door: new Color('#4c3a2c'), sill: new Color('#c9c3b2'),
};
const PL = 0.7, F = 2.85, EAVE = PL + 2 * F, RIDGE = EAVE + 4.1, U_WING = -5.64;

export default component<BuildingDetailProps>((ctx) => {
    const s = new Site(ctx.props.gen, ctx.props.heightAt);
    const { f, m, low } = s;
    const main = s.raise(wound(clipU(s.ring, U_WING, 99)));
    const win = (w: CladWall, a: number, y: number, wd = 1.2, h = 1.4) => {
        for (const e of [a - wd / 2 - 0.1, a + wd / 2]) w.block(e, e + 0.1, y, y + h + 0.1, 0, 0.02, C.white);
        w.block(a - wd / 2, a + wd / 2, y + h, y + h + 0.1, 0, 0.02, C.white);
        glaze(w, a, y, wd, h, { frame: C.white, cols: wd > 1.5 ? 4 : 2, sill: C.sill, depth: 0.08 });
    };
    const render = (walls: CladWall[], eave: number) => {
        for (const w of walls) {
            w.plain(0, w.len, low, PL, C.stone);
            w.plain(0, w.len, PL, eave, C.wall);
            for (const a of [0, w.len - 0.3]) w.block(a, a + 0.3, PL, eave, 0, 0.04, C.white);
            w.block(0, w.len, eave - 0.25, eave, 0, 0.08, C.white);
        }
    };
    render(main, EAVE);
    const street = main.find((w) => w.nv > 0.9)!, yard = main.find((w) => w.nv < -0.9)!, south = main.find((w) => w.nu > 0.9)!, north = main.find((w) => w.nu < -0.9)!;
    const mid = street.len / 2;
    spread(0.6, street.len - 0.6, 2.95).forEach((a, i) => {
        win(street, a, PL + F + 0.75);
        if (i !== 2) win(street, a, PL + 0.8, 1.7, 1.35);
    });
    // the porch
    street.door(mid, PL - 0.05, 1.1, 2.1, { colour: C.door, casing: C.white, glazed: 0.35, sash: C.white });
    street.block(mid - 1.2, mid + 1.2, PL + 2.35, PL + 2.5, 0, 1.4, C.tiles);
    for (const e of [-1.1, 1.0]) street.block(mid + e, mid + e + 0.1, PL - 0.1, PL + 2.35, 1.2, 1.3, C.white);
    street.block(mid - 1.2, mid + 1.2, low, PL - 0.06, 0, 1.4, C.stone);
    steps(street, mid - 0.7, mid + 0.7, s.groundAt(street, mid, 2.2), PL - 0.06, C.stone, 0.3, 0.17, 1.4);
    for (const a of [2.6, south.len / 2, south.len - 2.6]) win(south, a, PL + 0.8);
    win(south, south.len / 2, PL + F + 0.75, 1.9);
    for (const a of spread(1, yard.len - 1, 3.4)) { win(yard, a, PL + 0.8); win(yard, a, PL + F + 0.75); }
    for (const a of spread(1, north.len - 1, 4)) win(north, a, PL + F + 0.75);
    for (const w of [south, north]) { w.tri([0, EAVE], [w.len, EAVE], [w.len / 2, RIDGE], C.wall); }
    south.rect(south.len / 2 - 0.65, south.len / 2 + 0.65, EAVE + 0.95, EAVE + 2.15, 0.03, C.white);
    south.pane(south.len / 2 - 0.5, south.len / 2 + 0.5, EAVE + 1.05, EAVE + 2.05, 0.04, 0.4);
    south.rect(south.len / 2 - 0.03, south.len / 2 + 0.03, EAVE + 1.05, EAVE + 2.05, 0.05, C.white);
    const uE = 10.35, half = (uE - U_WING) / 2, W = 6.69;
    gableRoof(m, f.sub((uE + U_WING) / 2, 0, 0), { u0: -half, u1: half, W, eave: EAVE, ridge: RIDGE, over: 0.5, gableOver: [0.35, 0.35], colour: C.tiles, under: C.white });
    chimney(s, -1.5, 0, RIDGE - 0.6, RIDGE + 1.2, C.brick, C.stone, 0.75, 0.4);
    chimney(s, 4.5, 0, RIDGE - 0.6, RIDGE + 1.2, C.brick, C.stone, 0.6, 0.4);
    for (const a of [0.45, street.len - 0.45]) downpipe(street, a, 0, EAVE, C.pipe);

    // the lower wing
    const wing = s.raise(wound(clipU(s.ring, -99, U_WING)));
    const low2 = 4.6;
    for (const w of wing) {
        if (w.nu > 0.9) continue;
        w.plain(0, w.len, low, PL, C.stone);
        w.plain(0, w.len, PL, low2, C.wall);
        for (const a of spread(0.6, w.len - 0.6, 2.8)) win(w, a, PL + 0.9, 1.1, 1.2);
        if (w.nu < -0.9) w.tri([0, low2], [w.len, low2], [w.len / 2, low2 + 1.6], C.wall);
    }
    const vs = wing.map((w) => w.ov), v0 = Math.min(...vs), v1 = Math.max(...vs);
    gableRoof(m, f.sub((-10.34 + U_WING) / 2, (v0 + v1) / 2, 0), { u0: -2.35, u1: 2.35, W: (v1 - v0) / 2, eave: low2, ridge: low2 + 1.6, over: 0.35, gableOver: [0.3, 0], colour: C.tiles, under: C.white });

    const built = s.finish('The yellow house, Danska vägen');
    ctx.onUnmounted(built.dispose);
    return () => <primitive object={built.group} />;
});
