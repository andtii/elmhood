import { expect, test } from 'vitest';
import { AGAIN_MS, canFollow, FAR, followStep, gate, goneWhy, GO, isFar, KEEP, lastSpot, NEAR, nearest, RUN_AT, type Gate } from './follow.ts';

const at = (x: number, z: number, y = 0) => ({ x, y, z });
const e = (x: number, z: number, vx = 0) => ({ x, y: 0, z, vx, vz: 0 });
const ok: Gate = { friend: true, blocked: false, busy: false, hiding: false, jumpWait: 0, sinceJump: Infinity, settled: true };

test('one may follow the nearest player close by, not one far off or a floor up', () => {
    const me = at(0, 0);
    const a = { id: 1, name: 'Anna', ...at(3, 0) }, b = { id: 2, name: 'Erik', ...at(1, 1) }, c = { id: 3, name: 'Långt', ...at(NEAR + 1, 0) };
    expect(nearest(me, [a, b, c])?.name).toBe('Erik');
    expect(nearest(me, [a, c])?.name).toBe('Anna');
    expect(nearest(me, [c])).toBeNull();
    expect(nearest(me, [{ id: 4, name: 'Upp', ...at(1, 0, 4) }])).toBeNull();
});

test('walks after them, stops behind them, and does not start and stop at the same distance', () => {
    const me = at(0, 0), dt = 0.1;
    let s = followStep(me, 0, at(0, -10), dt, false);   // north is -z, yaw 0 faces north
    expect(s).toMatchObject({ yaw: 0, ahead: 1, run: true, far: false, walking: true });
    s = followStep(me, 0, at(0, -5), dt, false);
    expect(s.run).toBe(false);
    expect(RUN_AT).toBeGreaterThan(5);
    const mid = at(0, -(KEEP + GO) / 2);
    expect(followStep(me, 0, mid, dt, true).walking).toBe(true);
    expect(followStep(me, 0, mid, dt, false).walking).toBe(false);
    expect(followStep(me, 0, at(0, -1), dt, true)).toMatchObject({ ahead: 0, walking: false });
});

test('turns towards them a little at a time, mostly on the spot when they are behind', () => {
    const s = followStep(at(0, 0), 0, at(0, 10), 0.1, true);   // straight behind
    expect(Math.abs(s.yaw)).toBeCloseTo(0.5, 6);
    expect(s.ahead).toBeLessThan(0.5);
});

test('far ahead or a floor away is too far to walk after', () => {
    expect(followStep(at(0, 0), 0, at(0, -(FAR + 1)), 0.1, true).far).toBe(true);
    expect(followStep(at(0, 0), 0, at(0, -5, 6), 0.1, true).far).toBe(true);
});

test('(1) no following during a game, and the map\'s one jump a second holds', () => {
    expect(canFollow({ ...ok, busy: true })).toBe(false);
    expect(gate(false, { ...ok, busy: true })).toBe('busy');
    expect(gate(true, { ...ok, busy: true })).toBe('busy');           // no jump into a hiding place
    expect(gate(true, { ...ok, jumpWait: 400 })).toBe('wait');
    expect(gate(true, ok)).toBe('jump');
    expect(gate(false, ok)).toBe('go');
});

test('only friends follow each other: no button by a stranger, and it ends when one stops being friends', () => {
    const stranger = { ...ok, friend: false };
    expect(canFollow(stranger)).toBe(false);
    expect(canFollow(ok)).toBe(true);
    expect(gate(false, stranger)).toBe('unfriended');                 // close by, too
    expect(gate(true, stranger)).toBe('unfriended');
});

test('(4) blocking them ends it, and one can\'t start following someone one blocked', () => {
    expect(canFollow({ ...ok, blocked: true })).toBe(false);
    expect(gate(false, { ...ok, blocked: true })).toBe('blocked');
    expect(gate(true, { ...ok, blocked: true })).toBe('blocked');
});

test('a friend high up (the water tower, the balloon): after the jump one is still a floor away, so one stops', () => {
    const me = at(0, 0), up = at(1, -2, 40);
    expect(gate(followStep(me, 0, up, 0.1, true).far, ok)).toBe('jump');
    // the jump lands on the ground beside them: still 40 m below, a moment later
    expect(gate(followStep(at(2, -2), 0, up, 0.1, false).far, { ...ok, sinceJump: 1200 })).toBe('unreachable');
});

test('a friend on a bus that drives off after each jump: the second jump within a while stops it', () => {
    expect(gate(true, { ...ok, sinceJump: 6000 })).toBe('unreachable');
    expect(gate(true, { ...ok, sinceJump: AGAIN_MS + 1 })).toBe('jump');          // a long while later, again
    expect(gate(false, { ...ok, sinceJump: 500 })).toBe('go');                     // close: walking on is fine
});

test('a friend who jumps with the map: one aims where they last said, and only once they have stopped', () => {
    const me = at(0, 0);
    // two messages: here, then 160 m off (the map's jump): the drawn spot is still gliding between
    const samples = [{ t: 1000, e: e(1, 0) }, { t: 1066, e: e(154, -40) }];
    const just = lastSpot(samples, 1100)!;
    expect([just.x, just.z]).toEqual([154, -40]);                 // not somewhere on the way
    expect(just.settled).toBe(false);                             // only told once, a moment ago
    expect(isFar(me, just)).toBe(true);
    expect(gate(true, { ...ok, settled: just.settled })).toBe('wait');
    // told again there, or nothing new for a while: stopped, so jump there
    expect(lastSpot([...samples, { t: 1132, e: e(154, -40) }], 1140)!.settled).toBe(true);
    expect(lastSpot(samples, 1600)!.settled).toBe(true);
    expect(gate(true, ok)).toBe('jump');
    // still walking off: not yet
    expect(lastSpot([...samples, { t: 1132, e: e(154.5, -40, 1.4) }], 1140)!.settled).toBe(false);
    expect(lastSpot([], 0)).toBeNull();
});

test('gone from around one: "left town" only when the list of players says so', () => {
    expect(goneWhy(true, false)).toBe('left');
    expect(goneWhy(true, true)).toBe('away');                     // still in town, beyond 560 m
    expect(goneWhy(false, false)).toBe('away');                   // no fresh list: don't say they left
});

test('the one followed starts playing kurragömma: no button, and it ends, so nobody is led to their hiding place', () => {
    expect(canFollow({ ...ok, hiding: true })).toBe(false);
    expect(gate(false, { ...ok, hiding: true })).toBe('hiding');
    expect(gate(true, { ...ok, hiding: true })).toBe('hiding');
});
