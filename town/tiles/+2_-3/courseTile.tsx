// The 9-hole Älmhult Discgolfpark's parts in a neighbouring tile (course.ts), as that tile's whole
// tile layer: tiles +2_-4 and +1_-4 hold most of the course and nothing else hand-placed, so their
// tile.tsx is `export default courseTile('<id>')`. This tile builds its own parts in park.ts.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { DoubleSide, Group, Mesh, MeshStandardMaterial } from 'three';
import { discBaskets, MeshBuilder, type DiscBasket } from '@elmhood/town-kit';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import type { Board } from './park.ts';
import { addCourse } from './course.ts';
import { night, nightLayer, pathLamps } from './night.ts';
import { boardMeshes } from './boards.ts';

export function courseTile(id: string) {
    return component<TileLayerProps>((ctx) => {
        const solid = new MeshBuilder(), walk = new MeshBuilder(), signs: Board[] = [], lit = night(), baskets: DiscBasket[] = [];
        addCourse(id, ctx.props.heightAt, solid, walk, signs, lit, baskets);
        const takeDown = discBaskets.add(baskets);
        pathLamps(ctx.props.tile, ctx.props.heightAt, solid, walk, lit);
        const root = new Group();
        root.name = `discgolf-${id}`;
        const geo = solid.geometry();
        const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: DoubleSide });
        const mesh = new Mesh(geo, mat);
        mesh.castShadow = mesh.receiveShadow = true;
        root.add(mesh);
        const boards = boardMeshes(signs);
        boards.meshes.forEach((m) => root.add(m));
        const col = walk.trimesh();
        const dark = nightLayer(`discgolf ${id}`, lit);
        root.add(...dark.objects);
        ctx.onUnmounted(() => { takeDown(); geo.dispose(); mat.dispose(); boards.dispose(); dark.dispose(); });
        return () => (
            <group>
                <primitive object={root} />
                <Collider shape="trimesh" args={[col.vertices, col.indices]} />
            </group>
        );
    });
}
