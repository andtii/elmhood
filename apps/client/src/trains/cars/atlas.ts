// What is written on the trains: names, marks and pictograms, all drawn here (no logo is copied),
// and rows that are written as trains come: where one is going, as on its display, and its number.
// One texture for every train there is.
import { CanvasTexture, SRGBColorSpace } from 'three';
import { stepThrough } from '../../world/slots.ts';

const SIZE = 1024;
/** The rows: two columns of `ROWS`, each with a display's picture and a number's. */
const ROW_Y = 640, ROW_H = 48, ROWS = 8, SIGN_W = 384, NUMBER_W = 128;
export const SLOTS = ROWS * 2;

export type Mark = 'pagatagen' | 'skanetrafiken' | 'skanetrafikenFront' | 'skane' | 'oresundstag' | 'first' | 'firstLine' | 'quietLine' | 'pictograms' | 'krosatagen' | 'sj' | 'seats' | 'bistro' | 'wings' | 'class2' | 'sovvagn' | 'liggvagn' | 'coachId' | 'rcId' | 'asea' | 'snalltaget' | 'snallS' | 'loket' | 'are' | 'stockholm' | 'malmo' | 'berlin' | 'krogen';
/** Where each is in the texture: x, y, width, height (pixels from the top left). */
export const MARKS: Record<Mark, [number, number, number, number]> = {
    oresundstag: [0, 0, 640, 88],
    pagatagen: [0, 96, 420, 112],
    skanetrafiken: [428, 96, 300, 64],
    skanetrafikenFront: [428, 164, 300, 64],
    skane: [736, 96, 110, 128],
    first: [856, 96, 96, 112],
    firstLine: [0, 232, 1000, 40],
    quietLine: [0, 280, 1000, 40],
    pictograms: [0, 328, 520, 108],
    krosatagen: [0, 444, 744, 60],
    sj: [540, 328, 160, 96],
    seats: [708, 328, 110, 102],
    bistro: [824, 328, 196, 64],
    wings: [0, 516, 132, 112],
    class2: [140, 516, 54, 120],
    sovvagn: [204, 516, 260, 40],
    liggvagn: [204, 562, 260, 40],
    coachId: [472, 516, 480, 26],
    rcId: [472, 548, 190, 26],
    asea: [672, 548, 112, 26],
    snalltaget: [648, 0, 240, 62],
    are: [896, 0, 110, 60],
    snallS: [962, 100, 60, 60],
    loket: [476, 576, 196, 60],
    malmo: [680, 574, 170, 62],
    berlin: [858, 586, 166, 46],
    stockholm: [752, 446, 272, 50],
    krogen: [824, 396, 200, 46],
};
/** [u0, v0, u1, v1] of a mark, its bottom left first. */
export const uvOf = (m: Mark): [number, number, number, number] => {
    const [x, y, w, h] = MARKS[m];
    return [x / SIZE, 1 - (y + h) / SIZE, (x + w) / SIZE, 1 - y / SIZE];
};
/** How wide a mark is for its height. */
export const aspect = (m: Mark) => MARKS[m][2] / MARKS[m][3];

/** The shader finds row `i`'s picture here (material.ts): x by its column, y of its bottom edge. */
export const ROW = {
    sign: [0, SIGN_W / SIZE], number: [SIGN_W / SIZE, (SIGN_W + NUMBER_W) / SIZE],
    top: 1 - ROW_Y / SIZE, high: ROW_H / SIZE, rows: ROWS,
} as const;

/** Snälltåget's red and white. */
export const SNALL_RED = '#cd2029', SNALL_WHITE = '#d9dcdd';

const SANS = '"Helvetica Neue", Helvetica, Arial, sans-serif', NARROW = '"Open Sans Condensed", "Arial Narrow", "Helvetica Neue", Arial, sans-serif';

/** Text that fills the mark's box from the left, squeezed or stretched to its width. */
function fit(g: CanvasRenderingContext2D, m: Mark, text: string, font: string, colour: string, high = 0.8) {
    const [x, y, w, h] = MARKS[m];
    g.save();
    g.font = font.replace('#', String(Math.round(h * high)));
    g.fillStyle = colour; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    const k = (w - 8) / g.measureText(text).width;
    g.translate(x + 4, y + h * 0.78);
    g.scale(k, 1);
    g.fillText(text, 0, 0);
    g.restore();
}

