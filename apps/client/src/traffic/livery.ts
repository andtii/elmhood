// The picture the town's own cars have on them (townCars.ts): painted sides, bonnet, nose and tail with the
// title screen's town on them, and their number plates. Drawn here, in one small canvas. Units: x to the right, y down, 1024 × 512.
import { canvasPicture, repaint } from '@elmhood/town-kit';
import type { Texture } from 'three';
import { LITE } from '../device.ts';
import { fontsReady } from '../hall/draw.ts';
import { BASE as C } from '../title/sky.ts';
import type { Cut } from '../vehicles/builder.ts';

const W = 1024, H = 512;
type Box = readonly [x: number, y: number, w: number, h: number];
/** Where in the canvas each piece is. `right` has the car's nose on the right, `left` on the left. */
const SIDE_H = 188;
const BOX = {
    right: [0, 0, W, SIDE_H], left: [0, 192, W, SIDE_H], bonnet: [0, 384, 232, 128], tail: [236, 384, 232, 128], nose: [472, 384, 300, 80],
    red: [472, 472, 32, 40], sky: [508, 472, 32, 40],
} as const satisfies Record<string, Box>;
const PLATE_W = 240, PLATE_H = 40;
const plateBox = (i: number): Box => [780, 384 + i * 43, PLATE_W, PLATE_H];

/** What stands on the plates, in the order of the cars' ids (packages/traffic townCars.ts). In capitals, as on every plate in the town. */
export const PLATES = ['HAJEN', 'ANDTII', 'BOB'] as const;

const cut = ([x, y, w, h]: Box): Cut => [x / W, 1 - (y + h) / H, (x + w) / W, 1 - y / H];
export const plateCut = (i: number): Cut => cut(plateBox(i));
/** A point of a piece, `u` across it and `v` up it (0..1), in the picture; a pixel in from its edges, or its neighbour shows. */
export function on(piece: keyof typeof BOX, u: number, v: number): [number, number] {
    const [x, y, w, h] = BOX[piece], k = (q: number, n: number) => 1.5 + Math.min(1, Math.max(0, q)) * (n - 3);
    return [(x + k(u, w)) / W, 1 - (y + h - k(v, h)) / H];
}

type G = CanvasRenderingContext2D;
const box = (g: G, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const shape = (g: G, c: string, ...p: number[]) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!); g.closePath(); g.fill(); };
const disc = (g: G, c: string, x: number, y: number, r: number) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };

