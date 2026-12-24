// The level crossings of the real map: every road that meets a track at its height is one we know of, each has one
// cross and one set of panels, and one gets over it.
import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { segDist, type CrossingFile } from '@elmhood/protocol';
import { decodeMid } from '../mid/format.ts';
import { sampleGrid } from '../terrain.ts';
import { bedRow, bedSides, edgeSections } from '../rail/trackMesh.ts';
import type { RailData } from '../rail/railData.ts';
import { crossesOf, crossingsOf, levelCrossings, SAME, type Crossing } from './crossings.ts';
import { blockHeight, cellCorner, cellHeight, LIGHT, LIGHT_N, LIGHT_STEP, lightCell, nearestRail, pngIndices, railsNear, type LightCell } from './lightWork.ts';
import { ROAD_LIFT, type FarRoad } from './roads.ts';

const town = resolve(process.cwd(), '../../town'), json = <T>(f: string) => JSON.parse(readFileSync(resolve(town, f), 'utf8')) as T;
type Graph = { edges: { pts: [number, number, number][] }[] };
const listed = json<CrossingFile>('crossings.json').crossings, known = (c: { x: number; z: number }) => listed.some((l) => Math.hypot(l.x - c.x, l.z - c.z) < SAME);
const segs = (g: Graph) => g.edges.flatMap((e) => e.pts.slice(1).flatMap((b, k) => [...e.pts[k]!, ...b]));
const tileAt = (x: number, z: number) => { const tx = Math.floor(x / LIGHT), ty = Math.floor(-z / LIGHT), n = (v: number) => `${v < 0 ? '' : '+'}${v}`; return { tx, ty, id: `${n(tx)}_${n(ty)}` }; };
const line = json<Graph>('line.gen.json');

describe('level crossings in the towns', () => {
    it('are all in town/crossings.json, or on foot with a cross on each side among the tile\'s signs', () => {
        const areas = readdirSync(resolve(town, 'areas')).map((a) => `areas/${a}/rail.gen.json`).filter((f) => existsSync(resolve(town, f)));
        const tracks = ['rail.gen.json', ...areas].map((f) => segs(json<Graph>(f)));
        const seen = new Set<string>(), lacks: string[] = [], walked: string[] = [];
        for (const id of readdirSync(resolve(town, 'tiles'))) {
            if (!existsSync(resolve(town, 'tiles', id, 'tile.gen.json'))) continue;
            const t = json<{ bounds: { minX: number; minZ: number }; roads: { pts: [number, number][]; width: number; kind: string; h?: number[]; bridge?: boolean }[]; terrain: Parameters<typeof sampleGrid>[0][] }>(`tiles/${id}/tile.gen.json`);
            // (a road with heights of its own goes over or under the track, a footbridge over it)
            const roads = t.roads.filter((r) => !r.h && !r.bridge).map((r) => ({ pts: r.pts, w: r.width, kind: r.kind }));
            for (const rails of tracks) for (const c of crossingsOf(roads, rails, (x, z, top) => Math.abs(top - sampleGrid(t.terrain[0]!, x, z)) < 2, t.bounds.minX, t.bounds.minZ, LIGHT, 0)) {
                const l = listed.find((o) => Math.hypot(o.x - c.x, o.z - c.z) < SAME);
                if (l) { seen.add(l.id); continue; }
                const signs = existsSync(resolve(town, 'tiles', id, 'streets.gen.json')) ? json<{ signs?: { p: [number, number]; s?: string[] }[] }>(`tiles/${id}/streets.gen.json`).signs ?? [] : [];
                const crosses = signs.filter((s) => s.s?.[0] === 'railway' && Math.hypot(s.p[0] - c.x, s.p[1] - c.z) < 12).length;
                if (['footway', 'path', 'cycleway'].includes(c.kind) && crosses === 2) walked.push(id); else lacks.push(`${c.kind} at ${c.x.toFixed(0)},${c.z.toFixed(0)} in ${id}`);
            }
        }
        expect(lacks).toEqual([]);
        expect(walked).toEqual(['+0_-4']);   // Gölshult
        expect([...seen].sort()).toEqual(listed.filter((c) => c.area !== 'country').map((c) => c.id).sort());
    });
});

/** Those out on the light ground, each with the far block it is in. */
const out = readdirSync(resolve(town, 'far')).filter((f) => /^r.*\.json$/.test(f)).flatMap((f) => {
    const [bx, by] = f.slice(1, -5).split('_').map(Number) as [number, number], roads = json<{ roads: FarRoad[] }>(`far/${f}`).roads;
    const b = decodeMid(new Uint8Array(readFileSync(resolve(town, `far/f${bx}_${by}.bin`))));
    const rails = segs(line);
    return levelCrossings(roads, rails, (x, z) => blockHeight(b, x, z), 2, bx * 5000, -(by + 1) * 5000, 5000, 0)
        .filter((c) => !existsSync(resolve(town, 'tiles', tileAt(c.x, c.z).id))).map((c) => ({ c, b, roads }));
});

