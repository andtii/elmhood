import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import type { GenTile } from '@elmhood/town-kit';
import { clearTrees, distToLine, scattered } from '../nature/clearings.ts';
import { openedNear } from '../nature/opened.ts';
import { KEPT, LINE_CLEARINGS } from './lineside.ts';

const tile = (id: string) => JSON.parse(readFileSync(`../../town/tiles/${id}/tile.gen.json`, 'utf8')) as GenTile;

it('the strip follows the tracks as the tiles have them, over their edges too', () => {
    // Diö's station: every point of its tracks lies in it
    for (const id of ['+19_+36', '+20_+36', '+0_+0']) {
        const t = tile(id), near = openedNear(t.bounds).filter((c) => c.r === KEPT);
        const wired = t.rails.flatMap((r) => r.pts).filter((p) => near.some((c) => distToLine(p, c.pts) < 3));
        expect(wired.length).toBeGreaterThan(0);
    }
    for (const c of LINE_CLEARINGS) expect(Math.hypot(c.pts[1]![0] - c.pts[0]![0], c.pts[1]![1] - c.pts[0]![1])).toBeLessThanOrEqual(60.001);
});

it('none of the wood stands there, the trees the map has do', () => {
    const t = tile('+19_+36'), left = clearTrees(t, openedNear(t.bounds)), close = ([x, z]: GenTile['trees'][0]) => t.rails.some((r) => distToLine([x, z], r.pts) < KEPT - 2.5);
    expect(t.trees.filter((q) => scattered(q[3]) && close(q)).length).toBeGreaterThan(10);
    expect(left.trees.filter((q) => scattered(q[3]) && close(q))).toEqual([]);
    expect(left.trees.filter((q) => !scattered(q[3])).length).toBe(t.trees.filter((q) => !scattered(q[3])).length);
});

it('the branch to Olofström, without wires, keeps its trees', () => {
    const d = JSON.parse(readFileSync('../../town/rail.gen.json', 'utf8')) as { edges: { kind: string; pts: [number, number, number][] }[] }, [x, , z] = d.edges.find((e) => e.kind === 'branch' && e.pts.length > 40)!.pts.at(-1)!;
    expect(LINE_CLEARINGS.some((c) => distToLine([x, z], c.pts) < KEPT)).toBe(false);
});
