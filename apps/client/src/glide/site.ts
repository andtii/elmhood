// Where the game at Vattentornet happens (AGENTS.md section 36): the door at the foot of the water
// tower, where the lift goes up, and its roof, with the lift's cabin and the rack of parachutes and
// wings. The tower itself is tile +2_-1's (town/tiles/+2_-1/landmark.ts); its sizes here are that
// file's (site.test.ts checks the ones it can). Pure, tested.
import { TOWER } from '../../../../town/tiles/+2_-1/landmark.ts';

export { TOWER };

const DEG = Math.PI / 180;
/** The shaft's radius across a side, and the roof's top above the ground in the middle (the collider's). */
export const SHAFT = 7.6 * Math.cos(7.5 * DEG), ROOF = 49.65, ROOF_R = 7.4;
/** The way the door faces (from x towards z): the middle of the side it is in. */
export const DOOR_AT = -21.15 * DEG;
/** How far out the lift's camera rides: clear of the band round the top (8.6 m). */
export const LIFT_R = 10.2;
/** Its sill above the ground in the middle. */
export const DOORSTEP = 0.3;

/** A point on the tower at `r` from its middle, `at` round (radians from x towards z). */
export const round = (r: number, at: number) => ({ x: TOWER.x + r * Math.cos(at), z: TOWER.z + r * Math.sin(at) });
/** The yaw of a player facing outwards at `at` (forward is (-sin yaw, -cos yaw)). */
export const outwards = (at: number) => Math.atan2(-Math.cos(at), -Math.sin(at));
const inwards = (at: number) => Math.atan2(Math.cos(at), Math.sin(at));

/** The roof's walkable top (world y). */
export const ROOF_Y = TOWER.y + ROOF;

/** The lift's cabin on the roof: where it stands (`at` round, `r` out), its door facing out. */
export const CABIN = { at: 25 * DEG, r: 3.3, w: 1.7, d: 1.5, h: 2.35 };
/** The rack with the parachutes and wings, beside it, facing out. */
export const RACK = { at: 55 * DEG, r: 4.1, w: 1.5 };

/** Spots: where one stands to do something there, and the way they face. */
export type Spot = { x: number; y: number; z: number; yaw: number };
/** Outside the door at the foot, facing it; there the lift comes down to. */
export const DOOR: Spot = { ...round(SHAFT + 1.4, DOOR_AT), y: TOWER.y + DOORSTEP, yaw: inwards(DOOR_AT) };
/** On the roof before the cabin's door, facing it. */
export const CABIN_DOOR: Spot = { ...round(CABIN.r + CABIN.d / 2 + 0.9, CABIN.at), y: ROOF_Y, yaw: inwards(CABIN.at) };
/** On the roof before the rack, facing it: where the lift lets you out (turn round to jump). */
export const ARRIVE: Spot = { ...round(RACK.r + 0.95, RACK.at), y: ROOF_Y, yaw: inwards(RACK.at) };

/** How near (m) one stands to each for the prompt. */
export const REACH = { door: 2.2, cabin: 1.4, rack: 1.9 };

const near = (s: Spot, x: number, y: number, z: number, r: number, dy = 1.2) => Math.abs(y - s.y) < dy && Math.hypot(x - s.x, z - s.z) < r;

/** Feet at (x, y, z): on the tower's roof. */
export const onRoof = (x: number, y: number, z: number) => Math.abs(y - ROOF_Y) < 1.2 && Math.hypot(x - TOWER.x, z - TOWER.z) < ROOF_R;

/** What a player standing there can do: take the lift up, take it down, or take or swap gear. */
export type Place = '' | 'door' | 'cabin' | 'rack';
export function placeAt(x: number, y: number, z: number): Place {
    if (near(DOOR, x, y, z, REACH.door, 2.5)) return 'door';   // (the drive slopes up to it)
    if (!onRoof(x, y, z)) return '';
    if (near(ARRIVE, x, y, z, REACH.rack)) return 'rack';
    if (near(CABIN_DOOR, x, y, z, REACH.cabin)) return 'cabin';
    return '';
}
