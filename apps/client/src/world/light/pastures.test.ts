// The pastures by the farms (pastures.ts): a made-up one, then every one the region has.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { tileId } from '@elmhood/protocol';
import { cropAt } from '../../../../../packages/town-kit/src/open-ground.ts';
import { lineDist, segDist } from '../../../../../packages/protocol/src/segment.ts';
import { grazersIn, kindIn } from '../../wildlife/grazers.ts';
import { deerPose } from '../../wildlife/herds.ts';
import { COW, GRAZERS, HORSE, SHEEP } from '../../wildlife/grazerKinds.ts';
import { decodeMid } from '../mid/format.ts';
import { onPlace, type XZ } from './farms.ts';
import { ringOf, type FarHouse } from './houses.ts';
import { placesAt } from './lightJob.ts';
import { asDrawn } from './roadLook.ts';
import { CLASS, classAt, pngIndices } from './lightWork.ts';
import { cornersOf, inPasture, pastureFence, pasturesOf, type Pasture } from './pastures.ts';
import { pointsOf, type FarRoad } from './roads.ts';

const farms = Array.from({ length: 40 }, (_, i) => ({ id: `w${i}`, c: [i * 1000, 0] as XZ })), some = pasturesOf(farms, () => true, () => true), p = some[0]!;

describe('a pasture', () => {
    it('lies beside its farm, by most of them, the same every time, and nowhere where one may not be', () => {
        expect(some.length).toBeGreaterThan(15); expect(some.length).toBeLessThan(39);
        expect(pasturesOf(farms, () => true, () => true)).toEqual(some);
        for (const q of some) { const c = farms.find((f) => f.id === q.id)!.c; expect(inPasture(q, ...c, 10)).toBe(false); expect(Math.hypot(q.x - c[0], q.z - c[1])).toBeLessThan(170); }
        expect(pasturesOf(farms, () => false, () => true)).toEqual([]);
        expect(pasturesOf(farms, () => true, () => false)).toEqual([]);
        const west = pasturesOf(farms, (x) => ((x % 1000) + 1000) % 1000 > 500 || x < 0, () => true);
        for (const q of west) for (const [x] of cornersOf(q)) expect(((x % 1000) + 1000) % 1000).toBeGreaterThan(500);
    });
    it('has its fence all round but for one opening, each stretch in one box alone', () => {
        const whole = pastureFence(p, { minX: -1e6, maxX: 1e6, minZ: -1e6, maxZ: 1e6 }), long = (l: typeof whole) => l.reduce((s, w) => s + w.pts.slice(1).reduce((t, q, i) => t + Math.hypot(q[0] - w.pts[i]![0], q[1] - w.pts[i]![1]), 0), 0);
        expect(whole).toHaveLength(1);
        expect(long(whole)).toBeCloseTo(4 * (p.len + p.wid) - 1.1, 3);
        const parts = [[-1e6, p.x], [p.x, 1e6]].flatMap(([a, b]) => [[-1e6, p.z], [p.z, 1e6]].flatMap(([c, d]) => pastureFence(p, { minX: a!, maxX: b!, minZ: c!, maxZ: d! })));
        expect(long(parts)).toBeCloseTo(long(whole), 3);
    });
    it('has cows in summer and none in winter, sheep and horses all year, lambs from the spring', () => {
        for (const d of ['2026-12-24', '2026-04-01']) expect(grazersIn(p, COW, d)).toEqual([]);
        expect(grazersIn(p, COW, '2026-07-10').length).toBeGreaterThanOrEqual(COW.many[0]);
        for (const g of [SHEEP, HORSE]) expect(grazersIn(p, g, '2026-12-24').length).toBeGreaterThanOrEqual(g.many[0]);
        const lambs = (d: string) => some.flatMap((q) => grazersIn(q, SHEEP, d)).filter((h) => h.members.length > 1).length;
        expect(lambs('2026-05-20')).toBeGreaterThan(10); expect(lambs('2026-12-24')).toBe(0);
        const kinds = some.map((q) => kindIn(q, GRAZERS));
        expect(some.map((q) => kindIn(q, GRAZERS))).toEqual(kinds);
    });
    it.each(GRAZERS.map((g) => [g.name, g] as const))('%s: none goes through the fence or into another', (_, g) => {
        const herd = grazersIn(p, g, '2026-07-10'), at = { x: 0, z: 0, yaw: 0, moving: false, speed: 0, graze: 0 };
        let nearest = Infinity;
        for (let t = 1e6; t < 1e6 + 1500; t += 3) {
            const all = herd.map((h) => { deerPose(h, 0, t, at); expect(inPasture(p, at.x, at.z, -2)).toBe(true); return [at.x, at.z] as XZ; });
            for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) nearest = Math.min(nearest, Math.hypot(all[i]![0] - all[j]![0], all[i]![1] - all[j]![1]));
        }
        expect(nearest).toBeGreaterThan(g.room * 0.23);
    });
});

