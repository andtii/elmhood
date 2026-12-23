// Who lives in Älmhult and which walks each of them takes on a day (docs/design/townsfolk.md).
// Everything comes from the network's places, the person's number and the date, so every client
// makes the same plans. Pure, tested.
import { hashString, isOpen } from '@elmhood/protocol';
import { rng } from '../world/nature/rand.ts';
import { at, weekend } from './clock.ts';
import { outOf, type Net, type Place } from '@elmhood/walk';
import type { BusTie } from './riders.ts';
import type { Box } from './post.ts';

/** How many people live in Älmhult (a town of the region: as many to its homes, vite.config.ts). */
export const POPULATION = 6000;
/** How many live in a town of the region with `homes` (the summed weight of its homes, net.ts) when
 *  Älmhult's homes weigh `almhult`: as many to a home as in Älmhult, at least a few. */
export const townPopulation = (homes: number, almhult: number) => (almhult > 0 ? Math.max(20, Math.round((POPULATION * homes) / almhult)) : 20);
/** Nobody walks further than this, as the crow flies (m): they drive. */
export const REACH = 1200;
/** Those with a bicycle take it further than this, up to so far (m). */
export const FAR = 450, RIDE = 3000;
/** A bench is sat on within this distance of home (m), on this share of the outings of those at home; for 6..21 minutes, so the whole walk stays within town.ts LONGEST. */
export const BENCH_REACH = 400, BENCH_ODDS = 0.25;
/** A bench's places (seats/benches.ts BENCH_PLACES). */
export const BENCH_SEATS = 3;

export type Role = 'worker' | 'home' | 'child';
/** Who or what somebody has along (`post`: the post's trolley, post.ts). */
export type Along = 'dog' | 'pram' | 'child' | 'post';
/** What somebody carries (carry.ts): a bag from a shop, a cup from a café, a school bag. */
export type Holds = 'bag' | 'cup' | 'pack';
/** So many leave a shop with a bag, a café or the like by day with a cup (until so late, h), and go to school with a bag. */
export const BAGS = 0.75, CUPS = 0.45, CUPS_UNTIL = 16.5, PACKS = 0.9;
export type Person = {
    id: number; role: Role;
    home: Place;
    /** where they work (or go to school) */
    work: Place | null;
    dog: boolean; jogs: boolean;
    /** a small child at home: in a pram, or walked to this preschool */
    pram: boolean; preschool: Place | null;
    /** cycles where it is far */
    bikes: boolean;
    /** m/s */
    speed: number;
    /** which figure (looks.ts) */
    look: number;
    /** m to the right of the line they walk */
    lane: number;
};
/** A walk from door to door (network vertices). */
export type Walk = {
    id: string; p: Person; from: number; to: number;     start: number;
    /** the day's number, and whether it can't wait for better weather */
    day: number; must?: boolean;
    /** m/s, and how much quicker in this weather */
    speed: number; hurry: number;
    /** stands where it goes by way of until this moment (ms), `back` m short of it */
    until?: number; back?: number;
    /** by way of these vertices (a round: home again) */
    via?: number[];
    along?: Along;
    /** what they carry: from where they have been, or to school and back */
    holds?: Holds;
    /** on a bicycle (no `via`) */
    bike?: boolean;
    /** sits on this bench (by way of its vertex, until `until`), on its place `seat` (0..2; seatBenches) */
    sit?: Place; seat?: number;
    /** stands there, off the network by its vertex, facing yaw (the concert's lawn), on what is `y` high there (none: the terrain) */
    stand?: { x: number; z: number; yaw: number; y?: number };
    /** takes this bus, waiting for it at `stand`; or has got off it, by a door at `stand` (riders.ts) */
    bus?: BusTie;
    /** goes to these mailboxes, one for each of `via` (post.ts) */
    post?: readonly Box[];
    /** m as the crow flies, by way of `via` */
    span: number;
    /** about how far from the player now (m): whose route to look up first */
    near: number;
};

/** A walk with every field there, set or not. The frame reads some hundreds of walks (Townsfolk.tsx): with one shape
 *  among them all its compiled code holds and reads their numbers as they are; with a dozen it is thrown away again and
 *  again and each number read is a new object. So make walks here only, and add no field to one afterwards. */
export const walk = (w: Walk): Walk => ({
    id: w.id, p: w.p, from: w.from, to: w.to, start: w.start, day: w.day, must: w.must, speed: w.speed, hurry: w.hurry, until: w.until, back: w.back,
    via: w.via, along: w.along, holds: w.holds, bike: w.bike, sit: w.sit, seat: w.seat, stand: w.stand, bus: w.bus, post: w.post, span: w.span, near: w.near,
});

