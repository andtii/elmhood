// How the player's body moves, one fixed tick at a time. Pure (no Rapier, no three.js): the
// caller supplies the ground under the capsule and the wanted walking velocity, gets back the
// displacement to try with the character controller, and reports what actually happened.
//
// Velocities are relative to the ground the player stands on (a moving train counts as ground,
// see carriers.ts): `land` / `leave` convert when the player gets on or off a moving carrier.

export type MotorConfig = {
    gravity: number;        // m/s², the player's own (a little more than g: game feel)
    jump: number;           // m/s, take-off speed
    groundAccel: number;    // m/s², toward the wanted speed on the ground
    groundBrake: number;    // m/s², when stopping or reversing on the ground
    airAccel: number;       // m/s², air control
    maxSlope: number;       // radians: steeper ground is not walkable, you slide down it
    slideFriction: number;  // 0..1 of the downhill pull lost to friction on steep ground
    coyote: number;         // s after leaving the ground in which a jump still works
    buffer: number;         // s a jump press is remembered before landing
    terminal: number;       // m/s, fastest fall
    hardLanding: number;    // m/s of impact above which a landing slows the player down
    stick: number;          // m/s pushed into the ground while walking (keeps contact)
};

export const PLAYER: MotorConfig = {
    gravity: 9.81 * 1.6,
    jump: 5.3,
    groundAccel: 30,
    groundBrake: 25,
    airAccel: 4,
    maxSlope: (40 * Math.PI) / 180,
    slideFriction: 0.25,
    coyote: 0.1,
    buffer: 0.12,
    terminal: 55,
    hardLanding: 6,
    // 0: the controller's snap-to-ground keeps contact; pushing down while walking slowly makes
    // Rapier's controller sink into flat ground (several cm)
    stick: 0,
};

export type MotorState = {
    vx: number; vy: number; vz: number;
    /** on walkable ground after the last tick */
    grounded: boolean;
    /** s since the player last stood on walkable ground */
    air: number;
    /** s left on a buffered jump press */
    jumpBuffer: number;
    /** s left of the slow-down after a hard landing */
    landing: number;
    /** impact speed (m/s) of the latest landing, 0 when it has been read */
    impact: number;
    /** the latest tick started a jump */
    jumped: boolean;
};

export function newMotor(): MotorState {
    return { vx: 0, vy: 0, vz: 0, grounded: false, air: 1, jumpBuffer: 0, landing: 0, impact: 0, jumped: false };
}

/** What is under the capsule: the ground normal (unit, pointing up-ish), or null in the air. */
export type Ground = { nx: number; ny: number; nz: number } | null;

export type MotorInput = {
    /** wanted horizontal velocity, m/s (direction × walk/run speed) */
    wantX: number; wantZ: number;
    /** jump pressed since the last tick */
    jump: boolean;
};

export type Vec = { x: number; y: number; z: number };

const toward = (v: number, target: number, maxStep: number) => {
    const d = target - v;
    return Math.abs(d) <= maxStep ? target : v + Math.sign(d) * maxStep;
};

/** Is this ground normal walkable under `cfg`? */
export function walkable(g: Ground, cfg: MotorConfig = PLAYER): boolean {
    return g != null && g.ny >= Math.cos(cfg.maxSlope);
}

/**
 * One tick: updates `s` and writes the displacement to try into `out`. `ground` is what is
 * under the capsule before the move.
 */
