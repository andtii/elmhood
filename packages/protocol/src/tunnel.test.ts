// Köpmantunneln: the street and the cycle path under the railway.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KOPMANTUNNELN as T, along, inTunnel, onTunnel, tunnelEdge, tunnelFloor, tunnelHeight, tunnelLine, tunnelPath, tunnelPoint } from './tunnel.ts';

const [X0, X1] = T.ends;

test('a place and back', () => {
  for (let x = X0; x <= 107; x += 3.7) for (const u of [-4, 0, 6, 10]) {
    const q = onTunnel(...tunnelPoint(x, u));
    assert.ok(Math.abs(q.x - x) < 0.1 && Math.abs(q.u - u) < 0.05, `${x} ${u} -> ${q.x} ${q.u}`);
  }
});

test('the line goes through the map\'s points', () => {
  for (const [x, z] of T.line) assert.ok(Math.abs(tunnelLine(x).p[1] - z) < 1e-9);
});

test('a car gets down and up: no steeper than 11 %, and a van clears the slab', () => {
  for (let x = X0; x < X1; x += 0.5) {
    const [a, c] = [tunnelPoint(x, 0), tunnelPoint(x + 0.5, 0)], g = (tunnelFloor(x + 0.5) - tunnelFloor(x)) / Math.hypot(c[0] - a[0], c[1] - a[1]);
    assert.ok(Math.abs(g) < 0.11, `${x}: ${g}`);
  }
  for (let x = 27; x <= 61; x++) assert.ok(T.ceiling - tunnelFloor(x) > 3 && T.ceiling - tunnelPath(x) > 2.6);
});

test('across: road, low wall, cycle path, in that order', () => {
  for (let x = X0; x <= T.pathEast; x++) {
    const [s, l, i, n] = [T.south, T.low, T.inner, T.north].map((c) => along(c, x));
    assert.ok(s < -3 && l > 3 && i > l + 0.3 && n > i + 2.5, `${x}: ${s} ${l} ${i} ${n}`);
  }
});

test('edges and points', () => {
  assert.equal(tunnelEdge('w41978445:0'), 'road');
  assert.equal(tunnelEdge('w1:0'), null);
  assert.ok(tunnelHeight('path', 45, -263) > tunnelHeight('road', 45, -256));
  assert.ok(inTunnel(...tunnelPoint(40, 0)) && inTunnel(...tunnelPoint(40, 7)) && !inTunnel(...tunnelPoint(40, 12)) && !inTunnel(0, 0));
});
