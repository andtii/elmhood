import { describe, expect, it } from 'vitest';
import { playerAt, StateSends, type Entity } from '@elmhood/protocol';
import { around, hear, INTERP_DELAY, poseAt, setsOut, type Sample } from './samples.ts';

const TICK = 1000 / 15;
const ent = (at: number | undefined, x: number, vx = 0, anim = 'idle'): Entity => ({ id: 1, ...playerAt(x, 140, 0, 0, vx, 0, 0, anim), at });
const pose = (samples: Sample[], now: number) => poseAt({ samples }, now, { x: 0, y: 0, z: 0, yaw: 0, anim: '' });

describe('what a page has heard of somebody', () => {
    it('is each state once, at the time the server read it', () => {
        const s: Sample[] = [];
        hear(s, ent(1000, 1), 1050, 5000);
        hear(s, ent(1000, 1), 1117, 5067);
        hear(s, ent(1100, 2), 1117, 5067);
        expect(s.map((q) => [q.t, q.e.x])).toEqual([[4950, 1], [5050, 2]]);
        // one that came quicker is still after the one before
        hear(s, ent(1200, 3), 1200, 5010);
        expect(s[2]!.t).toBe(5051);
        // a server from before `at`: as it comes
        hear(s, ent(undefined, 3), 1300, 5200);
        hear(s, ent(undefined, 3), 1367, 5267);
        expect(s.slice(3).map((q) => q.t)).toEqual([5200, 5267]);
        for (let k = 0; k < 40; k++) hear(s, ent(2000 + k, k), 2000 + k, 6000 + k);
        expect(s.length).toBe(20);
    });
    it('somebody who stood still sets out when they did', () => {
        const s: Sample[] = [{ t: 0, e: ent(0, 0) }, { t: 2000, e: ent(2000, 0.1, 1.5, 'walk') }];
        expect(setsOut(s[0]!, s[1]!)).toBeCloseTo(2000 - TICK);
        expect(pose(s, 1900 + INTERP_DELAY).x).toBe(0);
        expect(pose(s, 2000 - TICK / 2 + INTERP_DELAY).x).toBeCloseTo(0.05);
        expect(around(s, 1999)).toEqual([s[0], s[1]]);
        expect(setsOut({ t: 0 }, { t: 267 })).toBe(0);
    });
});

/** Somebody as their page has them, what it tells, the server's updates, and another page's picture of them: how far that is from where
 *  they were at most, and how much farther one picture is from the one before than they went. `always`: they tell at every tick. */
function drawn(where: (t: number) => { x: number; z: number }, phase: number, o: { far?: boolean; always?: boolean } = {}) {
    const sends = new StateSends(), samples: Sample[] = [];
    let known: Entity | null = null, told = 0, worst = 0, jump = 0, was: { x: number; z: number } | null = null;
    const step = 1000 / 60, way = 30;
    let tick = 0, update = 0;
    for (let k = 0; k < 60 * 60; k++) {
        const now = k * step;
        // the page's state, read by the server at once (the way there is the same for all of them)
        while (tick * TICK + phase <= now) {
            const t = tick++ * TICK + phase, p = where(t), q = where(t - 16), v = { x: (p.x - q.x) / 0.016, z: (p.z - q.z) / 0.016 };
            const s = playerAt(p.x, 140, p.z, 0, v.x, 0, v.z, v.x || v.z ? 'walk' : 'idle');
            if (o.always || sends.due(s, t)) { sends.sent(s, t); told++; known = { id: 1, ...s, at: Math.round(t) }; }
        }
        while (update * TICK <= now) { const t = update++ * TICK; if (known && (!o.far || update % 3 === 0)) hear(samples, known, t, t + way); }
        if (now < 1000) continue;
        const d = pose(samples, now), p = where(now - INTERP_DELAY - way);
        worst = Math.max(worst, Math.hypot(d.x - p.x, d.z - p.z));
        if (was) jump = Math.max(jump, Math.hypot(d.x - was.x, d.z - was.z) - Math.hypot(p.x - where(now - step - INTERP_DELAY - way).x, p.z - where(now - step - INTERP_DELAY - way).z));
        was = { x: d.x, z: d.z };
    }
    return { told: told / 60, worst, jump };
}

describe('somebody who tells only when the last word no longer holds', () => {
    // walks, stands two seconds in every five, and turns all the while
    const stroll = (speed: number, turn: number) => {
        const at: { x: number; z: number }[] = [{ x: 0, z: 0 }];
        for (let ms = 1; ms < 61_000; ms++) {
            const l = at[ms - 1]!, a = turn * Math.sin(ms / 1700), v = ms % 5000 < 3000 ? speed : 0;
            at.push({ x: l.x + Math.cos(a) * v / 1000, z: l.z + Math.sin(a) * v / 1000 });
        }
        return (t: number) => at[Math.max(0, Math.floor(t))]!;
    };
    it('is drawn where they were, and moves evenly', () => {
        for (const phase of [0, 20, 45, 66]) for (const [speed, turn] of [[1.5, 1], [5.5, 1], [11, 0.5]] as const) {
            const r = drawn(stroll(speed, turn), phase), all = drawn(stroll(speed, turn), phase, { always: true });
            expect(r.worst, `${speed} m/s, phase ${phase}`).toBeLessThan(all.worst + 0.04);
            expect(r.jump, `${speed} m/s, phase ${phase}`).toBeLessThan(all.jump + 0.01);
            expect(r.told).toBeLessThan(all.told / 2);
        }
    });
    it('far off too, but for a moment when they stop or set out', () => {
        const r = drawn(stroll(1.5, 1), 20, { far: true });
        expect(r.worst).toBeLessThan(0.35);
    });
});

describe('somebody who falls, by what they told', () => {
    const at = (y: number, vy: number, ms: number, ground?: (x: number, z: number) => number | null) =>
        poseAt({ samples: [{ t: 0, e: { ...ent(0, 5), y, vy } }] }, ms + INTERP_DELAY, { x: 0, y: 0, z: 0, yaw: 0, anim: '' }, ground).y;
    it('is never drawn below the ground they were above', () => {
        const flat = () => 140;
        expect(at(140.05, -55, 250)).toBeLessThan(127);
        expect(at(140.05, -55, 250, flat)).toBe(140);
        expect(at(139.95, -55, 250, flat)).toBe(139.95);   // their feet a little in it
        expect(at(150, -10, 200, flat)).toBeCloseTo(148);   // in the air they fall as before
        expect(at(150, 5, 200, flat)).toBeCloseTo(151);
        // in a cellar, a pool, or where no ground is loaded: as before
        expect(at(136, -10, 200, flat)).toBeCloseTo(134);
        expect(at(140, -10, 200, () => null)).toBeCloseTo(138);
    });
});
