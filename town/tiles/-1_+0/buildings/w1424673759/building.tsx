// The slatted timber canopy over the IKEA Museum's entrance square (OSM w1424673759): rows of
// light wooden slats on thin steel beams and posts, high over the paving. See refs.md.
import { component } from 'sigx';
import { Color, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, frameBox, type GenBuilding } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';

const C = { wood: new Color('#b98f5d'), wood2: new Color('#a98050'), steel: new Color('#c9cccd') };

// Frame: u runs south (towards the museum), v west.
const U = 12.2, V = 12, LOW = -1.4, BEAM = 4.2;
const POSTS: [number, number][] = [-11, -3.8, 3.8, 11].flatMap((u) => [-11, -3.8, 3.8, 11].map((v) => [u, v] as [number, number]));

function posts(m: MeshBuilder, f: LocalFrame) {
    for (const [u, v] of POSTS) frameBox(m, f, u - 0.07, u + 0.07, v - 0.07, v + 0.07, LOW, BEAM, C.steel);
}

export function collider(gen: GenBuilding) {
    const m = new MeshBuilder();
    posts(m, LocalFrame.of(gen));
    return m.trimesh();
}

export default component<BuildingDetailProps>((ctx) => {
    const f = LocalFrame.of(ctx.props.gen), m = new MeshBuilder();
    posts(m, f);
    for (const u of [-11, -3.8, 3.8, 11]) frameBox(m, f, u - 0.06, u + 0.06, -V, V, BEAM, BEAM + 0.22, C.steel);
    for (let i = 0, v = -V; v <= V + 1e-6; i++, v += 0.5) frameBox(m, f, -U, U, v - 0.07, v + 0.07, BEAM + 0.22, BEAM + 0.4, i % 3 ? C.wood : C.wood2);
    const geo = m.geometry(), mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'IKEA Museum canopy';
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={mesh} />;
});
