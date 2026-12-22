import { beforeAll, describe, expect, test } from 'vitest';
import { BEAR, BEAST_DT, DENS, hunter, makeBeasts, stepBeasts, type Beast, type BeastEvent, type Seen } from './beasts.ts';
import { GOAL, ground, HOUSES, inHouse, KICKER, KICKERS, makeWorld, TRACK_Z, TRAIN, type World } from './features.ts';
import { COURSES, MISS, runRace, type Race, type RaceEvent } from './race.ts';
import { DT, newRider, NO_INPUT, speedOf, step, type Event, type Gear, type Rider } from './sim.ts';
import { makeField, offRun, RUNS, TOWER_AT, TOWN, type Run } from './terrain.ts';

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

describe('the runs', () => {
    test('each can be ridden from end to end, with nothing standing on it and no cliff', () => {
        for (const run of RUNS) for (let z = run.z0 + 20; z < run.z1 - 20; z += 3) {
            const x = run.x(z), g = ground(w, x, z, [0, 0, 0]);
            expect(w.near(x, z).some((s) => Math.hypot(s.x - x, s.z - z) < s.r + 3), `${run.name} ${z}`).toBe(false);
            expect(Math.hypot(g[1]!, g[2]!), `${run.name} ${z}`).toBeLessThan(1.25);
        }
    });
    test('the village stands on level ground, clear of the runs, the tower beside the piste', () => {
        const flat = (x: number, z: number) => { const g = ground(w, x, z, [0, 0, 0]); return Math.hypot(g[1]!, g[2]!); };
        for (const h of HOUSES) { expect(flat(h.x, h.z), h.name).toBeLessThan(0.02); expect(Math.abs(ground(w, h.x, h.z, [0, 0, 0])[0]! - TOWN.y)).toBeLessThan(0.3); }
        // the way through the arch is open, from the slope to the hotel, and no house stands in another
        for (let z = 2058; z < 2150; z += 2) for (const u of [-6, 0, 6]) expect(w.near(GOAL.x + u, z).some((s) => Math.hypot(s.x - GOAL.x - u, s.z - z) < s.r + 0.6), `${u} ${z}`).toBe(false);
        HOUSES.forEach((p, i) => { for (const q of HOUSES.slice(i + 1)) for (let a = -1; a <= 1; a += 0.25) for (const b of [-1, 0, 1]) { const x = p.x + (a * p.len / 2) * Math.cos(p.yaw) + (b * p.wid / 2) * Math.sin(p.yaw), z = p.z - (a * p.len / 2) * Math.sin(p.yaw) + (b * p.wid / 2) * Math.cos(p.yaw); expect(inHouse(q, x, z, 1.5), `${p.name} ${q.name}`).toBe(false); } });
        for (const run of RUNS as Run[]) expect(offRun(run, TOWER_AT.x, TOWER_AT.z)).toBeGreaterThan(run.half + 10);
        expect(flat(TOWER_AT.x, TOWER_AT.z)).toBeLessThan(0.05);
    });
});

