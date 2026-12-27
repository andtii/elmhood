import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { at, BAR_V, BAR_Y, DOOR, FRAME, freeLane, FRONT, LANES, nearGym, TURF_Y, yawOf } from './place.ts';

// vitest runs in apps/client: the town is two folders up
const tile = readFileSync(`${process.cwd()}/../../town/tiles/+4_-1/tile.tsx`, 'utf8');

test('the turf and the frame are where the tile draws them', () => {
    const say = 'the outdoor gym was moved in town/tiles/+4_-1/tile.tsx: write the same numbers in gym/place.ts';
    expect(tile, say).toContain(`new LocalFrame(${FRONT.x}, ${FRONT.z}, Math.atan2(${FRONT.dz}, ${FRONT.dx}), 0)`);
    expect(tile, say).toContain(`const [x, z] = P(${FRAME.u}, ${FRAME.v}), g = at(x, z, f.angle);`);
    expect(tile, say).toContain(`for (const v of [-${BAR_V}, ${BAR_V}]) bar(b.m, g.P(-2.4, v, ${BAR_Y}), g.P(2.4, v, ${BAR_Y})`);
    expect(tile, say).toContain(`patch(30.5, 40.5, 0.6, 8, TURF, ${TURF_Y})`);
});

test('every place is on the turf, clear of the posts and of the others', () => {
    const mid = at(0, 0), c = FRONT.dx / Math.hypot(FRONT.dx, FRONT.dz), s = FRONT.dz / Math.hypot(FRONT.dx, FRONT.dz);
    for (const l of LANES) for (const p of [l.bar, l.floor]) {
        const dx = p.x - mid.x, dz = p.z - mid.z, u = dx * c + dz * s, v = -dx * s + dz * c;
        expect(Math.abs(u)).toBeLessThan(5);
        expect(v).toBeGreaterThan(-2.4);
        expect(v + (p === l.floor ? 1.8 : 0)).toBeLessThan(5);        // (lying down one reaches out over it)
        for (const pu of [-2.4, 0, 2.4]) for (const pv of [-BAR_V, BAR_V]) expect(Math.hypot(u - pu, v - pv)).toBeGreaterThan(0.6);
        expect(nearGym(p.x, p.z)).toBe(true);
    }
    const all = LANES.flatMap((l) => [l.bar, l.floor]);
    all.forEach((p, i) => all.forEach((q, j) => { if (i !== j) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(1.1); }));
    expect(nearGym(DOOR.x, DOOR.z)).toBe(true);
    // facing out from the house: south
    expect(-Math.cos(yawOf('hang'))).toBeGreaterThan(0.9);
});

test('whoever comes gets a place nobody trains in, at the bar or on the turf', () => {
    expect(freeLane([])).toBe(0);
    expect(freeLane([LANES[0]!.bar])).toBe(1);
    expect(freeLane([LANES[0]!.floor, LANES[1]!.bar])).toBe(2);
    expect(freeLane(LANES.map((l) => l.bar))).toBeGreaterThanOrEqual(0);
});
