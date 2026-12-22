import { expect, test } from 'vitest';
import type { GenBuilding, GenTile, XZ } from '@elmhood/town-kit';
import { siteOf } from './site.ts';

const box = (id: string, x: number, z: number, area = 100): GenBuilding => ({
    id, kind: 'detached', area, footprint: [[x - 5, z - 5], [x + 5, z - 5], [x + 5, z + 5], [x - 5, z + 5]] as XZ[], base: 100, height: 3, levels: 1, rect: 1, roof: { shape: 'gabled', height: 2 },
    obb: { cx: x, cz: z, len: 10, wid: 10, angle: 0 }, heightSource: 'default',
} as unknown as GenBuilding);
const road = (kind: string, width: number, z: number) => ({ kind, width, pts: [[-50, z], [50, z]] });
/** Where the house at (0, 0) looks, in a tile with these roads and other houses. */
const looks = (roads: object[], others: GenBuilding[] = [], house = box('w1', 0, 0)) =>
    siteOf({ buildings: [house, ...others], roads, areas: [], trees: [], props: [], rails: [] } as unknown as GenTile).door(house).street;
const path = road('path', 1.5, -12), street = (z: number) => road('residential', 6.5, z);

test('a home looks to its street, not to a path nearer behind it', () => {
    expect(looks([path, street(20)])).toEqual([0, 20]);
    expect(looks([road('cycleway', 2.5, -12), street(20)])).toEqual([0, 20]);
});
test('but to its path when the street is far off or behind another house', () => {
    expect(looks([path])).toEqual([0, -12]);
    expect(looks([path, street(40)])).toEqual([0, -12]);
    expect(looks([path, street(30)], [box('w2', 0, 17)])).toEqual([0, -12]);
});
test('a shed in between hides no street; a big building looks to what is nearest', () => {
    expect(looks([path, street(30)], [box('w2', 0, 17, 20)])).toEqual([0, 30]);
    expect(looks([path, street(20)], [], { ...box('w1', 0, 0, 900), kind: 'apartments' } as GenBuilding)).toEqual([0, -12]);
});
