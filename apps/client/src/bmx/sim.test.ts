import { describe, expect, it } from 'vitest';
import { FLOORS, HOLES, LIFT, Level, PILLARS, START, T, WING, heightOn, placeAt } from './level.ts';
import { DT, NO_INPUT, newRider, speedOf, step, type Event, type Input, type Rider } from './sim.ts';
import { add, flown, newCombo, worth } from './tricks.ts';

const l = new Level();
const run = (r: Rider, s: number, inp: (r: Rider, t: number) => Partial<Input> = () => ({}), ev: Event[] = []) => { for (let t = 0; t < s; t += DT) step(l, r, { ...NO_INPUT, ...inp(r, t) }, ev); return ev; };
const at = (x: number, y: number, z: number, yaw: number, v = 0) => { const r = newRider({ x, y, z, yaw }); r.v = v; return r; };
const wrap = (a: number) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
/** Rides to each place in turn, pedalling. */
const pilot = (way: [number, number][]) => { let i = 0; return { get i() { return i; }, at: (r: Rider): Partial<Input> => { const w = way[Math.min(i, way.length - 1)]!; if (Math.hypot(w[0] - r.x, w[1] - r.z) < 3.5 && i < way.length) i++; const e = wrap(Math.atan2(w[0] - r.x, w[1] - r.z) - r.yaw); return r.air ? {} : { steer: Math.max(-1, Math.min(1, -e * 3)), lean: Math.abs(e) > 1.2 && r.v > 5 ? -1 : 1 }; } }; };
/** The line from the office down to the wing. */
export const LINE: [number, number][] = [[-40, 0], [-12, 7.6 - 3], [14, 0], [40, 0], [47, -9], [30, -9.5], [8, -9.5], [-5, -8], [-14, 0], [-38, 0], [-46, -7], [-40, -14], [-20, -14.5], [2, -14.5], [12, -17], [18, -12], [18, 4], [18, 20], [18, 45], [18, 64]];

