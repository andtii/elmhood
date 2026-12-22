import { expect, test } from 'vitest';
import { appendFileSync } from 'node:fs';
import { makeWorld, ground } from './features.ts';
import { makeField } from './terrain.ts';
import { along, beside, RAMP, topAt, type Rail } from './rails.ts';
import { COURSES } from './race.ts';
import { DT, newRider, NO_INPUT, speedOf, step, type Event, type Gear, type Input, type Rider } from './sim.ts';

const w = makeWorld(makeField()), g = [0, 0, 0];
/** `back` metres before a rail's near end, `side` beside it, at `v` along it. */
function before(q: Rail, gear: Gear, v: number, back = 9, side = 0, turned = 0): Rider {
    const s = Math.sin(q.yaw), c = Math.cos(q.yaw), r = newRider(w, gear, q.x - back * s + side * c, q.z - back * c - side * s, q.yaw + turned);
    r.vx = Math.sin(r.yaw) * v; r.vz = Math.cos(r.yaw) * v; ground(w, r.x, r.z, g); r.vy = g[1]! * r.vx + g[2]! * r.vz; return r;
}
/** Rides until down again after the rail (or 6 s). */
function over(q: Rail, r: Rider, does: (r: Rider, s: number) => Partial<Input> = () => ({})) {
    const ev: Event[] = []; let slid = 0;
    for (let t = 0; t < 6; t += DT) { step(w, r, { ...NO_INPUT, ...does(r, along(q, r.x, r.z)) }, ev); slid = Math.max(slid, r.slid); if (r.down > 0 || (along(q, r.x, r.z) > q.len && !r.air)) break; }
    return { ev, slid, fell: ev.some((e) => e.type === 'crash'), trick: ev.filter((e) => e.type === 'trick').at(-1) as { name: string; points: number } | undefined };
}

test('each stands free: over the snow all along, and nothing to ride into on it or where one comes down', () => {
    let low = 9, high = 0; const near: string[] = [];
    w.rails.forEach((q, i) => {
        for (let s = -12; s <= q.len + 20; s += 0.5) {
            const x = q.x + s * Math.sin(q.yaw), z = q.z + s * Math.cos(q.yaw);
            if (s >= 0.5 && s <= q.len) { const h = topAt(q, s) - ground(w, x, z, g)[0]! ; low = Math.min(low, h); high = Math.max(high, h); }
            for (const o of w.near(x, z)) if (Math.hypot(o.x - x, o.z - z) < o.r + 1.5) near.push(`${i} ${o.kind} ${s}`);
        }
    });
    if (process.env.SAY) appendFileSync(process.env.SAY, `low ${low} high ${high}\n`);
    expect(near).toEqual([]); expect(low).toBeGreaterThan(0.25); expect(high).toBeLessThan(2.2);
});
test('none stands in a race\'s gate', () => {
    const inGate = w.rails.flatMap((q, i) => COURSES.flatMap((c) => c.gates.filter((o) => { const a = along(q, o.x, o.z); return a > -RAMP.len - 6 && a < q.len + 6 && Math.abs(beside(q, o.x, o.z)) < o.w / 2 + 1; }).map((o) => `${i} ${c.id} ${o.z}`)));
    expect(inGate).toEqual([]);
});
test('up its ramp and no key touched: one slides along it and comes down on one\'s feet', () => {
    for (const gear of ['ski', 'board'] as const) for (const v of [7, 12, 18]) w.rails.forEach((q, i) => {
        const o = over(q, before(q, gear, v)); if (process.env.SAY) appendFileSync(process.env.SAY, `${gear} ${v} rail ${i} slid ${o.slid.toFixed(1)}/${q.len} ${o.fell ? 'FELL' : ''} ${o.trick?.name} ${o.trick?.points}\n`);
        expect(o.fell, `${gear} ${v} ${i}`).toBe(false); expect(o.slid, `${gear} ${v} ${i}`).toBeGreaterThan(q.len * (v > 15 ? 0.3 : 0.5)); expect(o.trick?.name).toBe('50-50');
    });
});
test('turned across it is worth more, and round on the way off more still', () => {
    const q = w.rails[3]!, flat = over(q, before(q, 'board', 12)).trick!;
    for (const [gear, name] of [['ski', 'Railslide'], ['board', 'Boardslide']] as const) for (const side of [-1, 1]) {
        const o = over(q, before(q, gear, 12), (r) => ({ steer: r.rail >= 0 && r.slid < 4 ? side : 0 }));
        expect(o.fell).toBe(false); expect(o.trick!.name).toContain(name); expect(o.trick!.points).toBeGreaterThan(flat.points);
        const p = over(q, before(q, gear, 12), (r, s) => ({ steer: r.rail >= 0 && r.slid < 4 ? side : 0, jump: r.rail >= 0 && s > q.len - 9 && s < q.len - 2 }));
        if (process.env.SAY) appendFileSync(process.env.SAY, `${gear} ${o.trick!.name} ${o.trick!.points}; off ${p.trick?.name} ${p.trick?.points} ${p.fell}\n`);
        expect(p.fell).toBe(false); expect(p.ev.some((e) => e.type === 'takeoff' && e.pop > 0)).toBe(true);
    }
});
test('from the side it is solid: a slanting touch turns one along it, straight at it fast is a fall', () => {
    const q = w.rails[3]!, hit = (v: number, turned: number, side: number) => { const r = before(q, 'ski', v, -5, side, turned), ev: Event[] = []; let through = false; for (let t = 0; t < 1.2; t += DT) { step(w, r, NO_INPUT, ev); const s = along(q, r.x, r.z); if (s > 0 && s < q.len && beside(q, r.x, r.z) * side < 0) through = true; } return { through, fell: ev.some((e) => e.type === 'crash'), v: speedOf(r) }; };
    // (yaw + turns towards +beside)
    const soft = hit(9, 0.35, -1.5), hard = hit(14, 1.3, -3);
    expect(soft.through).toBe(false); expect(soft.fell).toBe(false); expect(soft.v).toBeGreaterThan(5);
    expect(hard.fell).toBe(true); expect(RAMP.H).toBeLessThan(0.7);
});
