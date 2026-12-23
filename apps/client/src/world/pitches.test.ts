import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MeshBuilder, type GenTile } from '@elmhood/town-kit';
import { tileId, tileOfWorld } from '@elmhood/protocol';
import { inRing } from '../../../../packages/protocol/src/ring.ts';
import { lineDist } from '../../../../packages/protocol/src/segment.ts';
import play from '../../../../town/play.gen.json' with { type: 'json' };
import { drawPitches, layPitch } from './pitches.ts';

const pitch = (s: string, hl: number, hw: number, angle = 0) => layPitch({ id: 'w1', s, at: [0, 0, angle, hl, hw] });
const kinds = (p: ReturnType<typeof layPitch>) => p.things.map((t) => t.kind);

describe('what a pitch has', () => {
    it('two goals at its ends, by its size, open to the middle', () => {
        const { things } = pitch('f', 52, 34);
        expect(things.map((t) => [t.x, t.w])).toEqual([[-52, 7.32], [52, 7.32]]);
        // (the open side is to -v: (sin, -cos) of its angle)
        for (const t of things) expect(Math.sin(t.angle) * t.x).toBeLessThan(0);
        expect(pitch('f', 30, 20).things[0]!.w).toBe(5);
        expect(pitch('f', 12, 8).things[0]!.w).toBe(3);
    });
    it('no larger than a pitch is', () => expect(Math.abs(pitch('f', 70, 40).things[0]!.x)).toBe(52.5));
    it('hoops: one on a small court, two on a larger, behind the goals of one for both', () => {
        expect(kinds(pitch('b', 6, 4))).toEqual(['hoop']);
        expect(kinds(pitch('b', 14, 7))).toEqual(['hoop', 'hoop']);
        const both = pitch('fb', 14, 7).things;
        expect(both.map((t) => t.kind)).toEqual(['goal', 'goal', 'hoop', 'hoop']);
        expect(both[3]!.x).toBeGreaterThan(both[1]!.x);
    });
    it('as many tennis courts as there is room for, all their lines on it', () => {
        expect(kinds(pitch('t', 18, 9))).toEqual(['net']);
        const two = pitch('t', 17.5, 17.2, 0.3);
        expect(kinds(two)).toEqual(['net', 'net']);
        for (const l of two.lines) for (const p of [l.a, l.b]) expect(Math.abs(p[0] * Math.cos(0.3) + p[1] * Math.sin(0.3))).toBeLessThan(12);
    });
});

describe('the pitches of the kommun', () => {
    it('have nothing in a house or a street, and each thing is drawn in one tile', () => {
        const wrong: string[] = [];
        for (const p of play.pitches) for (const t of layPitch(p).things) {
            const { tx, ty } = tileOfWorld(t.x, t.z), file = join(import.meta.dirname, '../../../../town/tiles', tileId(tx, ty), 'tile.gen.json');
            if (!existsSync(file)) { wrong.push(`${p.id}: no tile`); continue; }
            const tile = JSON.parse(readFileSync(file, 'utf8')) as GenTile, m = new MeshBuilder();
            if (tile.buildings.some((b) => inRing(b.footprint, t.x, t.z))) wrong.push(`${p.id}: ${t.kind} in a house`);
            if (tile.roads.some((r) => !r.tunnel && lineDist(r.pts, t.x, t.z) < r.width / 2)) wrong.push(`${p.id}: ${t.kind} in a street`);
            drawPitches(tile.bounds, m, new MeshBuilder(), () => 0);
            if (!m.triangles) wrong.push(`${p.id}: ${t.kind} not drawn`);
        }
        expect(wrong).toEqual([]);
    });
});
