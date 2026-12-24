// A bus's inside, drawn for the one or two buses near the player (Buses.tsx), in the style of the
// region's green town buses: a low grey floor with yellow edges at the doors, rows of seats in a dark
// blue moquette with green and turquoise flecks, yellow poles and ceiling rails with straps, red stop
// buttons, the driver's cab with its ticket machine and the card reader by the front door, the
// next-stop display under the ceiling, the pram and wheelchair place opposite the second door, and
// the ceiling's light strips, lit at night. Far buses keep the windows' painted-in saloon
// (vehicles/material.ts); a bus with an inside is pushed to the fleet with HOLLOW, which leaves out
// its painted panes and entrance walls.
//
// Three draw calls a bus: the shell (shared per model), who sits in it (per bus: who is a hash of
// the bus and its way: vehicles/sitters.ts), the display (its own canvas). Bus frame as models.ts.
import { BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, FrontSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { insideMaterial as material, PLAIN, MOQUETTE, LAMP, BUTTON, SCREEN } from '../vehicles/insideMaterial.ts';
import { anew, sittersGeometry, SITS, type Shown, type Sitter } from '../vehicles/sitters.ts';
import { DROPS, WIPED } from '../vehicles/wear.ts';
import { SKY_IN_IT, SKY_TO, SKY_UNIFORMS, skyUniforms } from '../vehicles/coat.ts';
import { doorPoles, REAR_PANE, seatPlan, WELL, WIPERS, WIPER_LONG, CUSHION, SEAT_H, SEAT_W, leavesOf, type BusSpec, type SeatPlan } from './seats.ts';

type V3 = [number, number, number];

class Shell {
    pos: number[] = []; nrm: number[] = []; col: number[] = []; kind: number[] = [];
    private c = new Color();
    quad(a: V3, b: V3, c: V3, d: V3, colour: string, out: V3, kind = PLAIN) {
        // wind the two triangles so they face `out`
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const flip = nx * out[0] + ny * out[1] + nz * out[2] < 0;
        if (flip) { nx = -nx; ny = -ny; nz = -nz; }
        const l = Math.hypot(nx, ny, nz) || 1;
        this.c.set(colour);
        const vs = flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d];
        for (const v of vs) {
            this.pos.push(v[0], v[1], v[2]);
            this.nrm.push(nx / l, ny / l, nz / l);
            this.col.push(this.c.r, this.c.g, this.c.b);
            this.kind.push(kind);
        }
    }
    /** An axis-aligned box; `inside`: its faces look inwards. `skip` leaves out faces (by name). */
    box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, colour: string, kind = PLAIN, skip = '') {
        const has = (k: string) => !skip.includes(k);
        if (has('t')) this.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], colour, [0, 1, 0], kind);
        if (has('b')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], colour, [0, -1, 0], kind);
        if (has('l')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], colour, [-1, 0, 0], kind);
        if (has('r')) this.quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], colour, [1, 0, 0], kind);
        if (has('f')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], colour, [0, 0, -1], kind);
        if (has('k')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], colour, [0, 0, 1], kind);
    }
    /** A round bar from a to b (six sides). */
    bar(a: V3, b: V3, r: number, colour: string) {
        const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz);
        // two directions across the bar
        const ax = Math.abs(dy / l) < 0.9 ? [0, 1, 0] : [1, 0, 0];
        let ux = ax[1]! * dz - ax[2]! * dy, uy = ax[2]! * dx - ax[0]! * dz, uz = ax[0]! * dy - ax[1]! * dx;
        const ul = Math.hypot(ux, uy, uz); ux /= ul; uy /= ul; uz /= ul;
        const wx = (dy * uz - dz * uy) / l, wy = (dz * ux - dx * uz) / l, wz = (dx * uy - dy * ux) / l;
        const at = (p: V3, k: number): V3 => { const t = (k / 6) * Math.PI * 2, c = Math.cos(t) * r, s = Math.sin(t) * r; return [p[0] + ux * c + wx * s, p[1] + uy * c + wy * s, p[2] + uz * c + wz * s]; };
        for (let k = 0; k < 6; k++) {
            const t = ((k + 0.5) / 6) * Math.PI * 2, o: V3 = [ux * Math.cos(t) + wx * Math.sin(t), uy * Math.cos(t) + wy * Math.sin(t), uz * Math.cos(t) + wz * Math.sin(t)];
            this.quad(at(a, k), at(a, k + 1), at(b, k + 1), at(b, k), colour, o);
        }
    }
    geometry(): BufferGeometry {
        const g = new BufferGeometry();
        g.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
        g.setAttribute('normal', new Float32BufferAttribute(this.nrm, 3));
        g.setAttribute('color', new Float32BufferAttribute(this.col, 3));
        g.setAttribute('aKind', new Float32BufferAttribute(this.kind, 1));
        g.computeBoundingSphere();
        return g;
    }
}

