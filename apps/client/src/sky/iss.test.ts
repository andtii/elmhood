import { describe, expect, it } from 'vitest';
import { ISS_OLD, issLine, Station } from './iss.ts';
import { orbit, readElements } from './sgp4.ts';

// CelesTrak's of 8 October 2026
const L1 = '1 25544U 98067A   26281.98258931  .00005946  00000+0  11685-3 0  9991', L2 = '2 25544  51.6313  96.9458 0006821 239.5445 120.4870 15.48782794589392';
const at = (s: string) => Date.parse(s);
const HOUR = 3_600_000;

describe('the space station\'s orbit', () => {
    it('is where the sgp4 library has it, to some metres', () => {
        const go = orbit(readElements(L1, L2)!);
        for (const [t, x, y, z] of [
            ['2026-10-08T00:00Z', 3901.730, 1773.830, -5278.706], ['2026-10-08T17:45Z', -4253.465, 86.383, 5299.073], ['2026-10-13T00:24Z', -960.781, -6691.008, -720.603],
        ] as const) {
            const r = go(at(t))!;
            expect(Math.hypot(r.x - x, r.y - y, r.z - z)).toBeLessThan(0.05);
        }
    });
    it('and stands over Älmhult where skyfield has it', () => {
        const s = Station.from(L1, L2)!;
        for (const [t, el, az, far] of [['2026-10-08T00:00Z', -52.497, 184.195, 10613.4], ['2026-10-08T17:45Z', -27.288, 321.355, 6709.5], ['2026-10-13T00:24Z', -59.117, 312.114, 11435.9]] as const) {
            const p = s.look(at(t))!;
            expect(Math.abs(p.elevation - el)).toBeLessThan(0.1); expect(Math.abs(p.azimuth - az)).toBeLessThan(0.3); expect(Math.abs(p.far - far)).toBeLessThan(10);
        }
    });
    it('what isn\'t two lines of elements is none, and old ones tell nothing', () => {
        expect(Station.from('', '')).toBeNull();
        expect(Station.from(L2, L1)).toBeNull();
        const s = Station.from(L1, L2)!;
        expect(s.look(s.epoch + ISS_OLD + 1)).toBeNull();
        expect(s.next(s.epoch + ISS_OLD + 1, s.epoch + 2 * ISS_OLD)).toBeNull();
    });
});

describe('when one sees it', () => {
    const s = Station.from(L1, L2)!;
    it('is when the owner\'s other apps said: 17, 18 and 19 October, early', () => {
        const found: string[] = [];
        for (let t = at('2026-10-09T00:00Z'), end = at('2026-10-19T12:00Z'); ;) {
            const p = s.next(t, end);
            if (!p) break;
            found.push(`${new Date(p.start).toISOString().slice(5, 16)} ${Math.round(p.top)}`);
            t = p.end + 60_000;
        }
        // 06:30, 05:44 and 06:31 in Sweden
        expect(found).toEqual(['10-17T04:30 15', '10-18T03:44 11', '10-19T04:31 23']);
    });
    it('is only while the sun is down here and up there', () => {
        const p = s.next(at('2026-10-17T00:00Z'), at('2026-10-18T00:00Z'))!;
        expect(s.seen(p.start)).toBe(true); expect(s.seen(p.end)).toBe(true);
        expect(s.seen(p.start - 5000)).toBe(false); expect(s.seen(p.end + 5000)).toBe(false);
    });
    it('is found while it is on its way over too, and not once it has gone', () => {
        const a = at('2026-10-17T00:00Z'), p = s.next(a, a + 24 * HOUR)!;
        const mid = s.next((p.start + p.end) / 2, p.end + HOUR)!;
        expect(Math.abs(mid.end - p.end)).toBeLessThanOrEqual(5000);
        expect(s.next(p.end + 5000, p.end + HOUR)).toBeNull();
    });
    it('is told in words', () => {
        const p = { start: 120_000, end: 300_000, top: 33.7, azimuth: 226 };
        expect(issLine(p, 0)).toBe('ISS syns om 2 min, max 34°, titta mot sydväst');
        expect(issLine({ ...p, azimuth: 350 }, 100_000)).toBe('ISS syns om 1 min, max 34°, titta mot norr');
    });
});
