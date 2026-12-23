// The swings one can swing on: the playgrounds' larger seats (world/playgrounds.ts), each by its name, which is its seat's in the server's
// seat table too, so each is one player's at a time. Pure.
import { SWING, swingSeats } from '@elmhood/town-kit';
import { allPlay } from '../world/playgrounds.ts';
import type { Hung } from './swing.ts';

/** `angle`: the way its beam runs, as the kit has it. */
export type Place = { key: string; x: number; z: number; /** the frame's middle, whose ground it stands on */ fx: number; fz: number; angle: number };

/** Every one there is. */
export const PLACES: readonly Place[] = allPlay.filter((p) => p[0] === 'swings').flatMap(([, fx, fz, angle], i) => swingSeats(fx, fz, angle).filter((s) => !s.small).map((s, k) => ({ key: `room/swing-${i}/${k}`, x: s.x, z: s.z, fx, fz, angle })));
const byKey = new Map(PLACES.map((p) => [p.key, p]));
export const placeOf = (key: string | undefined): Place | undefined => (key?.startsWith('room/swing-') ? byKey.get(key) : undefined);

/** The two ways one can sit on it; the one nearer `yaw`. */
export function facing(p: Place, yaw: number): number {
    const one = -p.angle;
    return Math.cos(yaw - one) >= 0 ? one : one + Math.PI;
}
/** The swing as it hangs, for who looks `yaw`, over ground at `y`. */
export const hung = (p: Place, y: number, yaw: number): Hung => ({ x: p.x, y: y + SWING.beam, z: p.z, yaw: facing(p, yaw) });
