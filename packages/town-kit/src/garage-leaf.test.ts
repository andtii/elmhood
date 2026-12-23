import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Color } from 'three';
import { FacadeStyle } from './facade.ts';
import { garageLeaf, leafKind } from './garage-leaf.ts';
import { LocalFrame, Wall } from './hand.ts';
import { MeshBuilder } from './mesh-builder.ts';

const leaf = (w: number, h: number, kind: Parameters<typeof garageLeaf>[7]) => {
    const m = new MeshBuilder();
    garageLeaf(new Wall(m, new LocalFrame(0, 0, 0, 0), 0, 0, 1, 0, 0, 1, 10), 1, 1 + w, 0, h, 0.07, new Color('#eeeeea'), kind);
    // the leaf itself is the first two triangles
    const n = 6, u = Array.from({ length: n }, (_, i) => m.fa[i * 4]!), v = Array.from({ length: n }, (_, i) => m.fa[i * 4 + 1]!);
    return { m, style: m.fb[0], plate: m.fa[2]!, high: m.fa[3]!, u: Math.max(...u), v: Math.max(...v) };
};
const whole = (x: number) => assert.ok(Math.abs(x - Math.round(x)) < 1e-9, `${x} is not whole`);

test('ribs and panels come out whole from edge to edge, and never as slabs of concrete', () => {
    for (const w of [2.2, 2.5, 3.2, 4.8]) for (const h of [1.9, 2.1, 2.6]) for (const kind of ['ribs', 'panels'] as const) {
        const d = leaf(w, h, kind);
        assert.equal(d.style, FacadeStyle.Panels);
        assert.ok(d.plate < 2.5);
        whole(d.u / d.plate); whole(d.v / d.high);
        assert.equal(kind === 'ribs', Math.round(d.u / d.plate) === 1);
    }
});

test('a door is one flat piece, a strip of rubber and a handle; a low hatch has no handle', () => {
    assert.equal(leaf(2.5, 2.1, 'boards').style, FacadeStyle.Boards);
    assert.equal(leaf(2.5, 2.1, 'ribs').m.triangles, 6);
    assert.equal(leaf(2.5, 1.5, 'ribs').m.triangles, 4);
});

test('half of the doors nobody has said more of are ribbed', () => assert.deepEqual([0, 0.49, 0.5, 0.69, 0.7, 0.99].map(leafKind), ['ribs', 'ribs', 'boards', 'boards', 'panels', 'panels']));
