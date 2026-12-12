// Hand-placed things for tile +2_-3, around the football pitch off Radhusvägen: the club's
// information board of Älmhult Discgolf, the course map board of the 9-hole Älmhult Discgolfpark
// (holes in discgolf9.ts), the fire pit, and the name board, bench and bin at Hundleksparken (the
// dog park, whose fence the pipeline draws). Geometry in park.ts, the boards'
// faces in boards.ts, sources in refs.md. Everything you can bump into is one trimesh collider.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { DoubleSide, Group, Mesh, MeshStandardMaterial } from 'three';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { discBaskets } from '@elmhood/town-kit';
import { buildPark } from './park.ts';
import { boardMeshes } from './boards.ts';
import { nightLayer } from './night.ts';

export default component<TileLayerProps>((ctx) => {
    const park = buildPark(ctx.props.heightAt, ctx.props.tile);
    const root = new Group();
    root.name = 'radhusvagen-park';
    const solidMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: DoubleSide });
    const solid = new Mesh(park.solid, solidMat);
    solid.castShadow = solid.receiveShadow = true;
    root.add(solid);
    const boards = boardMeshes(park.boards);
    boards.meshes.forEach((m) => root.add(m));
    const col = park.collider, takeDown = discBaskets.add(park.baskets);
    const dark = nightLayer('discgolf +2_-3', park.night);
    root.add(...dark.objects);

    ctx.onUnmounted(() => { takeDown(); park.solid.dispose(); solidMat.dispose(); boards.dispose(); dark.dispose(); });
    return () => (
        <group>
            <primitive object={root} />
            <Collider shape="trimesh" args={[col.vertices, col.indices]} />
        </group>
    );
});
