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
// the bus), the display (its own canvas). Bus frame as models.ts.
import { BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, FrontSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { seatPlan, CUSHION, SEAT_H, SEAT_W, type BusSpec, type SeatPlan } from './seats.ts';

/** What a triangle is, for the shader: plain, moquette, a ceiling lamp, a stop button, a screen. */
const PLAIN = 0, MOQUETTE = 1, LAMP = 2, BUTTON = 3, SCREEN = 4;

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
function seat(m: Shell, x: number, z: number, y: number, fold: boolean, aisleSide: number) {
    const hw = SEAT_W / 2 - 0.02;
    if (fold) {
        // folded up against the wall: a flat panel and its hinge
        m.box(x - 0.2, x - 0.14, y + 0.45, y + 0.9, z - 0.2, z + 0.2, SHELL);
        m.quad([x - 0.139, y + 0.48, z - 0.18], [x - 0.139, y + 0.48, z + 0.18], [x - 0.139, y + 0.87, z + 0.18], [x - 0.139, y + 0.87, z - 0.18], '#25335a', [1, 0, 0], MOQUETTE);
        return;
    }
    const top = y + SEAT_H;
    m.box(x - 0.05, x + 0.05, y, top - 0.08, z + 0.12, z + 0.3, DARK, PLAIN, 't');      // the leg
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
    m.quad([-w, fl, front], [w, fl, front], [w, fl, rear], [-w, fl, rear], LINO, [0, 1, 0]);
    for (let z = front + 0.4; z < rear; z += 1.1) m.quad([-0.08, fl + 0.002, z], [0.08, fl + 0.002, z], [0.08, fl + 0.002, z + 0.04], [-0.08, fl + 0.002, z + 0.04], LINO_DOT, [0, 1, 0]);
    for (const [a, b] of doors) {
        m.quad([w - 0.12, fl + 0.003, a], [w + 0.07, fl + 0.003, a], [w + 0.07, fl + 0.003, b], [w - 0.12, fl + 0.003, b], YELLOW, [0, 1, 0]);
    }
    // the rear podium (the engine under it), with a yellow edge on its step
    m.box(-w, w, fl, fl + p.podium, bench - 0.08, rear, LINO, PLAIN, 'b');
    m.quad([-w, fl + p.podium + 0.002, bench - 0.08], [w, fl + p.podium + 0.002, bench - 0.08], [w, fl + p.podium + 0.002, bench - 0.02], [-w, fl + p.podium + 0.002, bench - 0.02], YELLOW, [0, 1, 0]);
    // podiums over the wheels, under the seats there
    for (const a of s.axles) for (const sx of [-1, 1]) {
        const x0 = sx < 0 ? -w : 0.27, x1 = sx < 0 ? -0.27 : w;
        const z0 = a - 0.75, z1 = a + 0.75;
        if (sx > 0 && doors.some(([d0, d1]) => z1 > d0 && z0 < d1)) continue;
        m.box(x0, x1, fl, fl + p.podium, z0, z1, LOWER, PLAIN, 'b');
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
    // the back wall and the windscreen's frame
    m.quad([-w, fl, rear], [w, fl, rear], [w, s.winLo, rear], [-w, s.winLo, rear], LOWER, [0, 0, -1]);
    m.quad([-w, s.winHi, rear], [w, s.winHi, rear], [w, ceil, rear], [-w, ceil, rear], PANEL, [0, 0, -1]);
    for (const sx of [-1, 1]) m.quad([sx * 0.45, s.winLo, rear], [sx * w, s.winLo, rear], [sx * w, s.winHi, rear], [sx * 0.45, s.winHi, rear], PANEL, [0, 0, -1]);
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
        seat(m, st.x, st.z, st.y, st.fold, aisle);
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

/** Somebody sitting: the body and the legs in their clothes, the head in their skin and hair. */
function sitter(m: Shell, x: number, z: number, y: number, h: number) {
    const k = (n: number) => { const v = Math.sin(h * 917.3 + n * 78.233) * 43758.5453; return v - Math.floor(v); };
    const shirts = ['#3b4a6b', '#7a2b2b', '#2f5a3a', '#bfb8a6', '#20252b', '#6d4d8a', '#c78a2a', '#5d6670'];
    const legs = ['#22283a', '#2b2b2b', '#4a3b2a', '#3a4a5a'];
    const skin = ['#f0c8a8', '#d9a682', '#a87451', '#6e4a33'];
    const hair = ['#2a1d14', '#5b3a22', '#a5824d', '#d8c49a', '#7a7a76', '#151515'];
    const top = shirts[Math.floor(k(1) * shirts.length)]!, low = legs[Math.floor(k(2) * legs.length)]!;
    const s = y + SEAT_H;
    m.box(x - 0.13, x + 0.13, s, s + 0.14, z + 0.02, z + 0.4, low);                  // thighs
    m.box(x - 0.12, x + 0.12, y + 0.02, s, z - 0.06, z + 0.08, low, PLAIN, 'b');       // shins
    m.box(x - 0.17, x + 0.17, s + 0.1, s + 0.62, z + 0.3, z + 0.52, top);              // body
    m.box(x - 0.19, x - 0.15, s + 0.2, s + 0.58, z + 0.18, z + 0.46, top);             // arms
    m.box(x + 0.15, x + 0.19, s + 0.2, s + 0.58, z + 0.18, z + 0.46, top);
    const hy = s + 0.66;
    m.box(x - 0.09, x + 0.09, hy, hy + 0.22, z + 0.32, z + 0.5, skin[Math.floor(k(3) * skin.length)]!);
    m.box(x - 0.1, x + 0.1, hy + 0.15, hy + 0.25, z + 0.33, z + 0.53, hair[Math.floor(k(4) * hair.length)]!);
}

/** Who sits in a bus: about a third of its seats, by the bus's own number (0..1), and the driver. `free`: seats nobody takes (the player's). */
export function sittersOf(p: SeatPlan, seed: number, free: Set<number> = new Set()): number[] {
    const out: number[] = [];
    p.seats.forEach((st, i) => {
        if (st.fold || free.has(i)) return;
        const v = Math.sin((i + 1) * 12.9898 + seed * 311.7) * 43758.5453;
        if (v - Math.floor(v) < 0.3) out.push(i);
    });
    return out;
}

export function buildSitters(s: BusSpec, p: SeatPlan, seed: number): BufferGeometry {
    const m = new Shell();
    for (const i of sittersOf(p, seed)) { const st = p.seats[i]!; sitter(m, st.x, st.z, st.y, seed * 1000 + i); }
    // the driver, in the cab's seat (the wheel is at f + 0.82)
    sitter(m, -0.62, -s.len / 2 + 0.82 + 0.3, p.floor, seed * 1000 + 999);
    return m.geometry();
}

// ---------- material ----------

/** How bright the bus's own lights are (set each frame by Buses.tsx): 1 at night, a little by day. */
export const cabinLight = { value: 0.2 };

const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: FrontSide });
material.defines = { NO_WEATHER: '' };
material.onBeforeCompile = (sh) => {
    sh.uniforms.uCabin = cabinLight;
    sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aKind;\nflat varying float vKind;\nvarying vec3 vLocal;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind = aKind;\nvLocal = position;');
    sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uCabin;\nflat varying float vKind;\nvarying vec3 vLocal;')
        .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
if ( vKind > 0.5 && vKind < 1.5 ) {   // the moquette: dark blue with green, turquoise and a few orange flecks
    vec2 q = vec2( vLocal.x * 30.0, ( vLocal.y + vLocal.z ) * 30.0 );
    vec2 c = floor( q ), f = fract( q ) - 0.5;
    float h = fract( sin( dot( c, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
    float dash = step( abs( f.x + f.y * 0.6 ), 0.16 ) * step( abs( f.y ), 0.38 );
    vec3 fleck = h < 0.25 ? vec3( 0.16, 0.42, 0.12 ) : h < 0.42 ? vec3( 0.05, 0.36, 0.38 ) : h < 0.47 ? vec3( 0.55, 0.22, 0.04 ) : diffuseColor.rgb;
    diffuseColor.rgb = mix( diffuseColor.rgb, fleck, dash );
}`)
        .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
if ( vKind > 1.5 && vKind < 2.5 ) totalEmissiveRadiance += vec3( 1.0, 0.95, 0.85 ) * ( 0.3 + 1.6 * uCabin );
else if ( vKind > 2.5 && vKind < 3.5 ) totalEmissiveRadiance += diffuseColor.rgb * 0.25;
else if ( vKind > 3.5 ) totalEmissiveRadiance += diffuseColor.rgb * 0.8;
else totalEmissiveRadiance += diffuseColor.rgb * 0.22 * uCabin;   // the lamps' light on everything inside`);
};
material.customProgramCacheKey = () => 'bus-inside-1';

const glassMaterial = new MeshStandardMaterial({ color: '#1a2a30', roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.22, depthWrite: false, side: FrontSide });
glassMaterial.defines = { NO_WEATHER: '' };

/** The windows from outside: a faint tint and the sky's shine (the fleet's own panes are left out on a hollow bus). */
function buildGlass(s: BusSpec): BufferGeometry {
    const m = new Shell();
    const hx = s.width / 2 + 0.005, f = -s.len / 2, r = s.len / 2, w0 = f + 0.5, w1 = r - 0.55;
    const spans: [number, number][] = [[w0, s.doors[0]![0]], [s.doors[0]![1], s.doors[1]![0]], [s.doors[1]![1], w1]];
    for (const [a, b] of spans) m.quad([hx, s.winLo, a], [hx, s.winLo, b], [hx, s.winHi, b], [hx, s.winHi, a], '#ffffff', [1, 0, 0]);
    m.quad([-hx, s.winLo, w0], [-hx, s.winLo, w1], [-hx, s.winHi, w1], [-hx, s.winHi, w0], '#ffffff', [-1, 0, 0]);
    m.quad([-hx * 0.9, s.winLo + 0.05, f - 0.06], [hx * 0.9, s.winLo + 0.05, f - 0.06], [hx * 0.9, s.height - 0.35, f - 0.06], [-hx * 0.9, s.height - 0.35, f - 0.06], '#ffffff', [0, 0, -1]);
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
    private sitters: BufferGeometry;
    private canvas = document.createElement('canvas');
    private tex: CanvasTexture;
    private screen: MeshBasicMaterial;
    private plane: PlaneGeometry;
    private shown = '';

    constructor(readonly spec: BusSpec, seed: number) {
        const e = shellOf(spec);
        this.plan = e.plan;
        this.sitters = buildSitters(spec, e.plan, seed);
        const shell = new Mesh(e.shell, material), people = new Mesh(this.sitters, material), glass = new Mesh(e.glass, glassMaterial);
        for (const m of [shell, people]) m.matrixAutoUpdate = false;
        glass.renderOrder = 2;
        glass.matrixAutoUpdate = false;
        this.canvas.width = 832; this.canvas.height = 64;
        this.tex = new CanvasTexture(this.canvas);
        this.tex.colorSpace = SRGBColorSpace;
        this.screen = new MeshBasicMaterial({ map: this.tex, toneMapped: false, side: DoubleSide });
        this.plane = new PlaneGeometry(1.6, 0.123);
        const p = e.plan;
        // under the ceiling behind the cab, facing back down the bus
        const display = new Mesh(this.plane, this.screen);
        display.position.set(0, p.ceil - 0.2, p.cab + 0.05);
        display.updateMatrix();
        display.matrixAutoUpdate = false;
        this.group.add(shell, people, glass, display);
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
        this.sitters.dispose();
        this.tex.dispose();
        this.screen.dispose();
        this.plane.dispose();
    }
}
