// What stands round each hole by its theme (drawn once, into the course's mesh), and the things
// that move: their models and how each is posed from the clock (sim.ts's moverAt, so what is
// drawn is what the ball meets).
import { BufferGeometry, Color, Group, Mesh, type Material } from 'three';
import { bar, frameBox, lathe, MeshBuilder, type V3 } from '@elmhood/town-kit';
import type { Hole, Mover } from './course.ts';
import { exitOf, heightOf, moverAt } from './sim.ts';
import type { HoleFrame } from './build.ts';
import { board, type Labels } from './labels.ts';

/** Where hole 2's water tower stands (tower.ts draws it). */
export const TOWER_AT: [number, number] = [0, 4.05];
const c = (s: string) => new Color(s);
const WHITE = c('#f4f2ec'), BLACK = c('#24262a'), RED = c('#c8352c'), BRICK = c('#9a4a36'), WOOD = c('#a87b4f'), DARKWOOD = c('#6b4a2e'), GREEN = c('#3f7d34'), LEAF = c('#4f8f3a'), GREY = c('#8d9196'), STEEL = c('#b9bec3'), YELLOW = c('#f2c230'), BLUE = c('#1d4f9e'), ORANGE = c('#e07b2c'), PINK = c('#e85a9a'), SKY = c('#9fd4f0'), CREAM = c('#efe3c6'), BROWN = c('#7a5233'), CARDBOARD = c('#c9a26b'), WATERC = c('#3d86cf');

// ---- small shapes in a hole's frame (x right, y ahead, h up from the felt's floor)

const box = (m: MeshBuilder, f: HoleFrame, x0: number, x1: number, y0: number, y1: number, h0: number, h1: number, col: Color) => frameBox(m, f.kit(), x0, x1, -y1, -y0, h0, h1, col);
const cyl = (m: MeshBuilder, f: HoleFrame, x: number, y: number, r: number, h0: number, h1: number, col: Color, n = 12) => lathe(m, f.kit(x, y), 0, 0, [[r, h0], [r, h1], [0, h1]], col, n);
const cone = (m: MeshBuilder, f: HoleFrame, x: number, y: number, r: number, h0: number, h1: number, col: Color, n = 12) => lathe(m, f.kit(x, y), 0, 0, [[r, h0], [0, h1]], col, n);
const ball = (m: MeshBuilder, f: HoleFrame, x: number, y: number, r: number, hc: number, col: Color, n = 10) => {
    const prof: [number, number][] = [];
    for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + (Math.PI * i) / 6; prof.push([Math.max(0, Math.cos(a) * r), hc + Math.sin(a) * r]); }
    prof[0]![0] = 0;
    lathe(m, f.kit(x, y), 0, 0, prof, col, n);
};
const tree = (m: MeshBuilder, f: HoleFrame, x: number, y: number, s = 1, snow = false) => {
    cyl(m, f, x, y, 0.05 * s, -0.1, 0.25 * s, DARKWOOD, 6);
    cone(m, f, x, y, 0.32 * s, 0.2 * s, 0.75 * s, GREEN, 9);
    cone(m, f, x, y, 0.24 * s, 0.5 * s, 1.0 * s, snow ? WHITE : LEAF, 9);
};
const sign = (f: HoleFrame, labels: Labels, x: number, y: number, h: number, w: number, hh: number, bg: string, fg: string, text: string, small: string[] = [], back = false) => {
    const a = back ? f.P(x + w / 2, y, h) : f.P(x - w / 2, y, h), b = back ? f.P(x - w / 2, y, h) : f.P(x + w / 2, y, h);
    labels.add(a, b, hh, board(bg, fg, text, small), w / hh > 3 ? 2 : 1);
};

type Deco = (m: MeshBuilder, f: HoleFrame, h: Hole, labels: Labels) => void;

