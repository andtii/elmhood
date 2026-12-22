import { writeFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { ground, makeWorld } from './features.ts';
import { DT, newRider, NO_INPUT, speedOf, step, type Event, type Gear } from './sim.ts';
import { lead, runSlide, SLIDE, SLIDE_FROM, SLIDE_TO, type Slide, type SlideEvent } from './slide.ts';
import { makeField, slideX } from './terrain.ts';
import { STARTS } from './tricks.ts';

const w = makeWorld(makeField()), from = STARTS.find((s) => s.id === 'lavin')!;
/** One ride from the start on the map: no faster than `top` (m/s), standing still for `rests` × 3 s on the way. */
function ride(gear: Gear, top: number, rests = 0, side = 0) {
    const r = newRider(w, gear, from.x, from.z, from.yaw), out: SlideEvent[] = [], ev: Event[] = []; r.vx = Math.sin(from.yaw) * from.v; r.vz = Math.cos(from.yaw) * from.v;
    let s: Slide | null = null, t = 0, rest = 0, near = 1e9, had = 0;
    while (t < 200 && !out.some((e) => e.type !== 'start')) {
        const v = speedOf(r), a = r.z + 6 + v * 0.7; let d = r.yaw - Math.atan2(slideX(a) + (r.z > 800 ? side : 0) - r.x, a - r.z); d -= Math.round(d / 6.2832) * 6.2832;
        if (had < rests && r.z > 820 + had * 130) { had++; rest = 3; }
        const x0 = r.x, z0 = r.z; if (rest > 0) rest -= DT; else step(w, r, r.air ? NO_INPUT : { steer: Math.max(-1, Math.min(1, d * 2.6)), lean: v < 7 ? 1 : v > top ? -1 : top > 25 ? 1 : 0, jump: false, grab: 0 }, ev);
        s = runSlide(s, x0, z0, r.x, r.z, DT, out); if (s?.on) near = Math.min(near, lead(s, r.z)); t += DT;
    }
    return { end: out.at(-1), t, near, falls: ev.filter((e) => e.type === 'crash').length, r };
}

describe('Lavinsidan', () => {
    test('one who rides calmly gets away, one who hurries by more, one who dawdles is caught', () => {
        const said: string[] = [];
        for (const g of ['ski', 'board'] as Gear[]) {
            const by = (top: number, rests = 0) => { const q = ride(g, top, rests); said.push(`${g} ${top} rests ${rests}: ${JSON.stringify(q.end)} ${q.t.toFixed(0)} s, nearest ${q.near.toFixed(0)}, falls ${q.falls}`); return q; };
            const calm = by(13), mid = by(19), fast = by(30), fell = by(30, 2), slow = by(8), lay = by(14, 6);
            if (process.env.SAY) continue;
            expect(mid.near).toBeGreaterThan(calm.near); expect(calm.end, said.at(-6)).toMatchObject({ type: 'finish' }); expect(fast.end).toMatchObject({ type: 'finish' }); expect((fast.end as { lead: number }).lead).toBeGreaterThan((calm.end as { lead: number }).lead + 20);
            expect(fell.end, said.at(-3)).toMatchObject({ type: 'finish' }); expect(slow.end).toMatchObject({ type: 'caught' }); expect(lay.end).toMatchObject({ type: 'caught' });
        }
        if (process.env.SAY) writeFileSync(process.env.SAY, said.join('\n'));
    });
    test('to the side of it one is out of its way', () => { expect(ride('ski', 14, 0, 130).end).toMatchObject({ type: 'aside' }); });
    test('it runs out by itself, and can be set off again', () => {
        const out: SlideEvent[] = [], g = SLIDE_FROM; let s = runSlide(null, g.x, g.z - 1, g.x, g.z + 1, DT, out); expect(s?.on).toBe(true); expect(SLIDE_FROM.z - s!.z).toBeCloseTo(SLIDE.above);
        s = runSlide(s, SLIDE_TO.x, SLIDE_TO.z - 1, SLIDE_TO.x, SLIDE_TO.z + 1, DT, out); expect(s?.on).toBe(false); for (let i = 0; i < 1200 && s; i++) s = runSlide(s, 0, 0, 0, 0, DT, out); expect(s).toBe(null);
        expect(runSlide(null, g.x, g.z - 1, g.x, g.z + 1, DT, out)?.on).toBe(true);
    });
    test('from its foot one comes on down to the piste', () => {
        for (const g of ['ski', 'board'] as Gear[]) { const r = newRider(w, g, slideX(1290), 1290); r.vz = 9; let t = 0; while (r.z < 1840 && t < 160) { const v = speedOf(r), a = r.z + 6 + v * 0.7; let d = r.yaw - Math.atan2(slideX(a) - r.x, a - r.z); d -= Math.round(d / 6.2832) * 6.2832; step(w, r, { steer: Math.max(-1, Math.min(1, d * 2.6)), lean: v < 9 ? 1 : 0, jump: false, grab: 0 }, []); t += DT; } expect(r.z, `${g} ${t.toFixed(0)}`).toBeGreaterThan(1839); }
        expect(ground(w, slideX(1838), 1838, [0, 0, 0])[0]!).toBeLessThan(160);
    });
});
