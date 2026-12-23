// Where people stop on their way: at shop windows and for their phones, never in a street; and who stops for a word.
import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { layPath, pathAt, prepNet, Router, type Path, type Spot } from '@elmhood/walk';
import { buildWalkNet, readTown } from '../../../../tools/scripts/walknet.ts';
import { dayOf } from './clock.ts';
import { LOOKS } from './looks.ts';
import { meeting, pauses, TALK } from './pauses.ts';
import { peopleMaker, walksMaker, type Walk } from './plan.ts';
import { wayAt } from './town.ts';

const { roads, tiles, places, opts } = readTown(resolve(process.cwd(), '../..'), ''), net = prepNet(buildWalkNet(roads, tiles, places, opts));
const router = new Router(net), who = peopleMaker(net, LOOKS), of = walksMaker(net, dayOf(Date.parse('2026-06-10T12:00:00Z')));
const all: { w: Walk; path: Path }[] = [];
for (let i = 0; all.length < 700; i++) for (const w of of(who(i)!)) if (!w.bike && !w.via) { const route = router.route(w.from, w.to); if (route && route.length > 1) all.push({ w, path: layPath(net, router, route, w.p.lane) }); }
const doors = net.places.filter((p) => p.k === 'shop').map((p) => [net.x[p.v]!, net.z[p.v]!] as const);

describe('stops on the way', () => {
    it('are before a shop, facing it, or for the phone; never in a street, at a door or with hands full', () => {
        const n = { window: 0, phone: 0 }, o: Spot = { x: 0, z: 0, yaw: 0, lift: 0, y: NaN };
        for (const { w, path } of all) {
            const l = pauses(w, path, net);
            expect(pauses(w, path, net)).toEqual(l);
            if (!l) continue;
            expect(w.along).toBeUndefined();
            l.forEach((q, i) => {
                n[q.does!]++;
                if (i) expect(q.s - l[i - 1]!.s).toBeGreaterThanOrEqual(12);
                expect(q.s > 9 && q.s < path.len - 9).toBe(true);
                expect(path.cross.some((c) => q.s > c.from - 1 && q.s < c.to + 1)).toBe(false);
                pathAt(path, q.s, o);
                if (q.does === 'phone') { expect(w.holds).not.toBe('cup'); return; }
                expect(w.p.role).not.toBe('child');
                const [x, z] = doors.reduce((a, d) => (Math.hypot(d[0] - o.x, d[1] - o.z) < Math.hypot(a[0] - o.x, a[1] - o.z) ? d : a));
                // beside a door, and looking at the wall it is in, not along the pavement
                expect(Math.hypot(x - o.x, z - o.z)).toBeLessThan(5.2);
                expect(Math.abs(Math.sin(q.yaw! - o.yaw))).toBeGreaterThan(0.85);
            });
            // and they are never faster than they walk for it, nor anywhere but on their way
            let was = 0;
            for (let t = w.start; t < w.start + 60_000 * 4; t += 250) { const s = wayAt({ w, pause: null, sniffs: l }, t); expect(s - was).toBeLessThanOrEqual(w.speed * 0.25 + 1e-6); expect(s).toBeGreaterThanOrEqual(was - 1e-9); was = s; }
        }
        console.log(`stops of ${all.length} walks:`, n);
        expect(n.window).toBeGreaterThan(all.length * 0.02);
        expect(n.phone).toBeGreaterThan(all.length * 0.05);
    });

    it('are none for those with a dog, on a bicycle or for a bus', () => {
        const { w, path } = all.find((q) => pauses(q.w, q.path, net))!;
        for (const more of [{ along: 'dog' }, { bike: true }, { until: 1 }, { speed: 2.8 }] as Partial<Walk>[]) expect(pauses({ ...w, ...more }, path, net)).toBeNull();
    });
});

describe('two who meet', () => {
    const w = all.map((q) => q.w).filter((q) => q.p.role !== 'child' && !q.along);
    const at = (q: Walk, x: number, yaw: number) => ({ w: q, x, z: 0, yaw });
    it('stop for a word now and then, the same two whichever is asked first, and only when they come towards each other', () => {
        let n = 0;
        for (let i = 0; i < 200; i++) {
            const a = w[i]!, b = w[i + 1]!;
            // (-sin yaw is the way along x: yaw -90 degrees goes that way)
            const ms = meeting(at(a, 0, -Math.PI / 2), at(b, 1.4, Math.PI / 2));
            expect(meeting(at(b, 1.4, Math.PI / 2), at(a, 0, -Math.PI / 2))).toBe(ms);
            if (ms) { n++; expect(ms >= TALK[0] && ms <= TALK[1]).toBe(true); }
            expect(meeting(at(a, 0, Math.PI / 2), at(b, 1.4, -Math.PI / 2))).toBe(0);   // past each other
            expect(meeting(at(a, 0, -Math.PI / 2), at(b, 1.4, -Math.PI / 2))).toBe(0);  // the same way
            expect(meeting(at(a, 0, -Math.PI / 2), at(b, 4, Math.PI / 2))).toBe(0);
        }
        expect(n).toBeGreaterThan(30);
        expect(n).toBeLessThan(95);
    });
});
