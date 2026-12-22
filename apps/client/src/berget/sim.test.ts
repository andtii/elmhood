import { beforeAll, describe, expect, test } from 'vitest';
import { KICKER, KICKERS, ground, makeWorld, type World } from './features.ts';
import { DT, KITS, NO_INPUT, newRider, speedOf, step, trickOf, type Event, type Gear, type Input, type Rider } from './sim.ts';
import { CELL, heightAt, makeField, N, pisteX, ravineX, Z0, type Field } from './terrain.ts';

/** An even slope of `tan`, groomed or not, with nothing on it. */
function slope(tan: number, groomed = 1): World {
    const h = new Float32Array(N * N), piste = new Float32Array(N * N).fill(groomed);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) h[j * N + i] = 900 - tan * (Z0 + j * CELL);
    return { field: { h, piste }, trees: [], rocks: [], markers: [], masts: [], rails: [], hut: { x: 0, y: 0, z: 0, yaw: 0 }, lift: { towers: [], yaw: 0 }, near: () => [] };
}
const run = (w: World, r: Rider, inp: Partial<Input>, s: number, ev: Event[] = []) => { for (let t = 0; t < s; t += DT) step(w, r, { ...NO_INPUT, ...inp }, ev); return ev; };
/** Going straight down at `v`, away from the kickers. */
function going(w: World, gear: Gear, v: number, tan: number, x = -600): Rider {
    const r = newRider(w, gear, x, 300), l = Math.hypot(1, tan);
    r.vz = v / l; r.vy = (-v * tan) / l;
    return r;
}
const both: Gear[] = ['ski', 'board'];

describe('on the snow', () => {
    const w = slope(0.4);
    test('left alone one goes straight down, faster and faster, to a top speed', () => {
        for (const g of both) {
            const r = going(w, g, 2, 0.4);
            run(w, r, {}, 3); const v3 = speedOf(r);
            run(w, r, {}, 14);
            expect(v3).toBeGreaterThan(8);
            expect(speedOf(r)).toBeGreaterThan(24);
            expect(speedOf(r)).toBeLessThan(40);
            expect(Math.abs(r.x + 600)).toBeLessThan(0.5);
        }
    });
    test('steering right turns right (to -x), left to the left, alike on skis', () => {
        for (const g of both) for (const s of [-1, 1]) {
            const r = going(w, g, 15, 0.4);
            run(w, r, { steer: s }, 1);
            expect(-Math.sign(r.x + 600)).toBe(s);
            expect(Math.abs(r.yaw)).toBeGreaterThan(0.6);
        }
    });
    test('tucking is faster, braking stops', () => {
        for (const g of both) {
            const a = going(w, g, 12, 0.4), b = going(w, g, 12, 0.4), c = going(w, g, 12, 0.4);
            run(w, a, {}, 6); run(w, b, { lean: 1 }, 6); run(w, c, { lean: -1 }, 6);
            expect(speedOf(b)).toBeGreaterThan(speedOf(a) + 1);
            expect(speedOf(c)).toBeLessThan(1);
        }
    });
    test('a turn across the hill takes the speed off', () => {
        for (const g of both) {
            const r = going(w, g, 18, 0.4);
            run(w, r, { steer: 1 }, 3);
            expect(speedOf(r)).toBeLessThan(18);
        }
    });
    test('skis change edge sooner, the board turns tighter once it is over', () => {
        const over = (g: Gear) => { const r = going(w, g, 15, 0.4); let t = 0; while (r.edge < KITS[g].tipR * 0.6 && t < 3) { step(w, r, { ...NO_INPUT, steer: 1 }, []); t += DT; } return t; };
        expect(over('ski')).toBeLessThan(over('board') * 0.85);
        const rate = (g: Gear) => { const f = slope(0.02), r = going(f, g, 11, 0.02); run(f, r, { steer: 1 }, 0.6); const y = r.yaw; run(f, r, { steer: 1 }, 0.3); return Math.abs(r.yaw - y) / 0.3; };
        expect(rate('board')).toBeGreaterThan(rate('ski'));
    });
    test('the board floats in loose snow, skis are faster on the piste', () => {
        const top = (g: Gear, groomed: number) => { const f = slope(0.4, groomed), r = going(f, g, 15, 0.4); run(f, r, {}, 12); return speedOf(r); };
        expect(top('ski', 1)).toBeGreaterThan(top('board', 1));
        expect(top('board', 0)).toBeGreaterThan(top('ski', 0));
    });
    test('the same input gives the same ride', () => {
        const a = going(w, 'ski', 10, 0.4), b = going(w, 'ski', 10, 0.4);
        for (const r of [a, b]) { run(w, r, { steer: 0.7 }, 1); run(w, r, { jump: true }, 0.4); run(w, r, { steer: -1 }, 2); }
        expect(a).toEqual(b);
    });
});