const DECO: Record<string, Deco> = {
    station(m, f, _h, L) {
        // the track across, tunnels for the train at both ends, the crossing signs, a little station
        for (let x = -2.25; x < 2.3; x += 0.22) box(m, f, x, x + 0.08, 3.45, 3.95, -0.1, 0.0, DARKWOOD);
        for (const y of [3.58, 3.82]) box(m, f, -2.3, 2.3, y - 0.012, y + 0.012, 0.0, 0.035, STEEL);
        for (const s of [-1, 1]) {
            box(m, f, s > 0 ? 1.75 : -2.45, s > 0 ? 2.45 : -1.75, 3.3, 4.1, -0.1, 0.55, BRICK);
            box(m, f, s > 0 ? 1.74 : -1.76, s > 0 ? 1.76 : -1.74, 3.48, 3.92, 0.0, 0.42, BLACK);
            const px = s * 0.82;
            bar(m, f.P(px, 3.0, -0.1), f.P(px, 3.0, 0.75), 0.015, WHITE, 4);
            for (const k of [-1, 1]) bar(m, f.P(px - 0.14, 3.0, 0.62 + k * 0.08), f.P(px + 0.14, 3.0, 0.62 - k * 0.08), 0.018, RED, 4);
            ball(m, f, px, 2.99, 0.035, 0.5, RED);
        }
        box(m, f, 1.1, 2.1, 5.6, 6.5, -0.1, 0.55, c('#c84a3a'));
        lathe(m, f.kit(1.6, 6.05), 0, 0, [[0.62, 0.55], [0.0, 0.85]], c('#3b3f45'), 4);
        sign(f, L, 1.6, 5.58, 0.32, 0.8, 0.18, '#1d3c6e', '#fff', 'Älmhult');
    },
    tower(m, f, h, L) {
        // the water tower itself is the town's own, shrunk (tower.ts, at TOWER_AT); here the plinth it
        // stands on and the dark door at its foot where the ball goes in
        const [x, y] = TOWER_AT;
        cyl(m, f, x, y, 0.4, -0.1, 0.03, GREY, 24);
        box(m, f, -0.12, 0.12, 3.62, 3.8, 0.0, 0.3, BLACK);
        // the pipe out on the far side
        const [bx, by] = h.tunnels![0]!.to[0]!.b;
        lathe(m, f.kit(bx, by - 0.05), 0, 0, [[0.1, -0.05], [0.1, 0.2], [0.06, 0.2], [0, 0.2]], c('#5aa9d6'), 10);
        bar(m, f.P(bx, by - 0.05, 0.12), f.P(-0.25, 4.0, 0.9), 0.06, c('#5aa9d6'), 6);
        tree(m, f, 1.9, 1.5); tree(m, f, -1.9, 2.4, 0.8); tree(m, f, 1.95, 7.2, 0.9);
        sign(f, L, 1.3, 3.2, 0.1, 0.8, 0.2, '#2b6f8f', '#fff', 'Vattentornet');
    },
    flatpack(m, f, _h, L) {
        // flat boxes in stacks, a bookcase, an allen key the size of a child
        for (const [x, y, n] of [[-1.75, 1.0, 5], [1.75, 2.8, 7], [-1.8, 5.6, 4], [1.8, 6.8, 3]] as const) for (let i = 0; i < n; i++) {
            box(m, f, x - 0.35 + (i % 2) * 0.03, x + 0.35, y - 0.25, y + 0.25, i * 0.07, i * 0.07 + 0.065, CARDBOARD);
            box(m, f, x - 0.36, x + 0.36, y - 0.03, y + 0.03, i * 0.07 + 0.01, i * 0.07 + 0.055, BLUE);
        }
        for (const s of [-1, 1]) box(m, f, s * 1.32 - 0.04, s * 1.32 + 0.04, 3.0, 4.6, -0.1, 0.9, WHITE);
        for (const hh of [0.0, 0.3, 0.6, 0.88]) box(m, f, -1.36 - 0.25, -1.36, 3.0, 4.6, hh, hh + 0.025, WHITE);
        box(m, f, -1.66, -1.62, 3.0, 4.6, -0.1, 0.9, WHITE);
        bar(m, f.P(1.55, 0.6, 0.05), f.P(1.55, 1.6, 0.05), 0.05, GREY, 6);
        bar(m, f.P(1.55, 1.6, 0.05), f.P(1.55, 1.6, 0.5), 0.05, GREY, 6);
        // the conveyor's rollers at both ends
        for (const x of [-1.25, 1.25]) bar(m, f.P(x, 4.35, 0.02), f.P(x, 5.15, 0.02), 0.03, STEEL, 6);
        sign(f, L, 0, 7.75, 0.2, 1.4, 0.3, '#1d4f9e', '#f2c230', 'Platta paket', ['Bygg själv!'], true);
    },
    lake(m, f, _h, L) {
        // a jetty over the water, reeds along its shores, lily pads and a rowing boat tied up
        for (let y = 2.6; y < 4.6; y += 0.16) box(m, f, -0.25, 0.25, y, y + 0.13, -0.01, 0.012, WOOD);
        for (const s of [-1, 1]) for (let y = 2.7; y < 4.6; y += 0.6) bar(m, f.P(s * 0.25, y, -0.1), f.P(s * 0.25, y, 0.14), 0.02, DARKWOOD, 4);
        for (const [x, y] of [[-1.15, 2.7], [-1.2, 3.3], [1.15, 4.4], [1.2, 3.0], [-1.18, 6.0], [-0.5, 7.2]]) for (let k = 0; k < 5; k++) bar(m, f.P(x + k * 0.03, y + (k % 2) * 0.04, -0.03), f.P(x + k * 0.04, y, 0.3 + (k % 3) * 0.06), 0.008, c('#6b8a3a'), 3);
        for (const [x, y] of [[-0.8, 3.2], [0.7, 4.1], [-0.9, 6.6]]) lathe(m, f.kit(x, y), 0, 0, [[0.09, -0.018], [0.09, -0.012], [0, -0.012]], c('#4f9a3a'), 8);
        box(m, f, 0.55, 1.05, 2.9, 3.1, -0.02, 0.08, c('#d9d2c2'));
        box(m, f, 0.6, 1.0, 2.94, 3.06, 0.03, 0.04, WOOD);
        sign(f, L, 1.85, 1.0, 0.1, 0.8, 0.2, '#2c6a8c', '#fff', 'Möckeln');
    },
    football(m, f, h, L) {
        // white lines on the pitch, the goal with its net in front of the boards, two defenders
        // (the posts), stands with a crowd on both sides; the keeper slides across (a mover)
        const line = (x0: number, y0: number, x1: number, y1: number) => box(m, f, Math.min(x0, x1) - 0.012, Math.max(x0, x1) + 0.012, Math.min(y0, y1) - 0.012, Math.max(y0, y1) + 0.012, 0.0, 0.003, WHITE);
        line(-0.7, 1.55, 0.7, 1.55);
        for (let k = 0; k < 24; k++) { const a0 = (k / 24) * Math.PI * 2, a1 = ((k + 1) / 24) * Math.PI * 2; m.quad(f.P(Math.cos(a0) * 0.36, 1.55 + Math.sin(a0) * 0.36, 0.003), f.P(Math.cos(a1) * 0.36, 1.55 + Math.sin(a1) * 0.36, 0.003), f.P(Math.cos(a1) * 0.33, 1.55 + Math.sin(a1) * 0.33, 0.003), f.P(Math.cos(a0) * 0.33, 1.55 + Math.sin(a0) * 0.33, 0.003), WHITE, [0, 1, 0]); }
        line(-0.55, 2.75, 0.55, 2.75); line(-0.55, 2.75, -0.55, 3.6); line(0.55, 2.75, 0.55, 3.6);
        line(-0.7, 4.0, 0.7, 4.0);
        ball(m, f, 0, 2.95, 0.015, 0.003, WHITE, 6);
        // the goal: posts and the bar, the net back to the boards
        for (const s of [-1, 1]) bar(m, f.P(s * 0.3, 3.32, 0), f.P(s * 0.3, 3.32, 0.3), 0.012, WHITE, 6);
        bar(m, f.P(-0.3, 3.32, 0.3), f.P(0.3, 3.32, 0.3), 0.012, WHITE, 6);
        const NET = c('#d8dde2');
        for (let x = -0.3; x <= 0.301; x += 0.06) bar(m, f.P(x, 3.32, 0.3), f.P(x, 3.6, 0.02), 0.003, NET, 3);
        for (let k = 0; k <= 4; k++) { const t = k / 4; bar(m, f.P(-0.3, 3.32 + 0.28 * t, 0.3 - 0.28 * t), f.P(0.3, 3.32 + 0.28 * t, 0.3 - 0.28 * t), 0.003, NET, 3); }
        // the boards along the wall: one long advert
        box(m, f, -0.72, 0.72, 3.62, 3.68, 0.0, 0.2, BLUE);
        sign(f, L, 0, 3.615, 0.02, 1.3, 0.17, '#1d4f9e', '#f2c230', 'HEJA ÄLMHULT!');
        // the defenders: the two posts as players in blue and yellow
        for (const [x, y, r] of h.posts ?? []) {
            for (const s of [-1, 1]) bar(m, f.P(x + s * r * 0.35, y, 0), f.P(x + s * r * 0.35, y, 0.13), r * 0.28, BLUE, 5);
            lathe(m, f.kit(x, y), 0, 0, [[r * 0.75, 0.12], [r, 0.2], [r * 0.85, 0.3], [0, 0.31]], YELLOW, 10);
            ball(m, f, x, y, r * 0.42, 0.37, c('#e8b98f'), 8);
            ball(m, f, x, y + r * 0.08, r * 0.44, 0.4, c('#4a3020'), 8);
        }
        // the stands, with a crowd of many colours
        const crowd = [RED, YELLOW, BLUE, WHITE, c('#36d6b8'), PINK, ORANGE];
        for (const s of [-1, 1]) for (let row = 0; row < 3; row++) {
            const x0 = s * (1.0 + row * 0.35), x1 = s * (1.3 + row * 0.35);
            box(m, f, Math.min(x0, x1), Math.max(x0, x1), 1.2, 6.2, -0.1, 0.12 + row * 0.16, GREY);
            for (let y = 1.4, k = 0; y < 6.1; y += 0.32, k++) {
                const px = (x0 + x1) / 2, top = 0.12 + row * 0.16, col = crowd[(k * 3 + row * 2 + (s > 0 ? 1 : 0)) % crowd.length]!;
                bar(m, f.P(px, y, top), f.P(px, y, top + 0.1), 0.045, col, 5);
                ball(m, f, px, y, 0.035, top + 0.14, c('#e8b98f'), 6);
            }
        }
        sign(f, L, -1.6, 0.6, 0.15, 0.8, 0.2, '#1d4f9e', '#fff', 'Haganäs IP');
    },
    garden(m, f, h, L) {
        // flower pots for posts, with Linnaeus' flowers in them, and hedges round the garden
        const blooms = [PINK, YELLOW, c('#8a5bb8'), WHITE, c('#e8463a'), c('#f08a3c'), PINK];
        (h.posts ?? []).forEach(([x, y, r], i) => {
            lathe(m, f.kit(x, y), 0, 0, [[r * 0.8, -0.01], [r, 0.16], [r * 1.05, 0.18], [r * 0.9, 0.18], [0, 0.17]], c('#c0623a'), 14);
            for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + i; ball(m, f, x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, 0.045, 0.24 + (k % 2) * 0.04, blooms[(i + k) % blooms.length]!, 6); }
            cyl(m, f, x, y, r * 0.7, 0.17, 0.2, LEAF, 10);
        });
        for (const s of [-1, 1]) for (let y = 0.4; y < 7.4; y += 0.5) ball(m, f, s * 1.62, y, 0.24, 0.18, y % 1 < 0.5 ? LEAF : GREEN, 7);
        box(m, f, -0.25, 0.25, 7.6, 7.85, -0.1, 0.45, c('#cfcac0'));
        sign(f, L, 0, 7.58, 0.47, 1.0, 0.25, '#3f7a2d', '#fff', 'Linnés trädgård', [], true);
    },
    bridge(m, f, h) {
        // the road under the bridge with toy cars, the bridge's railings
        for (const [x0, x1] of [[-2.3, -0.55], [0.55, 2.3]]) {
            box(m, f, x0, x1, 3.25, 3.95, -0.1, -0.02, c('#5a5c60'));
            for (let x = x0 + 0.1; x < x1 - 0.2; x += 0.45) box(m, f, x, x + 0.22, 3.59, 3.61, -0.02, -0.015, WHITE);
        }
        for (const [x, y, col] of [[-1.4, 3.45, RED], [1.2, 3.75, BLUE], [1.9, 3.45, YELLOW]] as const) {
            box(m, f, x - 0.18, x + 0.18, y - 0.08, y + 0.08, 0.0, 0.08, col);
            box(m, f, x - 0.1, x + 0.08, y - 0.07, y + 0.07, 0.08, 0.14, c('#9fc4dd'));
        }
        for (const s of [-1, 1]) for (let y = 2.4; y <= 4.8; y += 0.24) {
            const hh = heightOf(h, 0, y);
            bar(m, f.P(s * 0.58, y, hh), f.P(s * 0.58, y, hh + 0.24), 0.012, GREY, 4);
            if (y + 0.24 <= 4.8) bar(m, f.P(s * 0.58, y, hh + 0.24), f.P(s * 0.58, y + 0.24, heightOf(h, 0, y + 0.24) + 0.24), 0.014, GREY, 4);
        }
    },
    moose(m, f, _h, L) {
        // the moose's body over the lane (its legs move: movers below), its head and antlers
        lathe(m, f.kit(0, 3.8), 0, 0, [[0, 0.75], [0.2, 0.8], [0.26, 0.95], [0.22, 1.1], [0, 1.18]], c('#5b4128'), 10);
        bar(m, f.P(0, 3.3, 0.95), f.P(0, 3.55, 0.95), 0.2, c('#5b4128'), 8);
        bar(m, f.P(0, 3.25, 1.0), f.P(0, 3.05, 1.2), 0.08, c('#5b4128'), 6);
        bar(m, f.P(0, 3.05, 1.2), f.P(0, 2.82, 1.1), 0.07, c('#6e5034'), 6);
        for (const s of [-1, 1]) {
            bar(m, f.P(s * 0.05, 3.05, 1.28), f.P(s * 0.3, 3.05, 1.45), 0.025, CREAM, 4);
            for (let k = 0; k < 3; k++) bar(m, f.P(s * (0.15 + k * 0.07), 3.05, 1.35 + k * 0.03), f.P(s * (0.2 + k * 0.07), 3.0, 1.55), 0.015, CREAM, 3);
        }
        tree(m, f, -1.7, 1.2, 1.3); tree(m, f, 1.75, 2.1, 1.1); tree(m, f, -1.8, 6.3, 1.2); tree(m, f, 1.7, 6.9);
        sign(f, L, 1.6, 5.0, 0.1, 0.8, 0.2, '#4a3520', '#fff', 'Varning för älg!');
    },
    hide(m, f, h) {
        // a hedge across the lane with three pipes in it (the lamps over them light in the layer)
        box(m, f, -2.3, 2.3, 3.47, 4.2, -0.1, 0.45, GREEN);
        for (const tn of h.tunnels ?? []) {
            lathe(m, f.kit(tn.a[0], 3.45), 0, 0, [[0.16, -0.01], [0.16, 0.2], [0.12, 0.2], [0.12, 0.0]], GREY, 12);
            bar(m, f.P(tn.a[0], 3.46, 0.42), f.P(tn.a[0], 3.46, 0.62), 0.012, BLACK, 4);
        }
        for (const [x, y] of [[-1.0, 0.45], [1.0, 0.45], [0, 4.55]]) lathe(m, f.kit(x, y), 0, 0, [[0.12, -0.01], [0.12, 0.1], [0.09, 0.1], [0, 0.09]], GREY, 10);
        tree(m, f, -1.9, 6.5); tree(m, f, 1.9, 5.5, 0.9);
    },
    windmill(m, f) {
        // the mill (its sails turn in the layer), a door the ball rolls through
        lathe(m, f.kit(0, 4.96), 0, 0, [[0.6, -0.1], [0.5, 1.1], [0.56, 1.12], [0.3, 1.45], [0, 1.5]], c('#e8dcc8'), 8);
        box(m, f, -0.13, 0.13, 4.4, 4.48, 0.0, 0.3, BLACK);
        box(m, f, -0.06, 0.06, 4.38, 4.62, 0.95, 1.07, DARKWOOD);
        for (let x = -2.2; x < 2.3; x += 0.5) if (Math.abs(x) > 1.2) for (let k = 0; k < 3; k++) ball(m, f, x, 6.0 + k * 0.5, 0.06, 0.12, k % 2 ? YELLOW : RED, 6);
    },
    loop(m, f, h) {
        // the loop: a ring of track standing on the lane, and its two supports
        const tn = h.tunnels![0]!, y0 = tn.a[1] - tn.ar * 0.6, y1 = tn.to[0]!.b[1], mid = (y0 + y1) / 2, r = 0.42;
        for (const s of [-1, 1]) for (let i = 0; i < 24; i++) {
            const a0 = (i / 24) * Math.PI * 2, a1 = ((i + 1) / 24) * Math.PI * 2;
            bar(m, f.P(s * 0.12, mid - Math.sin(a0) * r, r - Math.cos(a0) * r + 0.02), f.P(s * 0.12, mid - Math.sin(a1) * r, r - Math.cos(a1) * r + 0.02), 0.014, c('#e94f9a'), 4);
        }
        for (const s of [-1, 1]) { bar(m, f.P(s * 0.45, mid, -0.1), f.P(s * 0.45, mid, 0.86), 0.025, BLACK, 4); bar(m, f.P(s * 0.45, mid, 0.86), f.P(s * 0.12, mid, 0.86), 0.02, BLACK, 4); }
        box(m, f, -0.5, 0.5, y0, y1, 0.0, 0.005, c('#3a2a55'));
    },
    ice(m, f, h, L) {
        // snowmen for posts, firs with snow, drifts along the rink
        for (const [x, y, r] of h.posts ?? []) {
            ball(m, f, x, y, r, r * 0.9, WHITE, 12);
            ball(m, f, x, y, r * 0.72, r * 2.3, WHITE, 12);
            ball(m, f, x, y, r * 0.5, r * 3.3, WHITE, 10);
            bar(m, f.P(x, y - r * 0.45, r * 3.3), f.P(x, y - r * 0.85, r * 3.25), 0.012, ORANGE, 4);
            cyl(m, f, x, y, r * 0.4, r * 3.7, r * 4.3, BLACK, 10);
            for (const s of [-1, 1]) ball(m, f, x + s * r * 0.18, y - r * 0.42, 0.012, r * 3.45, BLACK, 4);
        }
        for (const [x, y] of [[-1.8, 1.0], [1.85, 2.6], [-1.85, 4.4], [1.8, 6.2], [-1.75, 7.0]]) tree(m, f, x, y, 1.0, true);
        for (const s of [-1, 1]) for (let y = 0.5; y < 7.3; y += 0.7) ball(m, f, s * 1.42, y, 0.13, 0.0, WHITE, 6);
        sign(f, L, 0, 7.7, 0.2, 1.0, 0.25, '#4f8ab8', '#fff', 'Vinteris', [], true);
    },
    rabbits(m, f, h, L) {
        // the rabbits' holes, a deer watching, tufts of grass
        for (const mv of h.movers ?? []) lathe(m, f.kit(mv.p0[0], mv.p0[1]), 0, 0, [[0.11, 0.003], [0, 0.003]], c('#2b2116'), 10);
        const dx = 1.7, dy = 4.2;
        bar(m, f.P(dx, dy - 0.25, 0.55), f.P(dx, dy + 0.25, 0.55), 0.13, c('#a8784a'), 8);
        for (const [a, b] of [[-0.06, -0.2], [0.06, -0.2], [-0.06, 0.2], [0.06, 0.2]]) bar(m, f.P(dx + a, dy + b, -0.1), f.P(dx + a, dy + b, 0.5), 0.022, c('#8a603a'), 4);
        bar(m, f.P(dx, dy - 0.25, 0.6), f.P(dx, dy - 0.38, 0.85), 0.05, c('#a8784a'), 6);
        ball(m, f, dx, dy - 0.42, 0.07, 0.88, c('#a8784a'), 8);
        for (const [x, y] of [[-1.6, 1.0], [-1.7, 3.0], [1.6, 1.5], [-1.5, 6.0], [1.5, 6.8]]) for (let k = 0; k < 4; k++) bar(m, f.P(x + k * 0.04, y, -0.05), f.P(x + k * 0.06 - 0.05, y + 0.03, 0.18), 0.01, LEAF, 3);
        sign(f, L, -1.6, 4.5, 0.1, 0.8, 0.2, '#4f7a30', '#fff', 'Rådjur och kaniner');
    },
    bus(m, f, h, L) {
        // the street's dashed line, a bus stop with its sign, the shelter (the wall)
        for (let x = -1.3; x < 1.3; x += 0.4) box(m, f, x, x + 0.2, 3.69, 3.71, 0.0, 0.003, WHITE);
        for (const y of [3.05, 4.35]) box(m, f, -1.4, 1.4, y - 0.01, y + 0.01, 0.0, 0.003, YELLOW);
        const w = h.walls![0]!;
        box(m, f, w[0]![0], w[1]![0], w[0]![1] - 0.02, w[0]![1] + 0.25, 0.0, 0.5, c('#9fc4dd'));
        box(m, f, w[0]![0] - 0.02, w[1]![0] + 0.02, w[0]![1] - 0.04, w[0]![1] + 0.3, 0.5, 0.53, c('#2d8a4e'));
        bar(m, f.P(-1.6, 5.0, -0.1), f.P(-1.6, 5.0, 0.8), 0.015, STEEL, 4);
        sign(f, L, -1.6, 4.99, 0.62, 0.3, 0.3, '#2d8a4e', '#f2c14e', '1', ['Linje']);
    },
    radio(m, f, h, L) {
        // loudspeakers whose sound pushes the ball, bumpers that light up, the radio mast
        const cols = [PINK, YELLOW, c('#36d6b8'), ORANGE, c('#8a5bb8')];
        (h.posts ?? []).forEach(([x, y, r], i) => {
            lathe(m, f.kit(x, y), 0, 0, [[r, -0.01], [r, 0.12], [r * 0.8, 0.15], [0, 0.15]], cols[i % cols.length]!, 14);
            cyl(m, f, x, y, r * 0.45, 0.15, 0.17, WHITE, 10);
        });
        for (const z of h.zones ?? []) if (z.k === 'boost') {
            const left = z.ax > 0, x = left ? z.box[0] - 0.3 : z.box[2] + 0.3, y = (z.box[1] + z.box[3]) / 2;
            box(m, f, x - 0.18, x + 0.18, y - 0.3, y + 0.3, -0.1, 0.6, BLACK);
            for (const hh of [0.18, 0.42]) lathe(m, f.kit(left ? x + 0.185 : x - 0.185, y), 0, 0, [[0.1, hh - 0.1], [0.1, hh + 0.1]], GREY, 10);
        }
        for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; bar(m, f.P(1.8 + Math.cos(a) * 0.12, 6.6 + Math.sin(a) * 0.12, -0.1), f.P(1.8, 6.6, 1.9), 0.012, k % 2 ? RED : WHITE, 3); }
        ball(m, f, 1.8, 6.6, 0.04, 1.92, RED, 6);
        sign(f, L, -1.75, 6.2, 0.15, 0.8, 0.3, '#2E3A5C', '#36d6b8', 'Möckeln FM', ['♪ 103,1 ♪']);
    },
    square(m, f, h, L) {
        // the fountain (a post), benches, lamp posts and the event screen
        const [x, y, r] = h.posts![0]!;
        lathe(m, f.kit(x, y), 0, 0, [[r, -0.01], [r, 0.16], [r * 0.9, 0.16], [r * 0.9, 0.06], [0, 0.06]], c('#b3aca3'), 24);
        lathe(m, f.kit(x, y), 0, 0, [[r * 0.88, 0.1], [0, 0.1]], WATERC, 24);
        cyl(m, f, x, y, 0.07, 0.1, 0.42, c('#b3aca3'), 10);
        lathe(m, f.kit(x, y), 0, 0, [[0.2, 0.42], [0.22, 0.46], [0, 0.46]], c('#b3aca3'), 14);
        for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; bar(m, f.P(x, y, 0.46), f.P(x + Math.cos(a) * 0.35, y + Math.sin(a) * 0.35, 0.12), 0.01, SKY, 3); }
        for (const s of [-1, 1]) { box(m, f, s * 1.1 - 0.25, s * 1.1 + 0.25, 5.03, 5.15, 0.0, 0.14, WOOD); bar(m, f.P(s * 1.75, 2.0, -0.1), f.P(s * 1.75, 2.0, 1.0), 0.02, BLACK, 4); ball(m, f, s * 1.75, 2.0, 0.07, 1.03, CREAM, 8); }
        box(m, f, 1.6, 2.2, 6.2, 6.4, -0.1, 0.35, GREY);
        sign(f, L, 1.9, 6.18, 0.36, 0.7, 0.42, '#111', '#f2c14e', 'STORTORGET', ['Hole in one = 🎉']);
    },
    bun(m, f, h) {
        // pearl sugar along the bun's spiral wall, a swirl of cinnamon on the plate's rim
        const sp = h.walls![0]!;
        for (let i = 0; i < sp.length; i += 3) { const [x, y] = sp[i]!; box(m, f, x - 0.02, x + 0.02, y - 0.02, y + 0.02, 0.11, 0.14, WHITE); }
        const r = h.rings[0]!;
        for (let i = 2; i < r.length; i += 2) { const [x, y] = r[i]!; ball(m, f, x * 1.06, 4.6 + (y - 4.6) * 1.06, 0.07, 0.04, c('#a5652c'), 6); }
        lathe(m, f.kit(1.9, 0.6), 0, 0, [[0.25, -0.1], [0.3, 0.12], [0.22, 0.2], [0, 0.22]], c('#c88a4a'), 14);
        for (let k = 0; k < 7; k++) ball(m, f, 1.9 + Math.cos(k) * 0.14, 0.6 + Math.sin(k) * 0.14, 0.02, 0.21, WHITE, 4);
    },
    finale(m, f, _h, L) {
        // the town sign over the lane, flags along it
        for (const s of [-1, 1]) bar(m, f.P(s * 1.15, 2.4, -0.1), f.P(s * 1.15, 2.4, 1.15), 0.035, STEEL, 6);
        sign(f, L, 0, 2.38, 0.85, 2.3, 0.32, '#1d4f9e', '#fff', 'Välkommen till Älmhult', [], false);
        const flags = [BLUE, YELLOW, RED, c('#36d6b8'), PINK];
        for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
            const y = 3.0 + i * 0.75;
            bar(m, f.P(s * 1.3, y, -0.1), f.P(s * 1.3, y, 0.85), 0.01, WHITE, 3);
            m.tri(f.P(s * 1.3, y, 0.85), f.P(s * 1.3, y, 0.68), f.P(s * 1.3, y + 0.22, 0.77), flags[(i + (s > 0 ? 2 : 0)) % flags.length]!, f.N(s, 0, 0));
            m.tri(f.P(s * 1.3, y, 0.85), f.P(s * 1.3, y + 0.22, 0.77), f.P(s * 1.3, y, 0.68), flags[(i + (s > 0 ? 2 : 0)) % flags.length]!, f.N(-s, 0, 0));
        }
    },
};

