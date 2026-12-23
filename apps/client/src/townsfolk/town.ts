// The people out walking near the player right now (docs/design/townsfolk.md, "Which people are drawn"):
// from the day's plans, with a route looked up for each, a little every frame. No drawing here.
import { dayOf } from './clock.ts';
import { Router, outOf, type Net } from '@elmhood/walk';
import { byStart, guests, peopleMaker, seatBenches, walksMaker, POPULATION, type Person, type Walk } from './plan.ts';
import { mountAt, ridePath, type Mount } from '@elmhood/walk';
import { comeFrom, detour, layPath, pathAt, type Path, type Spot } from '@elmhood/walk';
import { facing, look, type Pause } from './gather.ts';
import { pauses } from './pauses.ts';
import { roundNear, visits } from './post.ts';
import { sniffs, type Sniff } from './sniffs.ts';
import { hurry, sitsOut, staysIn } from './mood.ts';
import type { Weather } from '../sky/weather.ts';
import { LOOKS } from './looks.ts';
import type { Closing, Crossing } from '@elmhood/protocol';
import { mayGo, slowness, tracksOn, type Track } from './tracks.ts';

/** Somebody on their way. */
export type Walker = {
    w: Walk; path: Path; pause: Pause | null;
    /** where a dog stops on the way (sniffs.ts), the post (post.ts), or anybody of their own accord (pauses.ts) */
    sniffs: readonly Sniff[] | null;
    /** this client's own: ms behind the shared walk (held up by a car), m stepped aside to the right, where they face */
    lag: number; side: number; yaw: number;
    /** the level crossings on their way, how long after one opens they set off (ms), and how much of `lag` is the waiting there */
    tracks: Track[]; slow: number; shut: number;
    /** how far along they were last drawn (m) */
    s: number;
    /** getting on a bus: how far from where they waited, and how far still to go (m; busFolk.ts) */
    aboard: number; left: number;
};

/** Held up, they make up the time by walking this much faster. */
export const CATCH_UP = 0.35;

/** How far behind (ms) the closings have walker k at moment t: somebody who has been on their way for a while. */
export function heldBy(k: Pick<Walker, 'w' | 'pause' | 'tracks' | 'slow'> & { sniffs?: Walker['sniffs'] }, t: number, closings: readonly Closing[]): number {
    const v = (k.w.speed * k.w.hurry) / 1000, p = k.pause;
    let lag = 0, from = k.w.start;
    for (const r of k.tracks) {
        const stops = k.sniffs ? k.sniffs.reduce((a, q) => (q.s < r.from ? a + q.ms : a), 0) : 0, due = k.w.start + (r.from - 0.02) / v + (p && r.from > p.s ? p.ms : 0) + stops;
        lag = Math.max(0, lag - Math.max(0, Math.min(t, due + lag) - from) * CATCH_UP);
        const at = due + lag;
        if (at >= t) return lag;
        const go = Math.min(t, mayGo(closings, r.id, at, k.slow));
        lag += go - at;
        from = go;
    }
    return Math.max(0, lag - (t - from) * CATCH_UP);
}

/** So long before they set off people have their way ready (ms): their door opens as they come. */
const SOON = 2000;

/** How far (m) walker k is at moment t, without what this client holds them up (`lag`). */
export function wayAt(k: Pick<Walker, 'w' | 'pause'> & { sniffs?: Walker['sniffs'] }, t: number, lag = 0): number {
    const v = (k.w.speed * k.w.hurry) / 1000;
    let ms = t - k.w.start - lag;
    if (k.sniffs) for (const q of k.sniffs) {
        const over = ms - q.s / v;
        if (over <= 0) break;
        if (over < q.ms) return q.s;
        ms -= q.ms;
    }
    const s = ms * v, p = k.pause;
    return !p || s < p.s ? s : Math.max(p.s, (ms - p.ms) * v);
}

/** For how long (ms) they have stood at their stop `q` at moment t. */
export function stoodFor(k: Pick<Walker, 'w' | 'sniffs' | 'lag'>, q: Sniff, t: number): number {
    let ms = t - k.w.start - k.lag - (q.s * 1000) / (k.w.speed * k.w.hurry);
    for (const o of k.sniffs!) { if (o === q) break; ms -= o.ms; }
    return Math.max(0, Math.min(q.ms, ms));
}

