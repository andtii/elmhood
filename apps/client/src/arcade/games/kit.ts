// What the games share: a seeded random, a few colours, text in the arcade's own lettering.
import { GH, GW } from './types.ts';

/** A small seeded random (mulberry32): the same numbers for the same seed. */
export function rng(seed: number) {
    let a = seed >>> 0 || 0x9e3779b9;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

export const NEON = { pink: '#ff3ea5', cyan: '#2de2e6', amber: '#ffc845', green: '#3dff9b', violet: '#9b7bff', orange: '#ff6b3d', white: '#f4f0ff', ink: '#07060c', dim: '#2a2438' };

/** Text in the arcade's lettering: `size` px, centred on x unless `align` says otherwise. */
export function text(g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, col: string, align: CanvasTextAlign = 'center') {
    g.font = `bold ${size}px "Courier New", ui-monospace, monospace`;
    g.textAlign = align; g.textBaseline = 'middle';
    g.fillStyle = col;
    g.fillText(s, x, y);
}

/** The bar along the top: the score, and something on the right (lives, balls, a level). */
export function hud(g: CanvasRenderingContext2D, score: number, right: string, col = NEON.cyan) {
    g.fillStyle = 'rgba(7,6,12,0.75)';
    g.fillRect(0, 0, GW, 18);
    text(g, String(score).padStart(6, '0'), 6, 10, 13, col, 'left');
    text(g, right, GW - 6, 10, 12, NEON.white, 'right');
}

/** GAME OVER over the screen, blinking "tryck A". */
export function gameOver(g: CanvasRenderingContext2D, score: number, t: number, word = 'GAME OVER') {
    g.fillStyle = 'rgba(7,6,12,0.7)';
    g.fillRect(0, GH / 2 - 44, GW, 88);
    text(g, word, GW / 2, GH / 2 - 18, 24, NEON.pink);
    text(g, `${score} poäng`, GW / 2, GH / 2 + 8, 14, NEON.white);
    if (Math.floor(t * 2) % 2 === 0) text(g, 'tryck A', GW / 2, GH / 2 + 30, 11, NEON.amber);
}

export const clear = (g: CanvasRenderingContext2D, col = NEON.ink) => { g.fillStyle = col; g.fillRect(0, 0, GW, GH); };
