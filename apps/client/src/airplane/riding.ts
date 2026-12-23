// The jump plane as it is now, and the local player's ride in it: in by its door on the field, on a seat or about in the cabin, and out
// where it stands again (vehicles/deck.ts), or out of the open door up there: then the parachute has them (glide/). When it flies and where it is: flight.ts, from the clock and the forecast.
import type RAPIER from '@dimforge/rapier3d-compat';
import type { PerspectiveCamera, Vector3 } from 'three';
import { hour } from '../boat/riding.ts';
import { serverNow } from '../net/clock.ts';
import { clock, renderTime } from '../physics/loop.ts';
import type { PlayerBody } from '../physics/playerBody.ts';
import { skyJump } from '../glide/ui.ts';
import { toWorld } from '../vehicles/cabin.ts';
import { DeckRide, type Deck } from '../vehicles/deck.ts';
import { camWithin, type Turn } from '../vehicles/rider.ts';
import { CallOffs } from '../world/calledOff.ts';
import { standAt } from '../world/terrain.ts';
import { onStrip, stripGround } from './field.ts';
import { BEFORE, FIRST, flights, LAST, LIMITS, newPlaneFrame, planeAt, STAND, way, type PlaneFrame } from './flight.ts';
import { sayRide } from '../vehicles/ui.ts';
import { atGate, DOOR, OFF, ON, OUT, ROOF, ROOM, SEATS, seatAt, seatBy, SOLID, upAt } from './plan.ts';

const asked = new URLSearchParams(globalThis.location?.search ?? '').get('flygplan');
if (asked !== null) flights.pretend = Number(asked) || 0;

/** Where it stands. */
export const HOME = { ...onStrip(STAND.s, STAND.w), y: stripGround(STAND.s, STAND.w) };
/** How far from its field anybody asks where it is (m), and how far off it is drawn: it flies some 2.6 km out. */
const FAR = 5200;
export const SEEN = 2600;
const REACH = 40, WAIT = 16;
export const KEY = 'flygplan';

type Plane = Deck<PlaneFrame>;
export const plane: Plane = { key: KEY, f: newPlaneFrame(), frame: newPlaneFrame(), taken: new Set(), bodies: null };
const ALL = [plane], NONE: Plane[] = [];

const offs = new CallOffs(LIMITS, BEFORE);
/** What the flight at `at` (ms) is called off for ('': it flies). */
export const calledOff = (at: number) => offs.why(at);
/** Somebody who says they are aboard has seen it go: then it flies here too. */
export const isOff = (at: number) => calledOff(at) !== '' && !(at <= serverNow() && at > serverNow() - 900_000 && deck.others(KEY) > 0);

export const planeDrawn = (): PlaneFrame => planeAt(renderTime() ?? serverNow(), isOff, plane.frame);
/** Can any of it be seen or heard from (x, z)? */
export const byField = (x: number, z: number) => Math.hypot(x - HOME.x, z - HOME.z) < FAR;
export const HOURS = `kl. ${FIRST / 60}–${LAST / 60}`;
const back = (f: PlaneFrame) => hour(f.at + way().time * 1000);

const p3 = { x: 0, y: 0, z: 0 };
/** Out of the door, a step to its side and at its speed. */
function out(b: PlayerBody, { f }: Plane) {
    toWorld(f, -OUT - 0.8, ROOM.floor, DOOR.z, p3);
    b.place(p3.x, p3.y, p3.z);
    Object.assign(skyJump, { go: true, up: 0, yaw: f.yaw, vx: -Math.sin(f.yaw) * f.v, vz: -Math.cos(f.yaw) * f.v });
}
const deck: DeckRide<Plane> = new DeckRide<Plane>({
    kind: 'plane', icon: 'plane', solid: SOLID, room: ROOM, reach: REACH, side: -1,
    all: () => (plane.f.x < 1e9 ? ALL : NONE), drawn: () => planeDrawn(), next: (d) => (d.f.t < 0 ? '' : `Landar ${back(d.f)}`),
    gateOpen: (d) => d.f.standing || d.f.jump, jump: { open: (d) => d.f.jump, out }, on: ON, off: OFF, ground: (_, x, z) => standAt(x, z) ?? HOME.y, atGate, seats: { near: seatBy, at: seatAt, up: upAt }, shell: { len: 2 * ROOM.rear, width: 2 * ROOM.wall, height: ROOF },
    setsOff: (d) => [`Nu åker vi! Landar ${back(d.f)}`, 6],
});
export const inPlane = () => deck.on;
/** The third-person camera, kept inside it; true: the player's own figure must be hidden. */
export const planeCam = (cam: PerspectiveCamera, target: Vector3): boolean => deck.on && camWithin(cam, target, plane.frame, ROOM);

/** Before the world steps: solid near the player, at this tick's time. */
export function planeTick(R: typeof RAPIER, world: RAPIER.World, dt: number, px: number, py: number, pz: number) {
    if (!deck.on && !byField(px, pz)) { if (plane.f.x < 1e9) { deck.drop(ALL); plane.f.x = plane.frame.x = 1e9; } return; }
    planeAt(clock.t, isOff, plane.f);
    deck.solid(R, world, dt, px, py, pz);
}
export const dropPlane = () => deck.drop(ALL);

/** Is the player at the plane, or where it stands? (Else the buses have the prompt.) */
export const planeNear = (b: PlayerBody): boolean => deck.near(b, 9) || (Math.hypot(b.curr.x - HOME.x, b.curr.z - HOME.z) < WAIT && Math.abs(b.curr.y - HOME.y) < 3);

/** What whoever stands there is told; the map says it too. */
export function waitLine(ms: number): string {
    const f = plane.f, at = flights.next(ms, isOff);
    if (f.x < 1e9 && f.off) return `Flyger inte ${hour(f.at)}: ${calledOff(f.at)}`;
    return Number.isNaN(at) ? `Flyger ${HOURS}` : at - ms < 6 * 3_600_000 ? `Nästa flygtur går ${hour(at)}` : `Nästa flygtur går i morgon ${hour(at)}`;
}
let look = 0, line = '', open = false;
/** One tick of the player's ride. */
export function planeStep(b: PlayerBody, can: boolean, dt: number, walk: number, turn: Turn): boolean {
    look -= dt;
    if (plane.f.jump !== open) { open = plane.f.jump; if (deck.on) sayRide(open ? 'Dörren är öppen! Hoppa ut, eller följ med ner' : `Dörren stängs. Landar ${back(plane.f)}`, open ? 10 : 6); }
    return deck.step(b, can, dt, walk, turn, () => {
        if (look <= 0) { look = 0.5; line = waitLine(clock.t); }
        return line;
    }, () => (deck.others(KEY) >= SEATS.length ? `Fullt! Nästa går ${hour(flights.next(plane.f.at, isOff))}` : ''));
}

/** For the probe. */
export const planeProbe = () => ({ ride: deck.rider.key, seat: deck.rider.seat, f: { ...plane.f }, solid: !!plane.bodies, home: HOME, line: waitLine(serverNow()), others: deck.others(KEY), way: { time: way().time, opens: way().opens, shuts: way().shuts } });
