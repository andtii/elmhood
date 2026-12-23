// Hedges, fences, walls and guard rails from the tile's "barriers" polylines. Merged into two
// meshes per tile (leafy hedges, vertex-coloured rest) plus one box-collider trimesh.
import { Group, Mesh, type BufferGeometry } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { Geo } from './geo.ts';
import { barsShadow, propMaterial, vegetationMaterial } from './materials.ts';
import { hedgeTexture } from './textures.ts';
import type { Trimesh } from '../tileMeshes.ts';
import { cutLine, type Gap } from './gaps.ts';
import { drawInView, inParts } from '../inView.ts';
import { addBarriers } from './barrierGeo.ts';

export { addBarriers, type Barrier } from './barrierGeo.ts';

type XZ = [number, number];
export const hedgeMat = vegetationMaterial({ map: hedgeTexture, ambient: 0.6, see: 'pixel', clipped: true });
const restMat = propMaterial(0.45, true), restShadow = barsShadow();

export function buildBarriers(t: GenTile, gaps: Gap[] = []): { object: Group; collider: Trimesh | null; dispose(): void } | null {
    const list = (t.barriers ?? []).flatMap((b) => cutLine(b.pts as XZ[], gaps).map((pts) => ({ ...b, pts })));
    if (!list.length) return null;
    const hedge = new Geo(), rest = new Geo();
    const col = { v: [] as number[], i: [] as number[] };
    addBarriers(t.terrain[0], list, hedge, rest, col);

    const root = new Group();
    root.name = 'barriers';
    const geos: BufferGeometry[] = [];
    for (const [geo, mat, name] of [[hedge, hedgeMat, 'hedges'], [rest, restMat, 'fences']] as const) {
        if (!geo.count) continue;
        const bg = inParts(geo.geometry());
        const mesh = new Mesh(bg, mat);
        mesh.name = name;
        if (mat === restMat) mesh.customDepthMaterial = restShadow;
        mesh.castShadow = mesh.receiveShadow = true;
        drawInView(mesh);
        root.add(mesh);
        geos.push(bg);
    }
    const collider = col.i.length ? { vertices: new Float32Array(col.v), indices: new Uint32Array(col.i) } : null;
    return { object: root, collider, dispose: () => geos.forEach((x) => x.dispose()) };
}
