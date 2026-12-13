// The cars this client knows about (docs/design/traffic.md "Client"): the lane graph, built from
// town/roads.gen.json by the same code as the server's, and the newest motion segment of every
// car near us, as the server sends them. Near a town of the region (area.ts) its own graph
// (town/areas/<key>/roads.gen.json) is fetched and its cars drawn instead (areas.ts). The drawing
// and the colliders ask `carView` where each car is at the sim clock's time.
import type { CarsMsg } from '@elmhood/protocol';
import type { CarView, Graph, RoadsJson } from '@elmhood/traffic';
import { onCarMessages, serverRoads } from '../net/net.ts';
import { serverNow } from '../trains/timetable.ts';
import region from '../../../../town/region.json';
import type { TownBox } from '../world/stream/towns.ts';
import { TrafficAreas, type AreaCars } from './areas.ts';

export const traffic = {
    /** the lane graph the cars near the player drive on, once loaded: Älmhult's, or a town's (area.ts) */
    graph: null as Graph | null,
    view: null as CarView | null,
    /** whose graph that is: '' Älmhult, else the town's key (town/areas/<key>/) */
    area: '',
    /** the server's graph is not ours (an old client or server): no cars rather than wrong ones */
    mismatch: false,
    /** received car messages and their size (JSON characters), for measurements */
    msgs: 0,
    bytes: 0,
    since: 0,
    /** server time of the newest car message handled */
    lastT: 0,
};

/** Dev: `?traffic=off` shows no cars (to measure what they cost). */
export const TRAFFIC_OFF = new URLSearchParams(location.search).get('traffic') === 'off';

const towns = region.towns as TownBox[];
/** the towns' road graphs, each its own chunk, fetched only near the town */
const townRoads = import.meta.glob<{ default: RoadsJson }>('../../../../town/areas/*/roads.gen.json');
const areas = new TrafficAreas(towns, (key) => townRoads[`../../../../town/areas/${key}/roads.gen.json`], serverRoads, serverNow, show);

let started = false;

/** Loads Älmhult's lane graph (its own chunk, ~1.4 MB of JSON) and starts listening for cars. */
export function startTraffic() {
    if (started || TRAFFIC_OFF) return;
    started = true;
    onCarMessages(onCars);
    void areas.load('', () => import('../../../../town/roads.gen.json') as Promise<{ default: RoadsJson }>);
}

/** The cars of `a` are the ones drawn. */
function show(a: AreaCars | undefined) {
    traffic.area = areas.area;
    traffic.graph = a?.graph ?? null;
    traffic.view = a?.view ?? null;
    traffic.mismatch = a?.mismatch ?? false;
    if (a?.view) traffic.since = performance.now();
}

/** Called now and then with the player's place: near a town of the region its road graph is
 *  fetched and its cars drawn; away from it, it is let go and Älmhult's cars are drawn again. */
export function followPlayer(x: number, z: number) {
    if (started) areas.follow(x, z);
}

function onCars(m: CarsMsg | null) {
    if (m === null) traffic.mismatch = false;
    else {
        traffic.msgs++;
        traffic.lastT = m.t;
        traffic.bytes += JSON.stringify(m).length;
    }
    areas.onCars(m);
}