describe('the jumps', () => {
    test('no more than there are bits for, and each gives its bonus once', () => {
        expect(KICKERS.length).toBeLessThan(31);
        const i = 6, k = KICKERS[i]!, back = KICKER.len * k.size + 6, r = newRider(w, 'ski', k.x - Math.sin(k.yaw) * back, k.z - Math.cos(k.yaw) * back, k.yaw), start = { ...r };
        const once = () => { const v = r.jumps, s = r.score; Object.assign(r, start, { jumps: v, score: s }); r.vx = Math.sin(k.yaw) * 17; r.vz = Math.cos(k.yaw) * 17; const ev: Event[] = []; for (let t = 0; t < 4; t += DT) step(w, r, NO_INPUT, ev); return ev.find((e) => e.type === 'jump'); };
        expect(once()).toMatchObject({ k: i, first: true }); expect(once()).toMatchObject({ k: i, first: false, points: 0 });
    });
    test('letting go early on a kicker, or late, counts all the same', () => {
        let left = 0;
        KICKERS.forEach((q, i) => { for (const gear of ['ski', 'board'] as Gear[]) for (const early of [5 * q.size, 1]) {
            const s = Math.sin(q.yaw), c = Math.cos(q.yaw), back = KICKER.len * q.size + 8, r = newRider(w, gear, q.x - s * back, q.z - c * back, q.yaw), ev: Event[] = [], v = q.name === 'Tåghoppet' ? 18 : 13; let on = false; r.vx = s * v; r.vz = c * v; // (over the train takes more)
            for (let t = 0; t < 7 && !ev.some((e) => e.type === 'jump' || e.type === 'crash'); t += DT) { const d = (q.x - r.x) * s + (q.z - r.z) * c, n = ev.length; step(w, r, { ...NO_INPUT, jump: !r.air && d < 14 && d > early }, ev); if (ev.slice(n).some((e) => e.type === 'takeoff' && e.pop > 0) && d > -1 && d < KICKER.len * q.size) on = true; }
            // (a bump before it may carry one over the whole of it)
            if (on) { left++; expect(ev.find((e) => e.type === 'jump' || e.type === 'crash'), `${q.name} ${gear} ${early}`).toMatchObject({ type: 'jump', k: i }); }
        } });
        expect(left).toBeGreaterThan(KICKERS.length * 3);
    });
    test('one can fly over the train', () => {
        const k = KICKERS.findIndex((q) => q.name === 'Tåghoppet'), q = KICKERS[k]!;
        expect(q.x).toBeGreaterThan(TRAIN.x0 + 4);
        for (const g of ['ski', 'board'] as Gear[]) for (const v of [16, 20]) {
            const back = KICKER.len * q.size + 4, r = newRider(w, g, q.x - Math.sin(q.yaw) * back, q.z - Math.cos(q.yaw) * back, q.yaw), ev: Event[] = []; r.vx = Math.sin(q.yaw) * v; r.vz = Math.cos(q.yaw) * v;
            for (let t = 0; t < 3.5; t += DT) step(w, r, NO_INPUT, ev);
            expect(ev.some((e) => e.type === 'crash'), `${g} ${v}`).toBe(false); expect(r.z).toBeGreaterThan(TRACK_Z + 4);
        }
    });
});

describe('what one can ride into', () => {
    test('every trunk, rock, post and house is found where it stands', () => {
        const missed = (l: readonly { x: number; z: number }[]) => l.filter((t) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !w.near(t.x + a! * 0.3, t.z + b! * 0.3).some((s) => Math.hypot(s.x - t.x, s.z - t.z) < 0.01))).length;
        expect(w.trees.length).toBeGreaterThan(5000); expect(missed(w.trees.filter((t) => t.kind < 2))).toBe(0); expect(missed(w.rocks.filter((r) => r.kind < 2))).toBe(0); expect(missed(w.masts)).toBe(0); expect(missed(w.lift.towers)).toBe(0);
    });
    test('the reindeer run round the kickers, not into them', () => {
        const inside = (b: Beast) => KICKERS.some((k) => { const dx = b.x - k.x, dz = b.z - k.z, s = Math.sin(k.yaw), c = Math.cos(k.yaw), t = dx * s + dz * c; return t > -KICKER.len * k.size && t < 1.5 && Math.abs(dx * c - dz * s) < KICKER.half * k.size; });
        // a herd driven at every kicker from three sides
        for (const k of KICKERS) for (const turn of [0, 1.6, 3.1]) {
            const all = makeBeasts(w).filter((b) => b.kind === 'ren' && b.group === 0), a = k.yaw + turn, s = Math.sin(a), c = Math.cos(a); let ran = 0;
            all.forEach((b, i) => { b.x = k.x - s * (30 + (i >> 2) * 3) + c * ((i % 4) * 3 - 4.5); b.z = k.z - c * (30 + (i >> 2) * 3) - s * ((i % 4) * 3 - 4.5); b.yaw = a; b.mode = 'run'; b.t = 0; b.v = 11; });
            const who: Seen = { x: k.x - s * 50, y: 0, z: k.z - c * 50, vx: s * 14, vz: c * 14, air: false, down: 0 };
            for (let t = 0; t < 6; t += BEAST_DT) { who.x += who.vx * BEAST_DT; who.z += who.vz * BEAST_DT; stepBeasts(w, all, [who], []); for (const b of all) { expect(inside(b), `${k.name} ${turn}`).toBe(false); ran = Math.max(ran, b.v); } }
            expect(ran).toBeGreaterThan(8);
        }
    });
});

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
    test('a middling rider gets through each, and for a medal', async () => {
        const said: string[] = [];
        for (let i = 0; i < COURSES.length; i++) for (const gear of ['ski', 'board'] as Gear[]) for (const top of [17, 24]) {
            const c = COURSES[i]!, s = c.gates[0]!, r = newRider(w, gear, s.x - Math.sin(s.yaw) * 25, s.z - Math.cos(s.yaw) * 25, s.yaw), ev: Event[] = [], rv: RaceEvent[] = []; let race: Race | null = null;
            r.vz = 8;
            for (let t = 0; t < 200 && !rv.some((e) => e.type === 'finish' || e.type === 'off'); t += DT) { const x = r.x, z = r.z; step(w, r, pilot(r, through(i), top), ev); race = runRace(race, x, z, r.x, r.z, DT, rv); }
            const f = rv.at(-1)!; said.push(`${c.name} ${gear} ${top}: ${f.type} ${'time' in f ? `${f.time.toFixed(1)} missed ${f.missed} medal ${f.medal}` : `gate ${rv.filter((e) => e.type === 'gate').length}`} crashes ${ev.filter((e) => e.type === 'crash').length}`);
            if (top === 17 && !process.env.SAY) { expect(f, said.at(-1)).toMatchObject({ type: 'finish' }); expect((f as { medal: number }).medal, said.at(-1)).toBeGreaterThan(0); }
        }
        if (process.env.SAY) (await import('node:fs')).writeFileSync(process.env.SAY, said.join('\n'));
    }, 60000);
});

