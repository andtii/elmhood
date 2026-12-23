// The buildings OSM lacks (lm-houses.ts), and that what is committed of them is only what may be.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { OsmData, XZ } from './osm.ts';
import { pointInRing, signedArea } from './osm.ts';
import { asArea, cutDrives, HALL, idOf, isOutbuilding, kindOf, liesOff, lineToRing, missing, onStreet, polygonsOf, Rings, shared, tidy } from './lm-houses.ts';
import { HAND_DRAWN } from './hand-drawn.ts';

const ROOT = join(import.meta.dirname, '../../..');
const rect = (x: number, z: number, w: number, d: number): XZ[] => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]];

/** A GeoPackage polygon as their files have it: header (with `env` doubles of box), WKB of `dims` numbers a point. */
function gpkg(rings: number[][][], env: 0 | 1, type: number): Uint8Array {
    const dims = rings[0]![0]!.length, b = new DataView(new ArrayBuffer(8 + env * 32 + 9 + rings.reduce((s, r) => s + 4 + r.length * dims * 8, 0)));
    b.setUint8(0, 0x47); b.setUint8(1, 0x50); b.setUint8(3, 1 | (env << 1));
    let o = 8 + env * 32;
    b.setUint8(o, 1); b.setUint32(o + 1, type, true); b.setUint32(o + 5, rings.length, true); o += 9;
    for (const r of rings) { b.setUint32(o, r.length, true); o += 4; for (const p of r) for (const v of p) { b.setFloat64(o, v, true); o += 8; } }
    return new Uint8Array(b.buffer);
}

test('a GeoPackage polygon: with and without a box, flat and with heights, its holes too', () => {
    const r = [[0, 0], [10, 0], [10, 5], [0, 0]], h = [[2, 1], [3, 1], [3, 2], [2, 1]];
    assert.deepEqual(polygonsOf(gpkg([r, h], 1, 3)), [[r, h]]);
    for (const type of [1003, 0x80000003]) assert.deepEqual(polygonsOf(gpkg([r.map((p) => [...p, 99])], 0, type)), [[r]]);
    assert.throws(() => polygonsOf(new Uint8Array([1, 2, 3, 4])), /not a GeoPackage/);
    assert.throws(() => polygonsOf(gpkg([r], 0, 2)), /not a polygon/);
});

test('what a building is, in the words the game knows', () => {
    assert.equal(kindOf('Bostad', 'Bostad;Småhus friliggande;12', 120), 'detached');
    assert.equal(kindOf('Bostad', 'Bostad;Flerfamiljshus', 400), 'apartments');
    assert.equal(kindOf('Bostad', '', 100), 'house');
    assert.deepEqual([10, 40, 100].map((a) => kindOf('Komplementbyggnad', '', a)), ['shed', 'garage', 'garages']);
    assert.equal(kindOf('Samhällsfunktion', 'Samhällsfunktion;Skola', 900), 'school');
    assert.equal(kindOf('Samhällsfunktion', 'Samhällsfunktion;Ospecificerad', 12), 'service');
    assert.equal(kindOf('Industri', '', 7), 'service');     // a fuel pump, a transformer: not a hall 7 m high
    assert.equal(kindOf('Industri', '', 300), 'industrial');
    assert.equal(kindOf('Something new', '', 50), 'yes');
});

test('how much two outlines share', () => {
    assert.ok(Math.abs(shared(rect(0, 0, 10, 10), rect(5, 0, 10, 10)) - 50) < 2);
    assert.equal(shared(rect(0, 0, 10, 10), rect(20, 0, 10, 10)), 0);
    assert.ok(Math.abs(new Rings([rect(0, 0, 5, 10), rect(5, 0, 5, 10)]).cover(rect(0, 0, 10, 10)) - 1) < 0.05);
});

test('only what OSM lacks: not a house drawn a metre off, but a shed close to one', () => {
    const list = missing([
        { ring: rect(1, 1, 10, 8), type: 'Bostad', use: '' },                   // OSM has it, a metre off
        { ring: rect(10.4, 0, 4, 4), type: 'Komplementbyggnad', use: '' },      // beside it, touching by less than a tenth
        { ring: rect(30, 0, 2, 2), type: 'Komplementbyggnad', use: '' },        // too small
        { ring: rect(60, 0, 12, 9), type: 'Bostad', use: '' }, { ring: rect(60, 0, 12, 9), type: 'Bostad', use: '' },   // twice in theirs
        { ring: rect(90, 0, 12, 9), type: 'Bostad', use: '' },                  // not wanted there
    ], [rect(0, 0, 10.7, 8)], (r) => r[0]![0] < 80);
    assert.deepEqual(list.map((h) => h.kind).sort(), ['house', 'shed']);
    assert.equal(new Set(list.map((h) => h.id)).size, 2);
});

