// A vehicle with an open deck and one gate, where every page works out for itself where it is (the boat over Möckeln, the
// balloon): what is solid of it, and the local player's ride: in by the gate, about on the deck, on a seat if it has
// any, and out where it stands. What it says, and when its gate is open, is the kind's own. Tested through both.
import { Matrix4, Vector3 } from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { clock } from '../physics/loop.ts';
import { carryPoint } from '../physics/carriers.ts';
import { MovingBoxes } from '../physics/movingBoxes.ts';
import type { PlayerBody } from '../physics/playerBody.ts';
import { remotes } from '../net/net.ts';
import { aboard, me } from '../state.ts';
import { thinColliders } from '../world/ground/groundRay.ts';
import { placeAboard, ridesAlong } from './along.ts';
import { clearOf, frameMatrix, inside, toLocal, type Cabin, type CabinFrame, type P3 } from './cabin.ts';
import { othersAboard } from './others.ts';
import { Rider, rides, type Floor, type Turn, type Vehicle } from './rider.ts';
import { offer, sayRide, sayTick, vehiclePress, type Action } from './ui.ts';

/** `from`, `to`: two corners of a box (its frame, m). */
export type Box = { from: P3; to: P3 };
/** What is solid: the floor's box, what is round it (`low`: a camera looks over it, as over a fence), and the shut gate. */
export type Solid = { floor: Box; walls: readonly Box[]; low: readonly Box[]; gate: Box };

export type DeckFrame = CabinFrame & { standing: boolean };
/** One of them: where it is this tick (`f`), and in this frame's picture (`frame`, by the kind's `drawn`). */
export type Deck<F extends DeckFrame = DeckFrame> = { key: string; f: F; frame: F; taken: Set<number>; bodies: DeckBodies | null };

export type DeckKind<D extends Deck> = {
    kind: Vehicle['kind']; icon: 'boat' | 'balloon' | 'plane'; solid: Solid; room: Cabin;
    /** solid within this of the player (m) */
    reach: number;
    all(): readonly D[]; drawn(d: D): D['frame']; next(d: D): string;
    /** which wall the gate is in: the sign of its x */
    side: 1 | -1;
    gateOpen(d: D): boolean;
    /** where one stands having got on, and got off (its frame), and how high over the world that ground is */
    on: P3; off: P3; ground(d: D, x: number, z: number): number | null;
    /** is `l` (its frame) before the gate? */
    atGate(l: P3): boolean;
    seats?: { near(l: P3, taken: Pick<ReadonlySet<number>, 'has'>): number; at(i: number): P3; up(i: number): P3 };
    /** one may leave it under way, while its gate is `open` then: `out` puts them in the air outside it */
    jump?: { open(d: D): boolean; out(b: PlayerBody, d: D): void };
    /** its size outside, when it has a roof and walls */
    shell?: ReturnType<NonNullable<Vehicle['shell']>>;
    /** it sets off with the player: what is said, and for how long (s) */
    setsOff(d: D): [string, number];
};

const taken = new Vector3();
class DeckBodies {
    private readonly boxes: MovingBoxes;
    private readonly gate: RAPIER.Collider;
    private readonly m = new Matrix4();
    private readonly low: number[] = [];
    private open = false;
    constructor(R: typeof RAPIER, world: RAPIER.World, f: CabinFrame, s: Solid) {
        this.boxes = new MovingBoxes(R, world, frameMatrix(f, this.m));
        const at = ({ from: a, to: b }: Box) => [(b.x - a.x) / 2, (b.y - a.y) / 2, (b.z - a.z) / 2, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2] as const;
        const low = (b: Box) => { const c = this.boxes.box(...at(b)); thinColliders.add(c.handle); this.low.push(c.handle); return c; };
        this.boxes.floor(...at(s.floor));
        for (const b of s.low) low(b);
        this.gate = low(s.gate);
        for (const b of s.walls) this.boxes.box(...at(b));
    }
    update(f: CabinFrame, open: boolean, dt: number, snapped: boolean) {
        this.boxes.move(frameMatrix(f, this.m), dt, snapped);
        if (open !== this.open) { this.open = open; this.gate.setEnabled(!open); }
    }
    /** Does its floor carry `b`? */
    carries(b: PlayerBody) { return b.riding !== null && b.riding === this.boxes.carrier; }
    /** Where the feet are once this tick has taken `b` along: its floor has moved already, whoever stands on it moves after (b.step). At 38 m/s that is 0.6 m. */
    feet(b: PlayerBody): Readonly<P3> { return this.carries(b) ? carryPoint(b.riding!, b.curr, taken) : b.curr; }
    dispose() { for (const c of this.low) thinColliders.delete(c); this.boxes.dispose(); }
}
export type { DeckBodies };

