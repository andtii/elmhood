// What stands on the railway platforms nobody has furnished by hand (platformThings.ts), on both stations' real ones as the client is built
// (tools/scripts/platformLands.ts), and the safety line along their edges (ground/platforms.ts).
import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { inRing, outsideDist, lineDist } from '@elmhood/protocol';
import type { GenTile, XZ } from '@elmhood/town-kit';
import { platformLands } from '../../../../tools/scripts/platformLands.ts';
import { genOf, json, loadedTile } from '../../../../tools/scripts/loadedTiles.ts';
import { APRON, CLEAR, layOf, platformFences, platformThings, turns } from './platformThings.ts';
import { SurfaceBuilder } from './ground/builder.ts';
import { buildPlatforms } from './ground/platforms.ts';
import { surfaceTops } from './ground/tops.ts';
import { getCatenary } from './rail/catenary.ts';
import type { RailData } from './rail/railData.ts';

const ROOT = resolve(process.cwd(), '../..'), lands = platformLands(ROOT);
const rails = (id: string) => json<RailData>(resolve(ROOT, 'town', id === '+19_+36' ? 'areas/dio/rail.gen.json' : 'rail.gen.json'))!;
const allOf = (id: string) => { const l = lands[id]!; return [...l.props, ...l.things, ...l.signs].map((p) => ({ p: p.p, y: p.y!, kind: 'kind' in p ? p.kind : 'k' in p ? p.k : 'sign' })); };

