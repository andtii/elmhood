// The tracks of a tile are made a part at a time, and the sleepers asked about their neighbours
// once in ten on the plain line: the same tracks as when everything was asked at every sleeper.
import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Matrix4 } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import * as railData from './railData.ts';
import { buildRailTile, edgeSections, placeSleepers, railTile } from './trackMesh.ts';

const TOWN = resolve(process.cwd(), '../../town');
const tile = (id: string) => JSON.parse(readFileSync(`${TOWN}/tiles/${id}/tile.gen.json`, 'utf8')) as GenTile;
const line = JSON.parse(readFileSync(`${TOWN}/line.gen.json`, 'utf8')) as railData.RailData;
const box = (t: GenTile) => (x: number, z: number) => x >= t.bounds.minX && x < t.bounds.maxX && z > t.bounds.minZ && z <= t.bounds.maxZ;
const sleepers = (data: railData.RailData, inTile: (x: number, z: number) => boolean, every: boolean) => {
    const out: Matrix4[] = [];
    for (const e of data.edges) placeSleepers(e, edgeSections(e), inTile, out, data, every);
    return out.map((m) => m.elements.map((v) => Math.round(v * 1e6) / 1e6));
};

describe('the sleepers', () => {
    it('lie where they did, long at the turnouts too, in the station\'s tiles and on the line', () => {
        for (const id of ['-1_-1', '-1_-2', '-1_-3', '+0_+0']) {
            const inTile = box(tile(id));
            const a = sleepers(railData.rail, inTile, true), b = sleepers(railData.rail, inTile, false);
            expect(a.length, id).toBeGreaterThan(100);
            expect(b, id).toEqual(a);
            // and some of them are the long ones of a turnout
            if (id === '-1_-1') expect(a.some((m) => Math.abs(m[0]! ** 2 + m[1]! ** 2 + m[2]! ** 2 - 1) > 0.01)).toBe(true);
        }
        // a stretch of the line between the towns
        const e = line.edges.reduce((p, q) => (q.len > p.len ? q : p)), mid = e.pts[Math.floor(e.pts.length / 2)]!;
        const near = (x: number, z: number) => Math.abs(x - mid[0]) < 400 && Math.abs(z - mid[2]) < 400;
        expect(sleepers(line, near, false)).toEqual(sleepers(line, near, true));
    });
    it('go on as they were where one piece of a track ends and the next begins', () => {
        const edge = (id: string, from: string, to: string, z0: number, z1: number) => ({ id, way: id, from, to, kind: 'main', electrified: false, len: Math.abs(z1 - z0), pts: [[0, 10, z0], [0, 10, (z0 + z1) / 2], [0, 10, z1]] }) as railData.RailEdge;
        for (const [a, b] of [[edge('a', 'p', 'q', 0, 30), edge('b', 'q', 'r', 30, 60)], [edge('b', 'p', 'q', 0, 30), edge('a', 'r', 'q', 60, 30)]] as const) {
            const m = sleepers({ nodes: [], edges: [a, b], stops: [], portals: [] }, () => true, false);
            expect(m.length).toBe(100);
            for (const s of m) expect([s[12], Math.hypot(s[0]!, s[1]!, s[2]!)]).toEqual([0, expect.closeTo(1, 5)]);
        }
    });
    it('ask about their neighbours far less often', () => {
        const spy = vi.spyOn(railData, 'nearestTrack');
        for (const [id, most] of [['-1_-1', 0.75], ['-1_-4', 0.6]] as const) {
            const inTile = box(tile(id));
            spy.mockClear();
            sleepers(railData.rail, inTile, true);
            const every = spy.mock.calls.length;
            spy.mockClear();
            sleepers(railData.rail, inTile, false);
            expect(spy.mock.calls.length, id).toBeLessThan(every * most);
        }
        spy.mockRestore();
    });
});

describe('a tile\'s tracks', () => {
    it('are made in several parts, and come out the same as all at once', () => {
        const t = tile('-1_-1');
        const it = railTile(t);
        let parts = 1, r = it.next();
        while (!r.done) { parts++; r = it.next(); }
        expect(parts).toBeGreaterThan(3);
        const whole = buildRailTile(t)!;
        const names = (o: { object: { children: { name: string }[] } }) => o.object.children.map((c) => c.name);
        expect(names(r.value!)).toEqual(names(whole));
    });
});
