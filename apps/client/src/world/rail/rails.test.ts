import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Box3, PerspectiveCamera, Vector3, type BufferAttribute, type BufferGeometry, type LOD, type Material, type Mesh } from 'three';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GenTile } from '@elmhood/town-kit';
import { letGo } from '../letGo.ts';
import { buildRailTile } from './trackMesh.ts';
import { RAIL_H, Rails, type Section } from './rails.ts';

/** `n` sections 3 m apart from (x, 100, z), running along (tx, tz), rising 1 cm each. */
const track = (n: number, x: number, z: number, tx: number, tz: number): Section[] =>
    Array.from({ length: n }, (_, i) => ({ x: x + tx * 3 * i, y: 100 + i * 0.01, z: z + tz * 3 * i, tx, tz, s: 3 * i }));
function build(S: Section[], c = 0.75) {
    const rails = new Rails(), gone: { dispose(): void }[] = [];
    for (let i = 0; i + 1 < S.length; i++) rails.add(S[i]!, S[i + 1]!, c);
    return { lods: rails.build(gone), gone };
}
/** A frame, 16 ms after the last, seen from (x, 102, z) looking along (dx, dz). */
let now = 0;
function frame(lods: LOD[], x: number, z: number, dx: number, dz: number) {
    const camera = new PerspectiveCamera();
    camera.position.set(x, 102, z);
    camera.lookAt(x + dx, 102, z + dz);
    camera.updateMatrixWorld();
    now += 16;
    for (const l of lods) { l.updateMatrixWorld(); l.update(camera); }
}
beforeEach(() => { vi.spyOn(performance, 'now').mockImplementation(() => now); });
afterEach(() => { vi.restoreAllMocks(); });
const shown = (l: LOD) => l.levels.map((v) => v.object.visible);
const geo = (l: LOD, level: number) => (l.levels[level]!.object as Mesh).geometry as BufferGeometry;
const tris = (g: BufferGeometry) => g.index!.count / 3;
const box = (l: LOD, level: number) => new Box3().setFromBufferAttribute(geo(l, level).attributes.position as never).translate(l.position);

