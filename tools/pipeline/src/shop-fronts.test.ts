// Paving before the towns' shops (shop-fronts.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { MOST, shopFronts, type FrontInput, type FrontPlace } from './shop-fronts.ts';
import type { XZ } from './osm.ts';

// a building from x 0 to 20 and z 0 to 10, its south wall (z 10) towards a street along z = road (6 m wide)
const house: XZ[] = [[0, 0], [20, 0], [20, 10], [0, 10]];
const shop = (id: string, x: number, kind = 'shop'): FrontPlace => ({ id, kind, b: 'w1', door: { x, z: 10, nx: 0, nz: 1 } });
const input = (o: Partial<FrontInput> & { road?: number } = {}): FrontInput => ({
  places: [shop('n1', 10)], buildings: new Map([['w1', house]]), footprints: [house],
  ways: [{ pts: [[-50, o.road ?? 18], [70, o.road ?? 18]], width: 6 }], barriers: [], water: [], height: () => 100, ...o,
});
const extent = (r: XZ[]) => ({ x0: Math.min(...r.map((p) => p[0])), x1: Math.max(...r.map((p) => p[0])), z0: Math.min(...r.map((p) => p[1])), z1: Math.max(...r.map((p) => p[1])) });

test('a shop gets paving from its wall to the street\'s edge, as wide as its front', () => {
    const [f, ...rest] = shopFronts(input());
    assert.equal(rest.length, 0);
    const e = extent(f.ring);
    assert.deepEqual([e.x0, e.x1], [6, 14]);                 // 4 m each side of the door
    assert.ok(Math.abs(e.z0 - 10.02) < 0.01 && Math.abs(e.z1 - 15.3) < 0.3, JSON.stringify(e));   // to the kerb at z 15, a little under it
});

test('shops side by side on one wall get one strip', () => {
    const fronts = shopFronts(input({ places: [shop('n1', 6), shop('n2', 13)] }));
    assert.equal(fronts.length, 1);
    assert.deepEqual([extent(fronts[0].ring).x0, extent(fronts[0].ring).x1], [2, 17]);
});

test('no paving where the street is farther than 16 m, a hedge stands in the way, or the ground falls away', () => {
    assert.equal(shopFronts(input({ road: 10 + MOST + 3 + 2 })).length, 0);
    assert.equal(shopFronts(input({ barriers: [[[-5, 13], [25, 13]]] })).length, 0);
    assert.equal(shopFronts(input({ height: (_x, z) => 100 - z * 0.3 })).length, 0);
    assert.equal(shopFronts(input({ water: [[[0, 12], [20, 12], [20, 14], [0, 14]]] })).length, 0);
});

test('only shops, cafés and the like get it, and only with a door on their building\'s wall', () => {
    assert.equal(shopFronts(input({ places: [shop('n1', 10, 'school')] })).length, 0);
    assert.equal(shopFronts(input({ places: [{ id: 'n1', kind: 'shop', b: 'w1' }] })).length, 0);
    assert.equal(shopFronts(input({ places: [{ ...shop('n1', 10), door: { x: 10, z: 30, nx: 0, nz: 1 } }] })).length, 0);
});

test('where the street runs at a slant the strip\'s outer edge follows it, with no steps', () => {
    // a footway 2 m wide from (-20, 12) to (40, 24): 2 m out at the west end of the front, more to the east
    const ways = [{ pts: [[-20, 12], [40, 24]] as XZ[], width: 2 }];
    const [f] = shopFronts(input({ ways, places: [shop('n1', 6), shop('n2', 14)] }));
    assert.ok(f, 'a strip');
    const outer = f.ring.slice(2);
    assert.ok(outer.length >= 10, `${outer.length} points on its outer edge`);
    // every point of the outer edge lies just inside the footway: it meets it all along
    for (const [x, z] of outer) {
        const zLine = 12 + ((x + 20) * 12) / 60;
        assert.ok(Math.abs(z - zLine) < 1.4, `${x}, ${z} against ${zLine.toFixed(2)}`);
    }
    // deeper where the footway is farther
    assert.ok(f.depth > 4 && f.depth < MOST);
});

test('fronts close together on one wall are one strip; a place left out by hand gets none', () => {
    assert.equal(shopFronts(input({ places: [shop('n1', 5), shop('n2', 16)] })).length, 1);       // 3 m apart
    assert.equal(shopFronts(input({ skip: new Set(['n1']) })).length, 0);
});

test('level with what it meets: a footway\'s level at a footway, raised like a pavement at a street with its kerb lowered before the door', () => {
    const [atStreet] = shopFronts(input());
    assert.equal(atStreet.level, undefined);
    assert.equal(atStreet.dips?.length, 1);
    assert.ok(Math.abs(atStreet.dips![0][0] - 10) < 0.01 && Math.abs(atStreet.dips![0][1] - 15.3) < 0.3, JSON.stringify(atStreet.dips));
    const [atFootway] = shopFronts(input({ ways: [{ pts: [[-50, 16], [70, 16]], width: 2, walk: true }] }));
    assert.equal(atFootway.level, 'walk');
    assert.equal(atFootway.dips, undefined);
    // a pavement (a paved area) at the end: raised, and no lowered kerb (there is no street there)
    const [atPavement] = shopFronts(input({ ways: [], paved: [[[-50, 15], [70, 15], [70, 18], [-50, 18]]] }));
    assert.equal(atPavement.level, undefined);
    assert.equal(atPavement.dips, undefined);
});
