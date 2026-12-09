// The garage block on Bryggaregatan (OSM w1086057522): four grey sectional doors with glazed upper
// panels between white pillars, a dark clad fascia band and a flat roof (OSM says hipped; the
// photo shows it flat). See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { flatRoof, footprintUV, ringWalls } from '../../../+0_+0/kit.ts';

const C = {
    wall: new Color('#e6e4de'), plinth: new Color('#85827c'), fascia: new Color('#4e4448'),
    door: new Color('#a4a8ab'), rib: new Color('#8a8e92'), glass: new Color('#3a4448'), roof: new Color('#4a4c4f'), plate: new Color('#f2f2f0'),
};

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ring = footprintUV(g as never);
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const hs = ring.map(([u, v]) => ground(u, v));
    const y0 = Math.max(...hs) + 0.02, low = Math.min(...hs) - 0.3, top = y0 + 3.7;
    const walls = ringWalls(body, f, ring);
    for (const w of walls) {
        w.plain(0, w.len, low, y0 + 0.1, C.plinth);
        w.plain(0, w.len, y0 + 0.1, top - 0.8, C.wall);
        w.plain(0, w.len, top - 0.8, top, C.fascia);
    }
    // the door front: the wall facing west, onto Bryggaregatan (frame u points west)
    const front = walls.reduce((b, w) => (w.nu > b.nu ? w : b));
    const n = 4, bay = front.len / n;
    for (let i = 0; i < n; i++) {
        const a0 = i * bay + 0.35, a1 = (i + 1) * bay - 0.35, dh = 2.85;
        front.block(a0 - 0.35, a0, y0 + 0.1, top - 0.8, 0, 0.12, C.wall);                 // pillar
        front.block(a0, a1, y0, y0 + dh, 0, 0.02, C.door);
        for (let k = 1; k < 5; k++) front.block(a0, a1, y0 + k * (dh / 5), y0 + k * (dh / 5) + 0.03, 0.02, 0.03, C.rib);
        // two rows of glazed panels in the upper part of each door
        for (const [r0, r1] of [[0.62, 0.76], [0.8, 0.94]]) {
            for (let p = 0; p < 4; p++) {
                const q0 = a0 + 0.1 + ((a1 - a0 - 0.2) * p) / 4 + 0.04, q1 = a0 + 0.1 + ((a1 - a0 - 0.2) * (p + 1)) / 4 - 0.04;
                front.block(q0, q1, y0 + dh * r0, y0 + dh * r1, 0.02, 0.025, C.glass);
            }
        }
        if (i === n - 1) front.block(a1, a1 + 0.35, y0 + 0.1, top - 0.8, 0, 0.12, C.wall);
        front.block((a0 + a1) / 2 - 0.4, (a0 + a1) / 2 + 0.4, top - 0.62, top - 0.42, 0, 0.03, C.plate);   // number plate
    }
    flatRoof(body, f, ring, top, 0.2, 0.15, C.roof, C.fascia, C.fascia);
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Bryggaregatan garages';
    const group = new Group();
    group.add(mesh);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={group} />;
});