describe('rails', () => {
    it('far off take six triangles a piece instead of 26, over the same stretch and as high', () => {
        const { lods: [l], gone } = build(track(6, 10, -40, 1, 0));
        frame([l!], 0, -40, 1, 0);
        expect([tris(geo(l!, 0)), tris(geo(l!, 1))]).toEqual([5 * 26, 5 * 6]);
        const a = box(l!, 0), b = box(l!, 1);
        for (const k of ['x', 'y'] as const) { expect(b.min[k]).toBeCloseTo(a.min[k], 4); expect(b.max[k]).toBeCloseTo(a.max[k], 4); }
        expect(a.max.y).toBeCloseTo(100.05, 4);
        expect(a.min.y).toBeCloseTo(100 - RAIL_H, 4);
        expect(a.min.z).toBeCloseTo(-40 + 0.75 - 0.075, 4);
        expect(Math.abs(b.min.z - a.min.z)).toBeLessThan(0.02);
        const let_go: string[] = [];
        [0, 1].forEach((k) => geo(l!, k).addEventListener('dispose', () => let_go.push(`${k}`)));
        for (const g of gone) g.dispose();
        expect(let_go.sort()).toEqual(['0', '1']);
    });

    it('a tile can let go of their vertices once they are on the graphics card', () => {
        const { lods: [l] } = build(track(6, 10, -40, 1, 0)), upload = (g: BufferGeometry) => { for (const a of [g.index!, ...Object.values(g.attributes)]) (a as BufferAttribute).onUploadCallback(); };
        letGo(l!);
        frame([l!], 0, -40, 1, 0);      // (made after the tile let go)
        for (const [level, n] of [[0, 5 * 26], [1, 5 * 6]] as const) {
            const g = geo(l!, level);
            upload(g);
            expect([g.attributes.position!.array.length, g.attributes.color!.array.length, tris(g)]).toEqual([0, 0, n]);
        }
        // whoever keeps the plain ones keeps the full ones too
        const { lods: [k] } = build(track(6, 10, -40, 1, 0));
        frame([k!], 0, -40, 1, 0);
        upload(geo(k!, 0));
        expect(geo(k!, 0).attributes.position!.array.length).toBeGreaterThan(0);
    });

    it('every face is turned outwards, whichever way the track runs', () => {
        for (const [tx, tz] of [[1, 0], [0, 1], [-0.6, 0.8], [0, -1]] as const) for (const level of [0, 1]) {
            const { lods } = build(track(2, 0, 0, tx, tz));
            frame(lods, 0, -5, 0, 1);
            const g = geo(lods[0]!, level), p = g.attributes.position!, n = g.attributes.normal!, i = g.index!;
            const v = (k: number) => new Vector3().fromBufferAttribute(p as never, i.getX(k));
            for (let k = 0; k < i.count; k += 3) {
                const face = v(k + 1).sub(v(k)).cross(v(k + 2).sub(v(k))).normalize();
                expect(face.dot(new Vector3().fromBufferAttribute(n as never, i.getX(k)))).toBeGreaterThan(0.98);
            }
            // from above one sees the top, and no face that high is turned down
            const tops = Array.from({ length: p.count }, (_, k) => k).filter((k) => Math.abs(n.getY(k)) > 0.9 && p.getY(k) > Math.max(...Array.from({ length: p.count }, (_, q) => p.getY(q))) - 0.015);
            expect(tops.length).toBeGreaterThan(0);
            for (const k of tops) expect(n.getY(k)).toBeGreaterThan(0.9);
            // the sides: away from the middle of the rail
            const c = new Vector3(), across = new Vector3(-tz, 0, tx);
            for (let k = 0; k < p.count; k++) c.add(new Vector3().fromBufferAttribute(p as never, k));
            c.divideScalar(p.count);
            const foot = new Vector3().fromBufferAttribute(p as never, 0).sub(c).dot(across), side = new Vector3().fromBufferAttribute(n as never, 0).dot(across);
            expect(foot * side).toBeGreaterThan(0);
        }
    });

    it('a long track is cut in pieces, each by its own distance: full beside you, plain a hundred metres away', () => {
        const { lods } = build(track(101, 1, 1, 1, 0));
        expect(lods).toHaveLength(6);
        expect(lods.reduce((n, l) => n + tris(geo(l, 1)), 0)).toBe(100 * 6);
        for (let k = 0; k < 3; k++) frame(lods, 0, 0, 1, 0);
        expect(lods.map(shown)).toEqual([[true, false], [true, false], [false, true], [false, true], [false, true], [false, true]]);
    });

    it('full rails are made one piece a frame, only where somebody looks from near by, and are plain until then', () => {
        const { lods } = build(track(101, 1, 1, 1, 0)), made = () => lods.map((l) => tris(geo(l, 0)) > 6 * 16);
        frame(lods, 150, 1, 1, 0);      // in the middle of it, looking on along the track
        const first = made();
        expect(first.filter(Boolean)).toHaveLength(1);
        expect(lods.map(shown).every(([a, b]) => a !== b)).toBe(true);      // never both, never none
        for (let k = 0; k < 9; k++) frame(lods, 150, 1, 1, 0);
        expect(made()).toEqual([false, false, true, true, true, false]);    // (none far behind, nor far ahead)
        expect(lods.map(shown)[1]).toEqual([false, true]);
        for (let k = 0; k < 9; k++) frame(lods, 150, 1, -1, 0);
        expect(made()).toEqual([false, true, true, true, true, false]);
    });

    it('the sleepers are drawn as much nearer as the ballast they lie in, or it covers them far off', () => {
        const t = JSON.parse(readFileSync(resolve(process.cwd(), '../../town/tiles/+0_+0/tile.gen.json'), 'utf8')) as GenTile;
        const offsets = new Map<string, unknown>();
        buildRailTile(t)!.object.traverse((o) => { const m = (o as Mesh).material as Material | undefined; if (m) offsets.set(o.name || o.parent!.name, [m.polygonOffset, m.polygonOffsetFactor, m.polygonOffsetUnits]); });
        expect(offsets.get('sleepers')).toEqual([true, -1, -2]);
        expect(offsets.get('sleepers')).toEqual(offsets.get('ballast'));
    });
});
