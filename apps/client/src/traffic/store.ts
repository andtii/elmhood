// The cars this client knows about (docs/design/traffic.md "Client"): the lane graph, built from
// town/roads.gen.json by the same code as the server's, and the newest motion segment of every
// car near us, as the server sends them. The drawing and the colliders ask `carView` where each
// car is at the sim clock's time.
import { decodeCars, type CarsMsg, type CarSeg } from '@elmhood/protocol';
import { buildGraph, CarView, type Graph, type RoadsJson } from '@elmhood/traffic';
import { onCarMessages, serverRoads } from '../net/net.ts';
import { serverNow } from '../trains/timetable.ts';

export const traffic = {
    /** the lane graph, once loaded */
    graph: null as Graph | null,
    view: null as CarView | null,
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

let started = false;
/** what arrived before the lane graph was ready: the newest segment of each car (null: gone) */
const early = new Map<number, CarSeg | null>();

/** Loads the lane graph (its own chunk, ~1.4 MB of JSON) and starts listening for cars. */
export function startTraffic() {
    if (started || TRAFFIC_OFF) return;
    started = true;
    onCarMessages(onCars);
    void import('../../../../town/roads.gen.json').then((mod) => {
        const roads = (mod as { default: RoadsJson }).default;
        const g = buildGraph(roads);
        const view = new CarView(g);
        const list: CarSeg[] = [], gone: number[] = [];
        for (const [id, s] of early) if (s) list.push(s); else gone.push(id);
        early.clear();
        traffic.graph = g;
        traffic.view = view;
        traffic.since = performance.now();
        if (!checkRoads()) return;
        view.apply(list, gone, serverNow());
    });
}

/** Is the server's lane graph ours? (No cars rather than wrong ones.) */
function checkRoads(): boolean {
    const roads = serverRoads(), g = traffic.graph!;
    if (roads === 0 || roads === g.hash) return true;
    if (!traffic.mismatch) console.warn(`traffic: the server's road graph (${roads}) is not ours (${g.hash}); no cars until both are updated`);
    traffic.mismatch = true;
    traffic.view!.clear();
    return false;
}

function onCars(m: CarsMsg | null) {
    const view = traffic.view;
    if (m === null) { // a new connection: the server tells us everything again
        early.clear();
        view?.clear();
        traffic.mismatch = false;
        return;
    }
    traffic.msgs++;
    traffic.lastT = m.t;
    traffic.bytes += JSON.stringify(m).length;
    if (!view) { // still loading the graph: keep only the newest of each car, nothing is lost
        for (const id of m.gone) early.set(id, null);
        for (const s of decodeCars(m)) early.set(s.id, s);
        return;
    }
    if (!checkRoads()) return;
    view.apply(decodeCars(m), m.gone, serverNow());
}
