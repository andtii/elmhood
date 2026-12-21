import { expect, it } from 'vitest';
import { NEARBY_M, NEARBY_MOST, NEARBY_S } from '@elmhood/protocol';
import { noteNear, recentNear } from './nearby.ts';

it('remembers who stood near for five minutes, the latest first', () => {
    const seen = new Map<string, number>();
    noteNear(seen, [{ pid: 'p_a', x: 10, z: 0 }, { pid: 'p_far', x: NEARBY_M + 1, z: 0 }, { pid: '', x: 0, z: 0 }], 0, 0, 0);
    expect(recentNear(seen, 0)).toEqual(['p_a']);
    noteNear(seen, [{ pid: 'p_b', x: 0, z: 3 }], 0, 0, 60_000);
    expect(recentNear(seen, 60_000)).toEqual(['p_b', 'p_a']);
    // Ann last seen at 0: gone after five minutes, Bo still there
    noteNear(seen, [], 0, 0, NEARBY_S * 1000 + 1);
    expect(recentNear(seen, NEARBY_S * 1000 + 1)).toEqual(['p_b']);
    expect(seen.has('p_a')).toBe(false);
});

it('gives at most NEARBY_MOST', () => {
    const seen = new Map<string, number>();
    noteNear(seen, Array.from({ length: NEARBY_MOST + 5 }, (_, i) => ({ pid: `p_${i}`, x: 1, z: 1 })), 0, 0, 5);
    expect(recentNear(seen, 5)).toHaveLength(NEARBY_MOST);
});