describe('every pasture between the towns', () => {
    it('lies on open ground that is no crop, clear of houses, roads, yards, brooks and tiles', async () => {
        const far = resolve(process.cwd(), '../../town/far'), tiles = new Set(readdirSync(resolve(process.cwd(), '../../town/tiles'))), bad: string[] = [], all: Pasture[] = [];
        let farms = 0, took = 0, warm = 0;
        for (const f of readdirSync(far).filter((q) => /^h.*json$/.test(q))) {
            const read = <T>(name: string): T | null => (existsSync(`${far}/${name}`) ? JSON.parse(readFileSync(`${far}/${name}`, 'utf8')) as T : null), key = f.slice(1, -5);
            const houses = read<{ houses: FarHouse[] }>(f)!.houses, roads = asDrawn(read<{ roads: FarRoad[] }>(`r${key}.json`)?.roads ?? []);
            let t0 = 0;
            const b = decodeMid(new Uint8Array(readFileSync(`${far}/f${key}.bin`))), { px } = await pngIndices(b.png, async (z) => new Uint8Array(inflateSync(z)));
            t0 = performance.now();
            const { places, pastures = [] } = placesAt(houses, roads, b, px);
            const mine = performance.now() - t0; if (mine > took) { took = mine; const t1 = performance.now(); placesAt([...houses], roads, b, px); warm = performance.now() - t1; }
            farms += places.filter((q) => q.farm).length;
            for (const q of pastures) {
                all.push(q);
                const say = (what: string) => bad.push(`${key} ${Math.round(q.x)},${Math.round(q.z)}: ${what}`), ring = cornersOf(q), near = roads.map((r) => ({ r, pts: pointsOf(r) })).filter(({ pts }) => lineDist(pts, q.x, q.z) < 90);
                for (let u = -q.len; u <= q.len; u += 4) for (let v = -q.wid; v <= q.wid; v += 4) {
                    const x = q.x + q.ux * u - q.uz * v, z = q.z + q.uz * u + q.ux * v, k = classAt(b, px, x, z);
                    if (k !== CLASS.open && k !== CLASS.grass && !(k === CLASS.farmland && !cropAt(x, z))) say(`on ground of kind ${k}`);
                    // no water's pixel so near that its brook's bank could reach here (10 m from the pixel's middle at most)
                    for (let i = -20; i <= 20; i += 10) for (let j = -20; j <= 20; j += 10) if (classAt(b, px, x + i, z + j) === CLASS.water && Math.hypot((Math.floor((x + i) / 10) + 0.5) * 10 - x, (Math.floor((z + j) / 10) + 0.5) * 10 - z) < 13) say('by a brook');
                    if (near.some(({ r, pts }) => lineDist(pts, x, z) < r.w / 2 + 2)) say('in a road');
                    if (onPlace(places, x, z, 0)) say('in a yard');
                    if (tiles.has(tileId(Math.floor(x / 250), Math.floor(-z / 250)))) say('in a tile');
                }
                for (const h of houses) if (Math.hypot(h.o[0] / 10 - q.x, h.o[1] / 10 - q.z) < 120 && ringOf(h).some((c) => inPasture(q, ...c, 1) || ring.some((a, i) => segDist(c[0], c[1], a, ring[(i + 1) % 4]!) < 1))) say('by a wall');
            }
        }
        if (process.env.PASTURES) writeFileSync(process.env.PASTURES, JSON.stringify({ farms, took, warm, all: all.map((q) => ({ ...q, kind: kindIn(q, GRAZERS).name })) }));
        expect([...new Set(bad)]).toEqual([]);
        expect(all.length).toBeGreaterThan(60);
        for (const g of GRAZERS) expect(all.filter((q) => kindIn(q, GRAZERS) === g).length).toBeGreaterThan(all.length * g.share * 0.6);
    }, 60000);
});
