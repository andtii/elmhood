// The kiosk pavilion on the square by Norra Torggatan (OSM w1408876889): the twin of the Hannas
// Nail pavilion on S:a Torggatan.
//   - Grey standing boards in a white frame of posts and a mid rail.
//   - A door and a maroon-framed kiosk window on the east side, a small window and vents on the
//     north side.
//   - The same deep white eave with two low black pyramid roofs and vent stacks (`pavilionRoof`).
//   - A blank white sign board stands on the eave over the north-east corner.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { footprintUV, pavilionRoof, ringWalls, windowWithSill } from '../../kit.ts';

const C = {
    boards: new Color('#80878d'),
    white: new Color('#efefea'),
    maroon: new Color('#6a2a26'),
    roof: new Color('#2b2c2e'),
    plinth: new Color('#85827c'),
    vent: new Color('#5c6166'),
};

// frame: u runs east, v south; Norra Torggatan is the north side (v = VN)
const VN = -4.97, EAVE = 3.0;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const z0 = ground(0, VN - 1.5) + 0.05, y = (h: number) => z0 + h;
    const ring = footprintUV(g as never);
    const low = Math.min(...ring.map(([u, v]) => ground(u, v))) - 0.3;
    const walls = ringWalls(body, f, ring);
    const e = y(EAVE);
    const win: WindowOptions = { casing: C.maroon, sash: C.maroon, casingW: 0.08, transom: null, sashes: 2, crown: false, recess: 0.1 };
    for (const w of walls) {
        w.plain(0, w.len, low, y(0.3), C.plinth);
        w.boards(0, w.len, y(0.3), e, C.boards, 0.3);
        // the white frame: a sole, a mid rail, a head and posts about every 1.8 m
        w.block(0, w.len, y(0.3), y(0.42), 0, 0.05, C.white);
        w.block(0, w.len, y(1.05), y(1.15), 0, 0.05, C.white);
        w.block(0, w.len, e - 0.15, e, 0, 0.05, C.white);
        const n = Math.max(1, Math.round(w.len / 1.8));
        for (let i = 0; i <= n; i++) { const a = Math.min(w.len - 0.1, Math.max(0, (i * w.len) / n - 0.05)); w.block(a, a + 0.1, y(0.3), e, 0, 0.05, C.white); }
    }
    // the outermost wall facing each way (the L's notch has a second east and south wall)
    const side = (nu: number, nv: number) => walls.filter((w) => Math.abs(w.nu - nu) < 0.15 && Math.abs(w.nv - nv) < 0.15)
        .reduce((b, w) => { const o = (w2: typeof w) => w2.ou * nu + w2.ov * nv; return o(w) > o(b) ? w : b; });
    const north = side(0, -1), east = side(1, 0), west = side(-1, 0);

    // ---- the east side (a runs north): the door, the kiosk window ----
    east.door(1.0, y(0.3), 0.95, 2.2, { colour: C.white, casing: C.white, glazed: 0.55, sash: C.white, crown: false });
    east.window(3.3, y(1.0), 1.5, 1.3, win);
    east.block(2.5, 4.1, y(0.97), y(1.0), 0, 0.25, C.white);                          // the counter
    // ---- the north side (a runs west): vents, a small window ----
    for (const a of [0.9, 1.4]) north.block(a - 0.18, a + 0.18, y(2.3), y(2.6), 0, 0.03, C.vent);
    windowWithSill(north, north.len - 1.0, y(1.4), 0.6, 0.8, { ...win, sashes: 1 }, C.white);
    windowWithSill(west, west.len / 2, y(1.3), 0.8, 0.9, { ...win, sashes: 1 }, C.white);

    // ---- the roof, and the blank sign board standing on the eave ----
    pavilionRoof(body, f, ring, e, [[3.1, -2.4, 2.4], [-2.3, 0.0, 3.0]], C.roof, C.white);
    north.block(0.2, 3.8, e + 0.3, e + 1.05, 0.68, 0.75, C.white);
    for (const a of [0.5, 3.5]) north.block(a - 0.03, a + 0.03, e + 0.3, e + 0.4, 0.4, 0.7, C.white);

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Norra Torggatan kiosk';
    const group = new Group();
    group.add(mesh);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={group} />;
});
