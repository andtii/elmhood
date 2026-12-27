import { describe, expect, it, vi } from 'vitest';
import { MODELS, TOWN_FIRST, TOWN_KIND, carLength } from '@elmhood/traffic';
import { CAR_WORDS, ONE_IN, RARE, drivenModel, rareModel, rareOf } from './rare.ts';
import { sightingLine } from '../sightings.ts';
import { rareSound, RARE_EAR } from '../ambience/town.ts';
import { carModels, modelOf } from './models.ts';
import { PLATES, plateCut } from './livery.ts';
import { HEAD, LEFT_LAMP, RIGHT_LAMP, PICTURED, TAIL } from '../vehicles/builder.ts';

describe('the rare cars', () => {
    it('are one in forty-five, each kind of them, and the same car for good', () => {
        const n = [0, 0, 0, 0], all = 40_000;
        for (let id = 1; id <= all; id++) {
            const kind = (id % MODELS) * 16 + id % 8, r = rareOf(kind, id);
            expect(rareOf(kind, id)).toBe(r);
            if (r >= 0) { n[r]!++; expect(r).toBe(kind >> 4); }
        }
        const sum = n.reduce((a, b) => a + b, 0);
        expect(sum / all).toBeGreaterThan(0.7 / ONE_IN);
        expect(sum / all).toBeLessThan(1.4 / ONE_IN);
        for (const k of n) expect(k).toBeGreaterThan(sum / 8);
    });

    it('are as long as the simulation has them, stand on the road and cost no more than other cars', () => {
        RARE.forEach((r, i) => {
            const m = rareModel(i), g = m.geo;
            expect(m.len, r.id).toBe(carLength(r.kind));
            g.computeBoundingBox();
            const b = g.boundingBox!;
            expect(b.min.y, r.id).toBeCloseTo(0, 2);
            expect(b.max.z, r.id).toBeLessThan(m.len / 2 + 0.16);
            expect(b.min.z, r.id).toBeGreaterThan(-m.len / 2 - 0.16);
            expect(b.max.x, r.id).toBeLessThan(m.width / 2 + 0.3);
            expect(g.userData.near[1] / 3, r.id).toBeLessThan(4400);
            expect(g.userData.far[1] / 3, r.id).toBeLessThan(220);
            expect([...g.getAttribute('position').array].every(Number.isFinite)).toBe(true);
        });
    });

    it('have lamps of their own near by that can be lit, at both ends and for turning, on both sides, and trim that keeps to the body', () => {
        RARE.forEach((r, i) => {
            const { geo: g, len, width } = rareModel(i), at = g.getAttribute('position'), surf = g.getAttribute('aSurf'), [from, n] = g.userData.near as [number, number];
            const seen = new Set<string>();
            for (let k = from; k < from + n; k++) {
                const v = g.index!.getX(k), x = at.getX(v), y = at.getY(v), z = at.getZ(v), kind = surf.getX(v);
                if (kind >= HEAD && kind <= RIGHT_LAMP) seen.add(`${kind} ${z < 0 ? 'nose' : 'tail'} ${x < -0.1 ? 'left' : x > 0.1 ? 'right' : ''}`);
                // (past a corner of the car, seen from above, nothing sticks out; a wing over the tail may)
                if (y < 0.7 && Math.abs(z) > len / 2 - 0.02) expect(Math.abs(x), `${r.id} ${x} ${y} ${z}`).toBeLessThan(width / 2 * 0.95);
            }
            for (const side of ['left', 'right']) {
                expect(seen, r.id).toContain(`${HEAD} nose ${side}`);
                expect(seen, r.id).toContain(`${TAIL} tail ${side}`);
                for (const end of ['nose', 'tail']) expect(seen, r.id).toContain(`${side === 'left' ? LEFT_LAMP : RIGHT_LAMP} ${end} ${side}`);
            }
        });
    });

    it('the town\'s own three are told by their ids, each with its own plate in front and behind', () => {
        const ids = ['hajen', 'andtii', 'bob'];
        expect(PLATES).toEqual(['HAJEN', 'ANDTII', 'BOB']);
        ids.forEach((id, k) => {
            const i = rareOf(TOWN_KIND, TOWN_FIRST + k);
            expect(RARE[i]!.id).toBe(id);
            const { geo: g, len } = rareModel(i), at = g.getAttribute('position'), part = g.getAttribute('aPart'), cut = plateCut(k), ends = new Set<string>();
            for (let v = 0; v < at.count; v++) {
                const u = part.getX(v), w = part.getY(v);
                if (part.getZ(v) === PICTURED && u >= cut[0] - 1e-6 && u <= cut[2] + 1e-6 && w >= cut[1] - 1e-6 && w <= cut[3] + 1e-6 && Math.abs(at.getZ(v)) > len / 2) {
                    // it reads from left to right as one looks at it
                    const front = at.getZ(v) < 0, left = front ? at.getX(v) > 0 : at.getX(v) < 0;
                    expect(u < (cut[0] + cut[2]) / 2).toBe(left);
                    ends.add(front ? 'front' : 'behind');
                }
            }
            expect([...ends].sort(), id).toEqual(['behind', 'front']);
        });
        for (let id = 1; id < 60_000; id++) expect(rareOf(TOWN_KIND, id)).toBeLessThan(4);
    });

    it('an ordinary car is drawn and bumped into as ever', () => {
        const id = Array.from({ length: 99 }, (_, i) => i + 1).find((i) => rareOf(16, i) < 0)!;
        expect(drivenModel(16, id)).toBe(carModels()[modelOf(16, id)]);
    });

    it('are told of the first time each is seen', () => {
        expect(sightingLine(RARE, CAR_WORDS, [], 'artan')).toBe('Där kör Ärtan! Sällsynt bil 1 av 7');
        expect(sightingLine(RARE, CAR_WORDS, ['artan'], 'artan')).toBe('');
        expect(sightingLine(RARE, CAR_WORDS, RARE.slice(0, 6).map((r) => r.id), 'bob')).toBe('Där kör Bob! Nu har du sett alla 7 sällsynta bilar');
        expect(sightingLine(RARE, CAR_WORDS, [], 'okänd')).toBe('');
    });

    it('are heard: a V8 also standing still, an electric one only when it drives, none from afar', () => {
        expect(rareSound('v8', 5, 0).gain).toBeGreaterThan(0.1);
        expect(rareSound('whine', 5, 0).gain).toBe(0);
        expect(rareSound('whine', 5, 14).gain).toBeGreaterThan(0.05);
        for (const k of ['v8', 'whine', 'putter'] as const) expect(rareSound(k, RARE_EAR + 1, 14).gain).toBeLessThan(0.003);
    });
});

it('a rare one\'s model made a part a picture is the same as at once', () => {
    vi.resetModules();
    return import('./rare.ts').then((fresh) => {
        let pictures = 1;
        while (!fresh.rareReady(0)) pictures++;
        expect(pictures).toBeGreaterThan(4);
        const a = fresh.rareModel(0), b = rareModel(0);
        expect(a).not.toBe(b);
        expect(a.geo.userData).toEqual(b.geo.userData);
        for (const k of ['position', 'color', 'aPart']) expect(a.geo.getAttribute(k).array).toEqual(b.geo.getAttribute(k).array);
        expect(fresh.rareReady(0)).toBe(true);
    });
});
