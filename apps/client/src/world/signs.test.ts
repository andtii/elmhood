import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MeshStandardMaterial } from 'three';
import { packSheets, Signs } from '../../../../packages/town-kit/src/parts/signs.ts';
import { narrow } from './lod.ts';

describe('packSheets', () => {
    it('gives each sign a place of its own on a sheet hardly larger than they need', () => {
        const sizes = [[1024, 96], [300, 64], [416, 176], [40, 512], [1024, 120], [60, 60], [224, 96], [512, 512], [300, 30]] as [number, number][];
        const { at, sheets } = packSheets(sizes);
        expect(sheets).toHaveLength(1);
        for (const [i, a] of at.entries()) {
            const [w, h] = sizes[i]!;
            expect(a.x + w).toBeLessThanOrEqual(sheets[0]![0]);
            expect(a.y + h).toBeLessThanOrEqual(sheets[0]![1]);
            at.slice(0, i).forEach((b, j) => expect(a.x >= b.x + sizes[j]![0] + 8 || b.x >= a.x + w + 8 || a.y >= b.y + sizes[j]![1] + 8 || b.y >= a.y + h + 8, `${i} ${j}`).toBe(true));
        }
        expect(sheets[0]![0] * sheets[0]![1]).toBeLessThan(sizes.reduce((s, [w, h]) => s + w * h, 0) * 1.25);
        expect(packSheets([[200, 50]])).toEqual({ at: [{ sheet: 0, x: 0, y: 0 }], sheets: [[200, 50]] });
    });
    it('never lays one sign over another, whatever their sizes', () => {
        let n = 7;
        const next = (most: number) => { n = (n * 48271) % 2147483647; return 16 + (n % most); };
        for (let turn = 0; turn < 25; turn++) {
            const sizes = Array.from({ length: 1 + (turn * 3) % 40 }, () => [next(1008), next(496)] as const), { at, sheets } = packSheets(sizes);
            at.forEach((a, i) => {
                expect(a.x + sizes[i]![0] <= sheets[a.sheet]![0] && a.y + sizes[i]![1] <= sheets[a.sheet]![1] && Math.max(...sheets[a.sheet]!) <= 2048).toBe(true);
                for (let j = 0; j < i; j++) { const b = at[j]!; expect(a.sheet !== b.sheet || a.x >= b.x + sizes[j]![0] + 8 || b.x >= a.x + sizes[i]![0] + 8 || a.y >= b.y + sizes[j]![1] + 8 || b.y >= a.y + sizes[i]![1] + 8).toBe(true); }
            });
        }
    });
    it('takes another sheet when one is full', () => {
        const { at, sheets } = packSheets(Array.from({ length: 12 }, () => [1024, 512] as const));
        expect(sheets.length).toBeGreaterThan(1);
        expect(at).toHaveLength(12);
        for (const [w, h] of sheets) expect(Math.max(w, h)).toBeLessThanOrEqual(2048);
        expect(new Set(at.map((a) => `${a.sheet} ${a.x} ${a.y}`)).size).toBe(12);
    });
});

describe('Signs', () => {
    afterEach(() => { vi.restoreAllMocks(); });
    /** A canvas that only remembers where each sign's own drawing went. */
    const withCanvas = () => {
        const drawn: [unknown, number, number][] = [];
        vi.spyOn(document, 'createElement').mockImplementation((() => {
            const canvas = { width: 0, height: 0, getContext: () => ctx }, at = [0, 0];
            const ctx = new Proxy({} as Record<string, unknown>, { get: (o, k) => (k === 'translate' ? (x: number, y: number) => { at[0] = x; at[1] = y; } : k === 'where' ? [canvas, ...at] : k in o ? o[k as string] : () => ({ width: 10 })), set: (o, k, v) => { o[k as string] = v; return true; } });
            return canvas;
        }) as never);
        return { drawn, draw: (c: unknown) => { drawn.push((c as { where: [unknown, number, number] }).where); } };
    };
    const line = (x: number, w: number): [number, number, number][] => [[x, 2, 0], [x + w, 2, 0]];

    it("draws a building's boards in one mesh and its letters in another, each with its own picture", () => {
        const { drawn, draw } = withCanvas(), s = new Signs();
        s.add(line(0, 3), 0.5, { bg: '#123456', draw });
        s.add([...line(10, 1), [11, 2, -1]], 0.9, { draw });
        s.add(line(20, 2), 0.4, { bg: '#ffffff', draw });
        s.add(line(30, 2), 0.3, { draw });
        const [boards, letters, ...more] = s.meshes;
        expect(more).toEqual([]);
        expect(s.meshes).toEqual([boards, letters]);   // asked again: the same
        expect([boards!.material, letters!.material].map((m) => [(m as MeshStandardMaterial).transparent, (m as MeshStandardMaterial).alphaTest])).toEqual([[false, 0], [true, 0.05]]);
        expect(letters!.geometry.index!.count / 3).toBe(4 + 2);
        // (painted when three.js asks for it)
        expect(drawn).toHaveLength(0);
        for (const m of [boards!, letters!]) void (m.material as MeshStandardMaterial).map!.image;
        // the second board's lower left corner shows the lower left corner of what was drawn second
        const { position, uv } = boards!.geometry.attributes, [canvas, x, y] = drawn[1]! as [{ width: number; height: number }, number, number];
        expect(position.getX(4)).toBe(20);
        expect(uv.getX(4) * canvas.width).toBeCloseTo(x);
        expect((1 - uv.getY(4)) * canvas.height).toBeCloseTo(y + 64);
        expect((1 - uv.getY(5)) * canvas.height).toBeCloseTo(y);
        expect(uv.getX(6) * canvas.width).toBeCloseTo(x + 320);
        // seen for as long as the tallest of them
        expect([narrow(boards!.geometry), narrow(letters!.geometry)]).toEqual([0.5, 0.9]);
    });
    it('keeps them apart when asked to, in the order they were added', () => {
        const { draw } = withCanvas(), s = new Signs();
        s.apart = true;
        for (const x of [0, 10, 20]) s.add(line(x, 3), 0.5, { bg: x === 10 ? '#fff' : null, draw });
        expect(s.meshes.map((m) => m.geometry.attributes.position.getX(0))).toEqual([0, 10, 20]);
    });
});