const YELLOW = '#e9b318', LINO = '#4b5056', LINO_DOT = '#5a5f66', PANEL = '#c9ccc8', LOWER = '#8b9196', CEIL = '#e6e7e2';
const SHELL = '#3a3e43', DARK = '#1e2124', CAB = '#2b2e31', RED = '#c8241d', BLUE = '#1f5aa8';

/** Draws one seat: frame, cushion, back (moquette on the side one sits on), a grab handle on the aisle corner. */
function seat(m: Shell, x: number, z: number, y: number, fold: boolean, aisleSide: number, leg = true) {
    const hw = SEAT_W / 2 - 0.02;
    if (fold) {
        // folded up against the wall: a flat panel and its hinge
        m.box(x - 0.2, x - 0.14, y + 0.45, y + 0.9, z - 0.2, z + 0.2, SHELL);
        m.quad([x - 0.139, y + 0.48, z - 0.18], [x - 0.139, y + 0.48, z + 0.18], [x - 0.139, y + 0.87, z + 0.18], [x - 0.139, y + 0.87, z - 0.18], '#25335a', [1, 0, 0], MOQUETTE);
        return;
    }
    const top = y + SEAT_H;
    if (leg) m.box(x - 0.05, x + 0.05, y, top - 0.08, z + 0.12, z + 0.3, DARK, PLAIN, 't');      // the leg
    m.box(x - hw, x + hw, top - 0.08, top - 0.02, z, z + CUSHION, SHELL);              // the shell under the cushion
    m.box(x - hw + 0.01, x + hw - 0.01, top - 0.02, top, z + 0.01, z + CUSHION - 0.02, '#26325a', MOQUETTE, 'b');
    // the back, leaning back a little: moquette in front, the grey shell behind
    const b0 = z + CUSHION - 0.04, b1 = z + CUSHION + 0.08, y1 = top + 0.66;
    m.quad([x - hw, top, b0], [x + hw, top, b0], [x + hw, y1, b1], [x - hw, y1, b1], '#26325a', [0, 0.15, -1], MOQUETTE);
    m.quad([x - hw, top - 0.04, b0 + 0.06], [x + hw, top - 0.04, b0 + 0.06], [x + hw, y1, b1 + 0.06], [x - hw, y1, b1 + 0.06], SHELL, [0, -0.15, 1]);
    m.quad([x - hw, y1, b1], [x + hw, y1, b1], [x + hw, y1, b1 + 0.06], [x - hw, y1, b1 + 0.06], SHELL, [0, 1, 0]);
    for (const sx of [-1, 1]) m.quad([x + sx * hw, top - 0.04, b0], [x + sx * hw, top - 0.04, b0 + 0.06], [x + sx * hw, y1, b1 + 0.06], [x + sx * hw, y1, b1], SHELL, [sx, 0, 0]);
    if (aisleSide) m.box(x + aisleSide * (hw - 0.06) - 0.03, x + aisleSide * (hw - 0.06) + 0.03, y1, y1 + 0.07, b1, b1 + 0.07, YELLOW);
}

