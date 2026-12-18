// @vitest-environment happy-dom
// "Spela" at a pub's table from the other end of the kommun: pressed before the pub's tile is here, so
// the height written in games.json is all there is, and it can be metres off. The jump must land on the
// floor the hall has once its tile has come, and only when the house is solid.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import RAPIER from '@dimforge/rapier3d-compat';
import type { Board, GameInfo } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';

const sent = vi.hoisted(() => [] as unknown[][]);
vi.mock('../net/net.ts', async (real) => ({ ...(await real<object>()), sendGame: (...a: unknown[]) => { sent.push(a); } }));

import { me, travel } from '../state.ts';
import { tileData } from '../world/tileIndex.ts';
import { tileId } from '@elmhood/protocol';
import { sampleGrid } from '../world/terrain.ts';
import { PlayerBody } from '../physics/playerBody.ts';
import { hallsOf, loadedHalls } from '../hall/found.ts';
import { inHall } from '../hall/geom.ts';
import { landJump, ROOM_WAIT } from '../player/landJump.ts';
import { BOARDS } from './boards.ts';
import { carryOut, joinGroup, pressGame } from './flow.ts';
import { hub, SETTLE_MS } from './hub.ts';
import { outdoorTable } from './spots.ts';

const DIO = { x: 4890, y: 148, z: -9090 };
const load = (id: string) => JSON.parse(readFileSync(`${resolve(process.cwd(), '../../town/tiles')}/${id}/tile.gen.json`, 'utf8')) as GenTile;
/** Each table's pub: the tile that has its hall (Blackbird's table stands over the border, in the next one) and its house. */
const PUBS: Record<string, [tile: string, building: string]> = { 'blackbird-pool': ['+0_+1', 'w555555387'], 'two-guys-pool': ['+1_+1', 'w552878075'], 'two-guys-shuffleboard': ['+1_+1', 'w552878075'], 'haganas-basket': ['+4_+0', 'w260626004'] };
const colliders = import.meta.glob<(g: unknown) => { vertices: Float32Array; indices: Uint32Array }>('../../../../town/tiles/*/buildings/*/building.tsx', { import: 'collider' });

describe('"Spela" at a pub\'s table, pressed from Diö', () => {
    beforeAll(() => RAPIER.init());
    let now = 0;
    beforeEach(() => {
        now = 1000; sent.length = 0;
        vi.spyOn(performance, 'now').mockImplementation(() => now);
        tileData.clear(); travel.target = null; travel.lastJump = -1e9; hub.pending = null; hub.note = '';
        me.position.set(DIO.x, DIO.y, DIO.z);
    });
    afterAll(() => { vi.restoreAllMocks(); tileData.clear(); });

    // a bowling lane's table is left out: its jump goes to the hall's ball rack (spots.test.ts checks that), and its hall
    // is drawn and made solid by its tile's tile.tsx, with no house of its own
    const boards = BOARDS.filter((b) => b.table && !outdoorTable(b) && !b.table.rack);
    // (a table whose tile hasn't come to main yet may be listed ahead of it)
    it('every pub\'s table is tried', () => { for (const b of boards) expect(PUBS[b.id], `${b.id}: add its tile and house to PUBS`).toBeTruthy(); });

    const group = (b: Board): GameInfo => ({ id: 7, kind: b.kind, board: b.id, host: 2, hostName: 'Anna', phase: 'lobby', players: [2], seeker: -1, found: [], left: 0, winner: '', ready: [], hole: -1, seats: 1, away: [] });
    const ways: [string, (b: Board) => void][] = [
        ['Spela ensam nu', (b) => pressGame(b.kind, 'solo', b)],
        ['Ny runda', (b) => pressGame(b.kind, 'host', b)],
        ['Hoppa in, a friend\'s invitation', (b) => joinGroup(group(b))],
    ];
    for (const b of boards) for (const [what, press] of ways) it(`${b.id}: ${what}`, async () => {
        const [id, house] = PUBS[b.id]!, tile = load(id), under = load(tileId(Math.floor(b.x / 250), Math.floor(-b.z / 250))), hall = hallsOf(tile).find((h) => h.id === b.table!.hall)!;
        const written = b.table!.y;
        b.table!.y = hall.floorY + 3;                                   // whatever the file says now: 3 m wrong
        const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
        try {
            const body = new PlayerBody(RAPIER, world);
            const ground = (x: number, z: number) => sampleGrid(under.terrain[0], x, z);
            const land = () => landJump(travel.target!, ground(travel.target!.x, travel.target!.z), loadedHalls(), (x, y, z) => body.clearAt(x, y, z), ground, 1 / 60);
            press(b);
            carryOut(() => {});
            expect(travel.target).not.toBeNull();
            // the ground there is here, the hall's tile not yet; then that too, its house solid only a moment after
            world.step();
            expect(land()).toBeNull();
            tileData.set(id, tile);
            expect(land()).toBeNull();
            const key = Object.keys(colliders).find((k) => k.includes(`/${id}/buildings/${house}/`))!;
            const c = (await colliders[key]!())(tile.buildings.find((g) => g.id === house));
            world.createCollider(RAPIER.ColliderDesc.trimesh(c.vertices, c.indices));
            world.step();
            const at = land()!;
            expect(at.y).toBe(hall.floorY);
            expect(inHall(hall, at.x, at.y, at.z)).toBe(true);
            // where Player.tsx puts one down; then the press goes on to the server
            me.position.set(at.x, at.y, at.z); travel.target = null;
            now += 2000; carryOut(() => {});
            expect(sent).toEqual([]);
            now += SETTLE_MS; carryOut(() => {});
            expect(sent).toHaveLength(1);
            expect(hub.note).toBe('');
        } finally { b.table!.y = written; world.free(); }
    });
});

describe('a jump into a room', () => {
    const square = [[0, 0], [10, 0], [10, 10], [0, 10]] as [number, number][];
    const hall = { id: 'h', name: 'H', floor: square, floorY: 5, ceilingY: 8, boards: [], doors: [], out: { x: 5, z: 12, yaw: 0 } };
    it('that never gets solid, or has no free place, ends before its door', () => {
        const t = { x: 5, z: 5, yaw: 1, y: 5 };
        let at = null, s = 0;
        while (!(at = landJump(t, 4.5, [hall], () => false, () => 4.2, 0.1)) && s < 60) s += 0.1;
        expect(s).toBeGreaterThan(ROOM_WAIT - 0.5);
        expect(at).toEqual({ x: 5, y: 4.2, z: 12, yaw: 0 });
    });
    it('outside one lands on the ground at once, where it was asked', () => {
        expect(landJump({ x: 50, z: 5, yaw: 1 }, 4.5, [hall], () => false, () => 4.5, 0.1)).toEqual({ x: 50, y: 4.5, z: 5, yaw: 1 });
    });
});
