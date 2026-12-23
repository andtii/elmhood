// The walking network the townsfolk use (docs/design/townsfolk.md): pavements, footways, corners
// and crossings, with the doors of homes and destinations. Built by tools/scripts/walknet.ts from
// the town's generated data at build time; this file is its shape and the route search.
// Pure and deterministic: costs are whole centimetres, so every client finds the same route.
import { Heap } from './heap.ts';

/** What a place is for. */
export type PlaceKind = 'home' | 'work' | 'shop' | 'food' | 'school' | 'preschool' | 'sport' | 'venue' | 'bench';
/** v: its vertex in the network (the door), w: how many people it draws (or house), n: its name, id: its building's or place's,
 *  hours: when it is open (OSM's way, protocol places.ts; none: always); a bench (its prop's id) has `s`: the bench's
 *  middle x, z and which way it faces (its prop's `a`), and its vertex is where one stands up in front of it. */
export type Place = { id: string; k: PlaceKind; v: number; w: number; n?: string; hours?: string; s?: [number, number, number] };

/** The network as built. Vertices: `v` = x, z in cm, each from the one before; `lift` = how far the walking
 *  surface is above the terrain there (cm); `y` = its height where that isn't the terrain (bridges,
 *  underpasses; cm, by vertex). Edges, in threes: `e` = a (from the last edge's a), b (from a), kind;
 *  `kinds` = cost of a metre (cm), extra cost (cm), a sum of 1: in the carriageway
 *  (wait for cars), 2: only from a to b, 4: in the carriageway from a to b, 8: a door's own way out; and how far to the right of it one keeps (cm). */
export type NetJson = { v: number[]; lift: number[]; y: [number, number][]; e: number[]; kinds: [number, number, number, number?][]; places: Place[] };

export type Net = {
    n: number;
    x: Float64Array; z: Float64Array; lift: Float32Array;
    /** NaN: on the terrain */
    y: Float32Array;
    /** edges out of vertex i: first[i]..first[i + 1] into to/cost/cross */
    first: Int32Array; to: Int32Array; cost: Int32Array; cross: Uint8Array;
    /** how far to the right of the edge one keeps (m) */
    side: Float32Array;
    /** 1: a door's own way out to the network */
    own: Uint8Array;
    places: Place[];
};

export function prepNet(j: NetJson): Net {
    const n = j.lift.length, m = j.e.length / 3;
    const net: Net = {
        n, x: new Float64Array(n), z: new Float64Array(n), lift: new Float32Array(n), y: new Float32Array(n).fill(NaN),
        first: new Int32Array(n + 1), to: new Int32Array(m * 2), cost: new Int32Array(m * 2), cross: new Uint8Array(m * 2), side: new Float32Array(m * 2), own: new Uint8Array(m * 2), places: j.places,
    };
    for (let i = 0, x = 0, z = 0; i < n; i++) {
        x += j.v[i * 2]; z += j.v[i * 2 + 1];
        net.x[i] = x / 100; net.z[i] = z / 100; net.lift[i] = j.lift[i] / 100;
    }
    for (const [i, y] of j.y) net.y[i] = y / 100;
    const A = new Int32Array(m), B = new Int32Array(m);
    for (let k = 0, a = 0; k < m; k++) {
        a += j.e[k * 3];
        A[k] = a; B[k] = a + j.e[k * 3 + 1];
        net.first[A[k] + 1]++;
        if (!(j.kinds[j.e[k * 3 + 2]][2] & 2)) net.first[B[k] + 1]++;
    }
    for (let i = 0; i < n; i++) net.first[i + 1] += net.first[i];
    const at = net.first.slice();
    for (let k = 0; k < m; k++) {
        const a = A[k], b = B[k], [metre, extra, f, right = 0] = j.kinds[j.e[k * 3 + 2]];
        const dx = net.x[a] - net.x[b], dz = net.z[a] - net.z[b];
        const c = Math.ceil(Math.sqrt(dx * dx + dz * dz) * metre) + extra + 2;
        let p = at[a]++; net.to[p] = b; net.cost[p] = c; net.cross[p] = f & 5 ? 1 : 0; net.side[p] = right / 100; net.own[p] = f & 8 ? 1 : 0;
        if (f & 2) continue;
        p = at[b]++; net.to[p] = a; net.cost[p] = c; net.cross[p] = f & 1; net.side[p] = right / 100; net.own[p] = f & 8 ? 1 : 0;
    }
    return net;
}

