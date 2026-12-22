// The buses as they are drawn over a day: no jumps, no spins, no two in one place.
import { describe, expect, it } from 'vitest';
import type { BusTimetable } from '@elmhood/protocol';
import timetable from '../../../../town/buses.json';
import { LENGTH, placeBus, prepare, schedOf, seenAt, serviceBase, slowAt, type Live, type Place } from '@elmhood/buses';

const tt = timetable as unknown as BusTimetable;
const p = prepare(tt);
const weekday = tt.dates.filter((d) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8))).getUTCDay() === 2)[1];
const base = serviceBase(weekday);
const none: Live = { delay: new Map(), canceled: new Set() };
const place = (): Place => ({ ax: 0, az: 0, bx: 0, bz: 0 });

function shown(t: number, live: Live) {
    return seenAt(p, t, live).map((v) => {
        const trip = tt.trips[v.run.trip], len = tt.routes[trip.r].town ? LENGTH.town : LENGTH.regional;
        const at = placeBus(p.lines[trip.sh], v.s, len, v.side, place()), l = Math.hypot(at.ax - at.bx, at.az - at.bz);
        return { key: v.run.key, v, len, x: (at.ax + at.bx) / 2, z: (at.az + at.bz) / 2, dx: (at.ax - at.bx) / l, dz: (at.az - at.bz) / l };
    });
}

describe('a day of buses', () => {
    it('goes smoothly: no jumps, no turning on the spot, no driving backwards', () => {
        const last = new Map<string, ReturnType<typeof shown>[0]>(), bad: string[] = [];
        for (const [h0, h1] of [[6.5, 8.5], [14.5, 16.5]]) {
            last.clear();
            for (let tau = h0 * 3600; tau < h1 * 3600; tau += 0.5) {
                for (const b of shown(base + tau * 1000, none)) {
                    const a = last.get(b.key);
                    last.set(b.key, b);
                    if (!a) continue;
                    const went = Math.hypot(b.x - a.x, b.z - a.z), turned = Math.acos(Math.min(1, a.dx * b.dx + a.dz * b.dz)) * 180 / Math.PI;
                    // (a bus that stands moves up when the one before it is gone: Buses.tsx eases that)
                    if (went > 14 && !b.v.pose.standing) bad.push(`${b.key} jumps ${went.toFixed(1)} m at ${tau}`);
                    if (turned > 2 + went * 8) bad.push(`${b.key} turns ${turned.toFixed(1)} degrees over ${went.toFixed(2)} m at ${tau}`);
                    if (b.v.s < a.v.s - 0.3) bad.push(`${b.key} backs ${(a.v.s - b.v.s).toFixed(2)} m at ${tau}`);
                }
            }
        }
        expect(bad.slice(0, 20)).toEqual([]);
    });

    it('never has two buses standing in one another, on time or late', () => {
        const late: Live = { delay: new Map(), canceled: new Set() };
        tt.trips.forEach((_, i) => late.delay.set(`${i}|${weekday}`, (i * 7919) % 400));
        const bad = new Set<string>();
        for (const live of [none, late]) for (let tau = 6 * 3600; tau < 18 * 3600; tau += 20) {
            const standing = shown(base + tau * 1000, live).filter((b) => b.v.pose.standing && Math.abs(b.v.side) < 0.1);
            for (let i = 0; i < standing.length; i++) for (let j = 0; j < i; j++) {
                const a = standing[i], b = standing[j];
                // the two buses' axis points closest to each other
                let d = Infinity;
                for (let u = -0.4; u <= 0.4; u += 0.1) for (let w = -0.4; w <= 0.4; w += 0.1)
                    d = Math.min(d, Math.hypot(a.x + a.dx * a.len * u - b.x - b.dx * b.len * w, a.z + a.dz * a.len * u - b.z - b.dz * b.len * w));
                if (d < 2.2) bad.add(`${tt.routes[tt.trips[a.v.run.trip].r].short} and ${tt.routes[tt.trips[b.v.run.trip].r].short} at ${a.x.toFixed(0)},${a.z.toFixed(0)}, ${live === none ? 'on time' : 'late'}, ${Math.floor(tau / 60)} min`);
            }
        }
        expect([...bad].slice(0, 20)).toEqual([]);
    });

    it('slows down for bends', () => {
        let slowed = 0;
        for (let i = 0; i < tt.trips.length; i++) { const sc = schedOf(p, i); if (slowAt(sc.line, sc.line.len) > sc.line.len * 1.02) slowed++; }
        expect(slowed).toBeGreaterThan(tt.trips.length / 2);
    });
});
