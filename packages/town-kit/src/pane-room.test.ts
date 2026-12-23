import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Color } from 'three';
import { LocalFrame, Wall } from './hand.ts';
import { MeshBuilder } from './mesh-builder.ts';
import { shopfront } from './parts/shopfront.ts';

/** What the shader is told of each pane's size: metres of a home's window, below 0 along the wall where one sees into a room, 0 for the rest. */
function told(draw: (w: Wall, m: MeshBuilder) => void): number[][] {
    const m = new MeshBuilder(), w = Wall.between(m, new LocalFrame(0, 0, 0, 0), 0, 0, 12, 0, 0, 1);
    draw(w, m);
    const seen = new Set<string>();
    for (let v = 0; v < m.pos.length / 3; v++) if (m.fb[v * 4] === 10) seen.add(`${m.fa[v * 4 + 2]!.toFixed(2)},${m.fa[v * 4 + 3]!.toFixed(2)}`);
    return [...seen].map((s) => s.split(',').map(Number));
}

test('a large pane has a room behind it, a window and a home have none', () => {
    assert.deepEqual(told((w) => w.pane(1, 3, 0.4, 2.6, -0.1)), [[-2, 2.2]]);
    assert.deepEqual(told((w) => w.pane(1, 2.2, 1, 2.3, -0.1)), [[0, 0]]);
    assert.deepEqual(told((w) => w.pane(1, 3, 0.4, 2.6, -0.1, 0.5, true)), [[2, 2.2]]);
    const c = new Color('#333333');
    const front = told((w, m) => shopfront(m, w, 0, 12, { y0: 0, glassTop: 2.6, band0: 2.8, band1: 3.3, frame: c, band: c, panel: c }));
    assert.ok(front.length > 0 && front.every(([w, h]) => w! < -2 && Math.abs(h! - 2.2) < 0.01));
    // a door's glazed leaf too, and a home's front door not
    assert.deepEqual(told((w) => w.door(4, 0, 1, 2.3, { colour: c, casing: c, glazed: 0.9 }))[0]![0]! < 0, true);
    assert.deepEqual(told((w) => w.door(4, 0, 1, 2.1, { colour: c, casing: c, glazed: 0.5 })), [[0, 0]]);
});
