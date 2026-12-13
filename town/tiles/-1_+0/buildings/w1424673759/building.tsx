// The canopy over the IKEA Museum's entrance square (OSM w1424673759), added in 2016 to join the
// museum and the restaurant: a flat roof of light wooden slats on steel beams inside a deep white
// edge, high over the paving on slim white columns. See refs.md.
import { component } from 'sigx';
import { Color, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, cylinder, frameBox, type GenBuilding } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';

const C = { wood: new Color('#b98f5d'), wood2: new Color('#a98050'), steel: new Color('#7d8285'), white: new Color('#eeeeea') };

// Frame: u runs south (towards the museum), v west. Heights above the base (the paving is about 1 m below).
const U = 12.2, V = 12, LOW = -1.4, BEAM = 5.3, EDGE = 0.5;
const POSTS: [number, number][] = [-11, -3.8, 3.8, 11].flatMap((u) => [-11, -3.8, 3.8, 11].map((v) => [u, v] as [number, number]));

function posts(m: MeshBuilder, f: LocalFrame, round: boolean) {
    for (const [u, v] of POSTS) {
        if (round) cylinder(m, f, u, v, 0.11, LOW, BEAM, 0, Math.PI * 2, C.white, 8);
        else frameBox(m, f, u - 0.11, u + 0.11, v - 0.11, v + 0.11, LOW, BEAM, C.white);
    }
}

export function collider(gen: GenBuilding) {
    const m = new MeshBuilder();
    posts(m, LocalFrame.of(gen), false);
    return m.trimesh();
}

export default component<BuildingDetailProps>((ctx) => {
    const f = LocalFrame.of(ctx.props.gen), m = new MeshBuilder();
    posts(m, f, true);
    // a lamp under the beams on each column, facing in
    for (const [u, v] of POSTS) frameBox(m, f, u - 0.09, u + 0.09, v - 0.09, v + 0.09, BEAM - 1.2, BEAM - 1.05, C.steel);
    // steel beams across, the wooden slats over them, and the deep white edge all round
    for (const u of [-11, -3.8, 3.8, 11]) frameBox(m, f, u - 0.08, u + 0.08, -V, V, BEAM, BEAM + 0.3, C.steel);
    for (let i = 0, v = -V + 0.25; v <= V - 0.25 + 1e-6; i++, v += 0.5) frameBox(m, f, -U + 0.1, U - 0.1, v - 0.08, v + 0.08, BEAM + 0.3, BEAM + 0.42, i % 3 ? C.wood : C.wood2);
    for (const s of [-1, 1]) {
        frameBox(m, f, -U, U, s * V - 0.1, s * V + 0.1, BEAM, BEAM + EDGE, C.white);
        frameBox(m, f, s * U - 0.1, s * U + 0.1, -V, V, BEAM, BEAM + EDGE, C.white);
    }
    const geo = m.geometry(), mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'IKEA Museum canopy';
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={mesh} />;
});
