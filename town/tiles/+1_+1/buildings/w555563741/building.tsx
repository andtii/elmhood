// Skolgatan 4B (OSM w555563741): a cream wooden cottage with a red tile roof opposite the library.
// Street front: a glass-less veranda with carved railings round the door, a window either side in
// grey casings, and a gabled attic room over it; two brick chimneys.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color } from 'three';
import { gableRoof } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { CladWall, Site, barRail, chimney, spread, steps } from '../../kit.ts';

const C = {
    boards: new Color('#d9c38f'), trim: new Color('#d3c191'), casing: new Color('#6f7779'), sash: new Color('#f0eee8'), tiles: new Color('#b5573a'),
    brick: new Color('#8e4a38'), stone: new Color('#6f6a64'), white: new Color('#dcdcd6'), door: new Color('#3c4142'),
};
const PL = 0.6, EAVE = 3.5, RIDGE = 6.6;

export default component<BuildingDetailProps>((ctx) => {
    const s = new Site(ctx.props.gen, ctx.props.heightAt);
    const { f, m, low } = s;
    const walls = s.raise();
    const win = { casing: C.casing, casingW: 0.11, sash: C.sash, sashes: 2, transom: 0.66, crown: false };
    for (const w of walls) {
        w.plain(0, w.len, low, PL, C.stone);
        w.timber(0, w.len, PL, EAVE, C.boards);
        for (const a of [0, w.len - 0.14]) w.block(a, a + 0.14, PL, EAVE, 0, 0.04, C.trim);
    }
    const street = walls.find((w) => w.nv > 0.9)!, mid = street.len / 2;
    for (const a of [2.1, street.len - 2.1]) street.window(a, PL + 0.75, 1.15, 1.4, win);
    street.door(mid, PL, 1.1, 2.1, { colour: C.door, casing: C.sash, glazed: 0.4, sash: C.door, crown: false });
    // the veranda
    const D = 1.7, vw = 3.6;
    street.block(mid - vw / 2, mid + vw / 2, low, PL, 0, D, C.stone);
    for (const a of [-vw / 2, -vw / 6, vw / 6, vw / 2 - 0.1]) street.block(mid + a, mid + a + 0.1, PL, EAVE - 0.35, D - 0.12, D - 0.02, C.white);
    street.block(mid - vw / 2 - 0.25, mid + vw / 2 + 0.25, EAVE - 0.35, EAVE - 0.22, 0, D + 0.2, C.casing);
    barRail(street, mid - vw / 2, mid - vw / 6 + 0.05, PL, 0.85, D - 0.07, C.white, 0.1, 1.2);
    barRail(street, mid + vw / 6, mid + vw / 2, PL, 0.85, D - 0.07, C.white, 0.1, 1.2);
    steps(street, mid - 0.6, mid + 0.6, s.groundAt(street, mid, D + 0.8), PL, C.stone, 0.32, 0.17, D);
    for (const w of walls) if (w !== street) for (const a of spread(1, w.len - 1, 4)) w.window(a, PL + 0.75, 1.1, 1.35, win);
    // the roof, and the gabled attic room over the veranda
    const W = (Math.max(...s.ring.map((p) => p[1])) - Math.min(...s.ring.map((p) => p[1]))) / 2;
    const half = street.len / 2;
    gableRoof(m, f, { u0: -half, u1: half, W, eave: EAVE, ridge: RIDGE, over: 0.45, gableOver: [0.4, 0.4], colour: C.tiles, under: C.trim });
    for (const w of walls) if (Math.abs(w.nu) > 0.9) {
        w.gable(0, w.len, EAVE, w.len / 2, RIDGE, C.boards);
        w.window(w.len / 2, EAVE + 0.5, 0.9, 1.1, win);
    }
    const gw = 1.6, apex = EAVE + 2.55, wing = new CladWall(m, f, ...street.uv(mid - gw, 0.05), street.tu, street.tv, street.nu, street.nv, gw * 2);
    s.walls.push(wing);
    wing.timber(0, gw * 2, EAVE - 0.3, EAVE + 0.75, C.boards);
    wing.gable(0, gw * 2, EAVE + 0.75, gw, apex, C.boards);
    wing.window(gw, EAVE + 0.25, 1.0, 1.15, win);
    const [cu, cv] = street.uv(mid, 0);
    const depth = 4.2;
    gableRoof(m, f.sub(cu, cv - depth / 2, Math.PI / 2), { u0: -depth / 2, u1: depth / 2, W: gw, eave: EAVE + 0.8, ridge: apex + 0.1, over: 0.4, gableOver: [0, 0.4], thick: 0.12, colour: C.tiles, under: C.trim });
    chimney(s, -1.2, -0.3, RIDGE - 0.8, RIDGE + 1.1, C.brick, C.stone);
    chimney(s, 1.6, -0.3, RIDGE - 0.8, RIDGE + 1.1, C.brick, C.stone);

    const built = s.finish('Skolgatan 4B');
    ctx.onUnmounted(built.dispose);
    return () => <primitive object={built.group} />;
});