describe('in the air', () => {
    const w = slope(0.4);
    test('a charged jump goes higher', () => {
        const air = (hold: number) => { const r = going(w, 'board', 14, 0.4); run(w, r, { jump: true }, hold); const ev = run(w, r, {}, 3); return (ev.find((e) => e.type === 'land') as { air: number }).air; };
        expect(air(0.6)).toBeGreaterThan(air(0.05) * 1.3);
    });
    test('a jump let go of just past the lip still counts, but not one long after', () => {
        const pop = (late: number) => {
            const r = going(w, 'ski', 14, 0.4), ev: Event[] = [];
            run(w, r, { jump: true }, 0.4); r.y += 0.5; r.air = true; r.airT = 0;
            run(w, r, { jump: true }, late, ev); run(w, r, {}, 0.05, ev);
            return ev.some((e) => e.type === 'takeoff' && e.pop > 3);
        };
        expect(pop(0.08)).toBe(true);
        expect(pop(0.2)).toBe(false);
    });
    test('carried off by a bump one goes on turning, and comes down on one\'s feet', () => {
        for (const g of both) for (const s of [-1, 1]) {
            const r = going(w, g, 18, 0.4), ev: Event[] = [];
            r.air = true; r.bump = true; r.airT = 0; r.y += 1.2;
            for (let t = 0; t < 3 && r.air; t += DT) step(w, r, { ...NO_INPUT, steer: s }, ev);
            expect(ev.map((e) => e.type), g).toEqual(['land']);
            expect(-Math.sign(r.x + 600), g).toBe(s);
            expect(Math.abs(r.yaw), g).toBeLessThan(0.9);
        }
    });
    test('half a turn lands tail first, a flip half done is a fall', () => {
        const r = going(w, 'board', 16, 0.4);
        run(w, r, { jump: true }, 0.6); run(w, r, { steer: 1 }, 0.15);
        const ev = run(w, r, {}, 3);
        expect(ev.some((e) => e.type === 'crash')).toBe(false);
        expect(ev.some((e) => e.type === 'trick' && e.name.includes('180'))).toBe(true);
        const f = going(w, 'ski', 16, 0.4);
        run(w, f, { jump: true }, 0.05);
        expect(run(w, f, { lean: 1 }, 1.4).some((e) => e.type === 'crash')).toBe(true);
    });
    test('tricks have names', () => {
        expect(trickOf({ gear: 'board', spin: 6.2, flip: 0, grabT: [0, 0.8, 0, 0, 0], airT: 1.4 }).name).toBe('360 Indy');
        expect(trickOf({ gear: 'ski', spin: 0, flip: -6.3, grabT: [0, 0, 0, 0, 0], airT: 1.4 }).name).toBe('Bakåtvolt');
    });
});

describe('the mountain', () => {
    let f: Field, w: World;
    beforeAll(() => { f = makeField(); w = makeWorld(f); }, 60000);
    test('it is always the same, and one mountain high', () => {
        expect(Math.abs(heightAt(f.h, 0, 10) - 900)).toBeLessThan(2);
        expect(heightAt(f.h, pisteX(2000), 2000)).toBeLessThan(140);
        const again = makeField();
        expect(again.h.every((v, i) => v === f.h[i])).toBe(true);
    }, 60000);
    test('nothing stands on the piste, and it is never too steep to begin on', () => {
        for (let z = 40; z < 2040; z += 3) {
            const x = pisteX(z), g = ground(w, x, z, [0, 0, 0]);
            expect(w.near(x, z).some((s) => Math.hypot(s.x - x, s.z - z) < s.r + 3), `z ${z}`).toBe(false);
            expect(Math.hypot(g[1]!, g[2]!), `z ${z}`).toBeLessThan(1);
        }
    });
    test('nobody has to pole along through the ravine', () => {
        for (const g of both) {
            const r = newRider(w, g, ravineX(1450), 1450); r.vz = 10; let slow = 99, t = 0;
            for (; t < 60 && r.z < 1800; t += DT) {
                const v = speedOf(r), a = r.z + 7 + v * 0.7; let d = r.yaw - Math.atan2(ravineX(a) - r.x, a - r.z); d -= Math.round(d / 6.2832) * 6.2832;
                step(w, r, r.air ? NO_INPUT : { ...NO_INPUT, steer: Math.max(-1, Math.min(1, d * 2.6)) }, []); slow = Math.min(slow, speedOf(r));
            }
            expect(slow, g).toBeGreaterThan(7);
            expect(r.z, g).toBeGreaterThan(1799);
        }
    });
    test('a kicker throws one, and one comes down on one\'s feet', () => {
        for (const k of KICKERS) for (const g of both) {
            const s = Math.sin(k.yaw), c = Math.cos(k.yaw), back = KICKER.len * k.size + 6, x = k.x - s * back, z = k.z - c * back;
            const r = newRider(w, g, x, z, k.yaw), n = ground(w, x, z, [0, 0, 0]);
            r.vx = s * 16; r.vz = c * 16; r.vy = n[1]! * r.vx + n[2]! * r.vz;
            const ev = run(w, r, {}, 5), big = ev.filter((e) => e.type === 'land').map((e) => (e as { dist: number }).dist);
            expect(Math.max(...big), `kicker ${k.z}`).toBeGreaterThan(9);
            expect(ev.some((e) => e.type === 'crash'), `kicker ${k.z} ${g}`).toBe(false);
        }
    });
    test('one gets all the way down with nothing but the piste in view', () => {
        for (const g of both) {
            const r = newRider(w, g), ev: Event[] = [];
            let t = 0;
            while (r.z < 1950 && t < 400) {
                // look ahead down the piste and steer there; brake when it is too fast
                const v = speedOf(r), ahead = r.z + 8 + v * 0.9, want = Math.atan2(pisteX(ahead) - r.x, ahead - r.z);
                let d = r.yaw - want; d -= Math.round(d / 6.2832) * 6.2832;
                step(w, r, { steer: r.air ? 0 : Math.max(-1, Math.min(1, d * 2.2)), lean: r.air ? 0 : v < 7 ? 1 : v > 19 ? -1 : 0, jump: false, grab: 0 }, ev);
                t += DT;
            }
            expect(r.z, `${g} after ${t.toFixed(0)} s`).toBeGreaterThan(1949);
            expect(ev.filter((e) => e.type === 'crash').length).toBeLessThan(2);
        }
    }, 60000);
});
