import { expect, test } from 'vitest';
import type { World } from './features.ts';
import { newRider } from './sim.ts';
import { behind, play, readTape, record, seconds, tick } from './skuggning.ts';
import { N } from './terrain.ts';

const flat = { field: { h: new Float32Array(N * N) }, rails: [] } as unknown as World, DT = 1 / 120;
/** A ride along an S for `s` seconds; got up again 40 m to the side after 6. */
function ride(s: number) {
    const r = newRider(flat, 'board', 0, 100, 3), q = record(r), way: [number, number][] = [[r.x, r.z]];
    for (let i = 1; i <= s * 120; i++) { const t = i * DT; r.x = 20 * Math.sin(t) + (t > 6 ? 40 : 0); r.z = 100 + 15 * t; r.yaw = 3 + 0.2 * t; r.air = t > 2 && t < 3; r.spin = r.air ? (t - 2) * 6.2 : 0; way.push([r.x, r.z]); tick(q, r, t > 4 ? 1 : 0, DT); }
    q.tape.time = s; q.tape.gates.push(4, 9.5); return { q, way };
}
test('a tape shows the ride as it was, to some centimetres, and is small', () => {
    const { q, way } = ride(10), p = readTape(JSON.parse(JSON.stringify(q.tape)))!, out = newRider(flat, 'ski'), inp = { lean: 0 };
    expect(seconds(p)).toBeCloseTo(10, 1); expect(JSON.stringify(p).length * 10).toBeLessThan(60000);
    for (let i = 0; i < 9.9 * 120; i++) {
        const t = i * DT; expect(play(p, t, out, inp)).toBe(true);
        if (Math.abs(t - 6) > 0.15) expect(Math.hypot(out.x - way[i]![0], out.z - way[i]![1]), `${t}`).toBeLessThan(0.12);
        expect(Math.hypot(out.vx, out.vz)).toBeLessThan(26); // (put down elsewhere it doesn't fly there)
        expect(Math.abs(out.spin)).toBeLessThan(6.6);
    }
    expect(out.gear).toBe('board'); play(p, 2.5, out, inp); expect(out.air).toBe(true); play(p, 5, out, inp); expect(inp.lean).toBe(1);
    expect(play(p, 11, out, inp)).toBe(false); expect(play(p, -1, out, inp)).toBe(false);
});
test('how far behind at a gate; what is broken is no tape', () => {
    const { q } = ride(3); expect(behind(q.tape, 1, 4.5)).toBeCloseTo(0.5); expect(behind(q.tape, 2, 9)).toBeCloseTo(-0.5); expect(behind(q.tape, 7, 9)).toBeNull();
    for (const o of [null, 3, {}, { ...q.tape, v: 2 }, { ...q.tape, at: q.tape.at.slice(1) }, { ...q.tape, at: q.tape.at.map(() => null) }, { ...q.tape, time: 0 }]) expect(readTape(o)).toBeNull();
});
