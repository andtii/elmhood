// Hand-placed things for tile +1_+0, the blocks east of the station: Norra Esplanaden's pavement,
// the park by Norra Parkgatan, the gardens of the old villas and the flats' courtyards. The pieces
// are the kit's (packages/town-kit/src/yard.ts); where they stand in esplanaden.ts, park.ts and gardens.ts; what they are
// modelled on in refs.md.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { Color, Group, Mesh, MeshStandardMaterial } from 'three';
import { LocalFrame, MeshBuilder, SignSheet, frameBox, placeChance, type Yard } from '@elmhood/town-kit';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { environment } from '../../../apps/client/src/sky/environment.ts';
import { addLamps, lampHalos, removeLamps } from '../../../apps/client/src/sky/lamps.ts';
import type { TreeInst } from '../../../apps/client/src/world/nature/placement.ts';
import { buildTrees } from '../../../apps/client/src/world/nature/trees.ts';
import { inParts } from '../../../apps/client/src/world/steps.ts';
import { STREET_TREES, esplanaden, groundWest, pavedWest } from './esplanaden.ts';
import { GARDEN_TREES, courtyards, krongatan, villaGardens } from './gardens.ts';
import { park } from './park.ts';

export default component<TileLayerProps>((ctx) => {
    const { heightAt, tile } = ctx.props;
    const root = new Group();
    root.name = 'tile +1_+0';
    // what is solid of it comes with the last part (benches, hoops, trunks: nothing to stand on)
    const ui = ctx.signal({ col: null as null | { vertices: Float32Array; indices: Uint32Array } });
    const made: { dispose(): void }[] = [];
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const signs = new SignSheet();
    made.push(mat, signs);
    ctx.onUnmounted(() => { removeLamps('esplanaden'); for (const m of made) m.dispose(); });
    /** What `m` has drawn, as a mesh of the tile. */
    const draw = (m: MeshBuilder) => {
        const geo = m.geometry(), mesh = new Mesh(geo, mat);
        mesh.castShadow = mesh.receiveShadow = true;
        made.push(geo);
        root.add(mesh);
    };

    // a part a step (world/steps.ts): Norra Esplanaden, the park, the villas' gardens and the
    // courtyards, the trees; two meshes, as one took a step of its own to put together
    void inParts(ctx, root, (function* () {
        const month = Number(environment.date.slice(5, 7)), solid = new MeshBuilder();
        const street: Yard = { m: new MeshBuilder(), solid, y: pavedWest(heightAt), month };
        const lamps = esplanaden(street, signs);
        const halos = lampHalos(lamps);
        made.push(halos.geometry);
        root.add(halos);
        addLamps('esplanaden', lamps);
        yield;
        street.y = (x, z) => groundWest(heightAt, x, z);
        park(street);
        yield;
        draw(street.m);
        yield;
        const yards: Yard = { ...street, m: new MeshBuilder() };
        villaGardens(yards);
        yield;
        krongatan(yards);
        courtyards(yards);
        yield;
        draw(yards.m);
        yield;
        const plant = (sp: TreeInst['sp'], s: number, tall = 1) => ([x, z]: [number, number]): TreeInst => {
            const k = s * (0.9 + 0.2 * placeChance(x, z)), y = yards.y(x, z);
            frameBox(solid, new LocalFrame(x, z, 0, y), -0.15, 0.15, -0.15, 0.15, -0.2, 2, BARK);
            return { sp, x, y: y - 0.1, z, yaw: placeChance(x, z, 1) * 6.28, s: k, sy: k * tall, hsl: [0.21 + 0.04 * placeChance(x, z, 2), 0.4, 0.66] };
        };
        const trees = buildTrees(tile, [...STREET_TREES.map(plant('linden', 0.5, 1.4)), ...GARDEN_TREES.map(plant('linden', 0.36))]);
        if (trees) { root.add(trees.object); made.push(trees); }
        yield;
        const sheet = signs.build();
        if (sheet) root.add(sheet);
        ui.col = solid.trimesh();
    })(), `${tile.id} tile`).catch((e: unknown) => console.warn('tile +1_+0:', e));

    return () => (
        <group>
            <primitive object={root} />
            {ui.col && <Collider shape="trimesh" args={[ui.col.vertices, ui.col.indices]} />}
        </group>
    );
});

const BARK = new Color('#5a4a3c');
