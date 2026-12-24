// Tall grass stands on the fields and nowhere else: not on a lawn, a road, a track, a pitch, by a house or in a clearing.
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { homesIn, openShare, tallAt } from '@elmhood/town-kit';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';
import { lineDist } from '../../../../../packages/protocol/src/segment.ts';
import { loadedTile } from '../../../../../tools/scripts/loadedTiles.ts';
import { groundColourAt, meadowOf } from '../light/tileColour.ts';
import { noGrass } from './noGrass.ts';
import { MEADOW_CELL, MEADOW_N, kindOf, meadowMask, type MeadowMask } from './meadowPlan.ts';

const ROOT = resolve(process.cwd(), '../..');
const cells = (mask: MeadowMask | null, x0: number, z0: number) => (mask ? [...mask].flatMap((v, k) => (v ? [[x0 + ((k % MEADOW_N) + 0.5) * MEADOW_CELL, z0 + (Math.floor(k / MEADOW_N) + 0.5) * MEADOW_CELL] as const] : [])) : []);

describe('the mask', () => {
    it('is a field but for what crosses it', () => {
        const mask = meadowMask(0, 0, (x) => (x < 125 ? 'grass' : null), [{ pts: [[0, 60], [250, 60]], off: 5 }], [[50, 150, 12]])!, at = cells(mask, 0, 0);
        expect(at.every(([x]) => x < 125)).toBe(true);
        expect(at.every(([, z]) => Math.abs(z - 60) >= 5)).toBe(true);
        expect(at.every(([x, z]) => Math.hypot(x - 50, z - 150) >= 12)).toBe(true);
        expect(at.length).toBeGreaterThan(MEADOW_N * MEADOW_N * 0.4);
        expect(kindOf(mask, 0)).toBe('grass');
        expect(meadowMask(0, 0, () => null, [])).toBe(null);
        expect(meadowMask(0, 0, () => 'forest', [])).toBe(null);
    });
});

describe('a tile', () => {
    // a village's edge with fields and roads, the middle of Älmhult, and the disc golf course
    it.each(['-26_+42', '+0_+0', '+2_-3'])('%s has it off its roads, tracks, houses and lawns', (id) => {
        const t = loadedTile(ROOT, id)!.t, homes = t.homes ?? homesIn(t.buildings), at = cells(meadowOf(t, [{ pts: [[t.bounds.minX + 60, t.bounds.minZ + 60]], r: 25 }]), t.bounds.minX, t.bounds.minZ);
        const wrong = at.filter(([x, z]) => openShare(x, z, homes) <= 0.9 || Math.hypot(x - t.bounds.minX - 60, z - t.bounds.minZ - 60) < 26
            || t.roads.some((r) => lineDist(r.pts, x, z) < r.width / 2 + 1.7) || t.rails.some((r) => lineDist(r.pts, x, z) < 4)
            || t.areas.some((a) => (a.mown || a.kind === 'pitch' || a.kind === 'parking') && inRing(a.ring, x, z)));
        expect(wrong).toEqual([]);
        expect(at.every(([x, z]) => groundColourAt(t, x, z).length === 3)).toBe(true);
    });
});

it('no grass stands high in a crop, and the strips between the fields do', () => {
    const at = Array.from({ length: 4000 }, (_, k) => tallAt('farmland', (k % 80) * 7.3 - 9000, Math.floor(k / 80) * 7.3 - 5000));
    expect(at.filter((h) => h === 0).length).toBeGreaterThan(800);
    expect(at.filter((h) => h === 0.9).length).toBeGreaterThan(100);
    expect(Math.max(...at)).toBeLessThanOrEqual(1);
});

it('stands clear of what was laid on the ground while the game runs, until it is gone', () => {
    const was = noGrass.version;
    noGrass.put('strip', { pts: [[0, 0], [0, 10]], off: 1.25 });
    expect([noGrass.at(3, 5, 2), noGrass.at(3.5, 5, 2), noGrass.at(0, 14, 2)]).toEqual([true, false, false]);
    noGrass.drop('strip');
    expect(noGrass.at(0, 5, 2)).toBe(false); expect(noGrass.version).toBe(was + 2);
    // nor in a room one can walk into, and right beside it
    noGrass.room([[50, 50], [60, 50], [60, 58], [50, 58]]);
    expect([noGrass.inRoom(55, 54, 0.5), noGrass.inRoom(60.4, 54, 0.5), noGrass.inRoom(62, 54, 0.5)]).toEqual([true, true, false]);
    expect(noGrass.version).toBe(was + 3);
});
