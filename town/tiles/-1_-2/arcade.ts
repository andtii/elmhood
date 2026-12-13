// Lokstallarna's machines, wall screens and crew, for the arcade layer (apps/client/src/arcade/): laid out
// stall by stall in buildings/w50059521/layout.ts, on the floor of the old roundhouse.
import type { GenTile } from '@elmhood/town-kit';
import type { Arcade, WallScreen } from '../../../apps/client/src/arcade/types.ts';
import { ring, stallFrame, WALL_T, H_OUT } from './buildings/w50059521/ring.ts';
import { BAR, STAGE, layout } from './buildings/w50059521/layout.ts';

const ID = 'w50059521';

export function arcade(tile: GenTile): Arcade | null {
    const g = tile.buildings?.find((b) => b.id === ID);
    if (!g) return null;
    const r = ring(g), { machines, spots, rounds } = layout(r), y = r.y0;
    // a screen on each stall's back wall between its windows; the middle stall's is the big one
    const shows = ['scores', 'sparvaxel', 'luftpuck', 'sparvaxel', 'anga', 'mockeln', 'tegelkross', 'scores', 'vandskivan', 'ralsrusch', 'algen', 'ralsrusch', 'rullboll', 'scores', 'vandskivan'];
    const screens: WallScreen[] = shows.map((show, k) => {
        const f = stallFrame(r, k), d = f.depth - WALL_T - 0.06;
        // the middle stall's hangs above the bar's bottle shelves
        const big = k === 7, w = big ? 4.3 : 3, h = big ? 2.4 : 1.7, y0 = big ? 2.75 : 2.0;
        // seen from inside (facing the back wall), "right" runs against `across`
        const [x, z] = f.at(d, w / 2);
        return { x, y: y + y0, z, rx: -f.across[0], rz: -f.across[1], w, h: Math.min(h, H_OUT - y0 - 0.6), show };
    });
    // who works there: two bartenders inside the round bar, one on the floor, the DJ on the stage
    // from the evening into the night; and where the guests go
    const bar = stallFrame(r, BAR.k), [bx, bz] = bar.at(BAR.d, BAR.w);
    const stage = stallFrame(r, STAGE.k), [jx, jz] = stage.at(STAGE.d0 + 2.55, 0);
    const crew = {
        bar: { x: bx, z: bz, floor: y, r: 1.5, staff: 2 },
        dj: { x: jx, z: jz, floor: y + STAGE.h, fx: -stage.out[0], fz: -stage.out[1], from: 19, to: 1 },
        floor: { y, arc: rounds.arc, spurs: rounds.spurs, staff: 1 },
        spots: spots.map((s) => ({ ...s, floor: y })),
    };
    const door = stallFrame(r, 7), [dx, dz] = door.at(-6, 0);
    const [cx, cz] = door.at(10, 0);
    return {
        id: 'lokstallarna',
        name: 'Lokstallarna',
        machines: machines.map((m) => ({ ...m, y })),
        screens,
        crew,
        door: { x: dx, z: dz, yaw: door.yawOf(door.out[0], door.out[1]) },
        near: { x: cx, z: cz, r: 70 },
    };
}
