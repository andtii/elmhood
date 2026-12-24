// What is on each road sign, painted after Transportstyrelsen's pictures of them, in centimetres from its middle (y down): their shapes, colours
// and figures, drawn by us. A plate is cut to its shape (signs.ts), so what is painted goes on past its edge. No font: the figures are strokes.
export const FRONTS = ['yield', 'stop', 'roundabout', 'shared', 'divided', 'parking', 'oneway', 'noentry', 'living', 'town', 'crossing', 'bus_stop', 'keepright',
    'speed30', 'speed40', 'speed50', 'speed60', 'speed70', 'speed80', 'speed100'] as const;
export type Front = (typeof FRONTS)[number];
type Shape = 'tri' | 'oct' | 'disc' | 'square' | 'oneway' | 'living' | 'town' | 'bus_stop';

export const shapeOf = (k: string): Shape => k === 'yield' ? 'tri' : k === 'stop' ? 'oct' : k === 'parking' || k === 'crossing' ? 'square'
    : k === 'oneway' || k === 'living' || k === 'town' || k === 'bus_stop' ? k : 'disc';
/** How wide and high a plate is (cm). */
export const SIZE: Record<Shape, readonly [number, number]> = { tri: [90, 80], oct: [75, 75], disc: [60, 60], square: [60, 60], oneway: [96, 36], living: [84, 60], town: [100, 50], bus_stop: [60, 30] };

/** The outline of a plate, counter-clockwise from the front (cm, y up). */
export function outline(s: Shape): [number, number][] {
    const [w, h] = SIZE[s], out: [number, number][] = [];
    const arc = (x: number, y: number, r: number, a0: number, a1: number, n: number) => { for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; out.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); } };
    const q = Math.PI / 2;
    if (s === 'disc') { arc(0, 0, w / 2, 0, 4 * q, 28); out.pop(); }
    else if (s === 'oct') { arc(0, 0, w / 2 / Math.cos(q / 4), q / 4, 4 * q + q / 4, 8); out.pop(); }
    else if (s === 'tri') { const r = 5, a = (30 * Math.PI) / 180; arc(w / 2 - r, h / 2 - r, r, -a, q, 4); arc(-w / 2 + r, h / 2 - r, r, q, 2 * q + a, 4); arc(0, -h / 2 + r, r, 2 * q + a, 4 * q - a, 4); }
    else { const r = 3.5, x = w / 2 - r, y = h / 2 - r; arc(x, y, r, 0, q, 3); arc(-x, y, r, q, 2 * q, 3); arc(-x, -y, r, 2 * q, 3 * q, 3); arc(x, -y, r, 3 * q, 4 * q, 3); }
    return out;
}

export const RED = '#dd2b33', YELLOW = '#ffcf08';
const BLUE = '#00529a', WHITE = '#f6f6f2', BLACK = '#101114';
type Ctx = CanvasRenderingContext2D;
type P = [number, number];
/** The yellow of the give-way sign in its red (cm, y down), counter-clockwise from the front, from the corner its outline begins at. */
export const YIELD: readonly P[] = [[36, -32], [-36, -32], [0, 30.5]];

const poly = (g: Ctx, col: string, ...pts: P[]) => { g.fillStyle = col; g.beginPath(); for (const p of pts) g.lineTo(...p); g.closePath(); g.fill(); };
const line = (g: Ctx, w: number, ...pts: P[]) => { g.lineWidth = w; g.beginPath(); for (const p of pts) g.lineTo(...p); g.stroke(); };
const oval = (g: Ctx, x: number, y: number, rx: number, ry: number, a0 = 0, a1 = 360, back = false) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, (a0 * Math.PI) / 180, (a1 * Math.PI) / 180, back); };
const dot = (g: Ctx, x: number, y: number, r: number) => { oval(g, x, y, r, r); g.fill(); };
/** All of it `rim`, and inside that `w` further in `col`. */
function field(g: Ctx, s: Shape, rim: string, w: number, col: string) {
    g.fillStyle = rim; g.fillRect(-60, -60, 120, 120);
    const [W, H] = SIZE[s], o = outline(s);
    g.fillStyle = col; g.beginPath();
    for (const [x, y] of o) g.lineTo(x * (1 - (2 * w) / W), -y * (1 - (2 * w) / H));
    g.fill();
}

