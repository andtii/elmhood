// Eriksgatan 10 (OSM w1396556742): a single-storey outbuilding in the garden behind the tall board
// fence on Eriksgatan. From the street only its roof shows: red pantiles on a low gable roof, the
// ridge parallel to the street, over dark-stained boards. Doors and windows facing the yard are
// guessed. See refs.md.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, gableRoof, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { TileWall } from '../../wall.ts';

const C = {
    wood: new Color('#3f3833'),
    batten: new Color('#332d29'),
    trim: new Color('#e9e5dc'),
    tile: new Color('#a4513a'),
    plinth: new Color('#8a8781'),
    glass: new Color('#2f3940'),
    door: new Color('#4a3f37'),
};

// frame: u runs south along Eriksgatan, v west (v = VW faces the street)
const UN = -7.24, US = 7.24, VW = 3.6;
const EAVE = 2.6, PITCH = 0.42, T = 0.15;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const z0 = Math.max(ground(UN, VW), ground(US, VW), ground(UN, -VW), ground(US, -VW)) + 0.1;
    const low = Math.min(ground(UN, VW), ground(US, VW), ground(UN, -VW), ground(US, -VW)) - 0.2;
    const y = (h: number) => z0 + h;
    const eave = y(EAVE), ridge = eave + VW * PITCH, top = eave - T;

    const walls: TileWall[] = [];
    const wall = (ou: number, ov: number, nu: number, nv: number, len: number) => {
        const w = new TileWall(body, f, ou, ov, nv, -nu, nu, nv, len);
        walls.push(w);
        return w;
    };
    const street = wall(UN, VW, 0, 1, US - UN);       // a = 0 at the north end
    const yard = wall(US, -VW, 0, -1, US - UN);       // a = 0 at the south end
    const north = wall(UN, -VW, -1, 0, 2 * VW);
    const south = wall(US, VW, 1, 0, 2 * VW);
    for (const w of walls) { w.plain(0, w.len, y(0), top, C.wood); w.plain(0, w.len, low, y(0), C.plinth); }
    for (const w of [north, south]) body.tri(w.at(0, top), w.at(w.len, top), w.at(w.len / 2, ridge - T), C.wood, w.n);

    const win: WindowOptions = { casing: C.trim, sash: C.trim, casingW: 0.07, transom: null, sashes: 2, crown: false, recess: 0.08 };
    // the yard side: a pair of doors, a single door and windows; small windows on the gables
    yard.door(3.2, y(0.02), 1.8, 2.1, { colour: C.door, casing: C.trim, glazed: 0, sash: C.trim, crown: false });
    yard.door(7.6, y(0.02), 0.9, 2.0, { colour: C.door, casing: C.trim, glazed: 0.5, sash: C.trim, crown: false });
    for (const a of [5.4, 10.0, 12.4]) yard.window(a, y(1.0), 1.0, 0.9, win);
    for (const a of [4.0, 10.4]) street.window(a, y(1.2), 0.8, 0.6, { ...win, sashes: 1 });
    for (const w of [north, south]) w.window(w.len / 2, y(1.0), 0.9, 0.9, win);

    // board-and-batten: a batten every 0.4 m, split round the openings
    for (const w of walls) {
        const holes = w.holes.map((h) => [h[0] - 0.1, h[1] + 0.1, h[2] - 0.1, h[3] + 0.1]);
        const isGable = w === north || w === south;
        for (let a = 0.2; a < w.len - 0.1; a += 0.4) {
            const yt = isGable ? ridge - T - (Math.abs(a - w.len / 2) / (w.len / 2)) * (ridge - top - T) - 0.05 : top;
            const cut = holes.filter((h) => a > h[0] && a < h[1]).sort((p, q) => p[2] - q[2]);
            let yy = y(0);
            for (const h of cut) { if (h[2] > yy) w.block(a - 0.03, a + 0.03, yy, h[2], 0, 0.025, C.batten); yy = Math.max(yy, h[3]); }
            if (yt > yy) w.block(a - 0.03, a + 0.03, yy, yt, 0, 0.025, C.batten);
        }
    }

    gableRoof(body, f.sub(0, 0, 0), { u0: UN, u1: US, W: VW, eave, ridge, over: 0.4, gableOver: [0.3, 0.3], thick: T, colour: C.tile, under: C.wood, fascia: C.wood });
    // pantile courses: ridges running down the slopes
    for (const s of [-1, 1]) {
        for (let u = UN - 0.2; u < US + 0.25; u += 0.3) {
            const P = (v: number, yy: number) => f.P(u, v, yy);
            const v0 = s * (VW + 0.4), ye = eave - 0.4 * PITCH + 0.01, yr = ridge + 0.01;
            body.quad(P(v0, ye), P(0, yr), P(0, yr + 0.03), P(v0, ye + 0.03), C.tile.clone().multiplyScalar(0.85));
        }
    }

    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Eriksgatan 10 outbuilding';
    const group = new Group();
    group.add(mesh);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={group} />;
});
