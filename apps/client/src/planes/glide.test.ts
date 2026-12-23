import { describe, expect, it } from 'vitest';
import type { Plane } from '@elmhood/protocol';
import { Glides } from './glide.ts';
import { placeAt, type Place } from './geo.ts';

const none = (): Place => ({ x: 0, y: 0, z: 0, yaw: 0 }), M = 111_300;
/** A plane that flies as told, seen every `every` s: the places it is drawn at, ten a second, and how far they are from where it really is. */
function flown(every: number, gs: number, turn: (s: number) => number, seconds = 600) {
    let lat = 56.6, lon = 14, trk = 90;
    const g = new Glides(), out: Place[] = [], off: number[] = [];
    let p = null as unknown as Plane;
    for (let i = 0; i < seconds * 10; i++) {
        const t = i * 100, now = { id: 'a', call: '', type: '', cat: 'A3', lat, lon, alt: 3000, gs, trk, vs: 0, at: t };
        if (i % (every * 10) === 0) p = now;
        const at = { ...g.place(p, t, none()) }, real = placeAt(now, t, none());
        out.push(at); off.push(Math.hypot(at.x - real.x, at.z - real.z));
        trk += turn(i / 10) * 0.1;
        lat += (Math.cos((trk * Math.PI) / 180) * gs * 0.1) / M; lon += (Math.sin((trk * Math.PI) / 180) * gs * 0.1) / (M * Math.cos((lat * Math.PI) / 180));
    }
    let fast = 0;
    for (let i = 1; i < out.length; i++) fast = Math.max(fast, Math.hypot(out[i]!.x - out[i - 1]!.x, out[i]!.z - out[i - 1]!.z) / 0.1);
    return { fast, off: Math.max(...off) };
}

describe('a plane between its reports', () => {
    it('straight on: as if it were seen all the time', () => {
        const { fast, off } = flown(120, 230, () => 0);
        expect(fast).toBeLessThan(245);
        expect(off).toBeLessThan(80);
    });
    it('turning for an airport it never jumps: it goes some three times as fast for a while, at most', () => {
        // a right angle to land, a while after a report, and a half circle in a hold
        for (const turn of [(s: number) => (s > 130 && s < 160 ? 3 : 0), (s: number) => (s % 240 < 60 ? 3 : 0)]) for (const every of [60, 120]) {
            const { fast } = flown(every, 110, turn);
            expect(fast, `${every} s`).toBeLessThan(110 * 3.2);
        }
    });
    it('one far away from where it was thought to be is just there; one gone is forgotten', () => {
        const g = new Glides(), p = { id: 'a', call: '', type: '', cat: '', lat: 56.6, lon: 14, alt: 9000, gs: 230, trk: 0, vs: 0, at: 0 };
        g.place(p, 0, none());
        const far = { ...p, lat: 57.3, at: 60_000 };
        expect(g.place(far, 60_000, none())).toEqual(placeAt(far, 60_000, none()));
        g.keep([]);
        const back = { ...p, lat: 56.65, at: 70_000 };
        expect(g.place(back, 70_000, none())).toEqual(placeAt(back, 70_000, none()));
    });
});
