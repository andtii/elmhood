import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import type { GenTile } from '@elmhood/town-kit';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';
import { distToLine } from '../nature/clearings.ts';
import { nearestOnSeg } from '../../../../../packages/protocol/src/segment.ts';
import { nearestTrack, type RailData } from './railData.ts';
import { MESSENGER_H, catenaryParts, getCatenary } from './catenary.ts';
import { mastFoot } from './trackMesh.ts';

const json = <T>(f: string) => JSON.parse(readFileSync(f, 'utf8')) as T;
const platforms = readdirSync('../../town/tiles').filter((d) => existsSync(`../../town/tiles/${d}/tile.gen.json`)).flatMap((d) => json<GenTile>(`../../town/tiles/${d}/tile.gen.json`).areas.filter((a) => a.kind === 'platform'));

describe('the masts of the contact wires', () => {
    for (const [name, file, many] of [['Älmhult', '../../town/rail.gen.json', 14], ['Diö', '../../town/areas/dio/rail.gen.json', 0], ['the line, all its stations', '../../town/line.gen.json', 14]] as const) it(`${name}: none by a platform's edge, where one gets on and waits`, () => {
        const data = json<RailData>(file), on = getCatenary(data).masts.filter((m) => platforms.some((a) => inRing(a.ring, m.x, m.z)));
        // (in Älmhult the tracks lie too close for one between them)
        expect(on.length).toBeLessThanOrEqual(many);
        for (const m of on) {
            const where = `${m.x.toFixed(1)}, ${m.z.toFixed(1)}`;
            const near = data.edges.map((e) => distToLine([m.x, m.z], e.pts.map(([x, , z]): [number, number] => [x, z]))).sort((p, q) => p - q);
            // behind the strip one waits behind, whichever track it is
            expect(near[0], `${where}: from the nearest track`).toBeGreaterThan(3.9);
        }
    });
});

it('a mast\'s foundation shows over the ground, and on a platform just over its asphalt', () => {
    const R = 142.4, top = (foot: number) => foot + 0.065 * (R + MESSENGER_H + 0.55 - foot);
    expect(top(mastFoot({ R }, 142.1, null)) - 142.1).toBeGreaterThan(0.1);
    expect(top(mastFoot({ R }, 142.1, 142.9)) - 142.9).toBeCloseTo(0.03, 5);
    // (a platform lower than the ground there hides nothing)
    expect(mastFoot({ R }, 142.1, 142)).toBe(mastFoot({ R }, 142.1, null));
});

it('the overhead line laid out in short pieces is the same as at once', () => {
    const file = '../../town/line.gen.json', a = json<RailData>(file), b = json<RailData>(file);
    let parts = 0;
    for (const p = catenaryParts(a); !p.next().done;) parts++;
    expect(parts).toBeGreaterThan(10);
    expect(getCatenary(a)).toEqual(getCatenary(b));
});

it('the nearest track is the same as when every piece of every track is looked at', () => {
    const data = json<RailData>('../../town/rail.gen.json'), miss: string[] = [];
    for (let i = 0; i < 4000; i++) {
        const e = data.edges[i % data.edges.length]!, p = e.pts[(i * 7) % e.pts.length]!, x = p[0] + ((i * 37) % 81) - 40, z = p[2] + ((i * 53) % 81) - 40, max = 0.5 + ((i * 13) % 60);
        let d = Infinity;
        for (const q of data.edges) for (let k = 0; k + 1 < q.pts.length; k++) d = Math.min(d, nearestOnSeg(x, z, [q.pts[k]![0], q.pts[k]![2]], [q.pts[k + 1]![0], q.pts[k + 1]![2]]).d);
        const n = nearestTrack(x, z, max, undefined, data);
        if (n ? Math.abs(n.d - d) > 1e-6 : d <= max) miss.push(`${x}, ${z} within ${max}: ${n?.d} for ${d}`);
    }
    expect(miss).toEqual([]);
});
