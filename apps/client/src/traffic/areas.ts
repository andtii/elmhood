// The cars of each road graph the client has (Älmhult's, key '', and the region's towns' near the
// player, area.ts): fetching a town's graph, keeping what arrives before it, choosing whose cars are
// drawn. Pure but for the loaders it is given (store.ts gives it the real ones).
import { decodeCars, type CarsMsg, type CarSeg } from '@elmhood/protocol';
import { buildGraph, CarView, type CarPose, type Graph, type LinkEnd, type RoadsJson } from '@elmhood/traffic';
import { timed } from '../meter/timing.ts';
import { nearTown, type TownBox } from '../world/stream/towns.ts';

export type RoadsLoader = () => Promise<{ default: RoadsJson }>;

/** A linked town's graph is fetched and its cars drawn within this of the hand-over (m), and let go beyond LINK_FAR. */
export const LINK_NEAR = 1500, LINK_FAR = 2000;
/** A car gone at a link's end is drawn on this long (ms) for the other town's message, which takes it on. */
export const HANDOVER_WAIT = 1500;
/** A graph whose fetch failed (a phone losing signal for a moment) is fetched again after this (ms). */
export const RETRY_AFTER = 5000;
/** A town whose cars the server last told of this long ago (ms) is let go: a country road may be empty a while. */
export const HEARD_KEEP = 60000;

/** One road graph's cars. */
export type AreaCars = {
    graph: Graph | null; view: CarView | null; mismatch: boolean;
    /** what arrived before the lane graph was ready: the newest segment of each car (null: gone) */
    early: Map<number, CarSeg | null>;
    /** its fetch failed: fetched again from this time on (what arrived meanwhile is kept in `early`) */
    retry?: number;
};

export class TrafficAreas {
    readonly areas = new Map<string, AreaCars>();
    /** whose cars are drawn: '' Älmhult, else a town's key */
    area = '';
    /** the towns of the hand-overs the player is near, and those whose cars the server tells us of: drawn too (joined.ts) */
    linked: string[] = [];
    /** until when a town whose cars we were told of counts as near: it tells only of cars round the player, and a town's
     *  roads run on far out in the country, beyond its box and its hand-overs */
    private heard = new Map<string, number>();
    /** cars gone at a link's end, kept until the other town's message takes them on (or a moment has passed) */
    private pending = new Map<number, { key: string; until: number }>();
    private pose: CarPose = { x: 0, z: 0, yaw: 0, v: 0, kind: 0, len: 0 };

    constructor(
        private towns: TownBox[],
        /** a town's graph, or undefined when it has none */
        private roadsOf: (key: string) => RoadsLoader | undefined,
        /** the server's graph hash for a town (welcome) */
        private hashOf: (key: string) => number,
        private now: () => number,
        /** the drawn cars changed (a new area, or its graph came) */
        private shown: (a: AreaCars | undefined) => void = () => {},
        /** the roads between the towns' graphs (town/links.gen.json; setLinks once it has come) */
        private links: LinkEnd[] = [],
        /** any area's cars changed */
        private changed: () => void = () => {},
    ) {}

    /** The roads between the towns' graphs, once their file has come. */
    setLinks(links: LinkEnd[]) { this.links = links; }

    /** The areas whose cars are drawn: the player's, then the linked ones near (loaded or not yet). */
    drawn(): AreaCars[] {
        const out: AreaCars[] = [];
        for (const k of [this.area, ...this.linked]) { const a = this.areas.get(k); if (a) out.push(a); }
        return out;
    }

