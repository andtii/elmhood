// The concert in the park: Fridays at seven the year round, our own songs, others than last week, and a stage that
// is clear of the park's trees, paths, benches and pingis table.
import { afterEach, describe, expect, it } from 'vitest';
import { inRing, lineDist, outsideDist, toSwedish, type RadioManifest } from '@elmhood/protocol';
import north from '../../../../town/tiles/+1_+0/tile.gen.json';
import south from '../../../../town/tiles/+1_-1/tile.gen.json';
import radio from '../../../../town/radio/manifest.json';
import games from '../../../../town/tiles/+1_+0/games.json';
import { BYE, CLAP, concertBy, endOf, HELLO, LONG, NAMES, onStage, pretend, setList, songsFor } from './program.ts';
import { detour, pathAt, type Path } from '@elmhood/walk';
import { byFloor, CROWD, DECK, FLOOR, fromStage, LAND, SIGN, STAGE, toStage } from './place.ts';

const manifest = radio as unknown as RadioManifest;
const HOUR = 3_600_000, WEEK = 168 * HOUR, T0 = Date.UTC(2026, 11, 23, 12);
afterEach(() => { pretend.min = null; });

describe('when', () => {
    it('Fridays at 19 in Älmhult all year, the stage there from noon to Saturday morning', () => {
        for (let w = 0; w < 54; w++) {
            const c = concertBy(T0 + w * WEEK), at = new Date(toSwedish(c.at)), from = new Date(toSwedish(c.from)), to = new Date(toSwedish(c.to));
            expect([at.getUTCDay(), at.getUTCHours(), at.getUTCMinutes()]).toEqual([5, 19, 0]);
            expect([from.getUTCDay(), from.getUTCHours(), to.getUTCDay(), to.getUTCHours()]).toEqual([5, 12, 6, 8]);
            // the same one from the Saturday before until the stage has gone
            expect([concertBy(c.from).n, concertBy(c.at + HOUR).n, concertBy(c.to - 1).n, concertBy(c.to).n]).toEqual([c.n, c.n, c.n, c.n + 1]);
        }
    });
    it('?konsert: one every hour, so many minutes on', () => {
        pretend.min = 5;
        const c = concertBy(T0);
        expect(T0 - c.at).toBe(5 * 60_000);
        expect(concertBy(T0 + HOUR).n).toBe(c.n + 1);
    });
});

describe('what', () => {
    it('some twenty minutes of our own songs, none by somebody who could be real', () => {
        const all = songsFor(manifest);
        expect(all.length).toBeGreaterThan(20);
        expect(new Set(all.map((s) => s.id)).size).toBe(all.length);
        for (let w = 0; w < 30; w++) {
            const c = concertBy(T0 + w * WEEK), set = setList(manifest, c), long = (endOf(set, c) - c.at) / 60_000;
            expect(long).toBeGreaterThan(12); expect(long).toBeLessThanOrEqual(LONG);
            for (const p of set) { expect(NAMES).not.toContain(p.song!.artist); expect(p.src.startsWith('/radio/songs/')).toBe(true); }
            const next = setList(manifest, concertBy(c.to));
            expect(next.some((p) => set.some((q) => q.song!.id === p.song!.id))).toBe(false);
        }
    });
    it('hello, the songs with a clap between, goodbye, and nobody there before or after', () => {
        const c = concertBy(T0), set = setList(manifest, c), end = endOf(set, c), at = (ms: number) => onStage(set, c, ms).what;
        expect([at(c.at - 1), at(c.at), at(c.at + HELLO), at(end), at(end + BYE)]).toEqual(['off', 'hello', 'play', 'bye', 'off']);
        for (let i = 0; i < set.length - 1; i++) {
            const over = set[i]!.at + set[i]!.dur * 1000;
            expect(onStage(set, c, over + 10)).toMatchObject({ what: 'clap', i });
            expect(set[i + 1]!.at - over).toBeCloseTo(CLAP, 3);
        }
        expect(onStage([], c, c.at + 1000).what).toBe('off');
    });
});

