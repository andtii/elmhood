// The people out walking near the player right now (docs/design/townsfolk.md, "Which people are drawn"):
// from the day's plans, with a route looked up for each, a little every frame. No drawing here.
import { dayOf } from './clock.ts';
import { Router, type Net } from './net.ts';
import { byStart, peopleMaker, walksMaker, POPULATION, type Person, type Walk } from './plan.ts';
import { mountAt, ridePath, type Mount } from './ride.ts';
import { layPath, pathAt, type Path, type Spot } from './walk.ts';
import { LOOKS } from './looks.ts';

/** Somebody on their way. */
export type Walker = {
    w: Walk; path: Path;
    /** this client's own: ms behind the shared walk (held up by a car), m stepped aside to the right, where they face */
    lag: number; side: number; yaw: number;
};

/** The longest anybody can be under way (ms). */
const LONGEST = 45 * 60_000;
/** People planned in a frame, and network vertices looked at for routes. */
const PLAN = 150, LOOK = 500;

export class Town {
    readonly people: Person[] = [];
    readonly walkers = new Map<string, Walker>();
    private readonly net: Net;
    private readonly ride: Net;
    private readonly router: Router;
    private readonly rider: Router;
    /** where the one whose route is being looked up gets on and off their bicycle */
    private on: Mount | null = null;
    private off: Mount | null = null;
    private day = NaN;
    private walks: Walk[] = [];
    /** the day's walks being planned, person by person (null: planned) */
    private plan: { day: number; walks: Walk[]; next: number; of: (p: Person) => Walk[] } | null = null;
    private readonly person: (id: number) => Person | null;
    private looking: Walk | null = null;
    /** the vertices that walk goes by, and the route so far */
    private stops: number[] = [];
    private found: number[] = [];
    /** walks near the player that still need a route, nearest start first */
    private todo: Walk[] = [];
    /** walks that have no route, or have ended: not asked again */
    private over = new Set<string>();

    constructor(net: Net, ride: Net) {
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
            if (s < 0 || s >= k.path.len) { this.walkers.delete(id); continue; }
            pathAt(k.path, s, at);
            // may come nearer again before long
            if (Math.hypot(at.x - x, at.z - z) > view + 250) this.walkers.delete(id);
        }
        this.todo.length = 0;
        const { net, walks } = this;
        for (let i = this.after(t - LONGEST); i < walks.length && walks[i].start <= t; i++) {
            const w = walks[i];
            if (this.walkers.has(w.id) || this.over.has(w.id)) continue;
            if (w === this.looking) continue;
            const ax = net.x[w.from], az = net.z[w.from], bx = net.x[w.to], bz = net.z[w.to];
            const d = w.span;
            // a route at most 3 times the crow's way; done by now at the latest
            if (((t - w.start) / 1000) * w.speed > d * 3 + 150) continue;
            // within the ellipse a detour of half the way again could reach
            if (Math.hypot(ax - x, az - z) + Math.hypot(bx - x, bz - z) - 2 * view > d * 1.5 + 60) continue;
            // where they are by now, if they walk straight and somewhat slowly
            const f = Math.min(1, (((t - w.start) / 1000) * w.speed) / (d * 1.4 + 1));
            w.near = Math.hypot(ax + (bx - ax) * f - x, az + (bz - az) * f - z);
            if (!w.via && w.near > view + d * 0.4 + 60) continue;
            this.todo.push(w);
        }
        this.todo.sort((a, b) => b.near! - a.near!);
    }

    /** A little of the work: plans the day, or looks up the next person's route. False when there is
     *  nothing left to do. Once a frame. */
    step(t: number): boolean {
        if (this.plan) { this.planSome(this.plan); return true; }
        if (!this.looking) {
            this.looking = this.todo.pop() ?? null;
            if (!this.looking) return false;
            const w = this.looking;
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
        if (leg) {
            for (let i = 1; i < leg.length; i++) this.found.push(leg[i]);
            const here = this.stops.shift()!;
            if (this.stops.length) { this.router.begin(here, this.stops[0]); return true; }
        }
        this.looking = null;
        const route = this.found;
        if (!leg || route.length < 2) { this.over.add(w.id); return true; }
        const path = w.bike ? ridePath(this.net, this.ride, this.rider, this.on!, this.off!, route) : layPath(this.net, this.router, route, w.p.lane);
        if (!path) { this.over.add(w.id); return true; }
        const k: Walker = { w, path, lag: 0, side: 0, yaw: NaN };
        if (this.along(k, t) >= k.path.len) this.over.add(w.id);
        else this.walkers.set(w.id, k);
        return true;
    }

    private planSome(plan: NonNullable<Town['plan']>) {
        for (const end = Math.min(POPULATION, plan.next + PLAN); plan.next < end; plan.next++) {
            const p = this.people[plan.next] ?? this.person(plan.next);
            if (!p) { plan.next = POPULATION; break; }
            this.people[plan.next] = p;
            for (const w of plan.of(p)) plan.walks.push(w);
        }
        if (plan.next < POPULATION) return;
        this.walks = plan.walks.sort(byStart);
        this.day = plan.day;
        this.plan = null;
        this.over.clear();
        this.todo.length = 0;
        this.looking = null;
    }

    /** How far along (m) walker k is at moment t. */
    along(k: Walker, t: number): number {
        return ((t - k.w.start - k.lag) / 1000) * k.w.speed;
    }

    /** Index of the first walk starting at or after t. */
    private after(t: number): number {
        let lo = 0, hi = this.walks.length;
        while (lo < hi) { const m = (lo + hi) >> 1; if (this.walks[m].start < t) lo = m + 1; else hi = m; }
        return lo;
    }
}
