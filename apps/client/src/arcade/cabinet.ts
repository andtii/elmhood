// The machines' shapes: cabinets, tables, seats and lanes, built into one body mesh, one glowing
// mesh (marquees, trim, buttons) and a list of screen rectangles the layer draws its games on (screens.ts).
// Each machine is built in its own frame: u to the right as the player sees it, v toward the
// player, y up from its floor.
import { Color } from 'three';
import type { MeshBuilder, V3 } from '@elmhood/town-kit';
import type { Machine } from './types.ts';

/** A screen's corners as the player sees it: bottom left, bottom right, top right, top left. */
export type ScreenQuad = { game: string; corners: [V3, V3, V3, V3] };

type P = (u: number, v: number, y: number) => V3;

const C = (s: string) => new Color(s);
const BLACK = C('#101016'), SHELL = C('#1d1a26'), STEEL = C('#8a8f9a'), WOOD = C('#5a3420'), FELT = C('#1a2a3a'), SEAT = C('#2a2a34');

export function frameOf(mc: Machine): P {
    const { x, y, z, fx, fz } = mc;
    return (u, v, h) => [x + fz * u + fx * v, y + h, z - fx * u + fz * v];
}

/** A box between u0..u1, v0..v1, y0..y1 in a machine's frame. */
function boxIn(m: MeshBuilder, p: P, mc: Machine, u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, col: Color) {
    const { fx, fz } = mc, R: V3 = [fz, 0, -fx], F: V3 = [fx, 0, fz], neg = (a: V3): V3 => [-a[0], -a[1], -a[2]];
    m.quad(p(u0, v0, y1), p(u1, v0, y1), p(u1, v1, y1), p(u0, v1, y1), col, [0, 1, 0]);
    m.quad(p(u0, v0, y0), p(u1, v0, y0), p(u1, v1, y0), p(u0, v1, y0), col, [0, -1, 0]);
    m.quad(p(u0, v1, y0), p(u1, v1, y0), p(u1, v1, y1), p(u0, v1, y1), col, F);
    m.quad(p(u0, v0, y0), p(u1, v0, y0), p(u1, v0, y1), p(u0, v0, y1), col, neg(F));
    m.quad(p(u1, v0, y0), p(u1, v1, y0), p(u1, v1, y1), p(u1, v0, y1), col, R);
    m.quad(p(u0, v0, y0), p(u0, v1, y0), p(u0, v1, y1), p(u0, v0, y1), col, neg(R));
}

/** A slab whose top slopes: y at v0 is ya, at v1 yb (pinball and lane tops). */
function slope(m: MeshBuilder, p: P, mc: Machine, u0: number, u1: number, v0: number, v1: number, ya: number, yb: number, t: number, col: Color) {
    const { fx, fz } = mc, R: V3 = [fz, 0, -fx], F: V3 = [fx, 0, fz];
    m.quad(p(u0, v0, ya), p(u1, v0, ya), p(u1, v1, yb), p(u0, v1, yb), col, [0, 1, 0]);
    m.quad(p(u0, v0, ya - t), p(u1, v0, ya - t), p(u1, v1, yb - t), p(u0, v1, yb - t), col, [0, -1, 0]);
    m.quad(p(u1, v0, ya - t), p(u1, v1, yb - t), p(u1, v1, yb), p(u1, v0, ya), col, R);
    m.quad(p(u0, v0, ya - t), p(u0, v1, yb - t), p(u0, v1, yb), p(u0, v0, ya), col, [-R[0], 0, -R[2]]);
    m.quad(p(u0, v1, yb - t), p(u1, v1, yb - t), p(u1, v1, yb), p(u0, v1, yb), col, F);
    m.quad(p(u0, v0, ya - t), p(u1, v0, ya - t), p(u1, v0, ya), p(u0, v0, ya), col, [-F[0], 0, -F[2]]);
}

/** A joystick and buttons on a panel at height y, centred on u. */
function controls(m: MeshBuilder, glow: MeshBuilder, p: P, mc: Machine, u: number, v: number, y: number, trim: Color) {
    boxIn(m, p, mc, u - 0.12, u - 0.1, v - 0.01, v + 0.01, y, y + 0.09, STEEL);
    boxIn(glow, p, mc, u - 0.135, u - 0.085, v - 0.025, v + 0.025, y + 0.09, y + 0.13, C('#ff3ea5'));
    for (const [du, col] of [[0.03, '#2de2e6'], [0.09, '#ffc845'], [0.15, '#3dff9b']] as const) boxIn(glow, p, mc, u + du - 0.02, u + du + 0.02, v - 0.02, v + 0.02, y, y + 0.025, C(col));
    void trim;
}

