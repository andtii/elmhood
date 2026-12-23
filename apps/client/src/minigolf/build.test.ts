import { Color } from 'three';
import { describe, expect, it } from 'vitest';
import { MeshBuilder, type V3 } from '@elmhood/town-kit';
import { HoleFrame, loneFloor } from './build.ts';
import type { Deck, Hole, Zone } from './course.ts';
import { rect } from './holes/shapes.ts';
import { ready } from './sim.ts';

/** How many m² of a 2 × 4 m floor with these zones are drawn in the sand's colour, and in all. */
function drawn(zones: Zone[], more: Partial<Deck> = {}) {
    const h: Hole = { n: 0, name: '', theme: '', par: 3, tee: [0, 0.5], cup: [0, 3.5], line: [[0, 0.5], [0, 3.5]], decks: [{ id: 'a', ring: rect(-1, 0, 1, 4), zones, ...more }] };
    const felt = new Color('#0f0'), other = new Color('#00f'), sand = new Color('#f00'), m = new MeshBuilder(), area = { sand: 0, all: 0 };
    m.tri = (a: V3, b: V3, c: V3, colour) => {
        if (colour === other) return m;
        const s = Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])) / 2;
        area.all += s; if (colour === sand) area.sand += s;
        return m;
    };
    loneFloor(m, ready(h).floors[0]!, new HoleFrame({ n: 0, x: 0, z: 0, yaw: 0, y: 0 }), { felt, felt2: felt, sand, wall: other, top: other, post: other, flag: other, sign: '', accent: '' });
    return area;
}

describe('the floor as it is drawn', () => {
    it('sand has the edge it was given, and its own colour; nothing of the floor is lost or doubled', () => {
        const box = drawn([{ k: 'sand', box: [-0.63, 1.17, 0.41, 2.06] }]), round = drawn([{ k: 'sand', c: [0.1, 2.1, 0.5] }]);
        expect(box.sand).toBeCloseTo(1.04 * 0.89, 6); expect(box.all).toBeCloseTo(8, 6);
        // (a circle cut along 24 straight pieces: thin slivers outside those are sand too)
        expect(round.sand).toBeCloseTo(12 * 0.25 * Math.sin(Math.PI / 12), 2); expect(round.all).toBeCloseTo(8, 6);
        const two = drawn([{ k: 'sand', box: [-1, 1, 1, 2] }, { k: 'boost', box: [-0.5, 2.5, 0.5, 3], ax: 0, ay: 1 }]);
        expect(two.sand).toBeCloseTo(2, 6); expect(two.all).toBeCloseTo(8, 6);
    });
    it('a drain is a hole right through, round as it says, in a funnel and across the edge of its sand; the rest is all there', () => {
        const r = 0.125, open = 12 * r * r * Math.sin(Math.PI / 12), sand: Zone = { k: 'sand', box: [-1, 0, 1, 2] };
        expect(drawn([{ k: 'funnel', c: [0.3, 2, 0.9], h: 0.5 }, sand], { drain: [0.3, 2, r] }).all).toBeCloseTo(8 - open, 6);
        const { sand: half } = drawn([sand], { drain: [0.3, 2, r] });
        expect(half).toBeCloseTo(4 - open / 2, 6);
        // (one on legs has an underside too, and that is open as well)
        const under: V3[][] = [], m = new MeshBuilder(), c = new Color('#0f0');
        m.tri = (a: V3, b: V3, d: V3, _, n) => { if (Array.isArray(n) && n[1] === -1) under.push([a, b, d]); return m; };
        const h: Hole = { n: 0, name: '', theme: '', par: 3, tee: [0, 0.5], cup: [0, 3.5], line: [[0, 0.5], [0, 3.5]], decks: [{ id: 'a', h: 1, legs: true, ring: rect(-1, 0, 1, 4), drain: [0.3, 2, r] }] };
        loneFloor(m, ready(h).floors[0]!, new HoleFrame({ n: 0, x: 0, z: 0, yaw: 0, y: 0 }), { felt: c, felt2: c, wall: c, top: c, post: c, flag: c, sign: '', accent: '' });
        expect(under.reduce((n, [a, b, d]) => n + Math.abs((b![0] - a![0]) * (d![2] - a![2]) - (b![2] - a![2]) * (d![0] - a![0])) / 2, 0)).toBeCloseTo(8 - open, 6);
    });
});
