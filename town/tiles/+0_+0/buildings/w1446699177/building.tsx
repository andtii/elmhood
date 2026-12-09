// The terrace canopy in front of the station restaurant, Jacobs Krog (OSM w1446699177): a long
// black steel roof on slim posts over the terrace tables, sloping gently out from the building.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, frameBox } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { footprintUV } from '../../kit.ts';

const BLACK = new Color('#1f2022'), UNDER = new Color('#2c2d30');

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ring = footprintUV(g as never);
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const us = ring.map((p) => p[0]), vs = ring.map((p) => p[1]);
    const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
    const alongU = u1 - u0 >= v1 - v0;
    // work in a frame whose s runs along the canopy and t across it
    const P = (s: number, t: number, h: number) => (alongU ? f.P(s, t, h) : f.P(t, s, h));
    const [s0, s1, t0, t1] = alongU ? [u0, u1, v0, v1] : [v0, v1, u0, u1];
    const gy = Math.max(...ring.map(([u, v]) => ground(u, v)));
    const hi = gy + 2.75, lo = gy + 2.45, th = 0.12;
    // the roof sheet (top and underside) and its fascia
    body.quad(P(s0, t0, hi), P(s1, t0, hi), P(s1, t1, lo), P(s0, t1, lo), BLACK, f.N(0, 0, 1));
    body.quad(P(s1, t0, hi - th), P(s0, t0, hi - th), P(s0, t1, lo - th), P(s1, t1, lo - th), UNDER, f.N(0, 0, -1));
    for (const [a, b] of [[P(s0, t1, lo), P(s1, t1, lo)], [P(s1, t0, hi), P(s0, t0, hi)]] as const) {
        body.quad(a, b, [b[0], b[1] - th, b[2]], [a[0], a[1] - th, a[2]], BLACK, f.N(0, 0, 1));
        body.quad(b, a, [a[0], a[1] - th, a[2]], [b[0], b[1] - th, b[2]], BLACK, f.N(0, 0, 1));
    }
    // slim posts along both edges, about every 3 m
    const n = Math.max(1, Math.round((s1 - s0) / 3));
    for (let i = 0; i <= n; i++) {
        const s = s0 + 0.1 + ((s1 - s0 - 0.2) * i) / n;
        for (const t of [t0 + 0.1, t1 - 0.1]) {
            const [pu, pv] = alongU ? [s, t] : [t, s];
            frameBox(body, f, pu - 0.05, pu + 0.05, pv - 0.05, pv + 0.05, ground(pu, pv) - 0.1, t === t0 + 0.1 ? hi - th : lo - th, BLACK);
        }
    }
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Jacobs Krog terrace canopy';
    const group = new Group();
    group.add(mesh);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={group} />;
});