/** What stands round a hole. */
export function decorate(m: MeshBuilder, f: HoleFrame, h: Hole, labels: Labels) {
    DECO[h.theme]?.(m, f, h, labels);
}

// ---- the things that move

/** A model in its own frame: x along the capsule, y up, −z the hole's +y turned by its angle. */
type Model = (m: MeshBuilder, mv: Mover) => void;
const P = (x: number, y: number, z: number): V3 => [x, y, z];
const mbox = (m: MeshBuilder, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, col: Color) => {
    const q = (a: V3, b: V3, cc: V3, d: V3, n: V3) => m.quad(a, b, cc, d, col, n);
    q(P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1), [0, 1, 0]);
    q(P(x0, y0, z0), P(x1, y0, z0), P(x1, y1, z0), P(x0, y1, z0), [0, 0, -1]);
    q(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), [0, 0, 1]);
    q(P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0), [-1, 0, 0]);
    q(P(x1, y0, z0), P(x1, y0, z1), P(x1, y1, z1), P(x1, y1, z0), [1, 0, 0]);
};
const mball = (m: MeshBuilder, x: number, y: number, z: number, r: number, col: Color) => bar(m, [x, y - r, z], [x, y + r, z], r, col, 6);

const MODELS: Record<string, Model> = {
    boom: (m, mv) => {
        // pivots at its left end: the layer turns it up
        const L = mv.len * 2;
        for (let i = 0; i < 6; i++) mbox(m, (L * i) / 6, (L * (i + 1)) / 6, 0.05, 0.09, -0.015, 0.015, i % 2 ? WHITE : RED);
        mbox(m, -0.05, 0.05, -0.1, 0.12, -0.05, 0.05, GREY);
    },
    train: (m, mv) => {
        const L = mv.len;
        mbox(m, -L, L * 0.2, 0.03, 0.26, -0.13, 0.13, RED);
        mbox(m, L * 0.2, L, 0.03, 0.34, -0.13, 0.13, c('#2b5fa8'));
        mbox(m, L * 0.35, L * 0.9, 0.2, 0.3, -0.135, 0.135, c('#9fc4dd'));
        mbox(m, -L * 0.6, -L * 0.45, 0.26, 0.4, -0.04, 0.04, BLACK);
        for (const x of [-L * 0.7, -L * 0.2, L * 0.3, L * 0.75]) for (const z of [-0.13, 0.13]) bar(m, [x, 0.04, z * 1.02], [x, 0.04, z * 1.1], 0.04, BLACK, 6);
    },
    door: (m, mv) => {
        const L = mv.len * 2;
        mbox(m, 0, L, 0.0, 0.48, -0.02, 0.02, WHITE);
        mbox(m, L * 0.85, L * 0.9, 0.22, 0.28, -0.04, 0.04, STEEL);
    },
    duck: (m) => {
        mball(m, 0, 0.08, 0, 0.09, YELLOW);
        mball(m, 0, 0.19, -0.06, 0.055, YELLOW);
        mbox(m, -0.02, 0.02, 0.17, 0.19, -0.13, -0.1, ORANGE);
    },
    leg: (m, mv) => {
        bar(m, [0, -0.01, 0], [0, 0.78, 0], mv.r, c('#4a3420'), 6);
        mbox(m, -mv.r, mv.r, -0.01, 0.05, -mv.r * 1.3, mv.r, BLACK);
    },
    rabbit: (m) => {
        mball(m, 0, 0.07, 0, 0.075, c('#8a7a68'));
        mball(m, 0, 0.16, -0.05, 0.045, c('#8a7a68'));
        for (const s of [-1, 1]) mbox(m, s * 0.025 - 0.01, s * 0.025 + 0.01, 0.18, 0.28, -0.055, -0.035, c('#a89888'));
        mball(m, 0, 0.08, 0.075, 0.025, WHITE);
    },
    bus: (m, mv) => {
        const L = mv.len + mv.r * 0.8, W = mv.r;
        mbox(m, -L, L, 0.04, 0.42, -W, W, c('#2d8a4e'));
        mbox(m, -L * 0.95, L * 0.95, 0.24, 0.38, -W - 0.005, W + 0.005, c('#1d2a33'));
        mbox(m, L, L + 0.005, 0.24, 0.38, -W * 0.8, W * 0.8, c('#1d2a33'));
        mbox(m, -L, L, 0.42, 0.44, -W, W, c('#f2c14e'));
        for (const x of [-L * 0.65, L * 0.65]) for (const z of [-W, W]) bar(m, [x, 0.06, z * 0.98], [x, 0.06, z * 1.06], 0.06, BLACK, 6);
    },
    keeper: (m, mv) => {
        // the keeper in green, arms out across the goal
        for (const z of [-0.03, 0.03]) mbox(m, -0.02, 0.02, -0.01, 0.12, z - 0.015, z + 0.015, BLACK);
        mbox(m, -0.05, 0.05, 0.12, 0.27, -0.04, 0.04, c('#2e8a4e'));
        mbox(m, -mv.r - 0.08, mv.r + 0.08, 0.22, 0.25, -0.015, 0.015, c('#2e8a4e'));
        for (const s of [-1, 1]) mbox(m, s * (mv.r + 0.08) - 0.02, s * (mv.r + 0.08) + 0.02, 0.22, 0.26, -0.02, 0.02, ORANGE);
        mball(m, 0, 0.31, 0, 0.04, c('#e8b98f'));
    },
    sail: () => { /* the windmill's sails: drawn by the layer from the gate's clock */ },
};