/** The longest anybody can be under way (ms). */
const LONGEST = 45 * 60_000;
/** The longest way anybody walks to a bus stop (m). */
const FARTHEST = 650;
/** People planned in a frame, and network vertices looked at for routes. */
const PLAN = 150, LOOK = 500;

export class Town {
    readonly people: Person[] = [];
    readonly walkers = new Map<string, Walker>();
    readonly net: Net;
    private readonly ride: Net;
    private readonly router: Router;
    private readonly rider: Router;
    /** where the one whose route is being looked up gets on and off their bicycle */
    private on: Mount | null = null;
    private off: Mount | null = null;
    /** what it is like outside at moment t */
    weather: ((t: number) => Weather) | null = null;
    /** the level crossings here, and their closings round a moment (of this town's clock) */
    crossings: readonly Crossing[] = [];
    closings: ((t: number) => readonly Closing[]) | null = null;
    /** guests of what is on in town, by event */
    private guests = new Map<string, Walk[]>();
    /** those who take a bus or have got off one, by its call (busFolk.ts) */
    readonly riders = new Map<string, Walk[]>();
    /** the post's rounds near the player (postHere.ts) */
    readonly post = new Map<string, Walk[]>();
    /** how high the terrain is: for those who stand off the network on something (`stand.y`) */
    ground: ((x: number, z: number) => number | null) | null = null;
    /** where on the route looked up now they stop (a point of it; -1: nowhere) */
    private turn = -1;
    private day = NaN;
    private walks: Walk[] = [];
    /** the day's walks being planned, person by person (null: planned) */
    private plan: { day: number; walks: Walk[]; next: number; of: (p: Person) => Walk[] } | null = null;
    readonly person: (id: number) => Person | null;
    private looking: Walk | null = null;
    /** the vertices that walk goes by, and the route so far */
    private stops: number[] = [];
    private found: number[] = [];
    /** walks near the player that still need a route, nearest start first */
    private todo: Walk[] = [];
    /** walks that have no route, or have ended: not asked again */
    private over = new Set<string>();

    /** how many live in this town (plan.ts: Älmhult's POPULATION, a town of the region fewer) */
    readonly population: number;

    constructor(net: Net, ride: Net, population = POPULATION) {
        this.population = population;
        this.net = net;
        this.ride = ride;
        this.rider = new Router(ride);
        this.router = new Router(net);
        this.person = peopleMaker(net, LOOKS);
    }

    /** Looks for people within `view` m of (x, z) at moment `t`; drops the ones who are gone. Every half second or so. */
    refresh(t: number, x: number, z: number, view: number) {
        // a day's walks reach into the small hours of the next: the day turns at four
        const day = dayOf(t - 4 * 3_600_000);
        if (day !== this.day && this.plan?.day !== day) this.plan = { day, walks: [], next: 0, of: walksMaker(this.net, day) };
        const at: Spot = { x: 0, z: 0, yaw: 0, lift: 0, y: NaN };
        for (const [id, k] of this.walkers) {
            const s = this.along(k, t);
            // (whose bus it is has their route before they set off)
            if ((t < k.w.start - SOON && !k.w.bus) || s >= k.path.len) { this.walkers.delete(id); continue; }
            pathAt(k.path, s, at);
            // may come nearer again before long
            if (Math.hypot(at.x - x, at.z - z) > view + 250) this.walkers.delete(id);
        }
        this.todo.length = 0;
        const { net, walks } = this;
        for (let i = this.after(t - LONGEST); i < walks.length && walks[i].start <= t + SOON; i++) {
            const w = walks[i];
            if (this.walkers.has(w.id) || this.over.has(w.id)) continue;
            if (w === this.looking) continue;
            const ax = net.x[w.from], az = net.z[w.from], bx = net.x[w.to], bz = net.z[w.to];
            const d = w.span, since = Math.max(0, t - w.start) / 1000;
            // a route at most 3 times the crow's way; done by now at the latest
            if (since * w.speed > d * 3 + 150) continue;
            // within the ellipse a detour of half the way again could reach
            if (Math.hypot(ax - x, az - z) + Math.hypot(bx - x, bz - z) - 2 * view > d * 1.5 + 60) continue;
            // where they are by now, if they walk straight and somewhat slowly
            const f = Math.min(1, (since * w.speed) / (d * 1.4 + 1));
            w.near = Math.hypot(ax + (bx - ax) * f - x, az + (bz - az) * f - z);
            if (!w.via && w.near > view + d * 0.4 + 60) continue;
            this.todo.push(w);
        }
        for (const from of [this.guests, this.riders, this.post]) for (const l of from.values()) for (const w of l) {
            if ((t < w.start - SOON && !w.bus) || w === this.looking || this.walkers.has(w.id) || this.over.has(w.id)) continue;
            const v = w.via?.[0] ?? w.from;
            w.near = w.post ? roundNear(w.post, w.start, t, x, z) : Math.hypot(net.x[v] - x, net.z[v] - z);
            if (w.near < view + 100) this.todo.push(w);
        }
        this.todo.sort((a, b) => b.near! - a.near!);
    }

