// The goods shed, "Godsmagasinet" (OSM w438027514): the railway's old wooden freight shed by the
// foot of the footbridge. Long and low, dark red lying boards on a raised floor over a dark
// crawl space, white-cased windows and ochre freight doors in turn, under a wide, sand-coloured
// roof whose eaves reach far out on struts. See refs.md.
import { component } from 'sigx';
import { Color, Mesh } from 'three';
import { LocalFrame, MeshBuilder, beamBetween, createBuildingMaterial, frameBox, gableRoof, wallMaker, type GableRoofOptions, type GenBuilding, type Wall, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';

const C = {
    red: new Color('#6b2a22'),
    dark: new Color('#2b2320'),
    cream: new Color('#d8ccab'),
    sash: new Color('#e9e4d6'),
    ochre: new Color('#a97c36'),
    roof: new Color('#cda968'),
    under: new Color('#4a2320'),
};

// Frame: u runs south, v west (Västergatan).
const U = 28.3, V = 6.5, LOW = -2, FLOOR = 0.65, EAVE = 4.2, OVER = 2.1;
const ROOF: GableRoofOptions = { u0: -U, u1: U, W: V, eave: EAVE + 0.25, ridge: EAVE + 2.45, over: OVER, gableOver: [1.2, 1.2], thick: 0.16, colour: C.roof, under: C.under, fascia: C.red };
const win: WindowOptions = { casing: C.cream, casingW: 0.2, sash: C.sash, sashes: 2, transom: 0.66, crown: true, recess: 0.06 };

export function collider(gen: GenBuilding) {
    const m = new MeshBuilder(), f = LocalFrame.of(gen);
    frameBox(m, f, -U, U, -V, V, LOW, EAVE, C.red);
    gableRoof(m, f, ROOF);
    return m.trimesh();
}

export default component<BuildingDetailProps>((ctx) => {
    const f = LocalFrame.of(ctx.props.gen), body = new MeshBuilder();
    const { walls, wall } = wallMaker(body, f);
    const west = wall(-U, V, 0, 1, 2 * U), east = wall(U, -V, 0, -1, 2 * U);
    const north = wall(-U, -V, -1, 0, 2 * V), south = wall(U, V, 1, 0, 2 * V);
    const k = (ROOF.ridge - ROOF.eave) / V;
    for (const w of walls) {
        w.panels(0, w.len, FLOOR, EAVE, C.red, 6, 0.17);
        w.plain(0, w.len, LOW, FLOOR - 0.25, C.dark);
        w.block(0, w.len, FLOOR - 0.25, FLOOR, -0.1, 0.05, C.dark);
    }
    // the gables above the eave, lying boards too
    for (const w of [north, south]) {
        const c = w.len / 2, d = (y: number) => Math.max(0, (y - ROOF.eave + 0.16) / k), g0 = EAVE + 0.45, g1 = g0 + 0.8;
        w.plainGable(EAVE, [[d(EAVE), EAVE], [c, ROOF.eave - 0.16 + c * k], [w.len - d(EAVE), EAVE]], C.red);
        for (let y = EAVE + 0.34; y < ROOF.ridge + 0.14; y += 0.34) {
            // (the boards' joints, not over the window)
            const a = d(y), over = y > g0 && y - 0.03 < g1;
            for (const [p, q] of over ? [[a, c - 0.4], [c + 0.4, w.len - a]] : [[a, w.len - a]]) if (q! - p! > 0.05) w.block(p!, q!, y - 0.03, y, 0, 0.012, C.dark);
        }
        for (const a of [w.len / 2 - 2.2, w.len / 2 + 2.2]) w.window(a, FLOOR + 1.0, 1.15, 1.75, win);
        w.window(c, g0, 0.8, 0.8, { ...win, transom: null });
        for (const a of [0.12, w.len - 0.12]) w.block(a - 0.12, a + 0.12, FLOOR, EAVE, 0, 0.04, C.dark);
    }
    // the long sides: windows and freight doors in turn
    const long = (w: Wall) => {
        const n = 16, bay = w.len / n;
        for (let i = 0; i < n; i++) {
            const a = (i + 0.5) * bay;
            if (i % 2) {
                w.block(a - 1.1, a + 1.1, FLOOR, FLOOR + 2.55, 0, 0.05, C.ochre);
                for (const x of [-1.12, -0.04, 1.04]) w.block(a + x, a + x + 0.08, FLOOR, FLOOR + 2.55, 0, 0.07, C.dark);
                w.block(a - 1.4, a + 1.4, FLOOR + 2.55, FLOOR + 2.68, 0, 0.1, C.dark);
            } else w.window(a, FLOOR + 1.05, 1.05, 1.7, win);
        }
        // struts under the eave
        const p = (a: number, y: number, o: number) => w.at(a, y, o);
        for (let i = 0; i <= n; i += 1) {
            const a = Math.min(w.len - 0.1, Math.max(0.1, i * bay));
            w.block(a - 0.07, a + 0.07, FLOOR, EAVE + 0.1, 0, 0.1, C.dark);
            const q0 = p(a, 0, 0.05), q1 = p(a, 0, OVER - 0.2);
            beamBetween(body, [q0[0], q0[2]], [q1[0], q1[2]], f.base + EAVE - 1.5, f.base + EAVE - 0.85, 0.12, 0.12, C.under);
        }
    };
    long(west);
    long(east);
    gableRoof(body, f, ROOF);

    for (const w of walls) w.done();
    const geo = body.geometry(), mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Godsmagasinet';
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={mesh} />;
});
