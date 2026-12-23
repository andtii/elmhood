// Where people stop on their way: at shop windows and for their phones, never in a street; and who stops for a word.
import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { layPath, pathAt, prepNet, Router, type Path, type Spot } from '@elmhood/walk';
import { buildWalkNet, readTown } from '../../../../tools/scripts/walknet.ts';
import { dayOf } from './clock.ts';
import { LOOKS } from './looks.ts';
import type { CrossingFile } from '@elmhood/protocol';
import file from '../../../../town/crossings.json';
import { meeting, pauses, TALK } from './pauses.ts';
import { byTracks, tracksOn } from './tracks.ts';
import { peopleMaker, walksMaker, type Walk } from './plan.ts';
import { folk, state, townMoment } from './state.ts';
import { Town, wayAt } from './town.ts';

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

describe('level crossings', () => {
    const crossings = (file as unknown as CrossingFile).crossings, w = all.find((q) => q.w.p.role !== 'child' && !q.w.along && !q.w.holds)!.w;
    it('nobody stops on one, nor right before or after it: at Virdavägen and all the others', () => {
        expect(crossings.some((c) => c.id === 'virdavagen')).toBe(true);
        for (const c of crossings) for (const way of [1, -1]) {
            // 40 m along the road on either side of the tracks
            const at = [-40, -20, 0, 20, 40].map((u) => u * way), n = at.length, [dx, dz] = c.dir as [number, number];
            const path = layPath({ x: Float64Array.from(at, (u) => c.x + dx * u), z: Float64Array.from(at, (u) => c.z + dz * u), lift: new Float32Array(n), y: new Float32Array(n).fill(NaN) }, { crossing: () => false }, at.map((_, i) => i), 0.2);
            const o: Spot = { x: 0, z: 0, yaw: 0, lift: 0, y: NaN };
            let stops = 0, without = 0;
            for (let i = 0; i < 600; i++) {
                const one = { ...w, id: `${c.id}${way}.${i}` }, tracks = tracksOn(path, crossings, one.id);
                expect(tracks.length).toBe(1);
                const past = (s: number) => { pathAt(path, s, o); return Math.abs((o.x - c.x) * dx + (o.z - c.z) * dz); };
                for (const q of pauses(one, path, net, tracks) ?? []) { stops++; expect(past(q.s), c.id).toBeGreaterThan(c.line + 2); }
                for (const q of pauses(one, path, net) ?? []) if (past(q.s) < c.line) without++;
                // (two who meet are asked the same)
                for (let s = 0; s < path.len; s += 0.5) if (past(s) < c.line + 2) expect(byTracks(tracks, s)).toBe(true);
            }
            expect(stops, c.id).toBeGreaterThan(15);
            expect(without, c.id).toBeGreaterThan(5);   // (it was so before)
        }
    });
    it('nor on the walks over the tracks in town', () => {
        const skane = crossings.filter((c) => c.area === '');
        let over = 0;
        for (const { w: q, path } of all) {
            const tracks = tracksOn(path, skane, q.id);
            over += tracks.length;
            for (const s of pauses(q, path, net, tracks) ?? []) expect(byTracks(tracks, s.s)).toBe(false);
        }
        expect(over).toBeGreaterThan(0);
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

describe('somebody about to set off', () => {
    it('has their way ready, for their door, and is nobody anywhere until then', () => {
        const town = new Town(net, net), was = { town: state.town, fixed: state.fixed }, r = Date.parse('2026-06-10T10:00:00Z');
        state.fixed = null;
        const off = townMoment(r) - r;
        let ahead = 0;
        for (let i = 0; i < 60; i++) {
            const t = r + off + i * 500;
            town.refresh(t, 140, -60, 2500);
            for (let k = 0; k < 4000 && town.step(t); k++);
            state.town = town;
            const seen = new Set(folk(r + i * 500).map(([id]) => id));
            for (const [id, k] of town.walkers) if (t < k.w.start) { ahead++; expect(seen.has(id), id).toBe(false); expect(k.w.start - t).toBeLessThanOrEqual(2000); }
        }
        Object.assign(state, was);
        expect(ahead).toBeGreaterThan(0);
    });
});