    /** How far to the right one keeps along `route`: hardly at all on a door's own way, down its steps and through its gate. */
    private lanes(route: number[], lane: number) {
        const out = outOf(this.net, route[0]!).length - 1, home = route.length - outOf(this.net, route[route.length - 1]!).length;
        return (k: number) => (k < out || k > home ? Math.max(-0.1, Math.min(0.1, lane)) : lane);
    }

    /** What is on in town: people gather at vertex `v` from `start` to `end`. */
    gather(on: { key: string; v: number; door: number; start: number; end: number; spots?: readonly NonNullable<Walk['stand']>[] }[]) {
        for (const key of this.guests.keys()) if (!on.some((e) => e.key === key)) this.guests.delete(key);
        for (const e of on) if (!this.guests.has(e.key)) this.guests.set(e.key, guests(this.net, this.person, e.key, e.v, e.start, e.end, this.population, e.spots));
    }

    /** A little of the work: plans the day, or looks up the next person's route. False when there is
     *  nothing left to do. Once a frame. */
    step(t: number): boolean {
        if (this.plan) { this.planSome(this.plan); return true; }
        if (!this.looking) {
            this.looking = this.todo.pop() ?? null;
            if (!this.looking) return false;
            const w = this.looking, air = this.weather?.(w.start);
            if (air) {
                if ((!w.post && staysIn(w, air)) || (w.sit && !sitsOut(w, air))) { this.looking = null; this.over.add(w.id); return true; }
                w.hurry = hurry(w, air);
            }
            this.turn = -1;
            this.stops = [...(w.via ?? []), w.to];
            this.found = [w.from];
            if (w.bike) {
                this.on = mountAt(this.net, this.ride, w.from);
                this.off = mountAt(this.net, this.ride, w.to);
                if (!this.on || !this.off) { this.looking = null; this.over.add(w.id); return true; }
                this.found = [this.on.a];
                this.stops = [this.off.b];
                this.rider.begin(this.on.a, this.off.b);
                return true;
            }
            this.router.begin(w.from, this.stops[0]);
        }
        const w = this.looking, leg = (w.bike ? this.rider : this.router).go(LOOK);
        if (leg === false) return true;
        // (a mailbox nobody can walk to: on to the next)
        if (!leg && w.post && this.stops.length > 1) {
            this.stops.shift();
            this.router.begin(this.found[this.found.length - 1]!, this.stops[0]!);
            return true;
        }
        if (leg) {
            for (let i = 1; i < leg.length; i++) this.found.push(leg[i]);
            const here = this.stops.shift()!;
            if (w.until && this.turn < 0) this.turn = this.found.length - 1;
            if (this.stops.length) { this.router.begin(here, this.stops[0]); return true; }
        }
        this.looking = null;
        const route = this.found;
        if (!leg || route.length < 2) { this.over.add(w.id); return true; }
        const laid = w.bike ? ridePath(this.net, this.ride, this.rider, this.on!, this.off!, route) : layPath(this.net, this.router, route, this.lanes(route, w.p.lane));
        // off to a place of their own by the way (the concert's lawn), and back
        const lift = w.stand?.y === undefined ? 0 : w.stand.y - (this.ground?.(w.stand.x, w.stand.z) ?? w.stand.y);
        const post = laid && w.post ? visits(laid, w.post) : null;
        const path = post ? post.path : laid && w.stand && this.turn > 0 ? detour(laid, this.turn, w.stand.x, w.stand.z, lift) : laid && w.bus?.off ? comeFrom(laid, w.stand!.x, w.stand!.z, lift) : laid;
        if (!path) { this.over.add(w.id); return true; }
        let pause = w.bike || w.bus || post || w.along === 'child' ? null : look(w.id, path);
        if (w.until && this.turn > 0) {
            const s = w.stand ? path.cum[this.turn + 1] : Math.max(1, path.cum[this.turn] - (w.back ?? 0)), o: Spot = { x: 0, z: 0, yaw: 0, lift: 0, y: NaN };
            pathAt(path, s, o);
            // to a bus: there in time however the way goes round, or not on foot at all
            if (w.bus) {
                if (s > FARTHEST) { this.over.add(w.id); return true; }
                w.start = w.bus.there - (s / (w.speed * w.hurry)) * 1000;
            }
            const v = w.via![0];
            // on a bench: facing the way it faces (seats/benches.ts); else the place they came for
            const yaw = w.stand ? w.stand.yaw : w.sit?.s ? w.sit.s[2] + Math.PI : facing(o.x, o.z, this.net.x[v], this.net.z[v]);
            pause = { s, ms: Math.max(0, w.until - w.start - (s / (w.speed * w.hurry)) * 1000), yaw };
        }
        const tracks = tracksOn(path, this.crossings, w.id, w.bike ? 0.9 : 0), dog = post ? post.stops : w.along === 'dog' && !tracks.length ? sniffs(w.id, path) : pause ? null : pauses(w, path, this.net, tracks);
        const k: Walker = { w, path, pause: dog ? null : pause, sniffs: dog, lag: 0, side: 0, yaw: NaN, tracks, slow: slowness(w.id), shut: 0, s: NaN, aboard: 0, left: 0 };
        if (k.tracks.length && this.closings) k.lag = k.shut = heldBy(k, t, this.closings(t));
        if (this.along(k, t) >= k.path.len) this.over.add(w.id);
        else this.walkers.set(w.id, k);
        return true;
    }

