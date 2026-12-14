// Riding a train between the towns: the rules, pure (tested in ride.test.ts). riding.ts runs them for
// the local player each physics tick. A rider sits in the train everybody sees (the shared plan,
// carPose.ts), gets on and off only where there is ground (a platform of a town with tiles), and is
// put off at the last such station on the train's way.
import { LINE_STATIONS, RIDE_ANIM, runs, type TrainCall } from '@elmhood/protocol';

/** A rider's `anim` (the protocol's): others don't draw them or bump into them, cars and people don't stop for them. */
export { RIDE_ANIM };
/** Faster than this (m/s) the train is taking up time where nothing is drawn: the picture fades out. */
export const FADE_V = 70;
/** Doors at least this open let people through (Trains.tsx draws them by the same ease). */
export const OPEN = 0.6;
/** Within this of a door (m, out from the car's side) a player may get on. */
export const DOOR_REACH = 2.6;

/** Where each station is along the line (m, north +): Älmhult at 0. */
const STATION_S = new Map<string, number>([['Älmhult', 0], ...LINE_STATIONS.map((s) => [s.name, s.s] as [string, number])]);

export type RideStop = { station: string; s: number };

const stops = (c: TrainCall | undefined) => !!c && !c.canceled && !c.pass;

/**
 * The stations where a rider of this train can get on or off, in the order it calls at them: Älmhult
 * (`c`, its call there) and the line's stations whose boards say it stops (`others`, its call at each
 * by station), those with ground only (`built`). Not past Älmhult where it starts or ends there.
 */
export function rideStops(c: TrainCall, others: ReadonlyMap<string, TrainCall>, built: (station: string) => boolean): RideStop[] {
    const north = c.dir === 'N' || (c.dir !== 'S' && parseInt(c.ident, 10) % 2 === 0);
    const out: RideStop[] = [];
    // (a cancelled one that was already leaving stands there still: those in it can get off)
    if (runs(c) && !c.pass && built('Älmhult')) out.push({ station: 'Älmhult', s: 0 });
    for (const [station, sc] of others) {
        const s = STATION_S.get(station);
        if (s == null || !stops(sc) || !built(station)) continue;
        // a train that starts in Älmhult wasn't before it; one that ends there goes no farther
        const before = north ? s < 0 : s > 0;
        if (before && c.arr == null) continue;
        if (!before && c.dep == null) continue;
        out.push({ station, s });
    }
    return out.sort((a, b) => (north ? a.s - b.s : b.s - a.s));
}

/** May one get on here? Only when the train calls at a station with ground after this one. */
export function canBoard(list: RideStop[], here: string): boolean {
    const i = list.findIndex((s) => s.station === here);
    return i >= 0 && i < list.length - 1;
}

/** Why one may not get on now, or '' when one may: nobody in a game (a lobby too) gets on, since a
 *  round starting between the towns would leave them there, where no jump is allowed. */
export function boardingRefused(inGame: boolean): string {
    return inGame ? 'Inte medan du är med i ett spel' : '';
}

/** A car and door index kept within what the train has now (its plan is made anew when the board changes). */
export function within(car: number, door: number, cars: number, doors: (car: number) => number): { car: number; door: number } {
    const c = Math.max(0, Math.min(car, cars - 1));
    return { car: c, door: Math.max(0, Math.min(door, doors(c) - 1)) };
}

/** Is `here` the last station on the way where a rider can get off (everybody is put off there)? */
export function lastStop(list: RideStop[], here: string): boolean {
    return list.length > 0 && list[list.length - 1]!.station === here;
}

/** What a rider is told when the ride ends at `here` (the last station on its way with ground: `staying`
 *  'off'): arrived, if they got on `from` another station; else they only looked in, and stay. `ends`: so does the train. */
export function putOffNote(here: string, from: string, ends = false): string {
    if (ends && from === here) return `Tåget slutar i ${here} – du står kvar`;
    return from === here ? `Tåget går nu – du står kvar i ${here}` : `Du är framme i ${here}`;
}