/** The shell: floor, walls, ceiling and lamps, seats, poles and rails, the cab, the pram place. */
export function buildShell(s: BusSpec, p: SeatPlan): BufferGeometry {
    const m = new Shell();
    const { floor: fl, ceil, wall: w, front, rear, cab, pram, bench } = p;
    const f = -s.len / 2, r = s.len / 2;
    const doors = s.doors;
    // the floor: lino with a few flecks of lighter, yellow edges at the doors
    // (none in the wells of the wheels, which come up through it: they are seen from outside, round the wheels)
    const well = WELL(s), half = s.wheelR + 0.1, top = s.wheelR * 2 + 0.13;
    m.quad([-well, fl, front], [well, fl, front], [well, fl, rear], [-well, fl, rear], LINO, [0, 1, 0]);
    const beside: [number, number][] = [[front, s.axles[0] - half], [s.axles[0] + half, s.axles[1] - half], [s.axles[1] + half, rear]];
    for (const sx of [-1, 1]) for (const [a, b] of beside) m.quad([sx * well, fl, a], [sx * w, fl, a], [sx * w, fl, b], [sx * well, fl, b], LINO, [0, 1, 0]);
    for (let z = front + 0.4; z < rear; z += 1.1) m.quad([-0.08, fl + 0.002, z], [0.08, fl + 0.002, z], [0.08, fl + 0.002, z + 0.04], [-0.08, fl + 0.002, z + 0.04], LINO_DOT, [0, 1, 0]);
    for (const [a, b] of doors) {
        m.quad([w - 0.12, fl + 0.003, a], [w + 0.07, fl + 0.003, a], [w + 0.07, fl + 0.003, b], [w - 0.12, fl + 0.003, b], YELLOW, [0, 1, 0]);
    }
    // the rear podium (the engine under it), with a yellow edge on its step
    m.box(-w, w, fl, fl + p.podium, bench - 0.08, rear, LINO, PLAIN, 'b');
    m.quad([-w, fl + p.podium + 0.002, bench - 0.08], [w, fl + p.podium + 0.002, bench - 0.08], [w, fl + p.podium + 0.002, bench - 0.02], [-w, fl + p.podium + 0.002, bench - 0.02], YELLOW, [0, 1, 0]);
    // over each wheel its housing, and round it the podium the seats there stand on
    for (const a of s.axles) for (const sx of [-1, 1]) {
        const z0 = a - 0.75, z1 = a + 0.75, h0 = a - half, h1 = a + half, x = (q: number, e: number): [number, number] => sx < 0 ? [-e, -q] : [q, e];
        const hides = sx < 0 ? 'bl' : 'br';   // (nothing of it towards the wheel)
        m.box(...x(well, w), fl, top, h0, h1, LOWER, PLAIN, hides);
        if (sx > 0 && doors.some(([d0, d1]) => z1 > d0 && z0 < d1)) continue;
        m.box(...x(0.27, well), fl, fl + p.podium, z0, z1, LOWER, PLAIN, hides);
        for (const [q, e] of [[z0, h0], [h1, z1]] as const) m.box(...x(well, w), fl, fl + p.podium, q, e, LOWER, PLAIN, hides);
    }
    // walls: below the windows, between them (the pillars) and above, to the ceiling
    const w0 = f + 0.5, w1 = r - 0.55, panes = Math.round((w1 - w0) / 1.5), pane = (w1 - w0) / panes;
    for (const sx of [-1, 1]) {
        const x = sx * w, inn: V3 = [-sx, 0, 0];
        const spans: [number, number][] = sx < 0 ? [[front, rear]] : [[front, doors[0]![0]], [doors[0]![1], doors[1]![0]], [doors[1]![1], rear]];
        for (const [a, b] of spans) {
            m.quad([x, fl, a], [x, fl, b], [x, s.winLo, b], [x, s.winLo, a], LOWER, inn);
            m.quad([x, s.winLo, a], [x, s.winLo, b], [x - sx * 0.08, s.winLo + 0.02, b], [x - sx * 0.08, s.winLo + 0.02, a], DARK, [0, 1, 0]);
        }
        // the panel over the windows (and over the doors), to the ceiling
        m.quad([x, s.winHi, front], [x, s.winHi, rear], [x - sx * 0.25, ceil, rear], [x - sx * 0.25, ceil, front], PANEL, [-sx, -0.6, 0]);
        // the windows' pillars
        for (let i = 0; i <= panes; i++) {
            const z = w0 + i * pane;
            if (sx > 0 && doors.some(([a, b]) => z > a - 0.05 && z < b + 0.05)) continue;
            m.box(x - sx * 0.05 - 0.025, x - sx * 0.05 + 0.025, s.winLo, s.winHi, z - 0.04, z + 0.04, DARK);
            // a stop button on each pillar, at sitting height
            if (z > cab && z < bench) m.box(x - sx * 0.08 - 0.02, x - sx * 0.08 + 0.02, s.winLo + 0.1, s.winLo + 0.17, z - 0.035, z + 0.035, RED, BUTTON);
        }
        // the door frames' sides inside
        if (sx > 0) for (const [a, b] of doors) for (const z of [a, b]) m.box(w - 0.06, w + 0.02, fl, s.winHi, z - 0.03, z + 0.03, DARK);
    }
    // the ceiling with two light strips and the air vents
    m.quad([-w + 0.25, ceil, front], [w - 0.25, ceil, front], [w - 0.25, ceil, rear], [-w + 0.25, ceil, rear], CEIL, [0, -1, 0]);
    for (const sx of [-1, 1]) {
        const x0 = sx * 0.62, x1 = sx * 0.8;
        m.quad([x0, ceil - 0.012, cab], [x1, ceil - 0.012, cab], [x1, ceil - 0.012, rear - 0.3], [x0, ceil - 0.012, rear - 0.3], '#fff8e8', [0, -1, 0], LAMP);
    }
    for (let z = cab + 0.6; z < rear - 0.5; z += 2.4) m.box(-0.18, 0.18, ceil - 0.03, ceil, z, z + 0.5, '#b9bcb8', PLAIN, 't');
    // the next-stop display's case (its face: Interior)
    m.box(-0.83, 0.83, ceil - 0.275, ceil - 0.125, cab, cab + 0.045, CAB);
    // the back wall and the windscreen's frame
    m.quad([-w, fl, rear], [w, fl, rear], [w, s.winLo, rear], [-w, s.winLo, rear], LOWER, [0, 0, -1]);
    m.quad([-w, s.winHi, rear], [w, s.winHi, rear], [w, ceil, rear], [-w, ceil, rear], PANEL, [0, 0, -1]);
    for (const sx of [-1, 1]) {
        const x = REAR_PANE(s) - 0.02, k = sx * x;
        m.quad([k, s.winLo, rear], [sx * w, s.winLo, rear], [sx * w, s.winHi, rear], [k, s.winHi, rear], PANEL, [0, 0, -1]);
        // (the rear window's reveal, out to its pane)
        m.quad([k, s.winLo, rear], [k, s.winLo, r], [k, s.winHi, r], [k, s.winHi, rear], DARK, [-sx, 0, 0]);
        const y = sx < 0 ? s.winLo : s.winHi;
        m.quad([-x, y, rear], [x, y, rear], [x, y, r], [-x, y, r], DARK, [0, -sx, 0]);
    }
    // the destination sign's box over the windscreen
    m.box(-w, w, s.winHi - 0.05, ceil, f + 0.14, f + 0.42, CAB, PLAIN, 'tb');
    // the dashboard across the front
    m.box(-w, w, fl, fl + 0.72, front, f + 0.62, CAB, PLAIN, 'b');
    m.quad([-w, fl + 0.72, f + 0.62], [w, fl + 0.72, f + 0.62], [w, fl + 0.95, f + 0.32], [-w, fl + 0.95, f + 0.32], DARK, [0, 1, 0.6]);
    // the steering wheel, tilted towards the driver, on its column
    const cx = -0.62, cy = fl + 0.98, cz = f + 0.82;
    m.bar([cx, fl + 0.72, f + 0.62], [cx, cy - 0.03, cz - 0.04], 0.04, DARK);
    for (let k = 0; k < 10; k++) {
        const t0 = (k / 10) * Math.PI * 2, t1 = ((k + 1) / 10) * Math.PI * 2, R = 0.23;
        const pt = (t: number): V3 => [cx + Math.cos(t) * R, cy + Math.sin(t) * R * 0.5, cz + Math.sin(t) * R * 0.86];
        m.bar(pt(t0), pt(t1), 0.018, '#141516');
    }
    // the driver's seat, and the cab's partition with glass over it
    m.box(cx - 0.24, cx + 0.24, fl, fl + 0.45, cz + 0.35, cz + 0.85, DARK);
    m.box(cx - 0.24, cx + 0.24, fl + 0.45, fl + 1.25, cz + 0.8, cz + 0.92, '#26325a', MOQUETTE);
    m.box(-w, -0.3, fl, fl + 1.2, cab - 0.05, cab, CAB);
    m.bar([-0.3, fl, cab - 0.02], [-0.3, ceil, cab - 0.02], 0.022, YELLOW);
    // the ticket machine on the dashboard, right of the wheel, with its little screen
    m.box(-0.28, 0.02, fl + 0.8, fl + 1.02, f + 0.48, f + 0.66, '#3c4044');
    m.quad([-0.25, fl + 1.021, f + 0.5], [-0.05, fl + 1.021, f + 0.5], [-0.05, fl + 1.021, f + 0.6], [-0.25, fl + 1.021, f + 0.6], '#6fb6d8', [0, 1, 0], SCREEN);
    // the card reader on its post by the front door: grey, with a green-lit face turned to whoever gets on
    const vz = doors[0]![0] + 0.25;
    m.bar([0.2, fl, vz], [0.2, fl + 1.0, vz], 0.035, '#7d8287');
    m.box(0.1, 0.32, fl + 1.0, fl + 1.24, vz - 0.08, vz + 0.08, '#4a4f54');
    m.quad([0.321, fl + 1.04, vz - 0.06], [0.321, fl + 1.04, vz + 0.06], [0.321, fl + 1.2, vz + 0.06], [0.321, fl + 1.2, vz - 0.06], '#3fbf5c', [1, 0, 0], SCREEN);
    // seats
    for (const st of p.seats) {
        const aisle = st.fold || st.z >= bench - 0.01 ? 0 : Math.abs(st.x) < 0.6 ? -Math.sign(st.x) : 0;
        // (one over a wheel stands on its housing)
        seat(m, st.x, st.z, st.y, st.fold, aisle, Math.abs(st.x) < well || s.axles.every((a) => st.z + 0.3 < a - half || st.z + 0.12 > a + half));
    }
    // the pram place: a padded board against the wall, a bar along it and the blue sign on the floor
    m.box(-w, -w + 0.06, fl + 0.45, fl + 1.25, pram[0] + 1.2, pram[1] - 0.1, '#26325a', MOQUETTE);
    m.bar([-w + 0.1, fl + 0.95, pram[0] + 1.1], [-w + 0.1, fl + 0.95, pram[1] - 0.05], 0.018, YELLOW);
    const pz = (pram[0] + pram[1]) / 2 + 0.3;
    m.quad([-w + 0.3, fl + 0.003, pz - 0.3], [-w + 0.9, fl + 0.003, pz - 0.3], [-w + 0.9, fl + 0.003, pz + 0.3], [-w + 0.3, fl + 0.003, pz + 0.3], BLUE, [0, 1, 0]);
    // (a white wheel and a seat on it: the sign)
    for (let k = 0; k < 8; k++) {
        const t0 = (k / 8) * Math.PI * 2, t1 = ((k + 1) / 8) * Math.PI * 2, R = 0.16, ox = -w + 0.6, oz = pz + 0.05;
        m.quad([ox + Math.cos(t0) * R, fl + 0.005, oz + Math.sin(t0) * R], [ox + Math.cos(t1) * R, fl + 0.005, oz + Math.sin(t1) * R], [ox + Math.cos(t1) * (R - 0.04), fl + 0.005, oz + Math.sin(t1) * (R - 0.04)], [ox + Math.cos(t0) * (R - 0.04), fl + 0.005, oz + Math.sin(t0) * (R - 0.04)], '#f2f2f0', [0, 1, 0]);
    }
    m.quad([-w + 0.52, fl + 0.005, pz - 0.24], [-w + 0.6, fl + 0.005, pz - 0.24], [-w + 0.6, fl + 0.005, pz - 0.02], [-w + 0.52, fl + 0.005, pz - 0.02], '#f2f2f0', [0, 1, 0]);
    // poles (each with a stop button), the rails along the ceiling and their straps
    for (const [a, b] of doors) for (const [x, z] of doorPoles(s, a, b)) m.bar([x, fl, z], [x, s.winHi, z], 0.019, YELLOW);
    for (const [x, z] of p.poles) {
        m.bar([x, fl, z], [x, ceil, z], 0.019, YELLOW);
        m.box(x - 0.03, x + 0.03, fl + 1.2, fl + 1.3, z - 0.03, z + 0.03, RED, BUTTON);
    }
    for (const sx of [-1, 1]) {
        const x = sx * 0.42, y = ceil - 0.32;
        m.bar([x, y, cab + 0.1], [x, y, bench - 0.2], 0.017, YELLOW);
        for (let z = cab + 0.3; z < bench - 0.3; z += 0.6) {
            if (z > pram[0] && z < pram[1] && sx < 0) continue;
            m.bar([x, y + 0.005, z], [x, ceil - 0.02, z], 0.008, '#c9c9c4');      // its hanger
            m.box(x - 0.012, x + 0.012, y - 0.22, y, z - 0.012, z + 0.012, '#2a2c2e');
            m.box(x - 0.012, x + 0.012, y - 0.32, y - 0.22, z - 0.06, z + 0.06, YELLOW);
        }
    }
    return m.geometry();
}

