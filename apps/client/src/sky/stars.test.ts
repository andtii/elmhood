import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { fromSwedish } from '@elmhood/protocol';
import { LINES, STARS } from './starData.ts';
import { linePieces, skyTurn, starColour, starWay } from './stars.ts';
import { moonAt } from './sun.ts';

const RAD = Math.PI / 180;
/** Height and compass direction of the star of this magnitude and right ascension (whole degrees). */
function stands(ra: number, mag: number, ms: number) {
    const i = STARS.findIndex((v, k) => k % 4 === 0 && Math.abs(v - ra) < 1 && STARS[k + 2] === mag);
    const d = new Vector3(...starWay(STARS[i]!, STARS[i + 1]!)).applyMatrix3(skyTurn(ms));
    return [Math.asin(d.y) / RAD, (Math.atan2(d.x, -d.z) / RAD + 360) % 360];
}

describe('the stars over Älmhult', () => {
    // from the skyfield library, for 56.551 N 14.137 E
    const VEGA = [279.5, 0.03], SIRIUS = [101.6, -1.46], ARCTURUS = [214.2, -0.04], BETELGEUSE = [89.2, 0.5];
    it.each([
        ['Sirius, a winter night', SIRIUS, '2026-12-30T22:00Z', 15.14, 162.06],
        ['Vega, low in the north then', VEGA, '2026-12-30T22:00Z', 6.31, 347.54],
        ['Betelgeuse', BETELGEUSE, '2026-12-30T22:00Z', 40.66, 172.58],
        ['Vega, high at midsummer', VEGA, '2026-06-20T23:00Z', 70.79, 152.73],
        ['Arcturus', ARCTURUS, '2026-06-20T23:00Z', 35.30, 249.73],
        ['Arcturus some years on', ARCTURUS, '2030-03-01T04:00Z', 49.91, 208.37],
        ['Sirius under the horizon', SIRIUS, '2026-06-20T23:00Z', -48.95, 340.44],
    ])('%s', (_, [ra, mag], when, height, way) => {
        const [h, a] = stands(ra!, mag!, Date.parse(when));
        expect(Math.abs(h! - height)).toBeLessThan(0.1);
        expect(Math.abs(a! - way)).toBeLessThan(0.15);
    });
    it('turn by the same clock as the moon does: the Pleiades\' neighbour Aldebaran is by it when it should be', () => {
        // full moon in Taurus on 24 December 2026 (01:28 UTC): in the night before it stands within some 25 degrees of Aldebaran
        const t = fromSwedish(Date.parse('2026-12-23T22:00Z')), m = moonAt(t), [h, a] = stands(69.4, 0.85, t);
        expect(Math.hypot(m.elevation - h!, (m.azimuth - a!) * Math.cos(h! * RAD))).toBeLessThan(25);
    });
    it('the turn keeps every length, and east is not mixed up with west', () => {
        expect(skyTurn(Date.parse('2026-12-30T22:00Z')).determinant()).toBeCloseTo(-1 * -1, 6);
    });
});

describe('the stars there are', () => {
    it('are the brightest that rise here and those the constellations need, the brightest first', () => {
        const n = STARS.length / 4;
        expect(n).toBeGreaterThan(250); expect(n).toBeLessThan(400);
        let wrong = 0;
        for (let i = 1; i < n; i++) if (STARS[i * 4 + 2]! < STARS[i * 4 - 2]!) wrong++;
        expect(wrong).toBe(0);
        expect(Math.max(...LINES)).toBeLessThan(n);
    });
    it('no line of a constellation is longer than one can take in (a wrong star would be far off)', () => {
        const v = (k: number) => new Vector3(...starWay(STARS[k * 4]!, STARS[k * 4 + 1]!));
        const long: string[] = [];
        for (let i = 0; i < LINES.length; i += 2) { const d = v(LINES[i]!).angleTo(v(LINES[i + 1]!)) / RAD; if (d > 26 || d < 0.05) long.push(`${LINES[i]}-${LINES[i + 1]}: ${d.toFixed(1)}`); }
        expect(long).toEqual([]);
    });
    it('the lines are cut in short pieces on the sphere', () => {
        const p = linePieces();
        let far = 0, off = 0;
        for (let i = 0; i < p.length; i += 6) {
            const a = new Vector3(p[i], p[i + 1], p[i + 2]), b = new Vector3(p[i + 3], p[i + 4], p[i + 5]);
            far = Math.max(far, a.angleTo(b) / RAD); off = Math.max(off, Math.abs(a.length() - 1));
        }
        expect(far).toBeLessThan(3.6); expect(off).toBeLessThan(1e-6);
    });
    it('a red star is redder than a blue one, and no colour is out of bounds', () => {
        const red = starColour(1.85), blue = starColour(-0.2);
        expect(red[0] / red[2]).toBeGreaterThan(1.5); expect(blue[2]).toBeGreaterThan(blue[0]);
        for (const c of [red, blue, starColour(3), starColour(-1)].flat()) { expect(c).toBeGreaterThan(0.3); expect(c).toBeLessThanOrEqual(1); }
    });
});