/** The doors begin to close this long before the train leaves (ms; `doorsOpen`), and how long before that one is told. */
export const CLOSING = 8000, TOLD = 20000;
/** For somebody in a train standing at a station from where it goes on to none with ground: stay a while, be told, get off now. */
export function staying(goesOn: boolean, until: number): 'stay' | 'told' | 'off' {
    return goesOn || until > CLOSING + TOLD ? 'stay' : until > CLOSING + 400 ? 'told' : 'off';
}

/** How open the doors are, 0..1, `since` ms after the train stopped and `until` ms before it leaves. */
export function doorsOpen(since: number, until: number): number {
    const ease = (x: number) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
    return ease((since - 4000) / 1500) * ease((until - 6500) / 1500);
}

/** What the rider sees now. `posed`: the train is somewhere on the plan at this moment. */
export type RideView = 'ride' | 'fade';
/**
 * Riding on (`ride`), or the picture faded out (`fade`): while the train takes up time faster than
 * FADE_V where nothing is drawn, and while the plan has no place for it (it lost its run before
 * Älmhult, onLine's "no room": it comes back when the train is in Älmhult).
 */
export function rideView(posed: boolean, v: number): RideView {
    return posed && v <= FADE_V ? 'ride' : 'fade';
}

/** Is the ride over without the train: gone from the board, cancelled, or past its plan's end? */
export function rideLost(planned: boolean, cancelled: boolean, t: number, t1: number): boolean {
    return !planned || cancelled || t > t1;
}

type P2 = { x: number; z: number };

/** The distance from p to the segment a-b. */
function toSegment(p: P2, a: readonly [number, number], b: readonly [number, number]): number {
    const ex = b[0] - a[0], ez = b[1] - a[1], L2 = ex * ex + ez * ez || 1;
    const u = Math.max(0, Math.min(1, ((p.x - a[0]) * ex + (p.z - a[1]) * ez) / L2));
    return Math.hypot(p.x - a[0] - u * ex, p.z - a[1] - u * ez);
}

/** Which of two points beside a door (left, right) is on the platform: the one nearer a platform's middle line. */
export function platformSide(left: P2, right: P2, platforms: readonly { a: readonly [number, number]; b: readonly [number, number] }[]): 0 | 1 {
    let l = Infinity, r = Infinity;
    for (const p of platforms) { l = Math.min(l, toSegment(left, p.a, p.b)); r = Math.min(r, toSegment(right, p.a, p.b)); }
    return r < l ? 1 : 0;
}

/**
 * Which way one looks on the platform after getting off at `p`: along the train (its axis `ux`, `uz`),
 * towards `to` (the way off the platform), so that the camera behind one's back isn't in the train.
 */
export function offYaw(p: P2, ux: number, uz: number, to: P2): number {
    const s = (to.x - p.x) * ux + (to.z - p.z) * uz < 0 ? -1 : 1;
    return Math.atan2(-ux * s, -uz * s);
}

/** The middle of a station's first platform, where one is put after a ride that ended without the train. */
export function stationSpot(platforms: readonly { station?: string; a: readonly [number, number]; b: readonly [number, number] }[], station: string): P2 | null {
    const p = platforms.find((q) => (q.station ?? 'Älmhult') === station);
    return p ? { x: (p.a[0] + p.b[0]) / 2, z: (p.a[1] + p.b[1]) / 2 } : null;
}

/**
 * Whom the voice calls (voice/mesh.ts): riders call riders, and somebody on foot only while the
 * rider's train stands (at 44 m/s a rider is near people by the track for a few seconds).
 */
export function voiceTogether(meRides: boolean, meStill: boolean, themRides: boolean, themStill: boolean): boolean {
    if (meRides === themRides) return true;
    return meRides ? meStill : themStill;
}
