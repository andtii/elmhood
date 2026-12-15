// Sledding (pulka) on a sledding hill in winter (pure, tested in sled.test.ts). Made for an
// eight-year-old: walk up the hill, turn round and walk down it, and you sit down on a pulka and
// slide. It turns to where you look (A and D, the mouse), S brakes, Space or a stop at the bottom gets you up.
// Nothing is sent: others see the anim 'sled' and draw the pulka under the figure.
import { LANDFORMS, type Landform } from '@elmhood/protocol';

/** The hills to sled on: the landforms marked `sled`. */
export const SLED_HILLS: Landform[] = LANDFORMS.filter((f) => f.sled);

export type SledHill = Pick<Landform, 'name' | 'x' | 'z' | 'r'>;
/** Where the map and the search put one at a hill: just inside its foot, east of the top (the side of the
 *  town, between the two MTB trails), facing up it. */
export const footOf = (h: SledHill) => ({ x: h.x + h.r - 12, z: h.z, yaw: Math.PI / 2 });

/** With this much snow on the ground (environment.snowCover 0..1) the hills are for sledding; they
 *  stop being so below SNOW_GONE. Sledding goes by the snow alone, not the temperature. */
export const SNOW_ON = 0.3, SNOW_GONE = 0.2;
export const sledWeather = (snow: number, was: boolean) => (was ? snow >= SNOW_GONE : snow >= SNOW_ON);

/** On a sledding hill: within its foot (`r`), a little farther once on (so the run-out counts). */
export function onHill(x: number, z: number, was = false, hills = SLED_HILLS): Landform | null {
    for (const h of hills) if (Math.hypot(x - h.x, z - h.z) < h.r * (was ? 1.25 : 1)) return h;
    return null;
}

export type Sled = {
    /** velocity on the ground, world m/s */
    vx: number; vz: number;
    /** which way the pulka points (yaw, the player's sense: forward = (-sin, -cos)) */
    yaw: number;
    /** seconds it has been (almost) still */
    still: number;
};

/** The ground's slope at a place: how much it rises per metre east (gx) and south (gz). */
export type Slope = { gx: number; gz: number };

/** Gravity (m/s²), friction of a plastic pulka on the hill's packed snow, with the feet down
 *  (braking), and in the loose snow beyond the hill's foot (so a run stops well short of the road). */
export const G = 9.81, MU = 0.11, MU_BRAKE = 0.55, MU_LOOSE = 0.4;
/** Air and snow drag (per m), fastest (m/s), how fast it turns (rad/s at speed). */
export const DRAG = 0.006, MAX = 12.5, TURN = 1.5;
/** How quickly sideways sliding is lost (1/s): the pulka goes where it points, more or less. */
export const GRIP = 3;
/** Getting on: walking at least ON_SPEED m/s down ground at least ON_SLOPE steep (rise per m),
 *  for ON_AFTER s. Getting off: slower than OFF_SPEED for OFF_AFTER s. */
export const ON_SPEED = 1.2, ON_SLOPE = 0.12, ON_AFTER = 0.35, OFF_SPEED = 0.45, OFF_AFTER = 0.9;

export const slopeAt = (h: (x: number, z: number) => number | null, x: number, z: number): Slope => {
    const e = h(x + 1, z), w = h(x - 1, z), s = h(x, z + 1), n = h(x, z - 1);
    if (e == null || w == null || s == null || n == null) return { gx: 0, gz: 0 };
    return { gx: (e - w) / 2, gz: (s - n) / 2 };
};

/** Whether a walker moving at (vx, vz) goes down this slope: fast enough, steep enough, downhill. */
export function goingDown(vx: number, vz: number, s: Slope): boolean {
    const g = Math.hypot(s.gx, s.gz), v = Math.hypot(vx, vz);
    if (g < ON_SLOPE || v < ON_SPEED) return false;
    // downhill is -grad; the walk must point within about 50° of it
    return -(vx * s.gx + vz * s.gz) / (v * g) > 0.64;
}

/** A pulka under a walker who sat down moving at (vx, vz), facing yaw. */
export function sitDown(vx: number, vz: number, yaw: number): Sled {
    return { vx, vz, yaw: Math.hypot(vx, vz) > 0.5 ? Math.atan2(-vx, -vz) : yaw, still: 0 };
}

/** Where the rider looks (yaw: the pulka turns toward it), whether they brake, and whether the
 *  pulka is out in the loose snow beyond the hill's foot. */
export type SledInput = { aim: number; brake: boolean; loose?: boolean };

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** One step of a pulka on ground of slope `s`: gravity down it, friction, drag, steering. Changes `p`. */
export function sledStep(p: Sled, s: Slope, input: SledInput, dt: number): Sled {
    const g2 = s.gx * s.gx + s.gz * s.gz, cos = 1 / Math.sqrt(1 + g2);
    // gravity along the slope, as it moves the pulka over the ground
    p.vx += (-G * s.gx / (1 + g2)) * dt;
    p.vz += (-G * s.gz / (1 + g2)) * dt;
    // friction and drag against the motion, never turning it round
    const v = Math.hypot(p.vx, p.vz);
    if (v > 1e-6) {
        const slow = Math.min(v, ((input.brake ? MU_BRAKE : input.loose ? MU_LOOSE : MU) * G * cos + DRAG * v * v) * dt);
        p.vx -= (p.vx / v) * slow; p.vz -= (p.vz / v) * slow;
    }
    // steering turns the pulka, more the faster it goes; the motion follows where it points
    const u = Math.hypot(p.vx, p.vz);
    const turn = TURN * Math.min(1, u / 3) * dt, off = wrap(input.aim - p.yaw);
    p.yaw = wrap(p.yaw + Math.max(-turn, Math.min(turn, off)));
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    const along = p.vx * fx + p.vz * fz, sx = p.vx - fx * along, sz = p.vz - fz * along;
    const keep = Math.exp(-GRIP * dt);
    p.vx = fx * along + sx * keep; p.vz = fz * along + sz * keep;
    // going backwards (pushed up, or turned round): the pulka swings to point the way it goes
    if (along < -0.5) p.yaw = Math.atan2(-p.vx, -p.vz);
    const w = Math.hypot(p.vx, p.vz);
    if (w > MAX) { p.vx *= MAX / w; p.vz *= MAX / w; }
    p.still = w < OFF_SPEED ? p.still + dt : 0;
    return p;
}

/** The pulka has stopped: time to stand up. */
export const stopped = (p: Sled) => p.still >= OFF_AFTER;