test('a shed OSM has drawn metres off is the same shed, unless theirs has one under it too', () => {
    const osm = [rect(0, 0, 4, 4)], beside = { ring: rect(4.5, 0, 4, 4.5), type: 'Komplementbyggnad', use: '' };
    assert.equal(missing([beside], osm, () => true).length, 0);
    assert.equal(missing([beside, { ring: rect(0.5, 0.5, 4, 4), type: 'Komplementbyggnad', use: '' }], osm, () => true).length, 1);
    assert.equal(missing([{ ...beside, ring: rect(4.5, 0, 12, 8) }], osm, () => true).length, 1);     // a house beside it
    assert.equal(missing([{ ...beside, ring: rect(14, 0, 4, 4) }], osm, () => true).length, 1);       // the neighbour's
});

test('what stands over the pumps is an open roof, the shop beside them is not', () => {
    const list = missing([{ ring: rect(0, 0, 10, 8), type: 'Komplementbyggnad', use: '' }, { ring: rect(2, 10, 10, 8), type: 'Verksamhet', use: '' }, { ring: rect(40, 0, 10, 8), type: 'Komplementbyggnad', use: '' }], [], () => true, [[5, 9]]);
    assert.deepEqual(list.map((h) => h.kind).sort(), ['commercial', 'garages', 'roof']);
});

test('an outline to the decimetre, without survey points along a wall; its id is where it stands', () => {
    assert.deepEqual(tidy([[0.04, 0], [5, 0.06], [10, 0], [10, 8], [0, 8]]).length, 4);
    assert.equal(tidy([[0, 0], [5, 0.6], [10, 0], [10, 8], [0, 8]]).length, 5);
    assert.equal(idOf(rect(10, -20, 4, 6)), 'lm120_-170');
    assert.equal(asArea({ id: 'lm1_1', kind: 'farm_auxiliary', ring: rect(0, 0, 9, 9) }).tags['roof:shape'], 'gabled');
});

test('how near a street comes to a house', () => {
    const r = rect(0, 0, 10, 10);
    assert.equal(lineToRing([[-5, 5], [15, 5]], r), 0);
    assert.equal(lineToRing([[-5, -3], [15, -3]], r), 3);
    assert.equal(lineToRing([[5, 5], [5, 6]], r), 0);
    assert.ok(lineToRing([[-50, -30], [-45, -30]], r) > 10);
});

test('the committed houses: an id, a kind and an outline, nothing else of anybody\'s, and each is in its tile', () => {
    let files = 0;
    // (Älmhult's own is in town/ itself)
    for (const key of ['', ...readdirSync(join(ROOT, 'town/areas'))]) {
        const f = join(ROOT, key ? join('town/areas', key) : 'town', 'houses.gen.json');
        if (!existsSync(f)) continue;
        files++;
        const all = JSON.parse(readFileSync(f, 'utf8')) as { houses: Record<string, unknown>[] };
        // what a tile draws by hand isn't among them (hand-drawn.ts)
        for (const h of all.houses) for (const d of HAND_DRAWN) assert.ok(!pointInRing(d.at, h.ring as XZ[]), `${h.id as string} is ${d.what}, which ${d.by} draws`);
        assert.deepEqual(Object.keys(all).sort(), ['generated', 'houses', 'note', 'of', 'source']);
        assert.equal(new Set(all.houses.map((h) => h.id)).size, all.houses.length);
        for (const h of all.houses) {
            assert.deepEqual(Object.keys(h).sort(), ['id', 'kind', 'ring']);
            assert.match(h.id as string, /^lm-?\d+_-?\d+$/);
            assert.match(h.kind as string, /^[a-z_]+$/);
            assert.equal(h.id, idOf(h.ring as XZ[]));
            assert.ok(Math.abs(signedArea(h.ring as XZ[])) >= 5.5, `${key} ${h.id as string}`);
        }
        const [x, z] = (all.houses[0]!.ring as XZ[])[0]!, tiles = [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => [Math.floor(x / 250) + i, Math.floor(-z / 250) + j]));
        const sign = (v: number) => (v < 0 ? `${v}` : `+${v}`);
        assert.ok(tiles.some(([i, j]) => { const t = join(ROOT, 'town/tiles', `${sign(i!)}_${sign(j!)}`, 'tile.gen.json'); return existsSync(t) && readFileSync(t, 'utf8').includes(`"${all.houses[0]!.id as string}"`); }), `${key}: build.ts hasn't run since`);
    }
    assert.ok(files > 0);
});

test('what is left out because a tile draws it by hand: the tile and the file are there', () => {
    for (const d of HAND_DRAWN) assert.ok(existsSync(join(ROOT, 'town/tiles', d.by)), `${d.what}: no ${d.by} any more: take the line out of hand-drawn.ts and run build-lm-houses`);
    assert.equal(new Set(HAND_DRAWN.map((d) => d.at.join())).size, HAND_DRAWN.length);
});

