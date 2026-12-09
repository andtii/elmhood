import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frontageStrips } from './frontage.ts';
import { STREET } from '@elmhood/protocol';

type XZ = [number, number];
const town = { outer: [[-200, -200], [200, -200], [200, 200], [-200, 200]] as XZ[], holes: [] };
// a street along +x at z = 0, 7 m wide, pavements both sides
const street = (over: object = {}) => ({ id: 'w1:0', drivable: true, kind: 'residential', sidewalk: 'both', width: 7, pts: [[0, 0], [40, 0]] as XZ[], ...over });
// a building whose wall faces the street at z = zWall (right of travel along +x is +z)
const block = (id: string, zWall: number, kind = 'retail') => ({ id, kind, footprint: [[5, zWall], [35, zWall], [35, zWall + 10], [5, zWall + 10]] as XZ[] });
const edge0 = 3.5 + STREET.kerb + STREET.pavement;
const zs = (ring: XZ[]) => ring.map((p) => p[1]);

test('a town building set back behind the pavement gets paving up to its wall', () => {
    const s = frontageStrips({ edges: [street()], buildings: [block('b', 12)], builtUp: [town], keep: [] });
    assert.equal(s.length, 1);
    assert.equal(s[0].level, 'pavement');
    assert.ok(Math.min(...zs(s[0].ring)) < edge0 && Math.min(...zs(s[0].ring)) > edge0 - 0.2, 'starts at the pavement edge');
    assert.ok(Math.max(...zs(s[0].ring)) >= 12, 'reaches the wall');
});

test('a detached house keeps its front garden', () => {
    assert.equal(frontageStrips({ edges: [street()], buildings: [block('h', 12, 'house')], builtUp: [town], keep: [] }).length, 0);
});

test('a facade beyond the reach keeps the ground in front of it', () => {
    assert.equal(frontageStrips({ edges: [street()], buildings: [block('b', edge0 + 11)], builtUp: [town], keep: [] }).length, 0);
});

test('the paving never crosses another street', () => {
    const side = { id: 'w2:0', drivable: true, kind: 'residential', width: 5, pts: [[-10, 9], [50, 9]] as XZ[] };
    assert.equal(frontageStrips({ edges: [street(), side], buildings: [block('b', 13)], builtUp: [town], keep: [] }).length, 0);
});

test('mapped grass in front of the facade stays grass', () => {
    const lawn = { outer: [[0, 6], [40, 6], [40, 12], [0, 12]] as XZ[], holes: [] };
    assert.equal(frontageStrips({ edges: [street()], buildings: [block('b', 12)], builtUp: [town], keep: [lawn] }).length, 0);
});

test('a living street is paved at road level from its carriageway edge', () => {
    const s = frontageStrips({ edges: [street({ kind: 'living_street', sidewalk: undefined })], buildings: [block('b', 8)], builtUp: [town], keep: [] });
    assert.equal(s.length, 1);
    assert.equal(s[0].level, 'road');
    assert.ok(Math.min(...zs(s[0].ring)) < 3.5, 'starts at the carriageway edge');
});

test('a canopy does not stop the paving: it runs on under it to the wall', () => {
    const canopy = { id: 'c', kind: 'roof', footprint: [[5, 7], [35, 7], [35, 9], [5, 9]] as XZ[] };
    const s = frontageStrips({ edges: [street()], buildings: [canopy, block('b', 12)], builtUp: [town], keep: [] });
    assert.equal(s.length, 1);
    assert.ok(Math.max(...zs(s[0].ring)) >= 12);
});

test('a pedestrian street is paved at path level up to the facades', () => {
    const s = frontageStrips({ edges: [street({ kind: 'pedestrian', drivable: false, sidewalk: undefined, width: 5 })], buildings: [block('b', 8)], builtUp: [town], keep: [] });
    assert.equal(s.length, 1);
    assert.equal(s[0].level, 'walk');
});

test('a street without a pavement is paved at road level up to a shop, not up to a barn', () => {
    const bare = street({ sidewalk: undefined });
    const shop = frontageStrips({ edges: [bare], buildings: [block('s', 9, 'retail')], builtUp: [], keep: [] });
    assert.equal(shop.length, 1);
    assert.equal(shop[0].level, 'road');
    assert.equal(frontageStrips({ edges: [bare], buildings: [block('y', 9, 'yes')], builtUp: [], keep: [] }).length, 0);
});

test('a block of flats in town is paved up to its door, unless listed as having a front garden', () => {
    assert.equal(frontageStrips({ edges: [street()], buildings: [block('f', edge0 + 7, 'apartments')], builtUp: [town], keep: [] }).length, 1);
    assert.equal(frontageStrips({ edges: [street()], buildings: [block('f', edge0 + 7, 'apartments')], builtUp: [town], keep: [], gardens: new Set(['f']) }).length, 0);
});

test('flats with a shop inside are a shopfront: paved up to the door', () => {
    const s = frontageStrips({ edges: [street()], buildings: [block('f', edge0 + 7, 'apartments')], builtUp: [town], keep: [], shops: [[20, edge0 + 9]] });
    assert.equal(s.length, 1);
});
