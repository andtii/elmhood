import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MeshBuilder } from './mesh-builder.ts';
import { footballGoal, hoopStand, tennisNet } from './pitch.ts';
import type { Yard } from './yard.ts';

const box = (make: (b: Yard) => void) => {
    const b = { m: new MeshBuilder(), solid: new MeshBuilder(), y: () => 0, month: 6 };
    make(b);
    const p = b.m.trimesh().vertices, of = (k: number) => [...p].filter((_, i) => i % 3 === k);
    return { x: Math.max(...of(0)), y: Math.max(...of(1)), z0: Math.min(...of(2)), z1: Math.max(...of(2)), n: b.m.triangles, solid: b.solid.triangles };
};
test('in real measures, solid, and not dear', () => {
    const goal = box((b) => footballGoal(b, 0, 0, 0)), hoop = box((b) => hoopStand(b, 0, 0, 0)), net = box((b) => tennisNet(b, 0, 0, 0));
    assert.ok(goal.x > 3.66 && goal.x < 3.9 && goal.y > 2.44 && goal.y < 2.6);
    assert.ok(net.x > 6.4 && net.x < 6.5 && net.y > 1.06 && net.y < 1.2);
    assert.ok(hoop.y > 3.9 && hoop.y < 4);
    for (const t of [goal, hoop, net]) { assert.ok(t.solid > 0); assert.ok(t.n < 450, `${t.n}`); }
});
test('a goal\'s net is behind it, a hoop\'s ring before its post', () => {
    const goal = box((b) => footballGoal(b, 0, 0, 0)), hoop = box((b) => hoopStand(b, 0, 0, 0));
    assert.ok(goal.z1 > 1.4 && goal.z0 > -0.1);
    assert.ok(hoop.z0 < -1.8 && hoop.z1 < 0.1);
});