const LOGO = [C.red, C.yellow, C.blue, C.moss, C.red, C.yellow, C.blue];
/** "Elmhood" in the title's colours, its middle at x, standing on y. */
function logo(g: G, x: number, y: number, size: number) {
    g.font = `600 ${size}px Fredoka, system-ui, sans-serif`;
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
    const wide = [...'Elmhood'].map((c) => g.measureText(c).width);
    let at = x - wide.reduce((a, b) => a + b, 0) / 2;
    const each = (f: (c: string, x: number, i: number) => void) => { let p = at; [...'Elmhood'].forEach((c, i) => { f(c, p, i); p += wide[i]!; }); };
    g.strokeStyle = g.fillStyle = C.ink; g.lineWidth = size * 0.17;
    each((c, p) => { g.strokeText(c, p, y); g.strokeText(c, p, y + size * 0.05); });
    each((c, p, i) => { g.fillStyle = LOGO[i]!; g.fillText(c, p, y); });
}
function cloud(g: G, x: number, y: number, k: number) {
    for (const [dx, dy, r] of [[-22, 0, 10], [-8, -7, 14], [10, -4, 12], [24, 1, 9]] as const) disc(g, C.cloud, x + dx * k, y + dy * k, r * k);
    box(g, C.cloud, x - 24 * k, y, 50 * k, 9 * k);
}
function fir(g: G, x: number, y: number, h: number, c: string) { for (const k of [0, 0.28, 0.54]) shape(g, c, x - h * (0.27 - k * 0.24), y - h * k, x, y - h * (k + 0.46), x + h * (0.27 - k * 0.24), y - h * k); }
function house(g: G, x: number, y: number, w: number, h: number, wall: string, roof: string) {
    box(g, wall, x, y - h, w, h);
    shape(g, roof, x - 4, y - h, x + w / 2, y - h - w * 0.42, x + w + 4, y - h);
    for (let i = 0; i < 2; i++) box(g, C.glass, x + w * (0.18 + 0.42 * i), y - h * 0.75, w * 0.22, h * 0.32);
}
/** The water tower with "Regndans" round its drum. */
function tower(g: G, x: number, y: number, h: number) {
    const w = h * 0.36, top = y - h;
    shape(g, C.white, x - w * 0.46, y, x - w * 0.42, top + h * 0.3, x + w * 0.42, top + h * 0.3, x + w * 0.46, y);
    box(g, C.ink, x - 1, top - h * 0.14, 2, h * 0.14);
    box(g, C.white, x - w * 0.46, top, w * 0.92, h * 0.08);
    box(g, C.ochre, x - w / 2, top + h * 0.07, w, h * 0.2);
    for (const k of [-0.32, 0, 0.32]) { disc(g, C.rust, x + w * k, top + h * 0.17, w * 0.14); g.strokeStyle = C.rain; g.lineWidth = w * 0.07; g.beginPath(); g.moveTo(x + w * (k - 0.13), top + h * 0.08); g.lineTo(x + w * (k + 0.12), top + h * 0.26); g.moveTo(x + w * (k + 0.13), top + h * 0.08); g.lineTo(x + w * (k - 0.12), top + h * 0.26); g.stroke(); }
    box(g, C.white, x - w * 0.52, top + h * 0.27, w * 1.04, h * 0.035);
}
/** The train, `n` cars from x, its nose where `ahead` points. */
function train(g: G, x: number, y: number, h: number, n: number, ahead: 1 | -1) {
    const w = h * 3.1;
    for (let i = 0; i < n; i++) {
        const x0 = x + i * (w + 2), nose = ahead > 0 ? i === n - 1 : i === 0, s = nose ? h * 0.5 : 2, l = ahead < 0 ? s : 2, r = ahead > 0 ? s : 2;
        shape(g, C.white, x0, y - h * 0.35, x0 + l, y - h, x0 + w - r, y - h, x0 + w, y - h * 0.35, x0 + w, y - h * 0.1, x0, y - h * 0.1);
        box(g, C.red, x0, y - h * 0.38, w, h * 0.17);
        for (let k = 0; k < 5; k++) box(g, C.ink, x0 + h * 0.42 + k * h * 0.5, y - h * 0.84, h * 0.32, h * 0.3);
        for (const k of [0.2, 0.8]) disc(g, C.ink, x0 + w * k, y - h * 0.08, h * 0.12);
    }
}
function sky(g: G, w: number, h: number) { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#4F99C5'); s.addColorStop(0.5, '#87C2DF'); s.addColorStop(1, '#D4EAF2'); g.fillStyle = s; g.fillRect(0, 0, w, h); }
const WALLS = [C.red, C.yellow, C.white, C.blue, C.red, C.moss, C.yellow] as const;
/** Firs and houses along the foot of a piece. */
function town(g: G, w: number, y: number, k: number, from = 0) {
    for (let x = 4, i = from; x < w; x += 17 * k, i++) fir(g, x, y, (30 + (i * 7) % 16) * k, i % 2 ? C.forest : C.forest2);
    for (let x = 12 * k, i = from; x < w - 20 * k; x += 47 * k, i++) house(g, x, y, (24 + (i * 5) % 9) * k, (17 + (i * 3) % 8) * k, WALLS[i % 7]!, i % 3 ? C.roof : C.roofred);
}

/** One side, `ahead`: which way the nose is in the picture. The logo and the train read the right way on both. */
function side(g: G, ahead: 1 | -1) {
    const at = (back: number) => (ahead > 0 ? W - back : back), foot = SIDE_H - 20;   // (`back`: from the nose)
    sky(g, W, SIDE_H);
    cloud(g, at(130), 44, 1); cloud(g, at(300), 28, 0.7); cloud(g, at(890), 40, 0.8);
    town(g, W, foot, 1.3, ahead > 0 ? 0 : 3);
    box(g, C.lawn, 0, foot, W, 20);
    tower(g, at(945), foot, 118);
    box(g, C.ink, ahead > 0 ? 0 : 640, foot + 1, 384, 2);
    train(g, at(ahead > 0 ? 990 : 640), foot + 2, 27, 4, ahead);
    logo(g, at(508), 104, 100);
}
function bonnet(g: G, w: number, h: number, face: CanvasImageSource | null) {
    sky(g, w, h);
    for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, d = Math.PI / 24, x = w / 2, y = h / 2, r = 260; g.globalAlpha = 0.6; shape(g, '#FBE7A6', x, y, x + Math.cos(a) * r, y + Math.sin(a) * r, x + Math.cos(a + d) * r, y + Math.sin(a + d) * r); g.globalAlpha = 1; }
    disc(g, C.ink, w / 2, h / 2, 60); disc(g, C.yellow, w / 2, h / 2, 56);
    g.save(); g.beginPath(); g.arc(w / 2, h / 2, 51, 0, Math.PI * 2); g.clip();
    box(g, C.blue, 0, 0, w, h);
    if (face) g.drawImage(face, w / 2 - 51, h / 2 - 51, 102, 102);
    g.restore();
}
function tail(g: G, w: number, h: number) {
    sky(g, w, h);
    train(g, 24, 55, 17, 3, -1);
    box(g, C.ink, 0, 55, w, 2);
    town(g, w, h - 14, 0.6, 1);
    box(g, C.lawn, 0, h - 14, w, 14);
    logo(g, w / 2, 93, 40);
}
function nose(g: G, w: number, h: number) {
    sky(g, w, h);
    town(g, w, h - 6, 0.9, 2);
    box(g, C.lawn, 0, h - 6, w, 6);
}
function plate(g: G, w: number, h: number, word: string) {
    box(g, '#16171a', 0, 0, w, h); box(g, '#eef0ee', 2, 2, w - 4, h - 4); box(g, '#0f3f9e', 2, 2, 20, h - 4);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#e8e8e8'; g.font = 'bold 14px Arial, sans-serif'; g.fillText('S', 12, h - 11);
    g.fillStyle = '#15161a'; g.font = 'bold 38px "Arial Narrow", Arial, sans-serif';
    const step = Math.min(36, (w - 34) / word.length), x0 = 22 + (w - 24) / 2 - step * (word.length - 1) / 2;
    [...word].forEach((c, i) => g.fillText(c, x0 + i * step, h / 2 + 2, step - 5));
}