/** A ring cut by a slanting stroke: the first letter of the Öresund trains' name. */
function slashedO(g: CanvasRenderingContext2D, x: number, y: number, r: number, t: number, colour: string) {
    g.save();
    g.strokeStyle = colour; g.lineWidth = t;
    g.beginPath(); g.ellipse(x, y, r * 0.92, r, 0, 0, Math.PI * 2); g.stroke();
    g.globalCompositeOperation = 'destination-out';
    g.lineWidth = t * 0.5; g.beginPath(); g.moveTo(x - r * 1.1, y + r * 1.2); g.lineTo(x + r * 1.1, y - r * 1.2); g.stroke();
    g.restore();
}

/** Paints them all, a few at a time. */
function* drawMarks(g: CanvasRenderingContext2D) {
    const RED = '#e8452f', GREY = '#3c4045';
    {
        const [x, y, , h] = MARKS.oresundstag;
        g.save(); g.beginPath(); g.rect(x, y, 80, h); g.clip();
        slashedO(g, x + 40, y + 48, 27, 17, RED);
        g.restore();
        g.save();
        g.font = `900 72px ${SANS}`; g.fillStyle = RED; g.textBaseline = 'alphabetic';
        const t = 'RESUNDSTÅG', k = 548 / g.measureText(t).width;
        g.translate(x + 80, y + 75); g.scale(k, 1); g.fillText(t, 0, 0);
        g.restore();
    }
    yield;
    fit(g, 'pagatagen', 'Pågatågen', `600 #px ${NARROW}`, '#d9cdfb', 0.9);
    fit(g, 'skanetrafiken', 'Skånetrafiken', `500 #px ${NARROW}`, '#241a5e');
    fit(g, 'skanetrafikenFront', 'Skånetrafiken', `700 #px ${NARROW}`, '#f4f6fc');
    yield;
    {
        // a wheel of petals over the county's name
        const [x, y, w] = MARKS.skane;
        g.save(); g.translate(x + w / 2, y + 46); g.fillStyle = '#eef0fa';
        for (let i = 0; i < 8; i++) if (i !== 3) { g.save(); g.rotate((i / 8) * Math.PI * 2); g.beginPath(); g.ellipse(0, -28, 10.5, 16, 0.35, 0, Math.PI * 2); g.fill(); g.restore(); }
        g.restore();
        g.font = `700 27px ${SANS}`; g.fillStyle = '#eef0fa'; g.textAlign = 'center'; g.fillText('SKÅNE', x + w / 2, y + 118, w - 6); g.textAlign = 'left';
    }
    yield;
    fit(g, 'first', '1’', `700 #px ${SANS}`, GREY, 1);
    fit(g, 'firstLine', '1’CLASS   1’KLASS   1’KLASSE   1’CLASS   1’KLASS   1’KLASSE', `600 #px ${SANS}`, GREY);
    fit(g, 'quietLine', 'SILENT ZONE   TYST KUPÉ   STILLEZONE   SILENT ZONE   TYST KUPÉ   STILLEZONE', `600 #px ${SANS}`, GREY);
    yield;
    pictograms(g);
    krosatagen(g);
    sj(g);
    yield;
    sjBlack(g);
    yield;
    yield* snalltaget(g);
    fit(g, 'bistro', 'Bistro', `700 #px ${SANS}`, '#f1f3f2', 0.95);
}

