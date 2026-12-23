import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import type { GenTile } from '@elmhood/town-kit';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';
import { distToLine } from '../nature/clearings.ts';
import type { RailData } from './railData.ts';
import { getCatenary } from './catenary.ts';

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
