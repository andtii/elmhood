// The yard building behind Hantverksgatan 1 (OSM w378370294), seen from Hantverksgatan across the
// private car park.
//   - A yellow rendered block with an upper storey set back behind sloping grey standing-seam
//     metal, under a flat roof.
//   - A back door on the yard side (the garage beyond it is a separate, lower building).
//   - In front, a bike shelter with a pitched grey metal roof.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { downpipe, flatRoof, footprintUV, mansardFace, ringWalls } from '../../kit.ts';

const C = {
    render: new Color('#d9c488'),
    plinth: new Color('#8b877f'),
    metal: new Color('#a5a49e'),
    seam: new Color('#8c8b85'),
    roof: new Color('#56585a'),
    door: new Color('#5a3b2c'),
    post: new Color('#7d7f80'),
};

const H = 4.2, TOP = 6.6, INSET = 0.5;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const ring = footprintUV(g as never);
    const z0 = Math.max(...ring.map(([u, v]) => ground(u, v))) + 0.05, y = (h: number) => z0 + h;
    const low = Math.min(...ring.map(([u, v]) => ground(u, v))) - 0.3;
    const walls = ringWalls(body, f, ring);
    for (const w of walls) {
        w.plain(0, w.len, low, y(0.3), C.plinth);
        w.plain(0, w.len, y(0.3), y(H), C.render);
        w.block(0, w.len, y(H) - 0.15, y(H), 0, 0.08, C.render);
    }
    // ---- the metal upper storey: sloping faces from the wall head up to the set-back top ----
    const inner = ring.map(([u, v]) => [u - Math.sign(u) * INSET, v - Math.sign(v) * INSET] as [number, number]);
    for (let i = 0; i < ring.length; i++) {
        const j = (i + 1) % ring.length;
        mansardFace(body, f, ring[i], ring[j], inner[i], inner[j], y(H), y(TOP), C.metal, C.seam);
    }
    flatRoof(body, f, inner, y(TOP), 0.08, 0.12, C.roof, C.metal, C.seam);

    // ---- the yard side: the bike shelter by Hantverksgatan 1, a back door ----
    const east = walls.reduce((b, w) => (w.nv < b.nv ? w : b));                 // v most negative: the yard side, a runs north from Hantverksgatan 1
    if (east.len > 8) {
        const L = east.len;
        east.door(L - 2.2, y(0.3), 1.0, 2.2, { colour: C.door, casing: C.render, glazed: 0, sash: C.door, crown: false });
        // the bike shelter: posts and a low pitched roof, 2.6 m deep
        const a0 = 1.0, a1 = Math.min(8.5, L - 3.5), D = 2.6, yr = y(2.1), ridge = y(2.5);
        for (let a = a0; a <= a1 + 0.01; a += (a1 - a0) / 3) east.block(a - 0.05, a + 0.05, ground(0, -7.5), yr, D - 0.1, D, C.post);
        const p = (a: number, o: number, h: number) => east.at(a, h, o);
        body.quad(p(a0, 0, ridge), p(a1, 0, ridge), p(a1, D + 0.2, yr), p(a0, D + 0.2, yr), C.metal, [0, 1, 0]);
        body.quad(p(a1, 0, ridge), p(a0, 0, ridge), p(a0, D + 0.2, yr), p(a1, D + 0.2, yr), C.seam, [0, -1, 0]);
        downpipe(east, 0.2, low + 0.3, y(H), C.seam);
    }

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Hantverksgatan 1, yard building';
    const group = new Group();
    group.add(mesh);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={group} />;
});
