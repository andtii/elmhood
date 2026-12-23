// The buses as the server's cars see them: places along each bus, as a player's car is one (packages/traffic people.ts
// `drives`), so that cars keep behind it, wait for it at a stop and don't drive into it. From the same plan as the
// pages draw the bus by. Pure; Velt compiles it.
import type { Spot } from '../../traffic/src/people.ts';
import { DRIVE_HALF_LEN } from '../../protocol/src/drive.ts';
import { lengthOf, placeBus, seenAt, tailFirst, type Live, type Place, type Prepared } from './plan.ts';

/** Places on a bus: one a car's length at its front and one at its back (between them there is no room for a car). */
const EACH = 2;
/** Their ids: under 0, so nobody's. */
const idOf = (trip: number, k: number) => -1 - (trip * EACH + k);
const at: Place = { ax: 0, az: 0, bx: 0, bz: 0 };

/** The places on every bus on the road at epoch ms `t`. */
export function busSpots(p: Prepared, t: number, live: Live): Spot[] {
    const out: Spot[] = [];
    for (const b of seenAt(p, t, live)) {
        const trip = p.tt.trips[b.run.trip], len = lengthOf(p.tt.routes[trip.r]), line = p.lines[trip.sh];
        placeBus(line, b.s, len, b.side, at);
        const dx = at.ax - at.bx, dz = at.az - at.bz, l = Math.sqrt(dx * dx + dz * dz);
        const v = tailFirst(line, b.s, len) ? -b.pose.v : b.pose.v;
        const ux = l > 0 ? dx / l : 0, uz = l > 0 ? dz / l : 0;
        for (let k = 0; k < EACH; k++) {
            const off = (k === 0 ? 1 : -1) * (len / 2 - DRIVE_HALF_LEN);
            out.push({ id: idOf(b.run.trip, k), x: (at.ax + at.bx) / 2 + ux * off, z: (at.az + at.bz) / 2 + uz * off, vx: ux * v, vz: uz * v, rides: false, drives: true });
        }
    }
    return out;
}

/** Every bus's place is worked out this often (ms); between two such moments it goes evenly from the one to the other. */
export const BUS_STEP = 500;

/** The places on the buses, a tick at a time: worked out twice a second, as working them out costs the server more than
 *  the cars' keeping clear of them. */
export class BusPlaces {
    private from: Spot[] = [];
    private to: Map<number, Spot> = new Map<number, Spot>();
    /** when `to` is (a whole number of BUS_STEPs) */
    private due: number = -1;

    /** Where they are at epoch ms `t`. */
    at(p: Prepared, t: number, live: Live): Spot[] {
        const next = (Math.floor(t / BUS_STEP) + 1) * BUS_STEP;
        if (next !== this.due) {
            this.from = next - BUS_STEP === this.due ? [...this.to.values()] : busSpots(p, next - BUS_STEP, live);
            const to = new Map<number, Spot>();
            for (const s of busSpots(p, next, live)) to.set(s.id, s);
            this.to = to;
            this.due = next;
        }
        const f = 1 - (next - t) / BUS_STEP, out: Spot[] = [];
        for (const a of this.from) {
            const b = this.to.get(a.id);
            if (b === undefined) continue;
            const x = a.x + (b.x - a.x) * f, z = a.z + (b.z - a.z) * f;
            out.push({ id: a.id, x, z, vx: a.vx + (b.vx - a.vx) * f, vz: a.vz + (b.vz - a.vz) * f, rides: false, drives: true });
        }
        return out;
    }
}
