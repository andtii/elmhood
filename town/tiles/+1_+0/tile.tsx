// Hand-placed things for tile +1_+0, the blocks east of the station: Norra Esplanaden's pavement,
// the park by Norra Parkgatan, the gardens of the old villas and the flats' courtyards. The pieces
// are in furniture.ts; where they stand in esplanaden.ts, park.ts and gardens.ts; what they are
// modelled on in refs.md.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { Color, Group, Mesh, MeshStandardMaterial } from 'three';
import { LocalFrame, MeshBuilder, SignSheet, frameBox } from '@elmhood/town-kit';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { environment } from '../../../apps/client/src/sky/environment.ts';
import { addLamps, lampHalos, removeLamps } from '../../../apps/client/src/sky/lamps.ts';
import type { TreeInst } from '../../../apps/client/src/world/nature/placement.ts';
import { buildTrees } from '../../../apps/client/src/world/nature/trees.ts';
import { chance, type Yard } from './furniture.ts';
import { STREET_TREES, esplanaden, groundWest, pavedWest } from './esplanaden.ts';
import { GARDEN_TREES, courtyards, krongatan, villaGardens } from './gardens.ts';
import { park } from './park.ts';

export default component<TileLayerProps>((ctx) => {
    const { heightAt, tile } = ctx.props;
    const b: Yard = { m: new MeshBuilder(), solid: new MeshBuilder(), y: pavedWest(heightAt), month: Number(environment.date.slice(5, 7)) };
    const signs = new SignSheet();
    const lamps = esplanaden(b, signs);
    b.y = (x, z) => groundWest(heightAt, x, z);
    park(b);
    villaGardens(b);
    krongatan(b);
    courtyards(b);

    const plant = (sp: TreeInst['sp'], s: number, tall = 1) => ([x, z]: [number, number]): TreeInst => {
        const k = s * (0.9 + 0.2 * chance(x, z)), y = b.y(x, z);
        frameBox(b.solid, new LocalFrame(x, z, 0, y), -0.15, 0.15, -0.15, 0.15, -0.2, 2, BARK);
        return { sp, x, y: y - 0.1, z, yaw: chance(x, z, 1) * 6.28, s: k, sy: k * tall, hsl: [0.21 + 0.04 * chance(x, z, 2), 0.4, 0.66] };
    };
    const trees = buildTrees(tile, [...STREET_TREES.map(plant('linden', 0.5, 1.4)), ...GARDEN_TREES.map(plant('linden', 0.36))]);

    const geo = b.m.geometry(), mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    const halos = lampHalos(lamps);
    const root = new Group();
    root.name = 'tile +1_+0';
    const sheet = signs.build();
    root.add(mesh, halos, ...(sheet ? [sheet] : []));
    if (trees) root.add(trees.object);
    const col = b.solid.trimesh();
    addLamps('esplanaden', lamps);
    ctx.onUnmounted(() => { removeLamps('esplanaden'); halos.geometry.dispose(); trees?.dispose(); geo.dispose(); mat.dispose(); signs.dispose(); });
    return () => (
        <group>
            <primitive object={root} />
            <Collider shape="trimesh" args={[col.vertices, col.indices]} />
        </group>
    );
});

const BARK = new Color('#5a4a3c');
