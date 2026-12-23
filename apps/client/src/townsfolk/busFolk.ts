// The people at the bus stops near the player: who is on their way to one, who has got off, and stepping aboard
// (riders.ts has the rules; the walks are the townsfolk's own: town.ts, drawn by Townsfolk.tsx). A bus is where
// buses/Buses.tsx draws it, late or early as it is, so nobody waits at a door that isn't there.
import { delayAt, going, schedOf, type Going } from '@elmhood/buses';
import { BUSES_OFF, busDelays, busOffset, busPlan } from '../buses/store.ts';
import { liveBuses, type BusView } from '../buses/Buses.tsx';
import { OPEN } from '../buses/board.ts';
import { toWorld } from '../vehicles/cabin.ts';
import { heightAt } from '../world/terrain.ts';
import { openWay, roomToStand } from '../world/ground/groundRay.ts';
import { standOn } from '../world/ground/standOn.ts';
import { aboardAt, callsNear, comers, howMany, kerbVertex, leavers, paceTo, waitSpots, type Boarding, type BusTie, type Call } from './riders.ts';
import type { Town, Walker } from './town.ts';

/** The stops are looked over this often (ms). A bus nobody sees any more has left its stop after so long (s). */
const LOOK = 3000, UNSEEN = 120;
/** Those who got off are forgotten after this (ms). */
const HOME = 15 * 60_000;
/** From the bus's side: before its door, and in it (m). */
const BEFORE = 0.6, WITHIN = -0.5;
/** The kerb before a door, from the middle of the bus's way (m). */
const KERB = 1.9;
/** How far asphalt lies over the terrain (m; world/ground/roads.ts ROAD_LIFT). */
const THIN = 0.06;

let calls: Call[] = [], lookedAt = -Infinity, shift = NaN, of: Town | null = null, plan: unknown = null;
/** The kerb's vertex by stop, while the town is the same. */
const kerbs = new Map<string, number>();
const offAt = new Map<string, number>();
const G: Going = { tau: 0, rate: 1 };

function forget(town: Town | null) {
    if (town) { town.riders.clear(); for (const [id, k] of town.walkers) if (k.w.bus) town.walkers.delete(id); }
    calls = []; lookedAt = -Infinity; kerbs.clear(); offAt.clear();
}

/** Which call of its trip a bus stands at, or -1. */
function callAt(v: BusView, s: readonly number[]): number {
    if (v.frame.standing) for (let k = 0; k < s.length; k++) if (Math.abs(s[k]! - v.frame.s) < 0.5) return k;
    return -1;
}

/** Where `n` people wait for call `c` whose kerb is at vertex `v`: with room for each, and nothing in the way there or on to the
 *  bus's door (a shelter's glass, a hedge). Null: the ground isn't solid yet. */
export function spotsAt(town: Town, c: Call, v: number, n: number) {
    let sure = true;
    const { net } = town, dx = c.x - c.dz * KERB, dz = c.z + c.dx * KERB;
    const spots = waitSpots(c, n, (px, pz) => {
        const g = standOn(px, pz);
        if (!g?.sure) { sure = false; return null; }
        // (asphalt, which lies a few centimetres over the terrain, isn't in the physics everywhere)
        const y = Math.max(g.y, (heightAt(px, pz) ?? g.y) + (net.lift[v]! > 0.02 ? THIN : 0));
        return roomToStand(px, g.y, pz) && openWay(px, g.y, pz, dx, dz) && openWay(px, g.y, pz, net.x[v]!, net.z[v]!) ? y : null;
    });
    return sure ? spots : null;
}

/** Those who take the bus near (x, z), at `t` on the townsfolk's clock and `now` on the server's. Every half second. */
export function busFolk(town: Town, t: number, now: number, x: number, z: number, view: number) {
    const p = BUSES_OFF ? null : busPlan(), tb = now + busOffset();
    // another town, another timetable, or a clock that jumped (?time=): from the beginning
    if (town !== of || p !== plan || !(Math.abs(t - tb - shift) < 1500)) { forget(of === town ? town : null); of = town; plan = p; shift = t - tb; }
    if (!p) return;
    town.ground ??= heightAt;
    const live = busDelays(), people = town.population;
    const kerb = (c: Call) => {
        const id = `${schedOf(p, c.trip).stop[c.k]}`, had = kerbs.get(id);
        if (had !== undefined) return had;
        const v = kerbVertex(town.net, c);
        kerbs.set(id, v);
        return v;
    };
    if (now - lookedAt > LOOK) {
        lookedAt = now;
        calls = callsNear(p, tb, live, x, z, view + 60);
        for (const key of town.riders.keys()) {
            const came = offAt.get(key);
            if (came === undefined ? !calls.some((c) => c.id === key) : t - came > HOME) { town.riders.delete(key); offAt.delete(key); }
        }
    }
    // one stop's people at a time: whom to ask takes a millisecond or two
    for (const c of calls) {
        if (c.last || town.riders.has(c.id) || leftBy(c, tb)) continue;
        const v = kerb(c), n = v < 0 ? 0 : howMany(p, c, false), spots = n === 0 ? [] : spotsAt(town, c, v, n);
        // (its ground isn't solid yet: at the next look)
        if (!spots) continue;
        town.riders.set(c.id, spots.length ? comers(town.net, town.person, people, c, v, spots, shift) : []);
        if (spots.length) break;
    }
    for (const c of calls) {
        if (c.first || town.riders.has(`off ${c.id}`)) continue;
        const v = liveBuses.get(c.key), sc = schedOf(p, c.trip);
        if (!v || callAt(v, sc.s) !== c.k) continue;
        const into = tauOf(v, tb) - sc.arr[c.k]!, vert = into < 4 ? kerb(c) : -1;
        const list = vert < 0 ? [] : (() => {
            const s = v.model.spec, [a, b] = s.doors[1]!, door = toWorld(v.frame, s.width / 2 + WITHIN, 0, (a + b) / 2, { x: 0, y: 0, z: 0 });
            const kerbside = toWorld(v.frame, s.width / 2 + BEFORE, 0, (a + b) / 2, { x: 0, y: 0, z: 0 });
            door.y = standOn(kerbside.x, kerbside.z)?.y ?? kerbside.y;
            return leavers(town.net, town.person, people, c, vert, howMany(p, c, true), door, t - into * 1000);
        })();
        town.riders.set(`off ${c.id}`, list);
        offAt.set(`off ${c.id}`, t);
    }
}

