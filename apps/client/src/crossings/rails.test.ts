import { expect, it } from 'vitest';
import crossings from '../../../../town/crossings.json';
import type { Crossing } from '@elmhood/protocol';
import { line, rail } from '../world/rail/railData.ts';
import { TRACK, lying } from '../world/ground/plough.ts';
import { SURF } from '../world/ground/surf.ts';
import { railsIn } from './model.ts';

it('the rails in the street are laid in short pieces, and no point of the street is asked for twice', () => {
    const c = (crossings.crossings as unknown as Crossing[]).find((q) => !q.area && railsUnder(q))!, asked = new Map<string, number>();
    let most = 0, since = 0;
    const steps = railsIn(c, rail.edges.map((e) => line(e.pts)), (x, z) => {
        const k = `${x.toFixed(3)},${z.toFixed(3)}`;
        asked.set(k, (asked.get(k) ?? 0) + 1); since++;
        return 140;
    }, () => 140, []);
    let s = steps.next();
    for (; !s.done; s = steps.next()) { most = Math.max(most, since); since = 0; }
    expect(s.value.getAttribute('position').count).toBeGreaterThan(1000);
    // as the street's material draws it, with no more snow on it than in the wheels' tracks
    const { position, surf, tuv } = s.value.attributes;
    expect([surf!.count, tuv!.count]).toEqual([position!.count, position!.count]);
    expect([surf!.getX(0), surf!.getZ(0)]).toEqual([SURF.plain, Math.fround(lying(TRACK))]);
    expect(asked.size).toBeGreaterThan(500);
    expect(Math.max(...asked.values())).toBe(1);
    // a ray each: some hundredths of a ms
    expect(most).toBeLessThan(120);
});
const railsUnder = (c: Crossing) => rail.edges.some((e) => e.pts.some(([x, , z]) => Math.hypot(x - c.x, z - c.z) < 60));
