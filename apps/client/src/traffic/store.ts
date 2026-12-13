// The cars this client knows about (docs/design/traffic.md "Client"): the lane graph, built from
// town/roads.gen.json by the same code as the server's, and the newest motion segment of every
// car near us, as the server sends them. Near a town of the region (area.ts) its own graph
// (town/areas/<key>/roads.gen.json) is fetched and its cars drawn instead. The drawing and the colliders ask `carView` where each
// car is at the sim clock's time.
import { decodeCars, type CarsMsg, type CarSeg } from '@elmhood/protocol';
import { buildGraph, CarView, type Graph, type RoadsJson } from '@elmhood/traffic';
import { onCarMessages, serverRoads } from '../net/net.ts';
import { serverNow } from '../trains/timetable.ts';
import region from '../../../../town/region.json';
import { trafficArea, type TownBox } from './area.ts';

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

/** One road graph's cars: Älmhult's, or a town of the region's near the player. */
type AreaCars = {
    graph: Graph | null; view: CarView | null; mismatch: boolean;
    /** what arrived before the lane graph was ready: the newest segment of each car (null: gone) */
    early: Map<number, CarSeg | null>;
};
const areas = new Map<string, AreaCars>();
const towns = region.towns as TownBox[];
/** the towns' road graphs, each its own chunk, fetched only near the town */
const townRoads = import.meta.glob<{ default: RoadsJson }>('../../../../town/areas/*/roads.gen.json');
const roadsOf = (key: string) => townRoads[`../../../../town/areas/${key}/roads.gen.json`];

let started = false;

/** Loads Älmhult's lane graph (its own chunk, ~1.4 MB of JSON) and starts listening for cars. */
export function startTraffic() {
    if (started || TRAFFIC_OFF) return;
    started = true;
    onCarMessages(onCars);
    load('', () => import('../../../../town/roads.gen.json') as Promise<{ default: RoadsJson }>);
}

function load(key: string, fetchRoads: () => Promise<{ default: RoadsJson }>) {
    const a: AreaCars = { graph: null, view: null, mismatch: false, early: new Map() };
    areas.set(key, a);
    void fetchRoads().then((mod) => {
        if (areas.get(key) !== a) return; // let go while it came
        const g = buildGraph(mod.default);
        a.graph = g;
        a.view = new CarView(g);
        const list: CarSeg[] = [], gone: number[] = [];
        for (const [id, s] of a.early) if (s) list.push(s); else gone.push(id);
        a.early.clear();
        if (traffic.area === key) show(a);
        if (!checkRoads(key, a)) return;
        a.view.apply(list, gone, serverNow());
    });
}

/** The cars of `a` are the ones drawn. */
function show(a: AreaCars | undefined) {
    traffic.graph = a?.graph ?? null;
    traffic.view = a?.view ?? null;
    traffic.mismatch = a?.mismatch ?? false;
    if (a?.view) traffic.since = performance.now();
}

/** Called now and then with the player's place: near a town of the region its road graph is
 *  fetched and its cars drawn; away from it, it is let go and Älmhult's cars are drawn again. */
export function followPlayer(x: number, z: number) {
    if (!started) return;
    const key = trafficArea(towns, (k) => roadsOf(k) !== undefined, x, z, traffic.area);
    if (key === traffic.area) return;
    traffic.area = key;
    for (const k of [...areas.keys()]) if (k !== '' && k !== key) areas.delete(k);
    if (key !== '' && !areas.has(key)) load(key, roadsOf(key)!);
    show(areas.get(key));
}

/** Is the server's lane graph for `key` ours? (No cars rather than wrong ones.) */
function checkRoads(key: string, a: AreaCars): boolean {
    const roads = serverRoads(key), g = a.graph!;
    if ((key === '' && roads === 0) || roads === g.hash) return true;
    if (!a.mismatch) console.warn(`traffic: the server's road graph${key ? ` of ${key}` : ''} (${roads}) is not ours (${g.hash}); no cars until both are updated`);
    a.mismatch = true;
    if (traffic.area === key) traffic.mismatch = true;
    a.view!.clear();
    return false;
}

function onCars(m: CarsMsg | null) {
    if (m === null) { // a new connection: the server tells us everything again
        for (const a of areas.values()) { a.early.clear(); a.view?.clear(); a.mismatch = false; }
        traffic.mismatch = false;
        return;
    }
    traffic.msgs++;
    traffic.lastT = m.t;
    traffic.bytes += JSON.stringify(m).length;
    const key = m.area ?? '', a = areas.get(key);
    if (!a) return; // a town we are not near (it can't be: the server sends only cars near us)
    if (!a.view) { // still loading the graph: keep only the newest of each car, nothing is lost
        for (const id of m.gone) a.early.set(id, null);
        for (const s of decodeCars(m)) a.early.set(s.id, s);
        return;
    }
    if (!checkRoads(key, a)) return;
    a.view.apply(decodeCars(m), m.gone, serverNow());
}
