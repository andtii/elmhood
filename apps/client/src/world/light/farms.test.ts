// The places between the towns (farms.ts): made-up ones, then every farm and house the region has.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';
import { lineDist, segDist } from '../../../../../packages/protocol/src/segment.ts';
import { decodeMid } from '../mid/format.ts';
import { hull, onPlace, placesIn, placesOf, type XZ } from './farms.ts';
import { ringOf, type FarHouse } from './houses.ts';
import { placesAt } from './lightJob.ts';
import { pngIndices } from './lightWork.ts';
import { pointsOf, type FarRoad } from './roads.ts';
import { asDrawn } from './roadLook.ts';

const house = (i: string, cx: number, cz: number, len: number, wid: number, k = 'yes'): FarHouse => ({
    i, k, p: [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([u, v]) => [Math.round((cx + (u! * len) / 2) * 10), Math.round((cz + (v! * wid) / 2) * 10)]),
    h: 36, rh: 25, l: 1, r: 'gabled', o: [Math.round(cx * 10), Math.round(cz * 10), 0, len * 10, wid * 10], a: len * wid, f: 1,
});
const road = (pts: XZ[], more: Partial<FarRoad> = {}): FarRoad => ({ k: 'unclassified', w: 6.5, l: 2, p: pts.flat().map((v) => v * 10), ...more });
const dry = () => true;

describe('a farm', () => {
    const all = [house('w1', 0, 0, 13, 9), house('w2', 0, 32, 34, 12), house('w3', 24, 12, 7, 5)], r = road([[-200, -45], [200, -45]]), { places, barns, faces } = placesOf(all, [r], dry), p = places[0]!;
    it('has a yard between its house and its barn, and a way in from the road that keeps clear of both', () => {
        expect(places).toHaveLength(1);
        expect([...barns]).toEqual(['w2']);
        expect(inRing(p.yard!, 0, 18)).toBe(true);
        const way = p.way!.pts, end = way[way.length - 1]!;
        expect(Math.abs(end[1] + 45)).toBeLessThan(3.3);
        for (const h of all) for (const [x, z] of ringOf(h)) expect(lineDist(way, x, z)).toBeGreaterThan(p.way!.w / 2 + 0.7);
        for (const id of ['w1', 'w2', 'w3']) expect(faces.get(id)).toBeDefined();
    });
    it('is the same whichever way its road is drawn, and no trees or walls come on it', () => {
        expect(placesOf(all, [{ ...r, p: pointsOf(r).reverse().flat().map((v) => v * 10) }], dry).places[0]!.yard).toEqual(p.yard);
        expect(onPlace(places, 0, 18, 0)).toBe(true);
        expect(onPlace(places, 0, -200, 3)).toBe(false);
        expect(placesIn(places, { minX: 1000, maxX: 1250, minZ: 0, maxZ: 250 })).toEqual([]);
    });
    it('is no farm over a road, in a lake, or where its houses aren\'t drawn; a house by itself has a small yard and its own way', () => {
        // (a road between them: two places, and no yard over it)
        const two = placesOf(all.slice(0, 2), [road([[-200, 14], [200, 14]])], dry);
        expect(two.faces.get('w1')).not.toEqual(two.faces.get('w2'));
        expect(two.places.some((q) => q.yard && inRing(q.yard, 0, 14))).toBe(false);
        expect(placesOf(all, [r], () => false).places).toEqual([]);
        expect(placesOf(all, [r], dry, () => false).places).toEqual([]);
        const one = placesOf([all[0]!], [r], dry);
        expect(one.barns.size).toBe(0);
        expect(one.places[0]!.way).toBeDefined();
        // (a shed by itself is no place)
        expect(placesOf([house('w9', 0, 0, 6, 5)], [r], dry).places).toEqual([]);
    });
    it('has no way in that runs beside another road, nor through a house', () => {
        const beside = placesOf([all[0]!], [road([[-3, -60], [-14, -8]], { k: 'track', w: 3 })], dry).places[0]!;
        const w = beside.way?.pts;
        if (w) { const a = w[0]!, b = w[w.length - 1]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(11, 52); expect(Math.abs((b[0] - a[0]) * 52 + (b[1] - a[1]) * 11) / l).toBeGreaterThan(0.55); }
        const shut = placesOf([all[0]!, house('w5', 0, -20, 300, 4, 'industrial')], [r], dry).places[0];
        expect(shut?.way).toBeUndefined();
    });
    it('hull: the ring round some points', () => { expect(hull([[0, 0], [4, 0], [4, 4], [0, 4], [2, 2], [1, 3]])).toHaveLength(4); });
});

describe('every farm between the towns', () => {
    it('lies clear of the houses, the lakes and the roads', async () => {
        const far = resolve(process.cwd(), '../../town/far'), bad: string[] = [], n = { places: 0, barns: 0, yards: 0, ways: 0, posts: 0 };
        for (const f of readdirSync(far).filter((q) => /^h.*json$/.test(q))) {
            const read = <T>(name: string): T | null => (existsSync(`${far}/${name}`) ? JSON.parse(readFileSync(`${far}/${name}`, 'utf8')) as T : null), key = f.slice(1, -5);
            const all = read<{ houses: FarHouse[] }>(f)!.houses, roads = asDrawn(read<{ roads: FarRoad[] }>(`r${key}.json`)?.roads ?? []);
            const b = decodeMid(new Uint8Array(readFileSync(`${far}/f${key}.bin`))), { px } = await pngIndices(b.png, async (z) => new Uint8Array(inflateSync(z))), at = placesAt(all, roads, b, px), rings = all.map((h) => ({ id: h.i, ring: ringOf(h) }));
            n.barns += at.barns.size;
            for (const p of at.places) {
                n.places++; if (p.yard) n.yards++; if (p.way) n.ways++;
                const from: XZ = (p.yard ?? p.way?.pts)?.[0] ?? [p.tree![0], p.tree![1]];
                const say = (what: string) => bad.push(`${key} ${Math.round(from[0])},${Math.round(from[1])}: ${what}`), by = rings.filter((r) => Math.hypot(r.ring[0]![0] - from[0], r.ring[0]![1] - from[1]) < 260);
                if (p.way) for (const { ring } of by) if (ring.some((q) => lineDist(p.way!.pts, ...q) < p.way!.w / 2 + 0.5)) say('its way in goes by a wall');
                if (p.tree && by.some(({ ring }) => inRing(ring, p.tree![0], p.tree![1]) || ring.some((q, i) => segDist(p.tree![0], p.tree![1], q, ring[(i + 1) % ring.length]!) < 5))) say('its tree stands in a house');
                for (const q of p.bales) if (by.some(({ ring }) => inRing(ring, q.x, q.z))) say('a bale in a house');
                const main = roads.filter((r) => r.k !== 'service' && r.k !== 'track');
                if (p.post) { n.posts++; if (roads.some((r) => lineDist(pointsOf(r), p.post!.x, p.post!.z) < r.w / 2 + 0.5)) say('its mailbox stands in a road'); if (by.some(({ ring }) => inRing(ring, p.post!.x, p.post!.z))) say('its mailbox stands in a house'); }
                if (p.yard?.some((q) => main.some((r) => lineDist(pointsOf(r), ...q) < r.w / 2 - 0.3))) say('its yard lies in a road');
            }
        }
        expect(bad).toEqual([]);
        expect(n.places).toBeGreaterThan(1000);
        expect(n.barns).toBeGreaterThan(300);
        expect(n.ways).toBeGreaterThan(n.places * 0.6);
        expect(n.posts).toBeGreaterThan(n.ways * 0.8);
    });
});
