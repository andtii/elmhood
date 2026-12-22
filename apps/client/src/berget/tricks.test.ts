import { beforeAll, describe, expect, test } from 'vitest';
import { KICKER, KICKERS, makeWorld, type World } from './features.ts';
import { COURSES } from './race.ts';
import { DT, newRider, NO_INPUT, speedOf, step, type Event, type Gear, type Input } from './sim.ts';
import { makeField, pisteX } from './terrain.ts';
import { CONTESTS, FALL, OVER_TRAIN, medalOf, nextUp, PARK_FROM, PARK_TO, parkFall, parkTrick, runPark, STARTS, type Park, type ParkEvent } from './tricks.ts';

let w: World;
beforeAll(() => { w = makeWorld(makeField()); }, 60000);

describe('the places to set off from', () => {
    test('each is on clear snow, off the jumps, and one glides away from it by oneself', () => {
        for (const s of STARTS) {
            expect(w.near(s.x, s.z).some((q) => Math.hypot(q.x - s.x, q.z - s.z) < q.r + 2), s.name).toBe(false);
            for (const k of KICKERS) expect(Math.hypot(k.x - s.x, k.z - s.z), `${s.name} ${k.name}`).toBeGreaterThan(KICKER.len * k.size + 5);
            for (const gear of ['ski', 'board'] as Gear[]) {
                const r = newRider(w, gear, s.x, s.z, s.yaw), ev: Event[] = []; r.vx = Math.sin(s.yaw) * s.v; r.vz = Math.cos(s.yaw) * s.v;
                for (let t = 0; t < 2.5; t += DT) step(w, r, NO_INPUT, ev);
                expect(ev.some((e) => e.type === 'crash'), s.name).toBe(false); expect(speedOf(r), s.name).toBeGreaterThan(3);
            }
        }
    });
    test('what there is to win is there', () => { for (const g of STARTS.flatMap((s) => s.goals)) expect(g in CONTESTS || COURSES.some((c) => c.id === g), g).toBe(true); expect(new Set(STARTS.flatMap((s) => s.goals)).size).toBe(COURSES.length + 4); });
});