describe('the platforms', () => {
    it('are furnished at both stations, but not where a tile does it by hand', () => {
        expect(Object.keys(lands).sort()).toEqual(['+0_-1', '+19_+36', '-1_-1']);
        for (const kind of ['shelter', 'bench', 'waste_basket', 'lamp', 'clock', 'sign']) for (const id of ['-1_-1', '+19_+36']) expect(allOf(id).some((q) => q.kind === kind), `${kind} in ${id}`).toBe(true);
    });
    it('have everything on them, at their height, clear of the edges to the tracks, the masts and each other', () => {
        const wrong: string[] = [];
        for (const id of Object.keys(lands)) {
            const areas = genOf(ROOT, id)!.areas.filter((a) => a.kind === 'platform') as (GenTile['areas'][0] & { top: number[] })[], data = rails(id), lines = data.edges.map((e) => e.pts.map(([x, , z]): XZ => [x, z])), { masts } = getCatenary(data), all = allOf(id);
            for (const [i, { p: [x, z], y, kind }] of all.entries()) {
                const on = areas.find((a) => outsideDist(a.ring, x, z) < 0.3);
                if (!on) { wrong.push(`${kind} at ${x}, ${z}: on no platform`); continue; }
                if (y < Math.min(...on.top) - 0.05 || y > Math.max(...on.top) + 0.05) wrong.push(`${kind} at ${x}, ${z}: ${y} high`);
                // (a platform's edge is some 1.7 m from the middle of its track)
                if (lines.some((l) => lineDist(l, x, z) < 1.5 + CLEAR)) wrong.push(`${kind} at ${x}, ${z}: by the edge`);
                if (masts.some((m) => Math.hypot(m.x - x, m.z - z) < 1)) wrong.push(`${kind} at ${x}, ${z}: in a mast`);
                for (const o of all.slice(i + 1)) if (Math.hypot(o.p[0] - x, o.p[1] - z) < 0.7) wrong.push(`${kind} at ${x}, ${z}: in a ${o.kind}`);
            }
        }
        expect(wrong).toEqual([]);
    });
    it('say the station and its tracks, in order', () => {
        const said = (id: string) => [...new Set(lands[id]!.signs.flatMap((s) => s.names.map((n) => n.n)))].sort();
        expect(said('+19_+36')).toEqual(['Diö', 'Spår 1', 'Spår 2']);
        expect(said('-1_-1')).toEqual(['Spår 1', 'Spår 1 · 20', 'Spår 2 · 3', 'Älmhult']);
    });
    it('come with the tile as the game has it', () => {
        const l = loadedTile(ROOT, '+19_+36')!, own = lands['+19_+36']!;
        expect(l.t.props.filter((p) => p.id.startsWith('platform:'))).toHaveLength(own.props.length);
        expect(l.streets!.things!.filter((p) => p.y !== undefined)).toHaveLength(own.things.length);
        expect(l.streets!.signs!.filter((p) => 'y' in p)).toHaveLength(own.signs.length);
    });
    it('have no number where the data has none, and nothing without a track', () => {
        const p = { id: 'p', station: 'Hult', pieces: [{ ring: [[0, 0], [90, 0], [90, 5], [0, 5]] as XZ[], top: [1, 1, 1, 1] }], keep: [], ours: () => true };
        expect(platformThings({ ...p, track: () => ({}) }).signs.flatMap((s) => s.names.map((n) => n.n))).toEqual(Array(2).fill('Hult'));
        expect(platformThings({ ...p, track: () => null })).toEqual({ props: [], things: [], signs: [], barriers: [] });
    });
    it('have a fence behind them where a wood is, open where a path comes in, and none to a street', () => {
        const t = genOf(ROOT, '+19_+36')!, fences = Object.entries(lands).flatMap(([id, l]) => l.barriers.map((b) => ({ id, b }))), [one] = t.areas.filter((a) => a.id === 'w309487654');
        expect(new Set(fences.map((f) => f.id))).toEqual(new Set(['+19_+36']));
        const long = fences.reduce((s, { b }) => s + Math.hypot(b.pts[1]![0] - b.pts[0]![0], b.pts[1]![1] - b.pts[0]![1]), 0);
        expect(long).toBeGreaterThan(100);
        for (const { b } of fences) for (const [x, z] of b.pts) {
            expect(outsideDist(one!.ring, x, z)).toBeGreaterThan(APRON);
            expect(outsideDist(one!.ring, x, z)).toBeLessThan(APRON + 0.5);
            expect(Math.min(...t.roads.map((r) => lineDist(r.pts, x, z) - r.width / 2))).toBeGreaterThan(0.3);
        }
        expect(loadedTile(ROOT, '+19_+36')!.t.barriers!.filter((b) => b.id.startsWith('platform:'))).toHaveLength(fences.length);
        const ring: XZ[] = [[0, 0], [60, 0], [60, 5], [0, 5]], land = [true, false, false, false], spans = (wood: boolean, way: (x: number) => boolean) => platformFences({ id: 'p', ring, land }, () => wood, way).map((f) => f.pts);
        expect(spans(true, (x) => Math.abs(x - 30) < 1.2)).toEqual([[[0, -5.2], [28.5, -5.2]], [[31.5, -5.2], [60, -5.2]]]);
        expect(spans(false, () => false)).toEqual([]);
    });
    it('have the safety line and the ribbed strip along the tracks alone', () => {
        const ring: XZ[] = [[0, 0], [60, 0], [60, 5], [0, 5]], top = [1, 1, 1, 1], t = { bounds: { minX: -100, maxX: 150, minZ: -100, maxZ: 150 }, terrain: [{ step: 5, n: 2, origin: [-100, -100], heights: [0, 0, 0, 0] }] };
        const lines = (land: boolean[], r = ring) => { const b = new SurfaceBuilder(); buildPlatforms({ ...t, areas: [{ id: 'p', kind: 'platform', ring: r, top, land }] } as unknown as GenTile, b); const z: number[] = []; for (let i = 0; i < b.vertices; i++) if (b.srf[i * 3] === 4) z.push(b.pos[i * 3 + 2]!); return [...new Set(z.map((v) => Math.round(v * 100) / 100))].sort((x, y) => x - y); };
        expect(lines([false, false, false, false])).toEqual([0.9, 1, 4, 4.1]);
        // (the same whichever way round the ring goes)
        expect(lines([true, false, false, false])).toEqual([4, 4.1]);
        expect(lines([false, false, true, false], [...ring].reverse())).toEqual([4, 4.1]);
    });
    it('have it over the top as it is drawn, wherever that goes', () => {
        // the real one with the most uneven top: every painted point over the triangles under it
        const t = genOf(ROOT, '-1_-1')!, b = new SurfaceBuilder(), low: string[] = [];
        buildPlatforms(t, b);
        const at = (i: number) => [b.pos[i * 3]!, b.pos[i * 3 + 1]!, b.pos[i * 3 + 2]!] as const, asphalt = Array.from({ length: b.idx.length / 3 }, (_, k) => b.idx.slice(k * 3, k * 3 + 3)).filter((q) => q.every((i) => b.srf[i * 3] === 0 && b.nrm[i * 3 + 1] === 1));
        for (let i = 0; i < b.vertices; i++) if (b.srf[i * 3] === 4) {
            const [x, y, z] = at(i);
            // (at a tile's edge it ends a hair past it, over the next tile's part)
            if (!t.areas.some((a) => a.kind === 'platform' && inRing(a.ring, x, z))) continue;
            const { position, index } = { position: b.pos, index: asphalt.flat() };
            const top = surfaceTops([x], [z], { step: 1000, n: 2, origin: [-500, -500], heights: Array(4).fill(142.6) }, [{ position, index }])[0]!;
            if (y < top + 0.005 || y > top + 0.03) low.push(`${x.toFixed(1)}, ${z.toFixed(1)}: ${(y - top).toFixed(3)}`);
        }
        expect(low).toEqual([]);
    });
    it('lie as they are', () => {
        const lay = layOf({ pieces: [{ ring: [[0, 0], [40, 0], [40, 5], [0, 5]], top: [1, 1, 1, 1] }] });
        const at = lay.across(lay.L / 2)!;
        expect(at.hi - at.lo).toBeGreaterThan(4.9); expect(at.y).toBe(1);
        expect(inRing([[0, 0], [40, 0], [40, 5], [0, 5]], ...lay.at(lay.L / 2, (at.lo + at.hi) / 2))).toBe(true);
    });
});

it('a clock shows the town\'s time', () => {
    expect(turns(3)).toEqual([0.25, 0]);
    expect(turns(15.5)[0]).toBeCloseTo(3.5 / 12); expect(turns(15.5)[1]).toBe(0.5);
});
