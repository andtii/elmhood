import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StreetGround, STREET, type XZ } from './street.ts';

// An east-west street (8 m wide) along z = 0, and a north-south street (6 m) along x = 0 that
// meets it at a T from the north (z < 0). A zebra crossing over the east-west street at x = 40.
const ew = { pts: [[-100, 0], [100, 0]] as XZ[], width: 8, street: 'Storgatan' };
const ns = { pts: [[0, 0], [0, -100]] as XZ[], width: 6, street: 'Kyrkogatan' };
const house: XZ[] = [[60, 8], [80, 8], [80, 20], [60, 20]];
const g = new StreetGround({ bands: [ew, ns], crossings: [[40, 0]], buildings: [{ footprint: house }] });
const edge = 4 + STREET.clear; // half width + clearance

test('a point already on the pavement stays where it is', () => {
  assert.deepEqual(g.place([-50, 5.5]), [-50, 5.5]);
  assert.deepEqual(g.place([-50, -6]), [-50, -6]);
});

test('a tree inside the carriageway goes just outside the kerb on its own side, same place along', () => {
  const south = g.place([-50, 1.2])!;
  assert.equal(south[0], -50);
  assert.ok(south[1] >= edge && south[1] < edge + 0.05, `z ${south[1]}`);
  const north = g.place([-50, -3.9])!;
  assert.equal(north[0], -50);
  assert.ok(north[1] <= -edge && north[1] > -edge - 0.05, `z ${north[1]}`);
});

test('a tree growing out of the kerb is moved back onto the pavement', () => {
  const p = g.place([-30, 4.1])!;
  assert.equal(p[0], -30);
  assert.ok(p[1] >= edge && p[1] < edge + 0.05);
});

test('a bin on a zebra crossing leaves both the road and the crossing', () => {
  const p = g.place([40.5, 0.4])!;
  assert.ok(p, 'kept');
  assert.ok(g.clearance(p[0], p[1]) >= STREET.clear - 1e-6, 'off the carriageway');
  assert.ok(!g.onCrossing(p[0], p[1]), 'off the crossing');
  assert.ok(p[1] > 0, 'same side of the street');
  assert.ok(Math.hypot(p[0] - 40.5, p[1] - 0.4) < 6, 'moved only a little');
  // crossing signs are meant to stand there: just out of the road
  const sign = g.place([40, 3], { crossingOk: true })!;
  assert.deepEqual([sign[0], sign[1] >= edge], [40, true]);
});

test('near a junction: a point in the rounded corner goes to the corner of the pavement', () => {
  // 1 m beyond both carriageway edges is still inside the corner's rounding
  const p0: XZ = [3 + 1, -4 - 1];
  assert.ok(g.clearance(p0[0], p0[1]) < STREET.clear);
  const p = g.place(p0)!;
  assert.ok(p && g.ok(p[0], p[1]));
  assert.ok(p[0] > 3 && p[1] < -4, 'stays in its corner');
  assert.ok(Math.hypot(p[0] - p0[0], p[1] - p0[1]) < 2);
});

test('a point in the middle of a junction is dropped', () => {
  assert.equal(g.place([0, -1]), null);
});

test('a point inside a building is dropped, one pushed into a building is not kept there', () => {
  assert.equal(g.place([70, 12]), null);
  // a narrow lane with a house right at its kerb: the move must find another spot or give up
  const lane = new StreetGround({ bands: [{ pts: [[0, 0], [40, 0]], width: 4, street: 'Gränd' }], crossings: [],
    buildings: [{ footprint: [[-50, 2.2], [50, 2.2], [50, 12], [-50, 12]] }, { footprint: [[-50, -2.2], [50, -2.2], [50, -12], [-50, -12]] }] });
  assert.equal(lane.place([20, 0.5]), null);
  // a courtyard is open ground
  const court = new StreetGround({ bands: [], crossings: [], buildings: [{ footprint: [[0, 0], [30, 0], [30, 30], [0, 30]], holes: [[[10, 10], [20, 10], [20, 20], [10, 20]]] }] });
  assert.deepEqual(court.place([15, 15]), [15, 15]);
  assert.equal(court.place([5, 5]), null);
});

test('a crossing node with no road near it marks nothing', () => {
  const none = new StreetGround({ bands: [], crossings: [[0, 0]], buildings: [] });
  assert.deepEqual(none.place([0, 0]), [0, 0]);
});

test('rails: nothing within the track clearance', () => {
  const r = new StreetGround({ bands: [], crossings: [], buildings: [], railDistance: (x) => Math.abs(x) });
  assert.deepEqual(r.place([5, 0]), [5, 0]);
  const p = r.place([1, 0])!;
  assert.ok(Math.abs(p[0]) >= STREET.rail && p[0] > 0);
});
