import { beforeAll, describe, expect, test } from 'vitest';
import { makeWorld, type World } from './features.ts';
import { COURSES, MISS, runRace, type Race, type RaceEvent } from './race.ts';
import { along, beside, RAMP } from './rails.ts';
import { DT, newRider, NO_INPUT, speedOf, step, type Event, type Gear, type Rider } from './sim.ts';
import { makeField } from './terrain.ts';

let w: World;
beforeAll(() => { w = makeWorld(makeField()); }, 60000);

/** Rides after points ahead on a line, as a middling rider does. */
function pilot(r: Rider, x: (z: number) => number, top: number) {
    if (r.air) return NO_INPUT;
    const v = speedOf(r), a = r.z + 6 + v * 0.6; let d = r.yaw - Math.atan2(x(a) - r.x, a - r.z); d -= Math.round(d / 6.2832) * 6.2832;
    return { steer: Math.max(-1, Math.min(1, d * 2.6)), lean: v < 7 ? 1 : v > top ? -1 : 0, jump: false, grab: 0 };
}
/** A line through a race's gates. */
const through = (i: number) => (z: number) => { const g = COURSES[i]!.gates; let k = 1; while (k < g.length - 1 && g[k]!.z < z) k++; const a = g[k - 1]!, b = g[k]!, t = Math.min(1.2, (z - a.z) / (b.z - a.z)), s = t < 0 ? 0 : t > 1 ? t : t * t * (3 - 2 * t); return a.x + (b.x - a.x) * s; };

describe('the races', () => {
    test('gates in order, a miss costs, three in a row ends it', () => {
        const g = COURSES[0]!.gates, ev: RaceEvent[] = []; let r: Race | null = null, at = { x: g[0]!.x, z: g[0]!.z - 5 };
        const to = (x: number, z: number) => { r = runRace(r, at.x, at.z, x, z, 1, ev); at = { x, z }; };
        const by = (n: number, u: number) => { const q = g[n]!, sn = Math.sin(q.yaw), c = Math.cos(q.yaw); to(q.x + c * u + sn, q.z - sn * u + c); };
        by(0, 0); expect(ev[0]).toMatchObject({ type: 'start', course: 0 });
        by(1, 0); expect(ev.at(-1)).toMatchObject({ type: 'gate', n: 1 });
        by(2, 12); expect(ev.at(-1)).toMatchObject({ type: 'miss', n: 2 }); expect((r as Race | null)!.t).toBe(2 + MISS);
        by(3, 12); by(4, 12); expect(ev.at(-1)!.type).toBe('off'); expect(r).toBeNull();
    });
    test('a middling rider gets through each, and for a medal', () => {
        const said: string[] = [];
        for (let i = 0; i < COURSES.length; i++) for (const gear of ['ski', 'board'] as Gear[]) for (const top of [17, 24]) {
            const c = COURSES[i]!, s = c.gates[0]!, r = newRider(w, gear, s.x - Math.sin(s.yaw) * 25, s.z - Math.cos(s.yaw) * 25, s.yaw), ev: Event[] = [], rv: RaceEvent[] = []; let race: Race | null = null;
            r.vz = 8;
            for (let t = 0; t < 200 && !rv.some((e) => e.type === 'finish' || e.type === 'off'); t += DT) { const x = r.x, z = r.z; step(w, r, pilot(r, through(i), top), ev); race = runRace(race, x, z, r.x, r.z, DT, rv); }
            const f = rv.at(-1)!; said.push(`${c.name} ${gear} ${top}: ${f.type} ${'time' in f ? `${f.time.toFixed(1)} missed ${f.missed} medal ${f.medal}` : `gate ${rv.filter((e) => e.type === 'gate').length}`} crashes ${ev.filter((e) => e.type === 'crash').length}`);
            if (top === 17) { expect(f, said.at(-1)).toMatchObject({ type: 'finish' }); expect((f as { medal: number }).medal, said.at(-1)).toBeGreaterThan(0); }
        }
    }, 60000);
    test('no rail stands in a race\'s gate', () => {
        const inGate = w.rails.flatMap((q, i) => COURSES.flatMap((c) => c.gates.filter((o) => { const a = along(q, o.x, o.z); return a > -RAMP.len - 6 && a < q.len + 6 && Math.abs(beside(q, o.x, o.z)) < o.w / 2 + 1; }).map((o) => `${i} ${c.id} ${o.z}`)));
        expect(inGate).toEqual([]);
    });
});