/** The sails of the windmill, turning so that one stands in front of the door while its gate is there. */
function sailsModel(): BufferGeometry {
    const m = new MeshBuilder();
    for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2, ca = Math.cos(a), sa = Math.sin(a);
        const pt = (r: number, w: number): V3 => [ca * w - sa * r, -(sa * w + ca * r), 0];
        bar(m, pt(0, 0), pt(0.92, 0), 0.015, DARKWOOD, 4);
        m.quad(pt(0.2, 0.02), pt(0.92, 0.02), pt(0.92, 0.17), pt(0.2, 0.17), CREAM, [0, 0, -1]);
        m.quad(pt(0.2, 0.02), pt(0.2, 0.17), pt(0.92, 0.17), pt(0.92, 0.02), CREAM, [0, 0, 1]);
    }
    return m.geometry();
}

export type MoverView = { object: Group; update: (t: number) => void; dispose: () => void };

/** A moving thing's model, posed from the clock like the ball sees it. */
export function moverView(mv: Mover, h: Hole, f: HoleFrame, mat: Material): MoverView {
    const object = new Group(), geos: BufferGeometry[] = [];
    if (mv.look === 'sail') {
        const g = sailsModel(); geos.push(g);
        const s = new Mesh(g, mat);
        // the hub on the mill's front, over the door
        const [x, y, z] = f.P(0, 4.36, 1.0);
        s.position.set(x, y, z);
        s.rotation.y = f.p.yaw;
        object.add(s);
        const on = mv.on ?? 0.75;
        return {
            object,
            update: (t) => { const ph = t + (mv.phase ?? 0); s.rotation.z = -((2 * Math.PI) / 4) * ((ph - on / 2) / mv.period); },
            dispose: () => geos.forEach((g2) => g2.dispose()),
        };
    }
    const m = new MeshBuilder();
    (MODELS[mv.look] ?? ((mm: MeshBuilder, v: Mover) => bar(mm, [-v.len, 0.06, 0], [v.len, 0.06, 0], v.r, GREY, 6)))(m, mv);
    const g = m.geometry(); geos.push(g);
    const mesh = new Mesh(g, mat);
    mesh.castShadow = true;
    object.add(mesh);
    const end = [0, 0, 0, 0];
    let shown = 1;
    return {
        object,
        update: (t) => {
            const cap = moverAt(mv, t, end);
            const ph = ((((t + (mv.phase ?? 0)) % mv.period) + mv.period) % mv.period), on = mv.on ?? mv.period;
            if (mv.k === 'gate') {
                // a barrier lifts, a door swings open, a rabbit ducks down: eased round the window's edges
                const into = Math.min(ph, on - ph), out = Math.min(ph - on, mv.period - ph);
                shown = cap ? Math.min(1, 0.5 + into / 0.5) : Math.max(0, 0.5 - out / 0.5);
            } else shown = cap ? 1 : 0;
            const cx = mv.p0[0], cy = mv.p0[1];
            const mx = cap ? (cap[0]! + cap[2]!) / 2 : cx, my = cap ? (cap[1]! + cap[3]!) / 2 : cy;
            const ang = cap ? Math.atan2(cap[3]! - cap[1]!, cap[2]! - cap[0]!) : mv.ang ?? 0;
            object.visible = shown > 0.01 || mv.look === 'boom' || mv.look === 'door';
            if (mv.look === 'boom' || mv.look === 'door') {
                // turn about the left end: up for a barrier, open for a door
                const lx = cx - Math.cos(ang) * mv.len, ly = cy - Math.sin(ang) * mv.len, [x, y, z] = f.P(lx, ly, heightOf(h, lx, ly));
                object.position.set(x, y, z);
                object.rotation.set(0, f.p.yaw + ang, 0, 'YXZ');
                if (mv.look === 'boom') mesh.rotation.set(0, 0, (1 - shown) * 1.45);
                else mesh.rotation.set(0, (1 - shown) * 1.6, 0);
                return;
            }
            const [x, y, z] = f.P(mx, my, heightOf(h, mx, my) - (mv.look === 'rabbit' ? (1 - shown) * 0.3 : 0));
            object.position.set(x, y, z);
            object.rotation.set(0, f.p.yaw + ang, 0);
            if (mv.look === 'rabbit') object.visible = shown > 0.01;
        },
        dispose: () => geos.forEach((g2) => g2.dispose()),
    };
}

/** The lamps over the pipes of hide and seek: lit over the one that goes to the cup now. */
export function lampsView(h: Hole, f: HoleFrame, lit: Material, dark: Material): MoverView | null {
    const tns = h.tunnels ?? [];
    if (!tns.some((t) => t.to.length > 1)) return null;
    const object = new Group(), m = new MeshBuilder();
    mball(m, 0, 0, 0, 0.05, WHITE);
    const g = m.geometry();
    const lamps = tns.map((tn) => {
        const mesh = new Mesh(g, dark), [x, y, z] = f.P(tn.a[0], 3.46, 0.66);
        mesh.position.set(x, y, z);
        object.add(mesh);
        return mesh;
    });
    const green = h.tunnels![0]!.to.find((o) => o.b[1] > 4)!.b;
    return {
        object,
        update: (t) => tns.forEach((tn, i) => { const o = exitOf(tn, t); lamps[i]!.material = o.b[0] === green[0] && o.b[1] === green[1] ? lit : dark; }),
        dispose: () => g.dispose(),
    };
}
