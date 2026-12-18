// Snowmen in winter (pure, tested): which of the townsfolk are snowmen, when, whom they may throw a
// snowball at, and how the ball flies. A few townsfolk walk the town as snowmen from November to
// March, the lit track's ski season (elljus/track.ts `skiSeason`: by the calendar, whatever the
// weather, the owner's choice there too). Who is one follows from the resident's number, so every
// client has the same snowmen at the same places. The throwing is each client's own, at its own
// player, like the animals' reactions: gentle, rare, and never at somebody busy with something else.
import { hashString } from '@elmhood/protocol';
import { skiSeason } from '../elljus/track.ts';

/** About one resident in this many is a snowman: of Älmhult's some 6 000, about 150, of whom a
 *  handful are out at a time (on a weekday 2–14, most in the rush hours, one or two late at night). */
export const ONE_IN = 40;

/** Whether resident `pid` walks as a snowman: never one on a bicycle or with a dog, a pram or a child along. */
export function isSnowman(pid: number, bike: boolean, along: string | null | undefined): boolean {
    if (bike || along) return false;
    return hashString(`snowman ${pid}`) % ONE_IN === 0;
}

/** Whether there are snowmen on `date` (Swedish `YYYY-MM-DD`); `force` from `?snowmen=on|off`. */
export function snowSeason(date: string, force: string | null): boolean {
    if (force === 'on') return true;
    if (force === 'off') return false;
    return skiSeason(date);
}

/** What the player does now, as far as a snowman cares. */
export type Target = {
    /** the player's anim (`ON_FOOT`; anything else is skiing, skating, sitting, flying, riding a train) */
    anim: string;
    /** on a bicycle, in a bus, in a game, in a hall */
    bike: boolean; bus: boolean; game: boolean; indoors: boolean;
};

/** Standing, walking or running, breathing out in the cold (`blow`) or doing an emote (emotes/state.ts). */
export const ON_FOOT: ReadonlySet<string> = new Set(['idle', 'walk', 'run', 'blow', 'wave', 'dance', 'fart', 'beer', 'iron']);

/** Only somebody plainly on foot, outdoors and not playing anything gets a snowball. */
export function aimable(t: Target): boolean {
    if (t.bike || t.bus || t.game || t.indoors) return false;
    return ON_FOOT.has(t.anim);
}

/** How near the player must be (m), and how much higher or lower at most (m). */
export const NEAR = 4, FAR = 15, LEVEL = 2;
/** Seen within this much of where the snowman faces (rad). */
export const SEES = 1.9;
/** The first throw comes this long after the player came near (ms, and up to as long again). */
export const FIRST = 2500;
/** A snowman waits this long before its next throw (ms, and up to as long again). */
export const AGAIN = 15000;
/** No snowman throws sooner than this after any throw (ms); after a hit, longer. */
export const ANY = 7000, AFTER_HIT = 20000;

/** One snowman's own: when it may throw next (ms, performance.now()). */
export type Throwing = { next: number };
/** All of this client's snowmen: when any may throw next, and whether a ball is in the air. */
export type Throws = { next: number; flying: boolean };

/**
 * Whether a snowman throws now: the player `d` m off (`dy` higher), at `bearing` rad from where it
 * faces, may be aimed at; `r` is a draw in 0..1. Moves its and everybody's next time on when it does.
 */
export function throwsNow(me: Throwing, all: Throws, now: number, d: number, dy: number, bearing: number, aim: boolean, r: number): boolean {
    const near = aim && d >= NEAR && d <= FAR && Math.abs(dy) <= LEVEL && Math.abs(bearing) <= SEES;
    if (!near) {
        // out of reach: the next time it comes near, it waits a moment first
        if (now >= me.next) me.next = Number.NaN;
        return false;
    }
    if (Number.isNaN(me.next)) { me.next = now + FIRST * (1 + r); return false; }
    if (now < me.next || now < all.next || all.flying) return false;
    me.next = now + AGAIN * (1 + r);
    all.next = now + ANY;
    return true;
}

/** Gravity for the ball (m/s², down): a little softer than the real one, so it floats. */
export const G = 7;
/** How long a ball is in the air to `d` m (s). */
export const flight = (d: number) => 0.75 + d / 22;
/** Half the time a throw is meant to miss, by this much to the side at least (m). */
export const MISS = 0.5, WIDE = 1.3;

export type V3 = { x: number; y: number; z: number };

/** The speed to throw at from `a` to reach `b` in `t` s. */
export function launch(a: V3, b: V3, t: number, out: V3 = { x: 0, y: 0, z: 0 }): V3 {
    out.x = (b.x - a.x) / t;
    out.z = (b.z - a.z) / t;
    out.y = (b.y - a.y) / t + 0.5 * G * t;
    return out;
}

/** Where a ball thrown from `a` at `v` is `t` s later. */
export function ballAt(a: V3, v: V3, t: number, out: V3): V3 {
    out.x = a.x + v.x * t;
    out.y = a.y + v.y * t - 0.5 * G * t * t;
    out.z = a.z + v.z * t;
    return out;
}

/** Where to aim from `from` at a player whose feet are at `p` moving at `v` (m/s), the ball in the
 *  air `t` s: their chest then, or (`miss`, a draw `side` in −1..1) beside them, across the throw. */
export function aimAt(from: V3, p: V3, v: V3, t: number, miss: boolean, side: number, out: V3 = { x: 0, y: 0, z: 0 }): V3 {
    out.x = p.x + v.x * t; out.y = p.y + 1.1; out.z = p.z + v.z * t;
    if (miss) {
        const dx = out.x - from.x, dz = out.z - from.z, l = Math.hypot(dx, dz) || 1;
        const off = (WIDE + Math.abs(side)) * (side < 0 ? -1 : 1);
        out.x += (-dz / l) * off; out.z += (dx / l) * off;
        out.y -= 0.6;
    }
    return out;
}

/** Whether a ball at `b` touches a player whose feet are at `p` (a capsule 1.7 m tall, a little wider than the body: kind). */
export function touches(b: V3, p: V3): boolean {
    const y = Math.max(p.y + 0.3, Math.min(p.y + 1.4, b.y));
    return (b.x - p.x) ** 2 + (b.y - y) ** 2 + (b.z - p.z) ** 2 < 0.55 * 0.55;
}
