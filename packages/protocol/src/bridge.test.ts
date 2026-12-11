import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HALLANDSBRON as B, UNDERPASS, bridgeHeight, bridgeOf, deckPoint, onBridge, underpassAt } from './bridge.ts';

const TOWN = new URL('../../../town/', import.meta.url);

test('Hallandsvägen rises to one crest over the tracks and falls again: no dip on the way', () => {
  let top = -Infinity, at = 0;
  for (let x = 160; x >= -362; x--) { const y = bridgeHeight(B, x); if (y > top) { top = y; at = x; } }
  assert.ok(at < B.screens[0] + 10 && at > B.screens[1], `the crest is over the tracks: x ${at}`);
  for (let x = 160; x > -362; x--) {
    const rise = bridgeHeight(B, x - 1) - bridgeHeight(B, x);
    assert.ok(x > at ? rise >= -1e-9 : rise <= 1e-9, `x ${x}: ${rise}`);
    assert.ok(Math.abs(rise) < 0.06, `no steeper than 6 %: x ${x}`);
  }
});

test('its deck is high over every track under it', () => {
  const rail = JSON.parse(readFileSync(new URL('rail.gen.json', TOWN), 'utf8')) as { edges: { pts: [number, number, number][] }[] };
  let under = 0;
  for (const e of rail.edges) for (const [x, y, z] of e.pts) {
    const p = onBridge(B, x, z);
    if (p.x > B.east || p.x < B.west || p.u < B.across.north || p.u > B.across.south) continue;
    under++;
    assert.ok(bridgeHeight(B, p.x) - y > 7.5, `${x}, ${z}: ${bridgeHeight(B, p.x) - y} m over the rail`);
  }
  assert.ok(under > 5, `${under} points of track under it`);
});

test('a point on the deck and its place on the axis agree', () => {
  for (const [x, u] of [[100, 5], [40, -8], [-30, 9], [-200, -3]]) {
    const [px, pz] = deckPoint(B, x, u), at = onBridge(B, px, pz);
    assert.ok(Math.abs(at.x - x) < 0.3 && Math.abs(at.u - u) < 0.1, `${x}, ${u} -> ${at.x}, ${at.u}`);
  }
  assert.equal(bridgeOf('w4451993:0'), B);
  assert.equal(bridgeOf('w70186143:0'), undefined);
});

test('the cycle tunnel lies under the road, its paths rise from it', () => {
  const [[x, z]] = UNDERPASS.lines[0];
  assert.equal(underpassAt(x, z).h, 138);
  assert.ok(bridgeHeight(B, onBridge(B, x, z).x) - 138 > 3.6);
  for (const l of UNDERPASS.lines) for (let i = 1; i < l.length; i++) assert.ok(l[i][2] >= l[i - 1][2]);
});
