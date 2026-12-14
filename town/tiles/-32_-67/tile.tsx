// Hand-placed things for tile -32_-67: what is solid of the telecom mast (landmark.ts draws it): its
// four legs' feet. Guessed: refs.md.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { Color } from 'three';
import { LocalFrame, MeshBuilder, frameBox } from '@elmhood/town-kit';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { FOOT, MAST } from './landmark.ts';

export default component<TileLayerProps>(() => {
    const solid = new MeshBuilder(), f = new LocalFrame(MAST.x, MAST.z, 0, MAST.y), c = new Color(0, 0, 0);
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) frameBox(solid, f, u * FOOT - 0.2, u * FOOT + 0.2, v * FOOT - 0.2, v * FOOT + 0.2, -0.5, 4, c);
    const col = solid.trimesh();
    return () => (
        <group>
            <Collider shape="trimesh" args={[col.vertices, col.indices]} />
        </group>
    );
});
