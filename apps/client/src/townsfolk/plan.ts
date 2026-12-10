// Who lives in Älmhult and which walks each of them takes on a day (docs/design/townsfolk.md).
// Everything comes from the network's places, the person's number and the date, so every client
// makes the same plans. Pure, tested.
import { hashStr, rng } from '../world/nature/rand.ts';
import { at, weekend } from './clock.ts';
import type { Net, Place } from './net.ts';

/** How many people live in the town. */
export const POPULATION = 6000;
/** Nobody walks further than this, as the crow flies (m): they drive. */
export const REACH = 1200;

export type Role = 'worker' | 'home';
export type Person = {
    id: number; role: Role;
    home: Place;
    work: Place | null;
    /** m/s */
    speed: number;
    /** which figure (looks.ts) */
    look: number;
    /** m to the right of the line they walk */
    lane: number;
};
/** A walk from door to door (network vertices). */
export type Walk = { id: string; p: Person; from: number; to: number; start: number;
    /** about how far from the player now (m): whose route to look up first */ near?: number };

const away = (net: Net, a: number, b: number) => Math.sqrt((net.x[a] - net.x[b]) ** 2 + (net.z[a] - net.z[b]) ** 2);

/** One of `list`, by its weight and how near it is to vertex `v`; null when none is within reach. */
export function pickNear(net: Net, list: Place[], v: number, r: () => number, reach = REACH): Place | null {
    const u = r();
    let sum = 0;
    const weigh = (p: Place) => {
        const d = away(net, p.v, v);
        return d > reach || p.v === v ? 0 : p.w / (1 + (d / 300) * (d / 300));
    };
    for (const p of list) sum += weigh(p);
    if (sum <= 0) return null;
    let left = u * sum;
    for (const p of list) { const w = weigh(p); left -= w; if (w > 0 && left <= 0) return p; }
    return null;
}

/** Person number `id` of the town, from their number; null where there are no homes. */
export function peopleMaker(net: Net, looks: number): (id: number) => Person | null {
    const homes = net.places.filter((p) => p.k === 'home'), works = net.places.filter((p) => p.k === 'work');
    const upTo: number[] = [];
    let sum = 0;
    for (const h of homes) upTo.push(sum += h.w);
    return (id) => {
        if (!homes.length) return null;
        const r = rng(hashStr(`townsfolk:${id}`));
        const u = r() * sum;
        let lo = 0, hi = homes.length - 1;
        while (lo < hi) { const m = (lo + hi) >> 1; if (upTo[m] < u) lo = m + 1; else hi = m; }
        const home = homes[lo];
        const work = r() < 0.6 ? pickNear(net, works, home.v, r) : null;
        return { id, role: work ? 'worker' : 'home', home, work, speed: 1.15 + r() * 0.4, look: Math.floor(r() * looks), lane: 0.08 + r() * 0.24 };
    };
}

/** The walks one person takes on Swedish day `day`, in order. */
export function walksMaker(net: Net, day: number): (p: Person) => Walk[] {
    const shops = net.places.filter((p) => p.k === 'shop' || p.k === 'library');
    const food = net.places.filter((p) => p.k === 'food');
    const errands = [...shops, ...food];
    const free = weekend(day);
    return (p) => {
        const out: Walk[] = [];
        const r = rng(hashStr(`${p.id}:${day}`));
        let n = 0;
        // when they are free again (hour), and where they are
        let busy = 0, where = p.home.v;
        /** goes to `v`, setting off at `h` or as soon as the last thing is over; stays `stay` hours */
        const go = (v: number, h: number, stay: number) => {
            if (v === where) return;
            const start = Math.max(h, busy), d = away(net, where, v);
            out.push({ id: `${p.id}.${day}.${n++}`, p, from: where, to: v, start: at(day, start) });
            // there after about the way round the streets (a little more, so walks don't overlap)
            busy = start + (d * 1.9 + 60) / p.speed / 3600 + stay;
            where = v;
        };
        const outing = (h: number, to: Place | null, stay: number) => { if (to) go(to.v, h, stay); };
        const mid = () => (r() + r()) / 2;
        if (!free && p.work && r() < 0.85) {
            go(p.work.v, 6.4 + 2.5 * mid(), 1);
            if (r() < 0.5) {
                outing(11.4 + r() * 1.2, pickNear(net, r() < 0.5 ? food : errands, where, r, 900), 0.2 + r() * 0.3);
                go(p.work.v, busy, 1);
            }
            const home = 15.4 + 2.6 * mid();
            if (r() < 0.4) { outing(home, pickNear(net, shops, where, r), 0.15 + r() * 0.3); go(p.home.v, busy, 0); } else go(p.home.v, home, 0);
            if (r() < 0.2) { outing(Math.max(busy + 0.5, 17.8 + r() * 2), pickNear(net, errands, where, r), 0.3 + r() * 0.5); go(p.home.v, busy, 0); }
        } else {
            // out before lunch, or after it, or both; often to two places
            for (const [odds, from, span] of free ? [[0.5, 9.8, 2.5], [0.45, 12.5, 4]] : [[0.85, 9.2, 3], [0.8, 12.8, 5]]) {
                if (r() >= odds) continue;
                outing(from + r() * span, pickNear(net, errands, where, r), 0.2 + r() * 0.5);
                if (r() < 0.45) outing(busy, pickNear(net, errands, where, r), 0.15 + r() * 0.4);
                go(p.home.v, busy, 0.3);
            }
        }
        // out late: a few, and home again by one at night
        if (r() < (free ? 0.035 : 0.02)) { outing(Math.max(busy + 0.5, 18.5 + r() * 2), pickNear(net, food, where, r), 1.5 + r() * 2.5); go(p.home.v, busy, 0); }
        return out;
    };
}

/** Walks by when they set off. */
export const byStart = (a: Walk, b: Walk) => a.start - b.start || (a.id < b.id ? -1 : 1);
