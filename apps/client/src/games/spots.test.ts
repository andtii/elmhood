import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ARCADE_DOORS, GAME_SPOTS, arcadeTileIds } from './spots.ts';
import { BOARDS } from './boards.ts';

// vitest runs in apps/client: the town is two folders up
const tileGen = (id: string) => JSON.parse(readFileSync(`${process.cwd()}/../../town/tiles/${id}/tile.gen.json`, 'utf8'));

describe('the places where games are played', () => {
    it('every board but bangolf has its entrance, and every place has a name and a sign', () => {
        for (const b of BOARDS) if (b.kind !== 'minigolf') expect(GAME_SPOTS.some((s) => s.board === b.id), b.id).toBe(true);
        for (const s of GAME_SPOTS) {
            expect(s.name.length).toBeGreaterThan(2);
            expect(s.icon.length).toBeGreaterThan(0);
            expect(Number.isFinite(s.x) && Number.isFinite(s.z)).toBe(true);
        }
        expect(new Set(GAME_SPOTS.map((s) => s.id)).size).toBe(GAME_SPOTS.length);
    });

    it('the arcade doors are where their tiles put them', async () => {
        expect(ARCADE_DOORS.map((a) => a.tile).toSorted()).toEqual(arcadeTileIds().toSorted());
        for (const a of ARCADE_DOORS) {
            const { arcade } = await import(`../../../../town/tiles/${a.tile}/arcade.ts`);
            const real = arcade(tileGen(a.tile));
            expect(real, a.id).toBeTruthy();
            const d = Math.hypot(real.door.x - a.x, real.door.z - a.z);
            expect(d, `${a.id}: the door is at ${real.door.x.toFixed(1)}, ${real.door.z.toFixed(1)}, yaw ${real.door.yaw.toFixed(3)}`).toBeLessThan(1);
        }
    });
});
