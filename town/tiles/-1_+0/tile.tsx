// Hand-placed things for tile -1_+0, the IKEA quarter west of the station: round the IKEA Museum
// its square with the giant yellow clock, concrete sofas, the red container at the door, the café's
// tables, flags, the street lamps with the birthday banners, flower tubs, bike shelters and yellow
// signs (museum.ts); the bikes at the goods shed and the crossing on Västergatan; the trees OSM
// doesn't have (trees.ts). The pieces are in furniture.ts; what they are modelled on is in refs.md.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { Color, Group, Mesh, MeshStandardMaterial } from 'three';
import { MeshBuilder, Signs, bikeHoops, type Yard } from '@elmhood/town-kit';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { environment } from '../../../apps/client/src/sky/environment.ts';
import { addLamps, lampHalos, removeLamps } from '../../../apps/client/src/sky/lamps.ts';
import { buildTrees } from '../../../apps/client/src/world/nature/trees.ts';
import { bollard, fingerPost, hoopRail, type Build } from './furniture.ts';
import { ikeagatan } from './ikeagatan.ts';
import { kopmangatan } from './kopmangatan.ts';
import { museumSquare } from './museum.ts';
import { treesOf } from './trees.ts';
import { inParts } from '../../../apps/client/src/world/steps.ts';

const BIKES = ['#1d1f22', '#7a1f1c', '#2f4a6b', '#8f9497', '#3b5a41', '#d8d4c8'].map((c) => new Color(c));

/** The goods shed's bike racks and the crossing where Västergatan meets the footbridge's path. */
function vastergatan(b: Build, yard: Yard, signs: Signs) {
    // the kit's stands under the shed's eave, along its Västergatan side: their bicycles can be ridden
    const SHED = 1.7539, [ux, uz] = [Math.cos(SHED), Math.sin(SHED)];
    for (let r = 0; r < 4; r++) {
        const u = -18 + r * 9.5, x = -49.26 + u * ux - 7.9 * uz, z = -6.07 + u * uz + 7.9 * ux;
        bikeHoops(yard, x, z, SHED, 6, 0.75);
    }
    // and under the two roofs by the footbridge (looks.ts)
    for (const [x, z] of [[-40.45, -51.15], [-41.23, -46.86]] as const) bikeHoops(yard, x, z, 0.177, 10, 0.5);
    hoopRail(b, -64.7, -46.6, 1.74, 2.4);
    hoopRail(b, -65.3, -43.6, 1.74, 2.4);
    for (let i = 0; i < 4; i++) bollard(b, -65.6 - i * 0.22, -37.6 + i * 1.35);
    const blades = fingerPost(b, -64.6, -35.2, [0.1, 0.1, 0.1, -1.35, -1.35]);
    const words = ['CENTRUM', 'TURISTINFORMATION', 'BIBLIOTEK', 'IKEA MUSEUM', 'HANDELSPLATS'];
    for (const [i, f] of blades.entries()) {
        const text = { bg: null, fg: '#e8e6df', weight: '600', lines: [{ text: words[i] }] };
        signs.add([f.P(0.1, 0.03, 0.02), f.P(1.12, 0.03, 0.02)], 0.15, text);
        signs.add([f.P(1.12, -0.03, 0.02), f.P(0.1, -0.03, 0.02)], 0.15, text);
    }
}

const LAMPS = 'tile -1_+0 museum';

export default component<TileLayerProps>((ctx) => {
    const root = new Group();
    root.name = 'tile -1_+0';
    // what is solid of it comes with the last part (sofas, racks, bollards, trunks)
    const ui = ctx.signal({ col: null as null | { vertices: Float32Array; indices: Uint32Array } });
    const made: { dispose(): void }[] = [];
    let tick = 0;
    ctx.onUnmounted(() => { clearInterval(tick); removeLamps(LAMPS); for (const m of made) m.dispose(); });

    // a part a step (world/steps.ts): the museum's square, its signs, Västergatan and Ikeagatan,
    // Köpmangatan, their signs, the mesh, the trees
    void inParts(ctx, root, (function* () {
        const month = Number(environment.date.slice(5, 7));
        const b: Build = { m: new MeshBuilder(), solid: new MeshBuilder(), heightAt: ctx.props.heightAt };
        const square = new Signs(), streets = new Signs();
        made.push(square, streets);
        const { hands, lamps } = museumSquare(b, square, month, BIKES);
        made.push(hands);
        // the giant clock shows the town's time
        hands.set(environment.hour);
        tick = window.setInterval(() => hands.set(environment.hour), 10_000);
        // the street lamps' light, and their glow
        addLamps(LAMPS, lamps);
        const halos = lampHalos(lamps);
        made.push(halos.geometry);
        root.add(hands.root, halos);
        yield;
        root.add(...square.meshes);
        yield;
        vastergatan(b, { m: b.m, solid: b.solid, y: ctx.props.topAt, month }, streets);
        ikeagatan(b, streets, BIKES);
        yield;
        kopmangatan(b, month, BIKES);
        yield;
        root.add(...streets.meshes);
        yield;
        const geo = b.m.geometry(), mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
        made.push(geo, mat);
        const mesh = new Mesh(geo, mat);
        mesh.castShadow = mesh.receiveShadow = true;
        root.add(mesh);
        yield;
        const trees = buildTrees(ctx.props.tile, treesOf(ctx.props.tile, b));
        if (trees) { root.add(trees.object); made.push(trees); }
        ui.col = b.solid.trimesh();
    })(), `${ctx.props.tile.id} tile`).catch((e: unknown) => console.warn('tile -1_+0:', e));

    return () => (
        <group>
            <primitive object={root} />
            {ui.col && <Collider shape="trimesh" args={[ui.col.vertices, ui.col.indices]} />}
        </group>
    );
});