const driverOf = (seed: number) => Math.floor(seed * 1000);
/** Who sits in a bus (vehicles/sitters.ts `whoSits`) and the driver, on the seats of its plan. */
function buildSitters(s: BusSpec, p: SeatPlan, seed: number, who: readonly (readonly [number, number])[], close: boolean): BufferGeometry {
    const at = (x: number, z: number, y: number, look: number): Sitter => ({ x, y: y + SEAT_H - SITS, z: z + MIDDLE, look });
    return sittersGeometry([
        ...who.map(([i, look]) => { const st = p.seats[i]!; return at(st.x, st.z, st.y, look); }),
        // the driver, in the cab's seat (the wheel is at f + 0.82)
        at(-0.62, -s.len / 2 + 0.82 + 0.3, p.floor, driverOf(seed)),
    ], undefined, close);
}
/** A sitter's middle, behind the cushion's front edge (m). */
const MIDDLE = 0.2;

// ---------- the windows ----------

/** The panes' material, one a bus with an inside: its doors' panes slide with their leaves by `open` (as vehicles/material.ts has them). One a bus has done with is the next's: its shader is made. */
type Glass = { m: MeshStandardMaterial; open: { value: number } };
const spareGlass: Glass[] = [];
function busGlass(): Glass {
    const open = { value: 0 }, m = new MeshStandardMaterial({ color: '#1a2a30', roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.22, depthWrite: false, side: FrontSide });
    m.defines = { NO_WEATHER: '' };
    // the sky in it and the rain on it, as in the cars' panes (vehicles/coat.ts, wear.ts): more the flatter one looks at it, and there less is seen through it
    m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, skyUniforms());
        s.uniforms.uOpen = open;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aKind;\nuniform float uOpen;\nflat varying float vFoot;\nvarying vec3 vSpot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position;\nvFoot = abs( aKind ) > 50.0 ? 0.0 : aKind;\nif ( abs( aKind ) > 50.0 ) transformed += vec3( 0.09 * smoothstep( 0.0, 0.3, uOpen ), 0.0, ( aKind - 100.0 * sign( aKind ) ) * smoothstep( 0.2, 1.0, uOpen ) );');
        s.fragmentShader = s.fragmentShader
            .replace('#include <common>', `#include <common>\nflat varying float vFoot;\nvarying vec3 vSpot;\n${SKY_UNIFORMS}\n${SKY_TO}\n${WIPED}`)
            .replace('#include <emissivemap_fragment>', `${DROPS('vSpot', `( vFoot > 0.0 ? wipedAt( vSpot, 1.0, vFoot, vec2( ${WIPERS[0].toFixed(2)}, ${WIPERS[1].toFixed(2)} ), ${WIPER_LONG.toFixed(2)} ) : 0.0 )`)}
${SKY_IN_IT}
vec3 gv = normalize( vViewPosition );
float gf = 0.1 + 0.9 * pow( 1.0 - saturate( dot( normal, gv ) ), 4.0 );
totalEmissiveRadiance += skyIn( gv ) * uGlassLight * ( 0.35 + 0.65 * gf );
diffuseColor.a = mix( diffuseColor.a, 0.88, max( gf, 0.4 * bead ) );`);
    };
    m.customProgramCacheKey = () => 'bus-glass-4';
    return { m, open };
}

