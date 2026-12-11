// Köpmantunneln as its tiles draw it: a street to drive through, stairs and a footbridge to walk.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import type { GenTile } from '@elmhood/town-kit';
import { KOPMANTUNNELN as T, along, tunnelFloor, tunnelPath, tunnelPoint } from '@elmhood/protocol';
import { workTile } from '../tileWork.ts';
import { MAX_CUTS } from './materials.ts';
import type { Cut } from './surf.ts';

const tile = (id: string): GenTile => JSON.parse(readFileSync(resolve(process.cwd(), `../../town/tiles/${id}/tile.gen.json`), 'utf8'));
/** By the tunnel only: looked through triangle by triangle. */
const near = (v: Float32Array, k: number) => v[k * 3] > -70 && v[k * 3] < 135 && v[k * 3 + 2] > -295 && v[k * 3 + 2] < -210;
let solid: Mesh[] = [];
const cuts: Record<string, Cut[]> = {};

beforeAll(() => {
    solid = ['+0_+0', '+0_+1', '-1_+0', '-1_+1'].flatMap((id) => {
        const t = tile(id), w = workTile({ tile: t, hand: t.buildings.map((b) => b.id), shops: [], gardens: true });
        cuts[id] = w.cuts;
        return w.colliders.map((c) => {
            const idx: number[] = [];
            for (let i = 0; i < c.indices.length; i += 3) if ([0, 1, 2].some((j) => near(c.vertices, c.indices[i + j]))) idx.push(c.indices[i], c.indices[i + 1], c.indices[i + 2]);
            const b = new BufferGeometry();
            b.setAttribute('position', new BufferAttribute(c.vertices, 3));
            b.setIndex(idx);
            return new Mesh(b, new MeshBasicMaterial({ side: DoubleSide }));
        });
    });
}, 60_000);

/** The heights of what is solid over and under a point, from `y` on. */
const ray = (x: number, y: number, z: number, way: 1 | -1) => new Raycaster(new Vector3(x, y, z), new Vector3(0, way, 0)).intersectObjects(solid)[0]?.point.y;

describe('Köpmantunneln', () => {
    it('has no more holes in a tile\'s ground than its material takes', () => {
        for (const [id, c] of Object.entries(cuts)) expect(c.length, id).toBeLessThanOrEqual(MAX_CUTS);
    });

    it('has a street all the way, where the cars drive, and room for a van over it', () => {
        for (let x = T.ends[0] + 5; x < T.ends[1] - 5; x++) for (const u of [-2.8, 0, 2.8]) {
            const [px, pz] = tunnelPoint(x, u), y = tunnelFloor(x);
            expect(ray(px, y + 1, pz, -1), `${x} ${u}`).toBeCloseTo(y, 1);
            expect((ray(px, y + 0.5, pz, 1) ?? 999) - y, `${x} ${u}`).toBeGreaterThan(3);
        }
    });

    it('has a cycle path beside it, clear for a head', () => {
        for (let x = T.ends[0] + 1; x < T.pathEast - 1; x++) for (const k of [0.15, 0.5, 0.85]) {
            const u = along(T.inner, x) + (along(T.north, x) - along(T.inner, x)) * k, [px, pz] = tunnelPoint(x, u), y = tunnelPath(x);
            expect(ray(px, y + 1, pz, -1), `${x} ${u}`).toBeCloseTo(y, 1);
            expect((ray(px, y + 0.5, pz, 1) ?? 999) - y, `${x} ${u}`).toBeGreaterThan(2.5);
        }
    });

    it('has stairs that go up in steps, and a footbridge', () => {
        for (const { line } of T.stairs) for (let i = 1; i + 1 < line.length; i++) for (let k = 0.05; k < 1; k += 0.1) {
            const [a, b] = [line[i], line[i + 1]], [x, z, h] = [0, 1, 2].map((j) => a[j] + (b[j] - a[j]) * k);
            if (h > line[line.length - 1][2] - 0.05) continue;
            const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
            for (const o of L > 2 && k > 0.2 && k < 0.75 ? [-0.75, 0, 0.75] : [0]) {
                const [px, pz] = [x - ((b[1] - a[1]) / L) * o, z + ((b[0] - a[0]) / L) * o];
                expect(Math.abs(ray(px, h + 3, pz, -1) - h), `${px} ${pz}`).toBeLessThan(0.25);
            }
        }
        const { south: s, north: n, h } = T.bridge;
        for (let k = 0.02; k < 1; k += 0.08) expect(ray(s[0] + (n[0] - s[0]) * k, 143, s[1] + (n[1] - s[1]) * k, -1)).toBeCloseTo(h[0] + (h[1] - h[0]) * k, 1);
    });
});
