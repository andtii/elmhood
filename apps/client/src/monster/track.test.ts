import { expect, test } from 'vitest';
import { inFrame, onTrack, onTrackArea, TRACK, TRUCK_BAYS } from './depot.ts';
import { GAP, JUMP_TOP, jumpHeight, JUMPS, tyres, WRECK, WRECKS } from './track.ts';
import { TRUCK } from './truck.ts';

test('the frame goes both ways, and the trucks stand on the track', () => {
    const p = onTrack(12, -5), f = inFrame(p.x, p.z);
    expect(f.a).toBeCloseTo(12, 6);
    expect(f.b).toBeCloseTo(-5, 6);
    for (const b of TRUCK_BAYS) expect(onTrackArea(b.x, b.z, -4)).toBe(true);
    expect(new Set(TRUCK_BAYS.map((b) => b.id)).size).toBe(TRUCK_BAYS.length);
});

test('a jump rises to its lip and drops behind it; a truck climbs it but not a wreck\'s side', () => {
    const j = JUMPS[0]!, lip = j.a + (j.way * j.len) / 2;
    expect(jumpHeight(j, j.a - j.way * (j.len / 2 + 0.1), j.b)).toBe(0);
    expect(jumpHeight(j, lip - j.way * 0.01, j.b)).toBeCloseTo(j.high, 1);
    expect(jumpHeight(j, lip + j.way * 0.2, j.b)).toBe(0);
    for (const k of JUMPS) expect(Math.atan2(k.high, k.len)).toBeLessThan(0.3);   // a slope, not a wall
    expect(WRECK.high).toBeLessThan(TRUCK.step);
    for (const k of JUMPS) expect(k.high).toBeLessThanOrEqual(JUMP_TOP);
    expect(JUMP_TOP).toBeLessThanOrEqual(TRUCK.boxUp - TRUCK.boxH);
    // the wrecks lie side by side, not on each other
    for (let i = 1; i < WRECKS.length; i++) expect(WRECKS[i]!.a - WRECKS[i - 1]!.a).toBeGreaterThan(WRECK.halfWid * 2);
});

test('everything is on the track, clear of the trucks, and the jumps are clear of each other', () => {
    for (const j of JUMPS) {
        expect(Math.abs(j.a) + j.len / 2).toBeLessThan(TRACK.half - 6);
        expect(Math.abs(j.b) + j.wide / 2).toBeLessThan(TRACK.wide - 2);
        for (const b of TRUCK_BAYS) { const f = inFrame(b.x, b.z); expect(Math.abs(f.a - j.a) > j.len / 2 + 4 || Math.abs(f.b - j.b) > j.wide / 2 + 2).toBe(true); }
    }
    for (const w of WRECKS) expect(Math.abs(w.b) + WRECK.halfLen).toBeLessThan(TRACK.wide - 1);
    // a way in at both ends
    const ends = tyres().map((t) => inFrame(t.x, t.z)).filter((f) => Math.abs(Math.abs(f.a) - TRACK.half) < 0.01 && Math.abs(f.b) < TRACK.wide - 0.01);
    for (const f of ends) expect(Math.abs(f.b)).toBeGreaterThanOrEqual(GAP / 2);
});