describe('the contests', () => {
    test('medals from the least up, and what the next one takes', () => {
        const c = CONTESTS.park; expect([0, c.medals[2], c.medals[1], c.medals[0]].map((n) => medalOf(c, n))).toEqual([0, 1, 2, 3]);
        expect([0, c.medals[2], c.medals[0]].map((n) => nextUp(c, n))).toEqual([c.medals[2], c.medals[1], 0]);
    });
    test('the park: in by its arch, the same trick again gives half, a fall costs, out by the other', () => {
        const ev: ParkEvent[] = [], g = PARK_FROM, e = PARK_TO; let p: Park | null = runPark(null, g.x + 20, g.z - 3, g.x + 20, g.z + 3, ev); expect(p).toBeNull();
        p = runPark(null, g.x, g.z - 3, g.x, g.z + 3, ev)!; expect(ev).toEqual([{ type: 'start' }]);
        expect([parkTrick(p, '360', 400), parkTrick(p, '360', 400), parkTrick(p, 'Mute', 300), parkTrick(p, '360', 400)]).toEqual([400, 200, 300, 100]);
        parkFall(p); expect(p.points).toBe(1000 - FALL);
        expect(runPark(p, e.x + 14, e.z - 12, e.x + 14, e.z + 12, ev)).toBeNull(); expect(ev.at(-1)).toEqual({ type: 'finish', points: 700, medal: 0 });
        expect(runPark({ points: 5, done: [] }, e.x + 150, e.z - 100, e.x + 150, e.z - 99, ev)).toBeNull(); expect(ev.at(-1)!.type).toBe('off');
    });
    test('a rider gets round the park, and the medals are there to be won', async () => {
        const said: string[] = [], park = KICKERS.filter((k) => k.name.startsWith('Parken'));
        /** Over each jump; in the air what `does` says for its number. */
        const go = (gear: Gear, does: (n: number, t: number) => Partial<Input>) => {
            const s = STARTS.find((q) => q.id === 'park')!, r = newRider(w, gear, s.x, s.z, s.yaw), ev: Event[] = [], out: ParkEvent[] = []; r.vx = Math.sin(s.yaw) * s.v; r.vz = Math.cos(s.yaw) * s.v;
            let p: Park | null = null, falls = 0;
            for (let t = 0; t < 90 && !out.some((e) => e.type !== 'start'); t += DT) {
                const k = park.find((q) => q.z > r.z + 1), n = park.findIndex((q) => q.z > r.fromZ - 6), x0 = r.x, z0 = r.z, v = speedOf(r);
                let inp: Input;
                if (r.air) inp = { ...NO_INPUT, ...(r.airT > 0.05 ? does(n, r.airT) : {}) };
                else {
                    // onto the line of the next jump well before it
                    const back = k ? Math.min(26, Math.max(4, k.z - r.z - 9)) : 0, tx = k ? k.x - Math.sin(k.yaw) * back : PARK_TO.x, tz = k ? k.z - Math.cos(k.yaw) * back : PARK_TO.z;
                    let d = r.yaw - Math.atan2(tx - r.x, Math.max(1, tz - r.z)); d -= Math.round(d / 6.2832) * 6.2832;
                    inp = { steer: Math.max(-1, Math.min(1, d * 2.6)), lean: v < 12 ? 1 : v > 17 ? -1 : 0, jump: !!k && k.z - r.z < 9 && k.z - r.z > 1.2, grab: 0 };
                }
                step(w, r, inp, ev); p = runPark(p, x0, z0, r.x, r.z, out);
                for (const e of ev.splice(0)) if (p) { if (e.type === 'trick') parkTrick(p, e.name, e.points); else if (e.type === 'crash') { falls++; parkFall(p); } }
            }
            const f = out.at(-1)!, n = f.type === 'finish' ? f.points : -1; said.push(`${gear} ${n} falls ${falls}`); return n;
        };
        for (const gear of ['ski', 'board'] as Gear[]) {
            const plain = go(gear, (n, t) => (t < 0.7 ? { grab: 1 + (n % 4) } : {}));
            const spins = go(gear, (n, t) => (t < 0.85 ? { steer: n % 2 ? 1 : -1, grab: 1 + (n % 4) } : {}));
            const flips = go(gear, (n, t) => (t < 1.02 ? { lean: n % 2 ? 1 : -1, grab: 1 + (n % 4) } : {}));
            if (!process.env.SAY) { expect(medalOf(CONTESTS.park, plain)).toBeGreaterThanOrEqual(1); expect(Math.max(spins, flips)).toBeGreaterThan(plain); }
        }
        // the whole way from the top, over every jump by the piste
        const jumps = KICKERS.filter((k) => Math.abs(k.x - pisteX(k.z)) < 9.5).sort((a, b) => a.z - b.z);
        for (const gear of ['ski', 'board'] as Gear[]) for (const kind of ['grab', 'spin'] as const) {
            const r = newRider(w, gear), ev: Event[] = []; let t = 0; r.vz = 5;
            for (; t < 300 && r.z < 2076; t += DT) {
                const v = speedOf(r), k = jumps.find((q) => q.z > r.z + 1 && q.z - r.z < 60); let tx: number, tz: number;
                if (k) { const b = Math.min(26, Math.max(4, k.z - r.z - 9)); tx = k.x - Math.sin(k.yaw) * b; tz = k.z - Math.cos(k.yaw) * b; } else { tz = r.z + 8 + v * 0.7; tx = pisteX(tz); }
                let d = r.yaw - Math.atan2(tx - r.x, Math.max(1, tz - r.z)); d -= Math.round(d / 6.2832) * 6.2832;
                step(w, r, r.air ? { steer: kind === 'spin' && r.airT < 0.7 ? 1 : 0, lean: 0, jump: false, grab: r.airT < 0.7 ? 1 : 0 } : { steer: Math.max(-1, Math.min(1, d * 2.6)), lean: v < 13 ? 1 : v > 18 ? -1 : 0, jump: !!k && k.z - r.z < 10 && k.z - r.z > 1.2, grab: 0 }, ev);
            }
            said.push(`topp ${gear} ${kind}: ${r.score} in ${t.toFixed(0)} s, jumps ${ev.filter((e) => e.type === 'jump').length}, falls ${ev.filter((e) => e.type === 'crash').length}`);
            if (!process.env.SAY) expect(medalOf(CONTESTS.topp, r.score), said.at(-1)).toBeGreaterThanOrEqual(1);
        }
        // and how far one gets over the train, by the speed at the lip
        const q = KICKERS[OVER_TRAIN]!;
        for (const gear of ['ski', 'board'] as Gear[]) for (const v of [13, 16, 19, 22, 25]) for (const pop of [false, true]) {
            const back = KICKER.len * q.size + 6, r = newRider(w, gear, q.x - Math.sin(q.yaw) * back, q.z - Math.cos(q.yaw) * back, q.yaw), ev: Event[] = []; r.vx = Math.sin(q.yaw) * v; r.vz = Math.cos(q.yaw) * v;
            for (let t = 0; t < 5 && !ev.some((e) => e.type === 'jump' || e.type === 'crash'); t += DT) step(w, r, { ...NO_INPUT, jump: pop && q.z - r.z > 1.2 }, ev);
            const l = ev.some((e) => e.type === 'jump') && ev.filter((e) => e.type === 'land').at(-1); said.push(`krösa ${gear} ${v}${pop ? ' pop' : ''}: ${l && 'dist' in l ? l.dist.toFixed(1) : 'fall'}`);
        }
        if (process.env.SAY) (await import('node:fs')).writeFileSync(process.env.SAY, said.join('\n'));
    }, 60000);
});
