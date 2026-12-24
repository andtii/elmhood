// The buses as the server's cars see them: places along each bus, as a player's car is one (packages/traffic people.ts
// `drives`), so that cars keep behind it, wait for it at a stop and don't drive into it. From the same plan as the
// pages draw the bus by. Pure; Velt compiles it.
import type { Spot } from '../../traffic/src/people.ts';
import { DRIVE_HALF_LEN } from '../../protocol/src/drive.ts';
import { DOOR, lengthOf, placeBus, pointAt, poseOf, schedOf, seenAt, tailFirst, type BusPose, type Line, type Live, type Place, type Point, type Prepared } from './plan.ts';

/** Places on a bus: one a car's length at its front and one at its back (between them there is no room for a car). */
const EACH = 2;
/** Their ids: under 0, so nobody's; those of another timetable `under` those of the first. */
const idOf = (trip: number, k: number, under: number) => -1 - under - (trip * EACH + k);
const at: Place = { ax: 0, az: 0, bx: 0, bz: 0 };

/** Before it backs into a street the cars after it are held so much farther behind (m), more and more over the last so many metres, and let
 *  on when it is so far in: its nose is out of the way of theirs by then. */
const ROOM = 22, FROM = 120, IN = 28;
const held: Point = { x: 0, z: 0, dx: 0, dz: 0 };

/** Where on its way the cars behind it are to keep back to, its middle `mid` along it; -1: nowhere (nothing that backs is near). */
function keptBack(l: Line, mid: number, len: number): number {
    for (let i = 0; i + 1 < l.back.length; i += 2) {
        const fold = l.back[i];
        if (mid < fold - FROM || mid > Math.min(fold + IN, l.back[i + 1])) continue;
        const at = Math.min(mid, fold), share = 1 - (fold - at) / FROM;
        return at - len / 2 - ROOM * share;
    }
    return -1;
}

/** The cars keep out of a junction that a bus drives through within so many seconds: its way that far on, a point every so many metres. */
const SOON = 5, STEP = 4;
const later: BusPose = { s: 0, v: 0, stop: -1, standing: false };

/** The places on every bus on the road at epoch ms `t`. `ahead`: where to put the way each drives next (SOON; x, z, x, z ...). */
export function busSpots(p: Prepared, t: number, live: Live, under: number = 0, ahead: number[] = []): Spot[] {
    const out: Spot[] = [];
    for (const b of seenAt(p, t, live)) {
        const trip = p.tt.trips[b.run.trip], len = lengthOf(p.tt.routes[trip.r]), line = p.lines[trip.sh];
        placeBus(line, b.s, len, b.side, at);
        const dx = at.ax - at.bx, dz = at.az - at.bz, l = Math.sqrt(dx * dx + dz * dz);
        const v = tailFirst(line, b.s, len) ? -b.pose.v : b.pose.v;
        const ux = l > 0 ? dx / l : 0, uz = l > 0 ? dz / l : 0;
        for (let k = 0; k < EACH; k++) {
            const off = (k === 0 ? 1 : -1) * (len / 2 - DRIVE_HALF_LEN);
            out.push({ id: idOf(b.run.trip, k, under), x: (at.ax + at.bx) / 2 + ux * off, z: (at.az + at.bz) / 2 + uz * off, vx: ux * v, vz: uz * v, rides: false, drives: true });
        }
        if (poseOf(schedOf(p, b.run.trip), b.run.tau + SOON * b.run.rate, later)) {
            for (let s = b.s + DOOR; s <= later.s + DOOR && later.s > b.s; s += STEP) {
                pointAt(line, s, held);
                ahead.push(held.x); ahead.push(held.z);
            }
        }
        const back = keptBack(line, b.s - (len / 2 - DOOR), len);
        if (back > 0) {
            pointAt(line, back, held);
            out.push({ id: idOf(p.tt.trips.length + b.run.trip, 0, under), x: held.x, z: held.z, vx: held.dx * Math.max(0, v), vz: held.dz * Math.max(0, v), rides: false, drives: true });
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
    /** the way every bus drives next, as it was last worked out (x, z, x, z ...) */
    ahead: number[] = [];
    private readonly under: number;

    constructor(under: number = 0) {
        this.under = under;
    }

    /** Where they are at epoch ms `t`. */
    at(p: Prepared, t: number, live: Live): Spot[] {
        const next = (Math.floor(t / BUS_STEP) + 1) * BUS_STEP;
        if (next !== this.due) {
            this.from = next - BUS_STEP === this.due ? [...this.to.values()] : busSpots(p, next - BUS_STEP, live, this.under);
            const to = new Map<number, Spot>();
            this.ahead = [];
            for (const s of busSpots(p, next, live, this.under, this.ahead)) to.set(s.id, s);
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