/** Builds one machine; returns its screens. */
export function buildMachine(m: MeshBuilder, glow: MeshBuilder, mc: Machine): ScreenQuad[] {
    const p = frameOf(mc), trim = C(mc.trim), screens: ScreenQuad[] = [];
    const screen = (bl: V3, br: V3, tr: V3, tl: V3) => screens.push({ game: mc.game, corners: [bl, br, tr, tl] });
    switch (mc.kind) {
        case 'upright': {
            const w = 0.36;
            boxIn(m, p, mc, -w, w, -0.42, 0.28, 0, 0.92, SHELL);              // the lower body
            boxIn(m, p, mc, -w, w, -0.42, 0.42, 0.88, 0.98, SHELL);           // the control panel
            boxIn(m, p, mc, -w, w, -0.42, 0.08, 0.98, 1.86, SHELL);           // the screen's housing
            boxIn(m, p, mc, -w - 0.01, w + 0.01, -0.42, 0.24, 1.86, 2.1, BLACK); // the marquee box
            boxIn(glow, p, mc, -w + 0.02, w - 0.02, 0.24, 0.245, 1.89, 2.07, trim);
            for (const s of [-1, 1]) boxIn(glow, p, mc, s * w - 0.006, s * w + 0.006, -0.42, 0.42, 0.02, 0.06, trim);   // a strip of light along each side's foot
            for (const s of [-1, 1]) boxIn(glow, p, mc, s * (w + 0.005) - 0.004, s * (w + 0.005) + 0.004, 0.0, 0.04, 0.98, 1.86, trim);   // a line of light up each side's front edge
            boxIn(m, p, mc, -0.3, 0.3, 0.08, 0.1, 1.02, 1.72, BLACK);          // the bezel
            screen(p(-0.27, 0.105, 1.06), p(0.27, 0.105, 1.06), p(0.27, 0.105, 1.68), p(-0.27, 0.105, 1.68));
            controls(m, glow, p, mc, 0, 0.3, 0.98, trim);
            boxIn(glow, p, mc, -0.06, 0.06, 0.281, 0.285, 0.55, 0.65, C('#ffc845'));   // the coin door's light
            break;
        }
        case 'quad': {
            const w = 0.8;
            boxIn(m, p, mc, -w, w, -0.5, 0.3, 0, 0.92, SHELL);
            boxIn(m, p, mc, -w, w, -0.5, 0.5, 0.88, 0.98, SHELL);
            boxIn(m, p, mc, -w, w, -0.5, 0.05, 0.98, 1.95, SHELL);
            boxIn(m, p, mc, -w - 0.01, w + 0.01, -0.5, 0.22, 1.95, 2.22, BLACK);
            boxIn(glow, p, mc, -w + 0.03, w - 0.03, 0.22, 0.225, 1.98, 2.19, trim);
            boxIn(m, p, mc, -0.66, 0.66, 0.05, 0.07, 1.0, 1.9, BLACK);
            screen(p(-0.62, 0.075, 1.04), p(0.62, 0.075, 1.04), p(0.62, 0.075, 1.86), p(-0.62, 0.075, 1.86));
            for (const u of [-0.6, -0.2, 0.2, 0.6]) controls(m, glow, p, mc, u, 0.3, 0.98, trim);
            for (const s of [-1, 1]) boxIn(glow, p, mc, s * w - 0.006, s * w + 0.006, -0.5, 0.5, 0.02, 0.06, trim);
            break;
        }
        case 'table': {
            // air hockey: the playfield on top is the screen; a scoreboard at the far end
            const w = 0.55, l = 1.05;
            for (const [u, v] of [[-w + 0.08, -l + 0.1], [w - 0.08, -l + 0.1], [-w + 0.08, l - 0.1], [w - 0.08, l - 0.1]]) boxIn(m, p, mc, u! - 0.05, u! + 0.05, v! - 0.05, v! + 0.05, 0, 0.7, BLACK);
            boxIn(m, p, mc, -w, w, -l, l, 0.6, 0.78, SHELL);
            for (const s of [-1, 1]) boxIn(m, p, mc, s > 0 ? w - 0.04 : -w, s > 0 ? w : -w + 0.04, -l, l, 0.78, 0.84, trim);
            for (const s of [-1, 1]) boxIn(m, p, mc, -w, w, s > 0 ? l - 0.04 : -l, s > 0 ? l : -l + 0.04, 0.78, 0.84, trim);
            boxIn(glow, p, mc, -w - 0.005, w + 0.005, -l - 0.005, l + 0.005, 0.6, 0.62, trim);
            screen(p(-w + 0.04, l - 0.04, 0.8), p(w - 0.04, l - 0.04, 0.8), p(w - 0.04, -l + 0.04, 0.8), p(-w + 0.04, -l + 0.04, 0.8));
            boxIn(m, p, mc, -0.04, 0.04, -l - 0.02, -l + 0.04, 0.84, 1.5, BLACK);
            boxIn(m, p, mc, -0.42, 0.42, -l - 0.06, -l + 0.02, 1.5, 1.78, BLACK);
            boxIn(glow, p, mc, -0.4, 0.4, -l + 0.02, -l + 0.025, 1.52, 1.76, trim);
            break;
        }
        case 'pinball': {
            const w = 0.36, l = 0.72, front = 0.86, back = 1.04;
            for (const [u, v] of [[-w + 0.04, -l + 0.06], [w - 0.04, -l + 0.06], [-w + 0.04, l - 0.06], [w - 0.04, l - 0.06]]) boxIn(m, p, mc, u! - 0.03, u! + 0.03, v! - 0.03, v! + 0.03, 0, 0.8, STEEL);
            slope(m, p, mc, -w, w, -l, l, back, front, 0.28, SHELL);
            for (const s of [-1, 1]) slope(glow, p, mc, s * w - 0.006, s * w + 0.006, -l, l, back - 0.12, front - 0.12, 0.03, trim);
            // the glass over the playfield is the screen
            screen(p(-w + 0.03, l - 0.04, front + 0.005), p(w - 0.03, l - 0.04, front + 0.005), p(w - 0.03, -l + 0.06, back + 0.005), p(-w + 0.03, -l + 0.06, back + 0.005));
            boxIn(m, p, mc, -w, w, -l, -l + 0.18, back - 0.1, 1.85, SHELL);         // the backbox
            // the backglass shows the table's attract loop in a frame of light
            for (const [u0, u1, y0, y1] of [[-w + 0.02, w - 0.02, back + 0.17, back + 0.2], [-w + 0.02, w - 0.02, 1.79, 1.82], [-w + 0.02, -w + 0.05, back + 0.17, 1.82], [w - 0.05, w - 0.02, back + 0.17, 1.82]] as const) boxIn(glow, p, mc, u0, u1, -l + 0.18, -l + 0.186, y0, y1, trim);
            screen(p(-w + 0.06, -l + 0.187, back + 0.21), p(w - 0.06, -l + 0.187, back + 0.21), p(w - 0.06, -l + 0.187, 1.78), p(-w + 0.06, -l + 0.187, 1.78));
            for (const s of [-1, 1]) boxIn(glow, p, mc, s * (w + 0.01) - 0.012, s * (w + 0.01) + 0.012, l - 0.02, l + 0.02, front - 0.16, front - 0.1, C('#f4f0ff'));   // the flipper buttons
            boxIn(m, p, mc, -0.02, 0.02, l, l + 0.12, front - 0.14, front - 0.1, STEEL);   // the plunger
            break;
        }
        case 'racer': {
            const w = 0.42;
            boxIn(m, p, mc, -w, w, -0.95, -0.35, 0, 1.0, SHELL);                    // the screen's housing
            boxIn(m, p, mc, -w, w, -0.95, -0.45, 1.0, 1.55, SHELL);
            boxIn(glow, p, mc, -w + 0.02, w - 0.02, -0.45, -0.445, 1.36, 1.52, trim);
            boxIn(m, p, mc, -0.34, 0.34, -0.36, -0.34, 0.72, 1.3, BLACK);
            screen(p(-0.31, -0.335, 0.75), p(0.31, -0.335, 0.75), p(0.31, -0.335, 1.27), p(-0.31, -0.335, 1.27));
            boxIn(m, p, mc, -0.2, 0.2, -0.35, -0.1, 0.6, 0.7, SHELL);               // the wheel's column
            boxIn(glow, p, mc, -0.16, 0.16, -0.1, -0.06, 0.66, 0.7, trim);          // the wheel (a bar of light)
            boxIn(m, p, mc, -w, w, -0.35, 0.95, 0, 0.18, BLACK);                    // the base
            boxIn(m, p, mc, -0.26, 0.26, 0.3, 0.75, 0.18, 0.48, SEAT);              // the seat
            boxIn(m, p, mc, -0.26, 0.26, 0.75, 0.92, 0.18, 1.0, SEAT);
            for (const s of [-1, 1]) boxIn(glow, p, mc, s * w - 0.006, s * w + 0.006, -0.95, 0.95, 0.02, 0.05, trim);
            break;
        }
        case 'lane': {
            // a skee-ball lane: the lane rises toward the rings; its top is the screen
            const w = 0.42, l = 1.6;
            boxIn(m, p, mc, -w, w, -l, l, 0, 0.55, WOOD);
            slope(m, p, mc, -w, w, -l, l - 0.3, 1.25, 0.72, 0.17, WOOD);
            boxIn(m, p, mc, -w, w, l - 0.3, l, 0.55, 0.78, SHELL);
            for (const s of [-1, 1]) slope(m, p, mc, s > 0 ? w - 0.05 : -w, s > 0 ? w : -w + 0.05, -l, l - 0.3, 1.38, 0.85, 0.13, trim);
            screen(p(-w + 0.05, l - 0.3, 0.725), p(w - 0.05, l - 0.3, 0.725), p(w - 0.05, -l + 0.05, 1.255), p(-w + 0.05, -l + 0.05, 1.255));
            boxIn(m, p, mc, -w, w, -l, -l + 0.12, 1.1, 2.2, SHELL);                 // the back with its marquee
            boxIn(glow, p, mc, -w + 0.03, w - 0.03, -l + 0.12, -l + 0.125, 1.85, 2.15, trim);
            boxIn(glow, p, mc, -w + 0.02, w - 0.02, l - 0.005, l + 0.002, 0.6, 0.66, C('#ffc845'));
            break;
        }
        case 'dart': {
            // an electronic dartboard: its board and scores are the screen (the game draws both), in a
            // tall housing on the wall; a catch ring under it, the throwing line glowing on the floor
            const w = 0.4, back = -0.28, face = -0.04;
            boxIn(m, p, mc, -0.3, 0.3, back, -0.02, 0, 0.98, SHELL);                 // the lower body
            boxIn(m, p, mc, -0.34, 0.34, back, 0.2, 0.98, 1.06, BLACK);              // the catch tray
            boxIn(glow, p, mc, -0.33, 0.33, 0.2, 0.205, 0.995, 1.045, trim);
            boxIn(m, p, mc, -w, w, back, face, 1.06, 2.2, SHELL);                    // round the board
            for (const s of [-1, 1]) boxIn(m, p, mc, s > 0 ? w - 0.05 : -w, s > 0 ? w : -w + 0.05, face, 0.16, 1.06, 2.2, SHELL);   // the cheeks that catch a stray dart
            boxIn(m, p, mc, -w - 0.01, w + 0.01, back, 0.18, 2.2, 2.42, BLACK);      // the marquee
            boxIn(glow, p, mc, -w + 0.03, w - 0.03, 0.18, 0.185, 2.24, 2.38, trim);
            for (const s of [-1, 1]) boxIn(glow, p, mc, s * (w + 0.005) - 0.004, s * (w + 0.005) + 0.004, 0.155, 0.165, 1.06, 2.2, trim);
            boxIn(m, p, mc, -0.345, 0.345, face, face + 0.01, 1.215, 2.165, BLACK);  // the bezel
            // 3 : 4 like the game's screen, the board's middle (y 146 of 320) at 1.73 m
            screen(p(-0.33, face + 0.015, 1.25), p(0.33, face + 0.015, 1.25), p(0.33, face + 0.015, 2.13), p(-0.33, face + 0.015, 2.13));
            boxIn(glow, p, mc, -0.05, 0.05, -0.019, -0.015, 0.6, 0.66, C('#ffc845'));   // the coin slot's light
            boxIn(glow, p, mc, -0.45, 0.45, 2.36, 2.42, 0, 0.008, trim);               // the throwing line, 2.37 m from the board
            break;
        }
    }
    return screens;
}

/** The solid of a machine: one box round it. */
export function solidOf(m: MeshBuilder, mc: Machine) {
    const p = frameOf(mc), c = C('#000');
    const s: Record<Machine['kind'], [number, number, number, number, number]> = {
        upright: [0.36, -0.42, 0.42, 0, 2.1], quad: [0.8, -0.5, 0.5, 0, 2.2], table: [0.55, -1.08, 1.05, 0, 0.84],
        pinball: [0.37, -0.72, 0.72, 0, 1.1], racer: [0.42, -0.95, 0.95, 0, 1.2], lane: [0.42, -1.6, 1.6, 0, 1.3],
        dart: [0.4, -0.28, 0.22, 0, 2.4],
    };
    const [w, v0, v1, y0, y1] = s[mc.kind];
    boxIn(m, p, mc, -w, w, v0, v1, y0, y1, c);
}
