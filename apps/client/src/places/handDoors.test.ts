import { beforeEach, expect, test } from 'vitest';
import { Color } from 'three';
import { handDoors, LocalFrame, MeshBuilder, Wall, type DoorOptions } from '@elmhood/town-kit';

beforeEach(() => handDoors.clear());

/** What one door draws: the points in the plane of its leaf (0.1 m into the wall), inside the opening. */
function build(o: Partial<DoorOptions>) {
    const m = new MeshBuilder(), f = new LocalFrame(0, 0, 0, 0);
    const w = new Wall(m, f, 0, 0, 1, 0, 0, 1, 4);
    w.door(2, 0, 1, 2.1, { colour: new Color('#222222'), casing: new Color('#ffffff'), glazed: 0.8, ...o });
    return { triangles: m.triangles, hole: w.holes, door: [...handDoors.values()][0]! };
}

test('a door into a room is an opening: the client draws its leaf', () => {
    const shop = build({});
    handDoors.clear();
    const way = build({ way: true });
    expect(way.hole).toEqual(shop.hole);
    expect(way.door).toEqual({ ...shop.door, way: true });
    expect(shop.door.way).toBe(false);
    expect(way.triangles).toBeGreaterThan(0);
    expect(way.triangles).toBeLessThan(shop.triangles / 2);
});

test('a main door is recorded as the main one, and draws as any door', () => {
    const plain = build({});
    handDoors.clear();
    const main = build({ main: true });
    expect(main.door).toEqual({ ...plain.door, main: true });
    expect(plain.door.main).toBeUndefined();
    expect(main.triangles).toBe(plain.triangles);
});
