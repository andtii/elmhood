import { describe, expect, it } from 'vitest';
import { SIT_TOP } from '../seats/types.ts';
import { seatNear, upSpots } from '../seats/pick.ts';
import { BODEGA, fromHut, hands, REST_S, roundAt, SONG_S, LOUNGERS, PARASOLS, PLAYER, songAt, songClear, songPan, STOOLS, strandSeats } from './lido.ts';
import { edge, MID, offStrand, rise, SHORE, SHORE_OUT } from './place.ts';

const seats = strandSeats((x, z) => rise(x - MID.x, z - MID.z));

describe('the bodega, the loungers and the man at the synth', () => {
    const all = [...LOUNGERS, ...STOOLS, PLAYER, ...PARASOLS, ...[-1, 1].flatMap((a) => [-1, 1].map((b) => fromHut(a * BODEGA.w, b * BODEGA.d)))];
    it('stand on the dry sand, clear of the way home and of where one comes out', () => {
        for (const p of all) {
            expect(offStrand(MID.x + p.u, MID.z + p.v)).toBe(0);
            expect(p.v - edge(p.u)).toBeGreaterThan(4);
            expect(Math.hypot(MID.x + p.u - SHORE.x, MID.z + p.v - SHORE.z)).toBeGreaterThan(3.5);
            expect(Math.hypot(MID.x + p.u - SHORE_OUT.x, MID.z + p.v - SHORE_OUT.z)).toBeGreaterThan(8);
        }
    });
    it('each seat has a name of its own, is within reach from beside it, and its sitter is not under the ground', () => {
        expect(new Set(seats.map((s) => s.key)).size).toBe(LOUNGERS.length + STOOLS.length);
        for (const s of seats) {
            expect(s.h).toBeGreaterThanOrEqual(SIT_TOP - 0.05);
            const side = upSpots(s)[2]!;
            expect(seatNear(seats, side[0], s.y, side[1], (k) => k !== s.key)?.key).toBe(s.key);
            expect(seatNear([s], side[0], s.y, side[1], () => true)).toBeNull();
        }
    });
    it('his hands stay on the keys, never crossed', () => {
        for (let t = 0; t < 150; t += 0.031) {
            const h = hands(t);
            expect(h.rx - h.lx).toBeGreaterThan(0.15);
            expect(Math.max(Math.abs(h.rx), Math.abs(h.lx))).toBeLessThan(0.48);
            expect(Math.min(h.ry, h.ly)).toBeGreaterThanOrEqual(0);
        }
    });
    it('the song is louder the nearer him, never gone, and comes from his side', () => {
        expect(songAt(0)).toBe(1);
        // as one comes out: there, but some way off; half way up to him twice as loud
        const far = Math.hypot(MID.x + PLAYER.u - SHORE_OUT.x, MID.z + PLAYER.v - SHORE_OUT.z);
        expect(songAt(far)).toBeGreaterThan(0.2);
        expect(songAt(far)).toBeLessThan(0.35);
        expect(songAt(far / 2)).toBeGreaterThan(songAt(far) * 1.8);
        expect(songAt(80)).toBeGreaterThan(0.12);
        expect(songClear(far)).toBeLessThan(songClear(3) / 2);
        expect(songPan(10, 0, 0)).toBeGreaterThan(0.5);    // looking north, he is to the east
        expect(songPan(10, 0, Math.PI)).toBeLessThan(-0.5);
        expect(songPan(0, 0, 1)).toBe(0);
    });
});

it('the song goes round and round by the shared clock: the same place in it for all, a few seconds still between', () => {
    const round = (SONG_S + REST_S) * 1000, at = roundAt(1_800_000_000_000);
    // whoever comes in later is in the same round
    for (const s of [0, 1, 60, 154]) expect(roundAt(at + s * 1000)).toBe(at);
    for (const s of [SONG_S + 0.1, SONG_S + REST_S - 0.1, SONG_S + REST_S + 0.1]) expect(roundAt(at + s * 1000)).toBeCloseTo(at + round, 0);
    expect(REST_S).toBeGreaterThan(2);
    expect(REST_S).toBeLessThan(10);
});
