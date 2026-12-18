import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ARCADE_DOORS, GAME_SPOTS, TABLE_DOORS, arcadeTileIds, entranceAt, gameSpots, outdoorTable } from './spots.ts';
import type { Board } from '@elmhood/protocol';
import { inHall, wayOut } from '../hall/geom.ts';
import { tableIn } from '../hall/tables.ts';
import { tableGoal } from './hub.ts';
import { toTable } from '../pool/frame.ts';
import { POOL_HL, POOL_HW } from '@elmhood/protocol';
import { BOARDS } from './boards.ts';

// vitest runs in apps/client: the town is two folders up
const tileGen = (id: string) => JSON.parse(readFileSync(`${process.cwd()}/../../town/tiles/${id}/tile.gen.json`, 'utf8'));

describe('the places where games are played', () => {
    it('every board but bangolf has its entrance, and every place has a name and a sign', () => {
        for (const b of BOARDS) if (b.kind !== 'minigolf') expect(GAME_SPOTS.some((s) => s.board === b.id) || TABLE_DOORS.some((d) => d.boards.includes(b.id)), b.id).toBe(true);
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

    // a pub's tables are inside: the map's "Ta mig dit" must go to its street door, not beside the table
    const table = (id: string, x: number, z: number, kind: Board['kind'] = 'pool'): Board =>
        ({ id, kind, name: id, x, z, table: { x, y: 140, z, yaw: 0, length: 2.5, width: 1.4 } });
    it('a pub is one place, at its street door, with the spot before it', () => {
        const got = gameSpots([table('two-guys-pool', 290, -300), table('two-guys-shuffleboard', 292, -302, 'shuffleboard'), table('blackbird-pool', 257.35, -310.76)]);
        const pubs = got.filter((s) => s.id.startsWith('pub-'));
        expect(pubs.map((s) => s.id).toSorted()).toEqual(['pub-blackbird', 'pub-two-guys']);
        expect(got.some((s) => s.board === 'blackbird-pool' || s.board === 'two-guys-pool')).toBe(false);
        const bb = pubs.find((s) => s.id === 'pub-blackbird')!;
        expect([bb.x, bb.z, bb.out]).toEqual([264.17, -313.27, { x: 266.31, z: -312.44, yaw: 1.202 }]);
        // the spot is before the door, facing it
        expect(-Math.sin(bb.out!.yaw) * (bb.x - bb.out!.x) - Math.cos(bb.out!.yaw) * (bb.z - bb.out!.z)).toBeGreaterThan(1.5);
    });
    it('every board with a table has its pub\'s door, and the door is where its tile\'s hall says', async () => {
        for (const b of BOARDS) if (b.table && !outdoorTable(b)) expect(TABLE_DOORS.some((d) => d.boards.includes(b.id)), `${b.id} has a table: give its pub's door in TABLE_DOORS`).toBe(true);
        for (const d of TABLE_DOORS) {
            const boards = BOARDS.filter((b) => d.boards.includes(b.id));
            if (!boards.length) continue;   // its tile isn't in the town yet
            const { halls } = await import(`../../../../town/tiles/${d.tile}/halls.ts`);
            const all = halls(tileGen(d.tile));
            for (const b of boards) {
                const t = tableIn(b, all);
                if (t.hall) expect(all.some((q: { id: string }) => q.id === t.hall), `${b.id}: ${d.tile} has no hall ${t.hall}`).toBe(true);
                const h = all.find((q: Parameters<typeof inHall>[0]) => inHall(q, t.x, t.y + 0.5, t.z) && (!t.hall || (q as { id?: string }).id === t.hall));
                expect(h, `${b.id}: no hall of ${d.tile} has its table`).toBeTruthy();
                // "Spela" in its lobby puts one on the hall's floor behind the table's head, within its reach
                const g = tableGoal(() => t);
                expect(inHall(h, g.x, g.y!() + 0.5, g.z), `${b.id}: the spot to play from, ${g.x.toFixed(2)}, ${g.z.toFixed(2)}, is outside its hall`).toBe(true);
                // a bowling lane's: at the hall's ball rack, which one goes to first
                if (b.kind === 'bowling' && t.rack) expect(Math.hypot(g.x - t.rack.x, g.z - t.rack.z), `${b.id}: the spot by its rack`).toBeLessThan(1.5);
                else {
                    const [tx, ty] = toTable(t, g.x, g.z);
                    const edge = b.kind === 'pool' ? Math.max(Math.abs(tx) - POOL_HW - 0.2, Math.abs(ty) - POOL_HL - 0.2) : Math.max(Math.abs(tx) - 0.4, Math.abs(ty) - t.length / 2);
                    expect(edge, `${b.id}: the spot to play from is out of reach`).toBeLessThan(b.kind === 'pool' ? 1.6 : 1.8);
                }
                const o = wayOut(h)!;
                expect(Math.hypot(o.x - d.out.x, o.z - d.out.z), `${d.id}: its hall's way out is ${o.x.toFixed(2)}, ${o.z.toFixed(2)}, yaw ${o.yaw.toFixed(3)}`).toBeLessThan(1);
                expect(Math.abs(o.yaw - d.out.yaw)).toBeLessThan(0.1);
            }
        }
    });
    it('no entrance stands at a table inside a pub or a cellar: the pub\'s is on the street before its door', () => {
        const boards = [table('two-guys-pool', 290, -300), table('two-guys-shuffleboard', 292, -302, 'shuffleboard'), table('blackbird-pool', 257.35, -310.76), ...BOARDS];
        const spots = gameSpots(boards);
        for (const b of boards) {
            if (!b.table) continue;
            for (const s of spots) expect(Math.hypot(entranceAt(s).x - b.table.x, entranceAt(s).z - b.table.z), `${s.id} by ${b.id}'s table`).toBeGreaterThan(3);
        }
        // (a door whose tables' tile hasn't come to main yet has no mark yet)
        for (const d of TABLE_DOORS.filter((d) => boards.some((b) => d.boards.includes(b.id)))) {
            const s = spots.find((q) => q.id === `pub-${d.id}`)!;
            expect(entranceAt(s)).toEqual(d.out);
        }
    });
});