/** SJ's letters over a pair of wings; the green sign with a seat on the X2000's doors (round at its right end). */
function sj(g: CanvasRenderingContext2D) {
    let [x, y, w, h] = MARKS.sj;
    g.save();
    g.translate(x + w / 2, y); g.fillStyle = g.strokeStyle = '#eef0f0';
    g.font = `800 46px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText('SJ', 0, 40);
    g.lineWidth = 9; g.lineJoin = 'round';
    for (const [out, top, deep] of [[74, 52, 26], [52, 64, 24]] as const) {
        g.beginPath(); g.moveTo(-out, top); g.lineTo(-34, top); g.bezierCurveTo(-18, top, -22, top + deep, 0, top + deep); g.bezierCurveTo(22, top + deep, 18, top, 34, top); g.lineTo(out, top); g.stroke();
    }
    g.restore();
    [x, y, w, h] = MARKS.seats;
    g.save();
    g.fillStyle = '#17a552'; g.beginPath(); g.roundRect(x, y, w, h, [0, h / 2, h / 2, 0]); g.fill();
    g.strokeStyle = '#f4f6f5'; g.lineWidth = 7; g.lineCap = g.lineJoin = 'round';
    g.beginPath(); g.moveTo(x + 36, y + 28); g.lineTo(x + 42, y + 58); g.lineTo(x + 66, y + 58); g.lineTo(x + 68, y + 76); g.stroke();
    g.restore();
}

/** What is written on SJ's black trains: the wings alone, the sign beside a door, what a coach is, the long numbers. */
function sjBlack(g: CanvasRenderingContext2D) {
    const ink = '#e9ebeb';
    let [x, y, w, h] = MARKS.wings;
    g.save();
    g.translate(x + w / 2, y); g.strokeStyle = ink; g.lineJoin = 'round'; g.lineWidth = 12;
    // (two feathers a side, the outer one round under the inner)
    for (const [out, top, deep, round] of [[64, 8, 96, 38], [52, 28, 54, 16]] as const) {
        g.beginPath(); g.moveTo(-out, top); g.lineTo(-out + 12, top); g.bezierCurveTo(-round - 4, top, -round, top + deep, 0, top + deep); g.bezierCurveTo(round, top + deep, round + 4, top, out - 12, top); g.lineTo(out, top); g.stroke();
    }
    g.restore();
    [x, y, w, h] = MARKS.class2;
    g.save();
    g.strokeStyle = ink; g.lineWidth = 2.5; g.strokeRect(x + 2, y + 2, w - 4, h - 4);
    g.beginPath(); for (const v of [70, 94]) { g.moveTo(x + 2, y + v); g.lineTo(x + w - 2, y + v); } g.moveTo(x + w / 2, y + 94); g.lineTo(x + w / 2, y + h - 2); g.stroke();
    g.fillStyle = ink; g.textBaseline = 'alphabetic'; g.textAlign = 'center';
    g.font = `700 56px ${SANS}`; g.fillText('2', x + 22, y + 56); g.font = `700 18px ${SANS}`; g.fillText('kl', x + 43, y + 56); g.font = `600 17px ${SANS}`; g.fillText('1-80', x + w / 2, y + 89);
    g.restore();
    fit(g, 'sovvagn', 'S O V V A G N', `700 #px ${SANS}`, ink, 0.95);
    fit(g, 'liggvagn', 'L I G G V A G N', `700 #px ${SANS}`, ink, 0.95);
    fit(g, 'coachId', 'S-SJ  50 74 22-73      B7      160      52 t      SJ AB', `600 #px ${SANS}`, ink, 0.9);
    fit(g, 'rcId', 'S-SJ  91 74 106', `600 #px ${SANS}`, ink, 0.9);
    fit(g, 'asea', 'A S E A', `700 #px ${SANS}`, '#c9b48a', 0.9);
}

/** Snälltåget's words, in white (the shader gives them their colours): narrow letters with thick stems,
 *  cut through where they are thin, as a stencil's are. Its mark: a red S on a white square. */
