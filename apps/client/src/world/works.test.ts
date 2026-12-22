import { beforeEach, expect, it } from 'vitest';
import { Color } from 'three';
import { handDoors, makeSite, rollers, steelDoor, works, type GenBuilding } from '@elmhood/town-kit';

const g = { id: 'w1', footprint: [[-10, -5], [10, -5], [10, 5], [-10, 5]], base: 11, ground: 10, height: 5, obb: { cx: 0, cz: 0, len: 20, wid: 10, angle: 0 } } as unknown as GenBuilding;
const c = new Color('#888888');
beforeEach(() => handDoors.clear());

it('a works\' door stands on the ground where that is higher than its floor, else on the floor', () => {
    // the land rises 1 m towards +x: the floor lies half way up
    const site = makeSite(g, (x) => 10.5 + x / 20);
    const { floor } = works(site, {
        eave: 5, street: [0, -50], bands: [{ y0: 0, y1: 5, skin: 'metal', colour: c }], roof: { kind: 'flat', colour: c, fascia: c },
        open: (w, side) => { if (side === 'front') { steelDoor(w, 3, c); steelDoor(w, w.len - 3, c); steelDoor(w, 10, c, 1, 2.1, 0, 0.7); rollers(w, 1, 3, 3, c, 5, 9); } },
    });
    const doors = [...handDoors.values()].sort((p, q) => p.x - q.x);
    expect(floor).toBeCloseTo(-0.5);
    expect(doors.map((d) => d.x)).toEqual([-7, 0, 7].map((v) => expect.closeTo(v, 1)));
    expect(doors[0]!.y).toBeCloseTo(10.5);                       // the ground is lower: on the floor
    expect(doors[1]!.y).toBeCloseTo(11.2);                       // where its building says
    expect(doors[2]!.y - (10.5 + 7.5 / 20)).toBeCloseTo(0.03);   // on the ground at its higher side
});
