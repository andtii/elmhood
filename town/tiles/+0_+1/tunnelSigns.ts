// What is painted on Köpmantunneln's signs, and the pictures on its wall: our own drawings.
import { INK, plate, word, type Board, type Ctx } from '../-2_+0/boards.ts';

const YELLOW = '#f0a53c';

const disc = (g: Ctx, w: number, rings: [number, string][]) => { for (const [r, col] of rings) { g.fillStyle = col; g.beginPath(); g.arc(w / 2, w / 2, (w / 2) * r, 0, 7); g.fill(); } };
const stroke = (g: Ctx, pts: [number, number][]) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };

/** A bicycle in a box of `s`, its middle at (x, y). */
function bike(g: Ctx, x: number, y: number, s: number, col: string) {
    g.strokeStyle = col; g.lineWidth = s * 0.055; g.lineCap = g.lineJoin = 'round';
    const P = (a: number, c: number): [number, number] => [x + a * s, y + c * s];
    for (const a of [-0.28, 0.28]) { g.beginPath(); g.arc(...P(a, 0.12), s * 0.2, 0, 7); g.stroke(); }
    stroke(g, [P(-0.28, 0.12), P(-0.12, -0.15), P(0.16, -0.15), P(-0.02, 0.12), P(-0.28, 0.12)]);
    stroke(g, [P(-0.02, 0.12), P(-0.16, -0.22)]);
    stroke(g, [P(0.28, 0.12), P(0.14, -0.24), P(0.24, -0.27)]);
    stroke(g, [P(-0.23, -0.23), P(-0.1, -0.23)]);
}
/** Someone walking, `s` tall, the feet at (x, y). */
function person(g: Ctx, x: number, y: number, s: number, col: string) {
    g.fillStyle = g.strokeStyle = col; g.lineCap = g.lineJoin = 'round';
    g.beginPath(); g.arc(x, y - s * 0.9, s * 0.1, 0, 7); g.fill();
    g.lineWidth = s * 0.2; stroke(g, [[x, y - s * 0.68], [x, y - s * 0.45]]);
    g.lineWidth = s * 0.1;
    stroke(g, [[x, y - s * 0.45], [x - s * 0.13, y]]); stroke(g, [[x, y - s * 0.45], [x + s * 0.15, y]]);
    stroke(g, [[x - s * 0.05, y - s * 0.72], [x - s * 0.2, y - s * 0.42]]); stroke(g, [[x + s * 0.05, y - s * 0.72], [x + s * 0.2, y - s * 0.45]]);
}

export const BIKE: Board = { w: 0.6, h: 0.6, disc: true, paint: (g, w) => { disc(g, w, [[1, INK.white], [0.94, INK.blue]]); bike(g, w / 2, w / 2, w * 0.7, INK.white); } };
export const WALK: Board = { w: 0.6, h: 0.6, disc: true, paint: (g, w) => { disc(g, w, [[1, INK.white], [0.94, INK.blue]]); person(g, w * 0.42, w * 0.82, w * 0.64, INK.white); person(g, w * 0.66, w * 0.82, w * 0.42, INK.white); } };

/** No higher than 3.0 m. */
export const HEIGHT: Board = {
    w: 0.64, h: 0.64, disc: true, paint: (g, w) => {
        disc(g, w, [[1, YELLOW], [0.97, INK.red], [0.76, YELLOW]]);
        g.fillStyle = INK.black;
        for (const s of [-1, 1]) { g.beginPath(); g.moveTo(w * 0.36, w * (0.5 + s * 0.36)); g.lineTo(w * 0.64, w * (0.5 + s * 0.36)); g.lineTo(w * 0.5, w * (0.5 + s * 0.18)); g.fill(); }
        word(g, '3,0 m', w / 2, w / 2, w * 0.24, INK.black, w * 0.62, 700);
    },
};
/** Blue and yellow: mind the edge. */
export const STRIPES: Board = { w: 1.85, h: 0.38, paint: (g, w, h) => { for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? YELLOW : '#2a55b8'; g.fillRect((w * i) / 7, 0, w / 7 + 1, h); } } };
export const NAME: Board = { w: 1.7, h: 0.36, paint: (g, w, h) => { plate(g, w, h, INK.white, INK.black); word(g, 'Köpmantunneln', w / 2, h / 2, h * 0.6, INK.black, w * 0.88, 600); } };
export const BANNER: Board = {
    w: 0.52, h: 1.15, paint: (g, w, h) => {
        g.fillStyle = '#e8642a'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#efe9de'; g.beginPath(); g.arc(w / 2, h * 0.42, w * 0.38, 0, 7); g.fill();
        ['ÄLMHULT', 'HOME OF', 'THE HOME'].forEach((s, i) => word(g, s, w / 2, h * (0.36 + i * 0.065), h * 0.05, '#4a4640', w * 0.62, 700));
    },
};
/** The path's blue sign: bicycles, both ways. */
export const CYCLE_TOTEM: Board = {
    w: 0.5, h: 1.35, paint: (g, w, h) => {
        g.fillStyle = '#1d3f86'; g.beginPath(); g.roundRect(0, 0, w, h, w * 0.5); g.fill();
        g.strokeStyle = INK.white; g.lineWidth = w * 0.04; g.beginPath(); g.arc(w / 2, w * 0.52, w * 0.38, 0, 7); g.stroke();
        bike(g, w / 2, w * 0.52, w * 0.52, INK.white);
        g.strokeRect(w * 0.18, h * 0.46, w * 0.64, h * 0.2);
        for (const [x, s] of [[0.38, 1], [0.62, -1]]) { stroke(g, [[w * x, h * (0.56 - 0.06 * s)], [w * x, h * (0.56 + 0.06 * s)]]); stroke(g, [[w * (x - 0.07), h * (0.56 + 0.03 * s)], [w * x, h * (0.56 + 0.065 * s)], [w * (x + 0.07), h * (0.56 + 0.03 * s)]]); }
        word(g, 'Köpmangatan', w / 2, h * 0.74, h * 0.06, INK.white, w * 0.76, 600);
    },
};

