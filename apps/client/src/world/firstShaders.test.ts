import './paintsNothing.ts';
import { expect, it } from 'vitest';
import { Group, Mesh, Texture, type BufferGeometry, type Material } from 'three';
import { firstOf, firstThings } from './firstShaders.ts';
import { terrainMaterial } from './ground/materials.ts';
import { json } from '../../../../tools/scripts/loadedTiles.ts';
import { shaderOf } from './shadersAhead.ts';
import { buildTile } from './tileMeshes.ts';
import { resolve } from 'node:path';

/** What three.js goes by in a geometry when it makes a shader for it. */
const wants = (g: BufferGeometry) => [!!g.attributes.normal, g.attributes.color?.itemSize ?? 0, !!g.attributes.tangent].join();
const kinds = (root: { children: unknown[] }) => (root.children as Mesh[]).flatMap((m) => [m.material].flat().map((x) => `${shaderOf(x as Material, 0)} ${wants(m.geometry)}`));

it("asks for the very shaders a tile's ground, streets and houses are drawn with: else each would be made twice", () => {
    const t = json(resolve(process.cwd(), '../../town/tiles/+0_+0/tile.gen.json')) as Parameters<typeof buildTile>[0], tile = buildTile(t, new Set()), things = firstThings();
    const asked = new Set(kinds(things.root)), needed = new Set(kinds({ children: firstOf(tile.root) }));
    expect(firstOf(tile.root).map((o) => o.name)).toEqual(expect.arrayContaining(['terrain', 'ground-surfaces', 'road-markings', 'buildings']));
    expect([...needed].filter((k) => !asked.has(k))).toEqual([]);
    expect([...asked].filter((k) => !needed.has(k))).toEqual([]);
    things.dispose(); tile.dispose();
});

it("leaves the rest of a tile for when its shaders come", () => {
    const root = new Group(), named = (name: string) => { const m = new Mesh(undefined, terrainMaterial(new Texture())); m.name = name; root.add(m); return m; };
    const ground = named('terrain'); named('trees');
    expect(firstOf(root)).toEqual([ground]);
});