/** Two corners of a box, by its sides. */
export const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Box => ({ from: { x: x0, y: y0, z: z0 }, to: { x: x1, y: y1, z: z1 } });

const l: P3 = { x: 0, y: 0, z: 0 };

export class DeckRide<D extends Deck> {
    readonly rider = new Rider();
    private stood = false;
    /** the one our state says we are aboard ('': none), also when it is too far off to be there any more */
    private said = '';
    /** where the player last stood in the one they ride (its frame) */
    private readonly last: P3 = { x: 0, y: 0, z: 0 };
    constructor(private readonly k: DeckKind<D>) {
        rides({ kind: k.kind, rider: this.rider, frame: (key) => { const d = this.of(key); return d && k.drawn(d); }, next: (key) => { const d = this.of(key); return d ? k.next(d) : ''; }, letGo: () => this.letGo(), ...(k.shell ? { shell: () => k.shell } : {}) });
        ridesAlong<D>({ all: () => k.all(), key: (d) => d.key, cabin: () => k.room, frame: (d) => k.drawn(d) });
    }
    get on() { return this.rider.key !== ''; }
    of(key: string): D | undefined { return this.k.all().find((d) => d.key === key); }

    /** Before the world steps, each `f` worked out: those near the player are solid. */
    solid(R: typeof RAPIER, world: RAPIER.World, dt: number, px: number, py: number, pz: number) {
        const { k } = this;
        for (const d of k.all()) {
            const far = Math.hypot(d.f.x - px, d.f.y - py, d.f.z - pz);
            if (this.rider.key !== d.key && far > k.reach + (d.bodies ? 10 : 0)) { d.bodies?.dispose(); d.bodies = null; continue; }
            d.bodies ??= new DeckBodies(R, world, d.f, k.solid);
            d.bodies.update(d.f, k.gateOpen(d), dt, clock.snapped);
        }
    }
    drop(all: readonly D[]) { for (const d of all) { d.bodies?.dispose(); d.bodies = null; } }

    private clear(p: P3): P3 { const { wall, floor, front, rear } = this.k.room, x = wall - 0.45; return { x: Math.max(-x, Math.min(x, p.x)), y: floor, z: Math.max(front + 0.4, Math.min(rear - 0.4, p.z)) }; }
    private floor(d: D): Floor {
        const { front, rear } = this.k.room;
        return { mid: { x: 0, z: (front + rear) / 2 }, ok: ({ x, z }) => { const c = clearOf(this.k.room, { x, y: 0, z }); return c.x === x && c.z === z; }, others: () => othersAboard(d.f, this.k.room) };
    }
    /** Out of it under way. */
    private leap(b: PlayerBody, d: D) { this.k.jump!.out(b, d); sayRide('', 0); offer(this.k.icon, '', false); }

    /** The one the player is aboard or beside (within `m` of its middle). */
    near(b: PlayerBody, m: number): boolean { const { x, y, z } = b.curr; return this.on || this.k.all().some((d) => d.bodies && Math.hypot(d.f.x - x, d.f.y - y, d.f.z - z) < m); }

    /** How many others say they are aboard `key`. */
    others(key: string): number { let n = 0; for (const r of remotes.values()) if (r.samples[r.samples.length - 1]?.e.aboard?.t === key) n++; return n; }
    /** Another player has place `i` (their state says so; the server lets one player have it: seats.ts). */
    private otherOn(key: string, i: number): boolean {
        for (const r of remotes.values()) { const a = r.samples[r.samples.length - 1]?.e.aboard; if (a?.t === key && a.s === i) return true; }
        return false;
    }
    /** Our place in it, for our state: as a train's (trains/riding.ts). */
    private tell(b: PlayerBody | null, d: D | null, at = b && d && toLocal(d.f, b.curr.x, b.curr.y, b.curr.z, l)) {
        if (d && at) { aboard.at = placeAboard(d.key, at, me.yaw - d.f.yaw, this.rider.seat); this.said = d.key; }
        else if (this.said) { if (aboard.at?.t === this.said) { aboard.at = undefined; aboard.refused = false; } this.said = ''; }
    }
    /** Out of it, wherever it is: its seat is free, and our state says nothing of it. */
    private letGo() { const { rider } = this; if (rider.seat >= 0) this.of(rider.key)?.taken.delete(rider.seat); rider.forget(); this.tell(null, null); }

