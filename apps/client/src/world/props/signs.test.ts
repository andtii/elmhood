// The railway's cross among a tile's street signs is the one at every other level crossing.
import { Box3, Vector3, type BufferAttribute, type Mesh } from 'three';
import { expect, it, vi } from 'vitest';
import type { GenTile } from '@elmhood/town-kit';
import { post, POST_TOP } from '../../crossings/post.ts';
import { buildSigns, busStopPole } from './signs.ts';
import { FRONTS, SIZE, outline, shapeOf } from './signFaces.ts';

// (its textures are painted on canvases at import)
vi.mock('../nature/materials.ts', () => ({ propMaterial: () => null }));

const tile = { props: [], terrain: [{ step: 250, n: 2, origin: [0, 0], heights: [100, 100, 100, 100] }] } as unknown as GenTile;

it('a cross on foot over the railway: the level crossings\' own post, no plate', () => {
    const one = buildSigns(tile, [{ p: [20, 30], a: 0.5, s: ['railway'] }])!;
    expect(one.objects.map((o) => o.name)).toEqual(['sign-poles']);
    const geo = (one.objects[0] as unknown as { geometry: { getAttribute(n: string): { count: number } } }).geometry;
    expect(geo.getAttribute('position').count).toBe(post(false, 1).count);
    expect(one.posts).toEqual([{ x: 20, y: 100, z: 30, h: POST_TOP }]);
    one.dispose();
});

it('every sign is a plate cut to its shape, with an edge and a back of metal, on its pole', () => {
    for (const k of FRONTS) {
        const one = buildSigns(tile, [{ p: [20, 30], a: 0, s: [k] }])!, [poles, plates] = one.objects as unknown as Mesh[];
        expect(one.objects.map((o) => o.name)).toEqual(['sign-poles', 'signs']);
        const o = outline(shapeOf(k)), [w, h] = SIZE[shapeOf(k)], box = new Box3().setFromBufferAttribute(plates!.geometry.getAttribute('position') as BufferAttribute), size = box.getSize(new Vector3());
        expect([size.x, size.y, size.z].map((v) => Math.round(v * 100)), k).toEqual([w, h, 0]);
        // cut to the same outline: its front as big as its back, both turned outwards
        let front = 0, back = 0, wrong = 0;
        for (const m of [plates!, poles!]) {
            const p = m.geometry.getAttribute('position'), n = m.geometry.getAttribute('normal'), i = m.geometry.index!, [a, b, c, q] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
            for (let t = 0; t < i.count; t += 3) {
                a.fromBufferAttribute(p, i.getX(t)); b.fromBufferAttribute(p, i.getX(t + 1)); c.fromBufferAttribute(p, i.getX(t + 2)); q.fromBufferAttribute(n, i.getX(t));
                const area = b.sub(a).cross(c.sub(a)).multiplyScalar(0.5);
                if (area.dot(q) < -1e-9) wrong++;
                if (m === plates) front += area.z; else if (q.z < -0.99 && a.y > box.min.y - 1e-6 && Math.abs(a.z - 30.044) < 0.002) back -= area.z;
            }
        }
        const real = o.reduce((s, [x, y], i) => s + (x * o[(i + 1) % o.length]![1] - y * o[(i + 1) % o.length]![0]) / 2, 0) / 1e4;
        expect(wrong, k).toBe(0);
        expect(front, k).toBeCloseTo(real, 4);
        expect(back, k).toBeCloseTo(real, 4);
        one.dispose();
    }
});
it('signs on one pole don\'t meet, and nobody walks into one', () => {
    const one = buildSigns(tile, [{ p: [0, 0], a: 1, s: ['yield', 'roundabout'] }])!;
    const y = (one.objects[1] as Mesh).geometry.getAttribute('position'), all = Array.from({ length: y.count }, (_, i) => y.getY(i) - 100);
    expect(Math.min(...all)).toBeCloseTo(2);
    expect(Math.max(...all)).toBeCloseTo(3.43);
    one.dispose();
});
it('the bus stop\'s own pole is the map\'s, however often it is asked for', () => {
    const count = () => (buildSigns(tile, [{ p: [0, 0], a: 0, s: ['bus_stop'] }])!.objects[0] as Mesh).geometry.index!.count, was = count();
    expect(busStopPole()[0][0].index!.count).toBe(was);
    expect(busStopPole()[0][0].index!.count).toBe(was);
    expect(count()).toBe(was);
});
it('a bus stop\'s pole has its timetable where one reads it, clear of the plate with its name', () => {
    const [poles] = buildSigns(tile, [{ p: [0, 0], a: 0, s: ['bus_stop'] }])!.objects as unknown as Mesh[], [bare] = buildSigns(tile, [{ p: [0, 0], a: 0, s: ['yield'] }])!.objects as unknown as Mesh[];
    const paper = (m: Mesh) => { const p = m.geometry.getAttribute('position'), n = m.geometry.getAttribute('normal'); return Array.from({ length: p.count }, (_, i) => i).filter((i) => n.getZ(i) > 0.99 && p.getZ(i) > 0.075 && p.getY(i) < 101.7).map((i) => p.getY(i) - 100); };
    const at = paper(poles!);
    expect(at.length).toBeGreaterThan(20); expect(Math.min(...at)).toBeGreaterThan(1); expect(Math.max(...at)).toBeLessThan(1.64);
    expect(paper(bare!)).toEqual([]);
});
