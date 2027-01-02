import { expect, test } from 'vitest';
import { playerRide, RIDE_MAX } from '@elmhood/protocol';
import type { World } from './features.ts';
import { BEHIND, beside, due, EVERY, heard, hearAll, place, RESTING, told, type Mate, type Net } from './live.ts';
import { newRider } from './sim.ts';
import { N } from './terrain.ts';

const flat = { field: { h: new Float32Array(N * N) }, rails: [], near: () => [] } as unknown as World;
/** One who rides an S at 25 m/s, tells of it every 133 ms on a clock of their own, and is heard `lag` ms later, more or less. */
function ride(ms: number, lag = 60, wobble = 0) {
    const r = newRider(flat, 'board'), samples: { t: number; e: { ride?: string } }[] = [], way = (t: number) => ({ x: 20 * Math.sin(t / 1500), z: 100 + t * 0.022, vx: (20 / 1.5) * Math.cos(t / 1500), vz: 22 });
    for (let t = 0, i = 0; t <= ms; t += 133, i++) { Object.assign(r, way(t)); r.yaw = Math.atan2(r.vx, r.vz); r.spin = t / 200; samples.push({ t: 5000 + t + lag + (i % 3) * wobble, e: { ride: playerRide(told(r, 1, 77000 + t, true)) } }); }
    return { samples, way };
}
const net = (samples: Net extends never ? never : { t: number; e: { ride?: string } }[], on = { is: true }): Net => ({ online: () => true, me: () => 1, *others() { if (on.is) yield { id: 7, pid: 'p', name: 'Anna', samples }; } });

test('what is told is short, gets through the server, and is heard as it was', () => {
    const r = newRider(flat, 'ski', -812.34, 1903.21, -3.1); Object.assign(r, { vx: -22.1, vy: -9.5, vz: 31.4, spin: -9.42, flip: 6.28, score: 123456, air: true, grab: 4, y: 412.3 });
    const s = told(r, 1, 999999999, true); expect(s.length).toBeLessThan(110); expect(playerRide(s)).toBe(s);
    const m = heard(s, 0)!; expect(m.board).toBe(false); expect(m.at[0]).toBe(-81234); expect(m.v).toEqual([-2210, -950, 3140]); expect(m.score).toBe(123456);
    expect(told(r, 0, 5, false)).toContain('5,123456,0,-1,0,0,0,');
});
test('what is no ride is none', () => {
    const r = newRider(flat, 'ski'), s = told(r, 0, 1, true), n = s.split(',');
    for (const bad of [undefined, '', '1,2', `${s},3`, s.replace(/^\d+/, 'x'), ['1', '1', '1', '0', ...n.slice(4)].join(','), [...n.slice(0, 7), '9999999', ...n.slice(8)].join(','), [...n.slice(0, 15), '9', n[16]].join(','), [...n.slice(0, 4), '99999', ...n.slice(5)].join(',')]) expect(heard(bad, 0), String(bad)).toBeNull();
    expect(heard(s, 0)).not.toBeNull(); expect(playerRide('1,<b>')).toBe(''); expect(playerRide('1'.repeat(RIDE_MAX + 1))).toBe(''); expect(playerRide(undefined)).toBe('');
});
test('another is drawn smoothly where they were a moment ago, though the way here takes now more, now less', () => {
    const { samples, way } = ride(6000, 60, 18), all = new Map<number, Mate>(); let worst = 0, was: { x: number; z: number } | null = null, jerk = 0, v = 0;
    for (let now = 5400; now < 10900; now += 16) {
        hearAll(flat, all, net(samples.filter((s) => s.t <= now))); const m = all.get(7)!; place(m, now, 0.016);
        if (now < 6400) continue; const w = way(now - 5000 - 78 - BEHIND); worst = Math.max(worst, Math.hypot(m.r.x - w.x, m.r.z - w.z));
        if (was) { const d = Math.hypot(m.r.x - was.x, m.r.z - was.z) / 0.016; if (v) jerk = Math.max(jerk, Math.abs(d - v)); v = d; } was = { x: m.r.x, z: m.r.z };
    }
    expect(worst).toBeLessThan(0.6); expect(jerk).toBeLessThan(3); expect(all.get(7)!.r.gear).toBe('board'); expect(EVERY).toBeLessThan(134);
});
test('one who comes and goes is said once each; put down elsewhere they are there at once', () => {
    const { samples } = ride(1500), all = new Map<number, Mate>(), on = { is: true }; expect(hearAll(flat, all, net(samples, on)).came.map((m) => m.name)).toEqual(['Anna']); expect(hearAll(flat, all, net(samples, on)).came).toEqual([]);
    const r = newRider(flat, 'ski', 500, 900); samples.push({ t: 5000 + 1596 + 133 + 60, e: { ride: told(r, 0, 77000 + 1596 + 133, true) } }); hearAll(flat, all, net(samples, on)); const m = all.get(7)!;
    const seen = new Set<string>(); for (let now = 6500; now < 7200; now += 10) { place(m, now, 0.01); seen.add(m.r.x > 400 ? 'there' : m.r.x < 30 ? 'here' : 'between'); } expect([...seen]).toEqual(['here', 'there']);
    on.is = false; expect(hearAll(flat, all, net(samples, on)).gone.length).toBe(1); expect(all.size).toBe(0);
});
test('one rides to another in their own track, and beside one who stands', () => {
    const { samples, way } = ride(3000), all = new Map<number, Mate>(); hearAll(flat, all, net(samples)); const b = beside(flat, all.get(7)!); expect(b.v).toBeGreaterThan(15); expect(way(3000).z - b.z).toBeGreaterThan(15); expect(way(3000).z - b.z).toBeLessThan(35);
    const r = newRider(flat, 'ski', 50, 60), still = [0, 133].map((t) => ({ t: 100 + t, e: { ride: told(r, 0, t, false) } })), a = new Map<number, Mate>(); hearAll(flat, a, net(still)); const s = beside(flat, a.get(7)!); expect(Math.hypot(s.x - 50, s.z - 60)).toBeGreaterThan(2);
});
test('one in the pause tells of it at once, then seldom, and at once again when they ride on', () => {
    const at: number[] = []; let last = -1e9, was: boolean | null = null; for (let now = 0; now < 10000; now += 10) { const going = now < 1000 || now >= 8000; if (due(now - last, going, was)) { at.push(now); last = now; was = going; } }
    expect(at).toContain(1000); expect(at).toContain(8000); expect(at.filter((t) => t >= 1000 && t < 8000).length).toBe(Math.ceil(7000 / RESTING)); expect(at.filter((t) => t < 1000).length).toBeGreaterThan(6);
});
test('who comes while another rests, and hears an old moment first, soon has them where they are', () => {
    // told at 0 and heard first 1400 ms later (the server still had it); from 1500 on they ride, heard 60 ms after
    const r = newRider(flat, 'ski', 0, 100), samples = [{ t: 6400, e: { ride: told(r, 0, 77000, false) } }], all = new Map<number, Mate>(); hearAll(flat, all, net(samples)); Object.assign(r, { vz: 20 });
    for (let t = 1500; t <= 3500; t += 125) { r.z = 100 + (t - 1500) * 0.02; samples.push({ t: 5060 + t, e: { ride: told(r, 0, 77000 + t, true) } }); hearAll(flat, all, net(samples)); }
    const m = all.get(7)!; place(m, 8560, 0.016); expect(Math.abs(m.r.z - (100 + (2000 - BEHIND) * 0.02))).toBeLessThan(1);
});