// ---- the pictures

/** A number 0..1 that is the same each time for the same two. */
const chance = (a: number, c: number) => { const s = Math.sin(a * 127.1 + c * 311.7) * 43758.5453; return s - Math.floor(s); };

/** Blotches of colour, as if painted on rough concrete. */
function wash(g: Ctx, w: number, h: number, seed: number, cols: string[], n: number, r: number, alpha: number) {
    g.globalAlpha = alpha;
    for (let i = 0; i < n; i++) { g.fillStyle = cols[Math.floor(chance(seed, i) * cols.length)]; g.beginPath(); g.ellipse(chance(seed + 1, i) * w, chance(seed + 2, i) * h, r * w * (0.4 + chance(seed + 3, i)), r * h * (0.4 + chance(seed + 4, i)), chance(seed + 5, i) * 3, 0, 7); g.fill(); }
    g.globalAlpha = 1;
}
function ground(g: Ctx, w: number, h: number, stops: string[]) {
    const k = g.createLinearGradient(0, 0, 0, h);
    stops.forEach((s, i) => k.addColorStop(i / (stops.length - 1), s));
    g.fillStyle = k; g.fillRect(0, 0, w, h);
}
/** Trunks of a wood, the far ones pale. */
function trunks(g: Ctx, w: number, h: number, seed: number, n: number, col: string) {
    for (let i = 0; i < n; i++) {
        const far = 1 - i / n, x = chance(seed, i) * w, t = w * (0.008 + 0.022 * (1 - far));
        g.globalAlpha = 0.25 + 0.6 * (1 - far); g.fillStyle = col;
        g.beginPath(); g.moveTo(x - t, h * 0.9); g.lineTo(x - t * 0.6, 0); g.lineTo(x + t * 0.6, 0); g.lineTo(x + t, h * 0.9); g.fill();
    }
    g.globalAlpha = 1;
}
/** A tall carved figure, long and narrow. */
function figure(g: Ctx, x: number, y: number, s: number, col: string) {
    g.fillStyle = col;
    g.beginPath(); g.ellipse(x, y - s * 0.93, s * 0.045, s * 0.065, 0, 0, 7); g.fill();
    g.beginPath(); g.moveTo(x - s * 0.05, y - s * 0.84); g.quadraticCurveTo(x - s * 0.12, y - s * 0.45, x - s * 0.05, y); g.lineTo(x + s * 0.05, y); g.quadraticCurveTo(x + s * 0.12, y - s * 0.45, x + s * 0.05, y - s * 0.84); g.fill();
}

/** The five pictures along the cycle path, from the west. */
export const PAINTED: ((g: Ctx, w: number, h: number) => void)[] = [
    (g, w, h) => { ground(g, w, h, ['#8d6b4e', '#b98a63', '#6d5a45']); wash(g, w, h, 11, ['#c79a6b', '#7a5a44', '#a3543a', '#d8b58a'], 60, 0.09, 0.2); figure(g, w * 0.62, h * 0.96, h * 0.86, '#3d2a20'); },
    (g, w, h) => { ground(g, w, h, ['#1f6b3c', '#2f8a48', '#123f2c']); wash(g, w, h, 23, ['#3aa052', '#17502f', '#7fb53a', '#d8862e'], 70, 0.07, 0.22); trunks(g, w, h, 3, 9, '#0f2f22'); figure(g, w * 0.5, h * 0.97, h * 0.8, '#2b2430'); },
    (g, w, h) => {
        ground(g, w, h, ['#2f9187', '#4fb3a6', '#1c6f6b']); wash(g, w, h, 37, ['#6cc9bb', '#1f7f78', '#3aa79a'], 60, 0.12, 0.2);
        g.strokeStyle = '#175a58'; g.lineWidth = h * 0.008; g.globalAlpha = 0.6;
        for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(w * (0.08 + 0.13 * i), h); g.bezierCurveTo(w * (0.02 + 0.13 * i), h * 0.7, w * (0.2 + 0.12 * i), h * 0.5, w * (0.1 + 0.13 * i), h * 0.35 * chance(5, i)); g.stroke(); }
        g.globalAlpha = 1;
    },
    (g, w, h) => { ground(g, w, h, ['#1d4a4a', '#173a3c', '#0f2a2b']); wash(g, w, h, 53, ['#2a6a66', '#0f3133', '#3f7f6a'], 60, 0.1, 0.22); trunks(g, w, h, 8, 10, '#0b1f20'); },
    (g, w, h) => {
        ground(g, w, h, ['#6fae62', '#a9cf7c', '#4d8a48']); wash(g, w, h, 71, ['#8cc46f', '#4f9455', '#cfe09a', '#e0a03f'], 90, 0.06, 0.25); trunks(g, w, h, 14, 14, '#2c4a34');
        figure(g, w * 0.42, h * 0.97, h * 0.8, '#1f1a18'); figure(g, w * 0.56, h * 0.97, h * 0.78, '#241d1a');
    },
];