const away = (net: Net, a: number, b: number) => Math.sqrt((net.x[a] - net.x[b]) ** 2 + (net.z[a] - net.z[b]) ** 2);

/** One of `list`, by its weight and how near it is to vertex `v`; null when none is within reach. `ok`: which will do. */
export function pickNear(net: Net, list: Place[], v: number, r: () => number, reach = REACH, ok?: (p: Place, d: number) => boolean): Place | null {
    const u = r();
    let sum = 0, best: Place | null = null;
    const x: number[] = [], p: Place[] = [];
    for (const q of list) {
        if (q.v === v) continue;
        const d = away(net, q.v, v);
        if (d > reach || (ok && !ok(q, d))) continue;
        sum += q.w / (1 + (d / 300) * (d / 300));
        x.push(sum); p.push(q);
    }
    for (let i = 0; i < x.length && !best; i++) if (x[i] >= u * sum) best = p[i];
    return best;
}

/** Person number `id` of the town, from their number; null where there are no homes. */
export function peopleMaker(net: Net, looks: number): (id: number) => Person | null {
    const of = (k: Place['k']) => net.places.filter((p) => p.k === k);
    const homes = of('home'), works = of('work'), schools = of('school'), preschools = of('preschool');
    const upTo: number[] = [];
    let sum = 0;
    for (const h of homes) upTo.push(sum += h.w);
    return (id) => {
        if (!homes.length) return null;
        const r = rng(hashString(`townsfolk:${id}`));
        const u = r() * sum;
        let lo = 0, hi = homes.length - 1;
        while (lo < hi) { const m = (lo + hi) >> 1; if (upTo[m] < u) lo = m + 1; else hi = m; }
        const home = homes[lo], kind = r(), family = r(), pet = r(), jog = r();
        const p: Person = {
            id, role: 'home', home, work: null, dog: pet < 0.1, jogs: jog < 0.05, pram: false, preschool: null, bikes: false,
            speed: 1.15 + r() * 0.4, look: Math.floor(r() * looks), lane: 0.08 + r() * 0.24,
        };
        if (kind < 0.13) {
            // children go to the nearest school
            p.work = pickNear(net, schools, home.v, r, 2200);
            p.role = 'child'; p.dog = p.jogs = false;
            p.speed = 1.2 + r() * 0.35;
            p.bikes = jog < 0.35;
        } else if (kind < 0.65) {
            p.bikes = jog > 0.76;
            p.work = p.bikes ? pickNear(net, works, home.v, r, RIDE, (_, d) => d > FAR) : pickNear(net, works, home.v, r);
            if (p.work) p.role = 'worker';
            if (family < 0.07) p.preschool = pickNear(net, preschools, home.v, r);
        } else if (family < 0.08) p.pram = true;
        return p;
    };
}

