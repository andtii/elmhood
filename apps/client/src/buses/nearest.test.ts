// Finding the road a stop stands by, for every stop and line when a timetable comes: the short way gives what looking at
// every piece does, and the lines between the towns are laid over once for all that come together.
import { describe, expect, it } from 'vitest';
import type { BusTimetable } from '@elmhood/protocol';
import home from '../../../../town/buses.json';
import line from '../../../../town/bus-lines/123-157.json';
import { passes, prepare, project } from '@elmhood/buses';
import { ready } from './ready.ts';
import { Together } from './towns.ts';

describe('the nearest place on a line', () => {
    const p = prepare(line as unknown as BusTimetable);
    it('is the one found by looking at all of it', () => {
        for (const l of p.lines) for (const s of p.tt.stops) {
            const all = passes(l, s.x, s.z, Infinity).reduce((a, b) => (b.off < a.off ? b : a)), got = project(l, s.x, s.z);
            expect(got.off).toBeCloseTo(all.off, 6);
            expect(got.s).toBeCloseTo(all.s, 4);
        }
    });
    it('within a distance, or nowhere', () => {
        const l = p.lines[0]!, s = p.tt.stops[0]!, { off, s: at } = project(l, s.x, s.z);
        expect(project(l, s.x, s.z, off + 0.1)).toEqual({ s: at, off });
        expect(project(l, s.x, s.z, off).off).toBe(Infinity);
        expect(project(l, 1e6, 1e6, 8).off).toBe(Infinity);
    });
    it('a timetable made again keeps the lines it had', () => {
        const tt = home as unknown as BusTimetable;
        expect(ready({ ...tt, shapes: [...tt.shapes] }).lines[0]).toBe(ready(tt).lines[0]);
    });
});

describe('files asked for together', () => {
    const later = () => { let ok!: () => void, no!: () => void; const p = new Promise<void>((a, b) => { ok = a; no = () => b(new Error('offline')); }); return { p, ok, no }; };
    const turn = () => new Promise((r) => setTimeout(r, 0));
    it('are told of once, when the last has come or failed', async () => {
        let n = 0;
        const t = new Together(() => { n++; }), a = later(), b = later(), c = later();
        for (const f of [a, b, c]) t.add(f.p);
        a.ok(); await turn(); b.ok(); await turn();
        expect(n).toBe(0);
        c.no(); await turn();
        expect(n).toBe(1);
        const again = later(); t.add(again.p); again.ok(); await turn();   // the failed one, asked for again
        expect(n).toBe(2);
    });
    it('and not at all when none came', async () => {
        let n = 0;
        const t = new Together(() => { n++; }), a = later();
        t.add(a.p); a.no(); await turn();
        expect(n).toBe(0);
    });
});
