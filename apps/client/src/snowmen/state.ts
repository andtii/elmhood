// The snowmen near the player, as the townsfolk hand them over each frame (townsfolk/Townsfolk.tsx
// walks them like everybody else and leaves the drawing to Snowmen.tsx), and this client's throws.
// Plain data in a pool that only grows, like the folk sounds' list.
import { wrapAngle } from '@elmhood/protocol';
import { me } from '../state.ts';
import { FOOT } from '../physics/playerBody.ts';
import { throwsNow, type Throwing, type Throws } from './rules.ts';

export type Snowman = {
    /** the walk's id, and the resident's number (their scarf and hat) */
    key: string; pid: number;
    /** feet, where it faces (rad), how fast it goes (m/s), m from the player, how big (in and out of doors), a child's */
    x: number; y: number; z: number; yaw: number; speed: number; d: number; size: number; child: boolean;
    /** turned to somebody (waving back, or throwing) since this moment (performance.now() ms; 0: not) */
    wave: number;
};

/** How long a snowman stands turned to the player when it throws (ms): `WAVING` in Townsfolk.tsx. */
export const TURNED = 1700;

const query = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('snowmen');

export const snowmen = {
    /** the season (rules.ts `snowSeason`), set each frame by Snowmen.tsx */
    on: false,
    /** `?snowmen=on|off` holds the season whatever the date */
    force: query === 'on' || query === 'off' ? query : null,
    /** whether the player may be thrown at now (rules.ts `aimable`) */
    aim: false,
    n: 0, items: [] as Snowman[],
    throws: { next: 0, flying: false } as Throws,
    /** each one's next throw, by the walk's id */
    own: new Map<string, Throwing>(),
    /** throws begun (ms) and not yet let go, by the walk's id */
    begun: new Map<string, number>(),
    /** hits so far (for the probe) */
    hits: 0, thrown: 0,
};

/**
 * Hands a snowman over for drawing; true when it begins a throw at the player now (then the caller
 * turns it to them and holds it still, as for a wave).
 */
export function snowmanPush(key: string, pid: number, x: number, y: number, z: number, yaw: number, speed: number, d: number, size: number, child: boolean, wave: number, ms: number): boolean {
    const it = snowmen.items[snowmen.n] ??= { key: '', pid: 0, x: 0, y: 0, z: 0, yaw: 0, speed: 0, d: 0, size: 1, child: false, wave: 0 };
    snowmen.n++;
    it.key = key; it.pid = pid; it.x = x; it.y = y; it.z = z; it.yaw = yaw; it.speed = speed; it.d = d; it.size = size; it.child = child; it.wave = wave;
    if (size < 0.9 || ms < wave + TURNED) return false;
    let own = snowmen.own.get(key);
    if (!own) snowmen.own.set(key, own = { next: Number.NaN });
    const p = me.position, bearing = wrapAngle(Math.atan2(x - p.x, z - p.z) - yaw);
    if (!throwsNow(own, snowmen.throws, ms, d, p.y - FOOT - y, bearing, snowmen.aim, Math.random())) return false;
    snowmen.begun.set(key, ms);
    it.wave = ms;
    return true;
}
