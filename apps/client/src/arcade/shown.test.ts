import { describe, expect, it } from 'vitest';
import { arcadeShows, DROP, LOAD, REACH, sightOf } from './shown.ts';

// Lokstallarna's middle door: its yaw faces in (west), so the turntable and the way in are east of it
const door = { x: -131.5, z: 409.3, yaw: 1.359 }, floor = 143;
const at = (x: number, z: number, y = floor + 1.7, inside = false) => sightOf(door, floor, x, y, z, inside);
const out = (m: number): [number, number] => [door.x + Math.sin(door.yaw) * m, door.z + Math.cos(door.yaw) * m];

describe('what of the arcade is drawn', () => {
    it('before its doors, within reach: yes; farther off: no', () => {
        expect(arcadeShows(at(...out(25)), false)).toBe(true);
        expect(arcadeShows(at(...out(REACH - 1)), false)).toBe(true);
        expect(arcadeShows(at(...out(REACH + 1)), false)).toBe(false);
    });
    it('behind its back wall or beside its front line: no, however near', () => {
        expect(arcadeShows(at(...out(-30)), false)).toBe(false);
        expect(arcadeShows(at(...out(-5)), false)).toBe(false);
    });
    it('inside: yes, wherever (behind the doors\' line, on a stage)', () => {
        expect(arcadeShows(at(...out(-20), floor + 1.5, true), false)).toBe(true);
    });
    it('from its roof or the sky above the square: no; from the square: yes', () => {
        expect(arcadeShows(at(...out(10), floor + 12), false)).toBe(false);
        expect(arcadeShows(at(...out(10), floor - 5), false)).toBe(false);
        expect(arcadeShows(at(...out(10), floor + 0.5), false)).toBe(true);
    });
    it('once shown it stays a little farther, so it doesn\'t flicker on the line', () => {
        const p = at(...out(REACH + 3));
        expect(arcadeShows(p, false)).toBe(false);
        expect(arcadeShows(p, true)).toBe(true);
    });
    it('made before it shows, let go only far off', () => {
        const p = at(...out(REACH + 10));
        expect(arcadeShows(p, false)).toBe(false);
        expect(arcadeShows(p, false, LOAD)).toBe(true);
        expect(LOAD).toBeLessThan(DROP);
    });
});