/** Where a bus is in its timetable (s). */
const tauOf = (v: BusView, tb: number) => going(v.run.waits, (tb - v.run.base) / 1000 - v.run.shown, tb, G).tau;

/** Has the bus of a call left it, or isn't it coming at all? */
function leftBy({ key, base, k }: Pick<BusTie, 'key' | 'base' | 'k'>, tb: number): boolean {
    const p = busPlan();
    if (!p) return true;
    const live = busDelays(), trip = Number(key.slice(0, key.indexOf('|')));
    if (live.canceled.has(key) || !p.tt.trips[trip]) return true;
    const sc = schedOf(p, trip), v = liveBuses.get(key);
    if (v) return v.frame.s > sc.s[k]! + 2;
    return (tb - base) / 1000 - delayAt(live, key, tb) > sc.dep[k]! + UNSEEN;
}

/** What somebody waiting does now: `on`: on their way aboard, at x, y, z, `speed` m/s, `left` m to go; `see`: towards their bus as it comes (NaN: it doesn't yet). */
export type AtStop = Boarding & { on: boolean; speed: number; see: number };
export const atStop: AtStop = { x: 0, y: 0, z: 0, yaw: 0, left: 1, on: false, speed: 0, see: NaN };
const spot = { x: 0, y: 0, z: 0 }, before = { x: 0, y: 0, z: 0 }, within = { x: 0, y: 0, z: 0 };
/** When the doors were first seen open, by call (s of the bus's timetable). */
const opened = new WeakMap<BusView, { k: number; tau: number }>();

/** One who stands and waits for their bus, a frame of `dt` s on: fills `atStop`. False: they are aboard, and gone. */
export function waits(town: Town, k: Walker, bus: BusTie, t: number, now: number, dt: number): boolean {
    const p = busPlan(), tb = now + busOffset(), st = k.w.stand!, o = atStop;
    o.on = false; o.speed = 0; o.see = NaN; o.left = 1;
    if (!p) return true;
    const v = liveBuses.get(bus.key);
    let door = false;
    if (v) {
        const sc = schedOf(p, v.run.trip), f = v.frame;
        if (callAt(v, sc.s) === bus.k && v.open > OPEN) {
            const tau = tauOf(v, tb);
            let was = opened.get(v);
            if (!was || was.k !== bus.k) opened.set(v, was = { k: bus.k, tau });
            const time = sc.dep[bus.k]! - tau;
            // one after the other; whoever would be left behind hurries. Nobody sets off when it is about to go
            door = k.aboard > 0 ? time > 0 : time > 2 && tau - was.tau > 0.4 + bus.i * 1.25;
            if (door) { o.speed = paceTo(k.aboard > 0 ? k.left : 5, time); k.aboard += o.speed * dt; }
        } else if (!f.standing && f.s < sc.s[bus.k]! && sc.s[bus.k]! - f.s < 140) o.see = Math.atan2(st.x - f.x, st.z - f.z);
        if (k.aboard > 0) {
            const s = v.model.spec, [a, b] = s.doors[0]!, m = (a + b) / 2;
            toWorld(f, s.width / 2 + BEFORE, 0, m, before); toWorld(f, s.width / 2 + WITHIN, s.floor, m, within);
            before.y = st.y ?? before.y;
        }
    }
    // shut before they got there: back to where they stood
    if (!door && k.aboard > 0) { o.speed = 1.35; k.aboard = Math.max(0, k.aboard - 1.35 * dt); }
    if (k.aboard > 0) {
        spot.x = st.x; spot.y = st.y ?? 0; spot.z = st.z;
        aboardAt(spot, before, within, k.aboard, o);
        k.left = o.left;
        o.on = true;
        if (door && o.left < 0.03) { town.boarded(k); return false; }
        if (!door) o.yaw += Math.PI;
    } else if (leftBy(bus, tb)) town.missed(k, t);
    return true;
}
