// What is painted on the two trucks: a picture of each one's side and of it from above, drawn here when the truck is made
// (no files). Älgen is a moose in a forest at dusk, Möckelmonstret something with a long neck out of the lake.
import { CanvasTexture, SRGBColorSpace } from 'three';
import { LITE } from '../device.ts';

/** What the picture covers: LONG metres along the truck, HIGH up from SILL on the side, WIDE across from above. */
const LONG = 5.6, SILL = 1.45, HIGH = 2.05, WIDE = 2.6;
/** The picture's parts, in its own pixels (1024 × 896): the side, the top, the paint alone for what looks ahead or back; its corner stays white (finish.ts PLAIN). */
const W = 1024, H = 896, SIDE = [0, 375], TOP = [390, 865], FLAT = 876;

/** Where a point of the body has its colour, by the way its face looks: the side's picture reads the right way round on both sides. */
export function paintedAt(x: number, y: number, z: number, nx: number, ny: number): readonly [number, number] {
    const px = (u: number, v: number) => [Math.min(0.999, Math.max(0.001, u)), 1 - v / H] as const;
    if (Math.abs(nx) > 0.55) return px(nx > 0 ? 0.5 - z / LONG : 0.5 + z / LONG, SIDE[1]! - Math.min(1, Math.max(0, (y - SILL) / HIGH)) * (SIDE[1]! - SIDE[0]!));
    if (ny > 0.35) return px(0.5 + z / LONG, (TOP[0]! + TOP[1]!) / 2 + (x / WIDE) * (TOP[1]! - TOP[0]!));
    return px(0.5, FLAT + 4);
}

type Pen = CanvasRenderingContext2D;
const steady = (seed: number) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const shape = (g: Pen, fill: string, p: readonly (readonly [number, number])[]) => { g.fillStyle = fill; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };

