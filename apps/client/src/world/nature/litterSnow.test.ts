// Snow hides the fallen leaves, also while nobody moves, and they are there again when it has gone.
import { expect, it } from 'vitest';
import type { GenTile } from '@elmhood/town-kit';
import { environment } from '../../sky/environment.ts';
import { seasonLook } from '../../sky/materials.ts';
import { fitSeen } from '../asSeen.ts';
import { buildLitter } from './litter.ts';
import type { TreeInst } from './placement.ts';

it('snow hides the fallen leaves, also while the camera stands still', () => {
    seasonLook.value.set(0, 1, 0, 0.6);
    const bounds = { minX: 0, maxX: 250, minZ: 0, maxZ: 250 }, n = 51, t = { bounds, terrain: [{ step: 5, n, origin: [0, 0], heights: Array(n * n).fill(7) }] } as unknown as GenTile;
    const tree: TreeInst = { sp: 'linden', x: 100, y: 7, z: 100, yaw: 0, s: 1, sy: 1, hsl: [0, 0, 0] };
    let shown = -1;
    const away = buildLitter(t, [tree], () => ({ set: (_m, _c, _o, from, to) => { shown = to - from; } }))!;
    const look = (snow: number) => { (environment as { snowCover: number }).snowCover = snow; fitSeen({ x: 104, z: 100 }, true); return shown; };
    const some = look(0);
    expect(some).toBeGreaterThan(3);
    expect(look(0.9)).toBe(0);
    expect(look(0)).toBe(some);
    away();
});
