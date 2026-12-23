// Hand-placed things for tile -5_-5 (Klöxhult): the drive from Ljungvägen's turning place to …501's gable, two strips of concrete slabs with
// grass between, as seen in May 2026. It comes in past …498's garden, aslant, so no word of a garden's in looks.ts can say it.
import { component } from 'sigx';
import { Color, Mesh, MeshStandardMaterial } from 'three';
import { MeshBuilder } from '@elmhood/town-kit';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { gravelPath } from '../../../apps/client/src/world/ground/laidPath.ts';

const SLABS = new Color('#a3a19a');
/** The middle of each strip, from the asphalt to the open part at the gable's left. */
const STRIPS: [number, number][][] = [[[-1249.6, 1037.2], [-1244.8, 1046], [-1237.6, 1052.4], [-1235, 1055.4]], [[-1248.2, 1036.4], [-1243.4, 1044.9], [-1236.4, 1051.2], [-1233.6, 1054.8]]];

export default component<TileLayerProps>((ctx) => {
    const m = new MeshBuilder();
    for (const s of STRIPS) gravelPath(ctx.props.tile, m, s, 0.7, SLABS);
    const geo = m.geometry(), mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), mesh = new Mesh(geo, mat);
    mesh.name = 'tile -5_-5 drive';
    mesh.receiveShadow = true;
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={mesh} />;
});