/** The walks one person takes on Swedish day `day`, in order. */
export function walksMaker(net: Net, day: number): (p: Person) => Walk[] {
    const shops = net.places.filter((p) => p.k === 'shop'), food = net.places.filter((p) => p.k === 'food');
    const errands = [...shops, ...food], sports = net.places.filter((p) => p.k === 'sport');
    const homes = net.places.filter((p) => p.k === 'home'), benches = net.places.filter((p) => p.k === 'bench');
    const from = new Map<number, Place['k']>([...food, ...shops, ...net.places.filter((p) => p.k === 'school')].map((p) => [p.v, p.k]));
    const free = weekend(day), monday = (day + 3) % 7;
    const time = { day: monday, min: 0 };
    return (p) => {
        const out: Walk[] = [];
        const r = rng(hashString(`${p.id}:${day}`));
        // the benches' own draws, so that nobody else's day changes with them
        const rb = rng(hashString(`bench:${p.id}:${day}`));
        // when they are free again (hour), and where they are
        let busy = 0, where = p.home.v, shopped = false;
        const add = (to: number, start: number, span: number, speed: number, along?: Along, via?: number[], must = false) => {
            const w = walk({ id: `${p.id}.${day}.${out.length}`, p, from: where, to, start: at(day, start), day, speed, hurry: 1, span, near: 0 });
            if (must) w.must = true;
            if (along) w.along = along;
            else if (p.bikes && !via && span > FAR) { w.bike = true; w.speed = 3.1 + p.speed; }
            if (via) w.via = via;
            // (drawn from the walk's own name, so that nobody's day changes with it)
            const been = from.get(where), u = rng(hashString(`holds:${w.id}`))();
            if (where === p.home.v) shopped = false;
            if (been === 'shop' && u < BAGS) shopped = true;
            if (p.role === 'child') { if (p.work && (where === p.work.v || to === p.work.v) && rng(hashString(`pack:${p.id}`))() < PACKS) w.holds = 'pack'; }
            else if (!along && !w.bike) { if (shopped) w.holds = 'bag'; else if (been === 'food' && u < CUPS && start < CUPS_UNTIL) w.holds = 'cup'; }
            out.push(w);
            // there after about the way round the streets (a little more, so walks don't overlap)
            busy = start + (span * 1.9 + 60) / w.speed / 3600;
            where = to;
        };
        /** goes to `v`, setting off at `h` or as soon as the last thing is over; stays `stay` hours */
        const go = (v: number, h: number, stay: number, along?: Along, must = false) => {
            if (v === where) return;
            add(v, Math.max(h, busy), away(net, where, v), p.speed, along, undefined, must);
            busy += stay;
        };
        /** goes to one of `list` that is open by the time they are there, and for some minutes yet */
        const outing = (h: number, list: Place[], stay: number, along?: Along, reach = REACH) => {
            const start = Math.max(h, busy);
            const to = pickNear(net, list, where, r, reach, (q, d) => {
                if (!q.hours) return true;
                const there = start + (d * 1.9) / p.speed / 3600;
                const min = Math.floor((there % 24) * 60);
                time.day = there >= 24 ? (monday + 1) % 7 : monday;
                time.min = min;
                if (!isOpen(q as { hours: string }, time)) return false;
                time.min = Math.min(1439, min + 8);
                return isOpen(q as { hours: string }, time);
            });
            if (to) go(to.v, h, stay, along);
        };
        /** a round from home: by way of two corners, `size` m away or so, and back */
        const round = (h: number, size: number, speed: number, along?: Along) => {
            if (where !== p.home.v) return;
            const start = Math.max(h, busy), via: number[] = [];
            let v = where, span = 0;
            for (let i = 0; i < 80 && via.length < 2; i++) {
                const q = homes[Math.floor(r() * homes.length)].v, d = away(net, v, q);
                if (d < size * 0.5 || d > size * 1.2 || away(net, where, q) > size * 1.2) continue;
                // the street outside, not the door
                v = outOf(net, q).pop()!;
                via.push(v);
                span += d;
            }
            if (via.length) add(where, start, span + away(net, v, where), speed, along, via, along === 'dog');
        };
        /** out to sit on a bench near home a while, `stay` hours, and back (only in fair weather: mood.ts) */
        const sit = (h: number, stay: number) => {
            if (where !== p.home.v) return false;
            const bench = pickNear(net, benches, where, rb, BENCH_REACH);
            if (!bench) return false;
            const start = Math.max(h, busy), span = away(net, where, bench.v);
            add(where, start, span * 2, p.speed, undefined, [bench.v]);
            const w = out[out.length - 1]!;
            w.sit = bench;
            w.back = 0;
            w.until = w.start + ((span * 1.4) / p.speed + stay * 3600) * 1000;
            busy += stay;
            return true;
        };
        const mid = () => (r() + r()) / 2;

        if (p.role === 'child') {
            if (!free && p.work) {
                // there just before eight
                const d = away(net, where, p.work.v);
                go(p.work.v, Math.max(7, 7.9 - r() * 0.3 - (d * 1.4) / p.speed / 3600), 4, undefined, true);
                go(p.home.v, 13.6 + r() * 1.9, 0.5, undefined, true);
            } else busy = 9.5;
            // out to a friend's
            if (r() < (free ? 0.5 : 0.35)) {
                const friend = pickNear(net, homes, where, r, 700);
                if (friend) { go(friend.v, busy + r() * 2, 1 + r()); if (busy < 19.5) go(p.home.v, busy, 0); else out.pop(); }
            }
            return out;
        }
        if (p.dog) round(6 + r() * (free ? 3 : 1.2), 260, p.speed * 0.9, 'dog');
        else if (p.jogs && r() < 0.5 && (free || r() < 0.4)) round((free ? 8.5 : 5.9) + r() * 0.8, 900, 2.5 + r() * 0.6);

        if (!free && p.work && r() < 0.85) {
            if (p.preschool) go(p.preschool.v, 6.7 + r() * 0.9, 0.12, 'child', true);
            go(p.work.v, p.preschool ? busy : Math.max(busy, 6.4 + 2.5 * mid()), 1, undefined, true);
            if (r() < 0.5) {
                outing(11.4 + r() * 1.2, r() < 0.5 ? food : errands, 0.2 + r() * 0.3, undefined, 900);
                go(p.work.v, busy, 1);
            }
            const home = 15.4 + 2.6 * mid();
            if (p.preschool) { go(p.preschool.v, home, 0.12); go(p.home.v, busy, 0, 'child', true); }
            else { if (r() < 0.4) outing(home, shops, 0.15 + r() * 0.3); go(p.home.v, Math.max(busy, home), 0, undefined, true); }
        } else {
            // out before lunch, or after it, or both; often to two places
            const along = p.pram ? 'pram' : undefined;
            for (const [odds, from, span] of free ? [[0.5, 9.8, 2.5], [0.45, 12.5, 4]] : [[0.85, 9.2, 3], [0.8, 12.8, 5]]) {
                if (r() >= odds) continue;
                if (p.pram && r() < 0.5) { round(from + r() * span, 450, p.speed * 0.9, 'pram'); continue; }
                if (!p.pram && !p.dog && rb() < BENCH_ODDS && sit(from + rb() * span, 0.1 + rb() * 0.25)) continue;
                outing(from + r() * span, errands, 0.2 + r() * 0.5, along);
                if (r() < 0.45) outing(busy, errands, 0.15 + r() * 0.4, along);
                go(p.home.v, busy, 0.3, along);
            }
            if (p.dog) round(Math.max(busy, 14 + r() * 2), 400, p.speed * 0.9, 'dog');
        }
        // the evening
        if (p.dog) round(Math.max(busy + 0.3, 18.5 + r() * 3), 300, p.speed * 0.9, 'dog');
        else if (p.jogs && r() < 0.4) round(Math.max(busy + 0.3, 17.5 + r() * 2), 900, 2.5 + r() * 0.6);
        else if (r() < 0.15) { outing(Math.max(busy + 0.4, 17.6 + r() * 2), sports.length && r() < 0.4 ? sports : errands, 0.4 + r() * 0.7); go(p.home.v, busy, 0); }
        // out late: a few, and home again by one at night
        if (r() < (free ? 0.035 : 0.02)) { outing(Math.max(busy + 0.5, 18.5 + r() * 2), food, 1.5 + r() * 2.5); go(p.home.v, busy, 0); }
        return out;
    };
}

