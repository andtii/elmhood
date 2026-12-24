import { expect, test } from 'vitest';
import { recordPane, handPanes, type HandPane } from '@elmhood/town-kit';
import { roomEnds, roomGeometry, ROOMS_FAR, roomsBy, seesIn, type PaneShop } from './paneRooms.ts';
import { behindGlass } from './fronts.ts';

const pane = (x: number, o: Partial<HandPane> = {}): HandPane => ({ x, y: 150.4, z: 0, nx: 0, nz: 1, w: 2, h: 2.2, ...o });
const shop = (x: number, o: Partial<PaneShop> = {}): PaneShop => ({ x, y: 150, z: 0, open: true, kind: 'goods', ...o });

test('a pane is the nearest shop\'s, lit or dark with it, all along its front', () => {
    const rooms = roomsBy([pane(0), pane(6), pane(9), pane(30)], [shop(1), shop(10, { open: false, kind: 'tables' })], 0, 5);
    expect(rooms.map((r) => [r.kind, r.lit])).toEqual([['goods', 1], ['tables', 0], ['tables', 0], ['plain', expect.any(Number)]]);
    // no shop's: below 0, a number of its own that the hour is held against
    expect(rooms[3]!.lit).toBeLessThan(0);
    expect(rooms[3]!.lit).toBeGreaterThan(-1);
    expect(roomsBy([pane(30)], [], 0, 5)[0]!.lit).toBe(rooms[3]!.lit);
});

test('only large panes near by, and not those of the floor above', () => {
    expect([seesIn(2, 2.2), seesIn(0.6, 1.7), seesIn(1.2, 1.3), seesIn(0.6, 0.9)]).toEqual([true, true, false, false]);
    expect(roomsBy([pane(0, { h: 1.2 }), pane(ROOMS_FAR + 1)], [shop(0)], 0, 0)).toEqual([]);
    expect(roomsBy([pane(0, { y: 153.5 })], [shop(0)], 0, 0)[0]!.kind).toBe('plain');
});

test('a shop\'s door shows its room through smaller glass, another door doesn\'t', () => {
    const glass = pane(0, { w: 0.8, h: 1.25, y: 151 }), door = { x: 0.1, y: 150.2, z: 0.05, nx: 0, nz: 1, w: 1, h: 2.2, double: false, glazed: 0.6, colour: 0, way: false };
    expect([roomsBy([glass], [shop(0)], 0, 0, [door]).length, roomsBy([glass], [shop(0)], 0, 0).length, roomsBy([glass], [], 0, 0, [door]).length]).toEqual([1, 0, 0]);
});

test('its triangles face out of the wall, and the room runs on from one pane to the next', () => {
    const g = roomGeometry(roomsBy([pane(0), pane(2)], [shop(0)], 0, 5)), p = g.attributes.position!, room = g.attributes.aRoom!, i = g.index!.array;
    const at = (k: number) => [p.getX(i[k]!), p.getY(i[k]!), p.getZ(i[k]!)] as const, [a, b, c] = [at(0), at(1), at(2)];
    expect((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])).toBeGreaterThan(0);   // towards +z, as its wall
    expect(room.getX(1)).toBeCloseTo(room.getX(4), 5);   // one pane's right edge, the next one's left
    expect(room.getX(1) - room.getX(0)).toBeCloseTo(2, 5);
    expect(room.getZ(0)).toBeGreaterThan(room.getY(2));  // the ceiling lies over the pane
});

test('a pane says how high it is; what a place has behind the glass', () => {
    recordPane([1, 2, 3], [0, 0, 1], 2, 2.2);
    expect([...handPanes.values()].at(-1)).toMatchObject({ w: 2, h: 2.2 });
    expect((['shop', 'library', 'cafe', 'restaurant', 'hair', 'bank'] as const).map(behindGlass)).toEqual(['goods', 'goods', 'tables', 'tables', 'plain', 'plain']);
});

test('a room has side walls: a shop\'s one all along its panes, another\'s beside it, and nobody\'s no longer than a room is', () => {
    const a = shop(3), b = shop(12), of = (x: number, s?: PaneShop) => ({ pane: pane(x), kind: 'goods' as const, lit: 1, ...(s && { shop: s }) });
    // (a's three panes, b's right beside, then one of b's farther along than a room goes on)
    const list = [of(4, a), of(0, a), of(2, a), of(6.4, b), of(20, b)], ends = roomEnds(list);
    expect(ends[0]).toEqual(ends[1]); expect(ends[1]).toEqual(ends[2]);
    expect(ends[0]![0]).toBeCloseTo(-1.7, 5); expect(ends[0]![1]).toBeCloseTo(5.2, 5); expect(ends[3]![0]).toBeCloseTo(5.2, 5); expect(ends[3]![1]).toBeCloseTo(8.1, 5);
    expect(ends[4]![0]).toBeCloseTo(18.3, 5);
    // an office's front of 40 m
    const long = Array.from({ length: 16 }, (_, i) => of(i * 2.5)), rooms = roomEnds(long);
    rooms.forEach(([from, to], i) => { expect(from).toBeLessThanOrEqual(i * 2.5 - 1); expect(to).toBeGreaterThanOrEqual(i * 2.5 + 1); expect(to - from).toBeLessThan(10.5); });
    // and the panes round the corner have a room of their own
    expect(roomEnds([of(0, a), { ...of(0, a), pane: pane(2, { nx: 1, nz: 0, z: -3 }) }])[1]).not.toEqual(ends[0]);
});