describe('the animals', () => {
    const run = (b: Beast[], who: (t: number) => Seen, s: number) => { const ev: BeastEvent[] = []; for (let t = 0; t < s; t += BEAST_DT) stepBeasts(w, b, [who(t)], ev); return ev; };
    const still = (x: number, z: number): Seen => ({ x, y: 0, z, vx: 0, vz: 0, air: false, down: 0 });
    test('reindeer keep to themselves until one comes, then run off together', () => {
        const b = makeBeasts(w), herd = b.filter((q) => q.kind === 'ren' && q.group === 0), x = herd[0]!.x, z = herd[0]!.z;
        expect(run(b, () => still(0, -200), 5)).toEqual([]);
        const ev = run(b, (t) => ({ ...still(x - 30, z - 20 + t * 8), vz: 8 }), 5);
        expect(ev.filter((e) => e.type === 'bolt' && e.herd === 0).length).toBe(1);
        for (const q of herd) expect(Math.hypot(q.x - x, q.z - z)).toBeGreaterThan(25);
        const mx = herd.reduce((s, q) => s + q.x, 0) / herd.length, mz = herd.reduce((s, q) => s + q.z, 0) / herd.length;
        for (const q of herd) expect(Math.hypot(q.x - mx, q.z - mz)).toBeLessThan(30);
    });
    test('every herd stands by a run, where one rides past it', () => {
        for (const b of makeBeasts(w)) if (b.kind === 'ren') expect(Math.min(...RUNS.map((r) => Math.abs(b.x - r.x(b.z)))), `herd ${b.group}`).toBeLessThan(40);
    });
    test('a bear wakes, warns, and takes who dawdles but not who rides on', () => {
        for (let i = 0; i < DENS.length; i++) {
            const d = DENS[i]!, a = makeBeasts(w), slow = run(a, () => still(d.x - 40, d.z), 14);
            expect(slow.map((e) => e.type).filter((t) => t !== 'bolt').slice(0, 2), `bear ${i}`).toEqual(['wake', 'caught']);
            const b = makeBeasts(w), fast = run(b, (t) => ({ ...still(d.x - 40, d.z - 30 + t * 19), vz: 19 }), 24);
            expect(fast.some((e) => e.type === 'caught'), `bear ${i}`).toBe(false); expect(fast.some((e) => e.type === 'shaken'), `bear ${i}`).toBe(true);
        }
    });
    test('it warns before it runs, and all goes the same every time', () => {
        const d = DENS[0]!, a = makeBeasts(w), b = makeBeasts(w), who = () => still(d.x - 35, d.z);
        run(a, who, BEAR.roar - 0.2); expect(hunter(a, who())!.bear.mode).toBe('roar'); expect(Math.hypot(a.find((q) => q.kind === 'bear')!.x - d.x, 0)).toBeLessThan(0.1);
        run(a, who, 4); run(b, who, BEAR.roar - 0.2); run(b, who, 4); expect(a).toEqual(b);
    });
});
