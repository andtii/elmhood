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

test('the floor lies over the ground everywhere, also where the ground folds across its squares', async () => {
    const { FLOOR_CELL, FLOOR_UP, floorAt } = await import('./track.ts');
    // ground of 5 m triangles with sharp ridges and hollows, as the terrain is
    const post = (i: number, j: number) => 140 + 0.9 * Math.sin(i * 1.7 + j * 0.9) + 0.6 * ((i * 7 + j * 3) % 4) / 4;
    const ground = (x: number, z: number) => {
        const fx = x / 5, fz = z / 5, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
        const a = post(i, j), b = post(i + 1, j), c = post(i, j + 1), d = post(i + 1, j + 1);
        return u >= v ? a + (b - a) * u + (d - b) * v : a + (d - c) * u + (c - a) * v;   // (split a-d, as the terrain)
    };
    let least = Infinity;
    for (let a = -20; a < 20; a += FLOOR_CELL) for (let b = -10; b < 10; b += FLOOR_CELL) {
        const h00 = floorAt(ground, a, b), h10 = floorAt(ground, a + FLOOR_CELL, b), h01 = floorAt(ground, a, b + FLOOR_CELL), h11 = floorAt(ground, a + FLOOR_CELL, b + FLOOR_CELL);
        for (let s = 0.05; s < 1; s += 0.1) for (let t = 0.05; t < 1; t += 0.1) {
            // the floor's two triangles: corners (0,0) (0,1) (1,1) and (0,0) (1,1) (1,0)
            const h = t >= s ? h00 + (h11 - h01) * s + (h01 - h00) * t : h00 + (h10 - h00) * s + (h11 - h10) * t;
            const p = onTrack(a + s * FLOOR_CELL, b + t * FLOOR_CELL);
            least = Math.min(least, h - ground(p.x, p.z));
        }
    }
    expect(least).toBeGreaterThan(0.005);
    expect(least).toBeLessThan(FLOOR_UP + 0.3);
});
