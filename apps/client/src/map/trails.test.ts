import { describe, expect, it } from 'vitest';
import { fmtLen, pickTrail, trailLine, type Trail } from './trails.ts';
import region from '../../../../town/region.json';
import file from '../../../../town/trails.gen.json';
import type { MapView } from './view.ts';

const t = (id: string, ...lines: number[][]): Trail => ({ id, name: id, kind: 'led', colour: '#2f6fd6', len: 100, src: 'osm', lines });
const v: MapView = { cx: 0, cz: 0, scale: 1, w: 200, h: 200 };   // 1 px per metre, (0, 0) at the middle

describe('trails on the map', () => {
    it('a tap picks the nearest trail within reach, at the point nearest the tap', () => {
        const trails = [t('a', [-50, 0, 50, 0]), t('b', [-50, 20, 50, 20])];
        const p = pickTrail(trails, v, 100 + 10, 100 + 6, 12)!;   // world (10, 6): 6 m from a, 14 m from b
        expect(p.trail.id).toBe('a');
        expect(p.x).toBeCloseTo(10); expect(p.z).toBeCloseTo(0);
        expect(pickTrail(trails, v, 100, 100 + 60, 12)).toBeNull();
        // zoomed out a tap reaches as many pixels, more metres
        expect(pickTrail(trails, { ...v, scale: 0.1 }, 100, 100 + 0.5, 12)?.trail.id).toBe('a');
    });

    it('lengths in Swedish', () => {
        expect(fmtLen(740)).toBe('740 m');
        expect(fmtLen(2400)).toBe('2,4 km');
    });

    it('the card of a tapped spot names the trail and its length, and says when there is no ground yet', () => {
        expect(trailLine({ name: 'Älmetrailen', len: 2800 }, true)).toBe('🥾 Älmetrailen · 2,8 km');
        expect(trailLine({ name: 'Sjöleden', len: 740 }, false)).toBe('🥾 Sjöleden · 740 m · inte byggt än');
    });

    it('every trail lies inside the region, so the map reaches all of it', () => {
        const trails = (file as unknown as { trails: Trail[] }).trails;
        expect(trails.length).toBeGreaterThan(0);
        for (const tr of trails) for (const l of tr.lines) for (let i = 0; i + 1 < l.length; i += 2) {
            expect(l[i]!).toBeGreaterThanOrEqual(region.minX); expect(l[i]!).toBeLessThanOrEqual(region.maxX);
            expect(l[i + 1]!).toBeGreaterThanOrEqual(region.minZ); expect(l[i + 1]!).toBeLessThanOrEqual(region.maxZ);
        }
    });
});