/** The windows from outside: a faint tint and the sky's shine (the fleet's own panes are left out on a hollow bus). */
export function buildGlass(s: BusSpec): BufferGeometry {
    const m = new Shell();
    const hx = s.width / 2 + 0.005, f = -s.len / 2, r = s.len / 2, w0 = f + 0.5, w1 = r - 0.55;
    const spans: [number, number][] = [[w0, s.doors[0]![0]], [s.doors[0]![1], s.doors[1]![0]], [s.doors[1]![1], w1]];
    for (const [a, b] of spans) m.quad([hx, s.winLo, a], [hx, s.winLo, b], [hx, s.winHi, b], [hx, s.winHi, a], '#ffffff', [1, 0, 0]);
    for (const [z0, z1] of s.doors) for (const { far, y0, y1, pane: [p, q, lo, hi] } of leavesOf(s, z0, z1)) {
        const x = (y: number) => s.width / 2 + 0.002 - (0.02 * (y - y0)) / (y1 - y0);
        m.quad([x(lo), lo, p], [x(lo), lo, q], [x(hi), hi, q], [x(hi), hi, p], '#ffffff', [1, 0, 0], Math.sign(far) * 100 + far);   // (its kind: a leaf's, how far it slides)
    }
    m.quad([-hx, s.winLo, w0], [-hx, s.winLo, w1], [-hx, s.winHi, w1], [-hx, s.winHi, w0], '#ffffff', [-1, 0, 0]);
    m.quad([-hx * 0.9, s.winLo + 0.05, f - 0.06], [hx * 0.9, s.winLo + 0.05, f - 0.06], [hx * 0.9, s.height - 0.35, f - 0.06], [-hx * 0.9, s.height - 0.35, f - 0.06], '#ffffff', [0, 0, -1], s.winLo + 0.05);   // (its kind: how high its wipers turn)
    // the rear window, bowed as the back is (models.ts)
    for (const sx of [-1, 1]) { const x = sx * REAR_PANE(s); m.quad([0, s.winLo, r + 0.032], [x, s.winLo, r + 0.02], [x, s.winHi, r + 0.02], [0, s.winHi, r + 0.032], '#ffffff', [0, 0, 1]); }
    return m.geometry();
}

