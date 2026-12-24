// A handful of perch keeping together and one pike cruising on its own.
// Each fish has a home in the reeds. Steer away from a swimmer, never chase one.
export class Fish {
    x = 0; y = 0; z = 0;
    vx = 0; vz = 0;
    private away = 0;
    private heading = 0;
    private hx = 0; private hz = 0;

    constructor(readonly pike: boolean, readonly phase: number) {}

    place(x: number, y: number, z: number, heading = 0) {
        this.heading = heading;
        this.x = this.hx = x; this.y = y; this.z = this.hz = z;
        this.away = 0;
        this.vx = Math.cos(this.phase) * 0.18;
        this.vz = Math.sin(this.phase) * 0.18;
    }

    /** Seconds and metres. Cruise in a loop around home unless a swimmer is close.
     *  Use the last free heading to turn back from a shallow bank. */
    step(t: number, dt: number, x: number, y: number, z: number, level: number, floor: (x: number, z: number) => number | null) {
        const dx = this.x - x, dz = this.z - z;
        const d = Math.hypot(dx, this.y - y, dz);
        this.away = d < (this.pike ? 2.8 : 1.9) ? 1 : Math.max(0, this.away - 1.4 * dt);
        const angle = this.heading + t * (this.pike ? 0.23 : 0.35) + this.phase * 0.14;
        const sx = this.hx + 1.4 * Math.cos(angle) - this.x, sz = this.hz + Math.sin(angle) - this.z;
        const run = this.away * (this.pike ? 2.1 : 1.45);
        const cruise = (1 - this.away) * (this.pike ? 0.26 : 0.4) / Math.max(0.65, Math.hypot(sx, sz));
        const turn = 1 - Math.exp(-(4 + 8 * this.away) * dt);
        const distance = Math.hypot(dx, dz);
        this.vx += turn * (sx * cruise + run * (distance ? dx / distance : Math.cos(this.phase)) - this.vx);
        this.vz += turn * (sz * cruise + run * (distance ? dz / distance : Math.sin(this.phase)) - this.vz);
        const px = this.x + this.vx * dt, pz = this.z + this.vz * dt;
        const g = floor(px, pz);
        if (g == null || level - g < 0.75) { this.vx *= -1; this.vz *= -1; return; }
        this.x = px; this.z = pz;
        const bottom = g + 0.28, top = level - 0.35;
        const depth = this.pike ? 0.34 : 0.54 + 0.12 * Math.sin(t + this.phase);
        const target = bottom + (top - bottom) * depth;
        this.y = Math.min(top, Math.max(bottom, this.y + (target - this.y) * turn));
    }
}