describe('level crossings in the country', () => {
    it('are there, and those in the list with them', () => {
        expect(out.length).toBeGreaterThanOrEqual(4);
        for (const l of listed.filter((o) => o.area === 'country')) expect(out.filter(({ c }) => Math.hypot(l.x - c.x, l.z - c.z) < SAME), l.id).toHaveLength(1);
    });
    it('have two crosses, but none where the list puts its own', () => {
        for (const { c } of out) expect(crossesOf(c, listed), `${c.x.toFixed(0)},${c.z.toFixed(0)}`).toHaveLength(known(c) ? 0 : 2);
    });
    it.each(out.map((o) => [`${o.c.x.toFixed(0)},${o.c.z.toFixed(0)}`, o] as const))('%s: one gets over on the road, no steeper than 1 in 6, and never up out of the ground', async (_, { c, b, roads }) => {
        const classes = (await pngIndices(b.png, (d) => new Uint8Array(inflateSync(d)))).px, made = new Map<string, LightCell>();
        const cell = (x: number, z: number) => {
            const t = tileAt(x, z);
            if (!made.has(t.id)) made.set(t.id, lightCell(b, classes, t.tx, t.ty, railsNear(line.edges, t.tx, t.ty), {}, {}, undefined, roads, [], [], listed));
            return made.get(t.id)!;
        };
        const road = (x: number, z: number) => cellHeight(cell(x, z), x, z) + ROAD_LIFT;
        const top = nearestRail(Float32Array.from(segs(line)), c.x, c.z, 1)!.y;
        // beside and between the rails: under their heads, but not by a step one stumbles on
        for (const u of [-1, 0, 1]) { const y = road(c.x + c.ux * u, c.z + c.uz * u); expect(top - y).toBeGreaterThan(0.02); expect(top - y).toBeLessThan(0.15); }
        for (let u = -24; u < 24; u++) expect(Math.abs(road(c.x + c.ux * (u + 1), c.z + c.uz * (u + 1)) - road(c.x + c.ux * u, c.z + c.uz * u)), `${u} m along`).toBeLessThan(1 / 6);
        // the ballast lies over the grass beside the road, and under the road
        const l = cell(c.x, c.z), k = cellCorner(l.tx, l.ty), g = { step: LIGHT_STEP, n: LIGHT_N, origin: [k.x, k.z] as [number, number], heights: [...l.heights] };
        const data = line as unknown as RailData, e = data.edges.find((o) => o.pts.some((p, i) => i && segDist(c.x, c.z, [o.pts[i - 1]![0], o.pts[i - 1]![2]], [p[0], p[2]]) < 0.1))!;
        let beside = 0;
        for (const S of edgeSections(e)) {
            if (Math.hypot(S.x - c.x, S.z - c.z) > 16 || S.x < k.x + 4 || S.x > k.x + LIGHT - 4 || S.z < k.z + 4 || S.z > k.z + LIGHT - 4) continue;
            for (const { o, y } of bedRow(g, S, 0, bedSides(S, (r) => r === e, data, () => false), undefined, true)) {
                const x = S.x - S.tz * o, z = S.z + S.tx * o, over = y - cellHeight(l, x, z);
                if (Math.abs((x - c.x) * c.uz - (z - c.z) * c.ux) < c.w / 2 && Math.abs(o) > 2) expect(over).toBeLessThan(ROAD_LIFT);
                if (Math.abs(o) < 2) { expect(over).toBeGreaterThan(0.02); beside++; }
                expect(y).toBeLessThan(S.y);
            }
        }
        expect(beside).toBeGreaterThan(10);
        const cross = crossing(c, cell(c.x, c.z));
        expect(cross.panels).toBe(2 * c.tracks.length);
        expect(cross.poles).toBe(known(c) ? 0 : 1);
    });
});

/** Of cell `l`: how many triangles of panels one stands on at the crossing, and whether something solid stands 2 m over the ground at its crosses' places. */
function crossing(c: Crossing, l: LightCell) {
    const s = l.roads?.solid, top = c.tracks[0]!.y;
    if (!s) return { panels: 0, poles: 0 };
    let panels = 0, high = 0;
    for (let k = 0; k < s.i.length; k += 3) {
        const p = [0, 1, 2].map((e) => { const v = s.i[k + e]! * 3; return [s.v[v]!, s.v[v + 1]!, s.v[v + 2]!] as const; });
        if (p.some(([x, , z]) => Math.hypot(x - c.x, z - c.z) > 15)) continue;
        if (p.every(([, y]) => Math.abs(y - top) < 0.03)) panels++;
        if (p.some(([, y]) => y > top + 2)) high++;
    }
    return { panels, poles: high ? 1 : 0 };
}