    /**
     * One tick of the ride, after the world has stepped (player/Player.tsx). `can`: no jump on the map under way. `full`: what
     * is said at the gate instead of letting one on (''): nobody aboard is ever put out. `waits`: the line for whoever stands
     * where it comes. True while the player sits: then the seat moves them, not their own feet.
     */
    step(b: PlayerBody, can: boolean, dt: number, walk: number, turn: Turn, waits: () => string, full: (d: D) => string = () => ''): boolean {
        const { k, rider } = this, on = this.of(rider.key), feet = on?.bodies ? on.bodies.feet(b) : b.curr, held = rider.seat >= 0 ? this.of(rider.key) : undefined;
        let d = !can ? undefined : held ?? k.all().find((q) => q.bodies && inside(k.room, toLocal(q.f, feet.x, feet.y, feet.z, l)));
        // Nobody gets out while the gate is shut. When the clock jumps (a page that stood still, a tab that was hidden, a
        // device so slow that it jumps at every picture) it has gone on: its floor takes along whoever stands on it (b.step,
        // after this), anybody else in it is put back where they stood
        const mine = can && rider.seat < 0 ? this.of(rider.key) : undefined, jumped = !!mine?.bodies && clock.snapped;
        if (mine?.bodies && (jumped || (!d && !k.gateOpen(mine)))) { d = mine; if (!jumped || !mine.bodies.carries(b)) rider.enter(b, mine.key, mine.f, clearOf(k.room, this.last)); }
        sayTick(dt);
        if (rider.key && d?.key !== rider.key) {
            const old = this.of(rider.key);
            this.letGo();
            if (old && !d && can && k.jump?.open(old)) { this.leap(b, old); return false; }   // walked out of its gate up there
        }
        if (!d) this.tell(b, null);
        let main: Action = '';
        if (d) {
            if (!rider.key) { rider.key = d.key; this.stood = d.f.standing; }
            if (this.stood && !d.f.standing) sayRide(...k.setsOff(d));
            this.stood = d.f.standing;
            if (jumped) Object.assign(l, this.last); else Object.assign(this.last, toLocal(d.f, feet.x, feet.y, feet.z, l));
            // the gate shuts on nobody: whoever stands in it is inside (leaning on it when it is shut, one's middle is 0.3 m from it)
            const { wall } = k.room;
            if (rider.seat < 0 && !jumped && !k.gateOpen(d) && l.x * k.side > wall - 0.2) rider.enter(b, d.key, d.f, clearOf(k.room, l));
            if (rider.seat < 0 && !jumped) rider.makeRoom(b, d.f, this.floor(d), walk !== 0, dt);
            if (d.f.standing) main = 'off';
            else if (k.jump?.open(d)) {
                if (vehiclePress.main) { this.letGo(); this.leap(b, d); return false; }
                main = 'jump';
            }
            if (vehiclePress.main && main) { rider.leave(b, d, k.off, (gx, gz) => k.ground(d, gx, gz)); this.tell(b, null); offer(k.icon, main, false); return false; }
            if (aboard.refused) { aboard.refused = false; rider.refused = true; sayRide('Någon annan sitter där'); }
            const s = k.seats, sits = !!s && rider.seats(b, d, rider.seat < 0 ? s.near(l, { has: (i) => d.taken.has(i) || this.otherOn(d.key, i) }) : -1, s.at, s.up, walk, dt, turn);
            offer(k.icon, main, true);
            this.tell(b, d, jumped ? this.last : undefined);
            return sits;
        }
        let no = '';
        if (can) for (const q of k.all()) {
            if (!q.f.standing || !q.bodies || !k.gateOpen(q) || !k.atGate(toLocal(q.f, feet.x, feet.y, feet.z, l))) continue;
            no = full(q);
            if (no) break;
            main = 'on';
            if (vehiclePress.main) { rider.board(b, q.key, q.f, k.on, this.floor(q)); this.stood = true; turn.set = q.f.yaw + k.side * (Math.PI / 2); main = ''; }
            break;
        }
        if (!main && !this.on) { const w = no || waits(); if (w) sayRide(w, 0.8); }
        offer(k.icon, main, this.on);
        return false;
    }
}