/** The guests of something that is on at vertex `v` from `start` to `end`: from home, to stand about there, and home again. `key`: what it is; `spots`: where
 *  each stands, off the network by `v` (else in a row on the way there). */
export function guests(net: Net, person: (id: number) => Person | null, key: string, v: number, start: number, end: number, people = POPULATION, spots?: readonly NonNullable<Walk['stand']>[]): Walk[] {
    const homes = net.places.filter((p) => p.k === 'home' && away(net, p.v, v) < 900), out: Walk[] = [];
    if (!homes.length) return out;
    const r = rng(hashString(`event:${key}`)), n = 7 + Math.floor(r() * 6);
    for (let i = 0; i < n; i++) {
        const p = person(Math.floor(r() * people)), home = homes[Math.floor(r() * homes.length)];
        const come = start - (r() * 15 - 3) * 60_000, leave = end + r() * 5 * 60_000;
        if (!p || p.role === 'child') continue;
        const span = away(net, home.v, v);
        out.push(walk({
            id: `e${key}.${i}`, p: { ...p, home, lane: r() * 1.1 - 0.5 }, from: home.v, to: home.v, via: [v], day: 0, must: true, speed: p.speed, hurry: 1,
            start: come - ((span * 1.4) / p.speed) * 1000, until: leave, back: spots ? 0 : 0.8 + i * 0.7, stand: spots?.[i % spots.length], span: span * 2, near: 0,
        }));
    }
    return out;
}

/**
 * Gives each walk to a bench (sorted by start) a place on it that nobody else sits on then; one that
 * finds the bench full is left out. Edits and returns `walks`. The same on every client.
 */
export function seatBenches(walks: Walk[]): Walk[] {
    const taken = new Map<string, number[]>();
    let n = 0;
    for (const w of walks) {
        if (w.sit) {
            const until = taken.get(w.sit.id) ?? new Array<number>(BENCH_SEATS).fill(-Infinity);
            taken.set(w.sit.id, until);
            // there a little after setting off: the earliest it may be is when it set off
            let seat = -1;
            for (let i = 0; i < BENCH_SEATS; i++) if (until[i] < w.start) { seat = i; break; }
            if (seat < 0) continue;
            until[seat] = w.until! + 60_000;
            w.seat = seat;
        }
        walks[n++] = w;
    }
    walks.length = n;
    return walks;
}

/** Walks by when they set off. */
export const byStart = (a: Walk, b: Walk) => a.start - b.start || (a.id < b.id ? -1 : 1);