describe('the factory', () => {
    it('carries one on every floor, and nobody begins inside something', () => {
        for (const [k, f] of FLOORS.entries()) { const h = l.ground(-14, -18, f.y + 1, 0.3); expect(h.h).toBe(f.y); expect(placeAt(f.y, -18)).toBe(k); }
        expect(l.ground(START.x, START.z, START.y, 0.3).h).toBeCloseTo(START.y); expect(l.solid(START.x, START.z, START.y, 0.3, 1.5)).toBeNull();
        expect(l.ground(30, 100, 0, 0.3).h).toBe(WING.floor);
    });
    it('has a ramp down through every hole, from one floor to the next', () => {
        for (const k of [1, 2, 3] as const) { const [x0, x1, z0, z1] = HOLES[k], x = (x0 + x1) / 2, z = (z0 + z1) / 2, h = l.ground(x, z, k * T, 0.3); expect(h.b!.prof.length).toBeGreaterThan(2); expect(h.h).toBeGreaterThan((k - 1) * T + 2); expect(Math.max(...h.b!.prof.map((p) => p[1]))).toBeCloseTo(k * T); expect(Math.min(...h.b!.prof.map((p) => p[1]))).toBeCloseTo((k - 1) * T); }
    });
    it('has no pillar in a ramp or a hole', () => {
        for (const [x, z, y0] of PILLARS) for (const b of l.blocks) if (b.prof.length > 1 && x + 0.4 > b.x0 && x - 0.4 < b.x1 && z + 0.4 > b.z0 && z - 0.4 < b.z1 && b.base < y0 + 5 && b.top > y0) throw new Error(`pillar ${x},${z},${y0} in a ramp at ${b.x0},${b.z0}`);
    });
    it('gives every rail room over it', () => { for (const q of l.rails) for (const k of [0.1, 0.5, 0.9]) expect(l.solid(q.ax + (q.bx - q.ax) * k, q.az + (q.bz - q.az) * k, q.ay, 0.25, 1.6)).toBeNull(); });
    it('tells how steep it is', () => { const b = l.blocks.find((q) => q.quarter)!; expect(heightOn(b, (b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2)).toBeGreaterThan(b.base); });
});

describe('the bike', () => {
    it('pedals up to speed, brakes, and stands still on its own', () => {
        const r = at(-50, 0, -17, Math.PI / 2); run(r, 5, () => ({ lean: 1 })); expect(r.v).toBeGreaterThan(8); expect(r.v).toBeLessThan(13); run(r, 1.2, (q) => ({ lean: q.v > 0.5 ? -1 : 0 })); expect(Math.abs(r.v)).toBeLessThan(0.6);
    });
    it('turns to the side one steers', () => { const r = at(-10, 0, -10, 0, 6); run(r, 0.3, () => ({ steer: 1 })); expect(Math.sin(r.yaw)).toBeLessThan(-0.3); });
    it('hops higher the longer it is held, and lands', () => {
        const top = (hold: number) => { const r = at(0, 0, -17, Math.PI / 2, 6); let y = 0; run(r, 2, (q, t) => { y = Math.max(y, q.y); return { jump: t < hold }; }); expect(r.air).toBe(false); return y; };
        expect(top(0.4)).toBeGreaterThan(top(0.05) + 0.4); expect(top(0.4)).toBeLessThan(2.2);
    });
    it('comes back down a quarterpipe the way it went up, turned about', () => {
        const r = at(-44, 0, 0, -Math.PI / 2, 13); let top = 0; const ev = run(r, 2.6, (q) => { top = Math.max(top, q.y); return { lean: q.air ? 0 : 0.2 }; }); expect(top).toBeGreaterThan(3); expect(ev.some((e) => e.type === 'crash')).toBe(false); expect(r.x).toBeGreaterThan(-54); expect(Math.sin(r.yaw)).toBeGreaterThan(0.7);
    });
    it('grinds a rail to its end and is paid for it', () => {
        const r = at(-40, 0, 13, Math.PI / 2, 8); const ev = run(r, 4, (q, t) => ({ jump: t < 0.25, lean: 0 })); expect(ev.some((e) => e.type === 'grind')).toBe(true); const land = ev.filter((e) => e.type === 'land').pop(); expect(land && 'got' in land && land.got.some(([n]) => n === 'Grind')).toBe(true);
    });
    it('falls when it comes down with the frame half round, and gets up again', () => {
        const r = at(0, 0, -17, Math.PI / 2, 6), ev = run(r, 0.75, (_q, t) => ({ jump: t < 0.05, trick: t > 0.45 ? 'whip' : null })); expect(ev.some((e) => e.type === 'crash')).toBe(true); run(r, 2, () => ({}), ev); expect(ev.some((e) => e.type === 'up')).toBe(true); expect(r.down).toBeLessThanOrEqual(0);
    });
    it('spins the bars once in a plain hop, however long the button is held', () => {
        const r = at(0, 0, -17, Math.PI / 2, 6), ev = run(r, 1.6, (q, t) => ({ jump: t < 0.35, trick: q.air ? 'bar' : null })), got = ev.flatMap((e) => (e.type === 'land' ? e.got.map(([n]) => n) : [])); expect(ev.filter((e) => e.type === 'crash')).toEqual([]); expect(got.filter((n) => n === 'Barspin')).toHaveLength(1);
    });
    it('does a backflip off the dock and lands it', () => {
        const r = at(18, 0, 8, 0, 16); const ev = run(r, 2.4, (q) => ({ lean: q.air && Math.abs(q.flip) < 4.6 && q.airT > 0.05 ? -1 : 0 })); const land = ev.find((e) => e.type === 'land'); expect(ev.filter((e) => e.type === 'crash')).toEqual([]); expect(land && 'got' in land && land.got.map(([n]) => n)).toContain('Backflip');
    });
    it('is taken up to the office by the lift, from the dock and from the wing', () => {
        for (const [y, z, yaw] of [[0, 10, 0], [WING.floor, 26, Math.PI]] as const) { const r = at(31, y, z, yaw, 5), ev = run(r, 7, (q) => ({ lean: q.lifted ? 0 : 0.6 })); expect(ev.some((e) => e.type === 'there')).toBe(true); expect(placeAt(r.y, r.z)).toBe(3); expect(r.z).toBeLessThan(LIFT.z0 + 6); }
    });
    it('is taken up to the office by the lift at the far end of the wing', () => { const r = at(31, WING.floor, 126, 0, 6), ev = run(r, 8, (q) => ({ lean: q.lifted ? 0 : q.z > 135.5 ? -1 : 0.6 })); expect(ev.filter((e) => ['lift', 'shaft', 'there'].includes(e.type)).map((e) => e.type)).toEqual(['lift', 'shaft', 'there']); expect(placeAt(r.y, r.z)).toBe(3); expect(Math.abs(r.x - 31)).toBeLessThan(2); });
    it('rides up on the big chair, off it, over the big table, and up the back of the sofa', () => {
        const r = at(18, WING.floor, 98.2, 0, 10); let top = -9; const ev = run(r, 6.2, (q) => { top = Math.max(top, q.y); return { lean: q.z < 121 ? 1 : 0 }; }); expect(top).toBeGreaterThan(0.5); expect(ev.some((e) => e.type === 'crash')).toBe(false); expect(r.z).toBeGreaterThan(121);
        const t = at(47.2, WING.floor, 64, 0, 8); top = -9; const e2 = run(t, 5, (q) => { top = Math.max(top, q.y); return { lean: 1 }; }); expect(top).toBeGreaterThan(-1.7); expect(e2.some((e) => e.type === 'crash')).toBe(false); expect(t.z).toBeGreaterThan(95);
        const s = at(14, WING.floor, 62, -Math.PI / 2, 9); top = -9; const e3 = run(s, 2.2, (q) => { top = Math.max(top, q.y); return { lean: q.air ? 0 : 0.5 }; }); expect(top).toBeGreaterThan(-1.5); expect(e3.some((e) => e.type === 'crash')).toBe(false);
    });
    it('rides the whole line from the office to the wing without a fall', () => {
        const r = newRider(), p = pilot(LINE), ev: Event[] = [], seen = new Set<number>(); let big = 0;
        for (let t = 0; t < 75 && p.i < LINE.length; t += DT) { const n = ev.length; step(l, r, { ...NO_INPUT, ...p.at(r) }, ev); seen.add(placeAt(r.y, r.z)); for (const e of ev.slice(n)) { if (e.type === 'land') big = Math.max(big, e.air); if (e.type === 'crash') throw new Error(`fell (${e.why}) at ${r.x.toFixed(1)}, ${r.y.toFixed(1)}, ${r.z.toFixed(1)} on the way to ${LINE[p.i]}`); } }
        expect(p.i, `stuck at ${r.x.toFixed(1)}, ${r.y.toFixed(1)}, ${r.z.toFixed(1)} v ${r.v.toFixed(1)}`).toBe(LINE.length); expect([...seen].sort()).toEqual([0, 1, 2, 3, 4]); expect(big).toBeGreaterThan(1);
    });
    it('never leaves the house, sinks through a floor or stands still inside something, whatever the hands do', () => {
        let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
        for (let n = 0; n < 10; n++) {
            const r = newRider(n % 2 ? { x: 20, y: WING.floor, z: 60 + n * 5, yaw: n } : START), inp = { ...NO_INPUT }, ev: Event[] = [];
            for (let t = 0; t < 60; t += DT) { if (rnd() < 0.015) Object.assign(inp, { steer: rnd() < 0.4 ? 0 : rnd() * 2 - 1, lean: rnd() < 0.75 ? 1 : rnd() * 2 - 1, jump: rnd() < 0.35, trick: rnd() < 0.2 ? 'whip' : rnd() < 0.3 ? 'bar' : null }); step(l, r, inp, ev); if (!Number.isFinite(r.x + r.y + r.z + r.v)) throw new Error('not a number'); expect(speedOf(r)).toBeLessThan(40); if (Math.abs(r.x) > 57.5 || r.z < -21.5 || r.z > 141.5 || r.y < WING.floor - 0.5 || r.y > 30) throw new Error(`out at ${r.x}, ${r.y}, ${r.z}`); }
        }
    });
});

describe('the points', () => {
    it('grow with each new trick and less for the same one again', () => { const c = newCombo(); add(c, 'Barspin', 300); expect(worth(c)).toBe(300); add(c, 'Tailwhip', 400); expect(worth(c)).toBe(1050); expect(add(c, 'Barspin', 300)).toBe(150); });
    it('names a jump by what was turned', () => { expect(flown(Math.PI * 2, 0, 0.8)).toEqual([['360', 300]]); expect(flown(0, -Math.PI * 2, 0.8)[0]![0]).toBe('Backflip'); expect(flown(0.2, 0.3, 0.5)).toEqual([]); });
});
