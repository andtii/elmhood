// Whom the taxi drives, from where to where, and what it pays (docs/design/taxi.md). Pure, tested; the
// running of it is TripRun.ts's.
import { isOpen, type TownPlace, type TownTime } from '@elmhood/protocol';
import type { Graph } from '@elmhood/traffic';
import { nearestLane, type OnLane } from './lanes.ts';

/** A place one can be fetched from and driven to: its name, the lane before it, and where one stands and waits, by the kerb on the door's side. */
export type Stop = { id: string; name: string; hours: string; on: OnLane; x: number; z: number; yaw: number };
export type Trip = { from: Stop; to: Stop };

/** A door farther than this from a street isn't fetched at (m). */
const FROM_STREET = 40;
/** Whom one is asked to fetch is so near (m, as the crow flies)... */
export const FETCH = [60, 650] as const;
/** ...and wants to go so far. */
export const DRIVE = [350, 1500] as const;

/** The stops of a town: its places with a door by a street that isn't a tunnel's or a bridge's. */
export function stopsOf(g: Graph, places: readonly TownPlace[]): Stop[] {
    const out: Stop[] = [];
    for (const p of places) {
        // (nobody is fetched at a school: a taxi that picks up children isn't a game we make)
        if (!p.door || p.hours === 'off' || p.kind === 'school' || p.kind === 'preschool') continue;
        const dx = p.door.x + p.door.nx * 1.5, dz = p.door.z + p.door.nz * 1.5;
        let on = nearestLane(g, dx, dz, 0, FROM_STREET);
        if (!on) continue;
        // the lane on the door's side, whichever way it goes
        const flip = nearestLane(g, dx, dz, Math.PI, FROM_STREET);
        if (flip && flip.d < on.d) on = flip;
        const d = Math.hypot(dx - on.x, dz - on.z);
        if (d < 1) continue;
        // by the kerb, or at the door when it is nearer than that
        const out1 = Math.min(d, g.paths[on.lane]!.half + 1.4), ux = (dx - on.x) / d, uz = (dz - on.z) / d;
        out.push({ id: p.id, name: p.name, hours: p.hours, on, x: on.x + ux * out1, z: on.z + uz * out1, yaw: Math.atan2(ux, uz) });
    }
    return out;
}

const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const within = (d: number, [least, most]: readonly [number, number]) => d >= least && d <= most;

/** A trip for a taxi at `at`: between two places that are open, `last` (where the one before ended) not again at once. Null when there is none. */
export function pickTrip(stops: readonly Stop[], at: { x: number; z: number }, t: TownTime, r: () => number, last = ''): Trip | null {
    const open = stops.filter((s) => isOpen(s, t));
    const near = open.filter((s) => s.id !== last && within(apart(s, at), FETCH));
    for (let k = 0; k < 8 && near.length; k++) {
        const from = near[Math.floor(r() * near.length)]!, to = open.filter((s) => s.name !== from.name && within(apart(s, from), DRIVE));
        if (to.length) return { from, to: to[Math.floor(r() * to.length)]! };
    }
    return null;
}

/** What a trip of `m` metres pays (kr), and what a soft drive gives besides. */
export const fare = (m: number) => 10 + Math.round((m * 1.1) / 100);
export const SOFT = 5;
/** The driver's own hard braking (not the car's) a trip can have and still be soft. */
export const JOLTS = 1;

/** A distance as it is said. */
export const farText = (m: number) => (m < 950 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`);