export function stepMotor(s: MotorState, input: MotorInput, ground: Ground, dt: number, out: Vec, cfg: MotorConfig = PLAYER): Vec {
    // moving up off the ground (just jumped) is not standing on it, even if it is still close
    const onFoot = walkable(ground, cfg) && s.vy <= 0.1;
    if (input.jump) s.jumpBuffer = cfg.buffer;
    else s.jumpBuffer = Math.max(0, s.jumpBuffer - dt);

    // landing
    if (onFoot && !s.grounded) {
        const impact = Math.max(0, -s.vy);
        s.impact = impact;
        if (impact > cfg.hardLanding) s.landing = Math.min(0.4, 0.12 + (impact - cfg.hardLanding) * 0.04);
    }
    s.landing = Math.max(0, s.landing - dt);
    s.air = onFoot ? 0 : s.air + dt;
    s.jumped = false;

    // horizontal: accelerate toward the wanted velocity (per axis of the difference vector)
    const dvx = input.wantX - s.vx, dvz = input.wantZ - s.vz;
    const dv = Math.hypot(dvx, dvz);
    if (onFoot) {
        const wants = Math.hypot(input.wantX, input.wantZ) > 0.01;
        // braking when stopping or turning against the motion; slower just after a hard landing
        const along = s.vx * input.wantX + s.vz * input.wantZ;
        let a = wants && along >= 0 ? cfg.groundAccel : cfg.groundBrake;
        if (s.landing > 0) a *= 0.35;
        const k = dv > 0 ? Math.min(1, (a * dt) / dv) : 0;
        s.vx += dvx * k; s.vz += dvz * k;
    } else if (Math.hypot(input.wantX, input.wantZ) > 0.01) {
        // air control: steer, but never speed up past the wanted speed (keeps momentum)
        const k = dv > 0 ? Math.min(1, (cfg.airAccel * dt) / dv) : 0;
        const nvx = s.vx + dvx * k, nvz = s.vz + dvz * k;
        const before = Math.hypot(s.vx, s.vz), after = Math.hypot(nvx, nvz);
        const cap = Math.max(before, Math.hypot(input.wantX, input.wantZ));
        const f = after > cap && after > 0 ? cap / after : 1;
        s.vx = nvx * f; s.vz = nvz * f;
    }

    // vertical
    const canJump = s.air <= cfg.coyote && s.vy <= 0.01;
    if (s.jumpBuffer > 0 && canJump) {
        s.vy = cfg.jump;
        s.jumpBuffer = 0;
        s.air = cfg.coyote + dt; // no second jump from the same ground
        s.jumped = true;
    } else if (onFoot) {
        s.vy = 0;
    } else if (ground) {
        // too steep to stand on: slide down it (gravity along the plane, less friction), and
        // lose whatever velocity goes into it
        const { nx, ny, nz } = ground;
        const into = s.vx * nx + s.vy * ny + s.vz * nz;
        if (into < 0) { s.vx -= into * nx; s.vy -= into * ny; s.vz -= into * nz; }
        const g = cfg.gravity * (1 - cfg.slideFriction);
        s.vx += g * ny * nx * dt;
        s.vy += (-cfg.gravity + g * ny * ny) * dt;
        s.vz += g * ny * nz * dt;
    } else {
        s.vy -= cfg.gravity * dt;
    }
    s.vy = Math.max(s.vy, -cfg.terminal);
    s.grounded = onFoot && !s.jumped;

    out.x = s.vx * dt;
    out.z = s.vz * dt;
    out.y = s.grounded ? -cfg.stick * dt : s.vy * dt;
    return out;
}

/**
 * After the character controller moved: velocity that went into a wall or a ceiling is lost.
 * `wanted` is what stepMotor asked for, `got` what the controller allowed.
 */
export function afterMove(s: MotorState, wanted: Vec, got: Vec, dt: number) {
    if (dt <= 0) return;
    const wh = Math.hypot(wanted.x, wanted.z), gh = Math.hypot(got.x, got.z);
    // blocked sideways: keep the part of the velocity the controller let through (it slides)
    if (wh > 1e-6 && gh < wh - 1e-4) {
        s.vx = got.x / dt;
        s.vz = got.z / dt;
    }
    // head hit something on the way up (autostep raises got.y, so only look at shortfalls)
    if (wanted.y > 1e-4 && got.y < wanted.y * 0.5) s.vy = Math.min(s.vy, Math.max(0, got.y / dt));
}

/** Getting onto ground moving at `v` (m/s): velocities become relative to it. */
export function land(s: MotorState, v: Vec) { s.vx -= v.x; s.vy -= v.y; s.vz -= v.z; }
/** Getting off ground moving at `v`: keep its velocity (jumping off a moving train). */
export function leave(s: MotorState, v: Vec) { s.vx += v.x; s.vy += Math.max(0, v.y); s.vz += v.z; }

/** Hit by something moving at `v` (a train): knocked along with it and aside, up off the ground. */
export function knock(s: MotorState, v: Vec, awayX: number, awayZ: number) {
    const sp = Math.hypot(v.x, v.z);
    const l = Math.hypot(awayX, awayZ) || 1;
    const side = Math.min(8, 2 + sp * 0.25);
    // a shove, not a launch: part of the train's speed (at most 6 m/s of it) plus the sideways push
    const along = Math.min(0.3, 6 / Math.max(sp, 1e-6));
    s.vx = v.x * along + (awayX / l) * side;
    s.vz = v.z * along + (awayZ / l) * side;
    s.vy = Math.max(s.vy, Math.min(6, 2 + sp * 0.1));
    s.grounded = false;
    s.air = 1;
}
