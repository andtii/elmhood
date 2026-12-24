import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isOpen, parseHours, type TownPlace } from '@elmhood/protocol';
import { cleanWebsite, websiteOf, snapDoors, spreadDoors, buildPlaces, buildingOf, doorOf, placeKind, type PlaceBuilding, type PlaceSource } from './places.ts';
import { streetDoors } from './hand-doors.ts';
import { PLACES_FILE, TILES } from './paths.ts';
import { pointInRing, type XZ } from './osm.ts';

const box = (id: string, x: number, z: number, w = 20, d = 10): PlaceBuilding =>
  ({ id, kind: 'retail', tile: '+0_+0', area: w * d, footprint: [[x, z], [x + w, z], [x + w, z + d], [x, z + d]] });
const node = (tags: Record<string, string>, x: number, z: number, id = 'n1'): PlaceSource => ({ id, tags, p: [x, z] });
const street = { pts: [[-100, 30], [100, 30]] as XZ[] };

test('what counts as a place', () => {
  assert.deepEqual(placeKind({ name: 'Coop', shop: 'supermarket' }), { kind: 'grocery', type: 'supermarket' });
  assert.deepEqual(placeKind({ name: 'Kagan', amenity: 'cafe' }), { kind: 'cafe', type: 'cafe' });
  assert.deepEqual(placeKind({ name: 'Muff', shop: 'bakery', tourism: 'attraction' }), { kind: 'cafe', type: 'bakery' });
  assert.equal(placeKind({ shop: 'supermarket' }), null);                     // no name
  assert.equal(placeKind({ name: 'X', amenity: 'bench' }), null);
  assert.equal(placeKind({ name: 'X', shop: 'vacant' }), null);
  assert.equal(placeKind({ name: 'X', shop: 'pyrotechnics' }), null);
});

test('the building: round the point, else the nearest wall, else none', () => {
  const a = box('a', 0, 0), b = box('b', 24, 0);
  assert.equal(buildingOf(node({}, 5, 5), [a, b])?.id, 'a');
  assert.equal(buildingOf(node({}, 23, 5), [a, b])?.id, 'b');
  assert.equal(buildingOf(node({}, 5, 40), [a, b]), undefined);
  assert.equal(buildingOf(node({}, 23, 5), [a, box('shed', 22, 0, 0.5, 9)])?.id, 'a');   // never a shed that stands nearer
  // a school's grounds: the largest building on them
  const grounds: PlaceSource = { id: 'w9', tags: {}, p: [20, 5], ring: [[-5, -5], [60, -5], [60, 20], [-5, 20]] };
  assert.equal(buildingOf(grounds, [a, box('c', 24, 0, 30)])?.id, 'c');
  // but not its sports hall, unless that is all there is
  const school: PlaceSource = { ...grounds, tags: { amenity: 'school' } }, hall: PlaceBuilding = { ...box('c', 24, 0, 30), kind: 'sports_hall' };
  assert.equal(buildingOf(school, [a, hall])?.id, 'a');
  assert.equal(buildingOf(school, [hall])?.id, 'c');
});

test('the door: on the street side, near the point, facing out, whichever way the ring runs', () => {
  const a = box('a', 0, 0);
  for (const ring of [a.footprint, a.footprint.slice().reverse()]) {
    const d = doorOf(node({}, 4, 6), { ...a, footprint: ring }, [a], [street], [])!;
    assert.deepEqual(d, { x: 4, z: 10, nx: 0, nz: 1 });
  }
  // a mapped entrance close by wins over the point itself
  assert.equal(doorOf(node({}, 4, 6), a, [a], [street], [[7, 10]])!.x, 7);
  // never through a wall shared with the neighbour
  const next = box('n', 0, 10);
  assert.notEqual(doorOf(node({}, 4, 9), a, [a, next], [street], [])!.nz, 1);
});

test('doors close together on a wall are moved apart, and stay on it', () => {
  const a = box('a', 0, 0), at = (id: string, x: number): TownPlace => ({ id, name: id, kind: 'shop', type: 'clothes', x, z: 8, tile: '+0_+0', b: 'a', hours: 'off', door: { x, z: 10, nx: 0, nz: 1 } });
  const two = [at('p', 10), at('q', 11)], lone = { ...at('r', 3), door: { x: 20, z: 5, nx: 1, nz: 0 } };
  spreadDoors([...two, lone], [a]);
  assert.ok(Math.abs(two[1].door!.x - two[0].door!.x - 3.4) < 0.1, JSON.stringify(two.map((p) => p.door)));
  assert.deepEqual(two.map((p) => p.door!.z), [10, 10]);
  assert.equal(lone.door.x, 20);
  // more of them than the wall has room for: evenly along it
  const many = Array.from({ length: 10 }, (_, i) => at(`m${i}`, 19));
  spreadDoors(many, [a]);
  for (const p of many) assert.ok(p.door!.x > 0.5 && p.door!.x < 19.5);
  for (let i = 1; i < 10; i++) assert.ok(Math.abs(many[i].door!.x - many[i - 1].door!.x) > 1.5);
});

