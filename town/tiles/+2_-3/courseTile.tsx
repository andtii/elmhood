// The 9-hole Älmhult Discgolfpark's parts in a neighbouring tile (course.ts), as that tile's whole
// tile layer: tiles +2_-4 and +1_-4 hold most of the course and nothing else hand-placed, so their
// tile.tsx is `export default courseTile('<id>')`. This tile builds its own parts in park.ts.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { DoubleSide, Group, Mesh, MeshStandardMaterial } from 'three';
import { MeshBuilder } from '@elmhood/town-kit';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import type { Board } from './park.ts';
import { addCourse } from './course.ts';
import { boardMeshes } from './boards.ts';

export function courseTile(id: string) {
    return component<TileLayerProps>((ctx) => {
        const solid = new MeshBuilder(), walk = new MeshBuilder(), signs: Board[] = [];
        addCourse(id, ctx.props.heightAt, solid, walk, signs);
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
        ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); boards.dispose(); });
        return () => (
            <group>
                <primitive object={root} />
                <Collider shape="trimesh" args={[col.vertices, col.indices]} />
            </group>
        );
    });
}