let picture: Texture | null | undefined;
/** The picture, painted the first time one of them comes near; once more if the title's letters and the face (the game's own icon) weren't here yet. */
export function townPicture(): Texture | null {
    if (picture !== undefined) return picture;
    let face: HTMLImageElement | null = null;
    const k = LITE ? 0.5 : 1;
    const tex = canvasPicture(W * k, H * k, (g) => {
        const piece = ([x, y, w, h]: Box, draw: (g: G, w: number, h: number) => void) => { g.save(); g.setTransform(k, 0, 0, k, x * k, y * k); g.beginPath(); g.rect(0, 0, w, h); g.clip(); draw(g, w, h); g.restore(); };
        piece(BOX.right, (g) => side(g, 1)); piece(BOX.left, (g) => side(g, -1));
        piece(BOX.bonnet, (g, w, h) => bonnet(g, w, h, face)); piece(BOX.tail, tail); piece(BOX.nose, nose);
        piece(BOX.red, (g, w, h) => box(g, C.red, 0, 0, w, h)); piece(BOX.sky, (g, w, h) => box(g, '#4F99C5', 0, 0, w, h));
        PLATES.forEach((word, i) => piece(plateBox(i), (g, w, h) => plate(g, w, h, word)));
    }, 8);
    picture = tex;
    if (tex) {
        const icon = new Image();
        const drawn = new Promise<void>((done) => { icon.onload = () => { face = icon; done(); }; icon.onerror = () => done(); });
        icon.src = '/favicon.svg';
        void Promise.all([fontsReady(), drawn]).then(() => repaint(tex));
    }
    return tex;
}
