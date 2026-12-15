// An ice rink's markings (build.ts draws them for hockey): the red centre line, the two blue
// lines, the red goal lines from board to board, the blue centre circle, the four red face-off
// circles in the ends with their spots, the neutral zone's spots and each goal's light blue
// crease. Sized from a full 60 m rink and scaled to the court.
import { Color } from 'three';
import type { MeshBuilder, V3 } from '@elmhood/town-kit';
import { goalX, type TeamRules } from '@elmhood/sports';

export const RINK_RED = '#c8272d', RINK_BLUE = '#1f4fa8', CREASE = '#a9d2ee';

/** Half the rink's width at `x` along it, inside the rounded corners. */
export function halfWidthAt(r: TeamRules, x: number): number {
    const hy = r.wid / 2, e = Math.abs(x) - (r.len / 2 - r.corner);
    return e > 0 ? hy - (r.corner - Math.sqrt(Math.max(0, r.corner * r.corner - e * e))) : hy;
}

/** The blue lines' distance from the middle (m). */
export const blueLineX = (r: TeamRules) => r.len * 0.127;
/** Where the end zones' face-off spots are: x from the middle, y either side. */
export function faceSpots(r: TeamRules): { x: number; y: number } {
    return { x: r.len / 2 - r.goalLine - Math.min(6, r.len * 0.1), y: Math.min(7, r.wid * 0.27) };
}

/** Draws the markings with `w(x, h, y)` (court frame to world) a hair above the ice. */
export function rinkLines(m: MeshBuilder, w: (x: number, h: number, y: number) => V3, r: TeamRules) {
    const UP: V3 = [0, 1, 0], lh = 0.004;
    const red = new Color(RINK_RED), blue = new Color(RINK_BLUE), crease = new Color(CREASE);
    const band = (x0: number, x1: number, c: Color, h = lh) => {
        const y0 = halfWidthAt(r, x0) - 0.02, y1 = halfWidthAt(r, x1) - 0.02;
        m.quad(w(x0, h, -y0), w(x1, h, -y1), w(x1, h, y1), w(x0, h, y0), c, UP);
    };
    const ring = (cx: number, cy: number, R: number, t: number, c: Color, n = 40) => {
        for (let i = 0; i < n; i++) {
            const a0 = (i / n) * 2 * Math.PI, a1 = ((i + 1) / n) * 2 * Math.PI;
            m.quad(w(cx + Math.cos(a0) * R, lh, cy + Math.sin(a0) * R), w(cx + Math.cos(a1) * R, lh, cy + Math.sin(a1) * R),
                w(cx + Math.cos(a1) * (R - t), lh, cy + Math.sin(a1) * (R - t)), w(cx + Math.cos(a0) * (R - t), lh, cy + Math.sin(a0) * (R - t)), c, UP);
        }
    };
    const dot = (cx: number, cy: number, R: number, c: Color) => {
        const n = 16;
        for (let i = 0; i < n; i++) {
            const a0 = (i / n) * 2 * Math.PI, a1 = ((i + 1) / n) * 2 * Math.PI;
            m.tri(w(cx, lh * 1.5, cy), w(cx + Math.cos(a1) * R, lh * 1.5, cy + Math.sin(a1) * R), w(cx + Math.cos(a0) * R, lh * 1.5, cy + Math.sin(a0) * R), c, UP);
        }
    };
    const k = Math.min(1, r.len / 60), R = 4.5 * Math.min(1, r.wid / 30);
    // the centre line, the blue lines
    band(-0.15 * k, 0.15 * k, red);
    const bx = blueLineX(r);
    for (const s of [-1, 1]) band(s * bx - 0.15 * k, s * bx + 0.15 * k, blue);
    // the centre circle and spot
    ring(0, 0, R, 0.05, blue);
    dot(0, 0, 0.15, blue);
    // the neutral zone's spots, a little inside the blue lines
    const fs = faceSpots(r);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) dot(sx * (bx - 1.5 * k), sy * fs.y, 0.3, red);
    for (const t of [0, 1]) {
        const gx = goalX(r, t), s = t === 0 ? 1 : -1;
        // the goal line from board to board
        band(gx - 0.025, gx + 0.025, red, lh * 1.2);
        // the crease: a light blue half round in front of the goal, edged in red
        const cr = 1.8 * Math.max(0.75, k), n = 20;
        for (let i = 0; i < n; i++) {
            const a0 = -Math.PI / 2 + (i / n) * Math.PI, a1 = -Math.PI / 2 + ((i + 1) / n) * Math.PI;
            const p0 = w(gx - s * Math.cos(a0) * cr, lh, Math.sin(a0) * cr), p1 = w(gx - s * Math.cos(a1) * cr, lh, Math.sin(a1) * cr);
            m.tri(w(gx, lh, 0), p0, p1, crease, UP);
            const q0 = w(gx - s * Math.cos(a0) * (cr - 0.05), lh * 1.3, Math.sin(a0) * (cr - 0.05)), q1 = w(gx - s * Math.cos(a1) * (cr - 0.05), lh * 1.3, Math.sin(a1) * (cr - 0.05));
            const o0 = w(gx - s * Math.cos(a0) * cr, lh * 1.3, Math.sin(a0) * cr), o1 = w(gx - s * Math.cos(a1) * cr, lh * 1.3, Math.sin(a1) * cr);
            m.quad(o0, o1, q1, q0, red, UP);
        }
        // the end zone's face-off circles with their spots
        for (const sy of [-1, 1]) {
            const cx = s * fs.x, cy = sy * fs.y;
            ring(cx, cy, R, 0.05, red);
            dot(cx, cy, 0.3, red);
        }
    }
}