function firs(g: Pen, y: number, fill: string, seed: number, high: number) {
    const r = steady(seed);
    for (let x = -20; x < W + 20; x += 16 + r() * 22) {
        const h = high * (0.6 + 0.6 * r()), w = h * 0.24;
        for (let k = 0; k < 3; k++) shape(g, fill, [[x - w * (1 - k * 0.22), y - h * k * 0.26], [x, y - h * (0.55 + k * 0.24)], [x + w * (1 - k * 0.22), y - h * k * 0.26]]);
    }
    g.fillRect(0, y - 2, W, 200);
}
/** A moose's head and shoulders from the side, `s` its size, its nose to the right. */
function moose(g: Pen, x: number, y: number, s: number, fill: string, horn: string) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = fill; g.beginPath();
    g.moveTo(-95, 90); g.bezierCurveTo(-90, 20, -70, -8, -30, -18); g.bezierCurveTo(-10, -34, 14, -34, 30, -22);
    g.bezierCurveTo(56, -8, 78, 4, 92, 14); g.bezierCurveTo(104, 22, 100, 42, 84, 42); g.bezierCurveTo(60, 44, 40, 34, 22, 32);
    g.bezierCurveTo(24, 46, 18, 58, 10, 66); g.bezierCurveTo(8, 52, 4, 44, -2, 38); g.bezierCurveTo(-18, 56, -20, 74, -18, 90); g.closePath(); g.fill();
    g.beginPath(); g.ellipse(-22, -24, 17, 6, -0.7, 0, 7); g.fill();
    g.fillStyle = horn;
    for (const [m, k] of [[1, 1], [-1, 0.82]] as const) {
        g.save(); g.translate(2, -30); g.scale(m * k, k); g.beginPath(); g.moveTo(-3, 4); g.bezierCurveTo(18, -8, 30, -14, 40, -28);
        for (const [a, b] of [[34, -66], [48, -46], [58, -80], [66, -50], [84, -78], [82, -44], [104, -58], [92, -28], [106, -26]] as const) g.lineTo(a, b);
        g.bezierCurveTo(84, 0, 44, 4, 6, 8); g.closePath(); g.fill(); g.restore();
    }
    g.fillStyle = '#ffd23f'; g.beginPath(); g.ellipse(30, -4, 5, 4, 0.2, 0, 7); g.fill();
    g.fillStyle = '#0c120d'; g.beginPath(); g.arc(31, -4, 2, 0, 7); g.arc(86, 22, 4, 0, 7); g.fill();
    g.restore();
}
/** The thing in the lake: a neck and its head, and humps behind it. */
function serpent(g: Pen, x: number, y: number, s: number) {
    g.save(); g.translate(x, y); g.scale(s, s);
    const skin = g.createLinearGradient(0, -130, 0, 40); skin.addColorStop(0, '#3ad6a0'); skin.addColorStop(1, '#0d5f6b');
    g.strokeStyle = '#06303a'; g.lineWidth = 5; g.fillStyle = skin;
    for (const [hx, r] of [[-230, 26], [-160, 38], [-78, 50]] as const) { g.beginPath(); g.ellipse(hx, 34, r, r * 1.25, 0, Math.PI, 0); g.fill(); g.stroke(); }
    g.beginPath(); g.moveTo(-24, 40); g.bezierCurveTo(0, -10, -34, -60, 4, -106); g.bezierCurveTo(22, -126, 58, -122, 76, -108);
    g.bezierCurveTo(104, -102, 116, -88, 108, -78); g.lineTo(70, -80); g.lineTo(104, -66); g.bezierCurveTo(90, -54, 62, -56, 48, -64);
    g.bezierCurveTo(26, -40, 52, 0, 40, 40); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#ffffff'; for (let i = 0; i < 5; i++) shape(g, '#ffffff', [[72 + i * 7, -80], [76 + i * 7, -71], [79 + i * 7, -79]]);
    for (let i = 0; i < 6; i++) { const t = i / 5; shape(g, '#ff9f1c', [[-4 - 14 * Math.sin(t * 3), -92 + t * 110], [-28 - 14 * Math.sin(t * 3), -98 + t * 110], [-8 - 14 * Math.sin(t * 3), -74 + t * 110]]); }
    g.fillStyle = '#ffe94d'; g.beginPath(); g.ellipse(58, -98, 9, 7, 0.3, 0, 7); g.fill(); g.fillStyle = '#04161b'; g.beginPath(); g.ellipse(60, -97, 3, 6, 0, 0, 7); g.fill();
    g.restore();
}
function lettered(g: Pen, text: string, x: number, y: number, size: number, most: number, fill: readonly [string, string], edge: string) {
    g.save(); g.translate(x, y); g.transform(1, 0, -0.18, 1, 0, 0);
    g.font = `900 ${size}px Nunito, "Arial Black", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.strokeStyle = edge; g.lineWidth = size * 0.26; g.strokeText(text, 3, 4, most);
    const c = g.createLinearGradient(0, -size / 2, 0, size / 2); c.addColorStop(0.2, fill[0]); c.addColorStop(0.8, fill[1]);
    g.fillStyle = c; g.fillText(text, 0, 0, most); g.restore();
}
/** Flames that lick back from the nose (at the right), between y0 and y1. */
function flames(g: Pen, y0: number, y1: number, reach: number, colours: readonly string[], seed: number) {
    colours.forEach((c, k) => {
        const r = steady(seed), n = 5, d = (y1 - y0) / n, far = reach * (1 - k * 0.24);
        g.fillStyle = c; g.beginPath(); g.moveTo(W, y0);
        for (let i = 0; i < n; i++) { const y = y0 + i * d, l = far * (0.55 + 0.45 * r()); g.bezierCurveTo(W - l * 0.35, y, W - l * 0.6, y + d * 0.1, W - l, y + d * (0.2 + 0.3 * r())); g.bezierCurveTo(W - l * 0.6, y + d * 0.62, W - l * 0.4, y + d * 0.9, W - far * 0.28, y + d); }
        g.lineTo(W, y1); g.closePath(); g.fill();
    });
}

export type Motif = 'moose' | 'serpent';
export function livery(motif: Motif, name: string, paint: string): CanvasTexture {
    const c = document.createElement('canvas'), k = LITE ? 1 : 2;
    c.width = W * k; c.height = H * k;
    const g = c.getContext('2d')!;
    g.scale(k, k); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = paint; g.fillRect(W / 4, FLAT - 4, W / 2, 16);
    const part = ([y0, y1]: readonly number[], draw: (mid: number) => void) => { g.save(); g.beginPath(); g.rect(0, y0! - 6, W, y1! - y0! + 12); g.clip(); draw((y0! + y1!) / 2); g.restore(); };
    const sky = (y0: number, y1: number, stops: readonly string[]) => { const f = g.createLinearGradient(0, y0, 0, y1); stops.forEach((s, i) => f.addColorStop(i / (stops.length - 1), s)); g.fillStyle = f; g.fillRect(0, 0, W, y1 + 6); };
    if (motif === 'moose') {
        part(SIDE, () => {
            sky(120, 375, ['#0f5a2c', '#1f9a48', '#f2b82e', '#f07a1f']);
            firs(g, 330, '#0d4a26', 5, 110); firs(g, 366, '#062414', 9, 80);
            moose(g, 806, 214, 0.62, '#f0b23a', '#fff0c4');
            lettered(g, name, 500, 212, 104, 400, ['#fff6cf', '#ffc021'], '#08200f');
        });
        part(TOP, (mid) => { sky(TOP[0]!, TOP[1]!, ['#1c8c42', '#28b257', '#1c8c42']); g.fillStyle = '#ffc021'; g.fillRect(0, mid - 74, W, 22); g.fillRect(0, mid + 52, W, 22); g.fillStyle = '#08301a'; g.fillRect(0, mid - 46, W, 92); });
    } else {
        part(SIDE, () => {
            sky(120, 375, ['#ff5a0a', '#ff7a12', '#ffb02e']);
            g.fillStyle = '#0b2f5c'; for (let i = 0; i < 3; i++) { g.globalAlpha = [0.55, 0.8, 1][i]!; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 8) g.lineTo(x, 300 + i * 20 + Math.sin(x * 0.03 + i * 2) * 9 + Math.sin(x * 0.011) * 8); g.lineTo(W, H); g.closePath(); g.fill(); } g.globalAlpha = 1;
            serpent(g, 800, 246, 0.66);
            lettered(g, name, 408, 214, 76, 430, ['#ffffff', '#9fe8ff'], '#0a1d3a');
        });
        part(TOP, (mid) => { sky(TOP[0]!, TOP[1]!, ['#f2500a', '#ff7a12', '#f2500a']); g.save(); g.translate(W, 0); g.scale(-1, 1); flames(g, mid - 150, mid + 150, 560, ['#0b2f5c', '#1c6fb8', '#8fe3ff'], 21); g.restore(); });
    }
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
    return t;
}
