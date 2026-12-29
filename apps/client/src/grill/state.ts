// Whether X lights a fire here, and doing it. The server says that it burns (fires.ts), so everybody sees the same.
import { signal } from 'sigx';
import { FIRE_PLACES, FIRE_REACH, fireAt } from '@elmhood/protocol';
import { sendMessage } from '../net/net.ts';
import { fires } from './fires.ts';

export const grill = signal({ /** one stands by a fireplace that doesn't burn */ near: false });
let place = '';

export const burning = (id: string, now: number) => fireAt(fires.get(id) ?? 0, now);
/** Each look round: the player at (x, z), `up` over the ground there. */
export function lookForFire(x: number, z: number, up: number, now: number) {
    const p = up < 2 ? FIRE_PLACES.find((q) => Math.hypot(q.x - x, q.z - z) < FIRE_REACH && !burning(q.id, now)) : undefined;
    place = p?.id ?? '';
    if (grill.near !== !!p) grill.near = !!p;
}
export function lightFire() { if (place) sendMessage({ type: 'fire', place }); }
