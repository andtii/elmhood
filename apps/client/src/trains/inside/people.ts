// Who sits in a train with an inside: townsfolk (vehicles/sitters.ts), who get on and off at its stations. Which seats they have follows from the
// train, the car and the station it is at, so everybody sees the same ones. Drawn beside the car's inside (Trains.tsx), one mesh a car.
import { BufferGeometry, Mesh, type Group, type Matrix4 } from 'three';
import { insideMaterial, RIDER } from '../../vehicles/insideMaterial.ts';
import { anew, sittersGeometry, SITS, whoSits, type OnWay, type Shown, type Sitter } from '../../vehicles/sitters.ts';
import type { Car } from '../consist.ts';
import type { Plan } from '../plan.ts';
import { CLOSING } from '../ride.ts';
import { INSIDES } from './rooms.ts';
import { SEAT, type Facing, type Inside } from './plan.ts';

/** The doors are open this long after it has stopped (ms; ride.ts doorsOpen). */
const OPEN = 5000;

/** Where the train is on its way at `t`: how many of its stations are behind it, and how far into its stay at one. */
export function onItsWay(p: Plan, t: number, out: OnWay = { leg: 0, stay: -1, starts: false, ends: false }): OnWay {
    const calls = p.calls ?? [], last = calls.length - 1;
    // it begins or ends where we are told of no arrival or no departure
    const begins = !p.call.arr, stops = !p.call.dep;
    out.leg = 0; out.stay = -1; out.starts = begins; out.ends = false;
    for (const ph of p.phases) {
        if (!ph.stand || !ph.at) continue;
        const k = Math.max(0, calls.indexOf(ph.at));
        out.leg = k;
        if (t < ph.from + OPEN) return out;
        out.ends = stops && k >= last;
        if (t < ph.to) { out.stay = Math.min(1, (t - ph.from - OPEN) / Math.max(1, ph.to - CLOSING - ph.from - OPEN)); return out; }
        out.leg = k + 1;
    }
    // (everybody got off)
    if (out.ends) { out.leg = 0; out.starts = true; }
    return out;
}

/** Quarter turns to the left from -z, for a seat's way of facing in the car's frame (x forward). */
const TURNS: Record<Facing, number> = { left: 0, back: 1, right: 2, fwd: 3 };
const free = new WeakMap<Inside, number[]>();
/** The seats passengers take: all but those that fold. */
const seatsOf = (p: Inside) => free.get(p) ?? free.set(p, p.seats.flatMap((s, i) => (s.folds ? [] : [i]))).get(p)!;
/** Somebody on seat `i` of a car. */
export function sitterOn(p: Inside, i: number, look: number): Sitter {
    const s = p.seats[i]!;
    return { x: s.x, y: s.y + SEAT.high - SITS, z: s.z, look, turn: TURNS[s.face] };
}

const seatedNow = new Map<string, ReadonlySet<number>>();
/** Does a passenger of the train sit there (as far as it is drawn here)? */
export const passengerOn = (train: string, car: number, seat: number): boolean => seatedNow.get(`${train}:${car}`)?.has(seat) ?? false;

export class TrainPeople {
    private readonly live = new Map<string, Shown & { mesh: Mesh; used: number }>();
    private frame = 0;
    private readonly way: OnWay = { leg: 0, stay: -1, starts: false, ends: false };
    constructor(private readonly root: Group) {}

    /** The people of car `ci` of a train, at `m`, `away` metres from the camera. `taken`: a seat a player has. */
    push(p: Plan, ci: number, car: Car, seed: number, m: Matrix4, away: number, t: number, taken: (seat: number) => boolean) {
        const plan = INSIDES[car.type]?.plan;
        if (!plan) return;
        const key = `${p.call.id}:${ci}`, own = (seed + ci * 0.137) % 1;
        const who = whoSits(seatsOf(plan), own, onItsWay(p, t, this.way)).filter(([i]) => !taken(i)), k = who.join();
        let e = this.live.get(key);
        if (!e) {
            const mesh = new Mesh(new BufferGeometry(), insideMaterial);
            mesh.name = 'passengers';
            mesh.matrixAutoUpdate = false;
            this.root.add(mesh);
            this.live.set(key, (e = { mesh, who: '-', close: false, used: 0 }));
        }
        if (anew(e, who.map(([, w]) => w), k, away)) {
            e.mesh.geometry.dispose();
            e.mesh.geometry = sittersGeometry(who.map(([i, look]) => sitterOn(plan, i, look)), RIDER, e.close);
            seatedNow.set(key, new Set(who.map(([i]) => i)));
        }
        e.used = this.frame;
        e.mesh.matrix.copy(m);
        e.mesh.matrixWorldNeedsUpdate = true;
    }
    /** After all of a frame's: those of cars nobody looks into any more go. */
    flush() {
        for (const [k, e] of this.live) if (e.used !== this.frame) this.drop(k, e.mesh);
        this.frame++;
    }
    private drop(key: string, mesh: Mesh) { this.root.remove(mesh); mesh.geometry.dispose(); this.live.delete(key); seatedNow.delete(key); }
    dispose() { for (const [k, e] of this.live) this.drop(k, e.mesh); }
}
