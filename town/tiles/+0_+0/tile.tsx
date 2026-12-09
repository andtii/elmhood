// Hand-placed things for tile +0_+0 (the station area): the footbridge, and the street furniture
// in props.ts (flagpoles at Kommunhuset).
//
// The glazed footbridge over the tracks at the south end of the station (Älmhult resecentrum,
// glazed 2016): a covered dark steel truss bridge with clear glass sides and a timber-slat ceiling,
// and every way down that OSM maps:
//   - the long stair to the square beside the station (steps w1446700353),
//   - a glazed stair tower down to platform 1 at the east end (steps w1183960112),
//   - a stair down to the island platform (tracks 2 and 3) in the middle (steps w1183960111),
//   - the stair on the IKEA side, west (steps w1183960113), towards the path to the offices,
//   - glazed lift towers at both ends, where OSM's lift passages end (w1424202341, w1420476384).
// Line and stair positions from OSM (footway w437879988 bridge); look from reference photos (see
// refs.md). The geometry is built in footbridge.ts. Deck, landings and stairs are walkable and the
// glass is solid (one fixed trimesh collider); the glass leaves openings where a stair leaves.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { DoubleSide, Group, Mesh, MeshStandardMaterial } from 'three';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { buildFootbridge } from './footbridge.ts';
import { buildProps } from './props.ts';

export default component<TileLayerProps>((ctx) => {
    const fb = buildFootbridge(ctx.props.heightAt);
    const root = new Group();
    root.name = 'footbridge';
    const mats = [
        new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.6 }),
        new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
        new MeshStandardMaterial({ color: '#9fb4bf', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.28, side: DoubleSide, depthWrite: false }),
    ];
    const geos = [fb.steel, fb.deck, fb.glass];
    geos.forEach((g, i) => {
        const m = new Mesh(g, mats[i]);
        m.castShadow = i < 2;
        m.receiveShadow = true;
        root.add(m);
    });
    const col = fb.collider;
    // street furniture (props.ts): flagpoles and the like, one vertex-coloured mesh
    const propGeo = buildProps(ctx.props.heightAt);
    const propMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: DoubleSide });
    const props = new Mesh(propGeo, propMat);
    props.castShadow = props.receiveShadow = true;
    root.add(props);

    ctx.onUnmounted(() => { geos.forEach((g) => g.dispose()); mats.forEach((m) => m.dispose()); propGeo.dispose(); propMat.dispose(); });
    return () => (
        <group>
            <primitive object={root} />
            <Collider shape="trimesh" args={[col.vertices, col.indices]} />
        </group>
    );
});
