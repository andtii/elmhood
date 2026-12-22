// What is round the taxi one drives, out of the town as it is loaded: who is near, the zebras, a
// closed level crossing, what the street allows. The rules of it are ahead.ts's and car.ts's.
import { closedAt } from '@elmhood/protocol';
import type { Graph } from '@elmhood/traffic';
import { closings, crossingNear } from '../crossings/store.ts';
import * as movers from '../physics/movers.ts';
import { environment } from '../sky/environment.ts';
import { traffic } from '../traffic/store.ts';
import { serverNow } from '../trains/timetable.ts';
import { surfaceAt } from '../ambience/town.ts';
import { tileData } from '../world/tileIndex.ts';
import { tileId, tileOfWorld } from '@elmhood/protocol';
import { nearestLane, type OnLane } from './lanes.ts';
import { TOP, type Round } from './car.ts';
import type { Place } from './ahead.ts';

/** Off the streets: on asphalt or stone (a car park, a yard), and anywhere else (m/s). */
const YARD = 15 / 3.6, GRASS = 7 / 3.6;
/** This far over the lane's own edge it is still on that street (m): not on the pavement. */
const OVER = 1.2;
/** In a junction, this near its middle (m), and how fast through it. */
const JUNCTION = 11, THROUGH = 30 / 3.6;
/** People are looked for this near (m): as far as the feeds have them (physics/feeds.ts). */
const NEAR = 32;
/** On ice it goes this much slower, as the town's cars (server/src/road.velt). */
const ICY = 0.35;

let graph: Graph | null = null, all: Place[] = [], junctions: Place[] = [], lookedAt = -1e9;
export const round: Round & { on: OnLane | null; /** in a street, not beside one */ street: boolean } = { who: movers.pool, n: 0, zebras: [], closed: null, limit: TOP, pace: 1, edge: () => false, on: null, street: false };

/** What is round (x, z) now; the street and the zebras a few times a second (`now` Infinity: at once). */
export function look(x: number, z: number, yaw: number, now = performance.now()): Round {
    round.who = movers.pool;
    round.n = movers.gather(x, z, NEAR);
    const at = crossingNear(x, z, 45)?.crossing, t = serverNow();
    round.closed = at && closedAt(closings(t), at.id, t) ? at : null;
    if (now - lookedAt < 200) return round;
    lookedAt = now === Infinity ? performance.now() : now;
    round.pace = 1 - ICY * environment.ice;
    const g = traffic.graph;
    if (g !== graph) {
        graph = g; all = []; junctions = [];
        if (g) for (let i = 0; i < g.nodeX.length; i++) {
            const at = { x: g.nodeX[i]!, z: g.nodeZ[i]! };
            if (g.nodeCross[i]) all.push(at);
            if (g.nodeDeg[i]! > 2) junctions.push(at);
        }
    }
    round.zebras = all.filter((q) => Math.abs(q.x - x) < 40 && Math.abs(q.z - z) < 40);
    round.on = g ? nearestLane(g, x, z, yaw) : null;
    const lane = round.on && g!.paths[round.on.lane]!;
    const on = !!lane && round.on!.d < lane.half + OVER, middle = !on && !!lane && junctions.some((q) => Math.hypot(q.x - x, q.z - z) < JUNCTION);
    round.street = on || middle;
    if (on) round.limit = lane.speed;
    else if (middle) round.limit = Math.min(lane.speed, THROUGH);
    else {
        const w = tileOfWorld(x, z), tile = tileData.get(tileId(w.tx, w.ty)), s = tile ? surfaceAt(tile, x, z) : 'asphalt';
        round.limit = s === 'asphalt' || s === 'stone' ? YARD : GRASS;
    }
    return round;
}
