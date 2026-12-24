import { expect, it } from 'vitest';
import { thinCut } from '../light/thinCut.ts';
import { groundGrid, type GroundGrid } from '../light/groundGrid.ts';
import { streams } from './streams.ts';

// Check actual indices, including all the uncut triangles on the far side of
// the bank. Opposite directions on each pair also catch back-facing holes.
function boundary(mesh: GroundGrid, x0: number, z0: number) {
    const { pos, index } = mesh;
    const counts = new Map<number, number>();
    const key = (a: number, b: number) => a * pos.length + b;
    for (let i = 0; i < index.length; i += 3) for (let j = 0; j < 3; j++) {
        const a = index[i + j]!, b = index[i + (j + 1) % 3]!;
        counts.set(key(a, b), (counts.get(key(a, b)) ?? 0) + 1);
    }
    const borders = [new Set<string>(), new Set<string>(), new Set<string>(), new Set<string>()];
    const bad: number[][] = [];
    for (const [k, n] of counts) {
        const a = Math.floor(k / pos.length), b = k % pos.length;
        if (n === 1 && counts.get(key(b, a)) === 1) continue;
        const side = [x0, x0 + 250, z0, z0 + 250].findIndex((v, j) => {
            const axis = j < 2 ? 0 : 2;
            return pos[3 * a + axis] === v && pos[3 * b + axis] === v;
        });
        if (side < 0 || n !== 1) bad.push([...pos.slice(3 * a, 3 * a + 3), ...pos.slice(3 * b, 3 * b + 3)]);
        else for (const v of [a, b]) borders[side]!.add(pos.slice(3 * v, 3 * v + 3).join(','));
    }
    expect(bad.slice(0, 5), String(bad.length) + ' unpaired edges').toEqual([]);
    return borders.map((s) => [...s].toSorted());
}

it('shares every inner edge, including the end at a pipe and the crossing into the next cell', () => {
    const make = (x0: number) => {
        const heights = Float32Array.from({ length: 51 * 51 }, (_, i) => 100 + .5 * Math.sin(x0 / 5 + i % 51) + .21 * Math.cos(Math.floor(i / 51)));
        const g = { n: 51, step: 5, heights, origin: [x0, 0] as const };
        const brook = streams(g, 10, (x, z) => z === 125 && x < 385, (x) => -x, [{ pts: [[390, 0], [390, 250]], w: 5 }])!;
        expect(brook.culverts).toBe(x0 ? 1 : 0);
        const mesh = groundGrid({ x: x0, z: 0 }, { heights, normals: new Float32Array(7803), shore: new Float32Array(5202) }, 51, 5, 10, 26, brook);
        const edges = boundary(mesh, x0, 0);
        expect(mesh.far!.length).toBeLessThan(mesh.index.length);
        expect(boundary({ ...mesh, index: mesh.far! }, x0, 0)).toEqual(edges);
        return edges;
    };
    expect(make(0)[1]).toEqual(make(250)[0]);
});

it('removes a redundant row on a flat slope but keeps a sharp low point and every outside edge', () => {
    const pos = [0, 0, 0, 0, 0, 5, 5, 0, 5, 5, 0, 0, 2.5, 0, 2.5];
    const faces = new Uint32Array([0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4]);
    const cut = () => thinCut(pos, faces.slice(), 0, 2, 5, .02);
    const flat = cut();
    expect(flat.index.length).toBe(6);
    expect(new Set(flat.index)).toEqual(new Set([0, 1, 2, 3]));
    pos[13] = -.3;
    expect(cut().index).toEqual(faces);
});