    /** Somebody is on their bus: gone, and not looked up again. */
    boarded(k: Walker) {
        this.over.add(k.w.id);
        this.walkers.delete(k.w.id);
    }

    /** Whoever still waits at moment t for a bus that has gone walks home. */
    missed(k: Walker, t: number) {
        if (k.pause) k.pause.ms = Math.min(k.pause.ms, Math.max(0, t - k.w.start - k.lag - (k.pause.s / (k.w.speed * k.w.hurry)) * 1000));
    }

    private planSome(plan: NonNullable<Town['plan']>) {
        for (const end = Math.min(this.population, plan.next + PLAN); plan.next < end; plan.next++) {
            const p = this.people[plan.next] ?? this.person(plan.next);
            if (!p) { plan.next = this.population; break; }
            this.people[plan.next] = p;
            for (const w of plan.of(p)) plan.walks.push(w);
        }
        if (plan.next < this.population) return;
        this.walks = seatBenches(plan.walks.sort(byStart));
        this.day = plan.day;
        this.plan = null;
        this.over.clear();
        this.todo.length = 0;
        this.looking = null;
    }

    /** How far along (m) walker k is at moment t. */
    along(k: Walker, t: number): number {
        return wayAt(k, t, k.lag);
    }

    /** Holds walker k up at moment t before a closed crossing: the crossing, or null. Never farther than where they stop
     *  for it, however long ago the last frame was (so ask last, when `lag` is settled); a bicycle slows down over its last `brake` m. */
    wait(k: Walker, t: number, brake: number): Track | null {
        const s = this.along(k, t), was = Number.isNaN(k.s) ? s : k.s;
        for (const r of k.tracks) {
            const end = r.from - 0.01;
            if (was >= r.from || s < r.from - brake) continue;
            if (!this.closings || mayGo(this.closings(t), r.id, t, k.slow) <= t) return null;
            const to = brake > 0 ? was + (s - was) * Math.max(0, Math.min(1, (end - was) / brake)) : s;
            const ms = ((s - Math.min(s, to, end)) * 1000) / (k.w.speed * k.w.hurry);
            k.lag += ms; k.shut += ms;
            return r;
        }
        return null;
    }

    /** Index of the first walk starting at or after t. */
    private after(t: number): number {
        let lo = 0, hi = this.walks.length;
        while (lo < hi) { const m = (lo + hi) >> 1; if (this.walks[m].start < t) lo = m + 1; else hi = m; }
        return lo;
    }
}