test('a place gets its hours, its address and its tile', () => {
  const [p] = buildPlaces([node({ name: 'Boden', shop: 'clothes', 'addr:street': 'Köpmangatan', 'addr:housenumber': '2' }, 4, 6)], [box('a', 0, 0)], [street], [], () => true);
  assert.equal(p.b, 'a');
  assert.equal(p.tile, '+0_+0');
  assert.equal(p.address, 'Köpmangatan 2');
  assert.equal(p.guessed, true);
  assert.deepEqual(buildPlaces([node({ name: 'Boden', shop: 'clothes' }, 4, 6)], [], [], [], () => false), []);
});

test('town/places.gen.json: every building exists in its tile, doors are on their walls, hours can be read', () => {
  const { places } = JSON.parse(readFileSync(PLACES_FILE, 'utf8')) as { places: TownPlace[] };
  assert.ok(places.length > 200, `${places.length} places`);
  assert.equal(new Set(places.map((p) => p.id)).size, places.length);
  const tiles = new Map<string, Map<string, XZ[]>>();
  for (const p of places) {
    assert.ok(parseHours(p.hours), `${p.name}: ${p.hours}`);
    if (!p.b) continue;
    if (!tiles.has(p.tile)) {
      const t = JSON.parse(readFileSync(join(TILES, p.tile, 'tile.gen.json'), 'utf8'));
      tiles.set(p.tile, new Map(t.buildings.map((b: PlaceBuilding) => [b.id, b.footprint])));
    }
    const ring = tiles.get(p.tile)!.get(p.b);
    assert.ok(ring, `${p.name}: no building ${p.b} in ${p.tile}`);
    if (!p.door) continue;
    const { x, z, nx, nz } = p.door;
    assert.ok(Math.abs(Math.hypot(nx, nz) - 1) < 0.01);
    // a hand-detailed building's own door may stand in or out of the footprint
    const own = existsSync(join(TILES, p.tile, 'buildings', p.b, 'building.tsx'));
    const by = (d: number) => pointInRing([x + nx * d, z + nz * d], ring);
    if (own && (by(-3) || by(0) || by(3))) continue;
    assert.ok(pointInRing([x - nx * 0.1, z - nz * 0.1], ring) && !pointInRing([x + nx * 0.1, z + nz * 0.1], ring), `${p.name}: its door is on the wall`);
  }
  for (const name of ['Coop Älmhult', 'Systembolaget', 'Älmhults Bibliotek', 'Lindex']) {
    const p = places.find((q) => q.name === name);
    assert.ok(p?.door && !p.guessed, name);
  }
});

test('a place in a hand-detailed building gets its nearest real door, one each', () => {
  const place = (id: string, x: number): TownPlace => ({ id, name: id, kind: 'shop', type: 'x', x, z: 0, tile: '+0_+0', hours: '', b: 'w1', door: { x, z: 0, nx: 0, nz: 1 } });
  const real = (x: number, glazed = 0.8) => ({ x, z: 0.1, nx: 0, nz: 1, glazed });
  const places = [place('a', 0), place('b', 3), place('far', 40)];
  snapDoors(places, new Map([['w1', [real(1), real(2, 0), real(4.5)]]]));
  assert.deepEqual(places.map((p) => p.door!.x), [1, 4.5, 40]);
});

test('neighbouring shops get the real doors nearest their own points, not the door OSM maps for the corner', () => {
  // Norra Esplanaden 6: the bank's found door is the building's corner entrance, next to the optician's two doors
  const shop = (id: string, x: number, door: number): TownPlace => ({ id, name: id, kind: 'shop', type: 'x', x, z: -4, tile: '+0_+0', hours: '', b: 'w1', door: { x: door, z: 0, nx: 0, nz: 1 } });
  const real = (x: number) => ({ x, z: 0, nx: 0, nz: 1, glazed: 0.85 });
  const optician = shop('optician', 1, 3.2), bank = shop('bank', 8, 0);
  snapDoors([optician, bank], new Map([['w1', [real(0), real(3.2), real(7)]]]));
  assert.equal(bank.door!.x, 7);
  assert.ok(optician.door!.x === 0 || optician.door!.x === 3.2);
  // one doorway recorded twice is one door: two shops don't both get it
  const a = shop('a', 0, 0), b = shop('b', 1, 1);
  snapDoors([a, b], new Map([['w1', [real(0.5), real(0.6), real(9.5)]]]));
  assert.notEqual(Math.round(a.door!.x), Math.round(b.door!.x));
});

