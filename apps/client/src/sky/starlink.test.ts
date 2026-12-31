import { describe, expect, it } from 'vitest';
import { Station } from './iss.ts';
import { Trains } from './starlink.ts';
import type { Seen } from './stars.ts';

// the space station's of 8 October 2026 stands in for them: seen from here on 19 October, 04:31 UTC
const L1 = '1 25544U 98067A   26281.98258931  .00005946  00000+0  11685-3 0  9991', L2 = '2 25544  51.6313  96.9458 0006821 239.5445 120.4870 15.48782794589392';
/** The same orbit, so many degrees behind. */
const behind = (d: number) => `${L2.slice(0, 43)}${((120.487 - d + 360) % 360).toFixed(4).padStart(8)}${L2.slice(51)}`;
const p = Station.from(L1, L2)!.next(Date.parse('2026-10-19T00:00Z'), Date.parse('2026-10-19T12:00Z'))!, mid = (p.start + p.end) / 2;

describe('Starlink\'s newest', () => {
    const see = (t: Trains, now: number, dt = 1) => { const out: Seen[] = []; t.see(now, dt, out); return out; };
    it('are seen when the station would be, coming and going softly', () => {
        const t = new Trains([[L1, L2]]);
        expect(see(t, p.start - 60_000)).toEqual([]);
        expect(see(t, mid)[0]!.k).toBeCloseTo(0.25);
        expect(see(t, mid + 1000, 10)[0]!.k).toBe(1);
        expect(see(t, p.end + 10_000)[0]!.k).toBeCloseTo(0.75);
        expect(see(t, p.end + 60_000, 10)).toEqual([]);
    });
    it('move between two looks too', () => {
        const t = new Trains([[L1, L2]]), a = { ...see(t, mid)[0]! }, b = see(t, mid + 500, 0.5)[0]!;
        expect(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)).toBeGreaterThan(1e-4);
        expect(Math.hypot(b.x, b.y, b.z)).toBeCloseTo(1);
    });
    it('each has its name, but a few close together have one between them', () => {
        const row = (...d: number[]) => see(new Trains(d.map((v) => [L1, behind(v)] as [string, string])), mid).map((s) => s.named);
        expect(row(0, 0.3, 0.6)).toEqual([true, false, false]);
        expect(row(0, 4)).toEqual([true, true]);
    });
    it('broken lines are left out', () => { expect(new Trains([['', ''], [L1, L2]]).all).toHaveLength(1); });
});
