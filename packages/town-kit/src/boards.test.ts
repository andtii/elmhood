import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Color } from 'three';
import { boardsOver, boardTop } from './boards.ts';
import { LocalFrame } from './hand.ts';
import { MeshBuilder } from './mesh-builder.ts';

test('boards fill the width, whole ones with a gap between them', () => {
  for (const wide of [0.3, 1, 1.35, 0.1]) {
    const b = boardsOver(wide);
    assert.equal(b[0]![0], 0);
    assert.ok(Math.abs(b.at(-1)![1] - wide) < 1e-9);
    for (let i = 1; i < b.length; i++) assert.ok(b[i]![0] > b[i - 1]![1] && b[i]![0] - b[i - 1]![1] < 0.02);
    if (wide >= 0.3) for (const [a, c] of b) assert.ok(c - a > 0.1 && c - a < 0.2);
  }
});

test('they cover the floor once and face up', () => {
  const m = new MeshBuilder();
  boardTop(m, new LocalFrame(0, 0, 0.4, 0), 0, 2, 0, 1, 0.5, new Color('#8a7256'));
  let area = 0;
  for (let i = 0; i < m.pos.length; i += 9) {
    const [ax, , az, bx, , bz, cx, , cz] = [...m.pos.slice(i, i + 9)] as [number, number, number, number, number, number, number, number, number];
    const up = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
    assert.ok(up > 0);
    area += up / 2;
  }
  assert.ok(Math.abs(area - 2) < 1e-6);
  assert.ok(m.triangles < 32);
});
