// Riding the boat, for the local player: aboard by its gate at a jetty (walking, or "Stig på"), about on the deck (its
// floor carries one: physics/movingBoxes.ts), on a bench and up, and off at the next jetty. Where the boats are is
// route.ts's, from the clock; what any vehicle does with its rider, and how the others aboard are drawn, vehicles/'s.
import type RAPIER from '@dimforge/rapier3d-compat';
import { toSwedish } from '@elmhood/protocol';
import { windSurfaceAt } from '../world/water/surface.ts';
import { serverNow } from '../net/clock.ts';
import { clock, renderTime } from '../physics/loop.ts';
import type { PlayerBody } from '../physics/playerBody.ts';
import { DECK_UP, onJetty, type Jetty } from '../swim/jetty.ts';
import { toWorld } from '../vehicles/cabin.ts';
import { box, DeckRide, type Deck } from '../vehicles/deck.ts';
import type { Turn } from '../vehicles/rider.ts';
import { atGate, benchNear, DECK, GATE_NEAR, GATE_W, GATE_Z, HALF_L, HALF_W, OFF, ON, seatAt, upAt } from './plan.ts';
import { ahead, BOATS, boatAt, byLake, comes, departures, newBoatFrame, STOPS, way, type BoatFrame } from './route.ts';

ahead.s = Number(new URLSearchParams(globalThis.location?.search ?? '').get('boat')) || 0;

/** Möckeln's level (route.test.ts holds the whole way against it). */
export const LEVEL = 136.38;
/** A boat is solid within this of the player (m), and the line about the next one shows this near its place at a jetty. */
const SOLID = 60, WAIT = 7;
/** How far off a boat is drawn (m): nobody farther from the lake has any of this. */
export const SEEN = 1200;

type Boat = Deck<BoatFrame> & { k: number };
export const boats: readonly Boat[] = Array.from({ length: BOATS }, (_, k) => ({ key: `boat${k}`, k, frame: newBoatFrame(), f: newBoatFrame(), taken: new Set<number>(), bodies: null }));
/** Where it is in this frame's picture, whoever asks first (the figures aboard are placed before the boat is drawn). */
export const drawnAt = (b: Boat): BoatFrame => boatAt(b.k, renderTime() ?? serverNow(), LEVEL, b.frame, windSurfaceAt);

/** The gate is open: lying at a jetty, or so near one that whoever goes over the side can swim in. */
export const gateOpen = (f: BoatFrame) => f.standing || f.from < GATE_NEAR;

/** The hull up to the deck, and round the deck what nobody climbs over, higher than the rail as it is drawn. */
const D = DECK, G0 = GATE_Z - GATE_W / 2, G1 = GATE_Z + GATE_W / 2, TOP = D.floor + 2.4;
const SOLID_PARTS = {
    floor: box(-HALF_W, HALF_W, D.floor - 1, D.floor, -HALF_L, HALF_L),
    low: [box(D.wall, HALF_W, D.floor, TOP, D.front, HALF_L), box(-HALF_W, -D.wall, D.floor, TOP, D.front, G0), box(-HALF_W, -D.wall, D.floor, TOP, G1, HALF_L), box(-HALF_W, HALF_W, D.floor, TOP, D.rear, HALF_L)],
    gate: box(-HALF_W, -D.wall, D.floor, TOP, G0, G1),
    walls: [box(-HALF_W, HALF_W, D.floor, TOP, -HALF_L, D.front)],     // the wheelhouse and the bow
};

/** Before the world steps: the boats near the player, solid, at this tick's time. */
export function boatTick(R: typeof RAPIER, world: RAPIER.World, dt: number, px: number, pz: number) {
    if (!byLake(px, pz, SEEN)) { if (boats[0]!.f.x < 1e9) { dropBoats(); for (const b of boats) b.f.x = b.frame.x = 1e9; } return; }
    for (const b of boats) boatAt(b.k, clock.t, LEVEL, b.f, windSurfaceAt);
    deck.solid(R, world, dt, px, LEVEL, pz);
}
export const dropBoats = () => deck.drop(boats);

const two = (n: number) => String(n).padStart(2, '0');
/** "14:20", in Älmhult. */
export const hour = (ms: number) => { const d = new Date(toSwedish(ms)); return `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`; };
const nextName = (f: BoatFrame) => STOPS[way().calls[f.next]!.stop]!.name;
const NONE: Boat[] = [];
const deck = new DeckRide<Boat>({
    kind: 'boat', icon: 'boat', solid: SOLID_PARTS, room: DECK, reach: SOLID, side: -1,
    all: () => (boats[0]!.f.x < 1e9 ? boats : NONE), drawn: drawnAt, next: (b) => `Nästa: ${nextName(b.f)}`,
    gateOpen: (b) => gateOpen(b.f), on: ON, off: OFF, ground: () => LEVEL + DECK_UP, atGate, seats: { near: benchNear, at: seatAt, up: upAt },
    // it casts off: where to, and when it is there
    setsOff: (b) => [`Nästa brygga: ${nextName(b.f)}, framme ${hour(comes(b.k, b.f.next, clock.t))}`, 7],
});
/** The local player's ride. */
export const ride = deck.rider;
export const onBoat = () => deck.on;
/** The deck at rest. The camera can take some of its heave out without
 * ever changing where the feet, rail, colliders and other riders are. */
export const STILL_DECK = LEVEL + DECK.floor;

/** The place before the boat's gate at a jetty: on its deck. */
const landing = (s: (typeof STOPS)[number], out = { x: 0, y: 0, z: 0 }) => toWorld({ x: s.at[0], y: LEVEL, z: s.at[1], yaw: Math.atan2(-s.h[0], -s.h[1]), slope: 0 }, OFF.x, DECK_UP, OFF.z, out);
const LANDINGS = STOPS.map((s) => landing(s));

/** Is the player at a boat, or where one comes? (Else the buses have the prompt.) */
export const boatNear = (b: PlayerBody): boolean => deck.near(b, HALF_L + 4) || LANDINGS.some((p) => Math.hypot(p.x - b.curr.x, p.z - b.curr.z) < WAIT);

let look = 0, line = '';
/** One tick of the player's ride (vehicles/deck.ts). True while they sit. */
export function boatStep(b: PlayerBody, can: boolean, dt: number, walk: number, turn: Turn): boolean {
    look -= dt;
    return deck.step(b, can, dt, walk, turn, () => {
        // waiting on the jetty: when the next one goes
        if (look > 0) return line;
        look = 0.5;
        const p = b.curr, k = LANDINGS.findIndex((q) => Math.hypot(q.x - p.x, q.z - p.z) < WAIT && Math.abs(q.y - p.y) < 1), d = k < 0 ? null : departures(k, clock.t)[0]!;
        return (line = d ? `Båten till ${STOPS[d.to.at(-1)!]!.name} går ${hour(d.at)}` : '');
    });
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
