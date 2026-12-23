// The longest shaders of the town are the ones it can't be seen without: the ground's, the streets' and the houses'. On
// Windows (Direct3D) each takes seconds to compile on a first visit, and nobody asked for them until the first tile was
// made. Here stands a triangle of each, for ShadersAhead.tsx to ask with as soon as there is a scene; and a tile shows
// when these are ready, not when its last hedge's is: what waits for a shader of its own is drawn when that comes.
import { BufferAttribute, BufferGeometry, Group, Mesh, Texture, type Material, type Object3D } from 'three';
import { surfaceMaterial, terrainMaterial } from './ground/materials.ts';
import { makeTextures } from './ground/textures.ts';
import { buildingMaterial } from './tileMeshes.ts';

/** What of a tile must be there for it to show (the names tileMeshes.ts gives them). */
const FIRST = new Set(['terrain', 'ground-surfaces', 'ground-structures', 'road-markings', 'buildings']);

/** A tile's ground, streets and houses, by themselves. */
export const firstOf = (tile: Object3D): Object3D[] => tile.children.filter((o) => FIRST.has(o.name));

/** One thing with each of their shaders. Colours as theirs: three numbers for the streets, four for the
 *  houses. (The road's paint shares the streets'.) */
export function firstThings(): { root: Group; dispose(): void } {
    makeTextures();   // (in their worker: a shader that asks for them before that makes them here and now)
    const root = new Group(), map = new Texture(), grounds = [terrainMaterial(map), terrainMaterial(map, [{ a: [0, 0], b: [1, 0], hw: 1 }])];
    const put = (material: Material, colours = 0) => {
        const g = new BufferGeometry();
        for (const name of ['position', 'normal']) g.setAttribute(name, new BufferAttribute(new Float32Array(9), 3));   // (without normals it is another shader)
        if (colours) g.setAttribute('color', new BufferAttribute(new Float32Array(3 * colours), colours));
        const m = new Mesh(g, material);
        m.receiveShadow = true;
        root.add(m);
    };
    put(grounds[0]!); put(surfaceMaterial, 3); put(buildingMaterial, 4);
    put(grounds[1]!);   // (with a trench in it: not every tile's)
    return { root, dispose() { for (const m of root.children as Mesh[]) m.geometry.dispose(); for (const m of grounds) m.dispose(); map.dispose(); } };
}
