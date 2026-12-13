import { describe, expect, it } from 'vitest';
import { fmtLen, nearestWhere, pickTrail, trailsBox, union, type Trail } from './trails.ts';
import type { MapView } from './view.ts';

const t = (id: string, ...lines: number[][]): Trail => ({ id, name: id, kind: 'led', colour: '#2f6fd6', len: 100, src: 'osm', lines });
const v: MapView = { cx: 0, cz: 0, scale: 1, w: 200, h: 200 };   // 1 px per metre, (0, 0) at the middle

describe('trails on the map', () => {
    it('the box takes in every trail with a margin, and joins the map\'s own', () => {
        const b = trailsBox([t('a', [0, 0, 100, 50]), t('b', [-200, 10, -150, 20])], 10)!;
        expect(b).toEqual({ minX: -210, minZ: -10, maxX: 110, maxZ: 60 });
        expect(union({ minX: -50, minZ: -500, maxX: 50, maxZ: 0 }, b)).toEqual({ minX: -210, minZ: -500, maxX: 110, maxZ: 60 });
        expect(trailsBox([])).toBeNull();
    });

    it('a tap picks the nearest trail within reach, at the point nearest the tap', () => {
        const trails = [t('a', [-50, 0, 50, 0]), t('b', [-50, 20, 50, 20])];
        const p = pickTrail(trails, v, 100 + 10, 100 + 6, 12)!;   // world (10, 6): 6 m from a, 14 m from b
        expect(p.trail.id).toBe('a');
        expect(p.x).toBeCloseTo(10); expect(p.z).toBeCloseTo(0);
        expect(pickTrail(trails, v, 100, 100 + 60, 12)).toBeNull();
        // zoomed out a tap reaches as many pixels, more metres
        expect(pickTrail(trails, { ...v, scale: 0.1 }, 100, 100 + 0.5, 12)?.trail.id).toBe('a');
    });

    it('the nearest point where one can land', () => {
        const tr = t('a', [0, 0, 100, 0, 200, 0]);
        expect(nearestWhere(tr, 190, 0, () => true)).toEqual({ x: 200, z: 0 });
        expect(nearestWhere(tr, 190, 0, (x) => x < 150)).toEqual({ x: 100, z: 0 });
        expect(nearestWhere(tr, 190, 0, () => false)).toBeNull();
    });

    it('lengths in Swedish', () => {
        expect(fmtLen(740)).toBe('740 m');
        expect(fmtLen(2400)).toBe('2,4 km');
    });
});
