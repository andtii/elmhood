import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GenTile } from '@elmhood/town-kit';
import { buildGraph } from './graph.ts';
import { SLOT, makeVillagers, stockholmHour, villagerPose, type VillagerPose } from './plan.ts';

const tile = JSON.parse(readFileSync(resolve(process.cwd(), '../../town/tiles/+0_+0/tile.gen.json'), 'utf8')) as GenTile;
const g = buildGraph(tile);
const vs = makeVillagers(tile.id, g);
const pose = (): VillagerPose => ({ x: 0, z: 0, yaw: 0, speed: 0, doing: 'stand', visible: false, dx: 0, dz: 0, dyaw: 0 });
// a Tuesday in December, Swedish time (UTC+1)
const at = (h: number) => Date.UTC(2026, 11, 8, h - 1, 0, 0);

describe('villagers', () => {
    it('are 8 to 12, with names and looks, the same on every client', () => {
        expect(vs.length).toBeGreaterThanOrEqual(8);
        expect(vs.length).toBeLessThanOrEqual(12);
        const again = makeVillagers(tile.id, buildGraph(tile));
        expect(again.map((v) => v.look)).toEqual(vs.map((v) => v.look));
        expect(vs.some((v) => v.child)).toBe(true);
        expect(vs.some((v) => v.dog)).toBe(true);
    });

    it('reads the Swedish clock', () => {
        expect(stockholmHour(Date.UTC(2026, 11, 8, 7, 30))).toBeCloseTo(8.5);
        expect(stockholmHour(Date.UTC(2026, 6, 8, 7, 30))).toBeCloseTo(9.5); // summer time
    });

    it('move smoothly, never jumping, at walking pace', () => {
        for (const v of vs) {
            const a = pose(), b = pose();
            for (let t = at(6); t < at(24); t += 7000) {
                villagerPose(g, v, t, a);
                villagerPose(g, v, t + 500, b);
                if (a.visible && b.visible) expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThan(2.5);
            }
        }
    });

    it('fill the town in the day and thin out at night', () => {
        const count = (h: number) => { let n = 0; for (let m = 0; m < 60; m += 5) for (const v of vs) if (villagerPose(g, v, at(h) + m * 60000, pose()).visible) n++; return n / 12; };
        const day = count(12), night = count(3), evening = count(22);
        expect(day).toBeGreaterThanOrEqual(3);
        expect(night).toBe(0);
        expect(evening).toBeGreaterThan(0);
        expect(evening).toBeLessThan(day);
    });

    it('someone waits on the platform for the last train', () => {
        const p = pose();
        let waiting = false;
        for (let t = at(21.5); t < at(23.5) && !waiting; t += 10000) for (const v of vs) if (villagerPose(g, v, t, p).doing === 'wait') waiting = true;
        expect(waiting).toBe(true);
    });

    it('slots are long enough to walk anywhere', () => {
        expect(SLOT).toBeGreaterThanOrEqual(120);
    });
});
