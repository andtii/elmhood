import { describe, expect, it } from 'vitest';
import { BoxGeometry, Color, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Texture } from 'three';
import { MeshBuilder, WIDTHS, type V3 } from '@elmhood/town-kit';
import { drawnAt, fitDetail, narrow } from './lod.ts';

const c = new Color('#808080');
const quad = (m: MeshBuilder, w: number, h: number, x = 0) => {
    const at = (a: number, b: number): V3 => [x + a, b, 0];
    m.quad(at(0, 0), at(w, 0), at(w, h), at(0, h), c, [0, 0, 1]);
};

describe('a MeshBuilder geometry', () => {
    it('has its wide triangles first, and how many of each width', () => {
        const m = new MeshBuilder();
        quad(m, 3, 0.02); quad(m, 3, 2, 10); quad(m, 0.12, 1, 20);
        const g = m.geometry(), wide = g.userData.wide as number[], pos = g.attributes.position, x = (i: number) => pos.getX(g.index!.getX(i));
        expect(g.index!.count).toBe(18);
        for (let i = 0; i < 6; i++) expect(x(i)).toBeGreaterThanOrEqual(10);
        for (let i = 0; i < 6; i++) expect(x(i)).toBeLessThan(14);
        for (let i = 6; i < 12; i++) expect(x(i)).toBeGreaterThanOrEqual(20);
        expect(wide).toHaveLength(WIDTHS.length);
        expect(drawnAt(wide, 18, 0)).toBe(18);
        expect(drawnAt(wide, 18, 0.05)).toBe(12);
        expect(drawnAt(wide, 18, 0.2)).toBe(6);
        expect(drawnAt(wide, 18, 5)).toBe(6);
    });

    it('takes a fan of slivers for the disc it is', () => {
        const m = new MeshBuilder(), at = (i: number): V3 => [Math.cos(i / 8), Math.sin(i / 8), 0];
        for (let i = 0; i < 25; i++) m.tri([0, 0, 0], at(i), at(i + 1), c);
        const g = m.geometry();
        expect((g.userData.wide as number[])[0]).toBe(75);
    });

    it('is the same triangles, with a quad in four vertices, its normal and its colour', () => {
        const m = new MeshBuilder();
        quad(m, 3, 2); quad(m, 1, 1, 9);
        const g = m.geometry();
        expect(g.attributes.position.count).toBe(8);
        expect([...Array(8).keys()].map((i) => g.attributes.normal.getZ(i))).toEqual(Array(8).fill(1));
        expect(g.attributes.color.getX(0)).toBeCloseTo(c.r, 3);
        expect(g.attributes.color.getW(0)).toBe(1);
        // wound the same way: facing +z
        const p = g.attributes.position, ix = g.index!;
        for (let t = 0; t < ix.count; t += 3) {
            const [a, b, d] = [0, 1, 2].map((k) => ix.getX(t + k));
            expect((p.getX(b) - p.getX(a)) * (p.getY(d) - p.getY(a)) - (p.getY(b) - p.getY(a)) * (p.getX(d) - p.getX(a))).toBeGreaterThan(0);
        }
        expect(m.triangles).toBe(0);   // it let go of what it was built in
    });

    it('keeps apart vertices that differ: another colour, another facade', () => {
        const m = new MeshBuilder();
        m.tri([0, 0, 0], [1, 0, 0], [1, 1, 0], c);
        m.tri([0, 0, 0], [1, 1, 0], [0, 1, 0], new Color('#ff0000'));
        expect(m.geometry().attributes.position.count).toBe(6);
        m.tri([0, 0, 0], [1, 0, 0], [1, 1, 0], c, undefined, [1, 0, 0, 0, 9, 3, 6, 0.3], [2, 0, 0, 0, 9, 3, 6, 0.3], [3, 0, 0, 0, 9, 3, 6, 0.3]);
        m.tri([0, 0, 0], [1, 1, 0], [0, 1, 0], c, undefined, [1, 0, 0, 0, 9, 3, 6, 0.3], [3, 0, 0, 0, 9, 3, 6, 0.3], [4, 0, 0, 0, 9, 3, 6, 0.3]);
        const g = m.geometry();
        expect(g.attributes.position.count).toBe(4);
        expect(g.attributes.facadeB.getX(0)).toBe(9);
        expect(g.attributes.facadeB.getW(0)).toBeCloseTo(0.3, 3);
    });

    it('keeps the seed of a wall exact where the shader scatters its windows by it', () => {
        const m = new MeshBuilder(), f = [0, 0, 8, -1, 1, 3, 6, 0.123456] as const;
        m.tri([0, 0, 0], [1, 0, 0], [1, 1, 0], c, undefined, f, f, f);
        expect(m.geometry().attributes.facadeB.getW(0)).toBe(Math.fround(0.123456));
    });
});

describe('small things far off', () => {
    const sign = new MeshBasicMaterial({ map: new Texture() }), plain = new MeshBasicMaterial();
    /** Whether a mesh `at` metres in front of a tablet's camera is drawn. */
    const drawn = (m: Mesh, at: number) => {
        const root = new Group().add(m), cam = new PerspectiveCamera(60, 1.6);
        m.position.z = -at; root.updateMatrixWorld(true); m.geometry.computeBoundingSphere();
        fitDetail(root, cam, 1063);
        return m.layers.isEnabled(0);
    };
    it('are as low as their height, standing or lying, whichever way they are turned', () => {
        expect(narrow(new PlaneGeometry(6, 0.8))).toBeCloseTo(0.8);
        expect(narrow(new PlaneGeometry(6, 0.8).rotateY(0.7))).toBeCloseTo(0.8);
        expect(narrow(new PlaneGeometry(0.5, 3))).toBeCloseTo(0.5);
        expect(narrow(new PlaneGeometry(6, 2).rotateX(-Math.PI / 2))).toBeCloseTo(2);
        expect(narrow(new BoxGeometry(1, 1, 1, 4, 4, 4))).toBe(Infinity);
    });
    it('a sign goes when it is lower than two pixels and comes back, a tall one is seen from far', () => {
        const shop = new Mesh(new PlaneGeometry(6, 0.8), sign), tall = new Mesh(new PlaneGeometry(8, 3), sign);
        expect([100, 300, 400, 900, 300].map((d) => drawn(shop, d))).toEqual([true, true, false, false, true]);
        expect([300, 1200].map((d) => drawn(tall, d))).toEqual([true, true]);
    });
    it('a thing without a picture on it stays until it is hardly a pixel', () => {
        const pane = new Mesh(new PlaneGeometry(1.5, 0.8), plain);
        expect([200, 700, 800].map((d) => drawn(pane, d))).toEqual([true, true, false]);
    });
});