function* snalltaget(g: CanvasRenderingContext2D) {
    const SERIF = '"Bodoni 72", Didot, "Times New Roman", "Noto Serif", serif';
    const words: [Mark, string][] = [['snalltaget', 'Snälltåget'], ['loket', 'LOKET'], ['are', 'ÅRE'], ['stockholm', 'STOCKHOLM'], ['malmo', 'MALMÖ'], ['berlin', 'BERLIN'], ['krogen', 'KROGEN']];
    g.save();
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    for (const [m, text] of words) {
        const [x, y, w, h] = MARKS[m], low = /[a-z]/.test(text), ring = /[ÅÄÖ]/.test(text) && !low;
        // (how high a capital is, and where the line it stands on is)
        const cap = low ? h * 0.74 : ring ? h * 0.74 : h * 0.94, base = y + (low ? h * 0.78 : h * 0.97);
        g.font = `700 100px ${SERIF}`;
        const high = g.measureText('H').actualBoundingBoxAscent || 66, widths = [...text].map((c) => g.measureText(c).width), all = widths.reduce((a, c) => a + c, 0);
        const ky = cap / high, kx = (w - 6) / all;
        let at = 0;
        [...text].forEach((c, i) => {
            const cw = widths[i]!;
            g.save();
            g.beginPath(); g.rect(x, y, w, h); g.clip();
            g.translate(x + 3 + at * kx, base); g.scale(kx, ky);
            g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 3; g.fillText(c, 0, 0); g.strokeText(c, 0, 0);
            g.globalCompositeOperation = 'destination-out';
            const round = 'OÖCGSeåg'.includes(c), slit = 2.4 / kx, u = round ? cw * 0.5 : cw * ('MN'.includes(c) ? 0.3 : 0.46);
            const top = low && c !== 'S' ? high * 0.72 : high;
            if (round) { g.fillRect(u - slit / 2, -top - 4, slit, top * 0.22); g.fillRect(u - slit / 2, -top * 0.2, slit, top * 0.2 + 4); }
            else if ('KRBEHÅAMN'.includes(c)) g.fillRect(u - slit / 2, -top - 4, slit, top + 8);
            g.restore();
            at += cw;
        });
        yield;
    }
    const [x, y, w, h] = MARKS.snallS;
    g.fillStyle = '#eceeee'; g.fillRect(x, y, w, h);
    g.fillStyle = SNALL_RED; g.textAlign = 'center'; g.font = `700 60px ${SERIF}`; g.fillText('S', x + w / 2, y + h * 0.84);
    g.fillStyle = '#eceeee'; g.fillRect(x + w / 2 - 1.2, y + 4, 2.4, 12); g.fillRect(x + w / 2 - 1.2, y + h - 18, 2.4, 14);
    g.restore();
}

/** Each letter as strokes on a grid 4 wide and 6 high, y down; a lone point is a dot. */
const ANGULAR: Record<string, [number, number][][]> = {
    R: [[[0, 6], [0, 0], [4, 0], [4, 3], [0, 3]], [[2.4, 3], [4, 6]]],
    Ö: [[[0, 0], [4, 0], [4, 6], [0, 6], [0, 0]], [[1, -2.2]], [[3, -2.2]]],
    S: [[[4, 0], [0, 0], [0, 3], [4, 3], [4, 6], [0, 6]]],
    A: [[[0, 6], [0, 0], [4, 0], [4, 6]], [[0, 3.6], [4, 3.6]]],
    T: [[[0, 0], [4, 0]], [[2, 0], [2, 6]]],
    Å: [[[0, 6], [0, 0], [4, 0], [4, 6]], [[0, 3.6], [4, 3.6]], [[2, -2.2]]],
    G: [[[4, 0], [0, 0], [0, 6], [4, 6], [4, 3.2], [2.2, 3.2]]],
    E: [[[4, 0], [0, 0], [0, 6], [4, 6]], [[0, 3], [3.4, 3]]],
    N: [[[0, 6], [0, 0], [4, 0], [4, 6]]],
    // (the K is a row of dots and a broken slant)
    K: [[[0, 0]], [[0, 1.5]], [[0, 3]], [[0, 4.5]], [[0, 6]], [[1.6, 3]], [[2.9, 1.6]], [[4, 0.2]], [[2.9, 4.4]], [[4, 5.8]]],
};
/** The Krösatåg's name, in square letters far apart. */
function krosatagen(g: CanvasRenderingContext2D) {
    const [x, y, w] = MARKS.krosatagen, name = 'KRÖSATÅGEN', step = (w - 44) / (name.length - 1), u = 6.2;
    g.save();
    g.strokeStyle = g.fillStyle = '#c4312c'; g.lineWidth = 11; g.lineCap = 'butt'; g.lineJoin = 'miter';
    [...name].forEach((ch, i) => {
        const at = ([a, b]: [number, number]): [number, number] => [x + 8 + i * step + a * u * 1.1, y + 18 + b * u];
        for (const s of ANGULAR[ch]!) {
            if (s.length === 1) { const [a, b] = at(s[0]!); g.fillRect(a - 5.5, b - 4, 11, 8); continue; }
            g.beginPath(); s.forEach((p, k) => (k ? g.lineTo(...at(p)) : g.moveTo(...at(p))));
            if (s.length === 5 && ch === 'Ö') g.closePath();
            g.stroke();
        }
    });
    g.restore();
}

