import { clear, NEON, text } from './kit.ts';
import { GW } from './types.ts';

/** The board on the screen: its middle and the double ring's outside (px). */
export const CX = GW / 2, CY = 146, RB = 100;
/** The rings, as parts of RB: wider than a real board's so young players hit them. */
export const RING = { bull: 0.055, outer: 0.12, tripleIn: 0.55, tripleOut: 0.65, doubleIn: 0.9 };
export type Rings = typeof RING;
/** The numbers clockwise from the top. */
export const SECTORS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];

const BLACK = '#202225', CREAM = '#f0d7a1', RED = '#d32735', GREEN = '#008767';

/** Shared by the cabinet, fallback screen and 3D board print. */
export function drawFields(g: CanvasRenderingContext2D, aim = 0, dim = 1, rings = RING) {
    const ring = (r0: number, r1: number, a0: number, a1: number, col: string) => {
        g.fillStyle = col; g.beginPath(); g.arc(CX, CY, r1 * RB, a0, a1); g.arc(CX, CY, r0 * RB, a1, a0, true); g.closePath(); g.fill();
    };
    for (let i = 0; i < 20; i++) {
        const a0 = ((i * 18 - 9 - 90) * Math.PI) / 180, a1 = a0 + (18 * Math.PI) / 180, even = i % 2 === 0;
        ring(rings.outer, rings.tripleIn, a0, a1, even ? BLACK : CREAM);
        ring(rings.tripleIn, rings.tripleOut, a0, a1, even ? RED : GREEN);
        ring(rings.tripleOut, rings.doubleIn, a0, a1, even ? BLACK : CREAM);
        ring(rings.doubleIn, 1, a0, a1, even ? RED : GREEN);
        if (aim === SECTORS[i]) { g.globalAlpha = dim * 0.45; ring(rings.outer, 1, a0, a1, NEON.amber); g.globalAlpha = dim; }
    }
    g.fillStyle = GREEN; g.beginPath(); g.arc(CX, CY, rings.outer * RB, 0, Math.PI * 2); g.fill();
    g.fillStyle = RED; g.beginPath(); g.arc(CX, CY, rings.bull * RB, 0, Math.PI * 2); g.fill();
}

/** The board: its sectors, rings, wire and numbers; the number `aim` (Jorden runt) glows. */
export function drawBoard(g: CanvasRenderingContext2D, aim: number, dim = 1, rings = RING) {
    g.save();
    g.globalAlpha = dim;
    g.fillStyle = '#1a1622'; g.beginPath(); g.arc(CX, CY, RB * 1.2, 0, Math.PI * 2); g.fill();
    g.strokeStyle = NEON.cyan; g.lineWidth = 1.5; g.beginPath(); g.arc(CX, CY, RB * 1.2, 0, Math.PI * 2); g.stroke();
    drawFields(g, aim, dim, rings);
    if (aim === 21) { g.strokeStyle = NEON.amber; g.lineWidth = 2; g.beginPath(); g.arc(CX, CY, rings.outer * RB + 2, 0, Math.PI * 2); g.stroke(); }
    // the wire
    g.strokeStyle = 'rgba(200,200,210,0.5)'; g.lineWidth = 0.6;
    for (const r of [rings.outer, rings.tripleIn, rings.tripleOut, rings.doubleIn, 1]) { g.beginPath(); g.arc(CX, CY, r * RB, 0, Math.PI * 2); g.stroke(); }
    for (let i = 0; i < 20; i++) {
        const a = ((i * 18 - 9) * Math.PI) / 180;
        g.beginPath(); g.moveTo(CX + Math.sin(a) * rings.outer * RB, CY - Math.cos(a) * rings.outer * RB); g.lineTo(CX + Math.sin(a) * RB, CY - Math.cos(a) * RB); g.stroke();
    }
    for (let i = 0; i < 20; i++) {
        const a = (i * 18 * Math.PI) / 180, n = SECTORS[i]!;
        text(g, String(n), CX + Math.sin(a) * RB * 1.1, CY - Math.cos(a) * RB * 1.1 + 1, 10, aim === n ? NEON.amber : NEON.white);
    }
    g.restore();
}

export const dartCard = {
    id: 'dart', title: 'Dart', tag: '1–4P', colour: '#efb958', seats: 4,
    blurb: 'Kasta pil själv eller med kompisar: fem spelsätt',
    preview(g: CanvasRenderingContext2D, t: number) {
        clear(g, '#102521');
        drawBoard(g, SECTORS[Math.floor(t * 2) % 20]!);
        text(g, 'DART', CX, 293, 24, NEON.amber);
    },
};