/** The figures and letters, 10 high and as wide as told, in strokes. */
const GLYPHS: Record<string, [number, (g: Ctx) => void]> = {
    0: [6.2, (g) => { oval(g, 3.1, 5, 2.3, 4.2); g.stroke(); }],
    1: [3.4, (g) => line(g, 1.6, [0.4, 2.7], [2.4, 0.9], [2.4, 10])],
    3: [6, (g) => { oval(g, 2.9, 2.95, 2.1, 2.15, -160, 90); g.stroke(); oval(g, 2.9, 7, 2.3, 2.2, -90, 160); g.stroke(); }],
    4: [6.4, (g) => { line(g, 1.6, [4.3, 10], [4.3, 0.9], [0.9, 6.7], [6.2, 6.7]); }],
    5: [6, (g) => { line(g, 1.6, [5.2, 0.8], [1.5, 0.8], [1.2, 5]); oval(g, 2.9, 6.55, 2.3, 2.65, -140, 155); g.stroke(); }],
    6: [6.2, (g) => { oval(g, 3.1, 6.6, 2.3, 2.6); g.stroke(); g.beginPath(); g.moveTo(0.85, 6.1); g.quadraticCurveTo(1.3, 2.4, 4.4, 0.6); g.stroke(); }],
    7: [5.8, (g) => line(g, 1.6, [0.3, 0.8], [5, 0.8], [2, 10])],
    8: [6.2, (g) => { oval(g, 3.1, 2.85, 1.95, 2.05); g.stroke(); oval(g, 3.1, 7.05, 2.3, 2.15); g.stroke(); }],
    S: [6, (g) => { oval(g, 3, 2.95, 2.15, 2.15, -25, 90, true); g.stroke(); oval(g, 3, 7.05, 2.2, 2.15, -90, 155); g.stroke(); }],
    T: [5.6, (g) => { line(g, 1.5, [0, 0.8], [5.6, 0.8]); line(g, 1.5, [2.8, 0.8], [2.8, 10]); }],
    O: [6, (g) => { oval(g, 3, 5, 2.2, 4.2); g.stroke(); }],
    P: [5.8, (g) => { line(g, 1.5, [0.8, 10], [0.8, 0.8], [3, 0.8]); oval(g, 3, 3.3, 2.1, 2.5, -90, 90); g.stroke(); line(g, 1.5, [3, 5.8], [0.8, 5.8]); }],
};
/** A word in them, `h` high, no wider than `most`, about the middle. */
function write(g: Ctx, word: string, h: number, most: number, col: string, stroke = 1.6) {
    const all = [...word].map((c) => GLYPHS[c]!), gap = 1.1, w = all.reduce((s, [x]) => s + x, gap * (all.length - 1)), k = h / 10, wide = Math.min(k, most / w);
    g.save();
    g.scale(wide, k); g.translate(-w / 2, -5); g.strokeStyle = col; g.lineWidth = stroke; g.lineCap = 'butt'; g.lineJoin = 'miter';
    for (const [x, draw] of all) { g.lineWidth = stroke; draw(g); g.translate(x + gap, 0); }
    g.restore();
}