    /** Starts fetching the graph of `key` with `load` (Älmhult's: store.ts). */
    load(key: string, load: RoadsLoader): Promise<void> {
        const had = this.areas.get(key);
        const a: AreaCars = had && !had.graph ? had : { graph: null, view: null, mismatch: false, early: new Map() };
        a.retry = undefined;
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
            else if (this.linked.includes(key)) this.shown(this.areas.get(this.area));
            if (!this.check(key, a)) return;
            a.view.apply(list, gone, this.now());
            this.changed();
        }, (e: unknown) => {
            if (this.areas.get(key) !== a) return;
            console.warn(`traffic: no road graph${key ? ` of ${key}` : ''} (${String(e)}); trying again`);
            a.retry = this.now() + RETRY_AFTER;
        });
    }

    /** Fetches again the graphs whose fetch failed, once it is time. */
    private again() {
        const now = this.now();
        for (const [k, a] of this.areas) {
            if (a.retry === undefined || now < a.retry) continue;
            const loader = this.roadsOf(k);
            if (loader) void this.load(k, loader);
        }
    }

    /** The player is at (x, z): near a town of the region its graph is fetched and its cars drawn;
     *  a town left behind is let go once none of its cars are left. */
    follow(x: number, z: number) {
        this.expire();
        this.again();
        const key = nearTown(this.towns, (k) => this.roadsOf(k) !== undefined, x, z, this.area);
        // the towns of every hand-over near (with some slack once there, so it doesn't flicker): both ends of a link, the
        // town the player is in or not (between two towns one may be far from both)
        const linked: string[] = [];
        for (const l of this.links) {
            const d = Math.hypot(l.x - x, l.z - z);
            for (const k of [l.a, l.b]) {
                if (k === key || linked.includes(k)) continue;
                if (d < LINK_NEAR || (d < LINK_FAR && this.linked.includes(k))) linked.push(k);
            }
        }
        for (const [k, until] of this.heard) {
            if (this.now() >= until && !this.areas.get(k)?.view?.cars.size) this.heard.delete(k);
            else if (k !== key && !linked.includes(k)) linked.push(k);
        }
        if (key === this.area && linked.join() === this.linked.join()) return;
        this.area = key;
        this.linked = linked;
        for (const [k, a] of [...this.areas]) {
            // the server still counts cars it told us of as known: keep a town until they are gone
            if (k !== '' && k !== key && !linked.includes(k) && !a.early.size && !(a.view?.cars.size)) this.areas.delete(k);
        }
        for (const k of [key, ...linked]) {
            const loader = this.roadsOf(k);
            if (k !== '' && !this.areas.has(k) && loader) void this.load(k, loader);
        }
        this.shown(this.areas.get(key));
    }

    /** Cars gone at a link's end that no other town's message took on in time: gone now. */
    private expire() {
        const now = this.now();
        for (const [id, p] of this.pending) {
            if (now < p.until) continue;
            this.pending.delete(id);
            if (this.areas.get(p.key)?.view?.cars.delete(id)) this.changed();
        }
    }

    /** Is car `id` of area `a` at the end of a lane into a link node now? */
    private atLink(a: AreaCars, id: number): boolean {
        const g = a.graph, v = a.view, c = v?.cars.get(id);
        if (!g || !v || !c || !v.exact(id, this.now(), this.pose)) return false;
        const p = g.paths[c.cur.lane]!;
        return !p.conn && g.nodeLink[p.node] === true && (c.cur.ended || p.len - c.cur.s < 25);
    }

    /** A `cars` message (null: the connection started over). */
    onCars(m: CarsMsg | null) {
        if (m === null) {
            for (const a of this.areas.values()) { a.early.clear(); a.view?.clear(); a.mismatch = false; }
            return;
        }
        this.again();
        const key = m.area ?? '';
        if (m.c.length && this.roadsOf(key)) this.heard.set(key, this.now() + HEARD_KEEP);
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
        const segs = decodeCars(m);
        // a car handed over at a link (links.ts) goes on here with its id: out of every other town's cars, so it is
        // never drawn twice, whichever town's message comes first
        for (const s of segs) for (const [k, o] of this.areas) if (k !== key && o.view?.cars.delete(s.id)) this.pending.delete(s.id);
        for (const s of segs) this.pending.delete(s.id);
        // one gone at a link's end is drawn on a moment, for the other town's message (no blink between the two)
        const gone: number[] = [];
        for (const id of m.gone) {
            if (this.links.length && this.atLink(a, id)) this.pending.set(id, { key, until: this.now() + HANDOVER_WAIT });
            else gone.push(id);
        }
        a.view.apply(segs, gone, this.now());
        this.changed();
        // a town left behind whose last cars are gone
        if (key !== '' && key !== this.area && !this.linked.includes(key) && !this.heard.has(key) && a.view.cars.size === 0) this.areas.delete(key);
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

/** `load`'s promise, kept and shared by every caller, unless it failed: then the next call fetches again. */
export function keptUnlessFailed<T>(load: () => Promise<T>): () => Promise<T> {
    let kept: Promise<T> | null = null;
    return () => (kept ??= load().catch((e: unknown) => { kept = null; throw e; }));
}
