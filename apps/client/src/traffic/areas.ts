// The cars of each road graph the client has (Älmhult's, key '', and the region's towns' near the
// player, area.ts): fetching a town's graph, keeping what arrives before it, choosing whose cars are
// drawn. Pure but for the loaders it is given (store.ts gives it the real ones).
import { decodeCars, type CarsMsg, type CarSeg } from '@elmhood/protocol';
import { buildGraph, CarView, type Graph, type RoadsJson } from '@elmhood/traffic';
import { timed } from '../meter/timing.ts';
import { nearTown, type TownBox } from '../world/stream/towns.ts';

export type RoadsLoader = () => Promise<{ default: RoadsJson }>;

/** One road graph's cars. */
export type AreaCars = {
    graph: Graph | null; view: CarView | null; mismatch: boolean;
    /** what arrived before the lane graph was ready: the newest segment of each car (null: gone) */
    early: Map<number, CarSeg | null>;
};

export class TrafficAreas {
    readonly areas = new Map<string, AreaCars>();
    /** whose cars are drawn: '' Älmhult, else a town's key */
    area = '';

    constructor(
        private towns: TownBox[],
        /** a town's graph, or undefined when it has none */
        private roadsOf: (key: string) => RoadsLoader | undefined,
        /** the server's graph hash for a town (welcome) */
        private hashOf: (key: string) => number,
        private now: () => number,
        /** the drawn cars changed (a new area, or its graph came) */
        private shown: (a: AreaCars | undefined) => void = () => {},
    ) {}

    /** Starts fetching the graph of `key` with `load` (Älmhult's: store.ts). */
    load(key: string, load: RoadsLoader): Promise<void> {
        const a: AreaCars = { graph: null, view: null, mismatch: false, early: new Map() };
        this.areas.set(key, a);
        return load().then((mod) => {
            if (this.areas.get(key) !== a) return; // let go while it came
            const g = timed('trafik', () => buildGraph(mod.default));
            a.graph = g;
            a.view = new CarView(g);
            const list: CarSeg[] = [], gone: number[] = [];
            for (const [id, s] of a.early) if (s) list.push(s); else gone.push(id);
            a.early.clear();
            if (this.area === key) this.shown(a);
            if (!this.check(key, a)) return;
            a.view.apply(list, gone, this.now());
        });
    }

    /** The player is at (x, z): near a town of the region its graph is fetched and its cars drawn;
     *  a town left behind is let go once none of its cars are left. */
    follow(x: number, z: number) {
        const key = nearTown(this.towns, (k) => this.roadsOf(k) !== undefined, x, z, this.area);
        if (key === this.area) return;
        this.area = key;
        for (const [k, a] of [...this.areas]) {
            // the server still counts cars it told us of as known: keep a town until they are gone
            if (k !== '' && k !== key && !a.early.size && !(a.view?.cars.size)) this.areas.delete(k);
        }
        const loader = this.roadsOf(key);
        if (key !== '' && !this.areas.has(key) && loader) void this.load(key, loader);
        this.shown(this.areas.get(key));
    }

    /** A `cars` message (null: the connection started over). */
    onCars(m: CarsMsg | null) {
        if (m === null) {
            for (const a of this.areas.values()) { a.early.clear(); a.view?.clear(); a.mismatch = false; }
            return;
        }
        const key = m.area ?? '';
        let a = this.areas.get(key);
        if (!a) {
            // cars of a town we have no graph of yet (the first after a jump, before follow() saw
            // us there): the server won't tell them again, so fetch its graph and keep them till then
            const loader = this.roadsOf(key);
            if (!loader || m.c.length === 0) return;
            void this.load(key, loader);
            a = this.areas.get(key)!;
        }
        if (!a.view) { // still loading the graph: keep only the newest of each car, nothing is lost
            for (const id of m.gone) a.early.set(id, null);
            for (const s of decodeCars(m)) a.early.set(s.id, s);
            return;
        }
        if (!this.check(key, a)) return;
        a.view.apply(decodeCars(m), m.gone, this.now());
        // a town left behind whose last cars are gone
        if (key !== '' && key !== this.area && a.view.cars.size === 0) this.areas.delete(key);
    }

    /** Is the server's lane graph for `key` ours? (No cars rather than wrong ones.) */
    private check(key: string, a: AreaCars): boolean {
        const roads = this.hashOf(key), g = a.graph!;
        if ((key === '' && roads === 0) || roads === g.hash) return true;
        if (!a.mismatch) console.warn(`traffic: the server's road graph${key ? ` of ${key}` : ''} (${roads}) is not ours (${g.hash}); no cars until both are updated`);
        a.mismatch = true;
        a.view!.clear();
        if (this.area === key) this.shown(a);
        return false;
    }
}