/** Wheelchair, bicycle, suitcase and pram, in white. */
function pictograms(g: CanvasRenderingContext2D) {
    const [x, y] = MARKS.pictograms;
    g.save();
    g.translate(x, y); g.strokeStyle = g.fillStyle = '#f2f3f4'; g.lineWidth = 7; g.lineCap = g.lineJoin = 'round';
    const ring = (cx: number, cy: number, r: number, a = 0, e = Math.PI * 2) => { g.beginPath(); g.arc(cx, cy, r, a, e); g.stroke(); };
    const path = (...p: [number, number][]) => { g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke(); };
    // wheelchair
    g.beginPath(); g.arc(56, 14, 9, 0, 7); g.fill();
    ring(54, 72, 26, -0.4, 3.9); path([56, 30], [58, 56], [82, 56], [92, 88], [100, 86]);
    // bicycle
    ring(158, 72, 23); ring(232, 72, 23); path([158, 72], [178, 36], [218, 36], [232, 72]); path([178, 36], [196, 72], [218, 36], [212, 22], [226, 20]); path([196, 72], [158, 72]); path([170, 28], [186, 28]);
    // suitcase
    g.beginPath(); g.roundRect(296, 32, 78, 62, 8); g.fill(); path([320, 30], [320, 14], [350, 14], [350, 30]);
    // pram
    g.beginPath(); g.moveTo(420, 46); g.arc(462, 46, 42, 0, Math.PI); g.closePath(); g.fill(); g.beginPath(); g.moveTo(466, 40); g.arc(466, 40, 36, -Math.PI / 2, 0); g.closePath(); g.fill();
    ring(440, 96, 8); ring(486, 96, 8); path([420, 46], [406, 26]);
    g.restore();
}

let canvas: HTMLCanvasElement | null = null, texture: CanvasTexture | null = null, painted = false;
/** Whether the marks are painted. The first to ask has them painted, in parts over the frames to come (world/slots.ts):
 *  all at once took a frame for itself as the first train came. No train is drawn until they are. */
export function marksPainted(): boolean {
    atlas();
    return painted;
}
export function atlas(): CanvasTexture {
    if (texture) return texture;
    canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    const g = canvas.getContext('2d');
    texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    texture.premultiplyAlpha = true;   // (a mark covers what is under it by its alpha, without a dark edge)
    const over = () => { painted = true; texture!.needsUpdate = true; };
    if (g) stepThrough(drawMarks(g), () => false).then(over, (e: unknown) => { console.warn(`the trains' marks: ${String(e)}`); over(); });
    else over();
    return texture;
}

/** Which row holds what: the least lately asked for goes first (pure). */
export class Rows {
    private of = new Map<string, number>();
    constructor(private n: number) {}
    /** The row of `key`, and whether it has to be written. */
    take(key: string): { row: number; fresh: boolean } {
        const had = this.of.get(key);
        if (had !== undefined) { this.of.delete(key); this.of.set(key, had); return { row: had, fresh: false }; }
        let row = this.of.size;
        if (row >= this.n) { const [old, r] = this.of.entries().next().value!; this.of.delete(old); row = r; }
        this.of.set(key, row);
        return { row, fresh: true };
    }
}
const rows = new Rows(SLOTS);

/** The row with a train's display and number, written if it isn't there. */
export function rowFor(to: string, number: string): number {
    const { row, fresh } = rows.take(`${to}|${number}`);
    if (fresh) {
        const t = atlas(), g = canvas!.getContext('2d');
        if (g) {
            const x = Math.floor(row / ROWS) * 512, y = ROW_Y + (row % ROWS) * ROW_H;
            g.save();   // (the marks may be half painted)
            g.clearRect(x, y, 512, ROW_H);
            g.fillStyle = '#fff'; g.textBaseline = 'middle';
            g.textAlign = 'center'; g.font = `600 34px ${SANS}`;
            g.fillText(to, x + SIGN_W / 2, y + ROW_H / 2 + 2, SIGN_W - 24);
            g.font = `600 42px ${SANS}`;
            g.fillText(number, x + SIGN_W + NUMBER_W / 2, y + ROW_H / 2 + 3, NUMBER_W - 8);
            g.restore();
        }
        t.needsUpdate = true;
    }
    return row;
}