test('an outbuilding: one of theirs that nobody lives or works in', () => {
    assert.ok(isOutbuilding({ id: 'lm1_2', kind: 'shed' }) && isOutbuilding({ id: 'lm-1_2', kind: 'garages' }) && isOutbuilding({ id: 'lm1_2' }));
    assert.ok(!isOutbuilding({ id: 'lm1_2', kind: 'detached' }) && !isOutbuilding({ id: 'w12', kind: 'shed' }));
});

test('a hall of theirs stands where OSM still draws a drive through it; a house there does not', () => {
    const hall = rect(0, 0, 40, 30), house = rect(0, 0, 10, 10);
    const through: XZ[] = [[-10, 15], [50, 15]], garage: XZ[] = [[-10, 5], [5, 5]];
    assert.equal(onStreet(hall, [], [through]), false);
    assert.equal(onStreet(house, [], [[[-10, 5], [20, 5]]]), true);
    assert.equal(onStreet(house, [], [garage]), false);
    // a public road is never a reason to keep it
    assert.equal(onStreet(hall, [{ pts: through, r: 3 }], []), true);
});

/** A town of one way through one hall, for cutDrives. */
function town(kind: string, pts: XZ[], closed = false): OsmData {
    const nodePos = new Map<number, XZ>(pts.map((p, i) => [i + 1, p]));
    return { ways: [{ id: 'w7', tags: { highway: kind }, nodes: pts.map((_, i) => i + 1), pts, closed }], areas: [], points: [], nodePos };
}
const hallHouse = (ring: XZ[]) => ({ id: 'lm1', kind: 'industrial', ring });

test('a drive through a hall ends at its walls: two drives, each ending on a wall', () => {
    const osm = town('service', [[-10, 15], [20, 15], [50, 15]]);
    assert.deepEqual(cutDrives(osm, [hallHouse(rect(0, 0, 40, 30))]), ['w7']);
    assert.deepEqual(osm.ways.map((w) => [w.id, w.pts]), [['w7', [[-10, 15], [0, 15]]], ['w7-1', [[40, 15], [50, 15]]]]);
    // the points on the walls are new nodes, below OSM's ids, with their places
    assert.deepEqual(osm.ways.map((w) => w.nodes), [[1, -1], [-2, 3]]);
    assert.deepEqual([osm.nodePos.get(-1), osm.nodePos.get(-2)], [[0, 15], [40, 15]]);
});

test('a drive that ends inside a hall ends at its wall; one that passes by is left alone', () => {
    const osm = town('track', [[-10, 15], [10, 15]]);
    cutDrives(osm, [hallHouse(rect(0, 0, 40, 30))]);
    assert.deepEqual(osm.ways.map((w) => w.pts), [[[-10, 15], [0, 15]]]);
    const by = town('service', [[-10, -5], [50, -5]]);
    assert.deepEqual(cutDrives(by, [hallHouse(rect(0, 0, 40, 30))]), []);
    assert.equal(by.ways[0]!.pts.length, 2);
});

test('only drives and only halls: a public road, a footway and a house under 1000 m² keep what OSM has', () => {
    for (const kind of ['residential', 'unclassified', 'tertiary', 'footway']) {
        const osm = town(kind, [[-10, 15], [50, 15]]);
        assert.deepEqual(cutDrives(osm, [hallHouse(rect(0, 0, 40, 30))]), [], kind);
    }
    const small = town('service', [[-10, 5], [50, 5]]);
    assert.ok(HALL > 30 * 30);
    assert.deepEqual(cutDrives(small, [hallHouse(rect(0, 0, 30, 30))]), []);
});

test('whether to keep one is asked only of those OSM lacks, so the ones left out are named rightly', () => {
    const asked: number[] = [];
    missing([{ ring: rect(1, 1, 10, 8), type: 'Bostad', use: '' }, { ring: rect(60, 0, 12, 9), type: 'Bostad', use: '' }],
        [rect(0, 0, 10.7, 8)], (r) => { asked.push(Math.round(r[0]![0])); return true; });
    assert.deepEqual(asked, [60]);
});

test('how far their outline of the same house lies off: laid best on each other, and only where the shapes agree', () => {
    const ell: XZ[] = [[0, 0], [14, 0], [14, 6], [8, 6], [8, 12], [0, 12]], by = (r: XZ[], x: number, z: number) => r.map((p): XZ => [p[0] + x, p[1] + z]);
    const d = liesOff(ell, [by(ell, 40, 0), by([[0, 0], [7, 0], ...ell.slice(1)], 2.3, -1.1)])!;
    assert.ok(Math.hypot(d[0] - 2.3, d[1] + 1.1) < 0.15, String(d));
    // as large, but a box: another drawing of it, which says nothing of where it lies
    assert.equal(liesOff(ell, [by([[0, 0], [11, 0], [11, 12], [0, 12]], 1, 0)]), null);
});