/** From door `v` over its own way (down its steps, along its garden's path) to the network: every vertex, the last one outside on the street. */
export function outOf(net: Pick<Net, 'first' | 'to' | 'own'>, v: number): number[] {
    const out = [v];
    for (let from = -1, at = v; ;) {
        const k = net.first[at], n = net.first[at + 1] - k;
        if (at !== v && !(n === 2 && net.own[k] && net.own[k + 1])) return out;
        const next = net.to[k] === from ? net.to[k + 1] : net.to[k];
        if (n < 1 || out.includes(next)) return out;
        from = at; out.push(at = next);
    }
}

/** How much nearer a step towards the goal counts: routes come out a little less than the shortest,
 *  found several times quicker. */
const EAGER = 1.25;

/** Finds routes (A*), a little at a time. Keeps its work arrays between searches. */
export class Router {
    private g: Int32Array; private prev: Int32Array; private stamp: Int32Array; private done: Int32Array;
    private run = 0;
    private readonly heap = new Heap();
    private net: Net;
    private goal = -1;
    private seen = 0;

    constructor(net: Net) {
        this.net = net;
        this.g = new Int32Array(net.n); this.prev = new Int32Array(net.n);
        this.stamp = new Int32Array(net.n); this.done = new Int32Array(net.n);
    }

    /** Starts looking for the way from `a` to `b`. */
    begin(a: number, b: number) {
        this.run++;
        this.goal = b;
        this.seen = 0;
        this.heap.clear();
        this.g[a] = 0; this.prev[a] = -1; this.stamp[a] = this.run;
        this.heap.push(this.guess(a), a);
    }

    private guess(i: number): number {
        const { net, goal } = this, dx = net.x[i] - net.x[goal], dz = net.z[i] - net.z[goal];
        return Math.floor(Math.sqrt(dx * dx + dz * dz) * 100 * EAGER);
    }

    /** Vertices from `a` to `b`, or null. */
    route(a: number, b: number): number[] | null {
        this.begin(a, b);
        return this.go(Infinity) || null;
    }

    /** Looks at up to `n` more vertices: the route, null when there is none, or false when not done yet. */
    go(n: number, limit = 12000): number[] | null | false {
        const { net, g, prev, stamp, done, run, goal: b, heap } = this;
        while (heap.size) {
            if (n-- <= 0) return false;
            const u = heap.pop();
            if (done[u] === run) continue;
            if (u === b) {
                const out = [b];
                for (let p = prev[b]; p >= 0; p = prev[p]) out.push(p);
                return out.reverse();
            }
            done[u] = run;
            if (++this.seen > limit) return null;
            for (let k = net.first[u]; k < net.first[u + 1]; k++) {
                const t = net.to[k], d = g[u] + net.cost[k];
                if (done[t] === run || (stamp[t] === run && d >= g[t])) continue;
                stamp[t] = run; g[t] = d; prev[t] = u;
                heap.push(d + this.guess(t), t);
            }
        }
        return null;
    }

    /** How far to the right of the stretch between neighbouring vertices one keeps (m). */
    side(a: number, b: number): number {
        const { net } = this;
        for (let k = net.first[a]; k < net.first[a + 1]; k++) if (net.to[k] === b) return net.side[k];
        return 0;
    }

    /** Is the stretch between neighbouring vertices a crossing? */
    crossing(a: number, b: number): boolean {
        const { net } = this;
        for (let k = net.first[a]; k < net.first[a + 1]; k++) if (net.to[k] === b) return net.cross[k] === 1;
        return false;
    }
}
