// The kit's plain boxes, the points along a line, and taking a collider away.
import { expect, test } from 'vitest';
import { Color, Vector3 } from 'three';
import { MeshBuilder, openBox, plainBox, standingBox } from '@elmhood/town-kit';
import { alongLine } from './alongLine.ts';
import { dropCollider } from '../physics/dropCollider.ts';

const RED = new Color('#f00'), BLUE = new Color('#00f');
/** Each triangle's middle and the way it faces. */
function faces(m: MeshBuilder) {
    const out: { at: Vector3; n: Vector3 }[] = [];
    for (let i = 0; i < m.pos.length; i += 9) {
        const [a, b, c] = [0, 3, 6].map((k) => new Vector3(m.pos[i + k], m.pos[i + k + 1], m.pos[i + k + 2]));
        const n = b!.clone().sub(a!).cross(c!.clone().sub(a!)).normalize();
        out.push({ at: a!.clone().add(b!).add(c!).divideScalar(3), n });
    }
    return out;
}

test('a box has its faces outward, its underside only when asked for, and a top of its own colour', () => {
    const m = new MeshBuilder(), open = new MeshBuilder(), mid = new Vector3(2, 1, 5);
    plainBox(m, 1, 3, 0, 2, 4, 6, RED, { top: BLUE });
    openBox(open, 1, 3, 0, 2, 4, 6, RED);
    expect([m.triangles, open.triangles]).toEqual([12, 10]);
    for (const f of faces(m)) expect(f.at.sub(mid).dot(f.n)).toBeCloseTo(1);
    expect(faces(open).some((f) => f.n.y < -0.5)).toBe(false);
    expect(faces(m).map((f, i) => [f.n.y > 0.5, m.col[i * 9 + 2] === 1]).every(([top, blue]) => top === blue)).toBe(true);
});

test('a standing box reaches its half-widths along and across the way it is turned', () => {
    const m = new MeshBuilder(), ux = 0.6, uz = 0.8, mid = new Vector3(10, 1, 20);
    standingBox(m, 10, 20, 0, 2, 3, 0.5, ux, uz, RED);
    expect(m.triangles).toBe(10);
    let along = 0, across = 0;
    for (let i = 0; i < m.pos.length; i += 3) {
        const x = m.pos[i]! - 10, z = m.pos[i + 2]! - 20;
        along = Math.max(along, x * ux + z * uz); across = Math.max(across, -x * uz + z * ux);
    }
    expect(along).toBeCloseTo(3); expect(across).toBeCloseTo(0.5);
    for (const f of faces(m)) expect(f.at.sub(mid).dot(f.n)).toBeGreaterThan(0.4);
});

test('points along a line keep their distance round a corner', () => {
    const p = alongLine([0, 0, 10, 0, 10, 10], 4, 2);
    expect(p.map((s) => [s.x, s.z, s.along])).toEqual([[2, 0, 2], [6, 0, 6], [10, 0, 10], [10, 4, 14], [10, 8, 18]]);
    expect([p[0]!.ux, p[4]!.uz]).toEqual([1, 1]);
});

test('a collider is removed once, and one that was never made not at all', () => {
    const live = new Set([4]), gone: number[] = [];
    const world = { getCollider: (h: number) => (live.has(h) ? h : null), removeCollider: (h: number) => { live.delete(h); gone.push(h); } } as never;
    for (const h of [4, 4, -1]) dropCollider(world, h);
    dropCollider(null, 4);
    expect(gone).toEqual([4]);
});
