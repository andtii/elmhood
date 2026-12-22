// Riding the boat, for the local player: aboard by its gate at a jetty (walking, or "Stig på"), about on the deck (its
// floor carries one: physics/movingBoxes.ts), on a bench and up, and off at the next jetty. Where the boats are is
// route.ts's, from the clock; what any vehicle does with its rider, and how the others aboard are drawn, vehicles/'s.
import { Matrix4 } from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { toSwedish } from '@elmhood/protocol';
import { serverNow } from '../net/clock.ts';
import { clock, renderTime } from '../physics/loop.ts';
import { MovingBoxes } from '../physics/movingBoxes.ts';
import type { PlayerBody } from '../physics/playerBody.ts';
import { remotes } from '../net/net.ts';
import { aboard, me } from '../state.ts';
import { DECK_UP, onJetty, type Jetty } from '../swim/jetty.ts';
import { placeAboard, ridesAlong } from '../vehicles/along.ts';
import { frameMatrix, inside, toLocal, toWorld } from '../vehicles/cabin.ts';
import { Rider, rides, type Turn } from '../vehicles/rider.ts';
import { offer, sayRide, sayTick, vehiclePress, type Action } from '../vehicles/ui.ts';
import { thinColliders } from '../world/ground/groundRay.ts';
import { atGate, benchNear, DECK, GATE_NEAR, GATE_W, GATE_Z, HALF_L, HALF_W, OFF, ON, seatAt, upAt } from './plan.ts';
import { ahead, BOATS, boatAt, byLake, comes, departures, newBoatFrame, STOPS, way, type BoatFrame } from './route.ts';

ahead.s = Number(new URLSearchParams(globalThis.location?.search ?? '').get('boat')) || 0;

/** Möckeln's level (route.test.ts holds the whole way against it). */
export const LEVEL = 136.38;
/** A boat is solid within this of the player (m), and the line about the next one shows this near its place at a jetty. */
const SOLID = 60, WAIT = 7;
/** How far off a boat is drawn (m): nobody farther from the lake has any of this. */
export const SEEN = 1200;

type Boat = { key: string; k: number; /** where it is drawn, and this tick */ frame: BoatFrame; f: BoatFrame; taken: Set<number>; bodies: Bodies | null };
export const boats: readonly Boat[] = Array.from({ length: BOATS }, (_, k) => ({ key: `boat${k}`, k, frame: newBoatFrame(), f: newBoatFrame(), taken: new Set<number>(), bodies: null }));
/** Where it is in this frame's picture, whoever asks first (the figures aboard are placed before the boat is drawn). */
export const drawnAt = (b: Boat): BoatFrame => boatAt(b.k, renderTime() ?? serverNow(), LEVEL, b.frame);
const boatOf = (key: string) => boats.find((b) => b.key === key);

/** The gate is open: lying at a jetty, or so near one that whoever goes over the side can swim in. */
export const gateOpen = (f: BoatFrame) => f.standing || f.from < GATE_NEAR;

/** What is solid of it: the hull up to the deck, and round the deck what nobody climbs over, higher than the rail as it is drawn. */
class Bodies {
    private readonly boxes: MovingBoxes;
    private readonly gate: RAPIER.Collider;
    private readonly m = new Matrix4();
    private readonly low: number[] = [];
    private open = false;
    constructor(R: typeof RAPIER, world: RAPIER.World, f: BoatFrame) {
        this.boxes = new MovingBoxes(R, world, frameMatrix(f, this.m));
        const D = DECK, h = 1.2, y = D.floor + h, T = (HALF_W - D.wall) / 2, x = D.wall + T, g0 = GATE_Z - GATE_W / 2, g1 = GATE_Z + GATE_W / 2;
        this.boxes.floor(HALF_W, 0.5, HALF_L, 0, D.floor - 0.5, 0);
        // (a camera looks over the rail: it passes what fences it passes, world/ground/groundRay.ts)
        const low = (c: RAPIER.Collider) => { thinColliders.add(c.handle); this.low.push(c.handle); return c; };
        const side = (sx: number, z0: number, z1: number) => low(this.boxes.box(T, h, (z1 - z0) / 2, sx * x, y, (z0 + z1) / 2));
        side(1, D.front, HALF_L);
        side(-1, D.front, g0); side(-1, g1, HALF_L);
        this.gate = side(-1, g0, g1);
        low(this.boxes.box(HALF_W, h, (HALF_L - D.rear) / 2, 0, y, (HALF_L + D.rear) / 2));
        this.boxes.box(HALF_W, h, (HALF_L + D.front) / 2, 0, y, (D.front - HALF_L) / 2);     // the wheelhouse and the bow
    }
    update(f: BoatFrame, dt: number, snapped: boolean) {
        this.boxes.move(frameMatrix(f, this.m), dt, snapped);
        const open = gateOpen(f);
        if (open !== this.open) { this.open = open; this.gate.setEnabled(!open); }
    }
    dispose() { for (const c of this.low) thinColliders.delete(c); this.boxes.dispose(); }
}