// ---------- the display ----------

/** What the next-stop display shows. */
export type DisplayText = { line: string; next: string; stopping: boolean; clock: string };

function drawDisplay(c: HTMLCanvasElement, d: DisplayText) {
    const g = c.getContext('2d');
    if (!g) return;
    const W = c.width, H = c.height;
    g.fillStyle = '#050605'; g.fillRect(0, 0, W, H);
    g.textBaseline = 'middle';
    // the line's number in a box
    g.fillStyle = '#ffb21a';
    g.fillRect(8, 8, H - 16 + 20, H - 16);
    g.fillStyle = '#050605';
    g.font = `bold ${Math.round(H * 0.55)}px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.fillText(d.line, 8 + (H - 16 + 20) / 2, H / 2 + 2, H);
    g.textAlign = 'left';
    const x0 = H + 30;
    if (d.stopping) {
        g.fillStyle = '#ff3a2a';
        g.font = `bold ${Math.round(H * 0.5)}px system-ui, sans-serif`;
        g.fillText('STANNAR', W - 210, H / 2 + 2, 200);
    } else {
        g.fillStyle = '#ffb21a';
        g.font = `${Math.round(H * 0.42)}px system-ui, sans-serif`;
        g.fillText(d.clock, W - 120, H / 2 + 2, 110);
    }
    g.fillStyle = '#ffb21a';
    g.font = `${Math.round(H * 0.5)}px system-ui, sans-serif`;
    let t = d.next;
    const room = W - x0 - 225;
    while (t.length > 3 && g.measureText(t).width > room) t = t.slice(0, -2) + '…';
    g.fillText(t, x0, H / 2 + 2);
}

// ---------- one bus's inside ----------

const shells = new Map<BusSpec, { plan: SeatPlan; shell: BufferGeometry; glass: BufferGeometry }>();
export function planOf(s: BusSpec): SeatPlan { return shellOf(s).plan; }
function shellOf(s: BusSpec) {
    let e = shells.get(s);
    if (!e) { const plan = seatPlan(s); e = { plan, shell: buildShell(s, plan), glass: buildGlass(s) }; shells.set(s, e); }
    return e;
}

export class Interior {
    readonly group = new Group();
    readonly plan: SeatPlan;
    private readonly people: Mesh;
    /** which seats have a passenger now */
    sitting: readonly number[] = [];
    private readonly folk: Shown = { who: '-', close: false };
    private glass = spareGlass.pop() ?? busGlass();
    /** how far its doors are open, 0..1 */
    set open(k: number) { this.glass.open.value = k; }
    private canvas = document.createElement('canvas');
    private tex: CanvasTexture;
    private screen: MeshBasicMaterial;
    private plane: PlaneGeometry;
    private shown = '';

    constructor(readonly spec: BusSpec, private readonly seed: number) {
        const e = shellOf(spec);
        this.plan = e.plan;
        const shell = new Mesh(e.shell, material), people = this.people = new Mesh(new BufferGeometry(), material), glass = new Mesh(e.glass, this.glass.m);
        for (const m of [shell, people]) m.matrixAutoUpdate = false;
        glass.renderOrder = 2;
        glass.matrixAutoUpdate = false;
        this.canvas.width = 832; this.canvas.height = 64;
        this.tex = new CanvasTexture(this.canvas);
        this.tex.colorSpace = SRGBColorSpace;
        this.screen = new MeshBasicMaterial({ map: this.tex, toneMapped: false });
        this.plane = new PlaneGeometry(1.6, 0.123);
        const p = e.plan;
        // under the ceiling behind the cab, facing back down the bus
        const display = new Mesh(this.plane, this.screen);
        display.position.set(0, p.ceil - 0.2, p.cab + 0.05);
        display.updateMatrix();
        display.matrixAutoUpdate = false;
        this.group.add(shell, people, glass, display);
    }

    /** Who sits in it now ([seat, their number]), `away` metres from the camera; made anew only when somebody has got on or off, or one comes near. */
    seat(who: readonly (readonly [number, number])[], away: number) {
        if (!anew(this.folk, [driverOf(this.seed), ...who.map(([, w]) => w)], who.join(), away)) return;
        this.sitting = who.map(([i]) => i);
        this.people.geometry.dispose();
        this.people.geometry = buildSitters(this.spec, this.plan, this.seed, who, this.folk.close);
    }

    /** What the display shows; it is drawn anew only when that changes. */
    show(d: DisplayText) {
        const k = `${d.line}|${d.next}|${d.stopping}|${d.clock}`;
        if (k === this.shown) return;
        this.shown = k;
        drawDisplay(this.canvas, d);
        this.tex.needsUpdate = true;
    }

    dispose() {
        this.people.geometry.dispose();
        this.tex.dispose();
        this.screen.dispose();
        spareGlass.push(this.glass);
        this.plane.dispose();
    }
}