describe('where', () => {
    // the park lies in two tiles
    type T = { areas: { kind: string; ring?: [number, number][] }[]; trees: [number, number][]; roads: { pts: [number, number][]; width: number }[]; buildings: { footprint: [number, number][] }[]; props: { p: number[] }[] };
    const [a, b] = [north, south] as unknown as [T, T], tile: T = { areas: [...a.areas, ...b.areas], trees: [...a.trees, ...b.trees], roads: [...a.roads, ...b.roads], buildings: [...a.buildings, ...b.buildings], props: [...a.props, ...b.props] };
    const corners = (w: number, a0: number, a1: number) => [-1, 0, 1].flatMap((r) => [a0, (a0 + a1) / 2, a1].map((a) => fromStage((r * w) / 2, a)));
    const all = [...corners(DECK.w + 0.6, -DECK.d / 2 - 0.4, DECK.d / 2 + FLOOR), ...CROWD, SIGN, LAND];
    it('there and back', () => { const p = fromStage(1.2, 3.4), q = toStage(p.x, p.z); expect(q.right).toBeCloseTo(1.2); expect(q.ahead).toBeCloseTo(3.4); });
    it('on the grass of the park, clear of trees, paths, streets, houses, benches and the pingis table', () => {
        const park = tile.areas.filter((q) => q.kind === 'grass' && q.ring);
        const table = games.boards.find((b) => b.id === 'parken-pingis')!;
        for (const p of all) {
            expect(park.some((q) => inRing(q.ring!, p.x, p.z)), `${p.x},${p.z} on grass`).toBe(true);
            for (const t of tile.trees) expect(Math.hypot(t[0] - p.x, t[1] - p.z), `${p.x},${p.z} by a tree`).toBeGreaterThan(1.3);
            for (const r of tile.roads) expect(lineDist(r.pts, p.x, p.z) - r.width / 2, `${p.x},${p.z} by a road`).toBeGreaterThan(0.4);
            for (const b of tile.buildings) expect(outsideDist(b.footprint, p.x, p.z)).toBeGreaterThan(8);
            for (const q of tile.props) expect(Math.hypot(q.p[0]! - p.x, q.p.at(-1)! - p.z)).toBeGreaterThan(1);
            expect(Math.hypot(table.x - p.x, table.z - p.z)).toBeGreaterThan(20);
        }
    });
    it('the crowd stands apart, off the dance floor', () => {
        CROWD.forEach((p, i) => { expect(toStage(p.x, p.z).ahead).toBeGreaterThan(DECK.d / 2 + FLOOR); for (const q of CROWD.slice(i + 1)) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(0.9); });
        const on = fromStage(0, DECK.d / 2 + 2); expect(byFloor(on.x, on.z)).toBe(true); expect(byFloor(STAGE.x, STAGE.z)).toBe(false);
    });
});

it('a walk goes out to its place on the lawn and back to the way', () => {
    const f = (a: number[]) => Float64Array.from(a), p: Path = { len: 20, x: f([0, 10, 20]), z: f([0, 0, 0]), cum: f([0, 10, 20]), lift: Float32Array.from([0, 0, 0]), y: Float32Array.from([NaN, NaN, NaN]), cross: [{ from: 2, to: 4, x: 3, z: 0 }, { from: 14, to: 16, x: 15, z: 0 }], i: 0 };
    const q = detour(p, 1, 10, 6), o = { x: 0, z: 0, yaw: 0, lift: 0, y: 0 };
    expect(q.len).toBe(32);
    const at = (s: number) => { pathAt(q, s, o); return [o.x, o.z]; };
    expect([at(5), at(13), at(16), at(19), at(22), at(32)]).toEqual([[5, 0], [10, 3], [10, 6], [10, 3], [10, 0], [20, 0]]);
    expect(q.cross.map((c) => [c.from, c.to])).toEqual([[2, 4], [26, 28]]);
    expect(p.len).toBe(20);
});