/** Somebody walking to the left, `h` high, the feet at (x, y). */
function walks(g: Ctx, x: number, y: number, h: number, col: string) {
    const p = (a: number, b: number): P => [x + a * h, y - b * h];
    g.fillStyle = g.strokeStyle = col; g.lineCap = g.lineJoin = 'round';
    g.save(); g.translate(...p(-0.05, 0.91)); g.rotate(0.12); oval(g, 0, 0, 0.062 * h, 0.082 * h); g.fill(); g.restore();
    poly(g, col, p(-0.09, 0.8), p(0.04, 0.82), p(0.1, 0.74), p(0.08, 0.42), p(-0.07, 0.42), p(-0.11, 0.7));
    line(g, 0.06 * h, p(-0.07, 0.76), p(-0.14, 0.6), p(-0.23, 0.53));
    line(g, 0.065 * h, p(0.06, 0.77), p(0.17, 0.62), p(0.2, 0.48));
    line(g, 0.1 * h, p(-0.01, 0.44), p(-0.12, 0.24)); line(g, 0.075 * h, p(-0.12, 0.24), p(-0.28, 0.04), p(-0.35, 0.05));
    line(g, 0.1 * h, p(0.03, 0.44), p(0.14, 0.25)); line(g, 0.075 * h, p(0.14, 0.25), p(0.29, 0.06), p(0.24, 0.02));
}
/** A grown-up `h` high with a child by the hand, the feet at (x, y). */
function together(g: Ctx, x: number, y: number, h: number) {
    const p = (a: number, b: number): P => [x + a * h, y - b * h];
    g.fillStyle = g.strokeStyle = WHITE; g.lineCap = g.lineJoin = 'round';
    oval(g, ...p(-0.1, 0.92), 0.06 * h, 0.08 * h); g.fill();
    poly(g, WHITE, p(-0.22, 0.79), p(0.02, 0.79), p(0.05, 0.7), p(0.01, 0.42), p(-0.21, 0.42), p(-0.25, 0.7));
    line(g, 0.055 * h, p(-0.23, 0.76), p(-0.29, 0.58), p(-0.28, 0.4)); line(g, 0.055 * h, p(0.02, 0.76), p(0.08, 0.6), p(0.15, 0.46));
    line(g, 0.09 * h, p(-0.16, 0.44), p(-0.17, 0.04)); line(g, 0.09 * h, p(-0.04, 0.44), p(-0.03, 0.04));
    dot(g, ...p(0.25, 0.45), 0.055 * h);
    poly(g, WHITE, p(0.21, 0.38), p(0.29, 0.38), p(0.35, 0.18), p(0.16, 0.18));
    line(g, 0.035 * h, p(0.22, 0.37), p(0.15, 0.46)); line(g, 0.035 * h, p(0.29, 0.36), p(0.36, 0.24));
    line(g, 0.045 * h, p(0.22, 0.18), p(0.22, 0.03)); line(g, 0.045 * h, p(0.29, 0.18), p(0.29, 0.03));
}
/** A bicycle going to the left, `w` long, about its middle. */
function bicycle(g: Ctx, x: number, y: number, w: number) {
    const p = (a: number, b: number): P => [x + a * w, y + b * w];
    g.strokeStyle = g.fillStyle = WHITE; g.lineCap = g.lineJoin = 'round'; g.lineWidth = 0.034 * w;
    for (const s of [-0.32, 0.32]) { oval(g, ...p(s, 0.1), 0.17 * w, 0.17 * w); g.stroke(); }
    line(g, 0.034 * w, p(-0.32, 0.1), p(-0.2, -0.2), p(-0.14, -0.25), p(-0.1, -0.25));
    line(g, 0.034 * w, p(-0.22, -0.13), p(0.16, -0.13), p(0.04, 0.12), p(-0.21, -0.1)); line(g, 0.034 * w, p(0.16, -0.13), p(0.32, 0.1), p(0.04, 0.12)); line(g, 0.034 * w, p(0.16, -0.13), p(0.19, -0.21));
    line(g, 0.055 * w, p(0.12, -0.22), p(0.25, -0.22));
    dot(g, ...p(0.04, 0.12), 0.045 * w);
}
/** An arrow with a barbed head, from `a` to `b`: how thick, how long and how wide its head is. */
function arrow(g: Ctx, a: P, b: P, w: number, long: number, wide: number) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, p = (u: number, v: number): P => [a[0] + ux * u - uz * v, a[1] + uz * u + ux * v];
    poly(g, WHITE, p(0, -w / 2), p(L - long, -w / 2), p(L - long, -wide / 2), p(L, 0), p(L - long, wide / 2), p(L - long, w / 2), p(0, w / 2));
}