test('websites: made one http(s) address, the hand list first', () => {
  assert.equal(cleanWebsite('https://www.ikea.se/'), 'https://www.ikea.se/');
  assert.equal(cleanWebsite('elmhult.se'), 'https://elmhult.se/');
  assert.equal(cleanWebsite(' http://a.se/x ; https://b.se '), 'http://a.se/x');
  for (const bad of [undefined, '', 'mailto:a@b.se', 'javascript:alert(1)', 'localhost', 'a b.se', 'https://u:p@a.se']) {
    assert.equal(cleanWebsite(bad), undefined, String(bad));
  }
  assert.equal(websiteOf('n1', { website: 'a.se', 'contact:website': 'b.se' }, {}), 'https://a.se/');
  assert.equal(websiteOf('n1', { 'contact:website': 'b.se' }, {}), 'https://b.se/');
  assert.equal(websiteOf('n1', { url: 'c.se' }, {}), 'https://c.se/');
  assert.equal(websiteOf('n1', { website: 'a.se' }, { n1: 'https://hand.se/' }), 'https://a.se/');   // OSM first
  assert.equal(websiteOf('n1', {}, { n1: 'https://hand.se/' }), 'https://hand.se/');                  // the hand list fills in
  assert.equal(websiteOf('n1', { website: 'wrong.se' }, { n1: null }), undefined);
  assert.equal(websiteOf('n1', {}, {}), undefined);
});

test('a place keeps its website', () => {
  const [p] = buildPlaces([node({ name: 'Kagan', amenity: 'cafe', website: 'kagan.se' }, 5, 5)], [box('a', 0, 0)], [street], [], () => true);
  assert.equal(p.website, 'https://kagan.se/');
});

test('a place whose own site says its hours has them, until OSM does', () => {
  const pub = (tags: Record<string, string>) => buildPlaces([node({ name: 'Two Guys gastro pub', amenity: 'restaurant', ...tags }, 5, 5, 'n13141363447')], [box('a', 0, 0)], [street], [], () => true)[0];
  const p = pub({});
  assert.equal(p.hours, 'Tu-Th 16:00-23:00; Fr-Sa 16:00-01:00');
  assert.equal(p.guessed, undefined);
  assert.equal(p.address, 'Norra Esplanaden 16A');
  // Wednesday evening and the hour after midnight that belongs to Friday; not Monday (day 0)
  assert.deepEqual([{ day: 2, min: 1200 }, { day: 5, min: 30 }, { day: 0, min: 1200 }].map((at) => isOpen(p, at)), [true, true, false]);
  assert.equal(pub({ opening_hours: 'Mo-Su 10:00-12:00' }).hours, 'Mo-Su 10:00-12:00');
});

test('the doors into a hall from the street are doors of its building, those between its rooms are not', () => {
  const ring: XZ[] = [[0, 0], [20, 0], [20, 10], [0, 10]];
  const floor: XZ[] = [[1, 4], [9, 4], [9, 9.5], [1, 9.5]];
  const door = (x: number, z: number, along: [number, number, number]) => ({ centre: [x, 3, z] as [number, number, number], along, width: 1.5, height: 2.3 });
  for (const s of [1, -1]) {
    const found = streetDoors([{ floor, doors: [door(5, 9.7, [s, 0, 0]), door(9.1, 6, [0, 0, s])] }], ring);
    assert.deepEqual(found.map((d) => [d.x, d.z, d.nx + 0, d.nz]), [[5, 9.7, 0, 1]]);
  }
  // another building's
  assert.equal(streetDoors([{ floor, doors: [door(5, 9.7, [1, 0, 0])] }], [[30, 0], [40, 0], [40, 10], [30, 10]]).length, 0);
});

test('a church gets its main door under the tower, not the sacristy door nearer its point', () => {
  // Virestads kyrka: the place's point near the south wall, the sacristy door there, the main door 25 m off at the west
  const church: TownPlace = { id: 'w1', name: 'kyrka', kind: 'church', type: 'place_of_worship', x: 0, z: 0, tile: '+0_+0', hours: '', b: 'w1', door: { x: 2, z: 3, nx: 0, nz: 1 } };
  const sacristy = { x: 2, z: 3, nx: 0, nz: 1, glazed: 0 }, main = { x: -25, z: 0, nx: -1, nz: 0, glazed: 0, main: true };
  snapDoors([church], new Map([['w1', [sacristy, main]]]));
  assert.deepEqual(church.door, { x: -25, z: 0, nx: -1, nz: 0 });
  // without the flag the same door is too far (SNAP) and the sacristy's is kept
  const plain = { ...church, door: { x: 2, z: 3, nx: 0, nz: 1 } };
  snapDoors([plain], new Map([['w1', [sacristy, { ...main, main: false }]]]));
  assert.deepEqual(plain.door, { x: 2, z: 3, nx: 0, nz: 1 });
  // two places in the building: the one nearer the main door takes it, the other keeps a door near its own point
  const hall: TownPlace = { ...church, id: 'n2', name: 'hall', kind: 'shop', type: 'x', x: -20, door: { x: -25, z: 0, nx: -1, nz: 0 } };
  const c2 = { ...church, door: { x: 2, z: 3, nx: 0, nz: 1 } };
  snapDoors([c2, hall], new Map([['w1', [sacristy, main]]]));
  assert.equal(hall.door!.x, -25);
  assert.equal(c2.door!.x, 2);
});