/** Before the world steps: the boats near the player, solid, at this tick's time. */
export function boatTick(R: typeof RAPIER, world: RAPIER.World, dt: number, px: number, pz: number) {
    if (!byLake(px, pz, SEEN)) { if (boats[0]!.f.x < 1e9) { dropBoats(); for (const b of boats) b.f.x = b.frame.x = 1e9; } return; }
    for (const b of boats) {
        boatAt(b.k, clock.t, LEVEL, b.f);
        const d = Math.hypot(b.f.x - px, b.f.z - pz), on = ride.key === b.key;
        if (!on && d > SOLID + (b.bodies ? 10 : 0)) { b.bodies?.dispose(); b.bodies = null; continue; }
        b.bodies ??= new Bodies(R, world, b.f);
        b.bodies.update(b.f, dt, clock.snapped);
    }
}
export function dropBoats() { for (const b of boats) { b.bodies?.dispose(); b.bodies = null; } }

/** The local player's ride. */
export const ride = new Rider();
export const onBoat = () => ride.key !== '';
const two = (n: number) => String(n).padStart(2, '0');
/** "14:20", in Älmhult. */
export const hour = (ms: number) => { const d = new Date(toSwedish(ms)); return `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`; };
const nextName = (f: BoatFrame) => STOPS[way().calls[f.next]!.stop]!.name;
rides({ kind: 'boat', rider: ride, frame: (key) => { const b = boatOf(key); return b && drawnAt(b); }, next: (key) => { const b = boatOf(key); return b ? `Nästa: ${nextName(b.f)}` : ''; } });
ridesAlong<Boat>({
    all: () => (boats[0]!.frame.x < 1e9 ? boats : []), key: (b) => b.key, cabin: () => DECK, frame: drawnAt,
});
/** Another player has place `i` on the boat's benches (their state says so; the server lets one player have it: seats.ts). */
function otherOn(key: string, i: number): boolean {
    for (const r of remotes.values()) { const a = r.samples[r.samples.length - 1]?.e.aboard; if (a?.t === key && a.s === i) return true; }
    return false;
}
/** Our place in it, for our state: as a train's (trains/riding.ts). */
function tell(b: PlayerBody, q: Boat | null) {
    if (q) { toLocal(q.f, b.curr.x, b.curr.y, b.curr.z, l); aboard.at = placeAboard(q.key, l, me.yaw - q.f.yaw, ride.seat); }
    else if (boatOf(aboard.at?.t ?? '')) { aboard.at = undefined; aboard.refused = false; }
}
const l = { x: 0, y: 0, z: 0 };

/** The place before the boat's gate at a jetty: on its deck. */
const landing = (s: (typeof STOPS)[number], out = { x: 0, y: 0, z: 0 }) => toWorld({ x: s.at[0], y: LEVEL, z: s.at[1], yaw: Math.atan2(-s.h[0], -s.h[1]), slope: 0 }, OFF.x, DECK_UP, OFF.z, out);
const LANDINGS = STOPS.map((s) => landing(s));

/** Is the player at a boat, or where one comes? (Else the buses have the prompt.) */
export function boatNear(b: PlayerBody): boolean {
    const { x, z } = b.curr;
    return onBoat() || boats.some((q) => q.bodies && Math.hypot(q.f.x - x, q.f.z - z) < HALF_L + 4) || LANDINGS.some((p) => Math.hypot(p.x - x, p.z - z) < WAIT);
}

let lay = false, look = 0;
/**
 * One tick of the player's ride, after the world has stepped (player/Player.tsx). `can`: no jump on the map under way.
 * True while the player sits: then the bench moves them, not their own feet.
 */