/** Paints one, its middle at the origin. */
export function paintFront(g: Ctx, k: Front) {
    const s = shapeOf(k), blue = () => field(g, s, WHITE, 1.5, BLUE);
    if (k.startsWith('speed')) {
        g.fillStyle = RED; g.fillRect(-40, -40, 80, 80); g.fillStyle = YELLOW; dot(g, 0, 0, 23);
        write(g, k.slice(5), k.length > 7 ? 24 : 28, 40, BLACK, k.length > 7 ? 1.9 : 1.6);
        return;
    }
    switch (k) {
        case 'yield': g.fillStyle = RED; g.fillRect(-60, -60, 120, 120); poly(g, YELLOW, ...YIELD); break;
        case 'stop': field(g, s, WHITE, 3.2, RED); write(g, 'STOP', 20, 60, WHITE, 1.5); break;
        case 'roundabout': blue(); for (let i = 0; i < 3; i++) {
            g.save(); g.rotate((i / 3) * Math.PI * 2); g.strokeStyle = WHITE; g.lineWidth = 4.4; g.lineCap = 'butt';
            oval(g, 0, 0, 13.6, 13.6, 14, -42, true); g.stroke();
            g.rotate((-40 * Math.PI) / 180); poly(g, WHITE, [6.8, 0], [20.4, 0], [13, -9.4]); g.restore();
        } break;
        case 'shared': blue(); together(g, -1, 0, 21.5); bicycle(g, 0, 11, 21); break;
        case 'divided': blue(); g.fillStyle = WHITE; g.fillRect(-0.8, -30, 1.6, 60); together(g, -14.5, 10, 21.5); bicycle(g, 14, 0, 20.5); break;
        case 'parking': blue(); g.save(); g.translate(1.5, 0); write(g, 'P', 43, 40, WHITE, 1.75); g.restore(); break;
        case 'oneway': blue(); arrow(g, [-31, 0], [30, 0], 5, 12, 24); break;
        case 'noentry': g.fillStyle = RED; g.fillRect(-40, -40, 80, 80); g.fillStyle = YELLOW; g.fillRect(-26.8, -5.8, 53.6, 11.6); break;
        case 'living': {
            field(g, s, BLUE, 2.2, WHITE);
            const a = (x: number, y: number): P => [(x - 160) * 0.2625, (y - 114) * 0.2625];
            poly(g, BLUE, a(41, 188), a(41, 69), a(52, 69), a(52, 50), a(60, 41), a(72, 41), a(72, 35), a(86, 35), a(86, 41), a(98, 41), a(107, 50), a(107, 75), a(113, 75), a(127, 28), a(142, 75), a(148, 75), a(148, 56), a(180, 41), a(212, 56), a(212, 69), a(278, 69), a(278, 188));
            walks(g, ...a(80, 181), 21, WHITE);
            // the car from in front
            poly(g, WHITE, a(108, 122), a(108, 107), a(117, 103), a(121, 90), a(142, 90), a(146, 103), a(155, 107), a(155, 122)); poly(g, BLUE, a(120, 103), a(123, 94), a(140, 94), a(143, 103));
            g.fillStyle = WHITE; for (const x of [111, 144]) g.fillRect(...a(x, 120), 2.1, 2.1); g.fillStyle = BLUE; for (const x of [114, 149]) dot(g, ...a(x, 111), 0.9);
            // a child who runs
            g.fillStyle = g.strokeStyle = WHITE; g.lineCap = g.lineJoin = 'round'; dot(g, ...a(172, 133), 1.7);
            line(g, 2.3, a(171, 142), a(168, 156)); line(g, 1.2, a(150, 143), a(160, 148), a(171, 143), a(181, 150)); line(g, 1.6, a(168, 157), a(160, 166), a(150, 177)); line(g, 1.6, a(169, 157), a(182, 163), a(196, 170));
            line(g, 1.3, a(187, 112), a(205, 146), a(227, 170), a(254, 181));
            // the house
            g.lineJoin = 'miter'; line(g, 1.1, a(207, 101), a(239, 84), a(271, 101)); line(g, 0.9, a(213, 99), a(213, 143), a(266, 143), a(266, 99)); g.fillStyle = WHITE; g.fillRect(...a(233, 100), 3.4, 3.4); g.fillRect(...a(233, 121), 3.4, 5.8);
            break;
        }
        case 'town': {
            field(g, s, WHITE, 1.4, BLACK); g.fillStyle = WHITE; g.fillRect(-46.6, -21.6, 93.2, 40);
            const a = (x: number, y: number): P => [(x - 160) * 0.3125, (y - 80) * 0.3125];
            poly(g, BLACK, a(8, 150), a(8, 103), a(18, 103), a(18, 92), a(48, 75), a(78, 92), a(78, 118), a(83, 118), a(83, 105), a(105, 20), a(128, 105), a(128, 117), a(133, 117), a(133, 96), a(143, 88), a(158, 88), a(158, 81), a(174, 81), a(174, 88), a(190, 88), a(200, 97), a(200, 105), a(205, 105), a(205, 92), a(231, 75), a(257, 88), a(257, 108), a(263, 108), a(263, 60), a(282, 53), a(302, 60), a(302, 102), a(312, 102), a(312, 150));
            break;
        }
        case 'crossing': blue(); poly(g, WHITE, [0, -28.5], [28.5, 20.6], [-28.5, 20.6]);
            for (const [x, l] of [[-20, -1.4], [-7, -0.6], [7, 0.6], [20, 1.4]] as const) poly(g, BLACK, [x - 3.2, 12.6], [x + 3, 12.6], [x + 3 + l, 18.5], [x - 3.2 + l, 18.5]);
            walks(g, -0.5, 16.5, 38, BLACK); break;
        case 'keepright': blue(); arrow(g, [-15, -15], [14, 14], 5, 11.5, 23); break;
        case 'bus_stop': {
            blue(); g.fillStyle = WHITE; const a = (x: number, y: number): P => [(x - 114) * 0.263, (y - 58) * 0.263];
            poly(g, WHITE, a(33, 72), a(33, 52), a(43, 29), a(188, 29), a(192, 33), a(192, 69), a(188, 72)); for (const x of [57, 156]) dot(g, ...a(x, 77), 3.2);
            poly(g, BLUE, a(42, 52), a(46, 38), a(54, 38), a(54, 52)); g.fillStyle = BLUE; for (let i = 0; i < 5; i++) g.fillRect(...a(59 + i * 26, 38), 5.7, 3.7); break;
        }
    }
}
