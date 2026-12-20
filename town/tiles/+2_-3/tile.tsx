// Hand-placed things for tile +2_-3, around the football pitch off Radhusvägen: the club's
// information board of Älmhult Discgolf, the fire pit, and the name board, bench and bin at
// Hundleksparken (the dog park, whose fence the pipeline draws). Geometry in park.ts, the boards'
// faces in boards.ts, sources in refs.md. Everything you can bump into is one trimesh collider.
// The disc golf courses that start here: discgolf.ts (how they look) and games.json (their holes).
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { DoubleSide, Group, Mesh, MeshStandardMaterial } from 'three';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { drawnBoards } from '../../../apps/client/src/world/drawnBoards.ts';
import { buildPark } from './park.ts';

export default component<TileLayerProps>((ctx) => {
    const park = buildPark(ctx.props.heightAt);
    const root = new Group();
    root.name = 'radhusvagen-park';
    const solidMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: DoubleSide });
    const solid = new Mesh(park.solid, solidMat);
    solid.castShadow = solid.receiveShadow = true;
    root.add(solid);
    const boards = drawnBoards(park.boards, false);
    if (boards) root.add(boards.mesh);
    const col = park.collider;
    ctx.onUnmounted(() => { park.solid.dispose(); solidMat.dispose(); boards?.dispose(); });
    return () => (
        <group>
            <primitive object={root} />
            <Collider shape="trimesh" args={[col.vertices, col.indices]} />
        </group>
    );
});