export function boatStep(b: PlayerBody, can: boolean, dt: number, walk: number, turn: Turn): boolean {
    const feet = b.curr;
    const held = ride.seat >= 0 ? boatOf(ride.key) : undefined;
    const s = !can ? undefined : held ?? boats.find((q) => q.bodies && inside(DECK, toLocal(q.f, feet.x, feet.y, feet.z, l)));
    sayTick(dt);
    if (ride.key && s?.key !== ride.key) { const old = boatOf(ride.key); if (old && ride.seat >= 0) old.taken.delete(ride.seat); ride.forget(); }
    if (!s) tell(b, null);
    let main: Action = '';
    if (s) {
        if (!ride.key) { ride.key = s.key; lay = s.f.standing; }
        // it casts off: where to, and when it is there
        if (lay && !s.f.standing) sayRide(`Nästa brygga: ${nextName(s.f)}, framme ${hour(comes(s.k, s.f.next, clock.t))}`, 7);
        lay = s.f.standing;
        toLocal(s.f, feet.x, feet.y, feet.z, l);
        // the gate shuts on nobody: whoever stands in it is inside
        if (ride.seat < 0 && !gateOpen(s.f) && l.x < -DECK.wall + 0.3) ride.enter(b, s.key, s.f, { x: -DECK.wall + 0.45, y: DECK.floor, z: l.z });
        if (s.f.standing) main = 'off';
        if (vehiclePress.main && main) { ride.leave(b, s, OFF, () => LEVEL + DECK_UP); tell(b, null); offer('boat', main, false); return false; }
        if (aboard.refused) { aboard.refused = false; ride.refused = true; sayRide('Någon annan sitter där'); }
        const on = ride.seats(b, s, ride.seat < 0 ? benchNear(l, { has: (i) => s.taken.has(i) || otherOn(s.key, i) }) : -1, seatAt, upAt, walk, dt, turn);
        offer('boat', main, true);
        tell(b, s);
        return on;
    }
    if (can) for (const q of boats) {
        if (!q.f.standing || !q.bodies || !atGate(toLocal(q.f, feet.x, feet.y, feet.z, l))) continue;
        main = 'on';
        if (vehiclePress.main) { ride.enter(b, q.key, q.f, ON); lay = true; turn.set = q.f.yaw - Math.PI / 2; main = ''; }
        break;
    }
    // waiting on the jetty: when the next one goes
    if (!main && !onBoat() && (look -= dt) <= 0) {
        look = 0.5;
        const k = LANDINGS.findIndex((p) => Math.hypot(p.x - feet.x, p.z - feet.z) < WAIT && Math.abs(p.y - feet.y) < 1), d = k < 0 ? null : departures(k, clock.t)[0]!;
        if (d) sayRide(`Båten till ${STOPS[d.to.at(-1)!]!.name} går ${hour(d.at)}`, 0.8);
    }
    offer('boat', main, onBoat());
    return false;
}

/** The boats' decks as a swimmer meets them (swim/state.ts): a jetty that goes, and its top. */
export function* decksAfloat(): Generator<{ j: Jetty; top: number }> {
    for (const b of boats) {
        if (!b.bodies) continue;
        const f = b.f, dx = -Math.sin(f.yaw), dz = -Math.cos(f.yaw);
        yield { j: { x: f.x - dx * HALF_L, z: f.z - dz * HALF_L, yaw: f.yaw, len: HALF_L - DECK.front, wid: 2 * HALF_W }, top: f.y + DECK.floor };
    }
}
/** Where the sign stands: on land beside the jetty's foot, facing whoever comes. */
export const signSpot = (first: Jetty): [number, number] => onJetty(first, -0.8, first.wid / 2 + 0.9);

/** For the probe. */
export const boatProbe = () => ({
    ride: { key: ride.key, seat: ride.seat }, boats: boats.map((b) => ({ key: b.key, x: b.f.x, y: b.f.y, z: b.f.z, yaw: b.f.yaw, v: b.f.v, standing: b.f.standing, from: b.f.from, next: nextName(b.f), solid: !!b.bodies, gate: gateOpen(b.f) })),
    stops: STOPS.map((s, k) => ({ name: s.name, land: LANDINGS[k], next: departures(k, serverNow()).map((d) => ({ at: d.at, to: d.to.map((q) => STOPS[q]!.name) })) })),
});
