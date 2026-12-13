// Prop spawns: stable ids, deterministic, inside the tile, never inside a building or water.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GenTile } from '@elmhood/town-kit';
import { spawnsFor, streetGround, propId, parsePropId, inside, nearestEdge, CLEAR, MAX_PER_TILE } from './spawn.ts';

const TILES = resolve(process.cwd(), '../../town/tiles') + '/';   // tests run in apps/client
const tile = (id: string) => JSON.parse(readFileSync(`${TILES}${id}/tile.gen.json`, 'utf8')) as GenTile;
const ids = readdirSync(TILES).filter((d) => /^[+-]\d+_[+-]\d+$/.test(d));

describe('prop ids', () => {
    it('round-trip tile and index in 24 bits, Osby and Lönsboda too', () => {
        for (const [tx, ty, k] of [[0, 0, 0], [-8, 12, 39], [7, -10, 255], [-64, 63, 5], [-35, -76, 3], [45, -70, 0], [-128, 127, 255]]) {
            const id = propId(tx, ty, k);
            expect(id).toBeGreaterThanOrEqual(0);
            expect(id).toBeLessThan(1 << 24);
            expect(parsePropId(id)).toEqual({ tx, ty, k });
        }
        expect(() => propId(128, 0, 0)).toThrow();
        expect(() => propId(0, 0, 256)).toThrow();
    });
});

describe('spawnsFor', () => {
    it('gives the same props twice (every client agrees)', () => {
        const t = tile('+0_+0');
        expect(spawnsFor(t)).toEqual(spawnsFor(tile('+0_+0')));
    });

    it('puts props inside their tile, never in a building or water, at most MAX_PER_TILE, ids unique', () => {
        const all = new Set<number>();
        const kinds = new Map<string, number>();
        let total = 0;
        for (const id of ids) {
            const t = tile(id);
            const s = spawnsFor(t);
            expect(s.length).toBeLessThanOrEqual(MAX_PER_TILE);
            for (const p of s) {
                expect(all.has(p.id)).toBe(false);
                all.add(p.id);
                expect(parsePropId(p.id).tx).toBe(t.tx);
                expect(p.x).toBeGreaterThanOrEqual(t.bounds.minX);
                expect(p.x).toBeLessThan(t.bounds.maxX);
                expect(p.z).toBeGreaterThan(t.bounds.minZ);
                expect(p.z).toBeLessThanOrEqual(t.bounds.maxZ);
                expect(t.buildings.some((b) => inside(b.footprint, p.x, p.z))).toBe(false);
                expect(t.areas.some((a) => a.kind === 'water' && inside(a.ring, p.x, p.z))).toBe(false);
                kinds.set(p.kind, (kinds.get(p.kind) ?? 0) + 1);
                total++;
            }
        }
        // the town has some of each, and not a flood
        for (const k of ['ball', 'bin', 'crate', 'cone']) expect(kinds.get(k) ?? 0).toBeGreaterThan(3);
        expect(total / ids.length).toBeLessThan(MAX_PER_TILE);
    });

    it('keeps every prop clear of walls, so the physics never starts it inside one (and pushes it onto the roof)', () => {
        // the bin by the brick terrace on Knutsgatan (w1408914311) stood 0.25 m from its wall
        const terrace = tile('+0_-2').buildings.find((b) => b.id === 'w1408914311')!;
        const byIt = spawnsFor(tile('+0_-2')).filter((p) => nearestEdge(terrace.footprint, p.x, p.z).d < 3);
        expect(byIt.length).toBeGreaterThan(0);
        for (const id of ids) {
            const t = tile(id);
            for (const p of spawnsFor(t)) for (const b of t.buildings) {
                const d = nearestEdge(b.footprint, p.x, p.z).d;
                if (d < CLEAR[p.kind]) throw new Error(`${id}: ${p.kind} at ${p.x.toFixed(2)}, ${p.z.toFixed(2)} is ${d.toFixed(2)} m from ${b.id}`);
            }
        }
    });
});

describe('spawnsFor and the streets', () => {
    it('keeps bins, crates and balls off carriageways, crossings and rails (cones are for car parks)', () => {
        const wrong: string[] = [];
        for (const id of ids) {
            const t = tile(id);
            const g = streetGround(t);
            for (const p of spawnsFor(t)) {
                if (p.kind === 'cone') continue;
                const why = g.why(p.x, p.z);
                if (why.length) wrong.push(`${id} ${p.kind} ${p.x.toFixed(1)},${p.z.toFixed(1)}: ${why.join('+')}`);
            }
        }
        expect(wrong).toEqual([]);
    });
});
